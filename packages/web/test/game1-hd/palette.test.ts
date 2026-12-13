import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import { ResourceArchive } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game1/src/ProjectileActor.ts";
import "../../../game2/src/index.ts";
import { SpriteDef as First } from "../../../game1/src/SpriteDef.ts";
import { SpriteDef as Second } from "../../../game2/src/SpriteDef.ts";
import { TileSheet } from "../../../game2/src/TileSheet.ts";
import type { CellArt, drawUnit } from "../../src/hd/uniform.ts";

declare const art: {
  infantry: CellArt, crew: CellArt, officer: CellArt, drawUnit: typeof drawUnit,
};

// 用原包里的动作表取实际出现的小图，不把头盔、帽子、蒙面或独立小物件合并成一张替代立绘。
await loadGameFixtures(1);
const first = [1, 2].map(id => First.loadFromBin(id)!);
const dyes = first[0]["atlas"]["palettes"].map(palette =>
  [8, 4, 0].map(shift => (palette[3] >> shift & 15) * 17));
await loadGameFixtures(2);
const second = [1, 2, 3, 4, 5, 6].map(id => Second.loadFromArchive(id)!);
const png = new ResourceArchive(readFileSync(new URL("../../public/res2/actorPng.bin", import.meta.url)));
for (const data of [png.entry(0), ...TileSheet.a_PaletteFrames().filter(f => f.index === 0).map(f => f.bytes)]) {
  const bytes = Buffer.from(data);
  const at = bytes.indexOf("PLTE") + 4 + 3 * 3;
  dyes.push([...bytes.subarray(at, at + 3)]);
}
assert.equal(dyes.length, 5);

const poses = [...first, ...second].map(def => {
  const one = def instanceof First;
  const officer = def === second[5];
  const used = one ? def["sequencePoseIndices"] : def["actionFrameGroups"];
  const frames = one ? def["poseModuleFrames"] : def["groupTileIndices"];
  const x = one ? def.poseModuleOffsetX : def.groupTileOffsetX;
  const y = one ? def.poseModuleOffsetY : def.groupTileOffsetY;
  return {
    sheet: one ? "infantry" as const : officer ? "officer" as const : "crew" as const,
    palettes: one ? [0, 1, 2] : officer ? [0] : [3, 4],
    w: Array.from(one ? def["atlas"].widths : def["tileSheet"]["cellWidth"]),
    h: Array.from(one ? def["atlas"].heights : def["tileSheet"].cellHeight),
    groups: [...new Set(used.flatMap(row => [...row]))].map(i => ({
      i, parts: [...frames[i]], x: [...x[i]], y: [...y[i]],
    })),
  };
});

// 在真实画布上检查换色与接缝，走正式绘制路径，构建不写磁盘。
const root = resolve(import.meta.dirname, "../..");
const entry = resolve(root, "src/hd/troop-test.ts");
const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry, name: "art", formats: ["iife"] } },
  plugins: [{
    name: "troop-test",
    resolveId(id) { if (id === entry) return entry; },
    load(id) {
      if (id === entry) return [
        'export { drawUnit } from "./uniform.ts"',
        'export { infantry } from "../game1-hd/troops.ts"',
        'export { crew, officer } from "../game2-hd/troops.ts"',
      ].join("\n");
    },
  }],
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: out.output[0].code });
  const count = await page.evaluate(({ poses, dyes }) => {
    const canvas = document.createElement("canvas");
    canvas.width = 384;
    canvas.height = 320;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(4, 4);
    // 排除独立的光效后，身体只能有一个大块。允许边缘有少量孤立的抗锯齿像素。
    function connected() {
      const { width, height } = canvas;
      const rgba = ctx.getImageData(0, 0, width, height).data;
      let count = 0;
      const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
      for (let start = 3; start < rgba.length; start += 4) {
        if (rgba[start] < 128) continue;
        const queue = [start];
        rgba[start] = 0;
        for (let i = 0; i < queue.length; i++) {
          for (const step of steps) {
            const at = queue[i] + step * 4;
            if (rgba[at] >= 128) {
              queue.push(at);
              rgba[at] = 0;
            }
          }
        }
        if (queue.length >= 40) count++;
      }
      return count === 1;
    }
    const cells = new Set<string>();
    for (const { sheet, w, h, groups, palettes } of poses) {
      const paint = art[sheet];
      for (const palette of palettes) {
        for (const group of groups) {
          const ids = group.parts.map(raw => raw & 4095);
          for (const id of ids) {
            const key = [sheet, palette, id].join("/");
            if (cells.has(key)) continue;
            const tile = paint(id, w[id], h[id], palette);
            if (tile !== paint(id, w[id], h[id], palette) || tile.width !== w[id] * 4 || tile.height !== h[id] * 4) {
              throw new Error(key + " 缓存或大小错误");
            }
            const data = tile.getContext("2d")!.getImageData(0, 0, tile.width, tile.height).data;
            function matches([r, g, b]: number[]) {
              let hits = 0;
              for (let i = 0; i < data.length; i += 4) {
                if (data[i + 3] >= 240 && Math.abs(data[i] - r) <= 10 &&
                  Math.abs(data[i + 1] - g) <= 10 && Math.abs(data[i + 2] - b) <= 10) hits++;
              }
              return hits;
            }
            if (!data.some((a, i) => i % 4 === 3 && a > 192)) throw new Error(key + " 空白");
            if (id === 1 && matches(dyes[palette]) < 5) throw new Error(key + " 制服与原包色阶不符");
            if (sheet === "infantry" && id === 0 && palette &&
              tile.toDataURL() !== paint(id, w[id], h[id], 0).toDataURL()) throw new Error(key + " 肤色或发色错误");
            if (sheet === "infantry" && id === 23 && palette &&
              tile.toDataURL() === paint(id, w[id], h[id], 0).toDataURL()) throw new Error(key + " 头盔没有随制服换色");
            if (sheet === "officer" && matches([248, 248, 248]) < 200) throw new Error(key + " 军官白衣缺失");
            if (sheet === "crew" && (id === 33 || id === 64) && matches([228, 237, 255]) < 30) {
              throw new Error(key + " 白色头饰缺失");
            }
            if (sheet === "crew" && id === 88 && matches([22, 20, 24]) < 400) throw new Error(key + " 黑色面罩缺失");
            if (sheet === "crew" && id === 72 && matches([255, 228, 160]) < 15) throw new Error(key + " 胸前弹带缺失");
            cells.add(key);
          }
          if (palette !== palettes[0]) continue;
          const effects = sheet === "infantry" ? [20, 22] : [63];
          const body = (row: number[]) => row.filter((_, i) => !effects.includes(ids[i]));
          ctx.clearRect(0, 0, 96, 80);
          art.drawUnit(ctx, 48, 64, false, false, body(group.parts), body(group.x), body(group.y), w, h, palette, paint);
          if (!connected()) throw new Error(sheet + " 姿势 " + group.i + " 出现身体断层");
        }
      }
    }
    return cells.size;
  }, { poses, dyes });
  assert.equal(count, 27 * 3 + 49 * 2 + 1);
  console.log(`两代敌兵和军官 ${count} 种小图配色及所有动作姿势接缝通过`);
} finally {
  await browser.close();
}
