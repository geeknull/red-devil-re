import type { GameMIDlet as Game1 } from "@red-devil/game1";
import type { GameMIDlet as Game2 } from "@red-devil/game2";
import { BossActor as Boss2 } from "../../../game2/src/BossActor.ts";
import { GAME1_KEYMAP, GAME2_KEYMAP } from "../../src/keymaps.ts";
import type { Scene } from "./cases.ts";
import { enterResult } from "./results/entry.ts";
import { captureState } from "./state.ts";
import type { Script } from "./fixture.ts";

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

// 共用同一条输入和采样路径。调用方选定时钟、游戏实例及需要比对的原生画布。
export async function play(
  s: Game1["screen"] | Game2["canvas"], scene: Scene, script: Script | undefined,
  ctx: CanvasRenderingContext2D, send: (batch: string[]) => Promise<void>, check?: (frame: number) => void,
  afterPaint?: (frame: number) => void,
) {
  const { game, frames } = scene;
  const keymap = game === 1 ? GAME1_KEYMAP : GAME2_KEYMAP;
  const campaign = scene.fixture?.mode === "campaign";
  const storageKey = game === 1 ? "TGS_CT" : "REDDEVIL2";
  // 分批穿过浏览器协议，避免一次序列化数百帧的 Base64。
  const batch: string[] = [];
  const keys = script?.keys ?? (game === 1 ? [[100, -2, 1], [101, -2, 0], [130, 48, 1], [131, 48, 0]] : []);
  const states: string[] = [];
  const saves: string[] = [];
  const codes = new Map(Object.entries(keymap).map(([key, code]) => [code, key]));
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
    afterPaint?.(f);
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
  return { states, saved: localStorage.getItem(storageKey), saves };
}
