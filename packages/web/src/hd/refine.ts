// 四倍像素画重建。只在原画已经给出的轮廓上续接斜线，保留每格中心 2×2，
// 横竖直边、孤立亮点和纯色区保持原色。使用同一帧邻域，卷动时不依赖屏幕坐标。
function average(a: number, b: number) {
  return ((a & b) + (((a ^ b) & 0xfefefefe) >>> 1)) >>> 0;
}

// 颜色相近的阴影也可以连成一条边。透明像素和实色像素不混色，避免黑边。
function distance(a: number, b: number) {
  return Math.abs((a & 255) - (b & 255)) + Math.abs((a >>> 8 & 255) - (b >>> 8 & 255)) +
    Math.abs((a >>> 16 & 255) - (b >>> 16 & 255)) + Math.abs((a >>> 24) - (b >>> 24)) * 3;
}

// 在已有色阶之间加一档过渡。不同透明度或反差大的轮廓不参与，避免亮边。
function shade(center: number, adjacent: number) {
  if (center === adjacent || (center >>> 24) !== (adjacent >>> 24) || distance(center, adjacent) > 144) return center;
  return average(center, average(center, adjacent));
}

function corner(dst: Uint32Array, at: number, sx: number, sy: number, center: number,
  side: number, above: number, diagonal: number, belowSide: number, aboveOther: number) {
  if (center === side || center === above || center === diagonal) return;
  let edge = side;
  if (side !== above) {
    const delta = distance(side, above);
    if (delta > 92 || delta * 2 >= Math.min(distance(side, center), distance(above, center))) return;
    edge = average(side, above);
  }
  // 检测斜线两端的走向。矩形拐角保留直角，只有斜线或弧线才向相邻格延伸。
  const across = above !== aboveOther;
  const down = side !== belowSide;
  if (!across && !down && diagonal === edge) return;
  const soft = average(center, edge);
  const transparent = (center >>> 24) !== (edge >>> 24);
  dst[at] = edge;
  if (across) dst[at + sx] = transparent ? edge : soft;
  if (down) dst[at + sy] = transparent ? edge : soft;
}

export function refine4x(source: Uint32Array, width: number, height: number, output: Uint32Array): void {
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const up = y > 0 ? -width : 0, down = y + 1 < height ? width : 0;
    for (let x = 0, p = y * width, i = p * 16; x < width; x++, p++, i += 4) {
      const c = source[p];
      const j = i + stride, k = j + stride, l = k + stride;
      output[i] = output[i + 1] = output[i + 2] = output[i + 3] = c;
      output[j] = output[j + 1] = output[j + 2] = output[j + 3] = c;
      output[k] = output[k + 1] = output[k + 2] = output[k + 3] = c;
      output[l] = output[l + 1] = output[l + 2] = output[l + 3] = c;
      const n = source[p + up], s = source[p + down];
      if (n === s) continue;
      const left = p - Number(x > 0), right = p + Number(x + 1 < width);
      const w = source[left], e = source[right];
      if (w === e) continue;
      const nw = source[left + up], ne = source[right + up], sw = source[left + down], se = source[right + down];
      const top = shade(c, n), bottom = shade(c, s), start = shade(c, w), end = shade(c, e);
      output[i + 1] = output[i + 2] = top;
      output[l + 1] = output[l + 2] = bottom;
      output[j] = output[k] = start;
      output[j + 3] = output[k + 3] = end;
      output[i] = average(top, start);
      output[i + 3] = average(top, end);
      output[l] = average(bottom, start);
      output[l + 3] = average(bottom, end);
      corner(output, i, 1, stride, c, w, n, nw, sw, ne);
      corner(output, i + 3, -1, stride, c, e, n, ne, se, nw);
      corner(output, l, 1, -stride, c, w, s, sw, nw, se);
      corner(output, l + 3, -1, -stride, c, e, s, se, ne, sw);
    }
  }
}
