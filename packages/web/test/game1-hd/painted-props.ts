import { SpriteDef } from "../../../game1/src/SpriteDef.ts";
import { MIRROR_FLAG } from "../../../game1/src/constants.ts";
import { paintedProps } from "../../src/game1-hd/painted-props.ts";
import { load } from "../../src/hd/view.ts";

// 在独立按键测试结束后，按 a.bin 的动作表补查通关路线没采到的姿势。
export async function checkProps() {
  const draw = paintedProps(await load("game1-hd/a-supply.webp"));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.scale(4, 4);
  const empty = canvas.toDataURL();
  for (const [typeId, count] of [[3, 3], [10, 5], [11, 1], [14, 3], [15, 2],
    [16, 4], [19, 2], [20, 4], [21, 3], [22, 5]]) {
    const spriteDef = SpriteDef.loadFromBin(typeId)!;
    const seen = new Map<number, string>();
    spriteDef["sequencePoseIndices"].forEach((seq, frameIndex) => seq.forEach((group, currentFrame) => {
      if (seen.has(group)) return;
      const actor = { typeId, spriteDef, currentFrame, frameIndex, orientation: 0, drawParam: 0 };
      const label = `首关物件 ${typeId} 姿势 ${group}`;
      function render(flags: number) {
        c.clearRect(0, 0, 96, 96);
        const ok = draw(c, { ...actor, frameIndex: frameIndex | flags }, 48, 48);
        if (!ok) throw new Error(label + " 没有高清绘制");
        return canvas.toDataURL();
      }
      const image = render(0);
      if ((image === empty) !== (typeId === 10 && group === 4)) throw new Error(label + " 空帧不符");
      if (typeId === 22 && group === 4) {
        if (seen.get(2) !== image) throw new Error(label + " 洞口箭头没有落回");
      } else if ([...seen.values()].includes(image)) throw new Error(label + " 动画重复");
      seen.set(group, image);
      if (typeId === 19) {
        const alpha = c.getImageData(0, 0, 384, 384).data;
        render(MIRROR_FLAG);
        const mirror = c.getImageData(0, 0, 384, 384).data;
        for (let i = 0; i < 384 * 384; i++) {
          if (Math.abs(alpha[4 * i + 3] - mirror[4 * (i + 383 - 2 * (i % 384)) + 3]) > 2) {
            throw new Error(label + " 木箱翻转错位");
          }
        }
      }
    }));
    if (seen.size !== count) throw new Error(`首关物件 ${typeId} 只核对了 ${seen.size}/${count} 个姿势`);
  }
}
