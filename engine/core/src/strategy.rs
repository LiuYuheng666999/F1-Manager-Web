use crate::{career::*, vehicle::Car};
pub fn decide(
    c: &mut Car,
    d: &Driver,
    laps: u32,
    water: f64,
    forecast: f64,
    neutral: bool,
    managed: bool,
    behind: f64,
    rank: usize,
    km: f64,
    mandatory: bool,
) {
    let left = laps.saturating_sub(c.lap);
    // Compare feasible dry stints using a quadratic time penalty and a wear cliff.
    let units = (22. / laps as f64).clamp(1., 6.) * km / 4.;
    let loss = |compound: usize, age: f64, len: u32| {
        let rate = [0.057, 0.041, 0.028, 0.046, 0.05][compound] * units;
        let n = len as f64;
        let end = age + n * rate;
        n * ([0., 0.48, 0.93, 1.2, 1.6][compound] + 2.7 * (age * age + age * end + end * end) / 3.)
            + 38. * (end - 0.81).max(0.).powi(2)
    };
    let fraction = ([0.41, 0.54, 0.66, 0.5, 0.5][c.compound]
        + 0.07 * (d.skill[2] - 0.85)
        + 0.025 * ((c.id / 2) % 3) as f64)
        .min(0.78);
    c.window = ((laps as f64 * fraction).round() as u32).clamp(1, laps.saturating_sub(1).max(1));
    c.risk = (0.018 + water * 0.064 + 0.032 * (c.gap < 0.65) as u8 as f64).min(1.);
    let mut next = 1;
    if c.stops == 0 && c.compound < 3 && left > 1 {
        let base = c.window as f64;
        let mut best = f64::INFINITY;
        for lap in c.lap + 1..laps {
            for compound in 0..3 {
                if c.stock[compound] == 0 || compound == c.compound {
                    continue;
                }
                let now = lap == c.lap + 1;
                let traffic = if now && behind < 1.4 { 0.55 } else { 0. };
                let pit = if now && neutral {
                    10.
                } else {
                    19. - c.risk * 8.
                };
                let score = loss(c.compound, c.wear, lap - c.lap)
                    + loss(compound, 0., laps - lap)
                    + pit
                    + traffic
                    + 0.21 * (lap as f64 - base).abs();
                if score < best {
                    best = score;
                    c.window = lap;
                    next = compound
                }
            }
        }
    }
    if managed && !c.auto_pit {
        return;
    }
    let attack = c.gap < 1.2 && c.gap > 0. && d.skill[3] > 0.76;
    let defend = behind < 0.95 && d.skill[4] > 0.79;
    if !managed {
        c.pace = if c.wear > 0.7 || neutral {
            0
        } else if attack || defend || left <= 2 {
            2
        } else {
            1
        };
        c.ers = if neutral || c.battery < 0.32 {
            0
        } else if attack || defend || left == 1 {
            2
        } else {
            1
        };
        c.mix = if c.fuel < km * left as f64 * 0.29 {
            0
        } else if attack && c.fuel > km * left as f64 * 0.335 {
            2
        } else {
            1
        };
    }
    if c.request.is_some()
        || c.pit != 0
        || left < 2
        || (c.stops > 0 && c.lap == c.stint && c.wear < 0.6 && water < 0.27 && c.compound < 3)
    {
        return;
    }
    // Defer the call until the approach to pit entry; evaluate rain crossover on the out-lap.
    let approach = (c.lap + 1) as f64 * km * 1000. - c.s;
    if approach > 650. || approach < 295. {
        return;
    }
    let expected = forecast * 0.86 + water * 0.14;
    let optimal = if expected > 0.64 {
        4
    } else if expected > 0.24 {
        3
    } else if c.stops == 0 && c.compound < 3 {
        next
    } else if left <= 3 && c.compound != 0 {
        0
    } else if c.compound == 1 {
        2
    } else {
        1
    };
    let mismatch = (expected > 0.31 && c.compound < 3)
        || (expected < 0.20 && c.compound >= 3)
        || (expected > 0.72 && c.compound == 3)
        || (expected < 0.53 && c.compound == 4);
    let undercut = attack && rank > 0 && c.id / 2 % 2 == 1 && c.lap + 2 >= c.window;
    let due = mandatory && c.stops == 0 && c.lap + 1 >= c.window;
    if mismatch
        || c.wear > 0.77
        || due
        || (neutral && c.wear > 0.46 && left > 3)
        || (undercut && c.stops == 0 && mandatory)
    {
        if let Some(i) = if expected > 0.24 {
            [optimal, 3, 4, 1, 2, 0]
        } else {
            [optimal, 1, 2, 0, 3, 4]
        }
        .into_iter()
        .find(|&i| {
            c.stock[i] > 0 && (i != c.compound || (i >= 3 && expected > 0.24 && c.wear > 0.46))
        }) {
            c.request = Some(i)
        }
    }
}
