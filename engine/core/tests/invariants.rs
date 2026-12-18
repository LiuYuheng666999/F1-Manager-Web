use paddock::{vehicle::drag, Game};
use proptest::prelude::*;
proptest! {
 #![proptest_config(ProptestConfig::with_cases(20))]
 #[test]fn drag_order(speed in 1f64..100., tow in 0f64..1.){
 let q=0.6*speed*speed;
 let f=drag(q,false,tow,[0.;7]);
 prop_assert!(drag(q,true,tow,[0.;7])<f&&f>0.);
 prop_assert!((drag(q*4.,false,tow,[0.;7])-4.*f).abs()<1e-7);
 }
}
#[test]
fn braking_and_recovery() {
    let mut g = Game::new();
    let c = &mut g.cars[0];
    c.v = 80.;
    c.target = 0.;
    c.battery = 2.;
    let start = c.s;
    for _ in 0..1600 {
        c.step(
            &g.teams[0],
            &g.drivers[0],
            0.,
            g.rubber[1],
            0.,
            24.,
            34.,
            1.,
        );
        if c.v < 1. {
            break;
        }
    }
    assert!(c.v < 1. && (55.0..200.0).contains(&(c.s - start)) && c.battery > 2.);
    assert!((c.tires.iter().map(|t| t.load).sum::<f64>() - c.mass * 9.81 - c.down).abs() < 0.001);
}
#[test]
fn turn_and_mass() {
    let mut g = Game::new();
    let fuel = g.cars[0].fuel;
    let mut low: f64 = 120.;
    let mut high: f64 = 0.;
    for _ in 0..80 {
        g.run(250);
        let c = &g.cars[0];
        if c.ay.abs() > 8. {
            low = low.min(c.v)
        }
        high = high.max(c.v)
    }
    assert!(low < high * 0.8 && high > 70. && g.cars[0].fuel < fuel && g.cars[0].fuel > 0.);
}
#[test]
fn replay_resume_and_red() {
    let mut a = Game::new();
    a.run(2871);
    let mut b = Game::restore(&a.save()).unwrap();
    a.run(1250);
    for _ in 0..5 {
        b.run(250)
    }
    assert_eq!(a.save(), b.save());
    a.command(r#"{"op":"flag","i":4}"#).unwrap();
    let s = a.cars[0].s;
    a.run(250);
    assert_eq!(a.cars[0].s, s);
    assert!(Game::restore("{}").is_err())
}
#[test]
fn management_and_year() {
    let mut g = Game::new();
    g.command(r#"{"op":"new","i":4,"v":4,"season":[1]}"#)
        .unwrap();
    let money = g.teams[4].balance;
    g.command(r#"{"op":"research","i":3}"#).unwrap();
    assert_eq!(g.teams[4].balance, money - 1380);
    assert!(g.command(r#"{"op":"research","i":1}"#).is_err());
    g.command(r#"{"op":"auto","i":8,"v":true}"#).unwrap();
    g.run(500000);
    assert!(g.finished && g.cars[8].stops > 0);
    assert_eq!(g.teams.iter().map(|t| t.points).sum::<u32>(), 101);
    g.command(r#"{"op":"next"}"#).unwrap();
    assert_eq!((g.year, g.round, g.stage), (2027, 0, 0));
    assert_eq!(g.teams[4].points, 0);
    assert_eq!(g.history.len(), 1);
    assert!(g.teams[4].project.is_some() || g.teams[4].parts[3] > 0);
}
#[test]
fn fault_and_control() {
    let mut g = Game::new();
    g.cars[0].condition[2] = 1.;
    g.run(200);
    assert_eq!(g.cars[0].out, "电池");
    assert_eq!(g.flag, 2)
}
#[test]
fn weekend() {
    let mut g = Game::new();
    g.command(r#"{"op":"new","full":true,"i":2,"v":3,"season":[0,1]}"#)
        .unwrap();
    for phase in [0, 1, 3, 0, 1, 2, 3] {
        assert_eq!(g.stage, phase);
        g.run(400000);
        assert!(g.finished);
        g.command(r#"{"op":"next"}"#).unwrap();
    }
    assert_eq!(g.year, 2027)
}
#[test]
fn planned_pit_and_sector_clock() {
    let mut g = Game::new();
    g.command(r#"{"op":"schedule","i":4,"lap":2,"v":2}"#)
        .unwrap();
    g.run(50000);
    let c = &g.cars[4];
    assert_eq!((c.stops, c.compound), (1, 2));
    assert!(c.times.len() >= 2);
    for (lap, sectors) in c.times.iter().zip(&c.sectors) {
        assert!(
            (lap - sectors.iter().sum::<f64>()).abs() < 1e-8 && sectors.iter().all(|&t| t > 0.)
        );
    }
}
