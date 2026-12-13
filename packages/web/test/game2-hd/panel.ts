// 按连续回放的原版整屏选取。覆盖计数递减、补满以及换到第二格后备用数从 99 变到 26。
const expected = new Map<number, [digits: string, health: number]>([
  [190, ["09/99", 10]], [566, ["05/99", 8]], [1530, ["10/99", 6]],
  [1578, ["00/99", 3]], [1590, ["01/26", 3]], [1622, ["00/26", 3]],
]);

// 从高清画布反读 5×7 点阵，独立于绘制模块和它接到的参数。
const glyphs: Record<string, string> = {
  "14,17,19,21,25,17,14": "0",
  "4,12,4,4,4,4,14": "1",
  "14,17,1,2,4,8,31": "2",
  "31,16,30,1,1,17,14": "5",
  "6,8,16,30,17,17,14": "6",
  "14,17,17,15,1,2,12": "9",
  "1,1,2,4,8,16,16": "/",
};

export function checkPanel(canvas: HTMLCanvasElement, frame: number) {
  const target = expected.get(frame);
  if (!target) return;
  const ctx = canvas.getContext("2d")!;
  const { data, width } = ctx.getImageData(265, 713, 173, 35);
  const text = [0, 35, 74, 113, 148].map(x => {
    const rows = [];
    for (let y = 2; y < 35; y += 5) {
      let bits = 0;
      for (let j = 2; j < 25; j += 5) {
        const i = (y * width + x + j) * 4;
        const lit = data[i] === 255 && data[i + 1] === 228 && data[i + 2] === 98;
        bits = bits * 2 + Number(lit);
      }
      rows.push(bits);
    }
    return glyphs[rows.join(",")] ?? "?";
  }).join("");
  const [digits, health] = target;
  if (text !== digits) throw new Error(`二代 F${frame} 高清底栏应显示 ${digits}，实际 ${text}`);
  // 在每格的底部中心检测亮条，核对满血十格和掉血后退回暗色的空位。
  const bars = ctx.getImageData(95, 786, 118, 1).data;
  for (let i = 0; i < 10; i++) {
    const offset = i * 13 * 4;
    const lit = Math.max(bars[offset], bars[offset + 1]) >= 192;
    if (lit !== (i < health)) throw new Error(`二代 F${frame} 高清血量应有 ${health} 格，第 ${i + 1} 格异常`);
  }
}
