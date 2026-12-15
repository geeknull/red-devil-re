import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright-core";
import { scenes, type Scene } from "../pixels/cases.ts";
import { frameVerifier, sha256 } from "../pixels/compare.ts";
import { capture } from "../pixels/emulator.ts";
import type { Script } from "../pixels/fixture.ts";

// 从空存档开始的短回放。用原始 JAR 的动作序列和状态定位每帧实际应画的姿势。
// F210、231 各有一帧闪光，F217–219、240–242 分别是站姿和蹲姿的后摆、上举、松手。
const poses = [
  1, 16, 17, 0, 1, 1, 0, 1, 19, 20, 21, 0, 1, 1, 0, 1, 1, 0,
  14, 14, 14, 14, 22, 14, 14, 14, 14, 14, 14, 14, 14, 23, 24, 25, 14, 14, 14, 14, 14, 14, 14,
];

export async function checkActions(page: Page, left: boolean) {
  // 借用通关回放的键盘入口和同一原包。这里只走到 F249，单独核对状态和整屏。
  const campaign = scenes.find(s => s.game === 1 && s.fixture?.mode === "campaign")!;
  const scene: Scene = {
    ...campaign, title: `一代朝${left ? "左" : "右"}开火与投掷`,
    frames: Array.from({ length: 41 }, (_, i) => 209 + i),
    rgbHash: left ? "82ac969bac384863aaa6601bf4c29104f8f17710af0952abf51d7d60888e3d84"
      : "52f43539ed70363cda9673926ca88747ef45dd592b6acb549d76377031abc7c9",
  };
  const stateHash = left ? "3e9dd18a18edd8677a1a43c60ad9e589b00de9681202beb75c38119cd961f75f"
    : "7d3fb027353734adf9b8e154119fdf650cca0903dafb0e8e16afaa805651c153";
  const script: Script = { seed: 12345, frames: 250, save: [], keys: [] };
  const taps = [[100, 48], [210, 48], [217, 49], [227, 6], [231, 48], [240, 49]];
  if (left) taps.splice(1, 0, [205, 2]);
  for (const [f, key] of taps) script.keys.push([f, key, 1], [f + 1, key, 0]);
  const reference = process.env.CHECK_JAR === "1" ? await capture(scene, script) : undefined;
  const verifier = frameVerifier(scene, reference?.images);
  await page.exposeFunction("sendFrames", (batch: string[]) => {
    for (const frame of batch) verifier.push(Buffer.from(frame, "base64"));
  });
  const dir = process.env.HD_CAPTURE_DIR;
  const trace = await page.evaluate(({ scene, script, take }) => window.playActions(scene, script, take), { scene, script, take: !!dir });
  verifier.finish();
  if (reference) assert.deepEqual(trace.states, reference.states, scene.title);
  assert.equal(sha256(Buffer.from(trace.states.join("\n"))), stateHash, scene.title + " 状态与原包不符");
  assert.deepEqual(trace.missing, {}, scene.title + " 有高清回退");
  assert.deepEqual(trace.poses, poses.map((pose, i) => [209 + i, pose, left]), scene.title + " 姿势或朝向不符");
  if (dir) {
    await mkdir(dir, { recursive: true });
    for (const [name, png] of Object.entries(trace.captures)) {
      const file = `game1-${left ? "left" : "right"}-${name}`;
      await writeFile(join(dir, file), Buffer.from(png.split(",")[1], "base64"));
    }
  }
  console.log(`${scene.title}通过，250 帧状态、41 帧经典整屏与${reference ? "原包实测" : "原包摘要"}一致，高清姿势和朝向正确`);
}
