import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getCachedImage, type Image, registerResource, ResourceArchive } from "@red-devil/j2me-shim";
import "../../../game1/src/ProjectileActor.ts";
import { ActorType } from "../../../game1/src/constants.ts";
import { TileMap } from "../../../game1/src/TileMap.ts";
import { visibleTiles } from "../../src/game1-hd/tiles.ts";
import { checkMap, registerTiles } from "../hd/terrain.ts";

const resource = (name: string) => readFileSync(new URL(`../../public/res/${name}.bin`, import.meta.url));
for (const name of ["f", "image"]) registerResource(`/res/${name}.bin`, resource(name));
const atlasIds = [4, 5, 6];
await registerTiles(["/res/image.bin", new ResourceArchive(resource("image")), atlasIds]);
const levels = new ResourceArchive(resource("s"));
const caves = [
  [[320, 192], [144, 320]], [[432, 416], [16, 240]], [[304, 192], [240, 464], [672, 480], [16, 320]],
];
const entries = [[[208, 112], [832, 112], [832, 224]], [[288, 208], [528, 96]], []];
const atlases = atlasIds.map(id => {
  const image = getCachedImage<Image>("/res/image.bin", id);
  const cols = image.getWidth() / 16, count = cols * image.getHeight() / 16;
  return { image, cols, count, used: new Set<number>() };
});

assert.equal(levels.entryCount, 8);
for (let level = 0; level < levels.entryCount; level++) {
  const header = levels.entry(level);
  const entry = header[header[0] === 2 ? 6 : 3];
  const map = TileMap.loadFromBin(entry > 2 ? entry - 2 : entry, 0, 0)!;
  const width = map.getPixelWidth(), height = map.getPixelHeight();
  const { image, cols, count, used } = atlases[TileMap.loadedAtlasId];
  assert.ok(width >= 176 && height >= 176);
  const sample = checkMap(width, height, 176, (graphics, x, y) => {
    map.invalidateBuffer(); // 非相邻视口跳转，沿用游戏进洞时的缓冲重置。
    map.setViewportOrigin(x, y);
    map.draw(graphics);
  }, graphics => {
    visibleTiles(map, (id, x, y) => {
      assert.ok(Number.isInteger(id) && id >= 0 && id < count, `第${level + 1}关图号 ${id} 越界`);
      used.add(id);
      graphics.setClip(x, y, 16, 16);
      graphics.drawImage(image, x - (id % cols) * 16, y - Math.floor(id / cols) * 16, 20);
    });
  });
  sample(13, height === 176 ? 0 : 7); // 视口边缘只显示部分图块。
  if (level === 0) {
    sample(274, 0); // F254
    sample(248, 72); // F369 进洞前
    sample(56, 176); // F395 出洞
  }

  // 洞口本身是通用的黑岩图块。核对原事件坐标下的洞内暗部及出口落脚线。
  const mouths: number[][] = [];
  const s = levels.reader(level);
  s.skip((header[0] === 2 ? 9 : 6) + header[1] * 2);
  for (let i = 0; i < header[2]; i++) {
    const type = s.readUByte(), x = s.readUShort(), y = s.readUShort();
    const params = Array.from({ length: s.readUByte() }, () => s.readByte());
    if (type === ActorType.GrabAnchorZone && level < 3) {
      mouths.push([x, (Math.floor(y / 16) + 3) * 16], [params[0] * 16, params[1] * 16]);
    }
  }
  assert.deepEqual(mouths, caves[level] ?? []);
  const tile = (x: number, y: number) => map["resolveTileIndex"](x, y);
  for (const [x, y] of mouths) {
    for (const dx of [-16, 0]) for (const dy of [-48, -32]) assert.equal(tile(x + dx, y + dy), 34);
    assert.equal(map.queryColumnTileAt(x / 16, y / 16, false), 1);
  }

  let ladders = 0, signs = 0, doors = 0, panels = 0;
  const open: number[][] = [];
  for (let x = 0; x < width; x += 16) {
    for (let y = 0; y < height; y += 16) {
      const type = map.queryColumnTileAt(x / 16, y / 16, false);
      if (type === 2) ladders++;
      if (level === 4) assert.equal(type, Number(y === height - 16), "载具关仅底行为地面");
      if (level < 5) continue;
      const id = tile(x, y), right = tile(x + 16, y);
      if (id === 45) panels++;
      if (id === 21 && right === 39 && tile(x, y + 16) === 17 && tile(x + 16, y + 16) === 18) signs++;
      if (y && id === tile(x, y - 16)) continue;
      if (id === 9 && right === 44) open.push([x + 16, y + 64]);
      if (id === 40 && (right === 42 || right === 40)) doors++;
    }
  }
  assert.equal(ladders, [17, 32, 25, 17, 0, 21, 32, 11][level]);
  if (level >= 5) {
    assert.deepEqual(open, entries[level - 5], "工厂开门坐标");
    assert.deepEqual([doors + open.length, signs, panels], [[9, 8, 16], [5, 14, 6], [2, 8, 4]][level - 5]);
  }
  if (level === 3 || level === 4) assert.equal(sample(0, 0)[0], 0xff421031, "原包暮色 #311042");
  if (level === 4) {
    sample(136, 0); // F3461 的铁丝网、天空及断墙
    sample(width - 7, 0); // 同一屏跨越地图首尾。
    const first = sample(5, 0), wrapped = sample(width + 5, 0);
    assert.ok(first.every((c, i) => c === wrapped[i]), "横向回卷");
  }
  if (level === 7) {
    const first = sample(3, 0), shake = sample(3, 2);
    assert.deepEqual(shake.slice(-352), first.slice(0, 352), "纵向震动时下沿显示顶部两行");
  }
}
const coverage = atlases.map(({ count, used }) => ({
  used: used.size, unused: Array.from({ length: count }, (_, i) => i).filter(id => !used.has(id)),
}));
assert.deepEqual(coverage, [
  { used: 59, unused: [39, 50, 56, 60] },
  { used: 53, unused: [13, 40, 51] },
  { used: 48, unused: [] },
], "一代三张图集实际使用的图号发生变化");
console.log("一代八关高清布局逐像素核对通过，三张图集用到 59、53、48 种图块，含梯子、横纵回卷、8 处山洞、暮色、16 扇工厂门与 30 处警示牌");
