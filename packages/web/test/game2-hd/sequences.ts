import { Graphics } from "@red-devil/j2me-shim";
import { SpriteDef } from "../../../game2/src/SpriteDef.ts";
import { loadArt } from "../../src/game2-hd/index.ts";

// 原始 JAR 的 tjge.d.b(id) 逐序列调用 def.a(g,88,102,序列|翻转,帧,配色,0)。
// 取 FreeJ2ME-Plus 里每屏的 RGB 摘要，按下方 CSV 格式合并后再做一次 SHA-256。
async function digest(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, "0")).join("");
}

export async function checkSequences() {
  function surface(scale: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 176 * scale;
    canvas.height = 204 * scale;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(scale, scale);
    return ctx;
  }
  const classic = surface(1), hd = surface(4);
  const paint = await loadArt(hd);
  hd.imageSmoothingEnabled = false;
  const small = surface(1);
  const rgb = new Uint8Array(176 * 204 * 3);
  const groups = new Set<string>();
  const rows: string[] = [];
  const variants = new Map<string, string>();
  for (let typeId = 0; typeId < 23; typeId++) {
    const spriteDef = SpriteDef.loadFromArchive(typeId)!;
    const colors = spriteDef["tileSheet"].imageFrames.length;
    for (const [action, sequence] of spriteDef["actionFrameGroups"].entries()) {
      for (const [frameIndex, group] of sequence.entries()) {
        groups.add(typeId + "/" + group);
        for (let palette = 0; palette < colors; palette++) {
          for (let i = 0; i < 4; i++) {
            const actionCode = action | (i << 30);
            const key = [typeId, action, frameIndex, group, palette, i].join(",");
            classic.save();
            classic.fillStyle = "#404447";
            classic.fillRect(0, 0, 176, 204);
            spriteDef.drawFrame(new Graphics(classic, 176, 204), 88, 102, actionCode, frameIndex, palette, 0);
            classic.restore();
            const rgba = classic.getImageData(0, 0, 176, 204).data;
            for (let j = 0, k = 0; j < rgba.length; j += 4) {
              rgb[k++] = rgba[j];
              rgb[k++] = rgba[j + 1];
              rgb[k++] = rgba[j + 2];
            }
            const hash = await digest(rgb);
            rows.push(key + "," + hash + "\n");

            hd.clearRect(0, 0, 176, 204);
            if (!paint({ typeId, spriteDef, actionCode, frameIndex, palette }, 88, 102)) {
              throw new Error("姿势未被高清绘制接管 " + key);
            }
            small.clearRect(0, 0, 176, 204);
            small.drawImage(hd.canvas, 0, 0, 176, 204);
            const pixels = small.getImageData(0, 0, 176, 204).data;
            compareMasks(rgba, pixels, key);
            // 同方向的原包画面只要有变化，高清层就不能复用完全相同的画面。
            if (i === 0) {
              const signature = await digest(new Uint8Array(pixels.buffer));
              const previous = variants.get(signature);
              if (previous && previous !== hash) throw new Error("不同姿势或配色被合成同一画面 " + key);
              variants.set(signature, hash);
            }
            if (typeId === 0 && i === 0 && palette === 0) checkHero(hd, group);
          }
        }
      }
    }
  }
  if (groups.size !== 217 || rows.length !== 1928) throw new Error("二代动作表覆盖范围改变");
  if (variants.size !== 350) throw new Error("独立画面数变化 " + variants.size);
  const actual = await digest(new TextEncoder().encode(rows.join("")));
  if (actual !== "92c2d1fd0fb2b7bd07baff36bd0e1a6167171f593bcaaa7bc1545d51b70ea9ae") {
    throw new Error("二代全部拼帧的经典整屏摘要与原始 JAR 不符 " + actual);
  }
  console.log("二代 23 类、217 组拼帧共 1,928 项原始 JAR 摘要、高清轮廓与配色检查通过");
}

// 原版与高清的同一帧均已对齐到 176×204。允许重画边缘，双向检查缺失和多余的轮廓。
function compareMasks(a: Uint8ClampedArray, b: Uint8ClampedArray, key: string) {
  const classic = (p: number) => a[p] !== 64 || a[p + 1] !== 68 || a[p + 2] !== 71;
  const painted = (p: number) => b[p + 3] >= 48;
  function nearby(i: number, test: (p: number) => boolean) {
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) if (test(i + (y * 176 + x) * 4)) return 1;
    }
    return 0;
  }
  let src = 0, dst = 0, hitA = 0, hitB = 0;
  for (let i = 0; i < a.length; i += 4) {
    const original = classic(i), hd = painted(i);
    if (original) {
      src++;
      hitA += hd ? 1 : nearby(i, painted);
    }
    if (hd) {
      dst++;
      hitB += original ? 1 : nearby(i, classic);
    }
  }
  if (!src || !dst || hitA < src * .93 || hitB < dst * .93) {
    throw new Error(`轮廓偏差 ${key} 原图 ${hitA}/${src}，高清 ${hitB}/${dst}`);
  }
}

// 缺一星火、手中物或划过肩膀的小片，整个人的轮廓仍可能过关。
function checkHero(ctx: CanvasRenderingContext2D, group: number) {
  function colors(x: number, y: number, w: number, h: number) {
    const data = ctx.getImageData((88 + x) * 4, (102 + y) * 4, w * 4, h * 4).data;
    let skin = 0, steel = 0, flame = 0, light = 0, edge = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 100) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > 115 && r > g * 1.25 && g > b * 1.2) skin++;
      if (b > r + 5 && b > 39 && g >= r) steel++;
      if (r > 231 && g > 120 && b < 195) flame++;
      if (r > 170 && g > 175 && b > 170) light++;
      edge++;
    }
    return { skin, steel, flame, light, edge };
  }
  const flash = new Map([[10, [24, -30]], [14, [24, -19]], [40, [25, 5]], [43, [-4, -60]]]).get(group);
  if (flash) {
    const [x, y] = flash, { flame, light } = colors(x, y, 10, 11);
    if (flame < 65 || light < 90) throw new Error("缺少闪光外缘或亮芯 " + group);
  }
  const hand = new Map([[11, [-15, -18]], [12, [-16, -42]], [18, [-17, -8]], [19, [-17, -29]]]).get(group);
  if (hand) {
    const [x, y] = hand, { steel, skin } = colors(x, y, 8, 8);
    if (steel < 50 || skin < 115) throw new Error("投掷握持缺失 " + group);
  }
  if ((group === 13 || group === 20) && colors(-17, group === 13 ? -42 : -29, 8, 8).steel) {
    throw new Error("松手后仍出现手中物 " + group);
  }
  if (group === 44 && colors(15, -15, 5, 5).light < 24) throw new Error("低头时漏画亮点");
  if (group === 54 && colors(0, -3, 12, 3).edge) throw new Error("背身迈步右靴应抬起");
}
