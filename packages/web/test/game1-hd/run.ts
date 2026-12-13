import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { build } from "vite";
import { scenes } from "../pixels/cases.ts";
import { frameVerifier, verifyStates } from "../pixels/compare.ts";
import { loadScript } from "../pixels/fixture.ts";

// 从正式 HTML 启动。测试构建只额外加载观察脚本，所有请求留在本机。
const root = resolve(import.meta.dirname, "../..");
const base = "/red-devil-re/";
const output = await build({
  root, base, logLevel: "error", configLoader: "runner",
  build: { write: false, copyPublicDir: false },
  plugins: [{
    name: "game1-hd-probe",
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", injectTo: "body", attrs: { type: "module", src: "/test/game1-hd/probe.ts" } }],
    },
  }],
});
const built = Array.isArray(output) ? output[0] : output;
if (!("output" in built)) throw new Error("高清测试需要单次构建");
const files = new Map(built.output.map(item => [base + item.fileName, item]));

type Mode = "classic" | "hd" | "retry";

async function boot(page: Page, mode: Mode) {
  page.setDefaultTimeout(15_000);
  const images: string[] = [];
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (/\.(png|webp)$/.test(path)) images.push(path);
    const file = files.get(path === base ? base + "index.html" : path);
    if (file?.type === "chunk") return route.fulfill({ contentType: "text/javascript", body: file.code });
    if (file?.type === "asset") {
      const contentType = file.fileName.endsWith(".css") ? "text/css" : "text/html";
      return route.fulfill({ contentType, body: Buffer.from(file.source) });
    }
    if (path.startsWith(base) && /^(res\/[A-Za-z]+\.bin|deck\/[\w-]+\.png|game1-hd\/[\w-]+\.webp)$/.test(path.slice(base.length))) {
      return route.fulfill({ path: join(root, "public", path.slice(base.length)) });
    }
    await route.fulfill({ status: 404 });
  });
  if (mode === "retry") {
    await page.route("**/game1-hd/valley.webp", route => route.fulfill({ status: 404 }), { times: 1 });
  }
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 60_000);
  await page.goto("http://127.0.0.1" + base + "?game=1" + (mode === "classic" ? "" : "&hd=1"));
  await page.locator("#controls-panel .ctrl-title, #err:not(:empty)").first().waitFor({ state: "attached" });
  assert.equal(await page.locator("#err").textContent(), "");
  await page.locator(`#hd-toggle:enabled[aria-pressed="${mode === "hd"}"]`).waitFor();
  if (mode === "classic") assert.deepEqual(images, [], "经典入口不应预取高清素材");
  await page.evaluate(() => { window.controls = window.observeControls(); });
}

async function keyboard(page: Page, retry: boolean) {
  const toggle = page.locator("#hd-toggle");
  const classic = page.locator("#screen");
  const hd = page.locator("#hd-screen");
  async function check(frames: number, state: number, x: number, active: boolean) {
    const actual = await page.evaluate(() => {
      window.checkClassicScreen();
      return window.controls();
    });
    assert.partialDeepStrictEqual(actual, { frames, state, level: 0, x });
    assert.equal(await classic.isVisible(), !active);
    assert.equal(await hd.isVisible(), active);
    assert.equal(await toggle.getAttribute("aria-pressed"), String(active));
    assert.equal(new URL(page.url()).searchParams.get("hd"), active ? "1" : null);
    return actual.events;
  }
  if (retry) assert.match(await page.locator("#hd-status").textContent() ?? "", /重试/);
  await page.clock.runFor(10_000);
  await page.keyboard.down("Enter");
  await page.clock.runFor(100);
  await page.keyboard.up("Enter");
  await page.clock.runFor(10_900);
  await check(210, 10, 40, false);
  await toggle.click();
  await page.locator('#hd-toggle:enabled[aria-pressed="true"]').waitFor();
  await check(210, 10, 40, true);
  if (retry) {
    await page.clock.runFor(100);
    await check(211, 10, 40, true);
    await hd.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const original = ctx.drawImage;
      ctx.drawImage = () => {
        ctx.drawImage = original;
        throw new Error("模拟第二屏绘制失败");
      };
    });
    await page.clock.runFor(100);
    await check(212, 10, 40, false);
    await toggle.click();
    await page.locator('#hd-toggle:enabled[aria-pressed="true"]').waitFor();
    await page.clock.runFor(100);
    await check(213, 10, 40, true);
    console.log("一代高清资源或绘制失败时可继续经典版，重试后原地恢复高清");
    return;
  }
  const image = () => hd.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await image();
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(600);
  await page.keyboard.up("ArrowRight");
  await check(216, 10, 80, true);
  assert.ok(await image() !== before, "移动后高清画面没有更新");
  await toggle.press("Enter");
  assert.deepEqual(await check(216, 10, 80, false), [], "回车切画质时不应触发游戏按键");
  await page.clock.runFor(100);
  await check(217, 10, 88, false);
  await toggle.press("Space");
  assert.deepEqual(await check(217, 10, 88, true), [], "空格切画质时不应触发游戏按键");
  await page.clock.runFor(100);
  await check(218, 10, 88, true);
  await page.keyboard.press("KeyP");
  await page.clock.runFor(100);
  await check(219, 13, 88, true);
  await page.keyboard.press("Escape");
  await page.clock.runFor(100);
  await check(220, 10, 88, true);
  console.log("一代首关实键移动与经典、高清切换通过，未重开或重复推进");
}

async function campaign(page: Page) {
  const scene = scenes.find(s => s.fixture?.name === "game1-campaign")!;
  const script = await loadScript(scene);
  assert(script && scene.fixture?.mode === "campaign");
  const verifier = frameVerifier(scene);
  await page.exposeFunction("sendFrames", (batch: string[]) => {
    for (const frame of batch) verifier.push(Buffer.from(frame, "base64"));
  });
  const dir = process.env.HD_CAPTURE_DIR;
  const trace = await page.evaluate(({ scene, script, capture }) => window.playHD(scene, script, capture),
    { scene, script, capture: !!dir });
  verifyStates(scene, script, trace);
  verifier.finish();
  assert.equal(trace.levels, 8);
  if (dir) {
    await mkdir(dir, { recursive: true });
    for (const [name, png] of Object.entries(trace.captures)) {
      await writeFile(join(dir, name), Buffer.from(png.split(",")[1], "base64"));
    }
    console.log(`八关同帧经典、高清截图已写入 ${dir}`);
  }
  console.log(`一代高清连续八关通过，逐关存档、${trace.states.length} 帧状态、${scene.frames.length} 帧经典整屏与已记录的原版摘要一致`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const mode of ["classic", "retry", "hd"] as const) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.stack ?? e.message));
    await boot(page, mode);
    if (mode === "hd") await campaign(page);
    else await keyboard(page, mode === "retry");
    assert.deepEqual(errors, []);
    assert.equal(await page.locator("#err").textContent(), "");
    await page.close();
  }
} finally {
  await browser.close();
}
