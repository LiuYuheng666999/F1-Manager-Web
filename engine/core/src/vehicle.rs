use crate::{career::*, tire::*, track::Track};
use serde::{Deserialize, Serialize};
pub const DT: f64 = 1. / 250.;
#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Car {
    pub id: usize,
    pub s: f64,
    pub v: f64,
    pub lane: f64,
    pub lateral: f64,
    pub aim: f64,
    pub target: f64,
    pub lap: u32,
    pub last: f64,
    pub best: f64,
    pub crossed: f64,
    pub times: Vec<f64>,
    #[serde(default)]
    pub splits: [f64; 2],
    #[serde(default)]
    pub sectors: Vec<[f64; 3]>,
    #[serde(default)]
    pub scheduled: Option<(u32, usize)>,
    pub finish: f64,
    pub out: String,
    pub ax: f64,
    pub ay: f64,
    pub steer: f64,
    /// Pitch, roll (rad) and sprung compression (m), followed by their time derivatives.
    #[serde(default)]
    pub chassis: [f64; 6],
    pub throttle: f64,
    pub brake: f64,
    pub mass: f64,
    pub drag: f64,
    pub down: f64,
    pub rpm: f64,
    pub gear: u8,
    pub fuel: f64,
    pub battery: f64,
    pub boost: f64,
    pub temp: f64,
    pub turbo: f64,
    pub condition: [f64; 6],
    pub compound: usize,
    pub tires: [Tire; 4],
    pub stock: [u8; 5],
    pub pace: usize,
    pub ers: usize,
    pub mix: usize,
    pub drs: bool,
    pub tow: f64,
    pub stops: u32,
    pub request: Option<usize>,
    pub pit: u8,
    pub wait: f64,
    pub pit_line: f64,
    pub window: u32,
    pub gap: f64,
    pub delta: f64,
    pub start: f64,
    pub wear: f64,
    pub mu: f64,
    pub stint: u32,
    #[serde(default)]
    pub auto_pit: bool,
    #[serde(default)]
    pub hazard: [f64; 6],
    #[serde(default)]
    pub limit: [f64; 6],
    #[serde(default)]
    pub risk: f64,
}
impl Car {
    pub fn new(
        id: usize,
        grid: usize,
        laps: u32,
        km: f64,
        water: f64,
        condition: [f64; 6],
    ) -> Self {
        let compound = if water > 0.6 {
            4
        } else if water > 0.2 {
            3
        } else {
            [0, 1, 1, 0, 1, 0, 2][id % 7]
        };
        let mut stock = [3, 3, 2, 3, 3];
        stock[compound] -= 1;
        let start = -(grid as f64) * 8.;
        Self {
            id,
            s: start,
            start,
            v: 0.,
            lane: if grid % 2 == 0 { -2.25 } else { 2.25 },
            lateral: 0.,
            aim: 0.,
            target: 0.,
            lap: 0,
            last: 0.,
            best: 0.,
            crossed: 0.,
            times: vec![],
            splits: [0.; 2],
            sectors: vec![],
            scheduled: None,
            finish: 0.,
            out: String::new(),
            ax: 0.,
            ay: 0.,
            steer: 0.,
            chassis: [0.; 6],
            throttle: 0.,
            brake: 0.,
            mass: 798. + km * laps as f64 * 0.347 + 1.6,
            drag: 0.,
            down: 0.,
            rpm: 4200.,
            gear: 1,
            fuel: km * laps as f64 * 0.347 + 1.6,
            battery: 3.4,
            boost: 0.,
            temp: 85.,
            turbo: 0.35,
            condition,
            compound,
            tires: [Tire::fresh(); 4],
            stock,
            pace: 1,
            ers: 1,
            mix: 1,
            drs: false,
            tow: 0.,
            stops: 0,
            request: None,
            pit: 0,
            wait: 0.,
            pit_line: 0.,
            window: (laps / 2).max(1),
            gap: 0.,
            delta: 0.,
            wear: 0.,
            mu: 1.6,
            stint: 0,
            auto_pit: false,
            hazard: [0.; 6],
            limit: [1.; 6],
            risk: 0.,
        }
    }
    pub fn active(&self) -> bool {
        self.finish == 0. && self.out.is_empty()
    }
    pub fn plan(&mut self, t: &Team, d: &Driver, track: &Track, r: Rubber, water: f64, limit: f64) {
        self.mu = self.tires.iter().map(|x| x.grip(r, water)).sum::<f64>() * 0.25;
        self.wear = self.tires.iter().map(|x| x.wear).fold(0., f64::max);
        let skill = d.skill;
        let focus = 1. - (1. - skill[8]) * 0.09 * (self.gap < 0.6) as i32 as f64;
        let consistency =
            1. - (1. - skill[1]) * 0.05 * (1. + (self.s * 0.006 + self.id as f64).sin());
        let ability =
            (0.898 + 0.105 * skill[0] - (1. - skill[5]) * water * 0.17) * focus * consistency;
        let pace = [0.951, 0.985, 1.][self.pace] * ability;
        let m = 798. + self.fuel;
        let grip = self.mu * pace * (1. + t.parts[4] as f64 * 0.004);
        let mut target = limit.min(102. * pace);
        let i = track.index(self.s);
        let n = track.points.len();
        for j in (0..=160).step_by(3) {
            let k = track.curvature[(i + j) % n].abs();
            let demand = k - grip
                * (2.48
                    + 0.017 * t.parts[0] as f64
                    + 0.018 * t.parts[1] as f64
                    + 0.022 * t.parts[2] as f64
                    + 0.011 * t.parts[6] as f64)
                * t.aero
                / m;
            if demand > 0.0001 {
                let vmax_sq = grip * 9.81 / demand;
                let margin = 5. + self.v * (0.16 + (1. - skill[7]) * 0.18);
                let dist = (j as f64 * 2. - margin).max(0.);
                target = target.min((vmax_sq + 2. * (grip * 9.5 + 3.) * dist).sqrt());
            }
        }
        self.target = target;
    }
    pub fn step(
        &mut self,
        t: &Team,
        d: &Driver,
        k: f64,
        r: Rubber,
        water: f64,
        air: f64,
        road: f64,
        scale: f64,
    ) {
        let v = self.v;
        let parts = t.parts.map(|x| x as f64);
        let m = 798. + self.fuel + parts.iter().sum::<f64>() * 0.27;
        self.mass = m;
        let q = 0.5 * (1.225 * 288. / (273. + air)) * v * v;
        let front = q * (1.23 + 0.035 * parts[0]) * (1. - 0.16 * self.tow);
        let rear = q * (1.61 + 0.036 * parts[1]) * (if self.drs { 0.73 } else { 1. });
        let height_effect =
            1. + 0.9 * self.chassis[2].clamp(0., 0.035) - 0.54 * self.chassis[0].abs();
        let floor = q * (2.15 + 0.044 * parts[2] + 0.021 * parts[6]) * height_effect;
        self.down = (front + rear + floor) * t.aero * (1. - 0.09 * self.tow);
        self.drag = drag(q, self.drs, self.tow, parts);
        let normal = m * 9.81 + self.down;
        let capacity = self.mu * normal * (1. + parts[4] * 0.004);
        // Allocate lateral force first, reserving braking grip when overspeed.
        let reserve = if self.target < v { 0.828 } else { 1. };
        let lat = (m * v * v * k).clamp(-capacity * reserve, capacity * reserve);
        let available = (capacity * capacity - lat * lat).max(0.).sqrt();
        let error = self.target - v;
        self.throttle = (error * 0.55).clamp(0., 1.);
        self.brake = (-error * 0.24).clamp(0., 1.);
        self.turbo += (self.throttle - self.turbo) * DT * 4.;
        let ice = t.power
            * (0.79 + 0.21 * self.turbo)
            * [0.86, 1., 1.04][self.mix]
            * self.throttle
            * (1. - (self.temp - 112.).max(0.) * 0.01).max(0.6)
            * (1. - self.condition[0] * 0.06);
        let electric = if self.ers == 0 || v < 14. || self.battery < 0.015 {
            0.
        } else {
            [0., 67000., 120000.][self.ers] * self.throttle
        };
        let drive =
            ((ice + electric) / v.max(8.)).min(available * (0.62 + 0.17 * (v / 70.).min(1.)));
        let decel = (m * (44. + parts[5] * 0.55) * self.brake).min(available);
        let inertia = m + 17.;
        self.ax = (drive - decel - self.drag - normal * 0.012) / inertia;
        self.ay = lat / m;
        // Linear spring/damper modes. Moments about the sprung CG, semi-implicit integration.
        let moments = [
            self.ax * m * 0.32 + 1.78 * (rear - front),
            -self.ay * m * 0.32,
            self.down,
        ];
        let inertia_body = [1120., 315., m - 68.];
        let stiffness = [430000., 398000. + parts[4] * 2400., 695000.];
        let damping = [31200., 14600., 30700.];
        for i in 0..3 {
            let torque =
                moments[i] - stiffness[i] * self.chassis[i] - damping[i] * self.chassis[i + 3];
            self.chassis[i + 3] += torque / inertia_body[i] * DT;
            self.chassis[i] += self.chassis[i + 3] * DT;
        }
        self.v = (v + self.ax * DT).max(0.);
        self.s += (v + self.v) * 0.5 * DT;
        self.gear = 1 + ((v / 11.8) as u8).min(7);
        self.rpm = if v < 10. {
            4200. + v * 530.
        } else {
            7800. + (v % 11.8) * 460.
        };
        self.steer = (3.56 * k).atan() + self.lateral / v.max(15.);
        // Split actually delivered shaft power across ICE and motor.
        let share = electric / (ice + electric).max(1.);
        self.boost = share * drive * v;
        let combustion = ice.min(drive * v.max(8.) * (1. - share));
        let harvest = (decel * v * 0.62).min(if self.ers == 0 { 210000. } else { 135000. });
        self.battery = (self.battery + DT * (harvest - self.boost / 0.94) * 1e-6).clamp(0., 4.);
        self.fuel = (self.fuel - DT * (0.00065 + combustion / (43e6 * 0.465))).max(0.);
        self.temp += DT
            * (combustion / 235000.
                - (self.temp - air)
                    * (0.01 + 0.00030 * v)
                    * (1. + 0.03 * parts[3])
                    * (1. - 0.24 * self.tow));
        let fore = (0.455 * m * 9.81 + front + floor * 0.44 - m * self.ax * 0.32 / 3.56)
            .clamp(0.14 * normal, 0.82 * normal);
        let lateral = m * self.ay * 0.32 / 1.63;
        let use_ratio = lat.hypot(drive - decel) / capacity.max(1.);
        for (i, tire) in self.tires.iter_mut().enumerate() {
            let axle = if i < 2 { fore } else { normal - fore };
            let load = axle * 0.5
                + (if i % 2 == 0 { 1. } else { -1. })
                    * (lateral * 0.5).clamp(-0.43 * axle, 0.43 * axle);
            let stress = use_ratio.min(1.3)
                * (if i < 2 {
                    1. + 0.15 * self.brake
                } else {
                    1. + 0.10 * self.throttle
                })
                * [0.88, 1., 1.11][self.pace];
            tire.advance(r, DT, v, load, stress, road, air, water, d.skill[2], scale);
        }
        let heat = 1. + (self.temp - 100.).max(0.) * 0.05;
        let usage = [
            heat * self.throttle,
            self.ax.abs() * 0.05,
            self.boost.abs() / 1e5,
            self.turbo * heat,
            self.ay.abs() * 0.04,
            self.brake * 2.,
        ];
        for (i, x) in self.condition.iter_mut().enumerate() {
            *x += DT * (0.18 + usage[i]) * (1. + *x * 0.7)
                / ((12500. + 950. * parts[i]) * (0.75 + t.staff[1] as f64 * 0.003));
            // Integrated survival hazard. Components share a time base, not a draw per frame.
            self.hazard[i] += DT * (0.05 + usage[i]) * (0.08 + *x * *x * 30.) * heat
                / (80000. + 4200. * parts[i])
                * (1.4 - 0.005 * t.staff[1] as f64);
            if *x >= 1. || self.hazard[i] > self.limit[i] {
                self.out = ["引擎", "变速箱", "电池", "涡轮", "悬挂", "制动"][i].to_owned()
            }
        }
        if self.fuel <= 0. {
            self.out = "燃油耗尽".into()
        }
    }
}
pub fn drag(q: f64, drs: bool, tow: f64, p: [f64; 7]) -> f64 {
    q * (1.12 + 0.011 * p[0] + 0.015 * p[1] - 0.009 * p[6] - 0.005 * p[3])
        * (1. - 0.27 * tow)
        * if drs { 0.77 } else { 1. }
}
