/**
 * ⭐ 实验记录（2026-08-16 session）：game2 **关卡0** → LevelClear(16) —— **首次在 record() 世界走到 uiState=16**。
 *
 * 结果：`--god --nocombat` 下 F703 抵达 (1443,608) 触发 goal → scene0 sub9 → showResult(true)
 *       → `statesSeen=[1,2,3,4,10,16,20,22] final=16` ✅（可复现）。
 *       诚实链（去 godmode）**未通**：卡点见文末。
 *
 * 为什么是关卡0（六关侦察后改选，见 l-recon-levels.ts）：
 *   goal #1 AABB[1450,548..1470,612] scene0 sub9 → showResult(true) **直达**（LevelScene:395）、
 *   **无守卫**（b19=0，不必清波）；出生 (194,608) 与 goal 同在 y608 一线。
 *   入场＝New Game（F100 Fire / F130 SoftRight），即 oracle 已对拍的 game2-level 场景同一入口。
 *
 * 路线（全部 tileAt 实测，7 段）：
 *   出生(194,608) →[梯 x560,y536-607]→ y528 平台 →[二段跳跨 x600-639 缺口]→ 柱顶 x672-703
 *   →[落地板东行]→[梯 x840-855 顶头 fg22 翻上]→ y464 层 →[x1118-1126 起跳，二段越柱 x1152-1167]
 *   → y432 层 →[东行至梯 x1448-1463 按 Down 下穿]→ y528 平台 →[西缘 x1344 掉落]→ goal 地板 → x1443 命中
 *
 * 本轮踩到并已就地 ⚠️ 标注的坑（对后续关卡同样适用）：
 *   ① **脱困器跳模式此前 doubleAt=0＝从不二段**（只有 23px），24-46px 障碍全过不去——这可能也是
 *      L1/L4 早前判「不可达」的部分原因，值得回头复核；
 *   ② **贴墙起跳 probeVault 返 type5 → 禁二段**：x1142 起跳只有 23px 且零漂移，退到 x1118-1126（离墙≥26px）才成；
 *   ③ **walkTo 在目标达成后会把玩家带回头**（同类 bug 三次出现）→ 关键节点必须用位置**锁存**；
 *   ④ 跳跃落地瞬间若受击(fg5)会**错过 jumpSeq 的 landed 信号** → 用位置判据而非落地信号；
 *   ⑤ 窄平台/爬梯段必须 noCombat：受击转身会直接走下平台。
 *
 * 🔴 诚实链卡点（如实）：沿途 t5 炮台发 type16 抛射（**3 点重击**），路径上的 t5@(1332,432) hp1 本可一枪清掉，
 *   但与玩家**异层**（dy=32）——game2 按姿态选平/蹲/上/下射，本控制器只会平射，故打不到，
 *   在 y432/y528 段被磨死（最好成绩：血从 10 掉到 0，死于 F586-656 之间）。
 *   下一步＝给战斗层加**异层射击**（按 dy 选上/下射姿态）或走位规避；血量拾取 t7 已在起作用（实测回满过一次）。
 *
 * 用法：node --experimental-transform-types packages/behavior-net/recorder/experiments/l0-route-probe.ts \
 *         --frames 3000 --god --nocombat --e4d 1        # ← 复现 final=16
 *       去掉 --god --nocombat 即诚实链（当前 final=18）。
 * ── 诚实链进展（2026-08-16 本轮末）────────────────────────────────────────────
 * 去 godmode 后**稳定推进到 goal 地板 x1342-1356**，距触发点 x1443 差 ~90px 血耗尽（final=18）。
 * 相比本轮初的「死在 x1094」已前进 ~260px。三条使之成立的机制发现：
 *   ⭐ **矮目标必须蹲射**：`handleInputFire` 按姿态选 fireSlot（fg0→1 站射 / fg2→2 蹲射 / 按 **Up**→0 垂直上射
 *      / fg25→3 斜下射）。实测站射子弹 box[T-2,B3] 落在 y≈posY-26，而 t5 炮台 box[T-18,B0] 只占 posY-18..posY
 *      → **子弹从其头顶 5-8px 飞过**，连打十余次 hp1 不掉。蹲下(fg2)取低弹道才打得中。
 *   ⭐ 主动拾取 t7 回血（关卡0 在 x1172/1222/1296 各一个）——实测能从 4 血回到 9，是过高层炮台区的关键。
 *   ⭐ 血低时**禁战斗全速冲刺**优于停下交战：每次受击硬直都在延长暴露。
 * 剩余失血大头：y392 层 x1406 处（8px 台阶贴脸 → probeVault type5 禁二段且零漂移 → 原地磨，连掉 6 血）。
 * 下一步＝解决 x1406 卡点（拉开 ≥26px 再跳，或换路线绕过 y392 层），预计即可打通诚实链。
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
function fight(g: C, e: any): number {
  if (g.fg === 5 || g.fg === 6) return -1;
  if (g.fg === 1) return -1; // 走路中开火无效（handleInputFire 要站立态）→ 先松键停步
  const dx = (e.posX >> 10) - g.x, facingE = g.p.actionHighByte === 0;
  if (dx > 4 && !facingE) return K.RIGHT;
  if (dx < -4 && facingE) return K.LEFT;
  if (((PlayerActor as any).ammoCurrent[g.p.currentWeaponIndex] ?? 0) <= 0) return K.RELOAD;
  // ⚠️ 站射子弹在 y≈posY-26（box T-2..B3），**矮目标打不到**：实测 t5 炮台 box T-18（占 y414-432），
  //    站射子弹 y404-409 从其头顶 5px 飞过，连打十余次 hp1 不掉。
  //    handleInputFire 按姿态选 fireSlot：fg0→1(站射) / fg2→2(蹲射，枪口更低) / 按 Up→0(垂直上射)。
  //    故矮目标（boxTop > -24）先按 Down 蹲下，再开火。
  const low = (e.boxTop ?? -32) > -24;
  if (low && g.fg !== 2) return K.DOWN;   // 蹲下取低弹道
  return K.FIRE;
}

type PhaseFn = (g: C) => number | null | "next";
/** 航点：走到 x 目标；done 判定到达。 */
function wp(g: C, tx: number, tag: string): number {
  return g.x < tx ? K.RIGHT : K.LEFT;
}
const PHASES: { name: string; fn: PhaseFn }[] = [
  // 关卡0（New Game 入场）：goal #1 AABB[1450,548..1470,612] scene0 sub9 → showResult(true) 直达、**无守卫**。
  // 地形（tileAt 实测）：y608 地板贯通；x672-703 柱(y528-607,80px)挡路 → 须走 y528 平台层绕过；
  // 梯 x560(y536-607) 是上行入口；开关 #2 AABB[902,507..922,527] → 传送 tile(77,38)=(1232,608)。
  // P0：地板东行到梯 x560
  { name: "toLad", fn: (g) => {
    st.flags.ladderDir = 1;
    if (g.x >= 556 && g.x <= 570) return "next";
    return g.x < 556 ? K.RIGHT : K.LEFT;
  } },
  // P1：抓梯上爬 → 站上 y528 平台（x560-599）
  { name: "upLad", fn: (g) => { st.flags.ladderDir = 1; st.flags.noCombat = 1; return g.y <= 532 ? "next" : K.UP; } },
  // P2：y528 平台层东行（跨 x600-631 缺口、过柱顶 x672-703）到 x704-727
  { name: "eastDeck", fn: (g) => {
    st.flags.noCombat = 1;
    if (g.x >= 700 && g.y <= 540) { st.flags.noCombat = 0; return "next"; }                    // 已过缺口且仍在平台层
    if (g.y >= 600) { say(`  [eastDeck] F${g.f} 掉回地板 @(${g.x},${g.y}) → 重来`); st.phase = 0; clearJump("gap"); st.flags.gapDone = 0; delete st.flags.edTakeoff; return -1; }
    if (g.x > 604) st.flags.gapDone = 1;   // ⚠️ 用位置判「已过缺口」，别依赖 jumpSeq 的落地信号：
                                            //    落地瞬间若受击(fg5)会错过该信号，walkTo 便把玩家又往西带下平台（已踩）
    if (!st.flags.gapDone) {
      const w = walkTo(g, argNum("--edx0", 588), argNum("--edx1", 598), "ed");                          // 走到缺口西沿站定
      if (w !== "arrived") return w;
      if (st.flags.edTakeoff === undefined) st.flags.edTakeoff = g.x;
      const r = jumpSeq(g, K.JUMPR, argNum("--edd", 2), K.RIGHT, "gap");             // 二段跳（漂移 5px/f）跨 41px 缺口
      if (r === "landed") { st.flags.gapDone = 1; clearJump("gap"); return -1; }
      return r;
    }
    return K.RIGHT;                                                  // 落到 x640 平台后走过柱顶（y528 齐平）
  } },
  // P3：地板东行至梯 x840-855（其东 x864-895 柱高 112px 不可越）
  { name: "toLad2", fn: (g) => {
    st.flags.ladderDir = 1; st.flags.noCombat = 1;
    if (g.x >= 846 && g.x <= 858 && g.y <= 580) return "next";
    return g.x < 846 ? K.RIGHT : K.LEFT;
  } },
  // P4：抓梯上爬 → 顶头 y464 平台 → fg22 翻上，站 y464 层
  { name: "upLad2", fn: (g) => { st.flags.ladderDir = 1; st.flags.noCombat = 1; return g.y <= 470 ? "next" : K.UP; } },
  // P5：y464 层东行（attr2 平台与实心柱顶齐平，一路连通）到 x1160-1167 缺口西沿
  // P5：y464 层东行到 x1118-1126 站定，二段跳越过柱 x1152-1167（顶 y424，需 40px；二段 46px 够）
  //     ⚠️ 起跳点必须离柱 ≥26px：贴墙起跳 probeVault 返回 type5 会**禁二段**（实测 x1142 起跳只有 23px 且零漂移）
  { name: "east464", fn: (g) => {
    // 只在**跳跃/空中**禁战斗（受击转身会掉下平台）；站定时允许还击，否则高层会被炮台磨死（实测）
    st.flags.noCombat = (g.fg === 14 || g.fg === 15 || g.fg === 16 || g.fg === 35 || g.fg === 17) ? 1 : 0;
    if (g.y >= 560) return "next";                       // 已越柱并掉落到地板
    // ⚠️ 锁存「已越柱」：只要到过 x≥1150 就永不再回头走。walkTo 的目标区在柱西侧，
    //    不锁存的话越柱成功后它会立刻把玩家往西带回去（同类 bug 已第三次出现）。
    if (g.x >= 1150) st.flags.overPillar = 1;
    // 柱顶继续东行到 y432 层的梯 x1448-1463（y408-479），按 Down 下穿（snapToLedge(1) 探 feet+10px 抓 attr4）
    // → 沿梯降到 y479 → 自由落体到 goal 地板（x1280-1471 段，y480-607 全空）
    if (st.flags.overPillar) {
      st.flags.ladderDir = -1;
      st.flags.noCombat = 1;   // 越柱后的高层(y392/y432)段全程禁战斗：那里的 t5/t3 多为异层或矮目标，
                               // 停下交战既打不中又延长暴露；全速通过失血更少（实测）

      if (g.y >= 560) return "next";
      // 最短下降：柱顶东行跨缺口到 y432 层(x1232-1367)，走到其西缘 x1280 掉落 → y528 平台(x1280-1311)
      // → 再走西缘掉到 goal 地板段(x1280-1471)。比东行到梯 x1448 再折返少走 ~250px，
      // 少挨炮台(t5 发 3 点抛射)十余次打击——诚实链的生死差别就在这段停留时长。
      // ⚠️ 柱顶(y≈400)东侧是缺口 x1168-1231(64px)，走过去会掉到 y528 的 x1152-1247——
      //    那是柱 x1248-1279(88px) 的**西**侧＝死路。必须在柱顶东缘二段跳过缺口，落 y432 层 x1232+。
      if (g.y <= 440 && g.x >= 1140 && g.x < 1232 && !st.flags.gapOK) {
        st.flags.noCombat = 1;
        const rg = jumpSeq(g, K.JUMPR, argNum("--gd", 1), K.RIGHT, "gp");
        if (rg === "landed") { clearJump("gp"); return -1; }
        return rg;
      }
      if (g.x >= 1232) st.flags.gapOK = 1;
      // y528 平台(x1344-1471)：东端接墙(x1472-1503)出不去，**只能往西走出西缘 x1344** 掉到 goal 地板。
      // 此段禁战斗且不理拾取：血低时每次受击硬直都在延长暴露，坚决西行反而活得下来。
      if (g.y >= 500) { st.flags.noCombat = 1; st.flags.rushWest = 1; return K.LEFT; }
      if (g.x >= 1448 && g.x <= 1462) return K.DOWN;        // y432 层梯 x1448-1463：按 Down 下穿
      return g.x < 1448 ? K.RIGHT : K.LEFT;
    }
    const w = walkTo(g, 1118, 1126, "e4");
    if (w !== "arrived") return w;
    const r = jumpSeq(g, K.JUMPR, argNum("--e4d", 1), K.RIGHT, "e4j");
    if (r === "landed") { clearJump("e4j"); say(`  [east464] F${g.f} 越柱失败 落@(${g.x},${g.y}) → 重试`); return -1; }
    return r;
  } },
  // P6：落 goal 地板段（x1280-1471）后东行进 goal AABB[1450,548..1470,612]（玩家 y608 身体 y573-608 相交 ✓）
  { name: "toGoal", fn: (g) => {
    // 最后一段：goal 地板 x1280-1471 冲刺。禁战斗、不绕路拾取——血低时停下交战只会延长暴露，
    // 全速东行 ~110px（约 14 帧）反而更可能活到触发点。
    st.flags.noCombat = 1; st.flags.rushWest = 0;
    if (g.x >= 1440) { say(`  [goal 区] F${g.f} @(${g.x},${g.y})`); return "next"; }
    return K.RIGHT;
  } },
  { name: "hold", fn: () => -1 },
];

let lastHp = -1;
const scn: Scenario = {
  name: "route-l0", game: 2, saveCsv: "0,0,1,0,0", seed: 54321, frames: FRAMES,
  fixed: [
    { frame: 100, code: 53, down: true }, { frame: 101, code: 53, down: false },   // 菜单→新游戏
    { frame: 130, code: 22, down: true }, { frame: 131, code: 22, down: false },   // 跳过开场过场
  ],
  policyStart: 133,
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
    if (p && (p as any).switchPending) st.flags.armed = 1;
    if (args.includes("--foes") && p && g.x > 1200 && g.y < 560 && !st.flags.foesDone) {
      st.flags.foesDone = 1;
      console.log(`  [敌情] F${frame} 玩家@(${g.x},${g.y})`);
      for (const a of actors()) {
        if (!a || !a.alive) continue;
        const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
        if (Math.abs(dx) < 260 && Math.abs(dy) < 200) console.log(`    t${a.typeId} @(${a.posX >> 10},${a.posY >> 10}) hp=${a.hp ?? a.health} d=(${dx},${dy})`);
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
          // ⚠️ 必须走 jumpSeq 并带二段（doubleAt=2）：单跳只有 23px，24-46px 的障碍全过不去；
          //    二段 46px + 5px/f 漂移才能越柱。此前 doubleAt=0 是「脱困器从不二段」的真 bug。
          const rj = jumpSeq(g, facingE ? K.JUMPR : K.JUMPL, argNum("--und", 1), facingE ? K.RIGHT : K.LEFT, "un");
          if (rj === "landed") { clearJump("un"); return -1; }
          return rj;
        }
        if (g.fg === 23) return -1;              // 滚中 release，一周期自停
        if (g.fg === 0 || g.fg === 1 || g.fg === 2) return K.DOWN;
        return null;
      }
    }

    // 战斗拦截：**伤害触发式**——平时推进优先，最近 80 帧内挨过打才反击。
    // 理由：不挡路的敌人（t5 炮台/t3 步兵）若无条件交战，会与推进互锁（已踩：x566 僵持 1000+ 帧）。
    // 另：贴身 <20px 打不中（子弹自枪口生成时已越过目标，实测 t5@-6px hp1 打 180 帧不掉）→ 先拉开。
    // noCombat：窄平台/跨缺口段禁用交战——受击后转身会直接走下平台（已踩：F318 落 x648 后转西掉落）
    // 主动拾取回血物 t7（关卡0 在 x1172/1222/1296 各放一个）：血低于 6 时绕过去捡。
    // 设计者布置的补给是诚实链的一部分——实测自动碰到时能回满，主动捡可续命过高层炮台区。
    if (p && !st.flags.rushWest && g.hp <= 6 && (g.fg === 0 || g.fg === 1 || g.fg === 2)) {
      let hp7: any = null, bd = 1e9;
      for (const a of actors()) {
        if (!a || !a.alive || a.typeId !== 7) continue;
        const dx = (a.posX >> 10) - g.x, dy = (a.posY >> 10) - g.y;
        if (Math.abs(dy) > 20 || Math.abs(dx) > 90) continue;
        if (Math.abs(dx) < bd) { bd = Math.abs(dx); hp7 = a; }
      }
      if (hp7) {
        const dx = (hp7.posX >> 10) - g.x;
        if (Math.abs(dx) > 6) return dx > 0 ? K.RIGHT : K.LEFT;
      }
    }
    // 地板段主动清怪（前方同层有敌就打完再走）；窄平台/爬梯段由 phase 置 noCombat 跳过。
    // 之所以不用「伤害触发式」：诚实链下等挨打再反击已经来不及（实测 x470 连掉 4 血）。
    if (!args.includes("--nocombat") && !st.flags.noCombat &&
        (g.fg === 0 || g.fg === 1 || g.fg === 2 || g.fg === 7 || g.fg === 9 || g.fg === 5 || g.fg === 6)) {
      const e = nearbyEnemy(g);
      if (e) {
        const dx = (e.posX >> 10) - g.x;
        // 贴身(|dx|<20)：子弹自枪口生成时已越过目标 → 既打不到又在挨打（实测一次丢 3 血）。
        // 先**后退**拉开到 ≥24px 再打。
        if (Math.abs(dx) < 20 && Math.abs((e.posY >> 10) - g.y) <= 24 && (g.fg === 0 || g.fg === 1 || g.fg === 2)) {
          return dx > 0 ? K.LEFT : K.RIGHT;
        }
        if (args.includes("--fdbg") && g.x > 1200) console.log(`  [fight] F${frame} me(${g.x},${g.y})fg${g.fg} → t${e.typeId}@(${e.posX >> 10},${e.posY >> 10})hp${e.hp ?? e.health} dx=${dx} dy=${(e.posY >> 10) - g.y} key=${Math.abs(dx) >= 20 ? fight(g, e) : "近身跳过"}`);
        if (args.includes("--bdbg") && g.x > 1240 && g.y === 432) {
          const bs = actors().filter((a: any) => a && a.alive && a.typeId === 10);
          console.log(`  [box] F${frame} me(${g.x},${g.y})box[T${p.boxTop},B${p.boxBottom}] t5@(${e.posX >> 10},${e.posY >> 10})box[L${e.boxLeft},R${e.boxRight},T${e.boxTop},B${e.boxBottom}] 子弹=${bs.map((b: any) => `(${b.posX >> 10},${b.posY >> 10})box[T${b.boxTop},B${b.boxBottom}]`).join(" ")}`);
        }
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
