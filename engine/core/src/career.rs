use serde::{Deserialize, Serialize};
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Driver {
    pub name: String,
    pub code: String,
    pub number: u32,
    pub skill: [f64; 10],
    pub points: u32,
    pub contract: u32,
    pub salary: i32,
}
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Team {
    pub name: String,
    pub color: String,
    pub balance: i32,
    pub facilities: u32,
    pub staff: [u32; 4],
    pub reputation: i32,
    pub sponsor: usize,
    pub parts: [u32; 7],
    pub project: Option<Project>,
    pub wind: u32,
    pub cfd: u32,
    pub points: u32,
    pub ledger: Vec<(String, i32)>,
    pub power: f64,
    pub aero: f64,
    pub target: usize,
}
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Project {
    pub part: usize,
    pub weeks: u32,
    pub gain: u32,
}
pub const COST: [i32; 7] = [1450, 1650, 2400, 1380, 1200, 980, 2800];
pub const NAMES: [&str; 7] = ["前翼", "后翼", "底板", "侧箱", "悬挂", "制动", "整车气动"];
impl Team {
    pub fn post(&mut self, reason: &str, amount: i32) {
        self.balance += amount;
        self.ledger.insert(0, (reason.to_owned(), amount));
        self.ledger.truncate(40)
    }
    pub fn spend(&mut self, reason: &str, cost: i32) -> Result<(), String> {
        if self.balance < cost {
            return Err("可用预算不足".into());
        }
        self.post(reason, -cost);
        Ok(())
    }
    pub fn research(&mut self, p: usize) -> Result<(), String> {
        if p >= 7 || self.project.is_some() {
            return Err("设计部门已有项目".into());
        }
        let w = 4 + p as u32;
        let c = 8 + p as u32 * 2;
        if self.wind < w || self.cfd < c || self.parts[p] >= self.facilities * 4 {
            return Err("资源不足或达到设施研发上限".into());
        }
        self.spend(NAMES[p], COST[p])?;
        self.wind -= w;
        self.cfd -= c;
        self.project = Some(Project {
            part: p,
            weeks: ((4 + p as u32 / 2) * 80 / (self.staff[2] + self.staff[3] / 4)).max(1),
            gain: 1 + (self.staff[0] >= 85) as u32,
        });
        Ok(())
    }
    pub fn progress(&mut self, weeks: u32) {
        if let Some(project) = &mut self.project {
            project.weeks = project.weeks.saturating_sub(weeks);
            if project.weeks == 0 {
                self.parts[project.part] =
                    (self.parts[project.part] + project.gain).min(self.facilities * 4);
                self.project = None;
            }
        }
    }
}
pub fn grid() -> (Vec<Team>, Vec<Driver>) {
    let teams = [
        "Solara GP",
        "Veloce",
        "Apex Racing",
        "Nordlicht",
        "Mariner",
        "Kestrel",
        "Orion",
        "Strada",
        "Helix",
        "Sable",
    ];
    let colors = [
        "#ff493e", "#ff9418", "#c1fa38", "#45cfff", "#2881ff", "#e469fc", "#18dbc3", "#f7de43",
        "#fc6390", "#acb7c7",
    ];
    let roster = [
        ("L. Moretti", "MOR", 16),
        ("A. Rossi", "ROS", 25),
        ("N. Vogel", "VOG", 7),
        ("T. Blake", "BLA", 42),
        ("林  远", "LIN", 12),
        ("E. Costa", "COS", 27),
        ("M. Klein", "KLE", 89),
        ("L. Frost", "FRO", 14),
        ("Y. Mori", "MRI", 21),
        ("K. Park", "PAR", 37),
        ("J. Hardy", "HAR", 71),
        ("R. Costa", "RCO", 50),
        ("F. Saad", "SAA", 17),
        ("A. Chen", "CHE", 28),
        ("I. Novak", "NOV", 31),
        ("P. Silva", "SIL", 18),
        ("D. Lee", "LEE", 9),
        ("S. Martin", "MAR", 39),
        ("C. Scott", "SCO", 47),
        ("E. Duran", "DUR", 8),
        ("D. Ortega", "ORT", 44),
        ("陈  旭", "XCH", 66),
        ("S. Weiss", "WEI", 81),
        ("Z. King", "KIN", 22),
    ];
    let ts = teams
        .iter()
        .enumerate()
        .map(|(i, t)| Team {
            name: t.to_string(),
            color: colors[i].into(),
            balance: 18600,
            facilities: 2,
            staff: [76, 79, 72, 74],
            reputation: 82 - i as i32 * 3,
            sponsor: 0,
            parts: [0; 7],
            project: None,
            wind: 48,
            cfd: 96,
            points: 0,
            ledger: vec![("初始预算".into(), 18600)],
            power: 548000. - i as f64 * 2300.,
            aero: 1.02 - i as f64 * 0.006,
            target: i + 2,
        })
        .collect();
    let ds = roster
        .iter()
        .enumerate()
        .map(|(i, (n, c, k))| Driver {
            name: n.to_string(),
            code: c.to_string(),
            number: *k,
            skill: std::array::from_fn(|j| {
                (0.72
                    + ((i * 17 + j * 11 + i * j * 5 + 13) % 27) as f64 * 0.01
                    + if j == 0 && i < 6 { 0.04 } else { 0. })
                .min(0.99)
            }),
            points: 0,
            contract: if i >= 20 { 0 } else { 2 },
            salary: if i >= 20 {
                350 + (i as i32 - 20) * 110
            } else {
                510 - i as i32 * 9
            },
        })
        .collect();
    (ts, ds)
}
