import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game1/src/ProjectileActor.ts";
import { MIRROR_FLAG, FLIP_VERTICAL_BIT } from "../../../game1/src/constants.ts";
import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import type { loadFoes } from "../../src/game1-hd/foes.ts";

declare const art: { loadFoes: typeof loadFoes };

await loadGameFixtures(1);
const actors = [1, 2, 18].map(typeId => {
  const def = SpriteDef.loadFromBin(typeId)!;
  const rows = (data: ArrayLike<ArrayLike<number>>) => Array.from(data, row => Array.from(row));
  return {
    typeId,
    spriteDef: {
      atlas: { widths: [...def["atlas"].widths], heights: [...def["atlas"].heights] },
      sequencePoseIndices: rows(def["sequencePoseIndices"]),
      poseModuleFrames: rows(def["poseModuleFrames"]),
      poseModuleOffsetX: rows(def.poseModuleOffsetX),
      poseModuleOffsetY: rows(def.poseModuleOffsetY),
    },
  };
});

const root = resolve(import.meta.dirname, "../..");
const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "src/game1-hd/foes.ts"), name: "art", formats: ["iife"] } },
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!/^\/game1-hd\/a-foe-(common|poses|officer)\.webp$/.test(path)) return route.abort();
    return route.fulfill({ contentType: "image/webp", body: readFileSync(resolve(root, "public" + path)) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: out.output[0].code });
  const total = await page.evaluate(async ({ actors, mirror, flip }) => {
    const draw = await art.loadFoes();
    const canvas = document.createElement("canvas");
    const width = canvas.width = 256, height = canvas.height = 384;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(4, 4);
    ctx.imageSmoothingEnabled = false;
    // 原包侦察兵头顶前五行的黑蓝轮廓每行最多两段，只有一格浅色反光。
    // 四倍采样下一格为 16 个像素，另查灰盔高光和军帽徽记。
    function checkCrown(typeId: number, key: string, x: number, y: number) {
      const w = 13 * 4;
      const pixels = ctx.getImageData(x * 4, y * 4, w, 5 * 4).data;
      let cool = 0, silver = 0, gold = 0, spans = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const left = i % (4 * w) === 0;
        if (left) spans = 0;
        if (pixels[i + 3] < 128) continue;
        if (left || pixels[i - 1] < 128) spans++;
        if (typeId === 1 && spans > 2) throw new Error(key + " 侦察兵头顶有多处尖刺");
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        if (b > r + 6 && b < 105) cool++;
        if (Math.min(r, g, b) > 105) silver++;
        if (r > 170 && g > 100 && r > b + 60) gold++;
      }
      if (typeId === 1 && (cool < 80 || silver > 16)) throw new Error(key + " 侦察兵头顶缺少蓝黑色或银色过亮");
      if (typeId === 2 && silver < 160) throw new Error(key + " 缺少灰色头盔");
      if (typeId === 18 && gold < 8) throw new Error(key + " 缺少军帽金色徽记");
    }
    // 以 t.bin 中的小图锚点检查短暂细节。灰点跟随调色板，白色亮点和手持物保持原色。
    function checkAction(key: string, id: number, x: number, y: number, group: number, palette: number) {
      function hits(u: number, v: number, w: number, h: number, color: (r: number, g: number, b: number) => boolean) {
        const rgba = ctx.getImageData((x + u) * 4, (y + v) * 4, w * 4, h * 4).data;
        let count = 0;
        for (let i = 0; i < rgba.length; i += 4) {
          if (rgba[i + 3] >= 120 && color(rgba[i], rgba[i + 1], rgba[i + 2])) count++;
        }
        return count;
      }
      const dye = (r: number, g: number, b: number) => palette === 0 ? Math.min(r, g, b) > 130
        : palette === 1 ? r > 220 && g > 100 && b < 10 : g > 145 && g > r + 30 && b < 85;
      // 正常站立、屈膝、跨步、受击用不同的小图。取鞋面中央检查三种深色皮革，
      // 避开鞋底的黑线和旁边更亮的裤脚。
      const toe: Record<number, [number, number]> = {
        2: [0, 10], 3: [2, 11], 4: [0, 10], 5: [2, 11], 8: [20, 27], 11: [0, 4],
        14: [8, 18], 15: [2, 29], 16: [9, 25], 19: [0, 0], 25: [13, 29], 26: [0, 11],
      };
      if (toe[id]) {
        const count = hits(...toe[id], 8, 4, (r, g, b) => palette === 0 ? g > r + 4 && Math.abs(b - g) < 8
          : palette === 1 ? r > g + 24 && g > b + 15 && g < 116 : g > r + 17 && r > b + 8 && g < 145);
        if (count < 35) throw new Error(key + " 鞋面没有按原包换色");
      }
      if (id === 0 && (group === 10 || group === 11) &&
          hits(2, 11, 4, 2, (r, g, b) => r > g + 30 && g > b + 12) < 45) {
        throw new Error(key + " 出拳时下颌被衣袖遮挡");
      }
      if (id === 8 && hits(0, 18, 3, 4, dye) < 8) throw new Error(key + " 低头时缺少光点");
      if ((id === 10 || id === 13) &&
          hits(id === 10 ? 33 : 9, id === 10 ? 12 : 0, 7, 7, (r, g, b) => b > r + 10 && g > r) < 90) {
        throw new Error(key + " 手持投掷物丢失或变色");
      }
      if ((id === 10 || id === 13) &&
          hits(id === 10 ? 34 : 11, id === 10 ? 13 : 3.5, 3.5, 2, (r, g, b) => r > 140 && r > g + 30 && g > b + 18) < 18) {
        throw new Error(key + " 投掷物前面看不到手指");
      }
      if (id === 20 && hits(0, 0, 9, 7, (r, g, b) => r > 220 && g > 175 && b < 145) < 110) {
        throw new Error(key + " 站姿或蹲姿缺少闪光");
      }
      if (id === 22 && (!hits(16, 0, 2, 1, dye) || hits(14, 0, 1, 1, dye))) {
        throw new Error(key + " 抛出时弧线末端缺少断点");
      }
      if (id === 25 && hits(0, 32, 12, 1, () => true)) throw new Error(key + " 受击时左脚未收起");
      if (id === 27 && hits(2, 3, 2, 5, (r, g, b) => r > 220 && g < 40 && b < 80) < 20) throw new Error(key + " 受击缺少红点");
    }
    // 同一人可以有相同的重复帧，原作中不同的姿势和配色则不能退化为同一张图。
    let count = 0;
    for (const { typeId, spriteDef } of actors) {
      const images = new Set<string>();
      const heads = new Set<string>();
      const brows = new Set<string>();
      const poses = new Set<number>();
      let headCount = 0;
      for (const [frameIndex, sequence] of spriteDef.sequencePoseIndices.entries()) {
        for (const [currentFrame, group] of sequence.entries()) {
          if (poses.has(group)) continue;
          poses.add(group);
          const parts = spriteDef.poseModuleFrames[group];
          const low = group === 14;
          if (typeId !== 18) {
            if (parts.includes(0)) headCount++;
            // 低头用 8 号整片，倒地只露身体和手。其余姿势由 0 号头按兵种叠加头盔。
            if (parts.includes(low ? 21 : 23) !== (typeId === 2 && group !== 15)) {
              throw new Error(`${typeId}/${group} 原包头盔层异常`);
            }
          }
          const head = typeId === 18 ? parts.findIndex(id => id === 10 || id === 11)
            : typeId === 2 ? parts.indexOf(low ? 21 : 23) : parts.indexOf(low ? 8 : 0);
          for (const drawParam of typeId === 18 ? [0] : [0, 1, 2]) {
            const actor = { typeId, spriteDef: spriteDef as unknown as SpriteDef, frameIndex, currentFrame, drawParam, orientation: 0 };
            const key = [typeId, group, drawParam].join("/");
            const render = (flags: number) => {
              ctx.clearRect(0, 0, 64, 96);
              if (!draw(ctx, { ...actor, frameIndex: frameIndex | flags }, 32, 48)) throw new Error(key + " 未覆盖");
              return ctx.getImageData(0, 0, width, height).data;
            };
            const upright = render(0);
            if (typeId !== 18) {
              parts.forEach((id, i) => checkAction(key, id, 32 + spriteDef.poseModuleOffsetX[group][i],
                48 + spriteDef.poseModuleOffsetY[group][i], group, drawParam));
            }
            const signature = canvas.toDataURL();
            if (images.has(signature)) throw new Error(key + " 姿势或配色重复");
            images.add(signature);
            if (head >= 0 && (typeId === 1 || !drawParam)) {
              // 8 号片的头顶在片内 x=8，头盔和军帽则直接取原包叠层位置。
              checkCrown(typeId, key, 32 + spriteDef.poseModuleOffsetX[group][head] + (low && typeId === 1 ? 8 : 0),
                48 + spriteDef.poseModuleOffsetY[group][head]);
            }
            if (typeId !== 18 && group === 4) {
              // 待机头部的前 11 格是独立的头盔层，黑发不染色，头盔跟随制服。
              heads.add(ctx.getImageData(23 * 4, 8 * 4, 13 * 4, 11 * 4).data.join());
            }
            if (typeId === 1 && (group === 4 || group === 5 || group === 6)) {
              // 抬臂前后眉眼都应露出，按动作表里的头部位置对齐再比。
              const index = spriteDef.poseModuleFrames[group].indexOf(0);
              const left = 32 + spriteDef.poseModuleOffsetX[group][index];
              const top = 48 + spriteDef.poseModuleOffsetY[group][index];
              brows.add(ctx.getImageData((left + 2) * 4, (top + 7) * 4, 4 * 4, 2 * 4).data.join());
            }
            for (const flags of [mirror, flip, mirror | flip]) {
              const transformed = render(flags);
              for (let i = 3; i < upright.length; i += 4) {
                const x = (i - 3) / 4 % width, y = Math.floor(i / 4 / width);
                const tx = flags & mirror ? width - x - 1 : x;
                const ty = flags & flip ? height - y - 1 : y;
                if (upright[i] !== transformed[(ty * width + tx) * 4 + 3]) throw new Error(key + " 翻转错位");
              }
            }
            // 投掷姿势有一条独立的白色弧线。除此以外，身体、头和手脚须相连。
            const areas = [];
            const steps = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1];
            for (let start = 3; start < upright.length; start += 4) {
              if (upright[start] < 128) continue;
              const queue = [start];
              upright[start] = 0;
              for (let i = 0; i < queue.length; i++) {
                for (const step of steps) {
                  const at = queue[i] + step * 4;
                  if (upright[at] >= 128) {
                    queue.push(at);
                    upright[at] = 0;
                  }
                }
              }
              if (queue.length >= 40) areas.push(queue.length);
            }
            const expected = typeId === 2 && group === 9 ? 2 : 1;
            if (areas.length !== expected) throw new Error(key + " 出现身体断层");
            count++;
          }
        }
      }
      if (typeId !== 18 && headCount !== 13) throw new Error(typeId + " 原包头部姿势数有变");
      if (typeId !== 18 && heads.size !== (typeId === 2 ? 3 : 1)) throw new Error(typeId + " 头部换色错误");
      if (typeId === 1 && brows.size !== 1) throw new Error("侦察兵抬臂时眉眼被遮挡");
    }
    return count;
  }, { actors, mirror: MIRROR_FLAG, flip: FLIP_VERTICAL_BIT });
  assert.equal(total, (15 + 15) * 3 + 10);
  console.log(`一代敌人 ${total} 组姿势与配色、接缝和三种翻转通过`);
} finally {
  await browser.close();
}
