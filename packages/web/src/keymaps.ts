// ⚠️ 两游戏键码体系不同（均不调用 getGameAction，直接 switch 原始 keyCode）：
//   game1 方向 = 键码 1/6/2/5（h_I），game2 方向 = 50/52/54/56（d_I）。故必须分游戏配键。
export const GAME1_KEYMAP: Record<string, number> = {
  ArrowUp: 1, KeyW: 1,
  ArrowDown: 6, KeyS: 6,
  ArrowLeft: 2, KeyA: 2,
  ArrowRight: 5, KeyD: 5,
  Space: 48, KeyJ: 48, Enter: 48, // 主动作/确定（h_I: 48→bit16）
  KeyK: 35, // bit32
  KeyL: 51, // bit2048
  KeyI: 49, // bit1024
  KeyP: -6, // 暂停（keyPressed: -6 在关卡内→暂停）
  Escape: -7, Backspace: -7, // 退出关卡 / 暂停时恢复（keyPressed: -7）
  // 原始数字键直通（含 4/6：原版 h_I 对键码 52/54 有 case，52→换弹、54→手雷，补齐别名）
  Digit0: 48, Digit1: 49, Digit2: 50, Digit3: 51, Digit4: 52, Digit5: 53, Digit6: 54, Digit7: 55, Digit8: 56, Digit9: 57,
  NumpadMultiply: 42, // 手机 * 键（h_I: 42→bit16 开火，与 空格/0/7/8 同效）
};
export const GAME2_KEYMAP: Record<string, number> = {
  ArrowUp: 50, KeyW: 50,
  ArrowDown: 56, KeyS: 56,
  ArrowLeft: 52, KeyA: 52,
  ArrowRight: 54, KeyD: 54,
  Space: 53, Enter: 53, KeyJ: 53, // 开火/确定（d_I: 53→bit16）
  KeyK: 49, // bit64
  KeyL: 51, // bit128
  KeyU: 55, // bit2048
  KeyI: 57, // bit1024
  KeyO: 42, // bit4096
  KeyP: 21, // 软键（bit16384）
  Escape: 22, Backspace: 22, // 软键 / 返回·跳过（d_I: 22）
  Digit1: 49, Digit2: 50, Digit3: 51, Digit4: 52, Digit5: 53, Digit6: 54, Digit7: 55, Digit8: 56, Digit9: 57, Digit0: 48,
};
