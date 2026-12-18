import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const win = process.platform === "win32";
const env = { ...process.env };
const base = resolve(root, "../work");
if (
  win &&
  existsSync(resolve(base, "cargo/bin/rustup.exe")) &&
  existsSync(resolve(base, "rustup/settings.toml"))
) {
  env.CARGO_HOME = resolve(base, "cargo");
  env.RUSTUP_HOME = resolve(base, "rustup");
  env.CARGO_TARGET_DIR = resolve(base, "target");
  const key = Object.keys(env).find((k) => k.toLowerCase() === "path");
  env[key] = resolve(base, "cargo/bin") + ";" + env[key];
  // Windows resolves executable paths for child processes against the caller's environment.
  process.env.PATH = env[key];
}
function run(cmd, args, cwd = "engine", capture = false) {
  if (win && cmd === "npm") {
    cmd = "cmd.exe";
    args = ["/d", "/c", "npm.cmd", ...args];
  }
  const proc = spawnSync(cmd, args, {
    cwd: resolve(root, cwd),
    env,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit",
  });
  if (capture) return proc.stdout?.trim() || "";
  if (proc.error) throw proc.error;
  if (proc.status !== 0) process.exit(proc.status ?? 1);
}
const cargo = (...args) => run("cargo", args);
const npm = (...args) => run("npm", args, "frontend");
const mode = process.argv[2];
if (!["install", "dev", "build", "test"].includes(mode))
  throw Error("Use install, dev, build or test");
if (!run("rustup", ["-V"], "engine", true))
  throw Error("Install Rust stable using https://rustup.rs first.");
if (
  !run("rustup", ["target", "list", "--installed"], "engine", true).includes(
    "wasm32-unknown-unknown",
  )
)
  run("rustup", ["target", "add", "wasm32-unknown-unknown"]);
const bind = resolve(root, ".tools/bin/wasm-bindgen" + (win ? ".exe" : ""));
if (
  !existsSync(bind) &&
  run("wasm-bindgen", ["--version"], "engine", true) !== "wasm-bindgen 0.2.114"
) {
  cargo(
    "install",
    "wasm-bindgen-cli",
    "--version",
    "=0.2.114",
    "--locked",
    "--force",
    "--root",
    resolve(root, ".tools"),
  );
}
if (
  mode === "install" ||
  !existsSync(resolve(root, "frontend/node_modules/vite"))
)
  npm("ci", "--no-fund", "--no-audit");
if (mode === "install") cargo("fetch", "--locked");
if (mode !== "install") {
  const target = resolve(root, "engine", env.CARGO_TARGET_DIR || "target");
  cargo(
    "build",
    "--locked",
    "--release",
    "-p",
    "web",
    "--target",
    "wasm32-unknown-unknown",
  );
  run(existsSync(bind) ? bind : "wasm-bindgen", [
    "--target",
    "web",
    "--out-dir",
    "../frontend/src/pkg",
    resolve(target, "wasm32-unknown-unknown/release/web.wasm"),
  ]);
  if (mode === "dev") npm("run", "dev", "--", "--open");
  else {
    npm("run", "build");
    run(process.execPath, ["scripts/offline.mjs"], ".");
    cargo(
      "build",
      "--locked",
      "--release",
      "-p",
      "pitwall",
      "--bin",
      "pitwall",
    );
    const ext = win ? ".exe" : "";
    copyFileSync(
      resolve(target, "release/pitwall" + ext),
      resolve(root, "F1-Manager-Web" + ext),
    );
    if (mode === "test") {
      cargo("test", "--release", "--locked", "-p", "paddock");
      cargo("run", "--release", "--locked", "--bin", "batch", "--", "100");
      if (
        !process.env.BROWSER_CHANNEL &&
        ![
          "C:/Program Files/Google/Chrome/Application/chrome.exe",
          "/usr/bin/google-chrome",
          "/Applications/Google Chrome.app",
        ].some(existsSync)
      )
        npm("exec", "--", "playwright", "install", "chromium");
      npm("test");
    }
  }
}
