/**
 * 通关脚本录制器 —— 场景/策略注册表。
 * 每个 scenario = 固定前缀（入关+导航）+ 反应式 policy（读内部状态逐帧决策）+ 自检必达状态。
 * 新增 beat-level 单元时在此加一条；`recorder/cli.ts <name>` 即可重生夹具并自检。
 */
import { LevelLoader } from "@red-devil/game1/src/LevelLoader.ts";
import { LevelScene as G2Scene } from "@red-devil/game2/src/LevelScene.ts";
import { PlayerActor as G2Player } from "@red-devil/game2/src/PlayerActor.ts";
import type { KF, PolicyFn, Scenario } from "./record.ts";

// keyCode（关卡态；见 GameScreen.keyCodeToAction / GameCanvas.keyToAction）
const K = { LEFT: 2, RIGHT: 5, UP: 1, DOWN: 6, FIRE: 48, SWITCH: 35, GRENADE: 49, RELOAD: 51 };

// ── game1 关卡3 通关 ────────────────────────────────────────────────────────
// 固定前缀：入关(save=3,3,1+Continue) + 导航宏（W=5 展开）。
const G1L3_ENTRY: KF[] = [
  { frame: 100, code: 6, down: true },
  { frame: 101, code: 6, down: false },
  { frame: 130, code: 48, down: true },
  { frame: 131, code: 48, down: false },
];
// 导航宏动作串（best-first/beam 搜出，送玩家到 boss 竞技场 col~72 hp9）。W=5 展开。
const G1L3_NAV = "FRRRRRRLVRRRRRRUGVRRVUUUUFLVRUUVUURRRRRRRVUU";
const G1_NAV_W = 5;
const G1_PLAY_START = 232;
function g1NavKeyframes(): KF[] {
  const kfs: KF[] = [];
  let f = G1_PLAY_START;
  for (const ch of G1L3_NAV) {
    switch (ch) {
      case "R": kfs.push({ frame: f, code: 5, down: true }); break;
      case "L": kfs.push({ frame: f, code: 2, down: true }); break;
      case "V": kfs.push({ frame: f, code: 1, down: true }, { frame: f + 1, code: 5, down: true }); break; // vault
      case "F": kfs.push({ frame: f, code: 48, down: true }); break;
      case "U": kfs.push({ frame: f, code: 1, down: true }); break;
      case "G": kfs.push({ frame: f, code: 49, down: true }); break;
      case "D": kfs.push({ frame: f, code: 6, down: true }); break;
      case "N": kfs.push({ frame: f, code: 5, down: false }); break;
    }
    f += G1_NAV_W;
  }
  return kfs;
}
const G1L3_POLICY_START = G1_PLAY_START + G1L3_NAV.length * G1_NAV_W + 1; // 453

function g1FindBoss(): any {
  const aa: any[] = (LevelLoader as any).activeActors ?? [];
  for (const a of aa) if (a && a.typeId === 8 && a.active) return a; // AtvVehicleBoss（关3 为普通 actor）
  return null;
}
function g1NearestBossMissilePx(screen: any, px: number): number | null {
  let bd = 1e9, found = false;
  for (let i = 0; i < screen.drawQueueCount; i++) {
    const a = screen.drawQueue[i];
    if (a && a.active && a.typeId === 21 && (a.velX ?? 0) < 0) { // boss 导弹左飞
      const d = (a.posX >> 10) - (px >> 10);
      if (d > -12 && d < bd) { bd = d; found = true; }
    }
  }
  return found ? bd : null;
}

// 打法：静止窗口开火(weapon0 换弹免费=无限弹)、蹲伏躲导弹、每波结算 boss 左冲刺时 leapleft(面左+起跳)腾空躲、
// 20 击穿→相机解锁→爬 col82 梯→col85 RescueNpc。参数为单进程网格搜索找出的通关组合。
const G1L3_CAMP = 72, G1L3_BACKOFF = 73, G1L3_DODGE = 56, G1L3_WINDUPSUB = 6;
const game1Level3Policy: PolicyFn = ({ screen }) => {
  const s = screen;
  const p = s.player;
  if (!p || s.state !== 10) return null; // 仅关卡内主玩法决策；过场/结算不发键
  const pcol = p.posX >> 14, prow = p.posY >> 14, ihc = p.inputHoldCount;
  const boss = g1FindBoss();
  if (s.scriptFlagL && boss) {
    const miss = g1NearestBossMissilePx(s, p.posX);
    const mag = p.magazineAmmo;
    const bcol = boss.posX >> 14;
    const reloading = p.actionId === 1 || p.actionId === 28;
    const dashActive = boss.phase === 3 || boss.targetVelX < -2048;
    const winding = boss.phase === 2 && (boss.subTimer ?? 0) >= G1L3_WINDUPSUB;
    if (dashActive || winding) {
      // leapleft：面左(按左)再起跳(UP→leap 64) 腾空躲左冲刺；面右起跳会跳进冲刺路径
      return p.facingLeft ? (ihc > 0 ? K.UP : -1) : K.LEFT;
    }
    if (pcol >= G1L3_BACKOFF) return K.LEFT; // 退开避免触碰宽 ATV
    if (miss != null && miss < G1L3_DODGE) return K.DOWN; // 蹲伏躲导弹
    if (reloading) return -1; // 换弹动画中，勿打断
    if (mag <= 0) return ihc > 1 ? K.RELOAD : -1; // 免费换弹→10；先 idle 蓄力
    if (boss.targetVelX !== 0 || bcol > 78) return -1; // boss 移动/入场→暂不开火
    if (pcol < G1L3_CAMP - 1) return K.RIGHT; // 靠回 camp 列
    return K.FIRE; // 静止 boss + 有弹→开火
  }
  if (s.scriptFlagL && !boss) return -1;
  // 相机解锁后：走到 col82 爬梯到 row8 平台→col85 RescueNpc 着地
  if ((p.stateFlags & 0x2000) !== 0) return prow > 8 ? K.UP : K.RIGHT; // 梯上
  if (pcol < 82) return K.RIGHT;
  if (prow > 8) return K.UP; // 到梯脚→爬
  return K.RIGHT;
};

// ── game2 LevelFailed(18) 通用策略：过开场→走右撞敌致死 ───────────────────────
// 目标：覆盖此前从未与原版对拍过的 LevelFailed(18) 结算屏（与 LevelClear 共用 GameCanvas.showResult
//   → elapsedSeconds 时钟驱动计时渲染，正好检验本 session 的时钟修复）。
// 机制（file:line 钉死）：save=0,0,1,N,0 走 Continue 跳关卡 N（GameCanvas:368 levelIndex=saveRecord[3]）→
//   开场 GOAL#0(type2) 触发 runCutsceneSceneN sub0→enterBriefing（关卡2 走简报，非 MissionDialog）；
//   结束简报回 Normal 后一路走右撞敌交叉火力→玩家死亡→LevelScene 判负→GameCanvas.showResult(false)
//   （:682 uiState=LevelFailed(18)）。
// 键映射（GameCanvas.keyToAction）：22=SoftRight(结束简报)/53=Fire(推进对话)/5=Right(走)。
// ⚠️ 只选**开场走 enterBriefing（非 MissionDialog）**的关：MissionDialog 的 drawWrappedLines 按宽度自动换行，
//    撞 shim 字体度量盲区（substringWidth 编造 len*6 vs 真 12/13px→换行断点不同）→ 结构性不可对拍（见 [[jvm-oracle]]）。
//    关卡2 开场＝enterBriefing（实测过场 sub1→MissionBrief→Normal，无 sub4 对话），与 game2-level(关0) 同为干净简报路径。
// ⚠️ InGame 内按 22 会重开简报（keyPressed :1047 陷阱）→ 只在 uiState===22 时按 22。
const game2FailWalkRightPolicy: PolicyFn = ({ screen }) => {
  const c: any = screen; // GameCanvas
  const ui = c.uiState;
  const sub = c.scene?.subState;
  if (ui === 22) return 22; // MissionBrief → SoftRight 结束简报
  if (ui !== 10) return -1; // LevelLoading/过场：idle
  if (sub === 4) return 53; // MissionDialog → Fire 推进对话（关卡2 不会走到）
  if (sub !== 0) return -1; // BossScript/Cutscene/Transition：等待
  return 5; // Normal → 走右撞敌交叉火力致死
};


// ── game2 关卡0 通关（LevelClear 16）────────────────────────────────────────
// goal #1 AABB[1450,548..1470,612] scene0 sub9 → GameCanvas.showResult(true)（LevelScene:395）**直达**、
// **无守卫**（b19=0，不必清波）。入场＝New Game（与已对拍的 game2-level 同一入口）。
// 路线 7 段（全部用游戏自身 tileAt 实测，详见 recorder/experiments/l0-route-probe.ts）：
//   出生(194,608) →[梯 x560]→ y528 平台 →[二段跳跨 x600-639 缺口]→ 柱顶 x672-703 →[落地板东行]
//   →[梯 x840-855 顶头 fg22 翻上]→ y464 层 →[x1118-1126 起跳二段越柱 x1152-1167]→ y432 层
//   →[贴墙 vault 上 y392]→[梯 x1448-1463 按 Down 下穿]→ y528 →[西缘掉落]→ goal 地板 → x1443 命中。
// 诚实链（不锁血）关键：① 矮目标须**蹲射**（站射子弹 y≈posY-26，t5 炮台 box T-18 打不到）；
//   ② 主动拾取 t7 回血；③ 血低时禁战斗全速冲刺；④ 挡在 goal 前的 t11(hp10,box 宽 64px 会钉住 posX)
//   须用**手雷**（平射对磨必输）。到达终点时血剩 2。
const K2 = { UP: 1, DOWN: 6, LEFT: 2, RIGHT: 5, FIRE: 53, RELOAD: 55, JUMPL: 49, JUMPR: 51, SOFTL: 21, SOFTR: 22, GRENADE: 35 };
interface L0Ctx { c: any; p: any; f: number; ui: number; sub: number; x: number; y: number; fg: number; hp: number }
type L0Phase = (g: L0Ctx) => number | null | "next";
const L0 = { phase: 0, lastHp: -1, flags: {} as Record<string, number> };
/** 每次录制前重置（record() 可在单进程内多次调用）。 */
function l0Reset(): void { L0.phase = 0; L0.lastHp = -1; L0.flags = {}; }
function l0Actors(): any[] { return ((G2Scene as any).activeActors ?? []) as any[]; }

function l0JumpSeq(g: L0Ctx, key: number, doubleAt: number, airKey: number | null, tag: string): number | null | "landed" {
  const j = L0.flags[`${tag}.j`] ?? 0;
  const air = g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17;
  if (j < 2 && !air) { L0.flags[`${tag}.j`] = j + 1; if (j === 0) L0.flags[`${tag}.n`] = 0; return key; }
  if (j < 2) L0.flags[`${tag}.j`] = 2;
  if (air) {
    if (g.fg === 14) {
      const n = (L0.flags[`${tag}.n`] = (L0.flags[`${tag}.n`] ?? 0) + 1);
      if (doubleAt > 0 && n === doubleAt && !L0.flags[`${tag}.d`]) { L0.flags[`${tag}.d`] = 1; return key; }
    }
    return airKey;
  }
  L0.flags[`${tag}.g`] = (L0.flags[`${tag}.g`] ?? 0) + 1;
  if ((L0.flags[`${tag}.n`] ?? 0) > 0 || L0.flags[`${tag}.g`] >= 3) return "landed";
  return null;
}
function l0ClearJump(t: string) { for (const k of ["j", "n", "d", "g"]) delete L0.flags[`${t}.${k}`]; }

/** 走到 x∈[lo,hi] 并站定（带惯性预判）。 */
function l0WalkTo(g: L0Ctx, lo: number, hi: number, tag: string): number | null | "arrived" {
  const stop = g.fg === 0 || g.fg === 2;
  if (stop && g.x >= lo && g.x <= hi) {
    L0.flags[tag] = (L0.flags[tag] ?? 0) + 1;
    return L0.flags[tag] >= 2 ? "arrived" : -1;
  }
  if (!stop) L0.flags[tag] = 0;
  if (g.fg === 1) { const i = g.x + (g.p.actionHighByte === 0 ? 8 : -8); if (i >= lo && i <= hi) return -1; }
  return g.x < ((lo + hi) >> 1) ? K2.RIGHT : K2.LEFT;
}

/** 主动威胁（会射击的敌人）：同层最近者。静态路障(11/13/17)不在此列——它们只在「卡住」时才需要清。 */
function l0NearbyEnemy(g: L0Ctx): any {
  let best: any = null, bd = 1e9;
  for (const a of l0Actors()) {
    // 打全部会射击的：1/3/4 步兵、5 炮台(发 type16 抛射,3 点重击)、11 移动机关炮、17 巡逻发射器
    if (!a || !a.isAlive?.() || ![1, 3, 4, 5, 11, 17].includes(a.typeId)) continue;
    const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
    if (Math.abs(dy) > 56 || Math.abs(dx) > 140) continue;   // dy 放宽：炮台常在异层轰炸
    // 只打**前方**（或贴身 40px 内）的：否则会为身后目标反复转身，卡住推进（已踩）
    const facingE = g.p.actionHighByte === 0;
    if (Math.abs(dx) > 40 && (facingE ? dx < 0 : dx > 0)) continue;
    if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = a; }
  }
  return best;
}
function l0Fight(g: L0Ctx, e: any): number {
  if (g.fg === 5 || g.fg === 6) return -1;
  if (g.fg === 1) return -1; // 走路中开火无效（handleInputFire 要站立态）→ 先松键停步
  const dx = (e.posX >> 10) - g.x, facingE = g.p.actionHighByte === 0;
  if (dx > 4 && !facingE) return K2.RIGHT;
  if (dx < -4 && facingE) return K2.LEFT;
  if (((G2Player as any).ammoCurrent[g.p.currentWeaponIndex] ?? 0) <= 0) return K2.RELOAD;
  // ⚠️ 站射子弹在 y≈posY-26（box T-2..B3），**矮目标打不到**：实测 t5 炮台 box T-18（占 y414-432），
  //    站射子弹 y404-409 从其头顶 5px 飞过，连打十余次 hp1 不掉。
  //    handleInputFire 按姿态选 fireSlot：fg0→1(站射) / fg2→2(蹲射，枪口更低) / 按 Up→0(垂直上射)。
  //    故矮目标（boxTop > -24）先按 Down 蹲下，再开火。
  const low = (e.boxTop ?? -32) > -24;
  if (low && g.fg !== 2) return K2.DOWN;   // 蹲下取低弹道
  return K2.FIRE;
}


/** 航点：走到 x 目标；done 判定到达。 */
function l0Wp(g: L0Ctx, tx: number, tag: string): number {
  return g.x < tx ? K2.RIGHT : K2.LEFT;
}
const L0_PHASES: { name: string; fn: L0Phase }[] = [
  // 关卡0（New Game 入场）：goal #1 AABB[1450,548..1470,612] scene0 sub9 → showResult(true) 直达、**无守卫**。
  // 地形（tileAt 实测）：y608 地板贯通；x672-703 柱(y528-607,80px)挡路 → 须走 y528 平台层绕过；
  // 梯 x560(y536-607) 是上行入口；开关 #2 AABB[902,507..922,527] → 传送 tile(77,38)=(1232,608)。
  // P0：地板东行到梯 x560
  { name: "toLad", fn: (g) => {
    L0.flags.ladderDir = 1;
    if (g.x >= 556 && g.x <= 570) return "next";
    return g.x < 556 ? K2.RIGHT : K2.LEFT;
  } },
  // P1：抓梯上爬 → 站上 y528 平台（x560-599）
  { name: "upLad", fn: (g) => { L0.flags.ladderDir = 1; L0.flags.noCombat = 1; return g.y <= 532 ? "next" : K2.UP; } },
  // P2：y528 平台层东行（跨 x600-631 缺口、过柱顶 x672-703）到 x704-727
  { name: "eastDeck", fn: (g) => {
    L0.flags.noCombat = 1;
    if (g.x >= 700 && g.y <= 540) { L0.flags.noCombat = 0; return "next"; }                    // 已过缺口且仍在平台层
    if (g.y >= 600) { void (`  [eastDeck] F${g.f} 掉回地板 @(${g.x},${g.y}) → 重来`); L0.phase = 0; l0ClearJump("gap"); L0.flags.gapDone = 0; delete L0.flags.edTakeoff; return -1; }
    if (g.x > 604) L0.flags.gapDone = 1;   // ⚠️ 用位置判「已过缺口」，别依赖 jumpSeq 的落地信号：
                                            //    落地瞬间若受击(fg5)会错过该信号，walkTo 便把玩家又往西带下平台（已踩）
    if (!L0.flags.gapDone) {
      const w = l0WalkTo(g, 588, 598, "ed");                          // 走到缺口西沿站定
      if (w !== "arrived") return w;
      if (L0.flags.edTakeoff === undefined) L0.flags.edTakeoff = g.x;
      const r = l0JumpSeq(g, K2.JUMPR, 2, K2.RIGHT, "gap");             // 二段跳（漂移 5px/f）跨 41px 缺口
      if (r === "landed") { L0.flags.gapDone = 1; l0ClearJump("gap"); return -1; }
      return r;
    }
    return K2.RIGHT;                                                  // 落到 x640 平台后走过柱顶（y528 齐平）
  } },
  // P3：地板东行至梯 x840-855（其东 x864-895 柱高 112px 不可越）
  { name: "toLad2", fn: (g) => {
    L0.flags.ladderDir = 1; L0.flags.noCombat = 1;
    if (g.x >= 846 && g.x <= 858 && g.y <= 580) return "next";
    return g.x < 846 ? K2.RIGHT : K2.LEFT;
  } },
  // P4：抓梯上爬 → 顶头 y464 平台 → fg22 翻上，站 y464 层
  { name: "upLad2", fn: (g) => { L0.flags.ladderDir = 1; L0.flags.noCombat = 1; return g.y <= 470 ? "next" : K2.UP; } },
  // P5：y464 层东行（attr2 平台与实心柱顶齐平，一路连通）到 x1160-1167 缺口西沿
  // P5：y464 层东行到 x1118-1126 站定，二段跳越过柱 x1152-1167（顶 y424，需 40px；二段 46px 够）
  //     ⚠️ 起跳点必须离柱 ≥26px：贴墙起跳 probeVault 返回 type5 会**禁二段**（实测 x1142 起跳只有 23px 且零漂移）
  { name: "east464", fn: (g) => {
    // 只在**跳跃/空中**禁战斗（受击转身会掉下平台）；站定时允许还击，否则高层会被炮台磨死（实测）
    L0.flags.noCombat = (g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17) ? 1 : 0;
    if (g.y >= 560) return "next";                       // 已越柱并掉落到地板
    // ⚠️ 锁存「已越柱」：只要到过 x≥1150 就永不再回头走。walkTo 的目标区在柱西侧，
    //    不锁存的话越柱成功后它会立刻把玩家往西带回去（同类 bug 已第三次出现）。
    if (g.x >= 1150) L0.flags.overPillar = 1;
    // 柱顶继续东行到 y432 层的梯 x1448-1463（y408-479），按 Down 下穿（snapToLedge(1) 探 feet+10px 抓 attr4）
    // → 沿梯降到 y479 → 自由落体到 goal 地板（x1280-1471 段，y480-607 全空）
    if (L0.flags.overPillar) {
      L0.flags.ladderDir = -1;
      L0.flags.noCombat = 1;   // 越柱后的高层(y392/y432)段全程禁战斗：那里的 t5/t3 多为异层或矮目标，
                               // 停下交战既打不中又延长暴露；全速通过失血更少（实测）

      if (g.y >= 560) return "next";
      // 最短下降：柱顶东行跨缺口到 y432 层(x1232-1367)，走到其西缘 x1280 掉落 → y528 平台(x1280-1311)
      // → 再走西缘掉到 goal 地板段(x1280-1471)。比东行到梯 x1448 再折返少走 ~250px，
      // 少挨炮台(t5 发 3 点抛射)十余次打击——诚实链的生死差别就在这段停留时长。
      // ⚠️ 柱顶(y≈400)东侧是缺口 x1168-1231(64px)，走过去会掉到 y528 的 x1152-1247——
      //    那是柱 x1248-1279(88px) 的**西**侧＝死路。必须在柱顶东缘二段跳过缺口，落 y432 层 x1232+。
      if (g.y <= 440 && g.x >= 1140 && g.x < 1232 && !L0.flags.gapOK) {
        L0.flags.noCombat = 1;
        const rg = l0JumpSeq(g, K2.JUMPR, 1, K2.RIGHT, "gp");
        if (rg === "landed") { l0ClearJump("gp"); return -1; }
        return rg;
      }
      if (g.x >= 1232) L0.flags.gapOK = 1;
      // ⚠️ 曾在此加「后退 26px 再二段跳」上 y392——**反而破坏了链**：实测原版靠**贴墙 vault**
      //    （fg17→fg35，probeVault type2/3 把玩家抛上 y387）过这一段。
      //    **vault 要贴墙、二段要离墙 ≥26px，两者条件相反**——把玩家拉远就两头落空。已删除，勿再加。
      if (g.y >= 500) { L0.flags.noCombat = 1; L0.flags.rushWest = 1; return K2.LEFT; }
      if (g.x >= 1448 && g.x <= 1462) return K2.DOWN;        // y432 层梯 x1448-1463：按 Down 下穿
      return g.x < 1448 ? K2.RIGHT : K2.LEFT;
    }
    const w = l0WalkTo(g, 1118, 1126, "e4");
    if (w !== "arrived") return w;
    const r = l0JumpSeq(g, K2.JUMPR, 1, K2.RIGHT, "e4j");
    if (r === "landed") { l0ClearJump("e4j"); void (`  [east464] F${g.f} 越柱失败 落@(${g.x},${g.y}) → 重试`); return -1; }
    return r;
  } },
  // P6：落 goal 地板段（x1280-1471）后东行进 goal AABB[1450,548..1470,612]（玩家 y608 身体 y573-608 相交 ✓）
  { name: "toGoal", fn: (g) => {
    // 最后一段：goal 地板 x1280-1471 冲刺。禁战斗、不绕路拾取——血低时停下交战只会延长暴露，
    // 全速东行 ~110px（约 14 帧）反而更可能活到触发点。
    L0.flags.noCombat = 1; L0.flags.rushWest = 0;
    if (g.x >= 1440) { void (`  [goal 区] F${g.f} @(${g.x},${g.y})`); return "next"; }
    return K2.RIGHT;
  } },
  { name: "hold", fn: () => -1 },
];

const game2Level0Policy: PolicyFn = ({ screen, frame }) => {
  const c: any = screen;
  const p: any = c.player;
  const g: L0Ctx = {
    c, p, f: frame, ui: c.uiState, sub: c.scene?.subState ?? -1,
    x: p ? p.posX >> 10 : -1, y: p ? p.posY >> 10 : -1,
    fg: p ? p.frameGroupIndex : -1, hp: p ? p.health : -1,
  };
  if (p && L0.lastHp >= 0 && g.hp < L0.lastHp) L0.flags.hurtAt = frame;
  if (p) L0.lastHp = g.hp;
    if (p && (p as any).switchPending) L0.flags.armed = 1;
    if (g.ui === 22) return K2.SOFTR;
    if (g.ui !== 10) return -1;
    if (g.sub === 4) return K2.FIRE;
    if (g.sub !== 0 && g.sub !== 5) return null;
    if (L0.flags.dead) return -1;
    // 路障清除：t11/t13/t17 未摧毁时（fg 1-3，成残骸后 fg=4/layer=10/box 归零）会把玩家 posX
    // 钉在其边缘（PlayerActor:993-1001）→ 前方 48px 内有活路障就停步开火，否则照常推进。
    // ⚠️ 判据必须是「路障是否仍挡路」，不能用「玩家是否移动」——后者会与「停步开火」互锁（已踩）。
    if (p) {
      const facingE = p.actionHighByte === 0;
      const block = l0Actors().find((a: any) => {
        if (!a || !a.isAlive?.() || ![11, 13, 17].includes(a.typeId)) return false;
        if (a.frameGroupIndex >= 4 || a.frameGroupIndex <= 0) return false; // 已成残骸/未激活
        const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
        if (Math.abs(dy) > 40) return false;
        return facingE ? dx > 0 && dx < 48 : dx < 0 && dx > -48;
      });
      // ⚠️ 仅当**确实挡住**（位置不变 ≥6 帧）才停步清障：某些机关(t17 巡逻发射器)在附近但不挡路，
      //    无条件停步会与推进死锁（已踩：t17@592 停 2000+ 帧且打不中）。
      const blkStuck = g.x === L0.flags.bX ? (L0.flags.bN = (L0.flags.bN ?? 0) + 1) : (L0.flags.bX = g.x, L0.flags.bN = 0);
      if (block && (L0.flags.bN ?? 0) >= 6) {
        if (!L0.flags.blockSaid) { L0.flags.blockSaid = 1; void (`  [路障] F${frame} t${block.typeId}@${block.posX >> 10} hp=${block.hp ?? block.health} → 停步清障`); }
        if (g.fg === 1) return -1;
        if (g.fg === 0 || g.fg === 2) {
          // 高血路障（t11 移动机关炮 hp10，挡在 goal 前且会对射）优先用手雷：平射逐发磨它，
          // 血少时对射必输（实测到达时仅 5 血，被 10 血的它磨死在 x1374，距 goal 触发点差 69px）。
          const bhp = block.hp ?? block.health ?? 0;
          if (bhp > 3 && ((G2Player as any).ammoCurrent[2] ?? 0) > 0) return K2.GRENADE;
          if (((G2Player as any).ammoCurrent[p.currentWeaponIndex] ?? 0) <= 0) return K2.RELOAD;
          return K2.FIRE;
        }
        return null;
      }
      L0.flags.blockSaid = 0;
      // 爬梯态（reserved&2 / fg18-21）：方向键在梯上不推进，只能按 Up/Down 沿梯移动。
      // 方向由当前 phase 通过 L0.flags.ladderDir 声明（1=上爬 / -1=下爬），默认下爬脱离。
      // ⚠️ 必须在脱困器之前 return：否则脱困器会在爬梯态发跳键把玩家甩下梯（已踩）。
      if ((p.reserved & 2) !== 0) {
        const dir = L0.flags.ladderDir ?? -1;
        if (!L0.flags.ladSaid) { L0.flags.ladSaid = 1; void (`  [梯] F${frame} @(${g.x},${g.y}) → ${dir > 0 ? "上" : "下"}爬`); }
        return dir > 0 ? K2.UP : K2.DOWN;
      }
      L0.flags.ladSaid = 0;

      // ── 统一脱困器 ────────────────────────────────────────────────────────
      // 卡死判据＝位置不变（不看速度：fg0/fg2 交替时 targetVelX=0，用速度判会漏，已踩）。
      // 两种障碍需要**不同**手段，故按计数在两模式间轮换（只用其一必在另一种前死循环，已踩）：
      //   跳模式＝probeVault/空中攀沿（24-39px 台阶、48-56px 墙沿）——⚠️ fg2 时跳跃输入聋
      //            （handleInputJump 对 fg2 只 setAction(0) 不起跳），故 fg2 先转 fg0 再跳；
      //   滚模式＝翻滚 fg23 低姿态（穿 32px 净空的唯一方式）。
      // ⚠️ 判据必须容忍 ±8px 抖动：受击(fg5/6)会把玩家在 x1398↔1406 之间推来推去，
      //    用「位置严格相等」会让计数不断归零 → 脱困器迟迟不触发 vault → 在原地被磨掉 6 血（实测）。
      if (Math.abs(g.x - (L0.flags.uX ?? -999)) > 8) { L0.flags.uN = 0; L0.flags.uX = g.x; L0.flags.uSaid = 0; }
      const uN = (L0.flags.uN = (L0.flags.uN ?? 0) + 1);
      if (uN >= 8) {
        // noRoll：某些段（如顶层楼板）滚会按 Down 下穿梯孔掉层 → 只许跳
        const jumpMode = L0.flags.noRoll ? true : Math.floor((uN - 8) / 30) % 2 === 0;
        if (!L0.flags.uSaid) { L0.flags.uSaid = 1; void (`  [脱困] F${frame} @(${g.x},${g.y}) fg${g.fg} → ${jumpMode ? "跳" : "滚"}模式`); }
        if (jumpMode) {
          if (g.fg === 1) return -1;  // ⚠️ 走路撞墙态必须先松键转 fg0，否则跳键不发、原地磨（已踩）
          // ⚠️ 必须走 jumpSeq 并带二段（doubleAt=2）：单跳只有 23px，24-46px 的障碍全过不去；
          //    二段 46px + 5px/f 漂移才能越柱。此前 doubleAt=0 是「脱困器从不二段」的真 bug。
          const rj = l0JumpSeq(g, facingE ? K2.JUMPR : K2.JUMPL, 1, facingE ? K2.RIGHT : K2.LEFT, "un");
          if (rj === "landed") { l0ClearJump("un"); return -1; }
          return rj;
        }
        if (g.fg === 23) return -1;              // 滚中 release，一周期自停
        if (g.fg === 0 || g.fg === 1 || g.fg === 2) return K2.DOWN;
        return null;
      }
    }

    // 战斗拦截：**伤害触发式**——平时推进优先，最近 80 帧内挨过打才反击。
    // 理由：不挡路的敌人（t5 炮台/t3 步兵）若无条件交战，会与推进互锁（已踩：x566 僵持 1000+ 帧）。
    // 另：贴身 <20px 打不中（子弹自枪口生成时已越过目标，实测 t5@-6px hp1 打 180 帧不掉）→ 先拉开。
    // noCombat：窄平台/跨缺口段禁用交战——受击后转身会直接走下平台（已踩：F318 落 x648 后转西掉落）
    // 主动拾取回血物 t7（关卡0 在 x1172/1222/1296 各放一个）：血低于 6 时绕过去捡。
    // 设计者布置的补给是诚实链的一部分——实测自动碰到时能回满，主动捡可续命过高层炮台区。
    // ⚠️ rushWest 段曾抑制拾取，结果把**顺路**的 t7@(1296,528) 跳过了 → 到 goal 地板只剩 5 血，
    //    打不过守在 x1402 的 t11 移动机关炮(hp10，box 宽 64px，会钉住 posX)。顺路补给必须捡。
    if (p && g.hp <= 9 && (g.fg === 0 || g.fg === 1 || g.fg === 2)) {
      let hp7: any = null, bd = 1e9;
      for (const a of l0Actors()) {
        if (!a || !a.alive || a.typeId !== 7) continue;
        const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
        if (Math.abs(dy) > 20 || Math.abs(dx) > 130) continue;
        if (Math.abs(dx) < bd) { bd = Math.abs(dx); hp7 = a; }
      }
      if (hp7) {
        const dx = (hp7.posX >> 10) - g.x;
        if (Math.abs(dx) > 6) return dx > 0 ? K2.RIGHT : K2.LEFT;
      }
    }
    // 地板段主动清怪（前方同层有敌就打完再走）；窄平台/爬梯段由 phase 置 noCombat 跳过。
    // 之所以不用「伤害触发式」：诚实链下等挨打再反击已经来不及（实测 x470 连掉 4 血）。
    if (!L0.flags.noCombat &&
        (g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7 || g.fg === 9 || g.fg === 5 || g.fg === 6)) {
      const e = l0NearbyEnemy(g);
      if (e) {
        const dx = (e.posX >> 10) - g.x;
        // ⚠️ 曾在贴身(|dx|<20)时「先后退再打」——**造成震荡**：phase 要东、战斗要西，互相拉扯，
        //    玩家一路倒退到 x1001 卡死。t5 是固定炮台且不会钉住玩家（只有 t11/t13/t17 会），
        //    直接推进挨一两下更划算。已删除，勿再加。
        if (Math.abs(dx) >= 20) return l0Fight(g, e);
      }
    }
    for (let h = 0; h < L0_PHASES.length + 1; h++) {
      const ph = L0_PHASES[L0.phase]; if (!ph) return -1;
      const r = ph.fn(g);
      if (r === "next") { L0.phase++; void (`  [phase] F${frame} → ${L0_PHASES[L0.phase]?.name ?? "END"} @(${g.x},${g.y})`); continue; }
      return r;
    }
  return -1;
};

// 保留原回放的完整输入。结算后只在按下/松开时发键，避免逐帧重复录入。
// 两代 keyReleased 都不区分键码，录制器统一用 -1 表示松键。
type TimedKey = [frame: number, code: number, hold?: number];
function afterResult(policy: PolicyFn, ...keys: [TimedKey, ...TimedKey[]]): PolicyFn {
  const inputs = new Map<number, number>();
  for (const [frame, code, hold = 1] of keys) {
    inputs.set(frame, code);
    inputs.set(frame + hold, -1);
  }
  return (ctx) => ctx.frame < keys[0][0] ? policy(ctx) : inputs.get(ctx.frame) ?? null;
}

// 任务四通关后直接打任务五，保留同一局的随机数序列。与从任务五存档启动的节奏不同。
function g1ContinueThroughLevel4(): TimedKey[] {
  const keys: TimedKey[] = [];
  for (let frame = 1009; frame <= 1613; frame += 4) keys.push([frame, K.GRENADE]);
  return keys;
}

// 任务六的路线按单关回放帧编号。连续通关时首个可操作帧从 F230 移到 F1784。
// 各次按键持续到下一事件，-1 松键。最后一次点按确认任务六结算。
const G1L5_ROUTE: Record<number, number> = {
  230: 5, 249: 1, 251: 5, 266: 1, 268: 5, 278: 1, 296: 2, 311: 1, 313: 2, 323: 1, 325: 2,
  354: 1, 372: 2, 381: 5, 392: 1, 394: 5, 401: 1, 406: 5, 413: 1, 435: 2, 438: 6, 439: -1,
  440: 6, 441: 2, 462: 6, 463: -1, 464: 6, 465: 2, 479: 6, 480: -1, 481: 6, 482: 2, 505: -1,
  506: 1, 508: 2, 524: 1, 551: 5, 565: -1, 571: 5, 574: 1, 576: 5, 592: 1, 594: 5, 608: 1,
  610: 5, 632: 1, 649: 5, 654: 1, 656: 5, 672: -1, 673: 1, 675: 5, 699: 1, 701: 5, 705: 1,
  707: 5, 734: 1, 770: 5, 771: -1,
};
const g1ThroughLevel4 = afterResult(game1Level3Policy, [900, K.RIGHT], ...g1ContinueThroughLevel4(), [1680, K.RIGHT]);

export const SCENARIOS: Record<string, Scenario> = {
  "game2-beat-level0": {
    name: "game2-beat-level0",
    game: 2,
    saveCsv: "0,0,1,0,0",
    seed: 54321,
    frames: 1060,
    fixed: [
      { frame: 100, code: 53, down: true }, { frame: 101, code: 53, down: false }, // 菜单→新游戏
      { frame: 130, code: 22, down: true }, { frame: 131, code: 22, down: false }, // 跳过开场过场
    ],
    policyStart: 133,
    policy: afterResult(
      (ctx) => { if (ctx.frame === 133) l0Reset(); return game2Level0Policy(ctx); },
      [900, K2.SOFTR], [935, K2.SOFTR], [950, K2.RIGHT, 10], // 关闭结算和任务二简报，向右走
      [970, K2.SOFTL], [975, K2.DOWN], [980, K2.DOWN], [985, K2.FIRE], // 暂停 → 继续游戏（读刚更新的进度）
      [1020, K2.SOFTR], [1035, K2.RIGHT, 10],
    ),
    expectStates: [10, 16, 2, 22, 4],
    playingState: 10,
  },
  "game2-fail-level2": {
    name: "game2-fail-level2",
    game: 2,
    saveCsv: "0,0,1,2,0", // [关,继续数,声音,进度=2,储备弹]；Continue→跳关卡2
    seed: 54321,
    frames: 740,
    fixed: [
      { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false }, // Down：菜单选 Continue
      { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false }, // Fire：确定 Continue→跳关
    ],
    policyStart: 108,
    policy: afterResult(
      game2FailWalkRightPolicy,
      [420, K2.FIRE], [450, K2.SOFTR], [465, K2.RIGHT, 155], // 失败 → 继续，结束简报后向右走至再次阵亡
      [660, K2.DOWN], [665, K2.FIRE], [670, K2.DOWN], [675, K2.FIRE], // 失败 → 菜单 → 继续游戏
      [710, K2.SOFTR], [725, K2.RIGHT, 10],
    ),
    expectStates: [10, 18, 2, 22, 4],
    playingState: 10,
  },
  "game1-beat-level3": {
    name: "game1-beat-level3",
    game: 1,
    saveCsv: "3,3,1",
    seed: 12345,
    frames: 2464,
    fixed: [...G1L3_ENTRY, ...g1NavKeyframes()],
    policyStart: G1L3_POLICY_START,
    policy: (ctx) => ctx.frame < 1784 ? g1ThroughLevel4(ctx) : G1L5_ROUTE[ctx.frame - 1554] ?? null,
    expectStates: [10, 19, 16, 2, 22, 20],
    playingState: 10,
  },
};

export const FIXTURE_HEADER: Record<string, string> = {
  "game2-beat-level0":
    "game2 关卡0 完整通关：New Game → 跳伞开场 → 7 段路线抵达 goal → LevelClear(16) → 任务二 → 暂停菜单继续 → 任务二\n" +
    "\n" +
    "**game2 首次覆盖 LevelClear(16)**（此前 game2 只对拍过 LevelFailed(18)）。见 coverage/game2-beat-level0.cover。\n" +
    "选关卡0＝其 goal(scene0 sub9) **直达 showResult(true)** 且 **无守卫**(b19=0)，入场与已对拍的 game2-level 同一入口。\n" +
    "诚实链（不锁血）：矮目标蹲射 / 主动拾 t7 回血 / 血低禁战斗冲刺 / 对 goal 前的 t11(hp10) 用手雷；抵达时血剩 2。\n" +
    "由 packages/behavior-net/recorder 从源码可重生：`node --experimental-transform-types packages/behavior-net/recorder/cli.ts game2-beat-level0 --out <path>`。\n" +
    "路线与机制 file:line 钉死于 docs/jvm-oracle-保真审计.md；探针见 recorder/experiments/l0-route-probe.ts。\n" +
    "跑法：packages/jvm-oracle/diff.sh --script regress/game2-beat-level0.txt 2",
  "game2-fail-level2":
    "game2 关卡2 LevelFailed(18)：Continue → 阵亡 → 失败屏继续 → 再次阵亡 → 菜单继续 → 重回任务三\n" +
    "\n" +
    "覆盖此前从未与原版对拍过的 **LevelFailed(18) 结算渲染**（与 LevelClear 共用 GameCanvas.showResult→elapsedSeconds 时钟驱动计时）。见 coverage/game2-fail-level2.cover。\n" +
    "选关卡2＝其开场走 enterBriefing（非 MissionDialog），避开 drawWrappedLines 字体度量盲区（见 [[jvm-oracle]]）。\n" +
    "由 packages/behavior-net/recorder 从源码可重生：`node --experimental-transform-types packages/behavior-net/recorder/cli.ts game2-fail-level2 --out <path>`。\n" +
    "跑法：packages/jvm-oracle/diff.sh --script regress/game2-fail-level2.txt 2",
  "game1-beat-level3":
    "game1 任务四、五、六连续通关：打穿 9 波相机锁 boss(AtvVehicleBoss) → 爬梯到 RescueNpc → 五波自动卷屏 → 任务六三次过场 → 任务七\n" +
    "\n" +
    "覆盖此前从未与原版对拍过的**结算/通关渲染**（含时钟驱动的耗时显示）。见 coverage/game1-beat-level3.cover。\n" +
    "由 packages/behavior-net/recorder 从源码可重生：`node --experimental-transform-types packages/behavior-net/recorder/cli.ts game1-beat-level3 --out <path>`。\n" +
    "打法/机制全部 file:line 钉死于 docs/jvm-oracle-保真审计.md「ultracode 续（2026-07-18 收官）」。\n" +
    "跑法：packages/jvm-oracle/diff.sh --script regress/game1-beat-level3.txt 1",
};
