import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ResourceArchive } from "@red-devil/j2me-shim";
import { chromium } from "playwright-core";
import { build } from "vite";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game1/src/ProjectileActor.ts";
import { TileMap } from "../../../game1/src/TileMap.ts";
import "../hd/terrain.ts";
import type { loadLandscape } from "../../src/game1-hd/landscape.ts";

declare const art: { loadLandscape: typeof loadLandscape };

// 将每关的图集和世界坐标打包送入浏览器，含普通路线中镜头外的图块。
await loadGameFixtures(1);
const levels = new ResourceArchive(readFileSync(new URL("../../public/res/s.bin", import.meta.url)));
const maps = Array.from({ length: levels.entryCount }, (_, i) => {
  const header = levels.entry(i);
  const entry = header[header[0] === 2 ? 6 : 3];
  const map = TileMap.loadFromBin(entry > 2 ? entry - 2 : entry, 0, 0)!;
  const rows = Array.from({ length: map.getPixelHeight() / 16 }, (_, y) =>
    Array.from({ length: map.getPixelWidth() / 16 }, (_, x) => map["resolveTileIndex"](x * 16, y * 16)));
  return { rows, atlas: TileMap.loadedAtlasId };
});
assert.equal(maps.reduce((n, map) => n + map.rows.length * map.rows[0].length, 0), 10076);
const root = resolve(import.meta.dirname, "../..");
const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "src/game1-hd/landscape.ts"), name: "art", formats: ["iife"] } },
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!/^\/game1-hd\/a-land[a-z]+\.webp$/.test(path)) return route.abort();
    return route.fulfill({ path: resolve(root, "public" + path) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: out.output[0].code });
  const result = await page.evaluate(async maps => {
    const draw = await art.loadLandscape();
    return maps.map(({ rows, atlas }, level) => {
      const width = rows[0].length * 16, height = rows.length * 16;
      const map = {
        viewportOriginX: 0, viewportOriginY: 0, viewportWidth: width, viewportHeight: height,
        getPixelWidth: () => width, getPixelHeight: () => height,
        resolveTileIndex: (x: number, y: number) => rows[(y % height) / 16][(x % width) / 16],
      };
      const sheet = document.createElement("canvas");
      sheet.width = width * 4;
      sheet.height = height * 4;
      const c = sheet.getContext("2d", { willReadFrequently: true })!;
      c.scale(4, 4);
      c.imageSmoothingEnabled = false;
      draw(c, map as unknown as TileMap, atlas);
      function area(x: number, y: number, check: (r: number, g: number, b: number) => boolean) {
        const rgb = c.getImageData(x * 64, y * 64, 64, 64).data;
        let count = 0;
        for (let i = 0; i < rgb.length; i += 4) if (check(rgb[i], rgb[i + 1], rgb[i + 2])) count++;
        return count;
      }
      const green = (r: number, g: number, b: number) => g > Math.max(r, b) + 35;
      const red = (r: number, g: number, b: number) => r > Math.max(g, b) + 48;
      const gold = (r: number, g: number, b: number) => r > 145 && g > 120 && b < g - 50;
      const shade = (r: number, g: number, b: number) => Math.max(r, g, b) < 58;
      let trees = 0, branches = 0, stumps = 0, ladders = 0, signs = 0, switches = 0;
      const check = (ok: boolean, label: string, x: number, y: number) => {
        if (!ok) throw new Error(`第${level + 1}关 (${x}, ${y}) ${label}`);
      };
      rows.forEach((row, y) => row.forEach((id, x) => {
        if (atlas === 0) {
          if (id === 7) {
            trees++;
            check(area(x, y, green) > 220 && area(x + 1, y, green) > 220, "缺少树冠", x, y);
            if (row[x + 2] === 16) {
              branches++;
              check(area(x + 2, y, green) > 150, "右枝与图号 16 不符", x, y);
            } else if (row[x + 2] !== 7) {
              check(area(x + 2, y, green) < 150, "多出右枝", x, y);
            }
          }
          if (id === 17) {
            check(area(x, y, (r, g, b) => r > b + 25 && g > b) > 220, "缺少树干", x, y);
            if (rows[y - 1][x] !== 8) {
              stumps++;
              check(area(x, y - 1, green) < 10, "树桩上多出树冠", x, y);
            }
          }
          if ([13, 14, 23].includes(id)) {
            ladders++;
            check(area(x, y, (r, g, b) => g > b + 35 && g > r * 0.9) > 160, "缺少藤梯", x, y);
          }
          if (id >= 29 && id <= 32) check(area(x, y, green) > 80, "缺少藤叶", x, y);
          if (id === 34) check(area(x, y, shade) > 3380, "暗岩或洞口被覆盖", x, y);
          if (id === 41) {
            // 山口向外多伸的一格，左缘仍是天空。裁图超出雪山末端时会透出岩壁。
            const sky = c.getImageData(64 * x, 64 * y + 40, 1, 1).data;
            check(sky[2] > 195, "山口天空中断", x, y);
          }
          if (id === 47) {
            const ridge = c.getImageData(64 * x, 64 * y, 64, 64);
            check(new Set(new Uint32Array(ridge.data.buffer)).size > 180, "缺少雪山", x, y);
          }
        } else if (atlas === 1) {
          if (id === 11 || id === 12 || id === 37) {
            ladders++;
            check(area(x, y, gold) > 200, "缺少木梯", x, y);
          }
          if (id === 48) check(area(x, y, (r, g, b) => r === 49 && g === 16 && b === 66) === 4096, "暮色偏移", x, y);
          if (id === 10) check(area(x, y, gold) > 90, "缺少围栏圆灯", x, y);
          if (id === 0 || id === 1 || id === 8 || id === 9) {
            // 路面上层靠下的亮沿和下层砖缝独立。斜切口不应截断两条横向反光。
            const data = c.getImageData(x * 64, y * 64 + (id < 2 ? 57 : 21), 64, 1).data;
            let lit = 0;
            for (let i = 0; i < data.length; i += 4) if (data[i] > 145 && data[i + 1] > 100) lit++;
            check(lit >= 48, "地面横沿断裂", x, y);
          }
        } else {
          if ([15, 16, 22, 38].includes(id)) {
            ladders++;
            check(area(x, y, gold) > 125, "缺少钢梯", x, y);
          }
          if ([6, 7, 14, 19, 36].includes(id)) check(area(x, y, gold) > 380, "缺少黄铜管道", x, y);
          if (id === 9 || id === 44) check(area(x, y, shade) > 3450, "洞开的门被填实", x, y);
          if (id === 45) {
            switches++;
            check(area(x, y, red) > 160, "缺少门边开关", x, y);
          }
          if (id === 21) {
            signs++;
            check(area(x, y, red) > 750 && area(x + 1, y + 1, red) > 240, "缺少警示牌", x, y);
          }
        }
      }));

      // 缓存的材质必须贴在世界上。第五关一屏跨过首尾，末关震动时底部回到地图最上方。
      map.viewportWidth = map.viewportHeight = 176;
      map.viewportOriginX = level === 4 ? width - 7 : 13;
      map.viewportOriginY = level === 7 ? 2 : height === 176 ? 0 : 7;
      const view = document.createElement("canvas");
      view.width = view.height = 704;
      const v = view.getContext("2d")!;
      v.scale(4, 4);
      v.imageSmoothingEnabled = false;
      draw(v, map as unknown as TileMap, atlas);
      const actual = new Uint32Array(v.getImageData(0, 0, 704, 704).data.buffer);
      const world = new Uint32Array(c.getImageData(0, 0, sheet.width, sheet.height).data.buffer);
      for (let y = 0; y < 704; y++) {
        const wy = (map.viewportOriginY * 4 + y) % sheet.height;
        for (let x = 0; x < 704; x++) {
          const wx = (map.viewportOriginX * 4 + x) % sheet.width;
          const pixel = actual[y * 704 + x];
          check(pixel >>> 24 === 255 && pixel === world[wy * sheet.width + wx], "卷屏后材质错位", x, y);
        }
      }
      return [trees, branches, stumps, ladders, signs, switches];
    });
  }, maps);
  // 第四关的 18 个梯格包含平台接头，碰撞检查另计 17 个可爬格。
  assert.deepEqual(result, [
    [4, 2, 0, 17, 0, 0], [2, 1, 2, 32, 0, 0], [6, 2, 0, 25, 0, 0],
    [0, 0, 0, 18, 0, 0], [0, 0, 0, 0, 0, 0],
    [0, 0, 0, 21, 8, 16], [0, 0, 0, 32, 14, 6], [0, 0, 0, 11, 8, 4],
  ]);
} finally {
  await browser.close();
}
