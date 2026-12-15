import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
declare const art: typeof import("./terrain-browser.ts");

const root = resolve(import.meta.dirname, "../..");
const bundle = await build({
  root, configFile: false, logLevel: "error",
  build: { write: false, lib: { entry: resolve(root, "test/game2-hd/terrain-browser.ts"), name: "art", formats: ["iife"] } },
});
const out = Array.isArray(bundle) ? bundle[0] : bundle;
assert.ok("output" in out && out.output[0].type === "chunk");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html>" });
    if (!/^\/(res2\/\w+\.bin|game2-hd\/(cabin|sea)\.webp)$/.test(path)) return route.abort();
    return route.fulfill({ path: resolve(root, "public" + path) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: out.output[0].code });
  const result = await page.evaluate(async () => {
    const draw = await art.loadTerrain();
    const maps = await art.loadMaps();
    const [deck, cabin] = await art.checkMasks(maps);
    if (deck !== 128 || cabin !== 74) throw new Error(`组合数不符，甲板 ${deck}，船舱 ${cabin}`);
    const surface = (w: number, h: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = w * 4;
      canvas.height = h * 4;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.imageSmoothingEnabled = false;
      ctx.scale(4, 4);
      return ctx;
    };
    const screen = surface(176, 172);
    return maps.map((map, level) => {
      const width = map.getMapWidth(), height = map.getMapHeight();
      const c = surface(width, height);
      const check = (ok: boolean, label: string, x: number, y: number) => {
        if (!ok) throw new Error(`第${level + 1}关 (${x}, ${y}) ${label}`);
      };
      const render = (x: number, y: number) => {
        map.setCameraPosition(x, y);
        screen.clearRect(0, 0, 176, 172);
        draw(screen, map);
      };
      // 扫过可见与通常镜头之外的所有格子，包含跨越屏幕边界的门框与梯口。
      for (let y = 0; y < height; y += 172) for (let x = 0; x < width; x += 176) {
        render(x, y);
        c.drawImage(screen.canvas, x, y, 176, 172);
      }
      const data = c.getImageData(0, 0, width * 4, height * 4).data;
      const world = new Uint32Array(data.buffer);
      check(world.every(p => p >>> 24 === 255), "地形有未填满的区域", 0, 0);
      function area(x: number, y: number, w: number, h: number, match: (r: number, g: number, b: number) => boolean) {
        let count = 0;
        for (let j = y * 4; j < (y + h) * 4; j++) for (let i = x * 4; i < (x + w) * 4; i++) {
          const p = 4 * (j * 4 * width + i);
          if (match(data[p], data[p + 1], data[p + 2])) count++;
        }
        return count;
      }
      const red = (r: number, g: number, b: number) => r > Math.max(g, b) + 48;
      const gold = (r: number, g: number, b: number) => r > 135 && g > 92 && b < g - 25;
      const lit = (_: number, g: number, b: number) => g > 130 && b > 155;
      let boxes = 0, rings = 0, door = 0, marks = 0, lights = 0, ladders = 0;
      for (let y = 0; y < height; y += 8) for (let x = 0; x < width; x += 8) {
        const id = map.sampleForegroundTile(x, y);
        if (map.layerMode === 2) {
          if (id === 203) {
            boxes++;
            check(area(x, y - 3, 32, 8, gold) > 90, "金属箱的金色束带缺失", x, y);
          }
          if (id === 223) {
            rings++;
            check(area(x, y, 24, 24, red) > 1100, "缺少救生圈", x, y);
          }
          if (id === 179) {
            door++;
            check(area(x, y, 8, 8, (r, g, b) => Math.max(r, g, b) < 56) > 850, "门洞被填平", x, y);
          }
          if (id === 47) {
            ladders++;
            check(area(x, y, 16, 8, lit) > 160, "舷梯断档", x, y);
          }
        } else {
          if (id === 169) {
            marks++;
            check(area(x - 8, y, 16, 8, red) > 310, "红色标记缺失", x, y);
          }
          if (id === 161) {
            check(area(x, y, 16, 4, lit) > 72, "灯前的钢板边缘被覆盖", x, y);
          }
          if (id === 91) {
            lights++;
            check(area(x, y, 24, 8, gold) > 350, "舱灯缺失", x, y);
          }
          if (id === 78) {
            ladders++;
            check(area(x, y, 16, 8, lit) > 72, "舱梯断档", x, y);
          }
        }
      }
      // 非整格滚动时，每个高清像素都应与全景同位置一致。末关横向无限回卷。
      const dx = level === 6 ? 8192 : width - 181;
      const dy = height - 177;
      render(dx, dy);
      const view = new Uint32Array(screen.getImageData(0, 0, 704, 688).data.buffer);
      for (let j = 0; j < 688; j++) for (let i = 0; i < 704; i++) {
        const p = (j + dy * 4) * width * 4 + i + (level === 6 ? 0 : dx) * 4;
        check(view[j * 704 + i] === world[p], "卷屏后纹路漂移", i, j);
      }
      if (level === 6) {
        for (let y = 0; y < 16 * 4; y++) {
          const line = (176 * 4 + y) * width * 4;
          check(world[line] === world[y * width * 4] && world[line] === world[line + width * 4 - 1], "末关海天纵向回卷", 0, y);
        }
      }
      return [boxes, rings, door, marks, lights, ladders];
    });
  });
  assert.deepEqual(result, [
    [4, 2, 24, 0, 0, 44], [0, 0, 0, 20, 20, 25], [0, 10, 24, 0, 0, 81],
    [0, 0, 0, 25, 18, 9], [0, 0, 0, 26, 20, 23], [1, 12, 16, 0, 0, 76], [0, 0, 0, 0, 0, 0],
  ]);
} finally {
  await browser.close();
}
