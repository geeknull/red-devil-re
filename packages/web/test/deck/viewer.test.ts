// 直接访问静态样片，浏览器请求只从本地发布目录读取，不启动服务器。
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright-core";

const dir = resolve(import.meta.dirname, "../../public/deck");
const base = "http://127.0.0.1/red-devil-re/deck/";
const files = new Map((await readdir(dir)).map(name => [base + name, resolve(dir, name)]));
const trace = JSON.parse(await readFile(resolve(dir, "trace.json"), "utf8"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    const url = route.request().url().split("?")[0];
    const path = files.get(url === base ? base + "index.html" : url);
    if (/\/(cast|turns|harbor)\.png$/.test(url)) errors.push("不应加载旧样片素材 " + url);
    if (path) return route.fulfill({ path });
    errors.push(url);
    return route.fulfill({ status: 404 });
  });
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.goto(base);
  await page.locator("#play:enabled").waitFor({ timeout: 10_000 });
  await page.clock.pauseAt(time + 60_000);
  const scrub = page.locator("#scrub");
  const current = async () => Number(await scrub.inputValue());
  assert.deepEqual(errors, []);
  assert.equal(await current(), 562);
  await page.clock.runFor(400);
  assert.equal(await current(), 562, "减少动态效果时应保持暂停");
  for (const [id, width, height] of [["classic", 176, 204], ["hd", 704, 816]] as const) {
    const canvas = page.locator("#" + id);
    assert(await canvas.isVisible());
    assert.deepEqual(await canvas.evaluate((c: HTMLCanvasElement) => [c.width, c.height]), [width, height]);
  }

  await scrub.press("Home");
  assert.equal(await current(), 556);
  await page.click("#prev");
  assert.equal(await current(), 569);
  const rgb = createHash("sha256");
  const headY = new Map<number, number>();
  // 逐帧核验右屏同样没有错位，连同甲板、敌人与底栏一起比较。
  const sheet = await page.evaluateHandle(async () => {
    const image = new Image();
    image.src = "./hd.webp";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    return ctx;
  });
  for (let frame = 556; frame <= 569; frame++) {
    await page.click("#next");
    assert.equal(await current(), frame);
    const sample = await page.evaluate(({ sheet, index, columns, x0, y0 }) => {
      function pixels(id: string) {
        const c = document.querySelector<HTMLCanvasElement>(id)!;
        return c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      }
      const classic = pixels("#classic");
      let raw = "";
      for (let i = 0; i < classic.length; i += 4) {
        raw += String.fromCharCode(classic[i], classic[i + 1], classic[i + 2]);
      }
      const hd = pixels("#hd");
      const tile = sheet.getImageData(index % columns * 704, Math.floor(index / columns) * 816, 704, 816);
      if (!hd.every((p, i) => tile.data[i] === p)) throw new Error(`高清第 ${index + 1} 帧与取样不符`);
      // 以原包锚点限定红帽搜索范围，避开下层舱门的红灯。
      let count = 0, sum = 0;
      for (let y = (y0 - 40) * 4; y < y0 * 4; y++) {
        for (let x = (x0 - 23) * 4; x < (x0 + 16) * 4; x++) {
          const i = (y * 704 + x) * 4;
          if (hd[i] > 160 && hd[i + 1] < 60 && hd[i + 2] < 90) {
            sum += y;
            count++;
          }
        }
      }
      return { rgb: btoa(raw), count, y: sum / count / 4 };
    }, {
      sheet, index: frame - 556, columns: trace.columns,
      x0: trace.frames[frame - 556].screenX, y0: trace.frames[frame - 556].screenY,
    });
    rgb.update(sample.rgb, "base64");
    assert(sample.count > 20, `高清 F${frame} 未见主角`);
    headY.set(frame, Math.round(sample.y));
  }
  assert.equal(rgb.digest("hex"), trace.rgbHash, "经典画布 14 帧 RGB 应匹配原始 JAR");
  // 只在姿态相同的相邻帧检查红帽位移，允许描边带来一个原生像素的偏差。
  for (const f of [563, 565, 566, 567, 568]) {
    const expected = trace.frames[f - 556].screenY - trace.frames[f - 557].screenY;
    assert(Math.abs(headY.get(f)! - headY.get(f - 1)! - expected) <= 1, `F${f} 角色应移动 ${expected} 像素`);
  }
  assert(new Set(headY.values()).size >= 8, "高清动作帧不足");
  await page.locator("#next").blur();
  await page.keyboard.press("ArrowRight");
  assert.equal(await current(), 556);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await current(), 569);
  await page.keyboard.press("Space");
  await page.clock.runFor(400);
  const playing = await current();
  assert.equal(playing, 560, "从 F569 起按原速播放 400ms 应前进 5 帧");
  await page.click("#play");
  await page.clock.runFor(400);
  assert.equal(await current(), playing, "按钮应暂停播放");
  await page.getByRole("button", { name: "¼×" }).click();
  await page.click("#play");
  await page.clock.runFor(400);
  assert.equal(await current(), playing + 1, "四分之一速播放 400ms 应前进一帧");
  await page.click("#play");
  await page.setViewportSize({ width: 360, height: 780 });
  await page.clock.runFor(100);
  for (const [name, classic, hd] of [["高清", false, true], ["原版", true, false], ["对照", true, true]] as const) {
    await page.getByRole("button", { name }).click();
    assert.equal(await page.isVisible("#classic"), classic);
    assert.equal(await page.isVisible("#hd"), hd);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `移动端${name}视图横向溢出`);
  }
  assert.deepEqual(errors, []);
  console.log("甲板样片通过，经典 14 帧 RGB、高清 14 帧 RGBA、红帽位移、循环步进、播放暂停和移动端宽度");
} finally {
  await browser.close();
}
