import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { build } from "vite";

// 沿用正式 index.html、main.ts 和子路径部署方式。测试构建只追加观察脚本，所有请求在本地应答。
const root = resolve(import.meta.dirname, "../..");
const base = "/red-devil-re/";
const output = await build({
  root, base, logLevel: "error", configLoader: "runner",
  build: { write: false, copyPublicDir: false },
  plugins: [{
    name: "controls-probe",
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", injectTo: "body", attrs: { type: "module", src: "/test/controls/probe.ts" } }],
    },
  }],
});
const built = Array.isArray(output) ? output[0] : output;
if (!("output" in built)) throw new Error("按键测试需要单次构建");
const files = new Map(built.output.map(item => [base + item.fileName, item]));

declare global {
  interface Window {
    audioState: () => { gains: number[]; inputs: number };
  }
}

async function boot(page: Page, game: 1 | 2) {
  // 在游戏创建音轨之前观察真实音频连接，避免只测按钮文字而漏掉绕过静音的声道。
  await page.addInitScript(() => {
    const finals: GainNode[] = [];
    let inputs = 0;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const result = Reflect.apply(connect, this, args);
      const destination = args[0];
      if (destination === this.context.destination) {
        if (!(this instanceof GainNode)) throw new Error("有声道绕过网页总音量");
        finals.push(this);
      } else if (destination === finals[0]) inputs++;
      return result;
    };
    window.audioState = () => ({ gains: finals.map(node => node.gain.value), inputs });
  });
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    const file = files.get(path === base ? base + "index.html" : path);
    if (file?.type === "chunk") return route.fulfill({ contentType: "text/javascript", body: file.code });
    if (file?.type === "asset") return route.fulfill({ contentType: "text/html", body: Buffer.from(file.source) });
    if (path.startsWith(base) && /^res2?\/[A-Za-z]+\.bin$/.test(path.slice(base.length))) {
      return route.fulfill({ path: join(root, "public", path.slice(base.length)) });
    }
    await route.fulfill({ status: 404 });
  });

  // 在导航前停住时钟，避免图片预解码速度或 CI 负载改变第一帧的起点。
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 60_000);
  await page.goto("http://127.0.0.1" + base + (game === 1 ? "" : "?game=2"));
  await observe(page);
}

async function observe(page: Page) {
  await page.locator("#controls-panel .ctrl-title, #err:not(:empty)").first().waitFor({ state: "attached", timeout: 15_000 });
  assert.equal(await page.locator("#err").textContent(), "");
  await page.evaluate(() => { window.controls = window.observeControls(); });
}

type Snapshot = ReturnType<Window["controls"]>;

async function start(page: Page, game: 1 | 2) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  await boot(page, game);
  const first = game === 1;
  const interval = first ? 100 : 80;
  const primary = first ? 48 : 53;
  const paused = first ? 13 : 4;
  let frame = 0;

  async function checkScreen(label: string) {
    try {
      await page.evaluate(() => window.checkClassicScreen());
    } catch (cause) {
      throw new Error(`游戏${game} F${frame} ${label} 上屏检查失败`, { cause });
    }
  }

  async function check(label: string, expected: Partial<Snapshot>, events: string[] = []) {
    const actual = await page.evaluate(() => window.controls());
    const where = `游戏${game} F${frame} ${label}`;
    assert.deepEqual(errors, [], `${where} 页面报错 ${errors.join("\n")}`);
    assert.deepEqual(actual.events, events, `${where} 期望回调 [${events}]，收到 [${actual.events}]`);
    const target = { frames: frame, ...expected };
    assert.partialDeepStrictEqual(actual, target, `${where} 期望 ${JSON.stringify(target)}，实际 ${JSON.stringify(actual)}`);
  }

  async function advance(count: number, label: string, expected?: Partial<Snapshot>) {
    await page.clock.runFor(interval * count);
    frame += count;
    // 开机时二代还没有主角，只有上屏画面可供检查。
    if (expected) await check(label, expected);
  }

  async function checkBoundary(expected: Partial<Snapshot>) {
    await page.clock.runFor(interval - 1);
    await check("起步帧前 1ms", expected);
    await page.clock.runFor(1);
    frame++;
    await check("起步帧", expected);
  }

  async function key(name: string, code: number, action: "Pressed" | "Repeated" | "Released", expected: Partial<Snapshot> = {}) {
    if (action === "Released") await page.keyboard.up(name);
    else await page.keyboard.down(name);
    await check(`${name} ${action}`, expected, [`key${action}(${code})`]);
  }

  async function tap(name: string, code: number, state: number) {
    await key(name, code, "Pressed");
    await advance(1, name, { state });
    await key(name, code, "Released", { input: 0 });
  }

  async function reload(record: string) {
    await page.reload();
    await observe(page);
    frame = 0;
    await advance(100, "刷新后主菜单", { state: 4, menu: first ? 0 : 1, record });
  }

  return { page, game, first, interval, primary, paused, check, checkScreen, advance, checkBoundary, key, tap, reload, get frame() { return frame; } };
}

type Driver = Awaited<ReturnType<typeof start>>;

async function checkSound(page: Page, enabled: boolean) {
  const toggle = page.getByRole("button", { name: "网页声音", pressed: enabled });
  assert.ok(await toggle.isVisible());
  const { gains, inputs } = await page.evaluate(() => window.audioState());
  assert.deepEqual(gains, [Number(enabled)], "应只经一个总音量节点输出");
  return inputs;
}

async function testSound({ page, game, check }: Driver) {
  const inputs = await checkSound(page, false);
  assert.ok(inputs > 0, "游戏已走过音乐或音效触发点，仍须保持静音");
  const toggle = page.getByRole("button", { name: "网页声音" });
  const before = await page.evaluate(() => window.controls());
  await toggle.click();
  await checkSound(page, true);
  await toggle.press("Space");
  await checkSound(page, false);
  await toggle.press("Enter");
  await checkSound(page, true);
  await check("网页声音不改变游戏按键、状态或存档", before);
  console.log(`游戏${game} 网页声音通过，${inputs} 次声道连接，静音、点击与键盘切换无串键`);
}

async function testKeyboard(driver: Driver) {
  const { page, game, first, interval, primary, paused, check, checkScreen, advance, checkBoundary, key, tap } = driver;
  // 按键帧从 1 起算，按住一帧后再松开，保留二代在 paint 内消费输入的时序。
  await advance(5, "开机标志");
  await checkScreen("开机文字的半透明边缘");
  await advance(95, "主菜单", { state: 4, menu: first ? 0 : 1 });
  await checkScreen("主菜单");
  await tap("Enter", primary, first ? 2 : 20);
  if (!first) {
    await advance(29, "开场过场", { state: 20 });
    await tap("Escape", 22, 2);
    await advance(46, "任务简报展开", { state: 22 });
    await tap("Escape", 22, 22);
  }
  const x = first ? 40 : 194;
  const ammo = first ? 10 : 9;
  const playing = { state: 10, level: 0, y: first ? 112 : 608 };
  await advance(first ? 109 : 10, "第一关可操作", { ...playing, x, ammo });
  await checkScreen("第一关");
  const screen = () => page.evaluate(() => document.querySelector<HTMLCanvasElement>("#screen")!.toDataURL());
  const startImage = await screen();

  const right = first ? 5 : 54;
  await key("ArrowRight", right, "Pressed", { input: 2, x });
  await checkBoundary({ x, input: 2 });
  await advance(1, "持续右移", { x: x + 8, input: 2 });
  await key("ArrowRight", right, "Repeated", { input: 2 });
  await advance(4, "重复事件后持续移动", { x: x + 40, input: 2 });
  await key("ArrowRight", right, "Released", { x: x + 40, input: 0 });
  const stopped = { ...playing, x: x + 48, input: 0 };
  await advance(1, "松键后最后一步", stopped);
  await advance(4, "松键后保持静止", stopped);
  await checkScreen("移动后");
  assert.ok((await screen()) !== startImage, `游戏${game} F${driver.frame} 移动后可见画布没有更新`);

  await tap("KeyP", first ? -6 : 21, paused);
  await advance(5, "保持暂停", { ...stopped, state: paused, menu: 0 });
  await checkScreen("暂停");
  if (first) await tap("Escape", -7, 10);
  else await tap("Space", 53, 10);
  await advance(3, "原地恢复", stopped);
  await checkScreen("恢复");
  await key("KeyA", first ? 2 : 52, "Pressed", { input: 1 });
  await advance(4, "恢复后向左", { ...playing, x: x + 32 });
  await key("KeyA", first ? 2 : 52, "Released", { input: 0 });
  await advance(2, "左移停止", { ...playing, x: x + 24, ammo });

  await key("KeyJ", primary, "Pressed", { input: 16, ammo });
  await advance(1, "执行主动作", { ammo: ammo - 1 });
  await advance(4, "长按主动作", { ammo: ammo - 1 });
  await key("KeyJ", primary, "Repeated");
  await advance(4, "重复事件不触发第二次主动作", { ammo: ammo - 1 });
  await key("KeyJ", primary, "Released", { input: 0 });
  await advance(6, "松键后无多余动作", { ...playing, ammo: ammo - 1 });

  // 同一帧内按下又松开，关卡轮询时已没有按住的动作。下一次跨帧按下应再次生效。
  await page.keyboard.press("KeyJ");
  await check("帧间短按", { input: 0 }, [`keyPressed(${primary})`, `keyReleased(${primary})`]);
  await advance(1, "帧间短按没有触发主动作", { ammo: ammo - 1 });
  await key("KeyJ", primary, "Pressed", { input: 16 });
  await advance(1, "重新按下触发第二次主动作", { ammo: ammo - 2 });
  await key("KeyJ", primary, "Released", { input: 0 });

  // 其余按键单独核对键盘到 MIDP 回调的映射。此后不再推进游戏逻辑。
  const aliases: Record<string, number> = {
    ArrowUp: first ? 1 : 50, KeyW: first ? 1 : 50,
    ArrowDown: first ? 6 : 56, KeyS: first ? 6 : 56,
    ArrowLeft: first ? 2 : 52, KeyD: right, Space: primary, Backspace: first ? -7 : 22,
    KeyL: 51, ...(first ? { KeyK: 35, KeyI: 49, NumpadMultiply: 42 } : { KeyK: 49, KeyI: 57, KeyU: 55, KeyO: 42 }),
  };
  for (let digit = 0; digit <= 9; digit++) aliases[`Digit${digit}`] = 48 + digit;
  for (const [name, code] of Object.entries(aliases)) {
    await page.keyboard.press(name);
    await check(name, { input: 0 }, [`keyPressed(${code})`, `keyReleased(${code})`]);
  }
  const unmapped = first ? "KeyO" : "NumpadMultiply";
  await page.keyboard.press(unmapped);
  await check(`${unmapped} 仅用于另一代`, { input: 0 });
  console.log(`游戏${game} 键盘通过，${driver.frame} 帧 × ${interval}ms，启动、移动、长按、重复、松键、暂停恢复与按键映射`);
}

async function testReload(driver: Driver) {
  const { page, game, first, primary, paused, check, advance, key, tap, reload } = driver;
  // 只预置一次，使用两条通关回放实际写入存储的记录。
  const storageKey = first ? "TGS_CT" : "REDDEVIL2";
  const seed = first ? "5,5,1" : "1,0,1,1,14";
  const saved = first ? "5,3,1" : "1,1,1,1,14";
  const spawn = first ? { level: 3, x: 40, y: 224 } : { level: 1, x: 46, y: 128, reserve: 14 };
  const readStorage = () => page.evaluate(id => localStorage.getItem(id), storageKey);
  const down = () => tap("ArrowDown", first ? 6 : 56, 4);
  assert.equal(await readStorage(), null, `游戏${game} 新页面应无存档`);
  await page.evaluate(([id, value]) => localStorage.setItem(id, value), [storageKey, seed]);
  await reload(seed);
  await checkSound(page, false);

  // 一代从“选择任务”改选第四关。二代走“继续”回第二关，继续次数从 0 变 1。
  await down();
  if (first) {
    await down();
    await tap("Enter", 48, 4);
    for (let i = 0; i < spawn.level; i++) await down();
  }
  await tap("Enter", primary, 2);
  await advance(first ? 109 : 4, "非初始关卡", { state: 10, ...spawn, record: saved });
  await tap("KeyP", first ? -6 : 21, paused);
  await tap("ArrowUp", first ? 1 : 50, paused);
  await check("退出选项", { menu: first ? 3 : 6 });
  assert.equal(await readStorage(), seed, `游戏${game} 退出前仍应为预置存档`);
  await key("Enter", primary, "Pressed");
  await advance(1, "退出保存", { record: saved });
  // 二代退出时解除 Canvas 绑定，松键不再进入该 Canvas。
  await page.keyboard.up("Enter");
  assert.equal(await readStorage(), saved, `游戏${game} 退出后应写入新存档`);

  await reload(saved);
  await down();
  await tap("Enter", primary, 2);
  await advance(first ? 109 : 4, "刷新后继续", { state: 10, ...spawn, record: first ? saved : "1,2,1,1,14" });
  await driver.checkScreen("刷新后继续");
  assert.equal(await readStorage(), saved, `游戏${game} 继续时不应提前写盘`);
  console.log(`游戏${game} 读档通过，预置 [${seed}] → 游戏退出保存 [${saved}] → 刷新继续第${spawn.level + 1}关`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const game of [1, 2] as const) {
    const page = await browser.newPage();
    const driver = await start(page, game);
    await checkSound(page, false);
    await testKeyboard(driver);
    await testSound(driver);
    await testReload(driver);
    console.log(`游戏${game} 经典画面通过，开机、菜单、开局、移动、暂停、恢复、读档 7 帧逐像素核对 3 倍放大`);
    await page.close();
  }
} finally {
  await browser.close();
}
