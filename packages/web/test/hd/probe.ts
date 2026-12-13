// 只由测试页加载。使用正式入口创建的实例，复用按键、状态和经典上屏检查。
import { GameMIDlet as Game1 } from "@red-devil/game1";
import { GameMIDlet as Game2 } from "@red-devil/game2";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import "../controls/probe.ts";
import { checkPanel } from "../game2-hd/panel.ts";
import type { Scene } from "../pixels/cases.ts";
import type { Script } from "../pixels/fixture.ts";
import { play } from "../pixels/play.ts";

// 排除底栏。在四个相邻且同色的原生像素中心之间取样，最近邻和双线性放大都会保持同色。
function checkDetail(canvas: HTMLCanvasElement, native: CanvasRenderingContext2D, frame: number) {
  const { width, height } = canvas;
  if (width !== 704 || height !== native.canvas.height * 4 || canvas.hidden) throw new Error(`F${frame} 高清画布尺寸或可见性异常`);
  const playHeight = native.canvas.height - 32;
  const source = new Uint32Array(native.getImageData(0, 0, 176, playHeight).data.buffer);
  const pixels = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, width, playHeight * 4).data.buffer);
  let detail = 0;
  for (let y = 0; y < playHeight - 1; y++) {
    for (let x = 0; x < 175; x++) {
      const p = y * 176 + x;
      if (source[p] !== source[p + 1] || source[p] !== source[p + 176] || source[p] !== source[p + 177]) continue;
      const i = (4 * y + 2) * width + 4 * x + 2;
      if (pixels[i] !== pixels[i + 3] || pixels[i] !== pixels[i + 3 * width]) detail++;
    }
  }
  if (detail < 300) throw new Error(`F${frame} 高清游戏区只有 ${detail} 个像素格含新细节`);
  return pixels;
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
  let levels = 0;
  let first: Uint32Array | undefined;
  const captures: Record<string, string> = {};
  // 时钟在导航前已暂停。每次只触发一次 repaint，直接读取原生缓冲，跳过网页的三倍放大。
  const trace = await play(game, scene, script, native, window.sendFrames, frame => {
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
  return { ...trace, captures, levels };
}

declare global {
  interface Window {
    playHD: typeof playHD;
    gameTime: () => number;
    sendFrames: (batch: string[]) => Promise<void>;
  }
}
window.playHD = playHD;
window.gameTime = () => (GameScreen.instance ?? GameCanvas.instance)["gameTimeMs"]();
