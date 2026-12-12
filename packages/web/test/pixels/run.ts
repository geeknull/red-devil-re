import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { build } from "vite";
import { scenes, type Scene } from "./cases.ts";
import { capture } from "./emulator.ts";
import { loadScript, type Script } from "./fixture.ts";
import { verifyFrames } from "./compare.ts";
import type * as Replay from "./browser.ts";

const root = resolve(import.meta.dirname, "../..");
const { values } = parseArgs({ options: { "web-only": { type: "boolean" }, game: { type: "string" } } });
const live = !values["web-only"];
const selected = scenes.filter(s => values.game === undefined || String(s.game) === values.game);
if (!selected.length) throw new Error("--game 只接受 1 或 2");

// 复用 Web 的 Vite 路径映射，在内存打包测试入口，不启动开发服务器、不改 dist。
async function renderWeb() {
  const output = await build({
    root, logLevel: "error", configLoader: "runner",
    build: {
      write: false, copyPublicDir: false,
      lib: { entry: join(import.meta.dirname, "browser.ts"), formats: ["iife"], name: "PixelReplay" },
    },
  });
  const built = Array.isArray(output) ? output[0] : output;
  if (!("output" in built)) throw new Error("像素测试需要单次构建");
  const bundle = built.output[0];
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const images = new Map<Scene, { web: Buffer[]; script?: Script }>();
  try {
    for (const scene of selected) {
      const script = await loadScript(scene);
      const dir = join(root, "public", scene.game === 1 ? "res" : "res2");
      const resources: Record<string, string> = {};
      for (const name of await readdir(dir)) {
        if (name.endsWith(".bin")) resources[name] = await readFile(join(dir, name), "base64");
      }
      const page = await browser.newPage();
      // 给 localStorage 一个独立来源，所有请求都在本地应答。
      await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: "<html></html>" }));
      await page.goto("http://127.0.0.1/");
      await page.addScriptTag({ content: bundle.code });
      const web: Buffer[] = [];
      await page.exposeFunction("sendFrames", (batch: string[]) => {
        for (const data of batch) web.push(Buffer.from(data, "base64"));
      });
      await page.evaluate(({ scene, resources, script }) => {
        const { PixelReplay, sendFrames } = window as unknown as {
          PixelReplay: typeof Replay;
          sendFrames: (batch: string[]) => Promise<void>;
        };
        return PixelReplay.replay(scene, resources, script, sendFrames);
      }, { scene, resources, script });
      images.set(scene, { web, script });
      await page.close();
    }
    return images;
  } finally {
    await browser.close();
  }
}

console.log(live ? "逐像素对照 FreeJ2ME-Plus v1.52 与 Chromium" : "仅核对 Chromium 与已记录的 RGB 摘要，本次未运行模拟器");
const rendered = await renderWeb();
for (const [scene, { web, script }] of rendered) {
  console.log(`检查${scene.title}（${scene.width}×${scene.height}）…`);
  const reference = live ? await capture(scene, script) : undefined;
  verifyFrames(scene, web, reference);
  const count = scene.frames.length;
  console.log(`通过，${count} 帧，${count * scene.width * scene.height} 像素，${live ? "差异 0" : "摘要一致"}`);
}
