import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright-core";

// 同样按键和种子下用 FreeJ2ME-Plus 运行原始 JAR。逐帧拼接 F209–255 / F209–235 的 RGB24。
const hashes = {
  1: "e21b5e633a7f657b0ce27d52f6ae26b11dc545fe5559e22535afbc0c3829a710",
  2: "578bd7e9ac27c5d2f033aa410852d0617ed38abe1dd8c8d046a1c28eb0d64a70",
};

export async function checkSwitch(page: Page, game: 1 | 2) {
  const dir = process.env.HD_CAPTURE_DIR;
  if (dir) await mkdir(dir, { recursive: true });
  await page.evaluate(() => window.startSwitch());
  const first = game === 1;
  const advance = (count = 1) => page.clock.runFor((first ? 100 : 80) * count);
  const press = async (key: string) => {
    await page.keyboard.down(key);
    await advance();
    await page.keyboard.up(key);
  };
  await advance(100);
  await press("Enter");
  if (first) await advance(108);
  else {
    await advance(29);
    await press("Escape");
    await advance(49);
    await press("Escape");
    await advance(28);
  }
  const stand = first ? [2, 3, 3, 2, 5, 2, 6, 7, 7, 2] : [0, 48, 49, 49, 50];
  const crouch = first ? [48, 49, 50, 49, 48, 51, 52, 26, 26, 48] : [6, 51, 52, 52, 53];
  // 一代先切槽，十帧动作结束后更新计数。二代在切换动作首帧就更新计数。
  const changes = first ? [
    [209, 0, 10, 99], [210, 1, 0, 6], [220, 1, 3, 3],
    [230, 2, 0, 3], [240, 2, 1, 2], [245, 0, 0, 99], [255, 0, 10, 99],
  ] : [[209, 0, 9, 99], [210, 1, 1, 6], [230, 0, 10, 99]];
  const key = first ? "KeyK" : "KeyO";
  const end = first ? 255 : 235;
  let previous: number | undefined;
  for (let f = 209; f <= end; f++) {
    if (f === 210 || f === 230 || f === 245) await press(key);
    else if (f === 225) await press("ArrowDown");
    else await advance();
    const start = f < 229 ? 210 : f < 244 ? 230 : 245;
    const offset = f - start;
    const capture = !!dir && offset >= -1 && offset <= stand.length;
    const s = await page.evaluate(take => window.switchFrame(take), capture);
    const label = `游戏${game} 切换 F${f}`;
    assert.equal(s.frame, f, label);
    if (previous !== undefined) assert.equal(s.calls, previous + 1, label + " 主角绘制次数");
    previous = s.calls;
    if (changes[1]?.[0] === f) changes.shift();
    const expected = changes[0].slice(1);
    assert.deepEqual([s.slot, s.amount, s.reserve], expected, label + " 槽位和计数");
    const groups = start === 210 ? stand : crouch;
    if (offset >= 0 && offset < groups.length) assert.equal(s.pose, groups[offset], label + " 换手姿势");
    if (s.arm && offset > 0 && offset < groups.length) {
      const moved = offset === 2 || offset === 3;
      assert.equal(s.arm.classic, moved ? 32 : 0, label + " 原包抬腕区域");
      if (moved) assert.ok(s.arm.hd! >= s.arm.classic * 4, label + " 高清缺少抬腕变化");
      else assert.equal(s.arm.hd, 0, label + " 高清手臂未复位");
    }
    assert.deepEqual(s.hd, s.classic, label + " 选框位置或闪烁时机");
    const blink = first ? (f - 209) % 5 < 3 : (f - 209) % 4 < 2;
    assert.deepEqual(s.classic, blink ? [s.slot] : [], label + " 选框与当前槽位不同");
    const pair = (n: number) => String(n).padStart(2, "0");
    const amount = first && !blink && !s.amount ? "  " : pair(s.amount);
    assert.equal(s.count, amount + "/" + pair(s.reserve), label + " 高清计数不符");
    if (f === end) assert.equal(Buffer.from(s.hash!).toString("hex"), hashes[game], label + " 经典整屏与原包不符");
    if (dir && capture) {
      for (const [i, name] of ["classic", "hd"].entries()) {
        await writeFile(join(dir, `game${game}-switch-F${f}-${name}.png`), Buffer.from(s.images[i].split(",")[1], "base64"));
      }
    }
  }
  console.log(`游戏${game} ${key} 站立和下蹲切换通过，${end - 208} 帧原包整屏、换手姿势、槽位和双屏选框一致`);
}
