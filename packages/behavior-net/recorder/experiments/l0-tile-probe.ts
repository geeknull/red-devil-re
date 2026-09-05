/** 实验工具（2026-08-16）：关卡0 精确 tile 查询（New Game 入场）。--ascii 出图，否则出数值。 */
import { record, type PolicyCtx, type Scenario } from "../record.ts";
const args = process.argv.slice(2);
const n = (k: string, d: number) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const X0 = n("--x0", 640), X1 = n("--x1", 760), Y0 = n("--y0", 520), Y1 = n("--y1", 620);
let done = false;
const scn: Scenario = {
  name: "cells-l0", game: 2, saveCsv: "0,0,1,0,0", seed: 54321, frames: 260,
  fixed: [{ frame: 100, code: 53, down: true }, { frame: 101, code: 53, down: false },
          { frame: 130, code: 22, down: true }, { frame: 131, code: 22, down: false }],
  policyStart: 133,
  policy: ({ screen, frame }: PolicyCtx): number | null => {
    const c: any = screen, p: any = c.player;
    if (!done && c.uiState === 10 && (c.scene?.subState ?? -1) === 0 && p && frame > 160) {
      done = true;
      console.log(`出生 (${p.posX >> 10},${p.posY >> 10}) box L${p.boxLeft} R${p.boxRight} T${p.boxTop} B${p.boxBottom}`);
      const ascii = args.includes("--ascii");
      if (ascii) {
        let hdr = "      "; for (let x = X0; x <= X1; x += 8) hdr += (x % 80 === 0 ? String(Math.floor(x / 100) % 10) : " ");
        console.log(hdr);
        for (let y = Y0; y <= Y1; y += 8) {
          let line = `y${String(y).padStart(4)}:`;
          for (let x = X0; x <= X1; x += 8) { const t = (p as any).tileAt(x >> 3, y >> 3); line += t & 1 ? "#" : t & 2 ? "=" : t & 4 ? "H" : "."; }
          console.log(line);
        }
      } else {
        let hdr = "      "; for (let x = X0; x <= X1; x += 8) hdr += String(x).padStart(5);
        console.log(hdr);
        for (let y = Y0; y <= Y1; y += 8) {
          let line = `y${String(y).padStart(4)}:`;
          for (let x = X0; x <= X1; x += 8) line += String((p as any).tileAt(x >> 3, y >> 3)).padStart(5);
          console.log(line);
        }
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
