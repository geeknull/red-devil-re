// 按连续回放的原版整屏选取。含简报、切到结算的最后一个游戏帧、切出与切入黑幕。
const expected = new Map<number, [digits: string, health: number]>([
  [167, ["09/99", 10]], [190, ["09/99", 10]], [566, ["05/99", 8]], [657, ["05/99", 2]],
  [1489, ["10/99", 2]], [1493, ["10/99", 2]], [1530, ["10/99", 6]],
  [1578, ["00/99", 3]], [1590, ["01/26", 3]], [1622, ["00/26", 3]],
]);

// 连续按键回放里有几关只停留一帧简报。这里记录实际亮起的绿灯数，
// 包括第三关同一个点从红到绿的相邻两帧。
const briefings = new Map([
  [177, 0], [931, 2], [1726, 2], [1727, 3], [2669, 3], [4089, 4], [5007, 6], [5798, 6],
]);
const dialogs = new Map([
  [1641, 14], [1642, 15], [2587, 15], [2614, 14], [4068, 14], [4070, 15], [4964, 14], [4988, 15],
  [5538, 16], [5783, 14], [5785, 16], [6403, 17],
]);
const results = new Set([668, 1691, 2558, 4038, 4937, 5756, 6436]);

function checkStory(canvas: HTMLCanvasElement, frame: number) {
  const lights = briefings.get(frame), face = dialogs.get(frame);
  if (frame !== 99 && frame !== 167 && face === undefined && lights === undefined && !results.has(frame)) return;
  const ctx = canvas.getContext("2d")!;
  function sample(x: number, y: number, w: number, h: number) {
    const { data } = ctx.getImageData(x, y, w, h);
    const detail = new Set(new Uint32Array(data.buffer)).size;
    let red = 0, white = 0, blue = 0, gold = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if (r > 95 && r > 3 * g && r > 2 * b) red++;
      if (Math.min(r, g, b) > 220) white++;
      if (b > 105 && b > g * 1.4 && b > r * 2) blue++;
      if (r > 200 && g > 120 && b < 120) gold++;
    }
    return { detail, red, white, blue, gold };
  }
  if (frame === 99) {
    const cap = sample(222, 335, 100, 60);
    if (cap.red < 900 || cap.detail < 1400 || sample(35, 588, 106, 130).detail < 2000) {
      throw new Error("二代菜单未显示高清封面红帽或背景");
    }
  } else if (frame === 167 || face !== undefined) {
    const hero = frame === 167 || face === 14;
    const cap = sample(frame === 167 ? 48 : hero ? 56 : 536, frame === 167 ? 656 : 680, 84, 48);
    const correct = hero ? cap.red > 900 : cap.gold > 90 && (
      face === 17 ? cap.blue > 350 : cap.blue < 200 && (face === 15 ? cap.white > 150 : cap.white < 120)
    );
    if (!correct || cap.detail < 1400) throw new Error(`二代 F${frame} 的第 ${face ?? 14} 格头像缺失或串色`);
    if (face !== undefined && sample(8, 790, 28, 20).red < 40) throw new Error(`二代 F${frame} 对话栏缺少红色三角`);
  } else if (lights !== undefined) {
    const dots = [[34, 119], [48, 129], [73, 118], [87, 130], [110, 130], [128, 122], [153, 120]];
    for (const [i, [x, y]] of dots.entries()) {
      const [r, g] = ctx.getImageData(x * 4 + 12, y * 4 + 2, 1, 1).data;
      if ((i < lights ? g - r : r - g) < 50) throw new Error(`二代 F${frame} 简报的第 ${i + 1} 个进度灯错误`);
    }
    if (sample(632, 628, 56, 44).gold < 400) throw new Error(`二代 F${frame} 简报缺少回转箭头`);
  } else if (sample(632, 756, 48, 44).gold < 260) {
    throw new Error(`二代 F${frame} 结算缺少右箭头`);
  }
}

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
  checkStory(canvas, frame);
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
