import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { build } from "vite";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game1/src/ProjectileActor.ts";
import { TileMap } from "../../../game1/src/TileMap.ts";
import "../hd/terrain.ts";
import type { loadLandscape } from "../../src/game1-hd/landscape.ts";

declare const art: { loadLandscape: typeof loadLandscape };

// 读取原作第一关全部 44×22 格，包括正常通关路线镜头之外的树枝和藤梯。
await loadGameFixtures(1);
const source = TileMap.loadFromBin(0, 0, 0)!;
const rows = Array.from({ length: source.getPixelHeight() / 16 }, (_, y) =>
  Array.from({ length: source.getPixelWidth() / 16 }, (_, x) => source["resolveTileIndex"](x * 16, y * 16)));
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
    if (!/^\/game1-hd\/(?:a-land[a-z]+|cave|valley)\.webp$/.test(path)) return route.abort();
    return route.fulfill({ path: resolve(root, "public" + path) });
  });
  await page.goto("http://game.test/");
  await page.addScriptTag({ content: out.output[0].code });
  const result = await page.evaluate(async rows => {
    const image = async (name: string) => {
      const img = new Image();
      img.src = "/game1-hd/" + name + ".webp";
      await img.decode();
      return img;
    };
    const draw = await art.loadLandscape(await image("cave"), await image("valley"));
    const width = rows[0].length * 16, height = rows.length * 16;
    const map = {
      viewportOriginX: 0, viewportOriginY: 0, viewportWidth: width, viewportHeight: height,
      getPixelWidth: () => width, getPixelHeight: () => height,
      resolveTileIndex: (x: number, y: number) => rows[y / 16][x / 16],
    };
    const sheet = document.createElement("canvas");
    sheet.width = width * 4;
    sheet.height = height * 4;
    const c = sheet.getContext("2d", { willReadFrequently: true })!;
    c.scale(4, 4);
    c.imageSmoothingEnabled = false;
    draw(c, map as unknown as TileMap);
    function area(x: number, y: number, check: (r: number, g: number, b: number) => boolean) {
      const rgb = c.getImageData(x * 64, y * 64, 64, 64).data;
      let count = 0;
      for (let i = 0; i < rgb.length; i += 4) if (check(rgb[i], rgb[i + 1], rgb[i + 2])) count++;
      return count;
    }
    const green = (r: number, g: number, b: number) => g > Math.max(r, b) + 35;
    let trees = 0, branches = 0, ladders = 0;
    const check = (ok: boolean, label: string, x: number, y: number) => {
      if (!ok) throw new Error(`山谷 (${x}, ${y}) ${label}`);
    };
    rows.forEach((row, y) => row.forEach((id, x) => {
      if (id === 7) {
        trees++;
        check(area(x, y, green) > 220 && area(x + 1, y, green) > 220, "缺少树冠", x, y);
        check(area(x + 1, y + 1, (r, g, b) => r > b + 25 && g > b) > 220, "缺少树干", x, y);
        const long = row[x + 2] === 16;
        if (long) branches++;
        check((area(x + 2, y, green) > 150) === long, "右枝与图号 16 不符", x, y);
      }
      if ([13, 14, 23].includes(id)) {
        ladders++;
        check(area(x, y, (r, g, b) => g > b + 35 && g > r * 0.9) > 160, "缺少藤梯", x, y);
      }
      if (id >= 29 && id <= 32) check(area(x, y, green) > 80, "缺少藤叶", x, y);
    }));
    return { trees, branches, ladders };
  }, rows);
  assert.deepEqual(result, { trees: 4, branches: 2, ladders: 17 });
} finally {
  await browser.close();
}
