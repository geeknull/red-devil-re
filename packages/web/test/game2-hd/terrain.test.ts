import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerResource, ResourceArchive } from "@red-devil/j2me-shim";
import "../../../game2/src/GameMIDlet.ts";
import { TileMap } from "../../../game2/src/TileMap.ts";
import { shipLayout } from "../../src/game2-hd/terrain.ts";
import { checkMap, registerTiles } from "../hd/terrain.ts";

const resource = (name: string) => readFileSync(new URL(`../../public/res2/${name}.bin`, import.meta.url));
for (const name of ["b", "p", "m", "fpng", "bpng"]) registerResource(`/res/${name}.bin`, resource(name));
await registerTiles(["/res/fpng.bin", new ResourceArchive(resource("fpng")), [0, 1]],
  ["/res/bpng.bin", new ResourceArchive(resource("bpng")), [0]]);
const levels = new ResourceArchive(resource("s"));

assert.equal(levels.entryCount, 7);
for (let level = 0; level < levels.entryCount; level++) {
  const header = levels.entry(level);
  const map = new TileMap(176, 172);
  const sea = header[4] === 2;
  map.load(header[sea ? 8 : 6], sea ? header[6] : 0, header[4]);
  const width = map.getMapWidth(), height = map.getMapHeight();
  assert.ok(width >= 176 && height >= 172);
  const layout = shipLayout(map);
  assert.equal(layout.background.length, [80, 0, 80, 0, 0, 80, 22][level], "海天纵向平铺周期");
  assert.ok(layout.background.every(row => row.length === 8), "海天横向平铺周期");
  assert.equal(layout.horizon, sea ? level === 6 ? 97 : 545 : 0, "海平线应与原作一致");
  assert.equal(layout.blocks.filter(Boolean).length, [265, 476, 401, 600, 504, 360, 0][level]);
  const sample = checkMap(width, height, 172, (graphics, x, y) => {
    map.resetDrawnBounds();
    map.setCameraPosition(x, y);
    map.render(graphics);
    assert.deepEqual([map.cameraX, map.cameraY], [x, y]);
  });

  let edges = 0, rungs = 0;
  const tops = new Set<string>(), markers = new Set<string>();
  const chests: number[][] = [];
  for (let x = 0; x < width; x += 8) {
    let above = 0;
    for (let y = 0; y < height; y += 8) {
      if (sea) {
        const row = layout.background[(y >> 3) % layout.background.length];
        assert.equal(row[(x >> 3) % row.length], map.sampleBackgroundTile(x, y), `第${level + 1}关海天图号在 (${x},${y}) 不符`);
      }
      const id = map.sampleForegroundTile(x, y);
      const block = layout.blocks[(y >> 5) * (width / 32) + (x >> 5)];
      const cell = block?.[(y % 32 >> 3) * 4 + (x % 32 >> 3)] ?? -1;
      const visible = Number.isInteger(id) && id >= 0 && id !== 255;
      assert.equal(cell, visible ? id : -1, `第${level + 1}关原包图号在 (${x},${y}) 不符`);
      // 第六关远端的无效块和透明占位格保留后景。
      const type = Number.isInteger(id) && id !== 255 ? map.sampleCollision(x, y) : 0;
      if (!sea && id === 169) markers.add([x - 8, y].join());
      if (sea && id === 203) chests.push([x, y - 8, type]);
      if (type === 4) {
        rungs++;
        if (above !== 4 && map.sampleCollision(x - 8, y) !== 4) tops.add([x, y - 8].join());
      } else if ((type & 3) && !(above & 3)) edges++;
      above = type;
    }
  }
  assert.equal(edges, [336, 498, 398, 660, 566, 370, 0][level], "可站立边缘");
  assert.equal(rungs, [110, 110, 178, 44, 98, 162, 0][level]);
  assert.equal(tops.size, [5, 5, 9, 2, 3, 9, 0][level]);
  assert.equal(markers.size, [0, 20, 0, 25, 26, 0, 0][level]);
  const boxes = [[256, 552, 0], [352, 584, 1], [384, 584, 1], [416, 552, 0]];
  assert.deepEqual(chests, level === 0 ? boxes : level === 5 ? [[896, 552, 0]] : [], "金属箱位置和碰撞");
  if (level === 0) {
    sample(1338, 311);
    assert.ok(tops.has("1448,432"), "F562 梯口位置");
  } else if (level === 1) {
    sample(389, 263);
    assert.ok(markers.has("416,272"), "F1090 顶部红色标记");
  } else if (level === 3) {
    sample(141, 468);
    assert.ok(markers.has("192,528"), "F2840 台阶上方红色标记");
  } else if (level === 4) {
    sample(130, 71);
    assert.ok(markers.has("128,144") && markers.has("160,144"), "F4530 并排红色标记");
  } else if (level === 5) sample(896, 468);
  else if (level === 6) {
    const first = sample(0, 0), wrapped = sample(8192, 0);
    assert.ok(first.every((c, i) => c === wrapped[i]), "末关海面横向回卷");
  }
}
console.log("二代七关高清图号、透明格和海平线核对通过，含 33 个梯口、702 个攀爬格、71 处红色标记和 5 个金属箱");
