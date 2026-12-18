// Inverse exponential CDF, with a repeatable race/component key.
fn failure_threshold(year: u32, round: usize, stage: usize, car: usize, part: usize) -> f64 {
    let mut seed = year as u64 * 1000000 + (round * 10000 + stage * 1000 + car * 10 + part) as u64;
    seed = (seed ^ (seed >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    seed = (seed ^ (seed >> 27)).wrapping_mul(0x94d049bb133111eb);
    let u = ((seed ^ (seed >> 31)) >> 11) as f64;
    -((u + 0.5) / 9007199254740992.).ln()
}
pub mod career;
mod commands;
mod strategy;
pub mod tire;
pub mod track;
pub mod vehicle;
use career::*;
use serde::{Deserialize, Serialize};
use track::Track;
use vehicle::*;
#[derive(Serialize, Deserialize, Clone)]
pub struct Game {
    pub version: u32,
    pub year: u32,
    pub round: usize,
    pub circuit: usize,
    pub season: Vec<usize>,
    pub stage: usize,
    pub player: usize,
    pub ticks: u64,
    pub time: f64,
    pub laps: u32,
    pub distance: u32,
    pub weather: usize,
    pub water: f64,
    #[serde(default)]
    pub forecast_water: f64,
    pub air: f64,
    pub road: f64,
    pub rain: f64,
    pub flag: usize,
    pub until: f64,
    pub finished: bool,
    pub mandatory: bool,
    pub sprint: bool,
    pub teams: Vec<Team>,
    pub drivers: Vec<Driver>,
    pub cars: Vec<Car>,
    pub order: Vec<usize>,
    pub grid: Vec<usize>,
    pub events: Vec<(f64, String)>,
    pub history: Vec<String>,
    pub contacts: u32,
    pub length: f64,
    #[serde(skip)]
    pub track: Track,
    #[serde(skip, default = "tire::compounds")]
    pub rubber: [tire::Rubber; 5],
}
impl Default for Game {
    fn default() -> Self {
        Self::new()
    }
}
impl Game {
    pub fn new() -> Self {
        let (teams, drivers) = career::grid();
        let mut game = Self {
            version: 1,
            year: 2026,
            round: 0,
            circuit: 0,
            season: vec![0, 1, 2, 0, 2, 1],
            stage: 3,
            player: 2,
            ticks: 0,
            time: 0.,
            laps: 8,
            distance: 8,
            weather: 0,
            water: 0.,
            forecast_water: 0.,
            air: 24.,
            road: 36.,
            rain: 0.,
            flag: 0,
            until: 0.,
            finished: false,
            mandatory: true,
            sprint: true,
            teams,
            drivers,
            cars: vec![],
            order: vec![],
            grid: (0..20).collect(),
            events: vec![],
            history: vec![],
            contacts: 0,
            length: 0.,
            track: Track::default(),
            rubber: tire::compounds(),
        };
        game.reset();
        game
    }
    pub fn reset(&mut self) {
        self.circuit = self.season[self.round];
        self.track = Track::build(self.circuit);
        self.length = self.track.length;
        self.water = [0., 0.02, 0.71, 0.][self.weather];
        self.time = 0.;
        self.ticks = 0;
        self.contacts = 0;
        self.flag = 0;
        self.until = 0.;
        self.finished = false;
        self.events.clear();
        self.laps = [2, 2, (self.distance / 3).max(2), self.distance][self.stage];
        self.order = self.grid.clone();
        self.cars = (0..20)
            .map(|id| {
                Car::new(
                    id,
                    self.grid.iter().position(|&j| j == id).unwrap(),
                    self.laps,
                    self.length * 0.001,
                    self.water,
                    self.cars.get(id).map_or([0.; 6], |c| c.condition),
                )
            })
            .collect();
        for c in &mut self.cars {
            for i in 0..6 {
                c.limit[i] = failure_threshold(self.year, self.round, self.stage, c.id, i);
            }
        }
        self.climate();
        self.plan();
        self.log("赛道开放 · 等待发车".into())
    }
    pub fn log(&mut self, s: String) {
        self.events.insert(0, (self.time, s));
        self.events.truncate(40)
    }
    fn forecast(&self, seconds: f64) -> f64 {
        let mut water = self.water;
        let dt = seconds / 12.;
        for step in 1..=12 {
            let p = (self.time + dt * step as f64) / (self.length * self.laps as f64 / 49.);
            let rain = match self.weather {
                2 => 0.8,
                3 if (0.18..0.63).contains(&p) => 0.92,
                _ => 0.,
            };
            water =
                (water + dt * (rain * 0.011 - 0.004 * water - 0.0035 * (1. - rain))).clamp(0., 1.);
        }
        water
    }
    fn climate(&mut self) {
        let p = (self.time / (self.length * self.laps as f64 / 49.)).min(1.);
        self.rain = match self.weather {
            2 => 0.8,
            3 if (0.18..0.63).contains(&p) => 0.92,
            _ => 0.,
        };
        self.air = [24., 19., 17., 21.][self.weather] + (self.round % 3) as f64;
        self.road = self.air
            + if self.weather == 0 {
                12.
            } else {
                5. - 4. * self.water
            };
        if self.ticks > 0 {
            self.water = (self.water
                + 0.1 * (self.rain * 0.011 - 0.004 * self.water - 0.0035 * (1. - self.rain)))
                .clamp(0., 1.);
        }
    }
    fn rank(&mut self) {
        let cars = &self.cars;
        self.order.sort_by(|&a, &b| {
            let (x, y) = (&cars[a], &cars[b]);
            x.out
                .is_empty()
                .cmp(&y.out.is_empty())
                .reverse()
                .then_with(|| match (x.finish > 0., y.finish > 0.) {
                    (true, true) => x.finish.total_cmp(&y.finish),
                    (false, true) => std::cmp::Ordering::Greater,
                    (true, false) => std::cmp::Ordering::Less,
                    _ => y.s.total_cmp(&x.s),
                })
        });
    }
    fn plan(&mut self) {
        self.rank();
        let leader = self.cars[self.order[0]].s;
        let forecast = self.forecast(self.length / 43.);
        self.forecast_water = forecast;
        let positions: [(f64, f64, f64, u8, bool); 20] = std::array::from_fn(|i| {
            let c = &self.cars[i];
            (c.s, c.lane, c.v, c.pit, c.active())
        });
        for (pos, &id) in self.order.iter().enumerate() {
            let c = &mut self.cars[id];
            if !c.active() {
                continue;
            }
            let d = &self.drivers[id];
            let t = &self.teams[id / 2];
            let mut traffic_cap: f64 = 105.;
            let mut gap = 1e5;
            let mut lane = 0.;
            let mut speed = 0.;
            let mut behind: f64 = 1e5;
            for (j, &(s, l, v, pit, active)) in positions.iter().enumerate() {
                if j == id || !active || (pit > 0) != (c.pit > 0) {
                    continue;
                }
                let ds = (s - c.s).rem_euclid(self.length);
                if c.pit == 0 && ds < 92. && (l - c.lane).abs() < 2.85 {
                    let space = (ds - 8.8).max(0.);
                    traffic_cap =
                        traffic_cap.min(((v * v + 2. * 11. * space).sqrt() + space * 0.13).max(3.));
                }
                if ds < gap {
                    gap = ds;
                    lane = l;
                    speed = v
                }
                behind = behind.min((self.length - ds) / v.max(20.));
            }
            c.gap = gap / c.v.max(20.);
            c.delta = (leader - c.s) / positions[self.order[0]].2.max(30.);
            c.tow = (1. - gap / 80.).max(0.) * (1. - (lane - c.lane).abs() / 4.).max(0.);
            let k = self.track.curvature[self.track.index(c.s)];
            c.drs = self.flag == 0
                && c.lap > 0
                && c.gap < 1.
                && self.water < 0.18
                && k.abs() < 0.001
                && c.pit == 0;
            let cap: f64 = match self.flag {
                1 => 46.,
                2 => 37.,
                3 => {
                    if c.gap > 1.6 && pos > 0 {
                        39.
                    } else {
                        29.
                    }
                }
                4 => 0.,
                _ => 105.,
            };
            c.plan(
                t,
                d,
                &self.track,
                self.rubber[c.compound],
                self.water,
                cap.min(traffic_cap),
            );
            strategy::decide(
                c,
                d,
                self.laps,
                self.water,
                forecast,
                self.flag >= 2,
                id / 2 == self.player,
                behind,
                pos,
                self.length * 0.001,
                self.mandatory && self.stage == 3 && self.laps >= 4 && self.water < 0.2,
            );
            let lane_target = if self.time < 2. {
                c.lane
            } else if gap < 32.
                && self.flag == 0
                && c.pit == 0
                && c.v + 0.5 > speed
                && k.abs() < 0.009
            {
                if lane >= 0. {
                    -3.1
                } else {
                    3.1
                }
            } else if behind < 0.55 && d.skill[4] > 0.85 {
                1.15
            } else {
                0.
            };
            c.aim = if c.pit > 0 { 10.6 } else { lane_target };
            // Avoid closing an occupied lane during a side-by-side contest.
            if c.pit == 0 {
                for (j, &(s, l, _, pit, running)) in positions.iter().enumerate() {
                    if j == id || !running || pit != 0 || (s - c.s).abs() > 9.5 {
                        continue;
                    }
                    if l > c.lane {
                        c.aim = c.aim.min(l - 2.37)
                    } else {
                        c.aim = c.aim.max(l + 2.37)
                    }
                }
                c.aim = c.aim.clamp(-5.8, 5.8);
            }
            if gap < 65. && c.pit == 0 && ((c.lane - lane).abs() < 2.65 || self.flag != 0) {
                let margin = if self.flag == 3 { 14. } else { 8.2 };
                let closing = ((gap - margin) * 0.68).clamp(-9., 32.);
                c.target = c.target.min((speed + closing).max(3.));
            }
            if c.pit > 0 {
                c.target = c.target.min(22.);
                if c.pit == 1 {
                    c.target = c.target.min(
                        (2. * 12. * (c.pit_line - 143. + (c.id / 2) as f64 * 14. - c.s).max(0.))
                            .sqrt(),
                    )
                }
            }
        }
    }
    pub fn run(&mut self, steps: u32) {
        for _ in 0..steps {
            if self.finished {
                break;
            }
            self.ticks += 1;
            self.time = self.ticks as f64 * DT;
            if self.ticks % 25 == 1 {
                if self.flag > 0 && self.time >= self.until {
                    self.flag = 0;
                    self.log("绿旗 · 恢复比赛".into())
                }
                self.climate();
                self.plan()
            }
            if self.flag == 4 {
                continue;
            }
            let mut notices = Vec::new();
            let mut crew_busy = [false; 10];
            for c in &self.cars {
                if c.pit == 2 {
                    crew_busy[c.id / 2] = true;
                }
            }
            let mut failure = false;
            for c in &mut self.cars {
                if !c.active() || self.time < 0.12 + 0.65 * (1. - self.drivers[c.id].skill[6]) {
                    continue;
                }
                let old = c.s;
                let line = (c.lap + 1) as f64 * self.length;
                if let Some((lap, compound)) = c.scheduled {
                    if c.lap + 1 == lap && line - c.s < 650. {
                        c.request = Some(compound);
                        c.scheduled = None;
                    }
                }
                if c.request.is_some()
                    && c.pit == 0
                    && line - c.s < 290.
                    && line - c.s > 245.
                    && c.lap + 1 < self.laps
                {
                    c.pit = 1;
                    c.pit_line = line;
                    c.aim = 10.6;
                    c.target = 22.;
                    notices.push(format!("{} 驶入维修区", self.drivers[c.id].code));
                }
                if c.pit == 2 {
                    c.wait -= DT;
                    if c.wait <= 0. {
                        c.compound = c.request.take().unwrap();
                        c.stock[c.compound] -= 1;
                        c.tires = [tire::Tire::fresh(); 4];
                        c.stops += 1;
                        c.pit = 3;
                        c.stint = c.lap + 1;
                        c.wear = 0.;
                    }
                    continue;
                }
                if c.pit == 3 && c.s >= c.pit_line + 175. {
                    c.pit = 0;
                }
                c.lateral += ((c.aim - c.lane) * 1.95 - c.lateral).clamp(-4., 4.) * DT * 3.;
                c.lane += (c.lateral.clamp(-4., 4.)) * DT;
                let k = self.track.curvature[self.track.index(c.s)];
                let scale = (22. / self.distance as f64).clamp(1., 6.);
                c.step(
                    &self.teams[c.id / 2],
                    &self.drivers[c.id],
                    k,
                    self.rubber[c.compound],
                    self.water,
                    self.air,
                    self.road,
                    scale,
                );
                let box_s = c.pit_line - 143.25 + (c.id / 2) as f64 * 14.;
                if c.pit == 1 && crew_busy[c.id / 2] && c.s > box_s - 6. {
                    c.v = 0.;
                    c.s = old.max(box_s - 6.);
                    c.throttle = 0.;
                    c.brake = 1.;
                } else if c.pit == 1 && c.s >= box_s {
                    crew_busy[c.id / 2] = true;
                    c.pit = 2;
                    c.wait = 3.8 - self.teams[c.id / 2].staff[1] as f64 * 0.016;
                    c.throttle = 0.;
                    c.brake = 1.;
                    c.down = 0.;
                    c.drag = 0.;
                    c.ax = 0.;
                    c.ay = 0.;
                    c.chassis = [0.; 6];
                    c.v = 0.;
                }
                if !c.out.is_empty() {
                    failure = true;
                    notices.push(format!("{} 退赛 · {}", self.drivers[c.id].code, c.out));
                    continue;
                }
                for j in 0..2 {
                    let gate = line - self.length * (2 - j) as f64 / 3.;
                    if old < gate && c.s >= gate && c.splits[j] == 0. {
                        c.splits[j] = self.time - DT * (c.s - gate) / (c.s - old) - c.crossed;
                    }
                }
                if old < line && c.s >= line {
                    let at = self.time - DT * (c.s - line) / (c.s - old);
                    c.lap += 1;
                    c.last = at - c.crossed;
                    c.crossed = at;
                    c.times.push(c.last);
                    c.sectors
                        .push([c.splits[0], c.splits[1] - c.splits[0], c.last - c.splits[1]]);
                    c.splits = [0.; 2];
                    if c.best == 0. || c.best > c.last {
                        c.best = c.last
                    }
                    if c.lap == self.laps {
                        let penalty = if self.stage == 3
                            && self.laps >= 4
                            && self.mandatory
                            && c.stops == 0
                            && self.weather < 2
                        {
                            25.
                        } else {
                            0.
                        };
                        c.finish = at + penalty;
                        notices.push(format!(
                            "{} 冲线{}",
                            self.drivers[c.id].code,
                            if penalty > 0. {
                                " · 未进站 +25s"
                            } else {
                                ""
                            }
                        ));
                    }
                }
            }
            if failure {
                self.flag = if self.water > 0.5 { 3 } else { 2 };
                self.until = self.time + 22.;
            }
            for msg in notices {
                self.log(msg)
            }
            if self.ticks % 5 == 0 {
                self.separate()
            }
            if self.ticks % 25 == 0 && self.cars.iter().all(|c| !c.active()) {
                self.complete();
            }
        }
    }
    fn separate(&mut self) {
        for a in 0..20 {
            for b in a + 1..20 {
                let (l, r) = self.cars.split_at_mut(b);
                let (x, y) = (&mut l[a], &mut r[0]);
                if !x.active() || !y.active() || x.pit > 0 || y.pit > 0 {
                    continue;
                }
                let ds = x.s - y.s;
                if ds.abs() > 5.55 && (ds.abs() - self.length).abs() > 5.55 {
                    continue;
                }
                let ds = if ds.abs() > self.length * 0.5 {
                    ds - ds.signum() * self.length
                } else {
                    ds
                };
                if (x.lane - y.lane).abs() < 2.13 {
                    let (front, back) = if ds > 0. { (x, y) } else { (y, x) };
                    let side = if back.lane >= front.lane { 1. } else { -1. };
                    if ds.abs() < 5.55 {
                        if (back.v - front.v) > 6. && ds.abs() > 5. {
                            self.contacts += 1;
                        }
                        if (back.lane - front.lane).abs() > 1.7 || ds.abs() < 3. {
                            back.lane = (front.lane + side * 2.14).clamp(-5.7, 5.7);
                            back.lateral = 0.;
                        } else {
                            back.s -= 5.55 - ds.abs();
                            back.v = back.v.min(front.v);
                        }
                    }
                }
            }
        }
    }
    fn complete(&mut self) {
        self.finished = true;
        self.rank();
        if self.stage <= 1 {
            let cars = &self.cars;
            self.order.sort_by(|&a, &b| {
                let key = |i: usize| if cars[i].best > 0. { cars[i].best } else { 1e9 };
                key(a).total_cmp(&key(b))
            });
            if self.stage == 1 {
                self.grid = self.order.clone()
            }
        }
        if self.stage >= 2 {
            let points = if self.stage == 2 {
                [8, 7, 6, 5, 4, 3, 2, 1, 0, 0]
            } else {
                [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
            };
            for (p, &id) in self.order.iter().enumerate() {
                if self.cars[id].finish > 0. {
                    let score = *points.get(p).unwrap_or(&0);
                    self.drivers[id].points += score;
                    self.teams[id / 2].points += score;
                    let learn = self.drivers[id].skill[9] * 0.001;
                    self.drivers[id].skill[0] = (self.drivers[id].skill[0] + learn).min(1.);
                }
            }
        }
        if self.stage == 3 {
            for (i, t) in self.teams.iter_mut().enumerate() {
                let best = self.order.iter().position(|&id| id / 2 == i).unwrap() + 1;
                let good = best <= t.target;
                t.reputation = (t.reputation + if good { 2 } else { -1 }).clamp(0, 100);
                let income = if t.sponsor == 0 {
                    1750 + (21 - best as i32) * 33
                } else {
                    1050 + if good { 2100 } else { 0 }
                };
                t.post("分站赞助", income + t.reputation * 3);
                t.post(
                    "工资与运营",
                    -(self.drivers[i * 2].salary
                        + self.drivers[i * 2 + 1].salary
                        + t.staff.iter().sum::<u32>() as i32 * 2),
                );
                t.progress(2);
                if i != self.player && t.project.is_none() {
                    let _ = t.research((i + self.round) % 7);
                }
                if i == self.player {
                    self.history.insert(
                        0,
                        format!(
                            "{} · R{:02}   最佳 P{}   车队积分 {}",
                            self.year,
                            self.round + 1,
                            best,
                            t.points
                        ),
                    );
                }
            }
        }
        self.log("方格旗 · 赛段结束".into());
    }
}
impl Game {
    pub fn track_json(&self) -> String {
        serde_json::to_string(&self.track.points).unwrap()
    }
}
