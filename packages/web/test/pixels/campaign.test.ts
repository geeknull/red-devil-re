import assert from "node:assert/strict";
import { test } from "node:test";
import { GAME1_KEYMAP, GAME2_KEYMAP } from "../../src/keymaps.ts";
import { loadScript, parseScript } from "./fixture.ts";
import { verifyStates, sha256 } from "./compare.ts";
import { campaignFields } from "./state.ts";
import { scenes, type Scene } from "./cases.ts";

test("连续通关从空存档开始，拒绝预置进度、额外指令和不配对的按键", () => {
  const parse = (events: string) => parseScript("seed=12345\nframes=102\n" + events, 101, 1, true);
  const start = "100,48,1\n101,48,0";
  assert.throws(() => parse("save=1,1,1\n" + start), /存档/);
  assert.throws(() => parse("save=0,0,1\n" + start), /存档/);
  assert.throws(() => parse(start + "\nseed=42"), /按键/);
  assert.throws(() => parse("100,48,1\n101,5,0"), /按键/);
  assert.throws(() => parse("100,48,1"), /按键/);
  assert.deepEqual(parse(start).save, []);
});

test("即使两端摘要一致，连续通关也必须依序实战、通关、落盘并从片尾返回菜单", () => {
  const frames: number[] = [];
  const saves: string[] = [];
  const keys: [number, number, number][] = [[0, 48, 1], [1, 48, 0]];
  const rows: string[][] = [];
  function add(ui: number, level: number, x = 0) {
    const row = campaignFields.map(() => "");
    row[0] = String(rows.length + 1);
    row[1] = String(ui);
    row[2] = String(level);
    row[18] = String(x);
    row[19] = "0";
    row[30] = "5";
    row.splice(34, 3, String(level), String(level), "1");
    rows.push(row);
  }
  add(4, 0);
  for (let l = 0; l < 8; l++) {
    add(2, l);
    if (l) saves.push([rows.length - 1, l, l, 1].join(","));
    frames.push(rows.length, rows.length + 1);
    keys.push([rows.length + 1, 5, 1], [rows.length + 2, 5, 0]);
    add(10, l);
    add(10, l, 8192);
    if (l === 6) {
      rows.at(-2)![42] = "11";
      rows.at(-1)![42] = "0";
    }
    add(16, l);
  }
  add(15, 7);
  add(4, 7);
  const run = () => {
    const states = rows.map(r => r.join(","));
    const sample: Scene = {
      game: 1, title: "连续八关", width: 176, height: 208, jar: "", jarHash: "", frames, rgbHash: "",
      fixture: { mode: "campaign", name: "test", level: 0, saved: "7,7,1", checkpoints: [],
        stateHash: sha256(Buffer.from(states.join("\n"))) },
    };
    const trace = { states, saved: "7,7,1", saves };
    verifyStates(sample, { frames: states.length, seed: 1, save: [], keys }, trace, trace);
  };
  run();
  rows[27][42] = "1";
  assert.throws(run, /Boss/);
  rows[27][42] = "0";
  rows[28][30] = "0";
  assert.throws(run, /生命/);
  rows[28][30] = "5";
  rows[7][1] = "4";
  assert.throws(run, /菜单/);
  rows[7][1] = "2";
  assert.throws(run, /重新加载/);
  rows[7][1] = "10";
  rows[8][1] = "18";
  assert.throws(run, /失败|结算/);
  rows[8][1] = "16";
  rows[7][18] = "0";
  assert.throws(run, /移动/);
  rows[7][18] = "8192";
  saves[1] = "9,1,1,1";
  assert.throws(run, /存档/);
  saves[1] = "9,2,2,1";
  rows.at(-2)![1] = "4";
  assert.throws(run, /片尾/);
});

test("每代只用一个连续回放覆盖全关卡，实际键码均可从网页输入", async () => {
  for (const game of [1, 2] as const) {
    const runs = scenes.filter(s => s.game === game && s.fixture?.mode === "campaign");
    assert.equal(runs.length, 1, "第" + game + "代连续通关回放缺失或重复");
    const run = runs[0];
    const script = (await loadScript(run))!;
    assert.deepEqual(script.save, []);
    assert.equal(script.settlements, undefined);
    const codes = new Set(Object.values(game === 1 ? GAME1_KEYMAP : GAME2_KEYMAP));
    assert.ok(script.keys.every(([, code]) => codes.has(code)));
    const wins = run.fixture!.checkpoints.filter(([, ui]) => ui === 16);
    assert.deepEqual(wins.map(([, , level]) => level), game === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 1, 2, 3, 4, 5, 6]);
    if (game === 2) {
      const frames = new Set(run.frames);
      for (let f = 5832; f <= 6381; f++) assert.ok(frames.has(f), "水花回归缺少 F" + f);
    }
    assert.equal(run.fixture!.checkpoints.at(-2)?.[1], game === 1 ? 15 : 21);
    assert.equal(run.fixture!.checkpoints.at(-1)?.[1], 4);
  }
});
