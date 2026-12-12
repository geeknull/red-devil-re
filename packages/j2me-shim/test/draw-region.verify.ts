/**
 * 验证 drawRegion 最终把像素画在哪。JVM 对照只记录变换编号，
 * 即使 Canvas 把 4 和 7 的方向画反，二代任务一的 F562–563 仍会通过。
 * MIDP Sprite 规定先左右镜像，再顺时针旋转：
 * https://docs.oracle.com/javame/config/cldc/ref-impl/midp2.0/jsr118/javax/microedition/lcdui/game/Sprite.html
 */
import { deepStrictEqual } from "node:assert";
import { Graphics, LEFT, TOP } from "../src/Graphics.ts";
import type { Image } from "../src/Image.ts";

// 3×2 非对称色块，每个字母代表一种颜色，点号表示空白。按 MIDP 编号手排预期结果。
const expected = [
  "ABC/DEF/...", "DEF/ABC/...", "CBA/FED/...", "FED/CBA/...",
  "AD./BE./CF.", "DA./EB./FC.", "CF./BE./AD.", "FC./EB./DA.",
];

type Point = [number, number];

function draw(transform: number): string {
  const pixels = ["ABC", "DEF"];
  const src = { oracleId: "test", source: () => pixels } as unknown as Image;
  const ops: ((p: Point) => Point)[] = [];
  const rows = Array.from({ length: 3 }, () => [".", ".", "."]);
  // Node 没有浏览器画布。按 Canvas 的矩阵乘法顺序，将操作逆序作用于像素中心。
  const ctx = {
    save() {},
    restore() {},
    translate(dx: number, dy: number) {
      ops.push(([x, y]) => [x + dx, y + dy]);
    },
    scale(sx: number, sy: number) {
      ops.push(([x, y]) => [x * sx, y * sy]);
    },
    rotate(a: number) {
      const c = Math.cos(a), s = Math.sin(a);
      ops.push(([x, y]) => [c * x - s * y, s * x + c * y]);
    },
    drawImage(data: string[], sx: number, sy: number, w: number, h: number, dx: number, dy: number) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const [u, v] = ops.reduceRight<Point>((p, op) => op(p), [dx + x + 0.5, dy + y + 0.5]);
          rows[Math.floor(v)][Math.floor(u)] = data[sy + y][sx + x];
        }
      }
    },
  };
  const g = new Graphics(ctx as unknown as CanvasRenderingContext2D, 3, 3);
  g.drawRegion(src, 0, 0, 3, 2, transform, 0, 0, LEFT | TOP);
  return rows.map((row) => row.join("")).join("/");
}

deepStrictEqual(expected.map((_, t) => draw(t)), expected);
console.log("✓ drawRegion 的 8 种 MIDP 变换均把像素放在正确位置");
