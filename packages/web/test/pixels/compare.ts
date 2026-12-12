import { createHash } from "node:crypto";
import { campaignFields, stateFields } from "./state.ts";
import type { Script } from "./fixture.ts";
import type { Scene } from "./cases.ts";

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

// 逐帧消费 Chromium 的分批输出，避免同时在内存中保留两份整场 RGB。
export function frameVerifier(scene: Scene, reference?: Buffer[]) {
  const { title, frames, width, height, rgbHash } = scene;
  if (!frames.length) throw new Error(`${title} 没有指定对照帧`);
  function checkCount(label: string, count: number) {
    if (count !== frames.length) throw new Error(`${title} ${label} 需要 ${frames.length} 帧，实际 ${count} 帧`);
  }
  function checkSize(label: string, i: number, image: Buffer) {
    if (image?.length !== width * height * 3) {
      throw new Error(`${title} ${label} F${frames[i]} 缺少完整的 ${width}×${height} RGB 数据`);
    }
  }
  const hash = createHash("sha256");
  if (reference) {
    // 先独立检查模拟器采样。事件错位或漏帧不能归咎于移植。
    checkCount("FreeJ2ME", reference.length);
    for (const [i, image] of reference.entries()) {
      checkSize("FreeJ2ME", i, image);
      hash.update(image);
    }
    const actual = hash.digest("hex");
    if (actual !== rgbHash) {
      throw new Error(`${title} 模拟器序列与已核对样本不符（${actual}），请检查采样是否漏帧或错位`);
    }
  }
  let received = 0;
  return {
    push(b: Buffer) {
      const i = received++;
      if (received > frames.length) checkCount("Web", received);
      checkSize("Web", i, b);
      if (!reference) {
        hash.update(b);
        return;
      }
      const a = reference[i];
      if (a.equals(b)) return;
      let first = -1, count = 0;
      for (let j = 0; j < a.length; j += 3) {
        if (a[j] === b[j] && a[j + 1] === b[j + 1] && a[j + 2] === b[j + 2]) continue;
        if (first < 0) first = j;
        count++;
      }
      const color = (buf: Buffer) => "#" + buf.toString("hex", first, first + 3);
      const x = (first / 3) % width, y = Math.floor(first / 3 / width);
      throw new Error(`${title} F${frames[i]} 有 ${count} 个像素不同，首处 (${x},${y})，FreeJ2ME ${color(a)}，Web ${color(b)}`);
    },
    finish() {
      checkCount("Web", received);
      if (!reference && hash.digest("hex") !== rgbHash) {
        throw new Error(`${title} Web 像素摘要不符。请运行 pnpm test:pixels 定位首个差异`);
      }
    },
  };
}

const playerX = stateFields.indexOf("playerX"), playerY = stateFields.indexOf("playerY");
const health = stateFields.indexOf("health"), saveStart = stateFields.indexOf("save[0]");

type Trace = { states: string[]; saved?: string | null; saves?: string[] };

// 由实际状态转换计数。每关分别证明有按键、有位移、有整屏采样和唯一的胜利结算。
// 在结算退出帧另读存储，防止只改了内存、最后一次保存才追平。
function verifyCampaign(scene: Scene, script: Script, trace: Trace, label: string) {
  const first = scene.game === 1;
  const total = first ? 8 : 7;
  const bossColumn = campaignFields.indexOf(first ? "bossWaves" : "bossHealth");
  const name = scene.title + " " + label;
  if (script.save.length || script.keys[0]?.[1] !== (first ? 48 : 53) || !script.keys[0]?.[2]) {
    throw new Error(name + " 须从空存档开始新游戏");
  }
  const pressed = new Set(script.keys.filter(k => k[2]).map(k => k[0]));
  const sampled = new Set(scene.frames);
  const saves: string[] = [];
  let done = 0, prev = -1, ending = false;
  let started = false, playing = false, input = false, pixels = false;
  let encountered = false, defeated = false, finalDialog = false;
  const positions = new Set<string>();
  for (const [f, line] of trace.states.entries()) {
    const row = line.split(",");
    const ui = Number(row[1]), level = Number(row[2]);
    const where = name + " F" + f;
    if (ui === 18) throw new Error(where + " 进入失败菜单");
    if (started && !ending && ui === 4 && prev !== 16) throw new Error(where + " 中途返回菜单");
    if (started && ui === 2 && prev !== 2 && prev !== 16) throw new Error(where + " 中途重新加载");
    if (prev === 16 && ui !== 16) {
      if (done < total && (ui !== 2 || level !== done)) throw new Error(where + " 结算后没有顺序进入下一关");
      if (done === total && ui !== (first ? 15 : 21)) throw new Error(where + " 未进入片尾");
      if (done < total || !first) {
        const record = row.slice(saveStart, saveStart + (first ? 3 : 5));
        if (Number(record[0]) !== level || Number(record[first ? 1 : 3]) !== level) {
          throw new Error(where + " 存档进度与关卡不符");
        }
        saves.push([f, ...record].join(","));
      }
      ending = done === total;
    }
    if (ui === 10) {
      started = true;
      if (level !== done || done >= total) throw new Error(where + " 关卡次序错误");
    }
    // 二代开场的自动移动和对话也用状态 10，只统计玩家可操作的阶段。
    const active = ui === 10 && (first || row[5] === "0");
    if (active) {
      input ||= playing && pressed.has(f);
      pixels ||= sampled.has(f);
      if (row[playerX] && row[playerY]) positions.add(row[playerX] + "," + row[playerY]);
    }
    playing = active;
    // 两代第七关均须实际击败 Boss。一代第七关死亡时有机会沿用上一关的结算状态。
    // 二代在最终 Boss 倒下后的剧情中主动清零主角生命，不能用结算时生命值判断胜负。
    if (level === 6 && (ui === 10 || ui === 19) && row[bossColumn] !== "") {
      if (Number(row[bossColumn]) > 0) encountered = true;
      if (encountered && Number(row[bossColumn]) <= 0 && Number(row[health]) > 0) defeated = true;
      if (!first && defeated && row[5] === "4" && row[health] === "0") finalDialog = true;
    }
    if (ui === 16 && prev !== 16) {
      if (level !== done || !input || !pixels || positions.size < 2) {
        throw new Error(where + " 结算前缺少本关的按键、移动或整屏采样");
      }
      if (level === 6 && !defeated) throw new Error(where + " 缺少主角存活时击败 Boss 的过程");
      if (!first && level === 6 && !finalDialog) throw new Error(where + " 缺少末关胜利后的剧情对话");
      if ((first || level !== 6) && !(Number(row[health]) > 0)) throw new Error(where + " 结算时主角生命异常");
      done++;
      positions.clear();
      input = pixels = false;
    }
    prev = ui;
  }
  if (done !== total || !ending || prev !== 4) throw new Error(name + " 未打完全部关卡并从片尾返回菜单");
  if (saves.join("\n") !== trace.saves?.join("\n")) throw new Error(name + " 逐关落盘存档与进度不符");
}

// 单独钉住所到达的阶段，防止更新指纹时误把卡在菜单、跳关或没存盘的回放收进来。
export function verifyStates(scene: Scene, script: Script, web: Trace, reference?: Trace) {
  const { fixture, title, game } = scene;
  if (!fixture) throw new Error("缺少回放定义");
  const expected = [...fixture.checkpoints];
  const fields = fixture.mode === "campaign" ? campaignFields : stateFields;
  if (fixture.mode === "results") {
    if (script.settlements?.length !== (game === 1 ? 8 : 7)) throw new Error(`${title} 结算关数不符`);
    for (const [level, frame] of script.settlements.entries()) {
      expected.push([frame - 1, 10, level], [frame, 16, level]);
    }
  } else if (script.settlements) {
    throw new Error(`${title} 按键回放禁止注入结算`);
  }
  for (const [label, trace] of [["FreeJ2ME", reference], ["Web", web]] as const) {
    if (!trace) continue;
    const { states, saved } = trace;
    if (states.length !== script.frames) throw new Error(`${title} ${label} 状态帧数错误 ${states.length}/${script.frames}`);
    if (fixture.mode === "campaign") verifyCampaign(scene, script, trace, label);
    const positions = new Set<string>();
    for (const [f, row] of states.entries()) {
      const values = row.split(",");
      if (values.length !== fields.length || Number(values[0]) !== f + 1) {
        throw new Error(`${title} ${label} F${f} 状态缺列或帧号错误`);
      }
      if (label === "Web" && reference && row !== reference.states[f]) {
        const original = reference.states[f].split(",");
        const column = values.findIndex((v, i) => v !== original[i]);
        throw new Error(`${title} F${f} ${fields[column]} 不同，FreeJ2ME ${original[column]}，Web ${values[column]}`);
      }
      if (fixture.mode !== "results" && values[1] === "10" && Number(values[2]) === fixture.level
          && (game === 1 || values[5] === "0") && values[playerX] !== "") positions.add(values[playerX]);
    }
    if (fixture.mode !== "results" && positions.size < 2) throw new Error(`${title} ${label} 未在目标关内移动`);
    for (const [f, ui, level] of expected) {
      const row = states[f]?.split(",");
      if (row?.[1] !== String(ui) || row[2] !== String(level)) {
        throw new Error(`${title} ${label} F${f} 应进入关卡索引 ${level}、状态 ${ui}`);
      }
    }
    for (const [f, x, y] of fixture.positions ?? []) {
      const row = states[f]?.split(",");
      if (row?.[playerX] !== String(x * 1024) || row[playerY] !== String(y * 1024)) {
        throw new Error(`${title} ${label} F${f} 玩家应位于 (${x},${y})`);
      }
    }
    if (saved !== fixture.saved) throw new Error(`${title} ${label} 落盘存档应为 ${fixture.saved}，实际 ${saved}`);
    const hash = sha256(Buffer.from(states.join("\n")));
    if (hash !== fixture.stateHash) throw new Error(`${title} ${label} 状态摘要不符 ${hash}，请用 pnpm test:pixels 现场对照`);
  }
}
