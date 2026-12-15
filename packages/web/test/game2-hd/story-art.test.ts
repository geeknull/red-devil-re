import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import { ResourceArchive } from "@red-devil/j2me-shim";
declare const art: typeof import("./story-browser.ts");

const root = resolve(import.meta.dirname, "../..");
const source = (name: string) => Buffer.from(new ResourceArchive(
  readFileSync(resolve(root, `../../reverse/game2/1-jar-unpacked/res/${name}.bin`)),
).entry(6));
const sheet = source("actorPng").toString("base64");
const table = source("t");
const cells = Array.from({ length: table.readUInt16LE(2) }, (_, i) => {
  const offset = 4 + i * 6;
  return [table.readUInt16LE(offset), table.readUInt16LE(offset + 2), table[offset + 4], table[offset + 5]];
});
assert.equal(cells.length, 41);

const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "test/game2-hd/story-browser.ts"), name: "art", formats: ["iife"] } },
});
const result = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in result && result.output[0].type === "chunk");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!/^\/game2-hd\/a-story-(cover|portrait)\.webp$/.test(path)) return route.abort();
    return route.fulfill({ path: resolve(root, "public" + path) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: result.output[0].code });
  const rows = await page.evaluate(async ({ cells, sheet }) => {
    const story = await art.loadStory();
    const original = new Image();
    original.src = "data:image/png;base64," + sheet;
    await original.decode();
    const surface = (w: number, h: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      return canvas.getContext("2d", { willReadFrequently: true })!;
    };
    const src = surface(original.width, original.height);
    src.drawImage(original, 0, 0);
    return cells.map(([x, y, w, h], cell) => {
      const frame = surface(w * 4, h * 4);
      frame.scale(4, 4);
      story.art(frame, cell);
      const a = src.getImageData(x, y, w, h).data;
      const b = frame.getImageData(0, 0, w * 4, h * 4).data;
      // 比较实际着色轮廓，保留高清边缘的半透明过渡，避免缺图或整格偏移。
      let both = 0, either = 0;
      for (let row = 0; row < h * 4; row++) for (let col = 0; col < w * 4; col++) {
        const before = a[((row >> 2) * w + (col >> 2)) * 4 + 3] > 90;
        const after = b[(row * w * 4 + col) * 4 + 3] > 90;
        if (before || after) either++;
        if (before && after) both++;
      }
      return { cell, overlap: both / either, colors: new Set(new Uint32Array(b.buffer)).size };
    });
  }, { cells, sheet });
  for (const { cell, overlap, colors } of rows) {
    const face = cell >= 14 && cell <= 17;
    const panel = cell === 0 || cell >= 29 && cell <= 33;
    assert.ok(overlap >= (panel ? .94 : face ? .80 : .60), `二代第 ${cell} 格原图与高清轮廓交并比 ${overlap}`);
    if (face) assert.ok(colors > 3000, `二代头像 ${cell} 缺少高清原画细节`);
  }
  console.log("二代 41 格面板、头像、数字与标记已逐格核对原包轮廓");
} finally {
  await browser.close();
}
