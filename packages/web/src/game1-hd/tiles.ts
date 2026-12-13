import type { TileMap } from "../../../game1/src/TileMap.ts";

// 与原作共用当前的视口原点和图块查询（含第五关横向回卷和末关上下震动）。
// 遍历单位是 16 个逻辑像素，画师只替换图块的内容，不另建一份地图。
export function visibleTiles(map: TileMap, draw: (id: number, x: number, y: number) => void) {
  const left = map["viewportOriginX"], top = map["viewportOriginY"];
  for (let y = -(top % 16); y < map.viewportHeight; y += 16) {
    for (let x = -(left % 16); x < map.viewportWidth; x += 16) {
      draw(map["resolveTileIndex"](left + x, top + y), x, y);
    }
  }
}
