/**
 * 实验工具（2026-08-16 session）：精确 tile 值查询（游戏自身 tileAt，唯一可信的地形参照）。
 * 用法：node --experimental-transform-types packages/behavior-net/recorder/experiments/l-tile-probe.ts \
 *         --level N --x0 A --x1 B --y0 C --y1 D
 * ⚠️ tileAt 走 camera.sampleCollision（形式上依赖相机），但已实测「出生时远处采样 == 玩家抵达后现场采样」，
 *    故出生时的快照可信（见审计文档；这一条排除了「参照物时点不同源」的怀疑）。
 */
import { record, type PolicyCtx, type Scenario } from "../record.ts";

const args = process.argv.slice(2);
const n = (k: string, d: number) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const X0 = n("--x0", 96), X1 = n("--x1", 320), Y0 = n("--y0", 560), Y1 = n("--y1", 660);
const LVL = n("--level", 1);

let done = false;
const scn: Scenario = {
  name: "cells", game: 2, saveCsv: `0,0,1,${LVL},0`, seed: 54321, frames: 200,
  fixed: [
    { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false },
    { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false },
  ],
  policyStart: 108,
  policy: ({ screen, frame }: PolicyCtx): number | null => {
    const c: any = screen, p: any = c.player;
    if (!done && c.uiState === 10 && (c.scene?.subState ?? -1) === 0 && p && frame > 130) {
      done = true;
      console.log(`出生 (${p.posX >> 10},${p.posY >> 10})  box L${p.boxLeft} R${p.boxRight} T${p.boxTop} B${p.boxBottom}`);
      let hdr = "      ";
      for (let x = X0; x <= X1; x += 8) hdr += String(x).padStart(4);
      console.log(hdr);
      for (let y = Y0; y <= Y1; y += 8) {
        let line = `y${String(y).padStart(4)}:`;
        for (let x = X0; x <= X1; x += 8) line += String((p as any).tileAt(x >> 3, y >> 3)).padStart(4);
        console.log(line);
      }
    }
    if (c.uiState === 22) return 22;
    if (c.uiState !== 10) return -1;
    if ((c.scene?.subState ?? -1) === 4) return 53;
    return -1;
  },
  expectStates: [10], playingState: 10,
};
await record(scn);
