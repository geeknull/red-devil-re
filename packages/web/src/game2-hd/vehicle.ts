import type { RegionLayer } from "@red-devil/j2me-shim";
import type { ActorBase } from "../../../game2/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";

// 原拼帧的船首朝左，相对锚点的船体范围是 (-38,-25) 到 (66,2)，不含尾浪。
function hull(ctx: CanvasRenderingContext2D, group: number) {
  function panel(color: string, ...points: number[]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function strip(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  const ink = "#102337";
  // 三座通风筒按原作的拼帧依次下移两像素。
  for (let i = 0; i < 3; i++) {
    const x = 9 + 15 * i, y = group === 3 + i ? -23 : -25;
    strip(ink, x, y, 7, 11);
    strip("#61798c", x + 0.75, y + 1, 5.5, 9);
    strip("#c4d3da", x + 1, y + 1, 2, 9);
    strip("#eff4f0", x + 0.5, y + 0.5, 5.75, 1);
    strip("#2b4356", x + 0.5, y + 2, 6, 1.25);
    strip("#a9bac8", x + 0.5, y + 5, 6, 0.5);
    strip(ink, x - 2, -16, 11, 2);
  }
  panel(ink, -38,-11, -18,-25, 1,-25, 1,-15, 50,-15, 59,-17, 63,-15, 66,-7, 59,2, -24,2);
  // 前舱玻璃、斜切窗框和舱顶冷光。
  panel("#b3c4cf", -36,-11, -17.5,-24, 0,-24, 0,-13, -9,-11);
  panel("#f2f5f2", -34,-12, -17.5,-24, 0,-24, -2,-22.5, -17,-22.5);
  panel(ink, -28,-13, -16.5,-22.5, -2,-22.5, -2,-13);
  panel("#377496", -25,-14, -16,-21.5, -3,-21.5, -3,-14);
  panel("#99dded", -25,-14, -16,-21.5, -3,-21.5, -3,-19, -19,-14);
  panel("#d2f3f6", -15,-14, -9,-21.5, -6.5,-21.5, -12.5,-14);
  panel("#40576b", -19,-14, -13,-22, -12,-22, -18,-14);

  panel("#859dad", -36,-10, -1,-14, 50,-14, 60,-16, 64,-7, 57,1, -23,1);
  panel("#d5dfe3", -36,-10, -1,-14, 50,-14, 60,-16, 58,-11, -29,-7);
  panel("#f2f3e9", -35,-10, 0,-14, 52,-14, 50,-13, -32,-9);
  panel("#153855", -35,-8, 61,-11, 63,-7, 56,1, -24,1);
  panel("#275673", -33,-8, 60,-10, 54,-8, -26,-5);
  panel("#d77338", -33,-8, -19,-8.5, -21,-7, -31,-6.5);
  for (let x = 4; x < 53; x += 6) {
    strip("#354d5f", x, -12.75, 3.5, 1.75);
    strip("#8cbace", x, -12.75, 2, 0.75);
  }
  for (let x = -21; x < 55; x += 6) strip("#7294a6", x, -5, 0.75, 0.75);
}

export function drawVehicle(ctx: CanvasRenderingContext2D, actor: ActorBase, x: number, y: number, drawWave: RegionLayer["draw"]): boolean {
  // 19 号还共用直升机与沉没动画。沉没首帧也用组 8，必须先判动作。
  if (actor.typeId !== ActorType.HelicopterBoss || (actor.actionCode & FLIP_VERTICAL_BIT)) return false;
  const action = actor.actionCode & SEQUENCE_MASK;
  if (action < 1 || action > 4) return false;
  const def = actor.spriteDef;
  const group = def["actionFrameGroups"][action]?.[actor.frameIndex];
  if (group === undefined || group < 2 || group > 8) return false;
  const tiles = def["groupTileIndices"][group];
  const last = tiles.length - 1;
  const wave = tiles[last];
  const sheet = def["tileSheet"];
  const image = sheet.imageFrames[actor.palette];
  if (!image || (wave !== 23 && wave !== 24)) return false;

  ctx.save();
  ctx.translate(x, y);
  if (actor.actionCode & MIRROR_FLAG) ctx.scale(-1, 1);
  // 原画的第 6、8 组船身下沉一像素，水线始终不动。
  ctx.save();
  if (group === 6 || group === 8) ctx.translate(0, 1);
  hull(ctx, group);
  ctx.restore();
  const w = sheet["cellWidth"][wave], h = sheet.cellHeight[wave];
  ctx.translate(def.groupTileOffsetX[group][last], def.groupTileOffsetY[group][last]);
  drawWave(image, sheet["cellSrcX"][wave], sheet["cellSrcY"][wave], w, h);
  ctx.restore();
  return true;
}
