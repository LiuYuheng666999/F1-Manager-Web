use crate::*;
use serde_json::Value;
impl Game {
    pub fn save(&self) -> String {
        serde_json::to_string(self).unwrap()
    }
    pub fn restore(raw: &str) -> Result<Self, String> {
        let mut g: Game = serde_json::from_str(raw).map_err(|_| "存档损坏")?;
        let valid = |v: &Vec<usize>| v.len() == 20 && (0..20).all(|i| v.contains(&i));
        if g.version != 1
            || g.player >= 10
            || g.drivers.len() != 24
            || g.cars.len() != 20
            || g.teams.len() != 10
            || !valid(&g.grid)
            || !valid(&g.order)
            || g.season.is_empty()
            || g.year < 2026
            || g.year > 99999
            || g.season.len() > 32
            || g.round >= g.season.len()
            || g.season[g.round] != g.circuit
            || !(0.0..=1.).contains(&g.water)
            || g.season.iter().any(|&x| x > 2)
            || g.weather > 3
            || g.stage > 3
            || g.flag > 4
            || !(2..=72).contains(&g.distance)
            || g.laps > 72
            || g.laps < 2
            || g.teams
                .iter()
                .any(|t| t.project.as_ref().is_some_and(|p| p.part >= 7))
            || g.cars.iter().enumerate().any(|(i, c)| {
                c.id != i
                    || c.pace > 2
                    || c.ers > 2
                    || c.mix > 2
                    || c.compound >= 5
                    || c.scheduled
                        .is_some_and(|(lap, j)| lap >= g.laps || j >= 5 || c.stock[j] == 0)
                    || c.pit > 3
                    || ((c.pit == 1 || c.pit == 2) && c.request.is_none())
                    || c.request.is_some_and(|j| j >= 5 || c.stock[j] == 0)
            })
        {
            return Err("存档版本或字段无效".into());
        }
        for c in &mut g.cars {
            for i in 0..6 {
                if c.limit[i] <= 0. {
                    c.limit[i] = failure_threshold(g.year, g.round, g.stage, c.id, i);
                }
            }
        }
        g.track = Track::build(g.circuit);
        g.length = g.track.length;
        Ok(g)
    }
    pub fn command(&mut self, raw: &str) -> Result<(), String> {
        let a: Value = serde_json::from_str(raw).map_err(|_| "无效指令")?;
        let name = a["op"].as_str().unwrap_or("");
        let i = a["i"].as_u64().unwrap_or(0) as usize;
        let v = a["v"].as_u64().unwrap_or(0) as usize;
        let p = self.player;
        let team = &mut self.teams[p];
        let garage = self.ticks == 0;
        match name {
            "new" if i < 10 => {
                let mut g = Game::new();
                g.player = i;
                g.distance = (v as u32).clamp(2, 72);
                g.weather = (a["weather"].as_u64().unwrap_or(0) as usize).min(3);
                g.stage = if a["full"] == true { 0 } else { 3 };
                g.mandatory = a["mandatory"] != false;
                g.sprint = a["sprint"] != false;
                if let Some(list) = a["season"].as_array() {
                    let seq: Vec<_> = list
                        .iter()
                        .filter_map(|n| n.as_u64().filter(|&i| i < 3).map(|x| x as usize))
                        .take(32)
                        .collect();
                    if !seq.is_empty() {
                        g.season = seq;
                    }
                }
                if let Some(s) = a["team"].as_str().filter(|s| !s.trim().is_empty()) {
                    g.teams[i].name = s.chars().take(22).collect()
                }
                for j in 0..2 {
                    if let Some(s) = a["names"][j].as_str().filter(|s| !s.trim().is_empty()) {
                        g.drivers[i * 2 + j].name = s.chars().take(16).collect()
                    }
                }
                g.reset();
                *self = g
            }
            "next" if self.finished => {
                if self.stage == 3 {
                    self.round += 1;
                    self.stage = 0;
                    self.grid = (0..20).collect();
                    if self.round == self.season.len() {
                        let points: Vec<_> = self.teams.iter().map(|t| t.points).collect();
                        self.year += 1;
                        self.round = 0;
                        for t in &mut self.teams {
                            let rank = points.iter().filter(|&&x| x > t.points).count() as i32;
                            t.post("年度奖金", 12500 - rank * 800);
                            t.points = 0;
                            t.wind = 48;
                            t.cfd = 96;
                            t.parts[self.year as usize % 7] /= 2;
                        }
                        for d in &mut self.drivers {
                            d.contract = d.contract.saturating_sub(1);
                            d.points = 0
                        }
                        for i in 0..20 {
                            if self.drivers[i].contract == 0 {
                                if i / 2 != self.player && i % 2 == 1 {
                                    self.drivers.swap(i, 20 + (i / 2) % 4)
                                }
                                self.drivers[i].contract = 1;
                                self.teams[i / 2].post("合同续约", -self.drivers[i].salary);
                            }
                        }
                        for c in &mut self.cars {
                            c.condition = [0.; 6]
                        }
                    }
                    self.weather = (self.round + self.year as usize - 2026) % 4;
                } else {
                    self.stage += 1;
                    if self.stage == 2 && (!self.sprint || self.round % 2 == 0) {
                        self.stage = 3
                    }
                }
                self.reset()
            }
            "skip" if garage && self.stage < 3 => {
                self.stage = 3;
                self.reset()
            }
            "weather" if garage && i < 4 => {
                self.weather = i;
                self.reset()
            }
            "research" => team.research(i)?,
            "facility" if team.facilities < 8 => {
                team.spend("设施扩建", 2200 * team.facilities as i32)?;
                team.facilities += 1
            }
            "staff" if i < 4 && team.staff[i] < 96 => {
                team.spend("人才招募", 850)?;
                team.staff[i] += 4
            }
            "sponsor" if garage && i < 2 => team.sponsor = i,
            "sign" if garage && i / 2 == p && (20..24).contains(&v) => {
                team.spend("车手签约", self.drivers[v].salary * 3)?;
                self.drivers.swap(i, v);
                self.drivers[i].contract = 2;
                self.drivers[v].contract = 0
            }
            "renew" if garage && i / 2 == p => {
                team.spend("续约", self.drivers[i].salary)?;
                self.drivers[i].contract += 1
            }
            "service" if garage && i / 2 == p && v < 6 => {
                team.spend("部件更换", 350)?;
                self.cars[i].condition[v] = 0.;
                self.cars[i].hazard[v] = 0.
            }
            "flag" if i <= 4 && !self.finished => {
                self.flag = i;
                self.until = self.time + [0., 12., 25., 40., 15.][i];
                self.log(format!(
                    "赛会 · {}",
                    ["绿旗", "黄旗", "虚拟安全车", "安全车", "红旗"][i]
                ))
            }
            "schedule" if i / 2 == p && v < 5 && self.cars[i].active() => {
                let lap = a["lap"].as_u64().unwrap_or(0) as u32;
                let c = &mut self.cars[i];
                if c.pit > 0
                    || c.stock[v] == 0
                    || lap >= self.laps
                    || lap <= c.lap
                    || lap as f64 * self.length - c.s <= 245.
                {
                    return Err("检查计划圈次和轮胎库存".into());
                }
                c.auto_pit = false;
                c.request = None;
                c.scheduled = Some((lap, v));
            }
            "auto" if i / 2 == p && self.cars[i].active() => {
                self.cars[i].scheduled = None;
                self.cars[i].auto_pit = a["v"] == true;
            }
            "pace" | "mix" | "ers" | "pit" | "cancel" if i / 2 == p && self.cars[i].active() => {
                let c = &mut self.cars[i];
                match name {
                    "pace" if v < 3 => c.pace = v,
                    "mix" if v < 3 => c.mix = v,
                    "ers" if v < 3 => c.ers = v,
                    "pit" if v < 5 && c.stock[v] > 0 && c.pit == 0 => {
                        if garage {
                            if c.scheduled.is_some_and(|(_, j)| j == v && c.stock[v] <= 1) {
                                return Err("该轮胎已预留给进站计划".into());
                            }
                            c.stock[c.compound] += 1;
                            c.stock[v] -= 1;
                            c.compound = v
                        } else if c.lap + 1 < self.laps
                            && !(c.lap + 2 == self.laps
                                && (c.lap + 1) as f64 * self.length - c.s <= 245.)
                        {
                            c.scheduled = None;
                            c.request = Some(v)
                        } else {
                            return Err("已过最后进站窗口".into());
                        }
                    }
                    "cancel" if c.pit == 0 => {
                        c.request = None;
                        c.scheduled = None;
                        c.auto_pit = false
                    }
                    _ => return Err("无法执行，检查库存和进站状态".into()),
                }
            }
            _ => return Err("当前阶段不可用".into()),
        }
        Ok(())
    }
}
