use std::{fs, path::Path};
fn visit(path: &Path, root: &Path, out: &mut String) {
    if let Ok(list) = fs::read_dir(path) {
        for entry in list.flatten() {
            let p = entry.path();
            if p.is_dir() {
                visit(&p, root, out)
            } else {
                let file = p
                    .strip_prefix(root)
                    .unwrap()
                    .to_str()
                    .unwrap()
                    .replace('\\', "/");
                let mt = match p.extension().and_then(|s| s.to_str()).unwrap_or("") {
                    "js" => "text/javascript",
                    "wasm" => "application/wasm",
                    "css" => "text/css",
                    "woff2" => "font/woff2",
                    "html" => "text/html; charset=utf-8",
                    _ => "application/octet-stream",
                };
                out.push_str(&format!(
                    "{:?} => Some((include_bytes!({:?}),{:?})),\n",
                    format!("/{file}"),
                    p.canonicalize().unwrap(),
                    mt
                ));
            }
        }
    }
}
fn main() {
    let root = Path::new("../../frontend/dist");
    println!("cargo:rerun-if-changed=../../frontend/dist");
    let mut out =
        "fn asset(path:&str)->Option<(&'static [u8],&'static str)>{match path{".to_string();
    visit(root, root, &mut out);
    out.push_str("_=>None}}");
    fs::write(
        Path::new(&std::env::var("OUT_DIR").unwrap()).join("assets.rs"),
        out,
    )
    .unwrap();
}
