import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Scene } from "./cases.ts";

export interface Script {
  seed: number;
  save: number[];
  keys: [frame: number, code: number, down: number][];
}

// 复用 jvm-oracle 回放。保留同一帧的事件顺序和连续按下同一键的事件。
export function parseScript(text: string, last: number, game: 1 | 2): Script {
  const [seedLine, lengthLine, saveLine, ...events] = text.split("\n")
    .map(line => line.trim()).filter(line => line && !line.startsWith("#"));
  const seed = Number(/^seed=(-?\d+)$/.exec(seedLine)?.[1]);
  const frames = Number(/^frames=(\d+)$/.exec(lengthLine)?.[1]);
  const save = /^save=(\d+(?:,\d+)*)$/.exec(saveLine)?.[1].split(",").map(Number);
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(frames) || frames <= last
      || save?.length !== (game === 1 ? 3 : 5) || save.some(b => b > 255)) {
    throw new Error("回放的种子、帧数或存档无效");
  }
  const keys: Script["keys"] = [];
  for (const event of events) {
    const [frame, code, down] = event.split(",").map(Number);
    if (!/^\d+,-?\d+,[01]$/.test(event) || frame < (keys.at(-1)?.[0] ?? 0) || frame >= frames
        || code !== (code | 0)) {
      throw new Error("回放按键无效或帧号乱序 " + event);
    }
    keys.push([frame, code, down]);
  }
  return { seed, save, keys };
}

export async function loadScript(scene: Scene) {
  if (!scene.fixture) return;
  const path = join(import.meta.dirname, "../../../jvm-oracle/regress", scene.fixture.name + ".txt");
  return parseScript(await readFile(path, "utf8"), scene.frames.at(-1)!, scene.game);
}
