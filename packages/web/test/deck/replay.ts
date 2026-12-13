// 仅在取样时注入正式页面。读取同一次 repaint 的经典缓冲与高清画布。
import { GameMIDlet } from "@red-devil/game2";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import type { Scene } from "../pixels/cases.ts";
import type { Script } from "../pixels/fixture.ts";
import { play } from "../pixels/play.ts";

async function renderDeck(scene: Scene, script: Script, columns: number, existing?: string) {
  const game = GameCanvas.instance;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  if (game.globalFrame !== 0 || !game.worldView || hd.width !== scene.width * 4 || hd.height !== scene.height * 4) {
    throw new Error("须从二代高清模式首帧开始");
  }
  GameMIDlet.random.setSeed(script.seed);
  const sheet = document.createElement("canvas");
  sheet.width = columns * hd.width;
  sheet.height = Math.ceil(scene.frames.length / columns) * hd.height;
  const ctx = sheet.getContext("2d", { willReadFrequently: true })!;
  const samples: string[] = [];
  let index = 0;
  const trace = await play(game, scene, script, game["bufferCtx"]!, async batch => { samples.push(...batch); }, frame => {
    if (hd.hidden || !game.worldView || frame !== scene.frames[index]) throw new Error(`高清 F${frame} 取样失败`);
    ctx.drawImage(hd, index % columns * hd.width, Math.floor(index / columns) * hd.height);
    index++;
  });

  // 写入前先解码，确保浏览器确实给出了无损压缩。--check 直接核对库内图集。
  const image = new Image();
  const webp = existing ?? sheet.toDataURL("image/webp", 1).split(",")[1];
  image.src = "data:image/webp;base64," + webp;
  await image.decode();
  if (image.width !== sheet.width || image.height !== sheet.height) throw new Error("高清帧表尺寸不符");
  const copy = document.createElement("canvas");
  copy.width = hd.width;
  copy.height = hd.height;
  const decoded = copy.getContext("2d", { willReadFrequently: true })!;
  for (const [i, frame] of scene.frames.entries()) {
    const x = i % columns * hd.width, y = Math.floor(i / columns) * hd.height;
    decoded.drawImage(image, x, y, hd.width, hd.height, 0, 0, hd.width, hd.height);
    const expected = ctx.getImageData(x, y, hd.width, hd.height).data;
    const actual = decoded.getImageData(0, 0, hd.width, hd.height).data;
    if (!actual.every((p, k) => p === expected[k])) throw new Error(`高清 F${frame} 与网页实战不符`);
  }
  return { trace, samples, webp };
}

declare global {
  interface Window { renderDeck: typeof renderDeck; }
}
window.renderDeck = renderDeck;
