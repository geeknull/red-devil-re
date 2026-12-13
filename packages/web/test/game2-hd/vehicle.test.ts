import assert from "node:assert/strict";
import type { Graphics } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import "../../../game2/src/index.ts";
import { ActorBase } from "../../../game2/src/ActorBase.ts";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { FLIP_VERTICAL_BIT, MIRROR_FLAG } from "../../../game2/src/constants.ts";
import { drawVehicle } from "../../src/game2-hd/vehicle.ts";

await loadGameFixtures(2);
const def = SpriteDef.loadFromArchive(19)!;

// F6010 锚点。先按原拼帧逐块收集船体边界和最后一层的水花。
function check(action: number, index: number) {
  const actor = new ActorBase(19, def);
  actor.setAction(action);
  actor.frameIndex = index;
  Object.freeze(actor);
  const parts: number[][] = [];
  def.drawFrame({
    setClip() {},
    drawRegion(_img: unknown, ...args: number[]) { parts.push(args.slice(0, 7)); },
  } as unknown as Graphics, 87, 159, action, index, 0, 0);
  const wave = parts.pop()!;
  const bounds = [
    Math.min(...parts.map(p => p[5])), Math.min(...parts.map(p => p[6])),
    Math.max(...parts.map(p => p[5] + p[2])), Math.max(...parts.map(p => p[6] + p[3])),
  ];

  let transform = [0, 0, 1];
  const stack: number[][] = [];
  let body = [Infinity, Infinity, -Infinity, -Infinity];
  function vertex(x: number, y: number) {
    x = transform[0] + transform[2] * x;
    y += transform[1];
    body = [Math.min(body[0], x), Math.min(body[1], y), Math.max(body[2], x), Math.max(body[3], y)];
  }
  const waves: number[][] = [];
  const vents: number[] = [];
  const ctx = {
    save() { stack.push([...transform]); },
    restore() { transform = stack.pop()!; },
    scale(sx: number) { transform[2] *= sx; },
    translate(x: number, y: number) { transform[0] += x * transform[2]; transform[1] += y; },
    moveTo: vertex, lineTo: vertex, beginPath() {}, closePath() {}, fill() {},
    fillRect(x: number, y: number, w: number, h: number) {
      vertex(x, y); vertex(x + w, y + h);
      if (w === 7 && h === 11) vents.push(transform[1] + y);
    },
    drawImage(_img: unknown, u: number, v: number, w: number, h: number, x: number, y: number, dw: number, dh: number) {
      const mirror = transform[2] < 0;
      assert.deepEqual([dw, dh], [w, h]);
      waves.push([u, v, w, h, mirror ? 2 : 0, transform[0] + (mirror ? -x - w : x), transform[1] + y]);
    },
  } as unknown as CanvasRenderingContext2D;
  assert(drawVehicle(ctx, actor, 87, 159));
  assert.deepEqual(body, bounds);
  assert.deepEqual(waves, [wave]);
  assert.deepEqual(vents, parts.filter(p => p[2] === 7 && p[3] === 10).map(p => p[6]));
  assert.deepEqual(transform, [0, 0, 1]);
  assert.equal(stack.length, 0);
}

for (const flip of [0, MIRROR_FLAG]) {
  for (let action = 1; action <= 4; action++) {
    for (let i = 0; i < def.getFrameCount(action); i++) check(action | flip, i);
  }
}
// 直升机、沉没（含同样使用组 8 的首帧）、其他演员与特殊变换均回退。
for (const [type, action] of [[19, 0], [19, MIRROR_FLAG | 5], [18, 1], [19, FLIP_VERTICAL_BIT | 1]]) {
  const actor = new ActorBase(type, def);
  actor.setAction(action);
  assert.equal(drawVehicle({} as CanvasRenderingContext2D, actor, 87, 159), false);
}
