import { MIRROR_FLAG, FLIP_VERTICAL_BIT } from "../../../game1/src/constants.ts";
import type { drawActor } from "../../src/game1-hd/actors.ts";
import type { SpriteDef } from "../../../game1/src/SpriteDef.ts";

// 从动作表枚举全部引用，检查合成结果。只查整张图是否非空会漏掉掌心、指节和短暂特效。
export function checkPlayer(draw: typeof drawActor, spriteDef: SpriteDef) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 448;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.scale(4, 4);
  c.imageSmoothingEnabled = false;
  type Color = (r: number, g: number, b: number) => boolean;
  const skin: Color = (r, g, b) => r > 152 && r > g + 32 && g > b + 18;
  const red: Color = (r, g, b) => r > 180 && g < 73 && b < 84;
  const light: Color = (r, g, b) => r > 225 && g > 195 && b > 135;
  const green: Color = (r, g, b) => g > r + 9 && g > b + 6 && g >= 60;
  const hand: Record<number, [number, number]> = { 19: [-10, -12], 20: [-14, -36], 23: [-12, -9], 24: [-15, -30] };
  const wrist: Record<number, [number, number]> = { 49: [3, -10], 50: [-4, -11], 51: [2, -11] };
  let count = 0;
  spriteDef["sequencePoseIndices"].forEach((seq, action) => seq.forEach((group, currentFrame) => {
    for (const flags of [0, MIRROR_FLAG, FLIP_VERTICAL_BIT, MIRROR_FLAG | FLIP_VERTICAL_BIT]) {
      const label = `红帽 ${action}/${currentFrame} 姿势 ${group} 朝向 ${flags >>> 30}`;
      const actor = { typeId: 0, spriteDef, frameIndex: action | flags, currentFrame, drawParam: 0, orientation: 0 };
      c.clearRect(0, 0, 112, 112);
      if (!draw(c, actor, 56, 56)) throw new Error(label + " 未使用高清画面");
      function hits(x: number, y: number, w: number, h: number, color: Color) {
        const left = 56 + (flags & MIRROR_FLAG ? -x - w : x);
        const top = 56 + (flags & FLIP_VERTICAL_BIT ? -y - h : y);
        const data = c.getImageData(left * 4, top * 4, w * 4, h * 4).data;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] > 128 && color(data[i], data[i + 1], data[i + 2])) n++;
        }
        return n;
      }
      if (hand[group]) {
        const [x, y] = hand[group];
        const fingers = hits(x - 2.5, y + (group % 2 ? -2.5 : .5), 3.5, 2, skin);
        const thumb = hits(x + 1.5, y - 1, 2, 2.5, skin);
        if (fingers < 21 || thumb < 9) throw new Error(label + " 掌中物遮住了手指");
        if (hits(x - 3, y - 2.5, 5, 5, green) < 70 || hits(x - 5, y - 3, 3, 6, red) < 5) {
          throw new Error(label + " 缺少青绿掌中物或左端红点");
        }
      } else if ((group === 21 || group === 25 || group === 28) && hits(-22, -42, 14, 36, red)) {
        throw new Error(label + " 空手动作仍显示掌中物");
      }
      if (wrist[group] && hits(...wrist[group], 3, 2, skin) < 12) throw new Error(label + " 换手时手指被膝盖裁掉");
      if (group === 16 || group === 22) {
        const top = group === 16 ? -23 : -18;
        if (hits(27, top - 3, 13, 6, light) < 80 || hits(27, top - 3, 13, 6, red) < 80 ||
            hits(24, top - 6, 5, 3, light) < 5 || hits(24, top + 3, 5, 3, light) < 5) {
          throw new Error(label + " 闪光或上下两条短火星缺失");
        }
      } else if (hits(31, -29, 10, 17, light)) throw new Error(label + " 残留闪光");
      if ((group === 31 || group === 33 || group === 46) && hits(2, -18, 17, 11, red) < 16) {
        throw new Error(label + " 缺少受击标记");
      }
      if (group === 44 && hits(-13, -32, 5, 5, (r, g, b) => Math.min(r, g, b) > 140) < 13) {
        throw new Error(label + " 缺少弧光前的散点");
      }
      // 举拳时近侧手臂在肩后，腾空时远侧手臂抬高，两处都不能残留原来的握持手。
      if (group === 28 && (hits(-15, -39, 8, 10, skin) < 120 || hits(-3, -21, 11, 5, skin) > 35) ||
          group === 45 && hits(11, -20, 7, 6, skin) > 25) throw new Error(label + " 抬臂与握持手重叠");
      count++;
    }
  }));
  if (count !== 69 * 4) throw new Error("红帽动作帧数变更 " + count);
}
