// 云和海鸥属于活动精灵。只取画稿水面以下的笔触，地平线、海陆分界和波峰位置来自 b.bin。
export function ocean(horizon: number, rows: number[][], painting?: HTMLImageElement) {
  const height = rows.length * 8, depth = height - horizon;
  const span = rows[0].length * 8 * 4;
  const strip = document.createElement("canvas");
  strip.width = span * 4;
  strip.height = depth * 4;
  const sea = strip.getContext("2d")!;
  sea.scale(4, 4);
  const water = sea.createLinearGradient(0, 0, 0, depth);
  water.addColorStop(0, "#1768bc");
  water.addColorStop(4 / depth, "#168dd6");
  water.addColorStop(16 / depth, "#18b8e2");
  water.addColorStop(33 / depth, "#33cde1");
  water.addColorStop(1, "#68e4ec");
  sea.fillStyle = water;
  sea.fillRect(0, 0, span, depth);

  // 两侧镜接到同一条波纹，不把静态原画里的陆地、云层带进关卡。
  if (painting) {
    sea.save();
    sea.globalCompositeOperation = "luminosity";
    sea.globalAlpha = .58;
    for (let i = 0; i < 2; i++) {
      sea.drawImage(painting, 4, 790, 1246, 460, 0, 0, span / 2, depth);
      sea.translate(span, 0);
      sea.scale(-1, 1);
    }
    sea.restore();
  }

  // 19、20、21 号图的浪尖交错排列。浪尖向前逐级变宽，保留远处的低反差。
  let seed = 63;
  const vary = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  function wave(x: number, y: number, w: number, h: number, crest: boolean) {
    for (let left = x; left + w >= 0; left -= span) {
      sea.beginPath();
      sea.moveTo(left, y);
      sea.bezierCurveTo(left + w * .32, y - h * .42, left + w * .45, y - 1.6 * h, left + w, y);
      sea.quadraticCurveTo(left + w * .46, y - h * .56, left + w * .33, y + .23 * h);
      sea.closePath();
      sea.fillStyle = crest ? "#d6ffffcb" : "#0e6f9b53";
      sea.fill();
      if (crest) {
        sea.fillStyle = "#f3fffecf";
        sea.fillRect(left + w * .36, y - h * .68, w * .17, .24);
      }
    }
  }
  for (let y = 0; y < depth; y += .47 + y / depth * .55) {
    const t = y / depth;
    for (let x = 0; x < span;) {
      const w = (1 + vary() * 4) * (1 + 2.75 * t);
      const h = (.14 + .94 * t) * (.3 + vary());
      wave(x, y + h * vary(), w, h, vary() > .76);
      x += w * (.52 + vary());
    }
  }
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < span; x += 8) {
      const id = row[x / 8 % row.length];
      if (id < 19) continue;
      const offset = (id - 19) * 2;
      const top = y * 8 - horizon + .75 + offset;
      wave(x + .35, top, 7.2, .82, true);
      wave(x + 4.4, top + 1, 2.7, .76, true);
      wave(x + 1.2, top + 2, 5.5, .76, false);
    }
  }

  const sky = document.createElement("canvas");
  sky.width = 1;
  sky.height = horizon * 4;
  const air = sky.getContext("2d")!;
  const gradient = air.createLinearGradient(0, 0, 0, horizon * 4);
  // 远景有大量重复的 0 号天空，蓝到青的过渡只发生在最后约 120 行。
  gradient.addColorStop(0, "#0da9e8");
  gradient.addColorStop(Math.max(0, 1 - 120 / horizon), "#09b9f4");
  gradient.addColorStop(1 - 56 / horizon, "#2ed4ed");
  gradient.addColorStop(1 - 18 / horizon, "#6aebf4");
  gradient.addColorStop(1, "#b8f6f7");
  air.fillStyle = gradient;
  air.fillRect(0, 0, 1, sky.height);

  return (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    for (let top = -(y % height); top < 172; top += height) {
      if (top + horizon > 0) ctx.drawImage(sky, 0, top, 176, horizon);
      if (top + horizon >= 172) continue;
      for (let left = -(x % span); left < 176; left += span) {
        ctx.drawImage(strip, left, top + horizon, span, depth);
      }
    }
  };
}
