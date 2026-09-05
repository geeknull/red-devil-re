/**
 * 实验工具（2026-08-16 session）：game2 六关侦察 —— 为 LevelClear(16) 选关。
 *
 * 每关（Continue 跳关 1-6）dump：开场路径（有无 MissionDialog）、触发器全表（type/AABB/b18-b20）、
 * goal（type2 且 b18%10===9）及其守卫 actors[b19]。
 * 用法：node --experimental-transform-types packages/behavior-net/recorder/experiments/l-recon-levels.ts [--level N]
 * 结论见 docs/jvm-oracle-保真审计.md「本 session（2026-08-16 续）」节的六关侦察表。
 */
import { record, type PolicyCtx, type Scenario } from "../record.ts";
import { LevelScene } from "../../../game2/src/LevelScene.ts";
import { GameMIDlet } from "../../../game2/src/GameMIDlet.ts";

const args = process.argv.slice(2);
function argNum(name: string, dflt: number): number {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : dflt;
}
const FRAMES = argNum("--frames", 400);
const LEVELS = args.includes("--level") ? [argNum("--level", 2)] : [1, 2, 3, 4, 5, 6];

const K = { UP: 1, DOWN: 6, LEFT: 2, RIGHT: 5, FIRE: 53, SOFTR: 22 };

function rd(t: Int8Array, off: number, n: number): number { return GameMIDlet.readIntLE(t, off, n); }

function dumpTriggers(scene: any): void {
  const tbl: (Int8Array | null)[] = scene.triggerTable ?? [];
  console.log(`  触发器表（${tbl.length} 条）：`);
  for (let i = 0; i < tbl.length; i++) {
    const t = tbl[i];
    if (!t) { console.log(`   #${i} <null>`); continue; }
    const type = rd(t, 0, 1);
    const L = rd(t, 10, 2), T = rd(t, 12, 2), R = rd(t, 14, 2), B = rd(t, 16, 2);
    let b18 = rd(t, 18, 1), b19 = rd(t, 19, 1), b20 = rd(t, 20, 1);
    if (b18 < 0) b18 += 256; if (b19 < 0) b19 += 256; if (b20 < 0) b20 += 256;
    let note = "";
    if (type === 2) {
      const scene0 = (b18 / 10) | 0, sub = b18 % 10;
      note = ` scene=${scene0} sub=${sub}${sub === 9 ? " ★GOAL(showResult(true))" : ""}`;
      if (b19 > 0) {
        const guard = (LevelScene as any).activeActors?.[b19];
        note += ` 守卫=actors[${b19}]${guard ? `(t${guard.typeId} hp=${guard.health} alive=${guard.isAlive?.()} @${guard.posX >> 10},${guard.posY >> 10})` : "(null=已清/未生成)"}`;
      }
    } else if (type === 0) note = " 开关(布防 switchPending)";
    else if (type === 1) note = ` 战斗波 b18=${b18} b19=${b19}`;
    console.log(`   #${i} type=${type} AABB=[${L},${T}..${R},${B}]${note} b18=${b18} b19=${b19} b20=${b20}`);
  }
}

for (const lvl of LEVELS) {
  const seen = new Set<number>();
  const subSeen = new Set<number>();
  let spawn = "";
  let dumped = false;
  let dialogHit = false;
  const scn: Scenario = {
    name: `recon-l${lvl}`,
    game: 2,
    saveCsv: `0,0,1,${lvl},0`,
    seed: 54321,
    frames: FRAMES,
    fixed: [
      { frame: 100, code: 6, down: true }, { frame: 101, code: 6, down: false },
      { frame: 105, code: 53, down: true }, { frame: 106, code: 53, down: false },
    ],
    policyStart: 108,
    policy: ({ screen, frame }: PolicyCtx): number | null => {
      const c: any = screen;
      const p: any = c.player;
      seen.add(c.uiState);
      const sub = c.scene?.subState ?? -1;
      if (c.uiState === 10) subSeen.add(sub);
      if (sub === 4) dialogHit = true;
      if (p && !spawn) spawn = `(${p.posX >> 10},${p.posY >> 10})`;
      if (!dumped && c.uiState === 10 && sub === 0 && p && frame > 130) {
        dumped = true;
        console.log(`\n=== 关卡 ${lvl} ===`);
        console.log(`  出生点 ${spawn}  地图 ${c.scene?.tileMap?.widthTiles ?? "?"}x${c.scene?.tileMap?.heightTiles ?? "?"} tiles`);
        dumpTriggers(c.scene);
      }
      if (c.uiState === 22) return K.SOFTR; // 结束简报
      if (c.uiState !== 10) return -1;
      if (sub === 4) return K.FIRE; // 对话推进
      return -1; // 站桩观察
    },
    expectStates: [10],
    playingState: 10,
  };
  const res = await record(scn);
  console.log(`  开场：ui 序列=[${[...seen].sort((a, b) => a - b).join(",")}] sub 序列=[${[...subSeen].sort((a, b) => a - b).join(",")}]` +
    ` ${dialogHit ? "🔴 有 MissionDialog(sub=4) → 字体换行盲区" : "✅ 无 MissionDialog"}` +
    ` ${seen.has(22) ? "（走 enterBriefing）" : "（无简报）"} final=${res.finalState}`);
}
