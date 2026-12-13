// 按连续回放的原版整屏选取。含简报、切到结算的最后一个游戏帧、切出与切入黑幕。
const expected = new Map<number, [digits: string, health: number]>([
  [167, ["09/99", 10]], [190, ["09/99", 10]], [566, ["05/99", 8]], [657, ["05/99", 2]],
  [1489, ["10/99", 2]], [1493, ["10/99", 2]], [1530, ["10/99", 6]],
  [1578, ["00/99", 3]], [1590, ["01/26", 3]], [1622, ["00/26", 3]],
]);

// 对两套矢量字的笔画取样，按五行三列的亮区辨认数字。空白仅在一代计数归零时交替出现。
const glyphs: Record<string, string> = {
  "111/101/101/101/111": "0", "010/010/010/010/111": "1",
  "111/101/011/110/111": "2", "111/001/111/001/111": "3",
  "100/101/101/111/001": "4", "111/100/111/001/111": "5",
  "111/100/111/101/111": "6", "111/001/011/010/010": "7",
  "111/101/111/101/111": "8", "111/101/111/001/111": "9",
  "000/001/010/110/100": "/", "000/000/000/000/000": " ",
};

export function readCount(canvas: HTMLCanvasElement, first: boolean) {
  const ctx = canvas.getContext("2d")!;
  const { data, width } = ctx.getImageData((first ? 82 : 68) * 4, (first ? 184 : 179) * 4, 44 * 4, 32);
  return [0, 8, 18, 28, 36].map(x => {
    const mask = [6, 11, 16, 20, 25].map(y =>
      [8, 16, 23].map(j => Number(data[4 * (y * width + x * 4 + j)] >= 180)).join("")
    ).join("/");
    return glyphs[mask] ?? "?";
  }).join("");
}

export function checkPanel(canvas: HTMLCanvasElement, frame: number) {
  const target = expected.get(frame);
  if (!target) return;
  const text = readCount(canvas, false);
  const [digits, health] = target;
  if (text !== digits) throw new Error(`二代 F${frame} 高清底栏应显示 ${digits}，实际 ${text}`);
  const ctx = canvas.getContext("2d")!;
  // F657 比前一帧多一圈绿色选框，不能因游戏已切到结算就漏画这帧。
  const slot = digits.endsWith("/26") ? 1 : 0;
  const border = ctx.getImageData((68 + slot * 27) * 4, 192 * 4, 1, 1).data;
  if ((border[1] === 255) !== ((frame + 1) % 4 > 1)) throw new Error(`二代 F${frame} 高清选框未同步`);
  if (frame === 167 || frame === 657) {
    // 简报中三枚均为青色，耗尽后保留三枚黑色轮廓。
    const icons = ctx.getImageData(130 * 4, 185 * 4 + 2, 19 * 4, 1).data;
    for (const offset of [0, 36, 72]) {
      const [r, g, b] = icons.subarray(offset * 4, offset * 4 + 3);
      const valid = frame === 167 ? r < 70 && g > 145 && b > 145 : Math.max(r, g, b) < 20;
      if (!valid) throw new Error(`二代 F${frame} 右侧图标或空槽缺失`);
    }
  }
  // 逐格从底向上读取彩色亮条，核对原包的阶梯高度和失去体力后的空位。
  const bars = ctx.getImageData(14 * 4, 178 * 4, 40 * 4, 21 * 4);
  for (let i = 0; i < 10; i++) {
    let h = 0;
    for (let y = bars.height - 3; y >= 0; y -= 4) {
      const k = 4 * (y * bars.width + i * 16 + 6);
      if (Math.max(bars.data[k], bars.data[k + 1]) < 128 || bars.data[k + 2] > 55) break;
      h++;
    }
    const expectedHeight = i < health ? [2, 2, 2, 3, 4, 5, 7, 10, 14, 20][i] : 0;
    if (h !== expectedHeight) throw new Error(`二代 F${frame} 高清血量应有 ${health} 格，第 ${i + 1} 格高度 ${h}，应为 ${expectedHeight}`);
  }
}
