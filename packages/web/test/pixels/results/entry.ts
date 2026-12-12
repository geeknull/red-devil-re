import type { GameMIDlet as Game1 } from "@red-devil/game1";
import type { GameMIDlet as Game2 } from "@red-devil/game2";

// 与 ResultEntry.java 对应。每关由正常加载流程抵达，定向测试仅替代关内胜利条件。
export function enterResult(s: Game1["screen"] | Game2["canvas"], game: 1 | 2, expectedLevel: number): void {
  const first = "state" in s;
  const state = first ? s.state : s.uiState;
  if (first !== (game === 1) || state !== 10 || s.levelIndex !== expectedLevel) {
    throw new Error(`无法结算关卡 ${expectedLevel}，当前关卡 ${s.levelIndex}，状态 ${state}`);
  }
  if (first) {
    s.state = 16;
    s.heldKeyAction = 0;
    s.stateTimer = 0;
  } else {
    s.showResult(true);
  }
}
