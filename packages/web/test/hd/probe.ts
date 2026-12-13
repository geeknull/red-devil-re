// 只由测试页加载。使用正式入口创建的实例，复用按键、状态和经典上屏检查。
import { GameMIDlet as Game1 } from "@red-devil/game1";
import { GameMIDlet as Game2 } from "@red-devil/game2";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { SEQUENCE_MASK as mask1 } from "../../../game1/src/constants.ts";
import { SEQUENCE_MASK as mask2 } from "../../../game2/src/constants.ts";
import "../controls/probe.ts";
import { checkPanel } from "../game2-hd/panel.ts";
import type { Scene } from "../pixels/cases.ts";
import type { Script } from "../pixels/fixture.ts";
import { play } from "../pixels/play.ts";
import { contact } from "./contact.ts";

// 游戏区排除底栏。统计同一格内部的细节，另在角色叠加前核对地图的原生色值。
function checkDetail(canvas: HTMLCanvasElement, native: CanvasRenderingContext2D, frame: number) {
  const { width, height } = canvas;
  if (width !== 704 || height !== native.canvas.height * 4 || canvas.hidden) throw new Error(`F${frame} 高清画布尺寸或可见性异常`);
  const playHeight = native.canvas.height - 32;
  const pixels = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, width, playHeight * 4).data.buffer);
  let detail = 0;
  for (let y = 0; y < playHeight; y++) {
    for (let x = 0; x < 176; x++) {
      const i = 4 * y * width + 4 * x;
      const center = pixels[i + width + 1];
      if (pixels[i] !== center || pixels[i + 3] !== center ||
          pixels[i + 3 * width] !== center || pixels[i + 3 * width + 3] !== center) detail++;
    }
  }
  if (detail < 300) throw new Error(`F${frame} 高清游戏区只有 ${detail} 个像素格含新细节`);
  return pixels;
}

// 直接观察正式页面的绘制，避免测试只证明算法可用，却没发现某关仍用了其他底图。
function observeMap(game: GameScreen | GameCanvas, hd: HTMLCanvasElement, frames: number[]) {
  const pending = new Set(frames);
  const ctx = hd.getContext("2d")!;
  function check(source: HTMLCanvasElement, frame: number) {
    if (!pending.has(frame)) return;
    const w = source.width, h = source.height - 32;
    const colors = new Uint32Array(source.getContext("2d")!.getImageData(0, 0, w, h).data.buffer);
    const pixels = new Uint32Array(ctx.getImageData(0, 0, hd.width, h * 4).data.buffer);
    let refined = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (4 * y + 1) * hd.width + 4 * x + 1, c = colors[y * w + x];
      if (pixels[p] !== c || pixels[p + 1] !== c || pixels[p + hd.width] !== c || pixels[p + hd.width + 1] !== c) {
        throw new Error(`F${frame} 地图 (${x},${y}) 中心与原图不同`);
      }
      if (pixels[p - hd.width - 1] !== c) refined = true;
    }
    if (!refined) throw new Error(`F${frame} 地图仅放大`);
    pending.delete(frame);
  }
  if ("state" in game) {
    const view = game.worldView!, draw = view.terrain;
    view.terrain = (screen, src) => {
      draw(screen, src);
      check(src, screen.frameCounter - 1);
    };
  } else {
    const view = game.worldView!, draw = view.terrain;
    view.terrain = (canvas, map, src) => {
      const layer = draw(canvas, map, src);
      if (layer) check(src, canvas.globalFrame - 1);
      return layer;
    };
  }
  return () => {
    if (pending.size) throw new Error("未通过高清地图检查的帧 " + [...pending].join(", "));
  };
}

// 系统字形依赖设备，核对两边实际排出的字符、字距、坐标和缩放倍率。
function observeText(ctx: CanvasRenderingContext2D, scale: number) {
  const text = ctx.fillText;
  const chars: string[] = [];
  ctx.fillText = function (str, x, y) {
    const m = ctx.getTransform();
    chars.push(`${str} ${x},${y} ${m.a / scale},${m.d / scale}`);
    text.call(ctx, str, x, y);
  };
  return () => chars.splice(0).join("|");
}

// 画廊能发现漏图，实战还要确认渲染器确实接管了主角。只观察游戏已有的绘制调用。
function observeHero(game: GameScreen | GameCanvas) {
  const poses = new Set<number>();
  let calls = 0, fallback = 0;
  if ("state" in game) {
    const view = game.worldView!, draw = view.actor;
    view.actor = (actor, x, y) => {
      const layer = draw(actor, x, y);
      if (actor === game.player) {
        calls++;
        if (layer) fallback++; // 一代返回画布时由原包继续画部件。
        poses.add(actor.spriteDef["sequencePoseIndices"][actor.frameIndex & mask1][actor.currentFrame]);
      }
      return layer;
    };
  } else {
    const view = game.worldView!, draw = view.actor;
    view.actor = (actor, x, y) => {
      const replaced = draw(actor, x, y);
      if (actor === game.player) {
        calls++;
        if (!replaced) fallback++;
        poses.add(actor.spriteDef["actionFrameGroups"][actor.actionCode & mask2][actor.frameIndex]);
      }
      return replaced;
    };
  }
  return () => ({ calls, fallback, groups: poses.size });
}

async function playHD(scene: Scene, script: Script, samples: number[], capture: boolean) {
  const game = scene.game === 1 ? GameScreen.instance : GameCanvas.instance;
  const native = game["bufferCtx"]!;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  const counter = "state" in game ? game.frameCounter : game.globalFrame;
  const key = scene.game === 1 ? "TGS_CT" : "REDDEVIL2";
  if (counter !== 0 || localStorage.getItem(key) !== null) throw new Error("须从空存档和首帧开始");
  const midlet = scene.game === 1 ? Game1 : Game2;
  midlet.random.setSeed(script.seed);
  const hero = observeHero(game);
  const checkMaps = observeMap(game, hd, [...samples, ...("state" in game ? [254, 369, 379, 395] : [501, 562])]);
  const classicText = observeText(native, 1);
  const hdText = observeText(hd.getContext("2d")!, 4);
  const textFrames = "state" in game ? [99, 121, 663] : [99, 114, 673, 6461];
  let levels = 0;
  let first: Uint32Array | undefined;
  const captures: Record<string, string> = {};
  // 时钟在导航前已暂停。每次只触发一次 repaint，直接读取原生缓冲，跳过网页的三倍放大。
  const trace = await play(game, scene, script, native, window.sendFrames, undefined, frame => {
    const original = classicText(), enlarged = hdText();
    if (textFrames.includes(frame) && (!original || enlarged !== original)) {
      throw new Error(`F${frame} 菜单或剧情没有按原排版在四倍画布绘制文字`);
    }
    if (frame === 99 || (scene.game === 1 && frame === 7050)) checkDetail(hd, native, frame);
    if (scene.game === 2) checkPanel(hd, frame);
    if (frame === samples[levels] - 5) first = checkDetail(hd, native, frame);
    if (frame === samples[levels]) {
      const controls = window.controls();
      if (controls.level !== levels || controls.state !== 10 || controls.frames !== frame + 1) {
        throw new Error(`F${frame} 未按时进入第${levels + 1}关实战`);
      }
      const pixels = checkDetail(hd, native, frame);
      if (!first || first.every((p, i) => p === pixels[i])) throw new Error(`第${levels + 1}关高清游戏区未更新`);
      window.checkClassicScreen();
      if (capture) {
        const prefix = `game${scene.game}-level${levels + 1}-F${frame}`;
        captures[prefix + "-classic.png"] = native.canvas.toDataURL();
        captures[prefix + "-hd.png"] = hd.toDataURL();
      }
      first = undefined;
      levels++;
    }
  });
  checkMaps();
  return { ...trace, captures, levels, hero: hero() };
}

declare global {
  interface Window {
    contact: typeof contact;
    playHD: typeof playHD;
    gameTime: () => number;
    sendFrames: (batch: string[]) => Promise<void>;
  }
}
window.playHD = playHD;
window.contact = contact;
window.gameTime = () => (GameScreen.instance ?? GameCanvas.instance)["gameTimeMs"]();
