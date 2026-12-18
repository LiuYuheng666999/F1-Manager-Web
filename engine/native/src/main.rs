use paddock::Game;
use rusqlite::Connection;
use serde_json::Value;
use std::{
    hash::{BuildHasher, RandomState},
    io::Read,
};
use tiny_http::{Header, Method, Response, Server};
include!(concat!(env!("OUT_DIR"), "/assets.rs"));
fn action(g: &mut Game, db: &mut Connection, body: &str) -> Result<String, String> {
    let a: Value = serde_json::from_str(body).map_err(|_| "bad command")?;
    let slot = a["slot"].as_u64().unwrap_or(0).min(3) as i32;
    match a["op"].as_str().unwrap_or("") {
        "tick" => g.run(a["n"].as_u64().unwrap_or(0).min(100000) as u32),
        "track" => return Ok(g.track_json()),
        "init" => {}
        "list" => {
            let list: Vec<_> = (0..8)
                .map(|i| {
                    db.query_row("SELECT stamp FROM saves WHERE id=?1", [i], |r| {
                        r.get::<_, String>(0)
                    })
                    .ok()
                })
                .collect();
            return Ok(serde_json::to_string(&list).unwrap());
        }
        "save" => {
            let tx = db.transaction().map_err(|e| e.to_string())?;
            tx.execute(
                "INSERT OR REPLACE INTO saves SELECT id+4,stamp,data FROM saves WHERE id=?1",
                [slot],
            )
            .map_err(|e| e.to_string())?;
            tx.execute(
                "INSERT OR REPLACE INTO saves VALUES (?1,datetime('now','localtime'),?2)",
                rusqlite::params![slot, g.save()],
            )
            .map_err(|e| e.to_string())?;
            tx.commit().map_err(|e| e.to_string())?;
        }
        "load" => {
            let s: String = db
                .query_row(
                    "SELECT data FROM saves WHERE id=?1",
                    [slot + if a["backup"] == true { 4 } else { 0 }],
                    |r| r.get(0),
                )
                .map_err(|_| "存档不存在")?;
            *g = Game::restore(&s)?;
        }
        "import" => *g = Game::restore(a["data"].as_str().unwrap_or(""))?,
        _ => g.command(body)?,
    }
    Ok(g.save())
}
fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    if asset("/index.html").is_none() {
        return Err("Build frontend first".into());
    }
    let mut g = Game::new();
    let path = std::env::current_exe()?.with_file_name("pitwall.sqlite");
    let mut db = Connection::open(path)?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS saves(id INTEGER PRIMARY KEY,stamp TEXT NOT NULL,data TEXT NOT NULL);")?;
    let srv = Server::http("127.0.0.1:0")?;
    let token = format!(
        "{:016x}{:016x}",
        RandomState::new().hash_one(1),
        RandomState::new().hash_one(2)
    );
    let url = format!("http://{}/#native={token}", srv.server_addr());
    println!("{url}");
    if !std::env::args().any(|a| a == "--headless") {
        let _ = webbrowser::open(&url);
    }
    for mut req in srv.incoming_requests() {
        let path = req.url().split('?').next().unwrap_or("");
        let res = if req.method() == &Method::Post
            && path == "/engine"
            && req
                .headers()
                .iter()
                .any(|h| h.field.equiv("X-Pitwall") && h.value.as_str() == token)
        {
            let mut body = String::new();
            let _ = req.as_reader().take(2000000).read_to_string(&mut body);
            match action(&mut g, &mut db, &body) {
                Ok(s) => Response::from_string(s),
                Err(e) => Response::from_string(e).with_status_code(400),
            }
        } else if let Some((data, mt)) = asset(if path == "/" { "/index.html" } else { path }) {
            Response::from_data(data).with_header(Header::from_bytes("Content-Type", mt).unwrap())
        } else {
            Response::from_string("Not found").with_status_code(404)
        };
        let _ = req.respond(res);
    }
    Ok(())
}
