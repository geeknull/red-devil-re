// node packages/web/test/deck/capture-hd.ts [--check]
// 原包帧表由 capture.ts 独立维护。这里仅按同一份输入取出高清帧并核验。
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { build } from "vite";
import { scenes } from "../pixels/cases.ts";
import { sha256, verifyStates } from "../pixels/compare.ts";
import { loadScript } from "../pixels/fixture.ts";

const root = resolve(import.meta.dirname, "../..");
const target = resolve(root, "public/deck/hd.webp");
const { values: { check } } = parseArgs({ options: { check: { type: "boolean" } } });
const trace = JSON.parse(await readFile(resolve(root, "public/deck/trace.json"), "utf8"));
const scene = scenes.find(s => s.fixture?.name === "game2-beat-level0");
assert(scene?.fixture);
assert.equal(trace.source, scene.fixture.name);
assert.equal(trace.jarHash, scene.jarHash);
const frames = trace.frames.map((f: { frame: number }) => f.frame);
assert.deepEqual(frames, Array.from({ length: 14 }, (_, i) => 556 + i));
const script = await loadScript(scene);
assert(script && !script.settlements);

const output = await build({
  root, base: "/", logLevel: "error", configLoader: "runner",
  build: { write: false, copyPublicDir: false },
  plugins: [{
    name: "deck-capture",
    transformIndexHtml: {
      order: "pre",
      handler: () => [{ tag: "script", injectTo: "body", attrs: { type: "module", src: "/test/deck/replay.ts" } }],
    },
  }],
});
const built = Array.isArray(output) ? output[0] : output;
if (!("output" in built)) throw new Error("样片取帧需要单次构建");
const files = new Map(built.output.map(item => ["/" + item.fileName, item]));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    const file = files.get(path);
    if (file?.type === "chunk") return route.fulfill({ contentType: "text/javascript", body: file.code });
    if (file) return route.fulfill({ contentType: path.endsWith(".css") ? "text/css" : "text/html", body: Buffer.from(file.source) });
    if (/^\/(res2\/[A-Za-z]+\.bin|game2-hd\/[\w-]+\.webp|game1-hd\/a-supply\.webp)$/.test(path)) {
      return route.fulfill({ path: root + "/public" + path });
    }
    return route.fulfill({ status: 404 });
  });
  const time = Date.UTC(2025, 0, 1);
  await page.clock.install({ time });
  await page.clock.pauseAt(time + 60_000);
  await page.addInitScript(save => localStorage.setItem("REDDEVIL2", save), script.save.join(","));
  await page.goto("http://127.0.0.1/index.html?game=2&compare=1");
  await page.locator('#hd-toggle:enabled[aria-pressed="true"]').waitFor({ timeout: 10_000 });
  const result = await page.evaluate(args => window.renderDeck(args.scene, args.script, args.columns, args.existing),
    { scene: { ...scene, frames }, script, columns: trace.columns, existing: check ? await readFile(target, "base64") : undefined });
  verifyStates(scene, script, result.trace);
  const rgb = Buffer.concat(result.samples.map(s => Buffer.from(s, "base64")));
  assert.equal(sha256(rgb), trace.rgbHash, "网页经典画面与原始 JAR 14 帧不符");
  const bytes = Buffer.from(result.webp, "base64");
  assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
  assert(bytes.includes("VP8L", 12), "高清帧表需要无损 WebP");
  if (!check) await writeFile(target, bytes);
  console.log(`二代 F556–569 高清实战${check ? "复核通过" : "已导出"}，${bytes.length} 字节，经典 RGB 和整段回放状态与原包一致`);
} finally {
  await browser.close();
}
