import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { build } from "vite";
import { scenes } from "../pixels/cases.ts";
import { frameVerifier, verifyStates } from "../pixels/compare.ts";
import { loadScript } from "../pixels/fixture.ts";
import { checkSwitch } from "./switch.ts";
import { checkActions } from "../game1-hd/actions.ts";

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

type Mode = "classic" | "hd" | "compare";
type Game = 1 | 2;

async function boot(page: Page, game: Game, mode: Mode, retry: boolean) {
  page.setDefaultTimeout(15_000);
  const hdRequests: string[] = [];
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (/\.(png|webp)$/.test(path)) hdRequests.push(path);
    const file = files.get(path === base ? base + "index.html" : path);
    if (file?.type === "chunk") return route.fulfill({ contentType: "text/javascript", body: file.code });
    if (file?.type === "asset") {
      const contentType = file.fileName.endsWith(".css") ? "text/css" : "text/html";
      return route.fulfill({ contentType, body: Buffer.from(file.source) });
    }
    if (path.startsWith(base) && /^(res2?\/[A-Za-z]+\.bin|deck\/[\w-]+\.png|game[12]-hd\/[\w-]+\.webp)$/.test(path.slice(base.length))) {
      return route.fulfill({ path: join(root, "public", path.slice(base.length)) });
    }
    await route.fulfill({ status: 404 });
  });
  if (retry && game === 1) {
    await page.route("**/game1-hd/a-story-jeep.webp", route => route.fulfill({ status: 404 }), { times: 1 });
  } else if (retry) {
    // 二代模拟第二块画布初始化失败，检验在同一进度恢复高清。
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (this.id === "hd-screen") {
          HTMLCanvasElement.prototype.getContext = get;
          throw new Error("模拟高清画布不可用");
        }
        return Reflect.apply(get, this, args);
      } as typeof get;
    });
  }
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 60_000);
  await page.goto("http://127.0.0.1" + base + "?game=" + game + (mode === "classic" ? "" : `&${mode}=1`));
  await page.locator("#controls-panel .ctrl-title, #err:not(:empty)").first().waitFor({ state: "attached" });
  assert.equal(await page.locator("#err").textContent(), "");
  await page.locator(`#hd-toggle:enabled[aria-pressed="${mode !== "classic" && !retry}"]`).waitFor();
  if (mode === "classic") assert.deepEqual(hdRequests, [], "经典入口不应预取高清素材");
  await page.evaluate(() => { window.controls = window.observeControls(); });
}

async function checkLayout(page: Page) {
  const desktop = page.viewportSize()!;
  for (const viewport of [desktop, { width: 375, height: 812 }]) {
    await page.setViewportSize(viewport);
    const left = await page.locator("#screen").boundingBox();
    const right = await page.locator("#hd-screen").boundingBox();
    assert.ok(left && right && left.width > 0 && left.height > 0);
    assert.ok(left.x >= 0 && left.x + left.width <= right.x && right.x + right.width <= viewport.width,
      `${viewport.width}px 下应完整显示左经典、右高清`);
    for (const key of ["y", "width", "height"] as const) {
      assert.ok(Math.abs(left[key] - right[key]) < 1, `两屏的 ${key} 未对齐`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "页面横向溢出");
  }
  await page.setViewportSize(desktop);
}

async function checkDownload(page: Page, game: Game, frame: number, inLevel = true) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#save-pair").press("Enter")]);
  const prefix = inLevel ? "-level1" : "";
  assert.equal(download.suggestedFilename(), `game${game}${prefix}-F${frame}-compare.png`);
  const png = await readFile(await download.path());
  // 从下载的 PNG 解码回像素，排除顶部说明和分隔线，整屏核对两侧确为同一时刻。
  await page.evaluate(async data => {
    const bitmap = await createImageBitmap(await (await fetch("data:image/png;base64," + data)).blob());
    const pair = document.createElement("canvas");
    pair.width = bitmap.width;
    pair.height = bitmap.height;
    const ctx = pair.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    for (const [selector, scale, offset] of [["#screen", 3, 0], ["#hd-screen", 4, pair.width - 704]] as const) {
      const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
      const h = canvas.height / scale * 4;
      const original = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
      const exported = new Uint32Array(ctx.getImageData(offset, pair.height - h, 704, h).data.buffer);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < 704; x++) {
          const i = Math.floor(y * scale / 4) * canvas.width + Math.floor(x * scale / 4);
          if (original[i] !== exported[y * 704 + x]) throw new Error(`${selector} 下载图在 (${x},${y}) 与定格画面不符`);
        }
      }
    }
  }, png.toString("base64"));
}

async function saveSheets(game: Game, pages: string[], start: number) {
  const dir = process.env.HD_CAPTURE_DIR;
  if (!dir) return;
  await mkdir(dir, { recursive: true });
  for (const [i, png] of pages.entries()) {
    await writeFile(join(dir, `game${game}-poses-${i + start}.png`), Buffer.from(png.split(",")[1], "base64"));
  }
}

async function keyboard(page: Page, game: Game, mode: Mode, retry: boolean) {
  const toggle = page.locator("#hd-toggle");
  const compare = page.locator("#compare-toggle");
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
  async function check(x: number, display: Mode, state = 10) {
    const actual = await page.evaluate(() => {
      window.checkClassicScreen();
      return window.controls();
    });
    assert.partialDeepStrictEqual(actual, { frames, state, level: 0, x });
    assert.equal(await classic.isVisible(), display !== "hd");
    assert.equal(await hd.isVisible(), display !== "classic");
    assert.equal(await toggle.getAttribute("aria-pressed"), String(display !== "classic"));
    assert.equal(await compare.getAttribute("aria-pressed"), String(display === "compare"));
    const links = await page.locator(".hint a").evaluateAll(anchors => anchors.map(a => (a as HTMLAnchorElement).href));
    assert.equal(links.length, 2);
    assert.equal(new URL(page.url()).searchParams.get("game"), String(game));
    for (const href of [page.url(), ...links]) {
      const params = new URL(href).searchParams;
      assert.equal(params.get("compare"), display === "compare" ? "1" : null);
      if (display !== "compare") assert.equal(params.get("hd"), display === "hd" ? "1" : null);
    }
    return actual.events;
  }
  if (retry) assert.match(await page.locator("#hd-status").textContent() ?? "", /重试/);
  await advance(100);
  await press("Enter");
  if (game === 2) {
    if (mode === "compare" && !retry) {
      // 连续通关会跳过开场对白，这里等头像展开和文字出现后再核对。
      await advance(80);
      const intro = await page.evaluate(() => {
        window.checkClassicScreen();
        return window.controls();
      });
      assert.partialDeepStrictEqual(intro, { frames, state: 20 });
      await checkDownload(page, game, frames - 1, false);
    } else await advance(29);
    await press("Escape");
    await advance(46);
    await press("Escape");
  }
  await advance(game === 1 ? 109 : 10);
  const target = mode === "compare" ? "compare" : "hd";
  async function enable() {
    await page.locator(`#${target}-toggle`).click();
    await page.locator(`#${target}-toggle:enabled[aria-pressed="true"]`).waitFor();
    await check(startX, target);
  }
  await check(startX, retry ? "classic" : mode);
  if (mode === "classic" || retry) await enable();
  if (retry) {
    await advance();
    await check(startX, target);
    await hd.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const original = ctx.drawImage;
      ctx.drawImage = () => {
        ctx.drawImage = original;
        throw new Error("模拟第二屏绘制失败");
      };
    });
    await advance();
    await check(startX, "classic");
    await enable();
    await advance();
    await check(startX, target);
    console.log(`游戏${game} ${target} 资源或绘制失败时回退经典版，重试后原地恢复`);
    return;
  }
  const image = () => hd.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await image();
  const beforeClassic = await classic.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await press("ArrowRight", 6);
  await check(startX + 40, target);
  assert.ok(await image() !== before, "移动后高清画面没有更新");
  assert.ok(await classic.evaluate((c: HTMLCanvasElement) => c.toDataURL()) !== beforeClassic, "移动后经典画面没有更新");
  const stopped = startX + 48;
  if (mode === "compare") {
    await checkLayout(page);
    await saveSheets(game, await page.evaluate(game => window.contact(game), game), 1);
    await saveSheets(game, await page.evaluate(game => window.contact(game, true), game), game === 1 ? 13 : 14);
    const frozen = await image();
    const gameTime = () => page.evaluate(() => window.gameTime());
    const start = await gameTime();
    await page.keyboard.down("ArrowRight");
    await page.keyboard.press("KeyF");
    const freeze = page.locator("#freeze");
    assert.equal(await freeze.getAttribute("aria-pressed"), "true");
    assert.match(await page.locator("#hd-status").innerText(), new RegExp("第 1 关 · F" + (frames - 1) + "$"));
    const code = game === 1 ? 5 : 54;
    assert.deepEqual(await check(startX + 40, "compare"), [`keyPressed(${code})`, `keyReleased(${code})`]);
    await page.keyboard.press("KeyP");
    await page.keyboard.press("Enter");
    await page.clock.runFor(300 * interval);
    await checkDownload(page, game, frames - 1);
    assert.ok(await image() === frozen, "定格期间高清画面被覆盖");
    assert.equal(await gameTime(), start);
    await freeze.press("Space");
    await page.keyboard.down("ArrowRight"); // 仍未松开的连发不能重新启动移动
    await page.keyboard.up("ArrowRight");
    assert.deepEqual(await check(startX + 40, "compare"), [], "定格期间的按键泄漏到游戏");
    await advance();
    assert.equal(await gameTime(), start + interval);
    await check(stopped, "compare");
    await press("KeyP");
    await check(stopped, "compare", game === 1 ? 13 : 4);
    await press(game === 1 ? "Escape" : "Space");
    await check(stopped, "compare");
    await freeze.click();
    await compare.click();
    await advance();
    await check(stopped, "classic");
    console.log(`游戏${game} 双屏移动、布局、定格计时、按键恢复和对比图逐像素核对通过`);
    return;
  }
  // 这一帧已画好高清人物。只改变布局时，不能用放大的经典画面覆盖高清画布。
  const rendered = await image();
  await compare.press("Enter");
  assert.deepEqual(await check(startX + 40, "compare"), [], "回车开启对比时不应触发游戏按键");
  assert.ok(await image() === rendered, "高清切到对比时改变了当前帧");
  await compare.press("Space");
  assert.deepEqual(await check(startX + 40, "hd"), [], "空格退出对比时不应触发游戏按键");
  assert.ok(await image() === rendered, "对比切回高清时改变了当前帧");
  await toggle.press("Enter");
  assert.deepEqual(await check(startX + 40, "classic"), [], "回车切画质时不应触发游戏按键");
  await advance();
  await check(stopped, "classic");
  await compare.click();
  await check(stopped, "compare");
  await compare.click();
  await check(stopped, "classic");
  await toggle.press("Space");
  assert.deepEqual(await check(stopped, "hd"), [], "空格切画质时不应触发游戏按键");
  await advance();
  await check(stopped, "hd");
  await press("KeyP");
  await check(stopped, "hd", game === 1 ? 13 : 4);
  await press(game === 1 ? "Escape" : "Space");
  await check(stopped, "hd");
  console.log(`游戏${game} 首关实键移动与经典、高清、对比切换通过，未重开或重复推进`);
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
  const { actors, illustrations, ...hero } = trace.hero;
  assert.deepEqual(hero, game === 1
    ? { calls: 5702, briefings: 0, groups: 41, fallback: 0, missing: {} }
    : { calls: 5564, briefings: 195, groups: 49, fallback: 0, missing: {} });
  if (game === 1) {
    // 按原图号分别核对调用次数，既要接管每一帧，也不能整类漏绘后仍报告「零回退」。
    assert.deepEqual(actors, {
      0: 5702, 1: 6193, 2: 2464, 3: 1178, 4: 38, 5: 268, 6: 653, 7: 169, 8: 1459, 9: 559,
      10: 2232, 11: 1001, 12: 56, 13: 38, 14: 2213, 15: 8, 16: 963, 17: 1553, 18: 65, 19: 555,
      20: 2028, 21: 1101, 22: 637,
    });
    assert.deepEqual(illustrations, { 0: 921, 4: 71, 5: 71, 8: 221, 13: 426, 18: 70 });
    console.log("一代八关实战 23 类共 31,133 次绘制，菜单和过场另有 1,780 次，均无回退");
  } else {
    assert.deepEqual(actors, {
      0: 5759, 1: 3071, 2: 243, 3: 891, 4: 664, 5: 646, 6: 356, 7: 1392, 8: 375, 9: 556,
      10: 4973, 11: 284, 12: 891, 13: 2109, 14: 5221, 15: 1575, 16: 112, 17: 1111, 18: 686, 19: 740,
      20: 58, 21: 159, 22: 254,
    });
    assert.deepEqual(illustrations, { 0: 305 });
    console.log("二代七关 23 类共 32,126 次绘制（含简报底图），结算插画另有 305 次，均无回退");
  }
  console.log(`游戏${game} 连续通关实际出现主角 ${hero.groups} 组，${hero.calls} 次绘制均使用高清素材`);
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
  async function visit(mode: Mode, retry: boolean, check: (page: Page) => Promise<void>) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1024 } });
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.stack ?? e.message));
    await boot(page, game, mode, retry);
    await check(page);
    assert.deepEqual(errors, []);
    assert.equal(await page.locator("#err").textContent(), "");
    await page.close();
  }
  try {
    if (game === 1) {
      for (const left of [false, true]) await visit("compare", false, page => checkActions(page, left));
    }
    for (const [mode, retry] of [
      ["classic", false], ["hd", true], ["compare", false], ["compare", true], ["hd", false],
    ] as const) {
      await visit(mode, retry, page => mode === "hd" && !retry
        ? campaign(page, game, samples) : keyboard(page, game, mode, retry));
    }
    await visit("compare", false, async page => {
      await checkSwitch(page, game);
      await saveSheets(game, await page.evaluate(game => window.troops(game), game), 6);
      await saveSheets(game, await page.evaluate(game => window.troops(game, true), game), game === 1 ? 18 : 19);
    });
  } finally {
    await browser.close();
  }
}
