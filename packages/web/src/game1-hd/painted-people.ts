import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { drawUnit, wardrobe } from "../hd/uniform.ts";
import { load } from "../hd/view.ts";
import type { drawActor } from "./actors.ts";

export async function loadPeople(): Promise<typeof drawActor> {
  const sheet = await load("game1-hd/a-people.webp");

  // 二人都会在下一关简报中再出现。按原包拆回各自的小图，实战与过场共用。
  const expert = wardrobe((p, id) => {
    const { ctx } = p;
    // 两张原画的领口相差 527 像素。转头时保留第一张的衣身和鞋，
    // 把下巴、白须与压在衣领上的阴影一起移入 14×21 的头部框。
    ctx.imageSmoothingQuality = "high";
    if (id === 0) {
      ctx.drawImage(sheet, 127, 98, 388, 756, 0, -13, 22, 43);
      ctx.clearRect(1, 0, 14, 4.25);
    } else {
      ctx.beginPath();
      ctx.rect(0, 0, 14, 17.25);
      ctx.clip();
      ctx.drawImage(sheet, id === 1 ? 127 : 654, 98, 388, 756, -1, 0, 22, 43);
      // 黑框蓝镜片后的小瞳孔与头部一同转向。
      const right = id === 2;
      for (const x of right ? [11, 13] : [1.35, 3.55]) {
        p.line(`M${x} 7.77v.87`, "#152639", .53);
        p.line(`M${x - .22} 8v.08`, "#fbffff", .32);
      }
    }
    // 大褂的亮面依原包偏米白，保留棕色褶皱和脸部的肤色。
    const pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    const rgba = pixels.data;
    for (let i = 0; i < rgba.length; i += 4) {
      const r = rgba[i], b = rgba[i + 2];
      if (!rgba[i + 3] || r < b || b < 72 || r - b > 80) continue;
      const lift = Math.min((b - 72) / 4, 24, 80 - (r - b));
      rgba[i] += lift;
      rgba[i + 1] += 1.35 * lift;
      rgba[i + 2] += 1.55 * lift;
    }
    ctx.putImageData(pixels, 0, 0);
  });
  const captive = wardrobe((p, id) => {
    const c = p.ctx;
    c.imageSmoothingQuality = "high";
    if (id === 2) {
      // 额外的红色标记只在原包受击姿势中出现。
      p.shape("M2.7 .4L5.9 .3 7.9 1.6 10 2.2V4L6 4.9 3 6.4 4 4 2.8 3.3 4.6 2Z",
        p.wash(0, 6, "#db081c", "#ff2229", "#fe061d", "#c80418"), 0);
      p.line("M.8 1.1L1.9 1.7M.4 3.7L1.8 3.6M1.7 5.1L1.1 5.9", "#fc0521", .77);
      return;
    }
    // 头发比身体靠左一格，沿第七行分片。
    const hair = id === 0;
    c.drawImage(sheet, 1143, 270, 414, 582, hair ? 0 : -1, hair ? 0 : -7, 24, 33);
    if (hair) return;
    // 还原特工胸前的白边与束带折角，受击标记的末端须贴到衣服。
    p.shape("M6.7 8.4L8.9 9.1 9.6 16.5 6.2 17.8 4.7 17.3 4.1 11.4Z",
      p.wash(9, 17, "#363300", "#8a8c27", "#332811", "#34240f"), .51);
    for (const i of [0, 1, 2]) {
      const y = 11 + 2.17 * i;
      p.shape(`M4.5 ${y}Q6 ${y - .8} 10 ${y - 1.45}l.45 1.3 -5.6 1.65Z`,
        p.wash(y - 1.6, y + 1.5, "#723212", "#a54819", "#3c160a"), .32);
      p.line(`M5 ${y + .2}L9.9 ${y - 1.15}`, "#db7a35", .21);
    }
    p.line("M5.8 13.5L9.5 12.4M7.4 16.7L9.3 16.2", "#f5e0bc", .55);
    p.shape("M4.6 13.2L6.1 14.3 5.9 16.8 5.1 16.4ZM8 14.4L9.8 13.7 11.9 13.6 11.3 14.5 10.2 14.6Z" +
      "M3.3 19.7L4.5 21.8 5.4 22.7 4 22.6 3.3 21ZM9.6 19L10.8 20.1 11 22.1 9.9 21.5Z",
      p.wash(12, 23, "#8b1610", "#ff272d", "#6a150f", "#d52027", "#8b1413"), 0);
  });

  return (ctx, actor, x, y) => {
    const { typeId, frameIndex, currentFrame, spriteDef: def } = actor;
    const art = typeId === ActorType.RescueTargetNpc ? expert : typeId === ActorType.CaptureTrigger ? captive : undefined;
    if (!art || actor.orientation !== 0) return false;
    const group = def["sequencePoseIndices"][frameIndex & SEQUENCE_MASK]?.[currentFrame];
    if (group === undefined) return false;
    const atlas = def["atlas"];
    return drawUnit(ctx, x, y, !!(frameIndex & MIRROR_FLAG), !!(frameIndex & FLIP_VERTICAL_BIT),
      def["poseModuleFrames"][group], def.poseModuleOffsetX[group], def.poseModuleOffsetY[group],
      atlas.widths, atlas.heights, 0, art);
  };
}
