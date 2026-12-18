use paddock::Game;
use rayon::prelude::*;
use std::time::Instant;
fn race(n: usize) -> [f64; 11] {
    let mut g = Game::new();
    g.distance = 4 + (n % 7) as u32;
    g.weather = n / 3 % 4;
    g.season = vec![n % 3];
    g.grid.rotate_left(n % 20);
    g.year += n as u32;
    g.reset();
    let mut vmax: f64 = 0.;
    let mut tmax: f64 = 0.;
    let mut wear: f64 = 0.;
    let mut invalid = 0.;
    let mut passes = 0.;
    while !g.finished && g.time < 2700. {
        let prev = g.order.clone();
        for c in &mut g.cars[4..6] {
            if c.stops == 0
                && c.pit == 0
                && c.lap + 1 >= c.window
                && c.lap + 1 < g.laps
                && g.mandatory
            {
                c.request = Some(if g.water > 0.6 {
                    4
                } else if g.water > 0.2 {
                    3
                } else if c.compound == 1 {
                    0
                } else {
                    1
                })
            }
        }
        g.run(250);
        for (r, c) in g.cars.iter().enumerate() {
            if c.chassis.iter().any(|x| !x.is_finite())
                || !c.s.is_finite()
                || !c.v.is_finite()
                || !c.fuel.is_finite()
                || c.v > 115.
                || c.fuel < 0.
                || c.battery > 4.
                || c.battery < 0.
                || c.tires
                    .iter()
                    .any(|t| !t.temp.is_finite() || !(0.0..=1.0).contains(&t.wear))
            {
                invalid += 1.
            }
            vmax = vmax.max(c.v * 3.6);
            tmax = tmax.max(c.tires.iter().map(|t| t.temp).fold(0., f64::max));
            wear = wear.max(c.wear);
            if c.pit == 0
                && g.order.iter().position(|&x| x == r) < prev.iter().position(|&x| x == r)
            {
                passes += 1.
            }
        }
    }
    let dnf = g.cars.iter().filter(|c| !c.out.is_empty()).count();
    let pits = g.cars.iter().map(|c| c.stops).sum::<u32>();
    let maxpit = g.cars.iter().map(|c| c.stops).max().unwrap();
    if !g.finished {
        eprintln!(
            "STUCK {n} {:?}",
            g.cars
                .iter()
                .filter(|x| x.active())
                .map(|c| (c.s, c.v, c.pit, c.target))
                .collect::<Vec<_>>()
        )
    }
    if n == 0 {
        eprintln!("track {} m / car 4 laps {:?} / fuel {} / max wear {} / leader {:?} / temperatures {:?}",g.length,g.cars[4].times,g.cars[4].fuel,wear,g.cars[g.order[0]].times,g.cars[4].tires);
    }
    [
        g.finished as u8 as f64,
        g.time,
        dnf as f64,
        pits as f64,
        maxpit as f64,
        invalid,
        g.contacts as f64,
        vmax,
        tmax,
        passes,
        (g.order[0] / 2) as f64,
    ]
}
fn main() {
    if std::env::args().nth(1).as_deref() == Some("--endurance") {
        let mut g = Game::new();
        g.distance = 72;
        g.weather = 3;
        g.reset();
        for c in &mut g.cars {
            c.auto_pit = true;
        }
        let time = Instant::now();
        while !g.finished && g.time < 15000. {
            g.run(2500);
        }
        let dnfs: Vec<_> = g
            .cars
            .iter()
            .filter(|c| !c.out.is_empty())
            .map(|c| (&c.out, c.lap))
            .collect();
        println!("Endurance 72 laps: finished={} simulation_s={} runtime_s={:.3} DNF={:?} stops={:?} save_bytes={}",g.finished,g.time,time.elapsed().as_secs_f64(),dnfs,g.cars.iter().map(|c|c.stops).collect::<Vec<_>>(),g.save().len());
        assert!(g.finished && g.cars.iter().any(|c| c.lap == 72));
        return;
    }
    let count = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(100);
    let start = Instant::now();
    let f = race(0);
    let single = start.elapsed().as_secs_f64();
    eprintln!("single {:?} wall {:0.4}s x{:0.1}", f, single, f[1] / single);
    let start = Instant::now();
    let results: Vec<_> = (0..count).into_par_iter().map(race).collect();
    let wall = start.elapsed().as_secs_f64();
    let sum = |i: usize| results.iter().map(|r| r[i]).sum::<f64>();
    let max = |i: usize| results.iter().map(|r| r[i]).fold(0., f64::max);
    let mut winners = [0; 10];
    for r in &results {
        winners[r[10] as usize] += 1;
    }
    println!("count {count} threads {} wall {:0.3}s simulated {:0.1}s complete {} DNF {} stops {} maxStops {} invalid {} highClosing {} vmax {:0.1} tmax {:0.1} rankGains {} wins {:?}",rayon::current_num_threads(),wall,sum(1),sum(0),sum(2),sum(3),max(4),sum(5),sum(6),max(7),max(8),sum(9),winners);
    assert!(sum(0) == count as f64 && sum(5) == 0.);
}
