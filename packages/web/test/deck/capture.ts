// 从原始 JAR 导出二代甲板样片。加 --check 时只核对已提交的数据，不改文件。
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { scenes } from "../pixels/cases.ts";
import { frameVerifier, sha256 } from "../pixels/compare.ts";
import { capture } from "../pixels/emulator.ts";
import { loadScript } from "../pixels/fixture.ts";
import { stateFields } from "../pixels/state.ts";

const target = resolve(import.meta.dirname, "../../public/deck");
const { values: { check } } = parseArgs({ options: { check: { type: "boolean" } } });
const scene = scenes.find(s => s.fixture?.name === "game2-beat-level0");
assert(scene?.fixture);
const { width, height } = scene;
const columns = 7;
const first = 556;
const script = await loadScript(scene);
assert(script);
const { images, states } = await capture(scene, script);
// 先用完整回放的原包指纹验收，再从中取帧。状态表每帧都有，RGB 仅在采样帧有。
frameVerifier(scene, images);
assert.equal(sha256(Buffer.from(states.join("\n"))), scene.fixture.stateHash);
const frames = Array.from({ length: 14 }, (_, i) => {
  const frame = first + i;
  const row = states[frame].split(",");
  function field(name: typeof stateFields[number]) {
    const value = row[stateFields.indexOf(name)];
    assert(value && Number.isInteger(Number(value)), `F${frame} 缺少 ${name}`);
    return Number(value);
  }
  // LevelScene.render 和 ActorBase.paint 分别截取摄像机与角色定点坐标的整数部分。
  const cameraX = field("cameraX") / 1024, cameraY = field("cameraY") / 1024;
  const playerX = field("playerX") / 1024, playerY = field("playerY") / 1024;
  return {
    frame, cameraX, cameraY, playerX, playerY,
    screenX: Math.floor(playerX) - Math.floor(cameraX),
    screenY: Math.floor(playerY) - Math.floor(cameraY),
    actionId: field("actionId"), animationFrame: field("animationFrame"),
    mirrored: field("actionCode") < 0, uiState: field("uiState"), health: field("health"),
    magazineAmmo: field("magazineAmmo"), grenadeCount: field("grenadeCount"),
    hudFlash: field("frameCounter") % 4 > 1,
  };
});
const samples = frames.map(({ frame }) => {
  const image = images[scene.frames.indexOf(frame)];
  assert(image, `F${frame} 未纳入原包整屏对照`);
  return image;
});
const trace = {
  source: scene.fixture.name, jarHash: scene.jarHash, rgbHash: sha256(Buffer.concat(samples)),
  width, height, columns, frameMs: 80, frames,
};
const png = resolve(target, "classic.png");
const json = resolve(target, "trace.json");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  // RGB24 无损封装为 PNG，不做插值。核验按解码后的 RGBA 比较，允许 PNG 压缩器不同。
  const encoded = await page.evaluate(async ({ cells, width, height, columns, existing }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width * columns;
    canvas.height = height * Math.ceil(cells.length / columns);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    if (existing !== undefined) {
      const image = new Image();
      image.src = "data:image/png;base64," + existing;
      await image.decode();
      if (image.width !== canvas.width || image.height !== canvas.height) throw new Error("帧表尺寸不符");
      ctx.drawImage(image, 0, 0);
    }
    for (const [i, cell] of cells.entries()) {
      const x = (i % columns) * width, y = Math.floor(i / columns) * height;
      const rgb = atob(cell);
      const tile = ctx.createImageData(width, height);
      for (let j = 0, k = 0; j < rgb.length;) {
        tile.data[k++] = rgb.charCodeAt(j++);
        tile.data[k++] = rgb.charCodeAt(j++);
        tile.data[k++] = rgb.charCodeAt(j++);
        tile.data[k++] = 255;
      }
      if (existing !== undefined) {
        const actual = ctx.getImageData(x, y, width, height);
        if (!tile.data.every((value, p) => value === actual.data[p])) throw new Error(`第 ${i + 1} 格与原包不符`);
      } else ctx.putImageData(tile, x, y);
    }
    return existing !== undefined ? "" : canvas.toDataURL().split(",")[1];
  }, {
    cells: samples.map(b => b.toString("base64")), width, height, columns,
    existing: check ? await readFile(png, "base64") : undefined,
  });
  if (check) {
    assert.deepEqual(JSON.parse(await readFile(json, "utf8")), trace);
  } else {
    await mkdir(target, { recursive: true });
    await writeFile(png, Buffer.from(encoded, "base64"));
    await writeFile(json, JSON.stringify(trace, null, 2) + "\n");
  }
  console.log(`二代 F${first}–${frames.at(-1)!.frame} 共 ${frames.length} 帧，${check ? "与原包一致" : "已导出"}，RGB SHA-256 ${trace.rgbHash}`);
} finally {
  await browser.close();
}
