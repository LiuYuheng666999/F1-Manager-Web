use serde::{Deserialize, Serialize};
#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
pub struct Tire {
    pub temp: f64,
    pub wear: f64,
    pub thermal: f64,
    pub grain: f64,
    pub blister: f64,
    pub flash: f64,
    pub pressure: f64,
    pub load: f64,
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug)]
pub struct Rubber {
    pub mu: f64,
    pub optimum: f64,
    pub window: f64,
    pub abrasion: f64,
    pub wet: f64,
    pub heat: f64,
}
pub fn compounds() -> [Rubber; 5] {
    serde_json::from_str(include_str!("../../../data/tires.json")).unwrap()
}
impl Tire {
    pub fn fresh() -> Self {
        Self {
            temp: 73.,
            wear: 0.,
            thermal: 0.,
            grain: 0.,
            blister: 0.,
            flash: 0.,
            pressure: 23.,
            load: 1900.,
        }
    }
    pub fn grip(&self, r: Rubber, water: f64) -> f64 {
        let deviation = ((self.temp + self.flash - r.optimum).abs() - r.window).max(0.);
        let damage = 0.095 * self.wear
            + 0.31 * self.wear.powi(4)
            + self.thermal * 0.18
            + self.grain * 0.12
            + self.blister * 0.22;
        let pressure_loss = 0.002 * (self.pressure - 25.).powi(2);
        let water_mu = if r.wet < 0.6 {
            1. - (1. - r.wet) * water.sqrt()
        } else {
            1. + (r.wet - 1.) * water
        };
        r.mu * (1. - damage - pressure_loss - (deviation * 0.004).min(0.28)).clamp(0.38, 1.)
            * water_mu
    }
    pub fn advance(
        &mut self,
        r: Rubber,
        dt: f64,
        v: f64,
        load: f64,
        usage: f64,
        road: f64,
        air: f64,
        water: f64,
        care: f64,
        scale: f64,
    ) {
        self.load = load;
        let flex = load / 2100.;
        let stress = usage * usage * flex;
        let heat = r.heat * (0.0025 * v * flex + 0.019 * v * stress);
        self.flash += (stress * 4. - self.flash) * dt * 0.9;
        self.temp += dt
            * (heat
                - (self.temp - air) * (0.003 + 0.00013 * v + water * 0.016)
                - (self.temp - road) * 0.004
                - (self.temp - 105.).max(0.) * 0.024);
        self.pressure = (23. + 14.7) * (self.temp + 273.15) / 346.15 - 14.7;
        let hot = (self.temp + self.flash - r.optimum - r.window).max(0.);
        let cold = (r.optimum - r.window - self.temp).max(0.);
        // Reduce adhesive wear on a flooded surface. The coefficient is a tuning assumption.
        let water_film = 1. - 0.38 * water;
        let work = dt * v * (0.09 + stress) * (1.35 - 0.48 * care) * scale * 0.54 * water_film;
        self.wear = (self.wear
            + work
                * r.abrasion
                * (1.
                    + 0.0008 * hot * hot
                    + 0.25 * self.wear
                    + (0.003 * (self.pressure - 25.).powi(2))))
        .min(1.);
        self.thermal = (self.thermal + dt * hot * hot * 0.0000009).min(1.);
        self.grain =
            (self.grain + dt * (cold * stress * 0.00012 - 0.007 * self.grain)).clamp(0., 1.);
        self.blister = (self.blister + dt * (hot - 14.).max(0.) * stress * 0.0003).min(1.);
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn heat_cycles() {
        let [s, _, h, _, w] = compounds();
        let mut a = Tire::fresh();
        let mut b = a;
        for _ in 0..2500 {
            a.advance(s, 0.04, 65., 3200., 0.78, 39., 23., 0., 0.8, 1.);
            b.advance(h, 0.04, 65., 3200., 0.78, 39., 23., 0., 0.8, 1.)
        }
        assert!(a.temp > 73. && a.wear > b.wear && a.grip(s, 0.9) < a.grip(w, 0.9));
    }
}
