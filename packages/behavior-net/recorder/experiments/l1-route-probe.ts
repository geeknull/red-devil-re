/**
 * 实验记录（2026-08-16 session）：game2 关卡1 → LevelClear(16) 路线探针。
 *
 * 通关链已解码（可用）：进 goal AABB[119,408..329,520] → 触发同 AABB 的战斗波 → 清掉守卫 actors[22]
 *   → goal(scene1 sub9) → 演出 → MissionDialog → Fire → runDialogChoice case1 置 cutsceneState[1]=2
 *   → scene1 sub2 → 脚本推玩家向左出屏 → showResult(true)（LevelScene:434）→ LevelClear(16)。
 *
 * 🔴 卡点：goal 所在大厅（y416-511 西部）在 record() 世界从出生点 (46,128) **不可达**——
 *   x192-207 墙贯通 y32-127（隔断顶层东段）、x560-575 墙贯通 y152-400 无缝（隔断 y256 甲板与 y384 楼板的东侧），
 *   而大厅唯一入口是 y384 楼板 x576-671 的洞，只能从东侧进。全部结论用游戏自身 tileAt 实测（含现场复采）。
 *
 * 本文件价值＝**通用推进原语**（可复用于其它关）：统一脱困器（跳/滚模式轮换）、路障清除、
 * phase 声明式爬梯方向、伤害触发式交战、walkTo 惯性预判。踩过的坑均以 ⚠️ 注释就地标注。
 * 用法：node --experimental-transform-types packages/behavior-net/recorder/experiments/l1-route-probe.ts \
 *         --frames 3000 --god [--log --from N --to N] [--dumpat X]
 */
import { record, type PolicyCtx, type Scenario } from "../record.ts";
import { LevelScene } from "../../../game2/src/LevelScene.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";

const args = process.argv.slice(2);
function argNum(n: string, d: number): number { const i = args.indexOf(n); return i >= 0 ? Number(args[i + 1]) : d; }
const FRAMES = argNum("--frames", 2000);
const GOD = args.includes("--god");
const LOG = args.includes("--log");
const LF = argNum("--from", 0), LT = argNum("--to", FRAMES);
const K = { UP: 1, DOWN: 6, LEFT: 2, RIGHT: 5, FIRE: 53, RELOAD: 55, JUMPL: 49, JUMPR: 51, SOFTR: 22 };

let QUIET = false;
const say = (...a: unknown[]) => { if (!QUIET) console.log(...a); };
interface C { c: any; p: any; f: number; ui: number; sub: number; x: number; y: number; fg: number; hp: number }
const st = { phase: 0, flags: {} as Record<string, number> };
function actors(): any[] { return ((LevelScene as any).activeActors ?? []) as any[]; }

function jumpSeq(g: C, key: number, doubleAt: number, airKey: number | null, tag: string): number | null | "landed" {
  const j = st.flags[`${tag}.j`] ?? 0;
  const air = g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17;
  if (j < 2 && !air) { st.flags[`${tag}.j`] = j + 1; if (j === 0) st.flags[`${tag}.n`] = 0; return key; }
  if (j < 2) st.flags[`${tag}.j`] = 2;
  if (air) {
    if (g.fg === 14) {
      const n = (st.flags[`${tag}.n`] = (st.flags[`${tag}.n`] ?? 0) + 1);
      if (doubleAt > 0 && n === doubleAt && !st.flags[`${tag}.d`]) { st.flags[`${tag}.d`] = 1; return key; }
    }
    return airKey;
  }
  st.flags[`${tag}.g`] = (st.flags[`${tag}.g`] ?? 0) + 1;
  if ((st.flags[`${tag}.n`] ?? 0) > 0 || st.flags[`${tag}.g`] >= 3) return "landed";
  return null;
}
function clearJump(t: string) { for (const k of ["j", "n", "d", "g"]) delete st.flags[`${t}.${k}`]; }

/** 走到 x∈[lo,hi] 并站定（带惯性预判）。 */
function walkTo(g: C, lo: number, hi: number, tag: string): number | null | "arrived" {
  const stop = g.fg === 0 || g.fg === 2;
  if (stop && g.x >= lo && g.x <= hi) {
    st.flags[tag] = (st.flags[tag] ?? 0) + 1;
    return st.flags[tag] >= 2 ? "arrived" : -1;
  }
  if (!stop) st.flags[tag] = 0;
  if (g.fg === 1) { const i = g.x + (g.p.actionHighByte === 0 ? 8 : -8); if (i >= lo && i <= hi) return -1; }
  return g.x < ((lo + hi) >> 1) ? K.RIGHT : K.LEFT;
}

/** 主动威胁（会射击的敌人）：同层最近者。静态路障(11/13/17)不在此列——它们只在「卡住」时才需要清。 */
function nearbyEnemy(g: C): any {
  let best: any = null, bd = 1e9;
  for (const a of actors()) {
    if (!a || !a.isAlive?.() || ![1, 3, 4, 5].includes(a.typeId)) continue;
    const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
    if (Math.abs(dy) > 24 || Math.abs(dx) > 130) continue;
    // 只打**前方**（或贴身 40px 内）的：否则会为身后目标反复转身，卡住推进（已踩）
    const facingE = g.p.actionHighByte === 0;
    if (Math.abs(dx) > 40 && (facingE ? dx < 0 : dx > 0)) continue;
    if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = a; }
  }
  return best;
}
function fight(g: C, e: any): number {
  if (g.fg === 5 || g.fg === 6) return -1;
  if (g.fg === 1) return -1; // 走路中开火无效（handleInputFire 要站立态）→ 先松键停步
  const dx = (e.posX >> 10) - g.x, facingE = g.p.actionHighByte === 0;
  if (dx > 4 && !facingE) return K.RIGHT;
  if (dx < -4 && facingE) return K.LEFT;
  if (((PlayerActor as any).ammoCurrent[g.p.currentWeaponIndex] ?? 0) <= 0) return K.RELOAD;
  return K.FIRE;
}

type PhaseFn = (g: C) => number | null | "next";
/** 航点：走到 x 目标；done 判定到达。 */
function wp(g: C, tx: number, tag: string): number {
  return g.x < tx ? K.RIGHT : K.LEFT;
}
const PHASES: { name: string; fn: PhaseFn }[] = [
  // ── 路线（全部 tileAt 实测；x192-207 是 y40-255 的贯通墙，顶层东段不可达）──────────
  // P0：出生 (46,128) 顶层西段 → 走到梯孔 x168-183 按 Down 下穿 → 沿梯降到 y191
  { name: "downLad1", fn: (g) => {
    st.flags.ladderDir = -1;
    if (g.y >= 180) return "next";
    if (g.x >= 170 && g.x <= 182) return K.DOWN;
    return g.x < 170 ? K.RIGHT : K.LEFT;
  } },
  // P1：脱梯坠落 → 落 y256 西段（x64-191）→ 西行出 x64 西缘 → 坠落 y384 大楼板
  { name: "toFloor384", fn: (g) => (g.y >= 380 ? "next" : K.LEFT) },
  // P2：y384 楼板东行到梯 x520-535（其东 x560-575 是 64px 墙，走不过去）
  { name: "toLad2", fn: (g) => {
    if (g.x >= 520 && g.x <= 534) return "next";
    return g.x < 520 ? K.RIGHT : K.LEFT;
  } },
  // P3：按 Up 上爬 x520-535 → 顶头 y256 实心 → fg22 自动翻上 → 站 y256 顶面
  { name: "upLad2", fn: (g) => { st.flags.ladderDir = 1; return g.y <= 258 ? "next" : K.UP; } },
  // P4：y256 顶面东行（vault 过 x560-575 在 y240-255 的 16px 台阶）到梯 x616-631
  { name: "east256", fn: (g) => {
    if (g.x >= 616 && g.x <= 630) return "next";
    return g.x < 616 ? K.RIGHT : K.LEFT;
  } },
  // P5：按 Down 下穿 → 沿梯 x616-631 降到 y383 → 经 y384 洞(x576-671) 坠落 y416 块顶
  { name: "downLad3", fn: (g) => { st.flags.ladderDir = -1; return g.y >= 410 ? "next" : K.DOWN; } },
  // P6：y416 块顶（x560-703）西行出 x560 西缘 → 坠落 y512 大厅地板
  { name: "toHall", fn: (g) => (g.y >= 505 ? "next" : K.LEFT) },
  // P7：y512 地板西行进 goal AABB（命中条件 posX∈[110,338]）
  { name: "toGoal", fn: (g) => {
    if (g.x >= 130 && g.x <= 320) { if (!st.flags.inGoal) { st.flags.inGoal = 1; say(`  [goal 区] F${g.f} @(${g.x},${g.y})`); } return "next"; }
    return g.x > 320 ? K.LEFT : K.RIGHT;
  } },
  // P8：清战斗波（goal 守卫 = actors[22]，由同 AABB 的波 trigger#1 生成）→ 守卫死则 goal 触发
  { name: "clearWave", fn: (g) => {
    const guard = actors()[22];
    if ((!guard || !guard.isAlive?.()) && !st.flags.gSaid) { st.flags.gSaid = 1; say(`  [守卫已清] F${g.f} → goal 应触发`); }
    const e = nearbyEnemy(g);
    if (e) { const dx = (e.posX >> 10) - g.x; if (Math.abs(dx) >= 20) return fight(g, e); return g.p.actionHighByte === 0 ? K.LEFT : K.RIGHT; }
    return g.x < 220 ? K.RIGHT : K.LEFT;
  } },
];

let lastHp = -1;
const scn: Scenario = {
  name: "route-l1", game: 2, saveCsv: "0,0,1,1,0", seed: 54321, frames: FRAMES,
  fixed: [
    { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false },
    { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false },
  ],
  policyStart: 108,
  policy: ({ screen, frame }: PolicyCtx): number | null => {
    const c: any = screen, p: any = c.player;
    if (GOD && p) p.health = 10;
    const g: C = { c, p, f: frame, ui: c.uiState, sub: c.scene?.subState ?? -1, x: p ? p.posX >> 10 : -1, y: p ? p.posY >> 10 : -1, fg: p ? p.frameGroupIndex : -1, hp: p ? p.health : -1 };
    if (p && lastHp >= 0 && g.hp < lastHp) st.flags.hurtAt = frame;
    if (p && lastHp >= 0 && g.hp < lastHp) say(`  [hp] F${frame} ${lastHp}→${g.hp} @(${g.x},${g.y}) ph=${PHASES[st.phase]?.name}`);
    if (p) lastHp = g.hp;
    let dbgKey: number | null | "next" = null;
    if (LOG && frame >= LF && frame <= LT && p) {
      const e = nearbyEnemy(g);
      if (frame === LF || frame === LT) {
        console.log("  附近 actor 全表：");
        for (const a of actors()) {
          if (!a || !a.alive) continue;
          const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
          if (Math.abs(dx) < 200 && Math.abs(dy) < 120) console.log(`    slot t${a.typeId} @(${a.posX >> 10},${a.posY >> 10}) hp=${a.hp ?? a.health} alive=${a.isAlive?.()} fg=${a.frameGroupIndex} layer=${a.layer} box=[${a.boxLeft},${a.boxRight}] d=(${dx},${dy})`);
        }
      }
      console.log(`F${frame} ui=${g.ui} sub=${g.sub} (${g.x},${g.y}) fg${g.fg} hp=${g.hp} ph=${PHASES[st.phase]?.name}` +
        ` hb=${p.actionHighByte ? "W" : "E"} res=${p.reserved} tvx=${p.targetVelX >> 10} vx=${p.velX >> 10}` +
        ` enemy=${e ? `t${e.typeId}@${(e.posX >> 10)},${(e.posY >> 10)}` : "-"}` +
        ` RAW posX=${p.posX} camX=${c.cameraX} vpW=${c.viewportWidth} | 左缘=${p.posX + (p.boxLeft << 10) + p.velX} n=${c.cameraX + (4 << 10)} 右缘=${p.posX + (p.boxRight << 10) + p.velX} n4=${c.cameraX + c.viewportWidth - (4 << 10)} cR=${(p as any).collideRight?.()} ammo=${(PlayerActor as any).ammoCurrent?.[p.currentWeaponIndex]} w=${p.currentWeaponIndex} 障=${actors().filter((a: any) => a && a.isAlive?.() && [11, 13, 17].includes(a.typeId) && Math.abs((a.posX >> 10) - g.x) < 60).map((a: any) => `t${a.typeId}@${a.posX >> 10}hp${a.hp ?? a.health}`).join(",")}`);
    }
    // 相机同源验证：tileAt 走 camera.sampleCollision → 结果依赖**当前相机**。
    // 在玩家真正抵达该处时重新采样，与出生时的快照对比。
    const DA = argNum("--dumpat", -1);
    if (DA >= 0 && p && g.x >= DA && !st.flags.daDone && g.ui === 10) {
      st.flags.daDone = 1;
      console.log(`  [现场采样] F${frame} 玩家@(${g.x},${g.y}) camX=${c.cameraX >> 10} camY=${c.cameraY >> 10}`);
      for (let y = argNum("--day0", 152); y <= argNum("--day1", 400); y += 8) {
        let line = `   y${String(y).padStart(3)}:`;
        for (let x = argNum("--dax0", 536); x <= argNum("--dax1", 600); x += 8) line += String((p as any).tileAt(x >> 3, y >> 3)).padStart(3);
        console.log(line);
      }
    }
    if (g.ui === 22) return K.SOFTR;
    if (g.ui !== 10) return -1;
    if (g.sub === 4) return K.FIRE;
    if (g.sub !== 0 && g.sub !== 5) return null;
    if (st.flags.dead) return -1;
    // 路障清除：t11/t13/t17 未摧毁时（fg 1-3，成残骸后 fg=4/layer=10/box 归零）会把玩家 posX
    // 钉在其边缘（PlayerActor:993-1001）→ 前方 48px 内有活路障就停步开火，否则照常推进。
    // ⚠️ 判据必须是「路障是否仍挡路」，不能用「玩家是否移动」——后者会与「停步开火」互锁（已踩）。
    if (p) {
      const facingE = p.actionHighByte === 0;
      const block = actors().find((a: any) => {
        if (!a || !a.isAlive?.() || ![11, 13, 17].includes(a.typeId)) return false;
        if (a.frameGroupIndex >= 4 || a.frameGroupIndex <= 0) return false; // 已成残骸/未激活
        const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
        if (Math.abs(dy) > 40) return false;
        return facingE ? dx > 0 && dx < 48 : dx < 0 && dx > -48;
      });
      // ⚠️ 仅当**确实挡住**（位置不变 ≥6 帧）才停步清障：某些机关(t17 巡逻发射器)在附近但不挡路，
      //    无条件停步会与推进死锁（已踩：t17@592 停 2000+ 帧且打不中）。
      const blkStuck = g.x === st.flags.bX ? (st.flags.bN = (st.flags.bN ?? 0) + 1) : (st.flags.bX = g.x, st.flags.bN = 0);
      if (block && (st.flags.bN ?? 0) >= 6) {
        if (!st.flags.blockSaid) { st.flags.blockSaid = 1; say(`  [路障] F${frame} t${block.typeId}@${block.posX >> 10} hp=${block.hp ?? block.health} → 停步清障`); }
        if (g.fg === 1) return -1;
        if (g.fg === 0 || g.fg === 2) {
          if (((PlayerActor as any).ammoCurrent[p.currentWeaponIndex] ?? 0) <= 0) return K.RELOAD;
          return K.FIRE;
        }
        return null;
      }
      st.flags.blockSaid = 0;
      // 爬梯态（reserved&2 / fg18-21）：方向键在梯上不推进，只能按 Up/Down 沿梯移动。
      // 方向由当前 phase 通过 st.flags.ladderDir 声明（1=上爬 / -1=下爬），默认下爬脱离。
      // ⚠️ 必须在脱困器之前 return：否则脱困器会在爬梯态发跳键把玩家甩下梯（已踩）。
      if ((p.reserved & 2) !== 0) {
        const dir = st.flags.ladderDir ?? -1;
        if (!st.flags.ladSaid) { st.flags.ladSaid = 1; say(`  [梯] F${frame} @(${g.x},${g.y}) → ${dir > 0 ? "上" : "下"}爬`); }
        return dir > 0 ? K.UP : K.DOWN;
      }
      st.flags.ladSaid = 0;

      // ── 统一脱困器 ────────────────────────────────────────────────────────
      // 卡死判据＝位置不变（不看速度：fg0/fg2 交替时 targetVelX=0，用速度判会漏，已踩）。
      // 两种障碍需要**不同**手段，故按计数在两模式间轮换（只用其一必在另一种前死循环，已踩）：
      //   跳模式＝probeVault/空中攀沿（24-39px 台阶、48-56px 墙沿）——⚠️ fg2 时跳跃输入聋
      //            （handleInputJump 对 fg2 只 setAction(0) 不起跳），故 fg2 先转 fg0 再跳；
      //   滚模式＝翻滚 fg23 低姿态（穿 32px 净空的唯一方式）。
      if (g.x !== st.flags.uX) { st.flags.uN = 0; st.flags.uX = g.x; st.flags.uSaid = 0; }
      const uN = (st.flags.uN = (st.flags.uN ?? 0) + 1);
      if (uN >= 8) {
        // noRoll：某些段（如顶层楼板）滚会按 Down 下穿梯孔掉层 → 只许跳
        const jumpMode = st.flags.noRoll ? true : Math.floor((uN - 8) / 30) % 2 === 0;
        if (!st.flags.uSaid) { st.flags.uSaid = 1; say(`  [脱困] F${frame} @(${g.x},${g.y}) fg${g.fg} → ${jumpMode ? "跳" : "滚"}模式`); }
        if (jumpMode) {
          if (g.fg === 1) return -1;  // ⚠️ 走路撞墙态必须先松键转 fg0，否则跳键不发、原地磨（已踩）
          if (g.fg === 0 || g.fg === 2) return facingE ? K.JUMPR : K.JUMPL;
          return null; // 空中：不干预
        }
        if (g.fg === 23) return -1;              // 滚中 release，一周期自停
        if (g.fg === 0 || g.fg === 1 || g.fg === 2) return K.DOWN;
        return null;
      }
    }

    // 战斗拦截：**伤害触发式**——平时推进优先，最近 80 帧内挨过打才反击。
    // 理由：不挡路的敌人（t5 炮台/t3 步兵）若无条件交战，会与推进互锁（已踩：x566 僵持 1000+ 帧）。
    // 另：贴身 <20px 打不中（子弹自枪口生成时已越过目标，实测 t5@-6px hp1 打 180 帧不掉）→ 先拉开。
    if (frame - (st.flags.hurtAt ?? -999) < 80 &&
        (g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7 || g.fg === 9 || g.fg === 5 || g.fg === 6)) {
      const e = nearbyEnemy(g);
      if (e) {
        const dx = (e.posX >> 10) - g.x;
        if (Math.abs(dx) >= 20) return fight(g, e);
      }
    }
    for (let h = 0; h < PHASES.length + 1; h++) {
      const ph = PHASES[st.phase]; if (!ph) return -1;
      const r = ph.fn(g);
      if (r === "next") { st.phase++; say(`  [phase] F${frame} → ${PHASES[st.phase]?.name ?? "END"} @(${g.x},${g.y})`); continue; }
      return r;
    }
    return -1;
  },
  expectStates: [10, 16], playingState: 10,
};
const res = await record(scn);
console.log(`statesSeen=[${res.statesSeen.join(",")}] final=${res.finalState} phase=${st.phase}(${PHASES[st.phase]?.name ?? "END"})`);
