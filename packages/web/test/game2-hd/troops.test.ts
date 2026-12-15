import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import { ResourceArchive, type Graphics } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { MIRROR_FLAG, FLIP_VERTICAL_BIT } from "../../../game2/src/constants.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { TileSheet } from "../../../game2/src/TileSheet.ts";
import type { loadTroops } from "../../src/game2-hd/painted-troops.ts";

declare const art: { loadTroops: typeof loadTroops };
const root = resolve(import.meta.dirname, "../..");
await loadGameFixtures(2);
const png = new ResourceArchive(readFileSync(resolve(root, "../../reverse/game2/1-jar-unpacked/res/actorPng.bin")));
const navy = TileSheet.a_PaletteFrames().find(f => f.index === 0 && f.frame === 1)!;
const sheets = [png.entry(0), navy.bytes, png.entry(4)].map(bytes => Buffer.from(bytes).toString("base64"));

// 从原包绘制路径独立采集每帧每片的源、目标和变换，包括只出现一次的附加小图。
const actors = [1, 2, 3, 4, 5, 6].map(typeId => {
  const def = SpriteDef.loadFromArchive(typeId)!;
  const rows = (data: ArrayLike<ArrayLike<number>>) => Array.from(data, row => Array.from(row));
  const sheet = def["tileSheet"];
  const spriteDef = {
    tileSheet: { cellWidth: [...sheet["cellWidth"]], cellHeight: [...sheet.cellHeight] },
    actionFrameGroups: rows(def["actionFrameGroups"]),
    groupTileIndices: rows(def["groupTileIndices"]),
    groupTileOffsetX: rows(def.groupTileOffsetX),
    groupTileOffsetY: rows(def.groupTileOffsetY),
  };
  const flips = [0, MIRROR_FLAG, FLIP_VERTICAL_BIT, MIRROR_FLAG | FLIP_VERTICAL_BIT];
  const frames = spriteDef.actionFrameGroups.flatMap((seq, action) => seq.flatMap((group, frameIndex) =>
    flips.map(flip => {
      const parts: number[][] = [];
      const actionCode = action | flip;
      def.drawFrame({
        setClip() {},
        drawRegion(_: unknown, ...args: number[]) { parts.push(args.slice(0, 7)); },
      } as unknown as Graphics, 48, 72, actionCode, frameIndex, 0, 0);
      return { group, actionCode, frameIndex, parts, inverted: !!(flip & FLIP_VERTICAL_BIT) };
    })));
  return { typeId, spriteDef, frames };
});

const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "src/game2-hd/painted-troops.ts"), name: "art", formats: ["iife"] } },
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!/^\/game2-hd\/a-foe-(arms|pants|faces|extras)\.webp$/.test(path)) return route.abort();
    return route.fulfill({ contentType: "image/webp", body: readFileSync(resolve(root, "public" + path)) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: out.output[0].code });
  const result = await page.evaluate(async ({ actors, sheets }) => {
    const draw = await art.loadTroops();
    const originals = await Promise.all(sheets.map(async png => {
      const image = new Image();
      image.src = "data:image/png;base64," + png;
      await image.decode();
      return image;
    }));
    const width = 96, height = 144;
    function canvas(scale: number) {
      const c = document.createElement("canvas");
      c.width = width * scale;
      c.height = height * scale;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = false;
      return ctx;
    }
    const old = canvas(1), hd = canvas(4);
    const axes = [[1,0,0,1],[1,0,0,-1],[-1,0,0,1],[-1,0,0,-1],[0,1,1,0],[0,1,-1,0],[0,-1,1,0],[0,-1,-1,0]];
    const cells = new Set<string>();
    function check(img: HTMLCanvasElement, palette: number, id: number) {
      const key = [palette, id].join();
      if (cells.has(key)) return;
      cells.add(key);
      const { width: w, height: h } = img;
      const pixels = img.getContext("2d")!.getImageData(0, 0, w, h).data;
      let cloth = 0, skin = 0, opaque = 0, white = 0, tail = 0, upper = 0, lower = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] < 128) continue;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
        const x = (i / 4) % w, y = Math.floor(i / 4 / w);
        opaque++;
        if (palette ? b > r + 24 && g > r + 8 : g > b + 24 && r > b + 18 && g > r) cloth++;
        if (r > g + 31 && g > b + 19 && g > 64) skin++;
        if (Math.min(r, g, b) > 170) white++;
        if (x < w * .43 && (palette ? b > r + 24 : r > g + 15 && g > b + 28)) tail++;
        if (y < h * .25) upper++;
        if (y > h * .75) lower++;
      }
      if (opaque < 28) throw new Error(key + " 空片");
      if ([53, 54].includes(id) && (cloth < 96 || skin < 94)) throw new Error(key + " 抓握缺少手指或道具");
      if ([33, 64].includes(id) && (white < 95 || tail < 20)) throw new Error(key + " 白头巾或飘带缺失");
      if ([34, 73, 78].includes(id) && skin < 32) throw new Error(key + " 手指缺失");
      if (id === 63 && (white < 150 || upper < 3 || lower < 3)) throw new Error(key + " 闪光或火星缺失");
    }
    const seen = new Set<string>();
    let total = 0;
    for (const { typeId, spriteDef, frames } of actors) {
      for (const palette of typeId === 6 ? [0] : [0, 1]) {
        const png = originals[typeId === 6 ? 2 : palette];
        for (const { group, actionCode, frameIndex, parts, inverted } of frames) {
          total++;
          const label = [typeId, palette, actionCode, frameIndex].join("/");
          const actor = { typeId, spriteDef: spriteDef as unknown as SpriteDef, actionCode, frameIndex, palette };
          old.clearRect(0, 0, width, height);
          hd.clearRect(0, 0, width, height);
          const drawImage = hd.drawImage;
          let count = 0;
          hd.drawImage = (img: CanvasImageSource, ...args: number[]) => {
            const [sx, sy, w, h, transform, x, y] = parts[count];
            const [a, b, c, d] = axes[transform];
            const cx = x + (a ? w : h) / 2, cy = y + (a ? h : w) / 2;
            old.save();
            old.setTransform(a, b, c, d, cx, cy);
            old.drawImage(png, sx, sy, w, h, -w / 2, -h / 2, w, h);
            old.restore();
            const m = hd.getTransform();
            if ([m.a,m.b,m.c,m.d,m.e,m.f].some((v, i) => Math.abs(v / 4 - [a,b,c,d,cx,cy][i]) > 1e-5) ||
                args.join() !== [0,0,w*4,h*4,-w/2,-h/2,w,h].join()) throw new Error(label + " 部件方向或落点有误");
            const id = typeId === 6 ? 128 : spriteDef.groupTileIndices[group][count] & 4095;
            check(img as HTMLCanvasElement, palette, id);
            count++;
            Reflect.apply(drawImage, hd, [img, ...args]);
          };
          if (!draw(hd, actor, 48, 72) || count !== parts.length) throw new Error(label + " 缺少部件");
          hd.drawImage = drawImage;
          seen.add([typeId, palette, group].join());
          const a = old.getImageData(0, 0, width, height).data;
          const b = hd.getImageData(0, 0, width * 4, height * 4).data;
          // 快速出拳两片腰带与裤腿刚好相接，不能因图集透明边出现横向缝隙。
          if (group === 17 || group === 18) {
            const cut = (72 + (inverted ? 1 : -1) * (group === 17 ? 17 : 14)) * 4;
            const row = (y: number) => b.subarray(y * width * 16, (y + 1) * width * 16);
            const top = row(cut - 1), bottom = row(cut);
            if (!top.some((v, i) => i % 4 === 3 && v >= 128 && bottom[i] >= 128)) {
              throw new Error(label + " 腰带上下断开");
            }
          }
          let union = 0, both = 0, uniform = 0;
          for (let i = 0; i < width * height; i++) {
            const pixel = (Math.floor(i / width) * 4 + 2) * width * 4 + i % width * 4 + 2;
            const r = b[pixel * 4], g = b[pixel * 4 + 1], blue = b[pixel * 4 + 2], alpha = b[pixel * 4 + 3];
            if (a[i*4+3] || alpha >= 128) union++;
            if (a[i*4+3] && alpha >= 128) both++;
            if (alpha >= 128 && (typeId === 6 ? Math.min(r,g,blue) >= 166 :
              palette ? blue > r + 24 && g > r + 8 : g > blue + 24 && r > blue + 18 && g > r)) uniform++;
          }
          if (!union || both / union < .72) throw new Error(label + " 轮廓错位 " + both / union);
          if (uniform < 36) throw new Error(label + " 制服配色有误 " + uniform);
        }
      }
    }
    return [total, seen.size, cells.size];
  }, { actors, sheets });
  assert.deepEqual(result, [548, 111, 99]);
  console.log("二代敌人和军官 69 帧，含配色和四种朝向共 548 帧，部件、轮廓和制服通过");
} finally {
  await browser.close();
}
