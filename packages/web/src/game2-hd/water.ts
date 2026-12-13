// 海平线随原地图滚动。云、海鸥、浪花等动态精灵由原作队列另画。
export function ocean(horizon: number, height: number) {
  const span = 256, depth = height - horizon;
  const strip = document.createElement("canvas");
  strip.width = span * 4;
  strip.height = depth * 4;
  const sea = strip.getContext("2d")!;
  sea.scale(4, 4);
  const water = sea.createLinearGradient(0, 0, 0, depth);
  water.addColorStop(0, "#1764ae");
  water.addColorStop(.13, "#1896d9");
  water.addColorStop(.4, "#21c7e3");
  water.addColorStop(1, "#63e4ed");
  sea.fillStyle = water;
  sea.fillRect(0, 0, span, depth);

  // 固定种子只影响水纹。远处用密集的短浪，近景水脊带反光和背光斜面。
  let seed = 63;
  const vary = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  for (let y = 0; y < depth; y += .36 + y / depth * 1.2) {
    const t = y / depth;
    for (let x = 0; x < span;) {
      const w = (1 + vary() * 4) * (1 + 3.7 * t);
      const h = (.16 + 1.18 * t) * (.3 + vary());
      const offset = y + h * vary();
      const color = vary();
      for (let left = x; left + w >= 0; left -= span) {
        sea.beginPath();
        sea.moveTo(left, offset);
        sea.lineTo(left + w * .3, offset - h);
        sea.lineTo(left + w * .72, offset - h * .9);
        sea.lineTo(left + w, offset);
        sea.lineTo(left + w * .33, offset + .8 * h);
        sea.closePath();
        sea.fillStyle = color < .58 ? "rgba(10,91,166,.23)" : "rgba(164,253,255,.45)";
        sea.fill();
        if (color > .7 - t * .2) {
          sea.fillStyle = color > .85 ? "rgba(237,255,255,.89)" : "rgba(144,240,252,.7)";
          sea.fillRect(left + w * .29, offset - h, .46 * w, .25 + .5 * t);
        }
      }
      x += w * (.55 + vary());
    }
  }
  const sky = document.createElement("canvas");
  sky.width = 1;
  sky.height = horizon * 4;
  const air = sky.getContext("2d")!;
  const gradient = air.createLinearGradient(0, 0, 0, horizon * 4);
  gradient.addColorStop(0, "#098dd3");
  gradient.addColorStop(.6, "#0aadeb");
  gradient.addColorStop(.87, "#4cd9f1");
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
