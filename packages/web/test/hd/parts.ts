import assert from "node:assert/strict";
import type { Graphics } from "@red-devil/j2me-shim";

// Node 只对照小图组合。实际笔触、色板和每帧画面另在浏览器内检查。
Object.assign(globalThis, {
  Path2D: class {},
  document: {
    createElement() {
      return {
        getContext() {
          return {
            canvas: this, save() {}, restore() {}, scale() {}, translate() {}, rotate() {},
            createImageData: () => ({ data: [] }), putImageData() {},
            fill() {}, stroke() {}, fillRect() {}, createLinearGradient: () => ({ addColorStop() {} }),
          };
        },
      };
    },
  },
});

// MIDP 八种变换的横纵轴。不依赖高清层解码图块标志的实现。
const axes = [
  [1,0,0,1], [1,0,0,-1], [-1,0,0,1], [-1,0,0,-1],
  [0,1,1,0], [0,1,-1,0], [0,-1,1,0], [0,-1,-1,0],
];
type MapPoint = (x: number, y: number) => [number, number];
export function compareParts(classic: (g: Graphics) => void, hd: (c: CanvasRenderingContext2D) => boolean, label: string) {
  const expected: number[][] = [], actual: number[][] = [];
  classic({
    setClip() {},
    drawRegion(_: unknown, _sx: number, _sy: number, w: number, h: number, transform: number, x: number, y: number) {
      expected.push([x, y, w, h, transform]);
    },
  } as unknown as Graphics);
  let map: MapPoint = (x, y) => [x, y];
  const stack: MapPoint[] = [];
  const layers: HTMLCanvasElement[] = [];
  const drawn = hd({
    save() { stack.push(map); },
    restore() { map = stack.pop()!; },
    translate(x: number, y: number) {
      const before = map;
      map = (a, b) => before(a + x, b + y);
    },
    scale(x: number, y: number) {
      const before = map;
      map = (a, b) => before(a * x, b * y);
    },
    rotate(angle: number) {
      const before = map, c = Math.cos(angle), s = Math.sin(angle);
      map = (a, b) => before(a * c - b * s, a * s + b * c);
    },
    drawImage(image: HTMLCanvasElement, u: number, v: number, sw: number, sh: number, x: number, y: number, w: number, h: number) {
      assert.deepEqual([u, v, sw, sh, image.width, image.height], [0, 0, w*4, h*4, w*4, h*4], label);
      const [l, t] = map(x, y), [r, b] = map(x+w, y+h);
      const [a, c] = map(x+1, y), [d, e] = map(x, y+1);
      const axis = [a-l, c-t, d-l, e-t];
      const transform = axes.findIndex(row => row.every((v, i) => Math.abs(v-axis[i]) < 1e-7));
      actual.push([Math.round(Math.min(l,r)) || 0, Math.round(Math.min(t,b)) || 0, w, h, transform]);
      layers.push(image);
    },
  } as unknown as CanvasRenderingContext2D);
  assert.ok(drawn && expected.length, label);
  assert.equal(stack.length, 0);
  assert.deepEqual(map(3, 7), [3, 7]);
  assert.deepEqual(actual, expected, label);
  return { layers, transforms: actual.map(a => a[4]) };
}
