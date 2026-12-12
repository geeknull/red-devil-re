import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SCENARIOS } from "../../../behavior-net/src/scenarios.ts";
import type { Scene } from "./cases.ts";
import { resultScript } from "./results/scripts.ts";

export interface Script {
  frames: number;
  // 仅限独立的结算测试，每一项是该关强制进入胜利结算的帧号。
  settlements?: number[];
  seed: number;
  save: number[]; // 空数组表示启动前不创建任何存档。
  keys: [frame: number, code: number, down: number][];
}

// 复用 jvm-oracle 回放。保留同一帧的事件顺序和连续按下同一键的事件。
export function parseScript(text: string, last: number, game: 1 | 2, fresh = false): Script {
  const [seedLine, lengthLine, ...events] = text.split("\n")
    .map(line => line.trim()).filter(line => line && !line.startsWith("#"));
  const seed = Number(/^seed=(-?\d+)$/.exec(seedLine)?.[1]);
  const frames = Number(/^frames=(\d+)$/.exec(lengthLine)?.[1]);
  if (fresh && events.some(line => line.startsWith("save="))) throw new Error("连续通关禁止预置存档");
  const save = fresh ? [] : /^save=(\d+(?:,\d+)*)$/.exec(events.shift() ?? "")?.[1].split(",").map(Number);
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(frames) || frames <= last
      || save?.length !== (fresh ? 0 : game === 1 ? 3 : 5) || save.some(b => b > 255)) {
    throw new Error("回放的种子、帧数或存档无效");
  }
  const keys: Script["keys"] = [];
  let held: number | undefined;
  for (const event of events) {
    const [frame, code, down] = event.split(",").map(Number);
    if (!/^\d+,-?\d+,[01]$/.test(event) || frame < (keys.at(-1)?.[0] ?? 0) || frame >= frames
        || code !== (code | 0)) {
      throw new Error("回放按键无效或帧号乱序 " + event);
    }
    if (fresh) {
      if (down ? held !== undefined : held !== code) throw new Error("连续通关按键未配对 " + event);
      held = down ? code : undefined;
    }
    keys.push([frame, code, down]);
  }
  if (held !== undefined) throw new Error("连续通关结束时按键未释放");
  return { frames, seed, save, keys };
}

// 逐关回放只设置启动存档，之后全程用按键。从第一关新游戏或菜单的「继续」进入。
function missionScript(game: 1 | 2, level: number): Script {
  const keys: Script["keys"] = [];
  const tap = (frame: number, code: number, length = 1) => {
    keys.push([frame, code, 1], [frame + length, code, 0]);
  };
  if (game === 1) {
    if (level === 0) {
      // 与行为回归的雨线场景共用前 330 帧，直接对照原版后再多测一次转身。
      const replay = SCENARIOS.find(s => s.id === "game1-level")!;
      for (const { frame, code, down } of replay.inputs) keys.push([frame, code, Number(down)]);
      tap(340, -3, 12);
      return { seed: replay.seed, save: [0, 0, 1], frames: 400, keys };
    }
    tap(100, 6);
    tap(130, 48);
    tap(245, -4, 42);
    tap(290, 53, 4);
    tap(300, -3, 9);
    tap(315, -4, 47);
    const retry = level === 1 || level === 4;
    if (retry) tap(410, 48);
    return { seed: 12345, save: [level, level, 1], frames: retry ? 560 : 400, keys };
  }

  // 二代任务四到七有剧情对话，逐页确认后用右软键关闭简报。
  const timings: Record<number, [dialogEnd: number, brief: number]> = {
    1: [0, 131], 3: [192, 203], 4: [156, 172], 5: [160, 176], 6: [152, 163],
  };
  const [dialogEnd, brief] = timings[level];
  tap(100, 6);
  tap(105, 53);
  for (let f = 140; f <= dialogEnd; f += 4) tap(f, 53);
  tap(brief, 22);
  tap(220, 5, 40);
  tap(261, 53, 6);
  tap(270, 2, 7);
  tap(282, 5, 40);
  return { seed: 54321, save: [0, 0, 1, level, 0], frames: 400, keys };
}

export async function loadScript(scene: Scene) {
  if (!scene.fixture) return;
  if (scene.fixture.mode === "results") return resultScript(scene.game);
  if (scene.fixture.mode === "mission") return missionScript(scene.game, scene.fixture.level);
  const path = join(import.meta.dirname, "../../../jvm-oracle/regress", scene.fixture.name + ".txt");
  return parseScript(await readFile(path, "utf8"), scene.frames.at(-1)!, scene.game, scene.fixture.mode === "campaign");
}
