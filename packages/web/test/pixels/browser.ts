// 只由像素测试打包。每个场景在独立的浏览器上下文运行，使用项目实际的 Canvas 绘制实现。
import { configureScreen, Graphics, Image, registerImage, registerResource, ResourceArchive } from "@red-devil/j2me-shim";
import { GameMIDlet as Game1 } from "@red-devil/game1";
import { GameMIDlet as Game2, TileSheet } from "@red-devil/game2";
import { save, type Scene } from "./cases.ts";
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
  await loadImages(game, resources);
  const screen = document.createElement("canvas");
  configureScreen({ width, height, scale: 1, screen });
  const ctx = screen.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  // 分批穿过浏览器协议，避免一次序列化数百帧的 Base64。
  const batch: string[] = [];
  const capture = async () => {
    batch.push(rgb24(ctx));
    if (batch.length === 24) await send(batch.splice(0));
  };

  // 关闭构造期的定时循环。走正式的离屏缓冲和 repaint，保留前帧像素。
  if (game === 1) {
    localStorage.setItem("TGS_CT", save.join(","));
    const midlet = new Game1();
    const s = midlet.screen;
    (s as unknown as { loopThread: unknown }).loopThread = null;
    Game1.random.setSeed(12345);
    midlet.startApp();
    for (let f = 0; f <= frames.at(-1)!; f++) {
      if (f === 100) s.keyPressed(-2);
      if (f === 101) s.keyReleased(-2);
      if (f === 130) s.keyPressed(48);
      if (f === 131) s.keyReleased(48);
      s.repaint();
      if (!frames.includes(f)) continue;
      if (s.levelIndex !== 5 || s.cameraX >> 10 !== 4 || s.cameraY >> 10 !== 176) {
        throw new Error(`F${f} 没有进入任务六预期的开场位置`);
      }
      await capture();
    }
  } else {
    if (script) localStorage.setItem("REDDEVIL2", script.save.join(","));
    const midlet = new Game2();
    const s = midlet.canvas;
    s.running = false;
    s.mainThread = null;
    Game2.random.setSeed(script?.seed ?? 12345);
    midlet.startApp();
    const keys = script?.keys ?? [];
    let next = 0;
    for (let f = 0; f <= frames.at(-1)!; f++) {
      while (keys[next]?.[0] === f) {
        const [, code, down] = keys[next++];
        if (down) s.keyPressed(code);
        else s.keyReleased(code);
      }
      s.repaint();
      if (frames.includes(f)) await capture();
    }
    if (scene.fixture && s.uiState !== scene.fixture.result) {
      throw new Error(`${scene.title} 未进入预期结算状态，实际 ${s.uiState}`);
    }
  }
  if (batch.length) await send(batch);
}
