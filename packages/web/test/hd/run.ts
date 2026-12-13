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
    name: "hd-probe",
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", injectTo: "body", attrs: { type: "module", src: "/test/hd/probe.ts" } }],
    },
  }],
});
const built = Array.isArray(output) ? output[0] : output;
if (!("output" in built)) throw new Error("高清测试需要单次构建");
const files = new Map(built.output.map(item => [base + item.fileName, item]));

type Mode = "classic" | "hd" | "retry";
type Game = 1 | 2;

async function boot(page: Page, game: Game, mode: Mode) {
  page.setDefaultTimeout(15_000);
  const hdRequests: string[] = [];
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (/\.(png|webp)$/.test(path) || path === base + "deck/panel.js") hdRequests.push(path);
    const file = files.get(path === base ? base + "index.html" : path);
    if (file?.type === "chunk") return route.fulfill({ contentType: "text/javascript", body: file.code });
    if (file?.type === "asset") {
      const contentType = file.fileName.endsWith(".css") ? "text/css" : "text/html";
      return route.fulfill({ contentType, body: Buffer.from(file.source) });
    }
    if (path === base + "deck/panel.js") {
      return route.fulfill({ path: join(root, "public/deck/panel.js"), contentType: "text/javascript" });
    }
    if (path.startsWith(base) && /^(res2?\/[A-Za-z]+\.bin|deck\/[\w-]+\.png|game[12]-hd\/[\w-]+\.webp)$/.test(path.slice(base.length))) {
      return route.fulfill({ path: join(root, "public", path.slice(base.length)) });
    }
    await route.fulfill({ status: 404 });
  });
  if (mode === "retry") {
    const missing = game === 1 ? "game1-hd/valley.webp" : "game2-hd/sea.webp";
    await page.route("**/" + missing, route => route.fulfill({ status: 404 }), { times: 1 });
  }
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 60_000);
  await page.goto("http://127.0.0.1" + base + "?game=" + game + (mode === "classic" ? "" : "&hd=1"));
  await page.locator("#controls-panel .ctrl-title, #err:not(:empty)").first().waitFor({ state: "attached" });
  assert.equal(await page.locator("#err").textContent(), "");
  await page.locator(`#hd-toggle:enabled[aria-pressed="${mode === "hd"}"]`).waitFor();
  if (mode === "classic") assert.deepEqual(hdRequests, [], "经典入口不应预取高清素材");
  await page.evaluate(() => { window.controls = window.observeControls(); });
}

async function keyboard(page: Page, game: Game, retry: boolean) {
  const toggle = page.locator("#hd-toggle");
  const classic = page.locator("#screen");
  const hd = page.locator("#hd-screen");
  const startX = game === 1 ? 40 : 194;
  const interval = game === 1 ? 100 : 80;
  let frames = 0;
  async function advance(count = 1) {
    await page.clock.runFor(interval * count);
    frames += count;
  }
  async function press(key: string, count = 1) {
    await page.keyboard.down(key);
    await advance(count);
    await page.keyboard.up(key);
  }
  async function check(x: number, active: boolean, state = 10) {
    const actual = await page.evaluate(() => {
      window.checkClassicScreen();
      return window.controls();
    });
    assert.partialDeepStrictEqual(actual, { frames, state, level: 0, x });
    assert.equal(await classic.isVisible(), !active);
    assert.equal(await hd.isVisible(), active);
    assert.equal(await toggle.getAttribute("aria-pressed"), String(active));
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get("game"), String(game));
    assert.equal(params.get("hd"), active ? "1" : null);
    const links = await page.locator(".hint a").evaluateAll(anchors =>
      anchors.map(a => new URL((a as HTMLAnchorElement).href).searchParams.get("hd")));
    assert.deepEqual(links, active ? ["1", "1"] : [null, null]);
    return actual.events;
  }
  if (retry) assert.match(await page.locator("#hd-status").textContent() ?? "", /重试/);
  await advance(100);
  await press("Enter");
  if (game === 2) {
    // 跳过开场动画，等任务简报展开后再确认。
    await advance(29);
    await press("Escape");
    await advance(46);
    await press("Escape");
  }
  await advance(game === 1 ? 109 : 10);
  await check(startX, false);
  await toggle.click();
  await page.locator('#hd-toggle:enabled[aria-pressed="true"]').waitFor();
  await check(startX, true);
  if (retry) {
    await advance();
    await check(startX, true);
    await hd.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const original = ctx.drawImage;
      ctx.drawImage = () => {
        ctx.drawImage = original;
        throw new Error("模拟第二屏绘制失败");
      };
    });
    await advance();
    await check(startX, false);
    await toggle.click();
    await page.locator('#hd-toggle:enabled[aria-pressed="true"]').waitFor();
    await advance();
    await check(startX, true);
    console.log(`游戏${game} 高清资源或绘制失败时可继续经典版，重试后原地恢复高清`);
    return;
  }
  const image = () => hd.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await image();
  await press("ArrowRight", 6);
  await check(startX + 40, true);
  assert.ok(await image() !== before, "移动后高清画面没有更新");
  await toggle.press("Enter");
  assert.deepEqual(await check(startX + 40, false), [], "回车切画质时不应触发游戏按键");
  await advance();
  const stopped = startX + 48;
  await check(stopped, false);
  await toggle.press("Space");
  assert.deepEqual(await check(stopped, true), [], "空格切画质时不应触发游戏按键");
  await advance();
  await check(stopped, true);
  await press("KeyP");
  await check(stopped, true, game === 1 ? 13 : 4);
  await press(game === 1 ? "Escape" : "Space");
  await check(stopped, true);
  console.log(`游戏${game} 首关实键移动与经典、高清切换通过，未重开或重复推进`);
}

async function campaign(page: Page, game: Game, samples: number[]) {
  const scene = scenes.find(s => s.game === game && s.fixture?.mode === "campaign")!;
  const script = await loadScript(scene);
  assert(script && scene.fixture?.mode === "campaign");
  const verifier = frameVerifier(scene);
  await page.exposeFunction("sendFrames", (batch: string[]) => {
    for (const frame of batch) verifier.push(Buffer.from(frame, "base64"));
  });
  const dir = process.env.HD_CAPTURE_DIR;
  const trace = await page.evaluate(({ scene, script, samples, capture }) => window.playHD(scene, script, samples, capture),
    { scene, script, samples, capture: !!dir });
  verifyStates(scene, script, trace);
  verifier.finish();
  assert.equal(trace.levels, game === 1 ? 8 : 7);
  if (dir) {
    await mkdir(dir, { recursive: true });
    for (const [name, png] of Object.entries(trace.captures)) {
      await writeFile(join(dir, name), Buffer.from(png.split(",")[1], "base64"));
    }
    console.log(`${trace.levels} 关同帧经典、高清截图已写入 ${dir}`);
  }
  console.log(`游戏${game} 高清连续 ${trace.levels} 关通过，逐关存档、${trace.states.length} 帧状态、${scene.frames.length} 帧经典整屏与已记录的原版摘要一致`);
}

export async function runHD(game: Game, samples: number[]) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const mode of ["classic", "retry", "hd"] as const) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
      const errors: string[] = [];
      page.on("pageerror", e => errors.push(e.stack ?? e.message));
      await boot(page, game, mode);
      if (mode === "hd") await campaign(page, game, samples);
      else await keyboard(page, game, mode === "retry");
      assert.deepEqual(errors, []);
      assert.equal(await page.locator("#err").textContent(), "");
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
