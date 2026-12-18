use serde::{Deserialize, Serialize};
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Track {
    pub points: Vec<[f64; 2]>,
    pub curvature: Vec<f64>,
    pub length: f64,
}
impl Track {
    pub fn build(idx: usize) -> Self {
        let mut pts = vec![
            [0., 0.],
            [260., 0.],
            [460., 0.],
            [575., 75.],
            [535., 205.],
            [335., 235.],
            [235., 335.],
            [355., 430.],
            [460., 550.],
            [345., 710.],
            [15., 745.],
            [-80., 620.],
            [-230., 595.],
            [-420., 745.],
            [-645., 620.],
            [-600., 445.],
            [-395., 335.],
            [-490., 180.],
            [-420., 35.],
            [-255., 0.],
        ];
        match idx % 3 {
            1 => {
                pts.splice(
                    5..10,
                    [[370., 405.], [460., 610.], [325., 810.], [-110., 840.]],
                );
                pts.remove(14);
            }
            2 => {
                pts.splice(
                    6..13,
                    [
                        [145., 190.],
                        [65., 320.],
                        [120., 490.],
                        [-55., 575.],
                        [-250., 390.],
                        [-420., 550.],
                    ],
                );
            }
            _ => {}
        }
        let n = pts.len();
        let mut points = vec![pts[0]];
        let mut prev = pts[0];
        let mut arc = 0.;
        for i in 0..n {
            let [a, b, c, d] = [n - 1, 0, 1, 2].map(|j| pts[(i + j) % n]);
            for step in 1..=500 {
                let t = step as f64 / 500.;
                let p = [0, 1].map(|j| {
                    b[j] + 0.5
                        * t
                        * ((c[j] - a[j])
                            + t * ((2. * a[j] - 5. * b[j] + 4. * c[j] - d[j])
                                + t * (3. * (b[j] - c[j]) + d[j] - a[j])))
                });
                let delta = [0, 1].map(|j| p[j] - prev[j]);
                let ds = f64::hypot(delta[0], delta[1]);
                if arc + ds >= 2. {
                    points.push([0, 1].map(|j| prev[j] + (2. - arc) / ds * delta[j]));
                    arc -= 2.;
                }
                arc += ds;
                prev = p;
            }
        }
        if arc < 1. {
            points.pop();
        }
        let n = points.len();
        let curvature = (0..n)
            .map(|i| {
                let [a, b, c] = [n - 6, 0, 6].map(|j| points[(i + j) % n]);
                let u = [0, 1].map(|k| b[k] - a[k]);
                let v = [0, 1].map(|k| c[k] - b[k]);
                (u[0] * v[1] - u[1] * v[0]) / 1728.
            })
            .collect();
        Self {
            points,
            curvature,
            length: n as f64 * 2.,
        }
    }
    pub fn index(&self, x: f64) -> usize {
        (x.rem_euclid(self.length) * 0.5) as usize % self.points.len()
    }
}
