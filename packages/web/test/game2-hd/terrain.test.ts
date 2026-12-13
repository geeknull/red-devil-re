// node --experimental-transform-types packages/web/test/game2-hd/terrain.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerImage, registerResource, ResourceArchive, setCanvasFactory } from "@red-devil/j2me-shim";
import "../../../game2/src/GameMIDlet.ts";
import { TileMap } from "../../../game2/src/TileMap.ts";
import { drawTerrain, type TerrainArt } from "../../src/game2-hd/terrain.ts";

const resource = (name: string) => readFileSync(new URL(`../../public/res2/${name}.bin`, import.meta.url));
for (const name of ["b", "p", "m", "fpng", "bpng"]) registerResource(`/res/${name}.bin`, resource(name));
for (const id of [0, 1]) registerImage("/res/fpng.bin", id, { getWidth: () => 80 });
registerImage("/res/bpng.bin", 0, { getWidth: () => 8 });
const levels = new ResourceArchive(resource("s"));
const art = { sea: {}, cabin: {}, harbor: {} } as TerrainArt;
const source = {} as HTMLCanvasElement;

// 截取每块前景实际贴上的甲板缘、梯口与横档坐标。分块之间可能重复裁切同一把梯子。
function noop() {}
const edges = new Set<number>(), tops = new Set<number>(), rungs = new Set<number>();
const markers = new Set<number>(), chests = new Set<number>(), solidChests = new Set<number>();
const key = (x: number, y: number) => y * 2048 + x;
const painter = {
  setTransform: noop, save: noop, restore: noop, rotate: noop, scale: noop,
  beginPath: noop, moveTo: noop, lineTo: noop, clip: noop, arc: noop,
  anchor: 0,
  fillStyle: "",
  translate(x: number, y: number) { this.anchor = key(x, y); },
  fillRect(x: number, y: number, w: number) {
    // 记录实际绘出的红色标记、箱扣，以及与箱体碰撞上边界对齐的亮边。
    if (this.fillStyle === "#d35241") markers.add(this.anchor);
    if (this.fillStyle === "#efc173") chests.add(this.anchor);
    if (this.fillStyle === "#bbc9d8" && x === 0 && y === 8 && w === 32) solidChests.add(this.anchor);
  },
  drawImage(image: HTMLImageElement, sx: number, sy: number, _sw: number, _sh: number, x: number, y: number) {
    assert.equal(image, art.harbor);
    if (sy === 702) edges.add(key(x, y));
    if (sx === 852 && sy === 679) tops.add(key(x, y + 4));
    if (sx === 852 && sy === 747) {
      rungs.add(key(x, y));
      rungs.add(key(x + 8, y));
    }
  },
};
setCanvasFactory(() => ({ canvas: {}, ctx: painter as unknown as CanvasRenderingContext2D }));
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => painter }) } });
let allTops = 0, allRungs = 0;
for (let level = 0; level < levels.entryCount; level++) {
  const header = levels.entry(level);
  const map = new TileMap(176, 172);
  const sea = header[4] === 2;
  map.load(header[sea ? 8 : 6], sea ? header[6] : 0, header[4]);
  const w = map.getMapWidth(), h = map.getMapHeight();
  assert.ok(w >= 176 && h >= 172);
  const expectedTops = new Set<number>(), expectedRungs = new Set<number>();
  const expectedEdges = new Set<number>();
  const expectedMarkers = new Set<number>(), expectedChests = new Set<number>(), expectedSolid = new Set<number>();
  for (let x = 0; x < w; x += 8) {
    let above = 0;
    for (let y = 0; y < h; y += 8) {
      const id = map.sampleForegroundTile(x, y);
      // 第六关远端的无效块与透明占位格不绘制。
      const type = Number.isInteger(id) && id !== 255 ? map.sampleCollision(x, y) : 0;
      if (!sea && id === 169) expectedMarkers.add(key(x - 8, y));
      if (sea && id === 203) {
        expectedChests.add(key(x, y - 8));
        if (type === 1) expectedSolid.add(key(x, y - 8));
      }
      if (type === 4) {
        expectedRungs.add(key(x, y));
        if (above !== 4 && map.sampleCollision(x - 8, y) !== 4) expectedTops.add(key(x, y - 8));
      } else if ((type & 3) && !(above & 3)) {
        expectedEdges.add(key(x, y));
      }
      above = type;
    }
  }
  function sample(x: number, y: number) {
    map.setCameraPosition(x, y);
    let drawn = 0;
    const ctx = {
      save: noop, restore: noop, fillRect: noop,
      drawImage(image: HTMLCanvasElement | HTMLImageElement, left: number, top: number) {
        assert.notEqual(image, source);
        if (!drawn++) assert.equal(image, sea ? art.sea : art.cabin);
        else {
          assert.equal((left + x) % 128, 0);
          assert.equal((top + y) % 128, 0);
        }
      },
    };
    drawTerrain(ctx as unknown as CanvasRenderingContext2D, map, source, art);
    assert.ok(drawn > 0);
    assert.deepEqual([map.cameraX, map.cameraY], [x, y]);
  }
  edges.clear();
  tops.clear();
  rungs.clear();
  markers.clear();
  chests.clear();
  solidChests.clear();
  if (level === 0) {
    sample(1338, 311);
    assert.ok(tops.has(key(1448, 432)), "F562 梯口位置");
    assert.ok(edges.has(key(1440, 432)), "F562 主甲板位置");
  } else if (level === 1) {
    sample(389, 263);
    assert.ok(markers.has(key(416, 272)), "F1090 顶部红色标记");
  } else if (level === 3) {
    sample(141, 468);
    assert.ok(markers.has(key(192, 528)), "F2840 台阶上方红色标记");
  } else if (level === 4) {
    sample(130, 71);
    assert.ok(markers.has(key(128, 144)) && markers.has(key(160, 144)), "F4530 并排两处红色标记");
  } else if (level === 5) {
    sample(896, 468);
    assert.ok(chests.has(key(896, 552)) && !solidChests.has(key(896, 552)), "F5610 左侧装饰箱");
  }
  for (let y = 0; y < h; y += 167) {
    for (let x = 0; x < w; x += 173) sample(Math.min(x, w - 176), Math.min(y, h - 172));
  }
  if (level === 6) sample(8192, 0);
  assert.deepEqual(edges, expectedEdges, `任务${level + 1} 站立面`);
  assert.deepEqual(rungs, expectedRungs, `任务${level + 1} 攀爬范围`);
  assert.deepEqual(tops, expectedTops, `任务${level + 1} 梯口`);
  assert.deepEqual(markers, expectedMarkers, `任务${level + 1} 红色标记`);
  assert.equal(markers.size, [0, 20, 0, 25, 26, 0, 0][level]);
  assert.deepEqual(chests, expectedChests, `任务${level + 1} 金属箱`);
  assert.deepEqual(solidChests, expectedSolid, `任务${level + 1} 可站立金属箱`);
  allTops += tops.size;
  allRungs += rungs.size;
}
assert.deepEqual([levels.entryCount, allTops, allRungs], [7, 33, 702]);
console.log("二代七关甲板、机舱、33 个梯口、702 个攀爬格、71 个红色标记及 5 个金属箱通过");
