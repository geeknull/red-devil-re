// 裁片按颜色相近的对角分区。沿斜边连接同色笔画，跨笔画只在轮廓处抗锯齿。
// 每个原像素在高清画布占 4×4，分四个象限，各向邻近的三个像素取样。
function difference(a: number, b: number) {
  return Math.abs((a & 255) - (b & 255)) + Math.abs((a >>> 8 & 255) - (b >>> 8 & 255)) +
    Math.abs((a >>> 16 & 255) - (b >>> 16 & 255)) + Math.abs((a >>> 24) - (b >>> 24)) * 3;
}

function mix(a: number, b: number, c: number, d: number, u: number, v: number, w: number, t: number) {
  // 先预乘透明度，避免 PNG 透明底色在精灵边缘形成黑圈。
  u *= a >>> 24;
  v *= b >>> 24;
  w *= c >>> 24;
  t *= d >>> 24;
  const alpha = u + v + w + t;
  if (alpha < .5) return 0;
  const r = ((a & 255) * u + (b & 255) * v + (c & 255) * w + (d & 255) * t) / alpha;
  const g = ((a >>> 8 & 255) * u + (b >>> 8 & 255) * v + (c >>> 8 & 255) * w + (d >>> 8 & 255) * t) / alpha;
  const blue = ((a >>> 16 & 255) * u + (b >>> 16 & 255) * v + (c >>> 16 & 255) * w + (d >>> 16 & 255) * t) / alpha;
  return Math.round(r) | Math.round(g) << 8 | Math.round(blue) << 16 | Math.round(alpha) << 24;
}

function sample(a: number, b: number, c: number, d: number, x: number, y: number,
  across: number, along: number, contrast: number) {
  // 同一片颜色范围内，延续原有的明暗坡度。强边缘需要更窄的过渡。
  if (across * 2 + 30 < along) {
    // 左右两个邻点相连时，当前区域与对角上的颜色互相隔开。
    const inside = contrast > 140 ? Math.min(1, 1.72 - 2.1 * (x + y)) : 1 - x - y;
    const edge = (1 - inside) / (x + y);
    return mix(a, b, c, d, inside, x * edge, y * edge, 0);
  }
  if (along * 2 + 30 < across) {
    const amount = contrast > 140 ? 0 : Math.abs(x - y);
    const far = Math.min(x, y);
    return mix(a, b, c, d, 1 - far - amount, x > y ? amount : 0, y > x ? amount : 0, far);
  }
  if (contrast > 140) {
    x = x < .25 ? 0 : .19;
    y = y < .25 ? 0 : .19;
  }
  return mix(a, b, c, d, (1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y);
}

export function ink4x(src: Uint32Array, width: number, height: number, out: Uint32Array) {
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x, a = src[p];
      const start = 4 * (x + y * stride);
      for (let sy = -1; sy <= 1; sy += 2) {
        const row = y + sy < 0 || y + sy >= height ? 0 : sy * width;
        const c = src[p + row];
        for (let sx = -1; sx <= 1; sx += 2) {
          const col = x + sx < 0 || x + sx >= width ? 0 : sx;
          const b = src[p + col], d = src[p + col + row];
          const i = start + (sx === 1 ? 2 : 1) + (sy === 1 ? 2 : 1) * stride;
          const j = i + sy * stride;
          if (a === b && a === c && a === d) {
            out[i] = out[j] = out[i + sx] = out[j + sx] = a;
            continue;
          }
          const across = difference(b, c), along = difference(a, d);
          const contrast = Math.max(difference(a, b), difference(a, c), difference(b, d), difference(c, d));
          out[i] = sample(a, b, c, d, .125, .125, across, along, contrast);
          out[j] = sample(a, b, c, d, .125, .375, across, along, contrast);
          out[i + sx] = sample(a, b, c, d, .375, .125, across, along, contrast);
          out[j + sx] = sample(a, b, c, d, .375, .375, across, along, contrast);
        }
      }
    }
  }
}
