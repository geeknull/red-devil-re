// 只由像素测试打包。每个场景在独立的浏览器上下文运行，使用项目实际的 Canvas 绘制实现。
import {
  configureScreen, drawPixels4444, Graphics, Image, registerImage, registerResource, ResourceArchive,
} from "@red-devil/j2me-shim";
import { GameMIDlet as Game1 } from "@red-devil/game1";
import { GameMIDlet as Game2, TileSheet } from "@red-devil/game2";
import { BossActor as Boss2 } from "../../../game2/src/BossActor.ts";
import { GAME1_KEYMAP, GAME2_KEYMAP } from "../../src/keymaps.ts";
import { save, type Scene } from "./cases.ts";
import { enterResult } from "./results/entry.ts";
import { captureState } from "./state.ts";
import type { Script } from "./fixture.ts";

// 透明背景还能发现半覆盖的端点。平移 (1,1) 后按裁剪区内的屏幕坐标核对。
function checkLines() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 7;
  const ctx = canvas.getContext("2d")!;
  const g = new Graphics(ctx, 7, 7);
  g.translate(1, 1);
  g.setClip(0, 0, 5, 5);
  g.setColor(0x34fabb);
  for (const [x1, y1, x2, y2] of [[0, 1, 3, 1], [6, 3, 2, 3], [1, 0, 1, 3], [3, 6, 3, 2], [4, 4, 4, 4]]) {
    ctx.clearRect(0, 0, 7, 7);
    g.drawLine(x1, y1, x2, y2);
    if (ctx.lineCap !== "butt") throw new Error("画线后未恢复 Canvas 端点样式");
    const data = ctx.getImageData(0, 0, 7, 7).data;
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const inside = x >= 1 && x <= 5 && y >= 1 && y <= 5
          && x - 1 >= Math.min(x1, x2) && x - 1 <= Math.max(x1, x2)
          && y - 1 >= Math.min(y1, y2) && y - 1 <= Math.max(y1, y2);
        const i = 4 * (y * 7 + x);
        const expected = inside ? [52, 250, 187, 255] : [0, 0, 0, 0];
        if (expected.some((value, channel) => data[i + channel] !== value)) {
          throw new Error(`drawLine(${[x1, y1, x2, y2]}) 在 (${x},${y}) 的颜色或透明度不符`);
        }
      }
    }
  }
}

function checkRain() {
  const canvas = document.createElement("canvas");
  canvas.width = 9;
  canvas.height = 14;
  const ctx = canvas.getContext("2d")!;
  const g = new Graphics(ctx, 9, 14);
  g.translate(1, 1);
  g.setColor(0xffffff);
  // FreeJ2ME 实测一代雨线每一行的横坐标，反向画时恰在半格的点也要随方向变化。
  const lines = [
    { from: [6, 0], to: [1, 11], xs: [6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1] },
    { from: [6, 0], to: [3, 6], xs: [6, 6, 5, 5, 4, 4, 3] },
    { from: [3, 6], to: [6, 0], xs: [6, 5, 5, 4, 4, 3, 3] },
  ];
  for (const { from, to, xs } of lines) {
    ctx.clearRect(0, 0, 9, 14);
    g.drawLine(from[0], from[1], to[0], to[1]);
    const data = ctx.getImageData(0, 0, 9, 14).data;
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % 9 - 1, y = Math.floor(i / 36) - 1;
      if (data[i + 3] !== (xs[y] === x ? 255 : 0)) {
        throw new Error(`雨线 ${from} → ${to} 在 (${x},${y}) 的覆盖错误`);
      }
    }
  }
}

function checkOverlays() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 2;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const g = new Graphics(ctx, 4, 2);
  // 任务四 F849 左上角为 #311042，F850 叠加 0x2000。暂停遮罩为 0x601b。
  g.setColor(0x311042);
  g.fillRect(0, 0, 4, 2);
  g.translate(1, 0);
  g.setClip(0, 0, 2, 2);
  const pixels = Int16Array.of(0, 0x2000, 0x601b, 0xffff, 0, 0xf123, 0x0123, 0xffff);
  drawPixels4444(g, pixels, 1, 4, 0, 0, 3, 2);
  const data = ctx.getImageData(0, 0, 4, 2).data;
  const expected = [0x311042, 0x2a0d39, 0x1d1072, 0x311042, 0x311042, 0x112233, 0x311042, 0x311042];
  for (const [i, rgb] of expected.entries()) {
    const p = i * 4;
    if (((data[p] << 16) | (data[p + 1] << 8) | data[p + 2]) !== rgb || data[p + 3] !== 255) {
      throw new Error(`ARGB4444 遮罩在 (${i % 4},${i >> 2}) 的颜色或透明度不符`);
    }
  }
}

async function loadImages(game: number, resources: Record<string, string>) {
  const archives = game === 1 ? ["image.bin"] : ["actorPng.bin", "bpng.bin", "fpng.bin", "logo.bin"];
  async function decode(path: string, index: number, bytes: Uint8Array, frame?: number) {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
    registerImage(path, index, Image.fromSource(bmp, bmp.width, bmp.height), frame);
  }
  for (const [name, data] of Object.entries(resources)) {
    const path = "/res/" + name;
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    registerResource(path, bytes);
    if (!archives.includes(name)) continue;
    const archive = new ResourceArchive(bytes);
    for (let i = 0; i < archive.entryCount; i++) {
      const entry = archive.entry(i);
      if (entry[0] === 0x89 && entry[1] === 0x50) await decode(path, i, entry);
    }
  }
  if (game === 2) {
    for (const fr of TileSheet.a_PaletteFrames()) {
      await decode("/res/actorPng.bin", fr.index, new Uint8Array(fr.bytes), fr.frame);
    }
  }
}

function rgb24(ctx: CanvasRenderingContext2D): string {
  const { width, height } = ctx.canvas;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  for (let p = 0, i = 0; i < rgba.length; i += 4) {
    rgb[p++] = rgba[i];
    rgb[p++] = rgba[i + 1];
    rgb[p++] = rgba[i + 2];
  }
  if ("toBase64" in rgb && typeof rgb.toBase64 === "function") return rgb.toBase64();
  let data = "";
  for (let i = 0; i < rgb.length; i += 8192) data += String.fromCharCode(...rgb.subarray(i, i + 8192));
  return btoa(data);
}

export async function replay(
  scene: Scene, resources: Record<string, string>, script: Script | undefined,
  send: (batch: string[]) => Promise<void>,
) {
  checkLines();
  const { game, width, height, frames } = scene;
  if (game === 1) {
    checkRain();
    checkOverlays();
  }
  await loadImages(game, resources);
  const screen = document.createElement("canvas");
  const keymap = game === 1 ? GAME1_KEYMAP : GAME2_KEYMAP;
  const campaign = scene.fixture?.mode === "campaign";
  const storageKey = game === 1 ? "TGS_CT" : "REDDEVIL2";
  if (campaign && localStorage.getItem(storageKey) !== null) throw new Error("连续通关要求空存档");
  configureScreen({ width, height, scale: 1, screen, keymap });
  const ctx = screen.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  // 分批穿过浏览器协议，避免一次序列化数百帧的 Base64。
  const batch: string[] = [];
  const keys = script?.keys ?? (game === 1 ? [[100, -2, 1], [101, -2, 0], [130, 48, 1], [131, 48, 0]] : []);
  const states: string[] = [];
  const saves: string[] = [];
  const codes = new Map(Object.entries(keymap).map(([key, code]) => [code, key]));
  const play = async (s: Game1["screen"] | Game2["canvas"], check?: (frame: number) => void) => {
    let next = 0, index = 0, previous = -1;
    for (let f = 0; f < (script?.frames ?? frames.at(-1)! + 1); f++) {
      const level = script?.settlements?.indexOf(f) ?? -1;
      if (level >= 0) enterResult(s, game, level);
      while (keys[next]?.[0] === f) {
        const [, code, down] = keys[next++];
        if (campaign) {
          const key = codes.get(code);
          if (!key) throw new Error("网页没有对应键码 " + code);
          // 全流程走正式键盘监听器，旧回放仍可测试原版手机特有的别名。
          const event = new KeyboardEvent(down ? "keydown" : "keyup", { code: key, cancelable: true });
          if (window.dispatchEvent(event)) throw new Error("网页未接收按键 " + key);
        } else if (down) s.keyPressed(code);
        else s.keyReleased(code);
      }
      s.repaint();
      if (script) states.push(captureState(s, game));
      if (campaign) {
        const boss = "state" in s ? s.boss : Boss2.instance;
        states[f] += "," + [boss?.posX, boss?.posY, boss?.health, "state" in s ? s.boss?.waveCount : null].join(",");
        const ui = "state" in s ? s.state : s.uiState;
        if (previous === 16 && (ui === 2 || (game === 2 && ui === 21))) {
          saves.push(f + "," + localStorage.getItem(storageKey));
        }
        previous = ui;
      }
      if (frames[index] !== f) continue;
      index++;
      check?.(f);
      batch.push(rgb24(ctx));
      if (batch.length === 24) await send(batch.splice(0));
    }
    if (batch.length) await send(batch);
  };

  // 关闭构造期的定时循环。走正式的离屏缓冲和 repaint，保留前帧像素。
  if (game === 1) {
    const initial = script?.save ?? save;
    if (initial.length) localStorage.setItem("TGS_CT", initial.join(","));
    const midlet = new Game1();
    const s = midlet.screen;
    (s as unknown as { loopThread: unknown }).loopThread = null;
    Game1.random.setSeed(script?.seed ?? 12345);
    midlet.startApp();
    await play(s, f => {
      if (!script && (s.levelIndex !== 5 || s.cameraX >> 10 !== 4 || s.cameraY >> 10 !== 176)) {
        throw new Error(`F${f} 没有进入任务六预期的开场位置`);
      }
    });
  } else {
    if (script?.save.length) localStorage.setItem("REDDEVIL2", script.save.join(","));
    const midlet = new Game2();
    const s = midlet.canvas;
    s.running = false;
    s.mainThread = null;
    Game2.random.setSeed(script?.seed ?? 12345);
    midlet.startApp();
    await play(s);
  }
  return { states, saved: localStorage.getItem(storageKey), saves };
}
