// Package Vite output for a file:// launch. Both worker and WASM remain separate execution contexts.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "frontend/dist");
const files = readdirSync(resolve(dist, "assets"));
function asset(pattern) {
  const match = files.filter((x) => pattern.test(x));
  if (match.length !== 1) throw Error("Unexpected Vite outputs " + pattern);
  return match[0];
}
function read(file, encoding = "utf8") {
  return readFileSync(resolve(dist, "assets", file), encoding);
}
const worker = asset(/^worker-.*\.js$/),
  wasm = asset(/\.wasm$/);
const workerText = read(worker).replace(
  "/assets/" + wasm,
  "data:application/wasm;base64," + read(wasm, "base64"),
);
const js = read(asset(/^index-.*\.js$/))
  .replace(
    'new URL("/assets/' + worker + '",import.meta.url)',
    () =>
      "URL.createObjectURL(new Blob([" +
      JSON.stringify(workerText) +
      '],{type:"text/javascript"}))',
  )
  .replace(')),{type:"module"})', ')),{type:"classic"})');
const css = read(asset(/\.css$/)).replace(
  /\/assets\/([\w.-]+\.(woff2?))/g,
  (_, file, ext) => "data:font/" + ext + ";base64," + read(file, "base64"),
);
if ([js, css, workerText].some((s) => s.includes("/assets/")))
  throw Error("Unresolved external file");
const html = readFileSync(resolve(dist, "index.html"), "utf8")
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>");
const notice = readFileSync(resolve(root, "THIRD_PARTY_NOTICES.txt"), "utf8");
writeFileSync(
  resolve(root, "F1-Manager-Web.html"),
  html.replace(
    "</body>",
    () =>
      '<template id="licenses">' +
      notice.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</template></body>",
  ),
);
