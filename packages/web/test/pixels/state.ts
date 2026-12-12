import type { GameMIDlet as Game1 } from "@red-devil/game1";
import type { GameMIDlet as Game2 } from "@red-devil/game2";
import type { GameScreen } from "../../../game1/src/GameScreen.ts";
import type { PlayerActor as Player2 } from "../../../game2/src/PlayerActor.ts";

// 与 StateTrace.java 的 CSV 顺序一致。只导入类型，Node 端可独立加载列名来报告首处差异。
export const stateFields = [
  "frameCounter", "uiState", "levelIndex", "uiStep", "menuSelection", "sceneSubState",
  "cameraX", "cameraY", "cameraVelX", "cameraVelY",
  "heldAction", "inputAction", "inputReadIndex", "inputWriteIndex",
  "inputQueue[0]", "inputQueue[1]", "inputQueue[2]", "inputQueue[3]",
  "playerX", "playerY", "velX", "velY", "targetVelX", "targetVelY", "accelX", "accelY",
  "actionCode", "animationFrame", "actionId", "playerFlags", "health", "weaponIndex", "magazineAmmo", "grenadeCount",
  "save[0]", "save[1]", "save[2]", "save[3]", "save[4]",
] as const;

// 连续通关额外读取一代当前 Boss 或二代最终 Boss，旧场景的状态列和指纹不变。
export const campaignFields = [...stateFields, "bossX", "bossY", "bossHealth", "bossWaves"] as const;

/** 每次 repaint 后采样。直接读取输入队列和内存中的有符号存档字节，不消费按键或读写存储。 */
export function captureState(s: Game1["screen"] | Game2["canvas"], game: 1 | 2): string {
  const player = s.player;
  const camera = [s.cameraX, s.cameraY, s.cameraVelX, s.cameraVelY];
  const motion = [
    player?.posX, player?.posY, player?.velX, player?.velY,
    player?.targetVelX, player?.targetVelY, player?.accelX, player?.accelY,
  ];
  if (game === 1 && "state" in s) {
    const screen = s.constructor as typeof GameScreen;
    const p = s.player;
    return [
      s.frameCounter, s.state, s.levelIndex, s.stateTimer, s.menuSelection, null, ...camera,
      s.heldKeyAction, null, screen["inputReadIndex"], screen["inputWriteIndex"], ...screen["inputQueue"],
      ...motion, p?.frameIndex, p?.currentFrame, p?.actionId, p?.stateFlags,
      p?.health, p?.weaponIndex, p?.magazineAmmo, p?.grenadeCount,
      ...screen.saveData, null, null,
    ].join(",");
  }
  if (game === 2 && "uiState" in s) {
    const midlet = s.midlet.constructor as typeof Game2;
    const p = s.player;
    const ammo = p ? (p.constructor as typeof Player2).ammoCurrent : undefined;
    return [
      s.globalFrame, s.uiState, s.levelIndex, s.subState, s.menuSelection, s.scene?.subState, ...camera,
      s.heldAction, s.inputAction, null, null, null, null, null, null,
      ...motion, p?.actionCode, p?.frameIndex, p?.frameGroupIndex, p?.reserved,
      p?.health, p?.currentWeaponIndex, ammo?.[p.currentWeaponIndex], ammo?.[2],
      ...midlet.saveRecord,
    ].join(",");
  }
  throw new Error("状态采样收到的画布与游戏代数不符");
}
