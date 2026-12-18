import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = await preview({ preview: { port: 4182, host: "127.0.0.1" } });
let browser;
try {
  const channel =
    process.env.BROWSER_CHANNEL ||
    ([
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "/Applications/Google Chrome.app",
      "/usr/bin/google-chrome",
    ].some(fs.existsSync)
      ? "chrome"
      : undefined);
  browser = await chromium.launch({
    channel,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.setDefaultTimeout(10000);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector("canvas");
  const click = (t) => page.getByText(t, { exact: true }).first().click();
  const button = (t) => page.getByTitle(t, { exact: true }).click();
  const close = () => page.keyboard.press("Escape");
  const time = () => page.locator(".timer").innerText();
  const env = await page.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    return {
      webgl2: !!gl,
      wasm: !!window.WebAssembly,
      gpu: gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
    };
  });
  assert(env.webgl2 && env.wasm);
  console.log(env);
  assert.equal(await page.locator(".rows .row").count(), 20);
  if (process.env.CAPTURE)
    await page.screenshot({ path: "../../work/preview.png" });
  await click("开始比赛");
  await click("4×");
  await page.waitForFunction(
    () => document.querySelector(".timer").innerText > "00:03",
  );
  await click("暂停");
  await page.waitForTimeout(320);
  let saved = await time();
  await page.waitForTimeout(280);
  assert.equal(await time(), saved);
  await click("追尾视角");
  await click("高空视角");
  await page.locator(".glass").first().getByText("高空视角").waitFor();
  await button("存档管理");
  await click("保存");
  await page.getByText("存档成功").waitFor();
  await close();
  await click("继续比赛");
  await page.waitForFunction(
    (s) => document.querySelector(".timer").innerText !== s,
    saved,
  );
  await click("暂停");
  await button("存档管理");
  await page.locator(".slot").nth(1).getByText("读取", { exact: true }).click();
  await page.waitForFunction(
    (s) => document.querySelector(".timer").innerText === s,
    saved,
  );
  await click("车队管理");
  await page.locator(".submenu").getByText("赛车研发").click();
  await click("研发 $1.45M");
  await page
    .getByText(/研发中/)
    .first()
    .waitFor();
  await click("赛事中心");
  await click("进站策略");
  await page.getByText(/点击启用/).click();
  await close();
  await click("快进");
  const start = performance.now();
  await click("模拟至结束");
  await page.getByText("正赛成绩", { exact: true }).waitFor();
  console.log(
    "Finish to flag via WASM worker including UI (ms)",
    Math.round(performance.now() - start),
  );
  await page.locator(".dialog").getByText("继续生涯").click();
  await page
    .getByText(/练习赛/)
    .first()
    .waitFor();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 820 });
    await page.waitForTimeout(300);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.CAPTURE)
      await page.screenshot({ path: "../../work/mobile" + width + ".png" });
  }
  assert.deepEqual(errors, []);
  console.log("Playwright smoke passed");
} finally {
  await browser?.close();
  await server.httpServer.close();
}
