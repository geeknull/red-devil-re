// 只由测试页加载。使用正式入口创建的实例，复用按键、状态和经典上屏检查。
import { GameMIDlet } from "@red-devil/game1";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import "../controls/probe.ts";
import type { Scene } from "../pixels/cases.ts";
import type { Script } from "../pixels/fixture.ts";
import { play } from "../pixels/play.ts";

// 排除底栏。在四个相邻且同色的原生像素中心之间取样，最近邻和双线性放大都会保持同色。
function checkDetail(canvas: HTMLCanvasElement, native: CanvasRenderingContext2D, frame: number) {
  const { width, height } = canvas;
  if (width !== 704 || height !== 832 || canvas.hidden) throw new Error(`F${frame} 高清画布尺寸或可见性异常`);
  const source = new Uint32Array(native.getImageData(0, 0, 176, 176).data.buffer);
  const pixels = new Uint32Array(canvas.getContext("2d")!.getImageData(0, 0, width, 704).data.buffer);
  let detail = 0;
  for (let y = 0; y < 175; y++) {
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

// 在八关连续回放里各取一段有主角活动的实战画面，覆盖奔跑、攀梯、载具与倒计时。
const samples = [308, 863, 2136, 2738, 3461, 4675, 5384, 6660];

async function playHD(scene: Scene, script: Script, capture: boolean) {
  const game = GameScreen.instance;
  const native = game["bufferCtx"]!;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  if (game.frameCounter !== 0 || localStorage.getItem("TGS_CT") !== null) throw new Error("须从空存档和首帧开始");
  GameMIDlet.random.setSeed(script.seed);
  let levels = 0;
  let first: Uint32Array | undefined;
  const captures: Record<string, string> = {};
  // 时钟在导航前已暂停。每次只触发一次 repaint，直接读取 176×208 缓冲，跳过网页的三倍放大。
  const trace = await play(game, scene, script, native, window.sendFrames, frame => {
    if (frame === samples[levels] - 5) first = checkDetail(hd, native, frame);
    if (frame === samples[levels]) {
      if (game.levelIndex !== levels || game.state !== 10 || window.controls().frames !== frame + 1) {
        throw new Error(`F${frame} 未按时进入第${levels + 1}关实战`);
      }
      const pixels = checkDetail(hd, native, frame);
      if (!first || first.every((p, i) => p === pixels[i])) throw new Error(`第${levels + 1}关高清游戏区未更新`);
      window.checkClassicScreen();
      if (capture) {
        const prefix = `game1-level${levels + 1}-F${frame}`;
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
    sendFrames: (batch: string[]) => Promise<void>;
  }
}
window.playHD = playHD;
