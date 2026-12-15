import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import type { Graphics } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game1/src/ProjectileActor.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { FLIP_VERTICAL_BIT, MIRROR_FLAG } from "../../../game1/src/constants.ts";
import "../hd/parts.ts";
import type { loadMachines } from "../../src/game1-hd/machines.ts";

declare const art: { loadMachines: typeof loadMachines };
await loadGameFixtures(1);
const actors = [8, 9].map(typeId => {
  const def = SpriteDef.loadFromBin(typeId)!;
  const rows = (data: ArrayLike<ArrayLike<number>>) => Array.from(data, row => Array.from(row));
  const spriteDef = {
    atlas: { widths: [...def["atlas"].widths], heights: [...def["atlas"].heights] },
    sequencePoseIndices: rows(def["sequencePoseIndices"]),
    poseModuleFrames: rows(def["poseModuleFrames"]),
    poseModuleOffsetX: rows(def.poseModuleOffsetX),
    poseModuleOffsetY: rows(def.poseModuleOffsetY),
  };
  // 独立记录原包实际画出的矩形和方向。间隔帧两片车轮有一行重叠，不能直接平分。
  const frames = spriteDef.sequencePoseIndices.flatMap((seq, action) => seq.flatMap((group, currentFrame) =>
    [0, MIRROR_FLAG, FLIP_VERTICAL_BIT, MIRROR_FLAG | FLIP_VERTICAL_BIT].map(flip => {
      const parts: number[][] = [];
      const frameIndex = action | flip;
      def.paintSequenceFrame({
        setClip() {},
        drawRegion(_: unknown, ...args: number[]) { parts.push(args.slice(2, 7)); },
      } as unknown as Graphics, 48, 60, frameIndex, currentFrame, 0, 0);
      return { group, frameIndex, currentFrame, flip, parts };
    })));
  return { typeId, spriteDef, frames };
});

const root = resolve(import.meta.dirname, "../..");
const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "src/game1-hd/machines.ts"), name: "art", formats: ["iife"] } },
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");
const jeep = readFileSync(resolve(root, "public/game1-hd/a-story-jeep.webp")).toString("base64");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: out.output[0].code });
  const results = await page.evaluate(async ({ actors, jeep }) => {
    const image = new Image();
    image.src = "data:image/webp;base64," + jeep;
    await image.decode();
    const draw = art.loadMachines(image);
    const canvas = document.createElement("canvas");
    canvas.width = 96 * 4;
    canvas.height = 120 * 4;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(4, 4);
    ctx.imageSmoothingEnabled = false;
    const parts: number[][] = [];
    const original = ctx.drawImage;
    ctx.drawImage = (img: CanvasImageSource, ...args: number[]) => {
      const [x, y, w, h] = args.slice(-4), m = ctx.getTransform();
      const transform = (m.a < 0 ? 2 : 0) | (m.d < 0 ? 1 : 0);
      const left = (m.e + m.a * (m.a < 0 ? x + w : x)) / 4;
      const top = (m.f + m.d * (m.d < 0 ? y + h : y)) / 4;
      parts.push([w, h, transform, left, top]);
      Reflect.apply(original, ctx, [img, ...args]);
    };
    return actors.map(({ typeId, spriteDef, frames }) => {
      const images = new Set<string>(), wheels = new Set<string>();
      for (const { group, frameIndex, currentFrame, parts: expected, flip } of frames) {
        const actor = { typeId, spriteDef: spriteDef as unknown as SpriteDef, frameIndex, currentFrame, drawParam: 0, orientation: 0 };
        const label = typeId + "/" + group + "/" + flip;
        ctx.clearRect(0, 0, 96, 120);
        if (!draw(ctx, actor, 48, 60) || JSON.stringify(parts) !== JSON.stringify(expected)) throw new Error(label + " 拼帧错位");
        parts.length = 0;
        if (flip) continue;
        images.add(canvas.toDataURL());
        const pixel = (x: number, y: number) => ctx.getImageData((48 + x) * 4, (60 + y) * 4, 1, 1).data;
        if (typeId === 8) {
          for (const x of [-19, 18]) {
            if (pixel(x, -.5)[3] < 200 || pixel(x, 0)[3]) throw new Error(label + " 车轮离地或越界");
          }
          if (group <= 2) {
            const top = group === 1 ? -32 : -33;
            if (pixel(-23, top - .5)[3] || pixel(-23, top + .5)[3] < 200) throw new Error(label + " 车斗高度有误");
            wheels.add(ctx.getImageData(100, 184, 32, 32).data.join());
          }
        } else {
          for (const x of [-23, 23]) {
            const [r, g, b] = pixel(x, -22);
            const lit = [g > r + 60, g > 160 && r > 170, r > g + 60];
            if (b > 140 || !lit[group]) throw new Error(label + " 侧窗灯色错误");
          }
        }
      }
      return [frames.length, images.size, wheels.size];
    });
  }, { actors, jeep });
  assert.deepEqual(results, [[72, 12, 3], [12, 3, 0]]);
  console.log("一代车与箱体 21 帧、四种朝向和原包一致，12 种车姿、3 种侧窗状态检查通过");
} finally {
  await browser.close();
}
