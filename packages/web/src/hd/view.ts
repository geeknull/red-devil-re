export type OnFailure = (error: unknown) => void;

export async function load(path: string) {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + path;
  await image.decode();
  return image;
}

export async function loadCast() {
  const [cast, turns, action, stance, low, legs, events, guards, scout, reactions] = await Promise.all([
    load("deck/cast.png"), load("deck/turns.png"), load("game1-hd/action.webp"), load("game1-hd/stance.webp"),
    load("game1-hd/low.webp"), load("game1-hd/legs.webp"), load("game1-hd/events.webp"),
    load("game1-hd/guards.webp"), load("game1-hd/scout.webp"), load("game1-hd/reactions.webp"),
  ]);
  return { cast, turns, action, stance, low, legs, events, guards, scout, reactions };
}

export function context(canvas: HTMLCanvasElement) {
  // 绘制中断后重试，清空前一轮可能未恢复的变换和裁剪。
  canvas.width = 704;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(4, 0, 0, 4, 0, 0);
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 原作的 paint 会吞掉异常并跳过余下逻辑。第二屏出错时隔离该错误，
// 让本帧仍能完成 HUD、雨线随机数和其余角色的处理。
export function protect(onFailure: OnFailure) {
  return function isolate<A extends unknown[], R>(draw: (...args: A) => R) {
    return (...args: A) => {
      try {
        return draw(...args);
      } catch (error) {
        onFailure(error);
      }
    };
  };
}
