use paddock::Game;
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
#[derive(Default)]
pub struct Engine(Game);
#[wasm_bindgen]
impl Engine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Engine {
        Engine::default()
    }
    pub fn tick(&mut self, n: u32) {
        self.0.run(n.min(100000))
    }
    pub fn state(&self) -> String {
        self.0.save()
    }
    pub fn track(&self) -> String {
        self.0.track_json()
    }
    pub fn load(&mut self, data: &str) -> Result<(), String> {
        self.0 = Game::restore(data)?;
        Ok(())
    }
    pub fn command(&mut self, s: &str) -> Result<(), String> {
        self.0.command(s)
    }
}
