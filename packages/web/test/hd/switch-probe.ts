import type { GameScreen } from "../../../game1/src/GameScreen.ts";
import type { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { PlayerActor } from "../../../game2/src/PlayerActor.ts";
import { readCount } from "../game2-hd/panel.ts";

// 两代原包分别用青色和绿色标出当前槽位。逐槽检查上边线，避免整条底栏变绿也能通过。
function selected(canvas: HTMLCanvasElement, first: boolean, scale: number) {
  const y = first ? 195 : 192;
  const line = canvas.getContext("2d")!.getImageData(0, y * scale, canvas.width, 1).data;
  const result = [];
  for (let slot = 0; slot < (first ? 3 : 2); slot++) {
    const x = (first ? 76 + slot * 20 : 65 + slot * 27) * scale;
    const width = (first ? 16 : 23) * scale;
    let bright = 0;
    for (let i = x; i < x + width; i++) {
      const [r, g, b] = line.subarray(4 * i, 4 * i + 3);
      if (g > 180 && r < 110 && (first ? b > 145 : b < 110)) bright++;
    }
    if (bright >= width * 0.8) result.push(slot);
  }
  return result;
}

// 二代原包主角的 66、67 号图块在切换中交替。只看右臂，排除左侧同时飞出的物件。
// 这条独立回放里人物锚点固定为 (44,140)，站立和下蹲的手臂相差 12 像素。
function watchArm(canvas: HTMLCanvasElement, scale: number) {
  let previous: Uint32Array;
  return (pose: number) => {
    if (pose < 48 || pose > 53) return;
    const top = pose < 51 ? 103 : 115;
    const pixels = canvas.getContext("2d")!.getImageData(53 * scale, top * scale, 10 * scale, 15 * scale);
    const current = new Uint32Array(pixels.data.buffer);
    if (pose === 48 || pose === 51) previous = current;
    return current.reduce((n, p, i) => n + Number(p !== previous[i]), 0);
  };
}

// 在页面同一局游戏读取原始缓冲和两侧选框，不注入库存或改写角色状态。
export function switchRecorder(game: GameScreen | GameCanvas, hero: () => { calls: number; fallback: number }) {
  const first = "state" in game;
  const hd = document.querySelector<HTMLCanvasElement>("#hd-screen")!;
  const ctx = game["bufferCtx"]!;
  const native = ctx.canvas;
  const classicArm = watchArm(native, 1), hdArm = watchArm(hd, 4);
  const rgb = new Uint8Array((first ? 47 : 27) * native.width * native.height * 3);
  let cursor = 0;
  return async (capture: boolean) => {
    const { frames, state, level } = window.controls();
    const { calls, fallback } = hero();
    if (state !== 10 || level !== 0 || hd.hidden || fallback) throw new Error("切换时未正常绘制首关高清主角");
    const p = game.player;
    const slot = "weaponIndex" in p ? p.weaponIndex : p.currentWeaponIndex;
    const amount = "weaponIndex" in p ? p.magazineAmmo : PlayerActor.ammoCurrent[slot];
    const reserve = "weaponIndex" in p ? [99, p.ammoReserveB, p.ammoReserveC][slot] : PlayerActor.ammoReserve[slot];
    const pose = "weaponIndex" in p
      ? p.spriteDef["sequencePoseIndices"][p.frameIndex][p.currentFrame]
      : p.spriteDef["actionFrameGroups"][p.actionCode][p.frameIndex];
    const pixels = ctx.getImageData(0, 0, native.width, native.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      rgb[cursor++] = pixels[i];
      rgb[cursor++] = pixels[i + 1];
      rgb[cursor++] = pixels[i + 2];
    }
    const hash = cursor === rgb.length ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", rgb))) : null;
    return {
      frame: frames - 1, slot, amount, reserve, pose, calls, hash,
      count: readCount(hd, first),
      classic: selected(native, first, 1), hd: selected(hd, first, 4),
      arm: first ? undefined : { classic: classicArm(pose), hd: hdArm(pose) },
      images: capture ? [native.toDataURL(), hd.toDataURL()] : [],
    };
  };
}
