/**
 * 实验记录（2026-08-16 session 固化）：game2 L2 LevelClear —— record() 直驱位置门控 policy。
 *
 * 结论：godmode 下可复现推进到左世界分隔墙顶 (534,240)（phase 链 F614），
 * 但 **uiState=16 在本驱动器世界不可达**（详见 docs/jvm-oracle-保真审计.md「本 session（2026-08-16）」节）：
 * 开关腔体四面密闭、左右半图被全高墙+塔壁 (544-559,y96-255) 封死、二段跳实测最高 46px 不足以越 64-96px 沟。
 * 审计 2026-08-03 的「可达性证明」只在其私有搜索 sim 世界成立（盲宏带重放 F164 即错位，见 l2-macro-replay.ts）。
 *
 * 用法（从 repo 根）：
 *   node --experimental-transform-types packages/behavior-net/recorder/experiments/l2-route-probe.ts \
 *     --frames 2000 --god --vx 222 [--log --from N --to N] [--grid] [--probe] [--dumpmap [--cells]]
 * 附带工具：--dumpmap 用游戏自身 tileAt 打印 attr 地图；--cells 打精确 tile 值；--probe 实测跳跃高度。
 */
import { record, type PolicyCtx, type Scenario } from "../../../behavior-net/recorder/record.ts";
import { LevelScene } from "../../../game2/src/LevelScene.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";

const args = process.argv.slice(2);
function argNum(name: string, dflt: number): number {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : dflt;
}
const FRAMES = argNum("--frames", 1600);
const GOD = args.includes("--god");
const LOG = args.includes("--log");
const LOG_FROM = argNum("--from", 0);
const LOG_TO = argNum("--to", FRAMES);

// game2 键码（GameCanvas.keyToAction；与既有夹具同风格：小码优先）
const K = { UP: 1, DOWN: 6, LEFT: 2, RIGHT: 5, FIRE: 53, RELOAD: 55, JUMPL: 49, JUMPR: 51, SOFTR: 22 };

let QUIET = false;
const say = (...a: unknown[]): void => { if (!QUIET) console.log(...a); };

interface C {
  c: any; p: any; f: number;
  ui: number; sub: number;
  x: number; y: number; fg: number; fi: number; hp: number;
}

/** 每 phase：返回 keyCode | -1(release) | null(不动) | "next"(推进 phase，本帧重新决策)。 */
type PhaseFn = (g: C) => number | null | "next";

function actors(): any[] { return ((LevelScene as any).activeActors ?? []) as any[]; }
function guardT21(): any { return actors()[30] ?? null; }

// ── phase 定义（真 tileAt 地图重构后的新路线）────────────────────────────────
// 地图真相（--dumpmap，游戏自己的 tileAt）：y424 板=x64-191；y368 板=x224-351（西壁 x224）；
// y320 开关台=x256-287（悬柱 x256-287,y384-431 正上方）；走廊 y464=x192-447，被悬柱分西段 x192-246/东段 x296-447
// （柱底 432 与走廊面 464 净空 40px<站高 48 → 站走挡、滚可穿）。
// 新路线：走廊西段站跳二段东漂撞 y368 板西壁 x224 → 脚距沿 55px ∈ 攀沿窗口(48-56) → 自动攀上 (239,368)
// → 站跳东攀 y320 台（沿高 48px）→ 身∩开关 AABB 布防 → 着地按 Up 传送。y424 板整条支线废弃。
const TUNE = {
  v368JumpX: 214,     // rollWest 停点阈值（起跳区）
  v368WalkN: 0,       // 滚停后再向西走 N 帧微调
  v368DoubleAt: 2,    // fg14 第 N 帧二段（0=不二段）
  v368Air: -1 as number, // 空中按住键（-1 松 / 1=Up / 5=Right）
};

interface St { phase: number; t: number; step: number; flags: Record<string, number> }
const st: St = { phase: 0, t: 0, step: 0, flags: {} };

/** 通用「起跳+二段+空中漂移」微控制器：从地面起跳，fg14 内按二段，空中持续 airKey。
 *  返回 keyCode|null；落地（fg∈{0,7,23,25,26} 且离开 14/15/16/35）时返回 "landed"。 */
function jumpSeq(g: C, jumpKey: number, doubleAt: number, airKey: number | null, tag: string, pressFrames = 2): number | null | "landed" {
  const fkey = `${tag}.j`;
  const jstep = st.flags[fkey] ?? 0;
  const airborne = g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17;
  if (jstep < pressFrames && !airborne) { st.flags[fkey] = jstep + 1; if (jstep === 0) st.flags[`${tag}.fg14`] = 0; return jumpKey; }
  if (jstep < pressFrames) st.flags[fkey] = pressFrames; // 提前升空
  if (airborne) {
    if (g.fg === 14) {
      const n = (st.flags[`${tag}.fg14`] = (st.flags[`${tag}.fg14`] ?? 0) + 1);
      if (doubleAt > 0 && n === doubleAt && !st.flags[`${tag}.dbl`]) { st.flags[`${tag}.dbl`] = 1; return jumpKey; }
    }
    return airKey;
  }
  if (jstep >= pressFrames && !airborne) {
    st.flags[`${tag}.gnd`] = (st.flags[`${tag}.gnd`] ?? 0) + 1;
    if ((st.flags[`${tag}.fg14`] ?? 0) > 0 || st.flags[`${tag}.gnd`] >= 3) return "landed"; // 上过天又落地（或 vault 失败回地）
  }
  return null; // 起跳未成（等 1 帧）
}
function clearJump(tag: string): void { delete st.flags[`${tag}.j`]; delete st.flags[`${tag}.fg14`]; delete st.flags[`${tag}.dbl`]; delete st.flags[`${tag}.gnd`]; }

/** 通用走停：走到 x∈[lo,hi] 并站定（fg0/2 两帧）。带惯性预判（走路中 x+8 落窗即松键）。 */
function walkTo(g: C, lo: number, hi: number, tag: string): number | null | "arrived" {
  const stopped = g.fg === 0 || g.fg === 2;
  if (stopped && g.x >= lo && g.x <= hi) {
    st.flags[tag] = (st.flags[tag] ?? 0) + 1;
    if (st.flags[tag] >= 2) return "arrived";
    return -1;
  }
  if (!stopped) st.flags[tag] = 0;
  if (g.fg === 1) {
    const inertial = g.x + (g.p.actionHighByte === 0 ? 8 : -8);
    if (inertial >= lo && inertial <= hi) return -1; // 提前松键吃惯性
  }
  return g.x < ((lo + hi) >> 1) ? K.RIGHT : K.LEFT;
}

const PHASES: { name: string; fn: PhaseFn }[] = [
  // P0：走到 block1 前的起跳点（离墙≥26px：墙面 x224，取 x∈[180,186] 起跳）
  { name: "toBlock1", fn: (g) => (g.x >= 180 ? "next" : K.RIGHT) },
  // P1：跳上 block1（顶面 y576）
  { name: "jumpBlock1", fn: (g) => {
    const r = jumpSeq(g, K.JUMPR, 1, K.RIGHT, "b1");
    if (r === "landed") { say(`  [land] F${g.f} @(${g.x},${g.y}) fg${g.fg}`); return g.y <= 580 ? "next" : (clearJump("b1"), K.LEFT); }
    return r;
  } },
  // P2：到天桥西口（x384 起低净空 32px，只能滚）
  { name: "toBridge", fn: (g) => (g.x >= 356 ? "next" : K.RIGHT) },
  // P3：翻滚穿桥（走路中按 Down 起滚、滚中按住 Down 续滚；滚断了就再走两步重新起滚）
  { name: "rollBridge", fn: (g) => {
    if (g.x >= 484 && g.fg !== 23) return "next";
    if (g.fg === 23) { st.flags.walk = 0; return K.DOWN; }
    st.flags.walk = (st.flags.walk ?? 0) + 1;
    return st.flags.walk <= 2 ? K.RIGHT : K.DOWN;
  } },
  // P4：对准 x488-500 梯，按 Up 爬到走廊顶（y464；顶头 fg22 自动翻上）
  { name: "ladderUp", fn: (g) => {
    if (g.y <= 464 && (g.fg === 0 || g.fg === 7)) return "next";
    if (g.x < 490 && g.y >= 600) return K.RIGHT;
    return K.UP;
  } },
  // P5：走廊顶滚西越过 x256-287 实心柱段（走廊被柱分成东西两段；西段 x192-246）
  { name: "rollWest", fn: (g) => {
    if (g.x <= TUNE.v368JumpX) {
      // 到达起跳区：站定再交棒（走停惯性噪声消除）
      st.flags.settle = (g.fg === 0 || g.fg === 2) ? (st.flags.settle ?? 0) + 1 : 0;
      if (st.flags.settle >= 3) return "next";
      return -1;
    }
    if (g.x > 470) return K.LEFT; // 先走离梯孔（x488-500 上按 Down=下穿）
    if (g.fg === 23) { st.flags.w5 = 0; return K.DOWN; }
    st.flags.w5 = (st.flags.w5 ?? 0) + 1;
    if (st.flags.w5 > 4) st.flags.w5 = 1; // 滚没起来就再走两步重试
    return st.flags.w5 <= 2 ? K.LEFT : K.DOWN;
  } },
  // P6a-probe：--probe 模式在走廊西段测二段最高
  { name: "hopProbe", fn: (g) => {
    if (!args.includes("--probe")) return "next";
    const d = [0, 1, 2, 3][st.flags.probeI ?? 0];
    if (d === undefined) { say(`  [probe] done`); st.flags.dead = 1; return -1; }
    if (st.flags.pj) {
      if (g.y < (st.flags.minY ?? 9999)) st.flags.minY = g.y;
      const airborne = g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17;
      if (!airborne && (st.flags.pjAir ?? 0) > 2) {
        say(`  [probe] d=${d} minY=${st.flags.minY} 增高=${464 - (st.flags.minY ?? 464)}px`);
        st.flags.probeI = (st.flags.probeI ?? 0) + 1; st.flags.pj = 0; st.flags.minY = 9999; st.flags.pjAir = 0; clearJump("pj");
        return -1;
      }
      if (airborne) st.flags.pjAir = (st.flags.pjAir ?? 0) + 1;
      const r = jumpSeq(g, K.JUMPR, d, null, "pj");
      return r === "landed" ? null : r;
    }
    const w = walkTo(g, 206, 216, "pw" + (st.flags.probeI ?? 0));
    if (w !== "arrived") return w;
    st.flags.pj = 1; st.flags.minY = 9999; st.flags.pjAir = 0;
    return jumpSeq(g, K.JUMPR, d, null, "pj") as number | null;
  } },
  // P6a：走廊西段跳左二段上 y424 板（fg25 落地→滚→停 (150,432) fg0——已证可复现）
  { name: "boardHop", fn: (g) => {
    if (st.flags.bjudge) {
      if (!(g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7)) { st.flags.stableN = 0; return -1; }
      st.flags.stableN = (st.flags.stableN ?? 0) + 1;
      if (st.flags.stableN >= 2) {
        const ok = g.y <= 440;
        say(`  [board-verdict] F${g.f} landFg=${st.flags.bLandFg} stable@(${g.x},${g.y}) fg${g.fg} → ${ok ? "OK" : "FAIL"}`);
        if (ok) { clearJump("bh"); return "next"; }
        st.flags.dead = 1; return -1;
      }
      return -1;
    }
    const r = jumpSeq(g, K.JUMPL, 2, null, "bh");
    if (r === "landed") { st.flags.bjudge = 1; st.flags.bLandFg = g.fg; return -1; }
    return r;
  } },
  // P7：y424 板西行对准梯 x72-87（中心 ~80），站定
  { name: "boardWest", fn: (g) => {
    const r = walkTo(g, 72, 86, "bw");
    return r === "arrived" ? "next" : r;
  } },
  // P8：爬梯 x72-87 直上，顶头 y344 fg22 自动翻上 → 站 y336 罩板顶 (80,336)
  { name: "ladder2", fn: (g) => {
    if (g.y <= 344 && (g.fg === 0 || g.fg === 7 || g.fg === 2)) return "next";
    return K.UP;
  } },
  // P9：罩板顶东行（x128-143 齐平块直接走过）到 x∈[108,116] 站定（vault 上 y304 的起跳区）
  { name: "topEast", fn: (g) => {
    if (g.y > 344) { say(`  [topEast] F${g.f} 掉下 @(${g.x},${g.y})`); st.flags.dead = 1; return -1; }
    const r = walkTo(g, 108, 118, "te");
    return r === "arrived" ? "next" : r;
  } },
  // P10：面东站跳（d=0）→ 地面 vault 自动攀上 y304 平台 (x128-207)
  { name: "vault304", fn: (g) => {
    if (st.flags.v304judge) {
      if (!(g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7)) { st.flags.stableN = 0; return -1; }
      st.flags.stableN = (st.flags.stableN ?? 0) + 1;
      if (st.flags.stableN >= 2) {
        const ok = g.y <= 312;
        say(`  [v304-verdict] F${g.f} landFg=${st.flags.v304Fg} stable@(${g.x},${g.y}) → ${ok ? "OK" : "FAIL"}`);
        if (ok) { clearJump("v304"); return "next"; }
        st.flags.dead = 1; return -1;
      }
      return -1;
    }
    const r = jumpSeq(g, K.JUMPR, 0, null, "v304");
    if (r === "landed") { st.flags.v304judge = 1; st.flags.v304Fg = g.fg; return -1; }
    return r;
  } },
  // P11：y304 面东行至东端前 x∈[192,200] 站定
  { name: "y304East", fn: (g) => {
    if (g.y > 320) { say(`  [y304East] F${g.f} 掉下 @(${g.x},${g.y})`); st.flags.dead = 1; return -1; }
    const r = walkTo(g, 156, 174, "ye");
    return r === "arrived" ? "next" : r;
  } },
  // P12：自动爬山——站跳 vault 重试，从 y304 面爬上 y240 大平台 (x224-319, attr2 单向板)
  { name: "climb240", fn: (g) => {
    if (g.y <= 248 && g.x >= 520 && (g.fg === 0 || g.fg === 1 || g.fg === 2)) { clearJump("cl"); return "next"; } // 直爬到墙顶 (528-543,240)
    if (g.fg === 0 || g.fg === 2) {
      const r = jumpSeq(g, K.JUMPR, 0, K.RIGHT, "cl");
      if (r === "landed") { clearJump("cl"); return null; }
      return r;
    }
    if (g.fg === 1) return null; // 惯性走中等停
    return null; // 空中/vault 动画：不干预
  } },
  // P13：墙顶 (528-543,240) 走出东缘——塔西壁只存在 y96-255，掉进塔腔下部 → 落右世界 y464 大平台
  { name: "dropTower", fn: (g) => {
    if (g.y >= 456 && g.y <= 472 && (g.fg === 0 || g.fg === 2 || g.fg === 7)) { say(`  [dropTower] F${g.f} 落 y464 平台 @(${g.x},${g.y})`); return "next"; }
    if (g.y > 480) { say(`  [dropTower] F${g.f} 掉过头 @(${g.x},${g.y})`); st.flags.dead = 1; return -1; }
    if (g.fg === 16) return -1;
    return K.RIGHT;
  } },
  // P13b：临时探针——y464 平台上测二段最高（d=1/2/3 各一跳，打 minY）
  { name: "jumpProbe", fn: (g) => {
    const d = [1, 2, 3][st.flags.probeI ?? 0];
    if (d === undefined) { say(`  [probe] done`); st.flags.dead = 1; return -1; }
    if (st.flags.pj) {
      if (g.y < (st.flags.minY ?? 9999)) st.flags.minY = g.y;
      if ((g.fg === 0 || g.fg === 2) && (st.flags[`pj.fg14`] ?? 0) > 0) {
        say(`  [probe] d=${d} minY=${st.flags.minY} (脚最高，起跳面 464，增高 ${464 - (st.flags.minY ?? 464)}px)`);
        st.flags.probeI = (st.flags.probeI ?? 0) + 1; st.flags.pj = 0; st.flags.minY = 9999; clearJump("pj");
        return -1;
      }
      const r = jumpSeq(g, K.JUMPR, d, null, "pj");
      return r === "landed" ? -1 : r;
    }
    const w = walkTo(g, 592, 604, "pw");
    if (w !== "arrived") return w;
    st.flags.pj = 1; st.flags.minY = 9999;
    return jumpSeq(g, K.JUMPR, d, null, "pj") as number | null;
  } },
  // P13c：y368 板西行（穿过 y320 台正下方）到 vault 起跳区 [232,246]（台西壁 x256）
  { name: "boardEast368", fn: (g) => {
    if (g.y <= 330) return "next"; // 已在台上（gapJump 直接踩台分支）
    if (g.y > 380) { say(`  [boardEast368] F${g.f} 掉下 @(${g.x},${g.y})`); st.flags.dead = 1; return -1; }
    const r = walkTo(g, 232, 246, "be");
    return r === "arrived" ? "next" : r;
  } },
  // P13d：面东站跳 d=0 → 地面 vault 48px 上 y320 开关台 (256-287) → 身∩AABB[262,284..282,304] 布防
  { name: "vault320", fn: (g) => {
    if (st.flags.v320judge) {
      if (!(g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7)) { st.flags.stableN = 0; return -1; }
      st.flags.stableN = (st.flags.stableN ?? 0) + 1;
      if (st.flags.stableN >= 2) {
        const ok = g.y <= 330 && g.x >= 252;
        say(`  [v320-verdict] F${g.f} stable@(${g.x},${g.y}) → ${ok ? "OK" : "FAIL"}`);
        if (ok) { clearJump("v320"); return "next"; }
        st.flags.v320judge = 0; st.flags.stableN = 0; clearJump("v320"); return -1; // 重试
      }
      return -1;
    }
    if (g.y <= 330 && g.x >= 252 && (g.fg === 0 || g.fg === 2 || g.fg === 7)) { say(`  [v320] F${g.f} 已在台上 @(${g.x},${g.y})`); return "next"; }
    const r = jumpSeq(g, K.JUMPR, 0, null, "v320");
    if (r === "landed") { st.flags.v320judge = 1; return -1; }
    return r;
  } },
  // P9：着地按 Up 消费 switchPending → TransitionOut → 传送(912,608)
  { name: "consumeSwitch", fn: (g) => {
    if (g.x >= 700) return "next"; // 已传送到右世界
    if (g.fg === 0 || g.fg === 7) return K.UP;
    return null;
  } },
  { name: "observe", fn: () => -1 },
];

const DUMPMAP = args.includes("--dumpmap");
let mapDumped = false;
function probeBody(p: any, tag: string): void {
  const x = p.posX >> 10, y = p.posY >> 10;
  console.log(`  [probe:${tag}] (${x},${y}) box L${p.boxLeft} R${p.boxRight} T${p.boxTop} B${p.boxBottom} fg${p.frameGroupIndex} vel(${p.velX >> 10},${p.velY >> 10})`);
  const tileAt = (c: number, r: number): number => (p as any).tileAt(c, r);
  for (let r = (y + p.boxTop - 8) >> 3; r <= (y + 8) >> 3; r++) {
    let line = `    row y${r * 8}: `;
    for (let c = (x + p.boxLeft - 16) >> 3; c <= (x + p.boxRight + 16) >> 3; c++) line += `${c * 8}=${tileAt(c, r)} `;
    console.log(line);
  }
}
const COL0 = argNum("--c0", 8), COL1 = argNum("--c1", 66);
function dumpCells(p: any): void {
  // 精确打印 col 66-84 × row 8-60 的 tile 值（塔区）
  const tileAt = (c: number, r: number): number => (p as any).tileAt(c, r);
  for (let r = 8; r <= 60; r += 1) {
    let line = `y${String(r * 8).padStart(3)} `;
    for (let c = argNum("--cc0", 66); c <= argNum("--cc1", 84); c++) { const t = tileAt(c, r); line += t ? `${c * 8}=${t} ` : ""; }
    console.log(line);
  }
}
function dumpMap(p: any): void {
  // 用游戏自己的 tileAt 扫 attr 图（8px 列 × 8px 行）；'#'=attr1 实心 '='=attr2 平台 'H'=attr4 梯 '.'=空
  const tileAt = (c: number, r: number): number => (p as any).tileAt(c, r);
  let header = "     ";
  for (let c = COL0; c <= COL1; c++) header += c % 4 === 0 ? String(Math.floor((c * 8) / 100) % 10) : " ";
  console.log(header);
  for (let r = 8; r <= 78; r++) {
    let line = `y${String(r * 8).padStart(3)} `;
    for (let c = COL0; c <= COL1; c++) {
      const t = tileAt(c, r);
      line += t & 1 ? "#" : t & 2 ? "=" : t & 4 ? "H" : ".";
    }
    console.log(line);
  }
}

// ── 战斗拦截层（audit 遇敌打断控制器：站地且同层近敌 → 转身/开火/换弹，清完再推进）──
const COMBAT_PHASES = new Set(["climb240", "alignSwitch", "y304East", "topEast", "boardEast368"]);
function nearbyEnemy(g: C): any {
  for (const a of actors()) {
    if (!a || !a.isAlive?.() || !(a.typeId === 1 || a.typeId === 3 || a.typeId === 4 || a.typeId === 5)) continue;
    const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
    if (Math.abs(dy) <= 24 && Math.abs(dx) <= 140) return a;
  }
  return null;
}
function fightStep(g: C, e: any): number {
  if (g.fg === 5 || g.fg === 6) return -1; // 受击硬直：等
  const dx = (e.posX >> 10) - g.x;
  const facingE = g.p.actionHighByte === 0;
  if (dx > 0 && !facingE) return K.RIGHT;
  if (dx < 0 && facingE) return K.LEFT;
  const ammo = (PlayerActor as any).ammoCurrent[g.p.currentWeaponIndex] ?? 0;
  if (ammo <= 0) return K.RELOAD;
  return K.FIRE;
}

function makePolicy() {
  let lastHp = -1;
  return ({ screen, frame }: PolicyCtx): number | null => {
    const c: any = screen;
    const p: any = c.player;
    if (GOD && p) p.health = 10; // 锁血（仅 scratch）
    const g: C = {
      c, p, f: frame,
      ui: c.uiState, sub: c.scene?.subState ?? -1,
      x: p ? p.posX >> 10 : -1, y: p ? p.posY >> 10 : -1,
      fg: p ? p.frameGroupIndex : -1, fi: p ? p.frameIndex : -1, hp: p ? p.health : -1,
    };
    if (p && lastHp >= 0 && g.hp < lastHp) {
      say(`  [hp] F${frame} ${lastHp}→${g.hp} @(${g.x},${g.y}) fg${g.fg} phase=${PHASES[st.phase]?.name} sub=${g.sub}`);
    }
    lastHp = p ? g.hp : -1;
    if (LOG && frame >= LOG_FROM && frame <= LOG_TO) {
      const v = p ? ` vt=${p.vaultType} tgt=(${p.vaultTargetX >= 0 ? p.vaultTargetX >> 10 : -1},${p.vaultTargetY >= 0 ? p.vaultTargetY >> 10 : -1}) cj=${p.canJump ? 1 : 0} aj=${p.airborneJumping ? 1 : 0} hb=${p.actionHighByte ? "W" : "E"}` : "";
      console.log(`F${frame} ui=${g.ui} sub=${g.sub} (${g.x},${g.y}) fg${g.fg}.${g.fi} hp=${g.hp} ph=${PHASES[st.phase]?.name}.${st.step}${v}`);
    }
    if (DUMPMAP && !mapDumped && g.ui === 10 && g.sub === 0 && p) { mapDumped = true; (args.includes("--cells") ? dumpCells : dumpMap)(p); }
    if (st.flags.dead) return -1; // 本轮已判失败：躺平等收
    // 通用门
    if (g.ui === 22) return K.SOFTR;           // MissionBrief → 结束简报
    if (g.ui !== 10) return -1;                // 菜单/加载/结算：idle
    if (g.sub !== 0 && g.sub !== 5) return null; // 过场/传送：不发键（宏仅 sub∈{0,5} 推进）
    // 战斗拦截：站地且同层近敌时先清怪（跳跃/vault 中不打断）
    if (COMBAT_PHASES.has(PHASES[st.phase]?.name ?? "") && (g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 5 || g.fg === 6 || g.fg === 7 || g.fg === 9 || g.fg === 11 || g.fg === 28 || g.fg === 31)) {
      const e = nearbyEnemy(g);
      if (e) return fightStep(g, e);
    }
    // phase 分派（"next" 同帧链最多推进 phases.length 次）
    for (let hops = 0; hops < PHASES.length + 1; hops++) {
      const ph = PHASES[st.phase];
      if (!ph) return -1;
      const r = ph.fn(g);
      if (r === "next") { st.phase++; st.step = 0; st.t = 0; say(`  [phase] F${frame} → ${PHASES[st.phase]?.name ?? "END"} @(${g.x},${g.y})`); continue; }
      st.t++;
      return r;
    }
    return -1;
  };
}

function makeScn(frames: number): Scenario {
  return {
    name: "iterate-l2",
    game: 2,
    saveCsv: "0,0,1,2,0",
    seed: 54321,
    frames,
    fixed: [
      { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false },
      { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false },
    ],
    policyStart: 108,
    policy: makePolicy(),
    expectStates: [10, 16],
    playingState: 10,
  };
}

async function runOnce(tune: Partial<typeof TUNE>, frames: number) {
  Object.assign(TUNE, tune);
  st.phase = 0; st.t = 0; st.step = 0; st.flags = {};
  const res = await record(makeScn(frames));
  return { res, phase: st.phase, phaseName: PHASES[st.phase]?.name ?? "END", flags: { ...st.flags } };
}

if (args.includes("--grid")) {
  QUIET = true;
  // 四维网格：走路微调帧 × 起跳按帧 × 二段时机 × 起跳相位（air 已证无效砍掉）
  const xs = [222, 214, 206, 198];
  const ds = [1, 2, 3];
  const airs = [-1, 1, 5];
  const t0 = Date.now();
  let hits = 0;
  for (const x of xs) for (const d of ds) for (const air of airs) {
    const { flags, phaseName } = await runOnce({ v368JumpX: x, v368DoubleAt: d, v368Air: air }, 460);
    const ok = flags.v368ok === 1;
    if (ok) hits++;
    console.log(
      `x<=${x} d=${d} air=${air} | takeoff=${flags.vTakeoffX ?? "-"} landFg=${flags.vLandFg ?? "-"} landX=${flags.vLandX ?? "-"} ` +
      `stable=(${flags.v368X ?? "-"},${flags.v368Y ?? "-"}) ok=${flags.v368ok ?? "-"} phase=${phaseName}`,
    );
  }
  console.log(`grid done in ${((Date.now() - t0) / 1000).toFixed(1)}s, OK combos=${hits}`);
} else {
  const { res, phase, phaseName } = await runOnce({
    v368JumpX: argNum("--vx", TUNE.v368JumpX),
    v368WalkN: argNum("--vw", TUNE.v368WalkN),
    v368DoubleAt: argNum("--vd", TUNE.v368DoubleAt),
    v368Air: argNum("--vair", TUNE.v368Air),
  }, FRAMES);
  console.log(`\n=== statesSeen=[${res.statesSeen.join(",")}] finalState=${res.finalState} frames=${res.frames} keyframes=${res.recorded.length}`);
  console.log(`=== phase reached: ${phase} (${phaseName})`);
  const t21 = guardT21();
  console.log(`=== t21 guard: ${t21 ? `hp=${t21.health} alive=${t21.isAlive?.()}` : "null"}`);
}
