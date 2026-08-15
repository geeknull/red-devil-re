/**
 * 实验记录（2026-08-16 session 固化）：审计 F995 宏带在 record() 直驱下的盲重放检验。
 * 结果：F164（宏 idx≈24）即错位，全带耗尽 finalState=10——证实审计卡点
 * 「盲宏带跨驱动器必错位」，且说明 2026-08-03 的宏带验证从未在 record() 世界发生。
 * 用法：node --experimental-transform-types packages/behavior-net/recorder/experiments/l2-macro-replay.ts [--log]
 */
import { record, type PolicyCtx, type Scenario } from "../../../behavior-net/recorder/record.ts";
import { LevelScene } from "../../../game2/src/LevelScene.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";

const args = process.argv.slice(2);
const LOG = args.includes("--log");

const TAPE =
  "R6,R6,R6,JR,R2,JR,D8,JRU,U16,L20,D8,D8,L6,JLU,L2,JR,JRU," +
  "L6,L6,JL,L6,L2,JL,JLU,R20,L6,L6,JR,JL,JLU,U16,U16,U16,R6,JRU," +
  "W8,W8,W8,R2,D8,D8,D8,D8,D8,D8,R6,F10,F10,W8,F10,F10,W8";

// 宏 → 帧动作序列（number=按键 / -1=release / null=不发）
function expand(tok: string): (number | null)[] {
  const K = { UP: 1, DOWN: 6, LEFT: 2, RIGHT: 5, FIRE: 53, JUMPL: 49, JUMPR: 51 };
  switch (tok) {
    case "R6": return Array(6).fill(K.RIGHT);
    case "L6": return Array(6).fill(K.LEFT);
    case "R2": return Array(2).fill(K.RIGHT);
    case "L2": return Array(2).fill(K.LEFT);
    case "R20": return Array(20).fill(K.RIGHT);
    case "L20": return Array(20).fill(K.LEFT);
    case "JR": return [K.JUMPR, K.JUMPR, null, K.JUMPR]; // 跳2帧+空1帧二段
    case "JL": return [K.JUMPL, K.JUMPL, null, K.JUMPL];
    case "JRU": return [K.JUMPR, K.JUMPR, K.UP, K.UP, K.UP, K.UP, K.UP, K.UP]; // 跳2帧+按住Up
    case "JLU": return [K.JUMPL, K.JUMPL, K.UP, K.UP, K.UP, K.UP, K.UP, K.UP];
    case "U16": return Array(16).fill(K.UP);
    case "D8": return Array(10).fill(K.DOWN); // 审计注：D8=Down10帧
    case "W8": return Array(8).fill(-1);
    case "F10": return Array(10).fill(K.FIRE);
    default: throw new Error(`未知宏 ${tok}`);
  }
}
const frames: (number | null)[] = TAPE.split(",").flatMap(expand);

function actors(): any[] { return ((LevelScene as any).activeActors ?? []) as any[]; }

// 战波控制器（audit：同层 dy≤16 优先、|dx|>90 逼近、错向转身、弹尽按55换弹）
function warPolicy(c: any, p: any): number {
  let best: any = null, bd = 1e9;
  for (const a of actors()) {
    if (!a || !a.isAlive?.() || !(a.typeId === 1 || a.typeId === 3 || a.typeId === 4 || a.typeId === 5)) continue;
    const dx = (a.posX >> 10) - (p.posX >> 10), dy = (a.posY >> 10) - (p.posY >> 10);
    const score = Math.abs(dy) <= 16 ? Math.abs(dx) : 1000 + Math.abs(dx);
    if (score < bd) { bd = score; best = a; }
  }
  if (!best) return -1;
  const dx = (best.posX >> 10) - (p.posX >> 10);
  const facingE = p.actionHighByte === 0;
  if (Math.abs(dx) > 90) return dx > 0 ? 5 : 2;
  if (dx > 0 && !facingE) return 5;
  if (dx < 0 && facingE) return 2;
  const ammo = (PlayerActor as any).ammoCurrent[p.currentWeaponIndex] ?? 0;
  if (ammo <= 0) return 55;
  return 53;
}

let idx = 0;
let lastHp = -1;
const scn: Scenario = {
  name: "macro-l2",
  game: 2,
  saveCsv: "0,0,1,2,0",
  seed: 54321,
  frames: 1400,
  fixed: [
    { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false },
    { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false },
  ],
  policyStart: 108,
  policy: ({ screen, frame }: PolicyCtx): number | null => {
    const c: any = screen;
    const p: any = c.player;
    if (p) p.health = 10; // GOD
    if (LOG && p) {
      console.log(`F${frame} ui=${c.uiState} sub=${c.scene?.subState} (${p.posX >> 10},${p.posY >> 10}) fg${p.frameGroupIndex} idx=${idx}`);
    }
    if (c.uiState === 22) return 22;
    if (c.uiState !== 10) return -1;
    const sub = c.scene?.subState ?? -1;
    if (sub === 5) return warPolicy(c, p);
    if (sub !== 0) return null;
    if (idx >= frames.length) return -1;
    return frames[idx++] ?? null;
  },
  expectStates: [10, 16],
  playingState: 10,
};

const res = await record(scn);
console.log(`statesSeen=[${res.statesSeen.join(",")}] finalState=${res.finalState} tapeUsed=${idx}/${frames.length}`);
