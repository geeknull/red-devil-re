import type { Script } from "../fixture.ts";

// 每代只启动一次新游戏。固定结算时刻，防止关卡加载或进度偏移时脚本跟着漂移。
// 不计入自然通关覆盖。关号、存档、下一关加载、片尾和返回菜单都由游戏推进。
export function resultScript(game: 1 | 2): Script {
  const keys: Script["keys"] = [];
  function tap(frame: number, code: number) {
    keys.push([frame, code, 1], [frame + 1, code, 0]);
  }

  if (game === 1) {
    tap(100, 48);
    // 各关进入玩法后再跑 8 帧。任务五无入场动画，任务八多一段滚动过场。
    const settlements = [208, 325, 442, 559, 659, 776, 893, 1077];
    for (const frame of settlements) tap(frame + 5, 5);
    return { seed: 12345, save: [0, 0, 1], frames: 1230, settlements, keys };
  }

  tap(100, 53);
  tap(130, 22); // 跳过开场
  // 各关加载后跑 3 帧，再进入结算。待边框展开、统计出现后按右软键。
  const settlements = [137, 164, 191, 218, 245, 272, 299];
  for (const frame of settlements) tap(frame + 15, 22);
  return { seed: 54321, save: [0, 0, 1, 0, 0], frames: 360, settlements, keys };
}
