import type { ActorBase } from "../../../game1/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game1/src/constants.ts";
import { drawUnit } from "../hd/uniform.ts";
import { playerArt } from "./player.ts";
import { infantry } from "./troops.ts";
import { commander, prisoner, rescue } from "./people.ts";

type ActorFrame = Pick<ActorBase, "typeId" | "spriteDef" | "frameIndex" | "currentFrame" | "drawParam" | "orientation">;

// 高清层只替换原图集中的部件。坐标、顺序、旋转、朝向和出场时机均由本帧的原作拼图决定。
export function drawActor(ctx: CanvasRenderingContext2D, actor: ActorFrame, x: number, y: number): boolean {
  const type = actor.typeId;
  const def = actor.spriteDef;
  if (actor.orientation !== 0) return false;
  let art;
  switch (type) {
    case ActorType.Player: art = playerArt; break;
    case ActorType.ReconScoutEnemy:
    case ActorType.MeleeBomberEnemy: art = infantry; break;
    case ActorType.RescueTargetNpc: art = rescue; break;
    case ActorType.CaptureTrigger: art = prisoner; break;
    case ActorType.ScrollChaserHeavy: art = commander; break;
    default: return false;
  }
  const action = actor.frameIndex;
  const group = def["sequencePoseIndices"][action & SEQUENCE_MASK]?.[actor.currentFrame];
  if (group === undefined) return false;
  const atlas = def["atlas"];
  return drawUnit(ctx, x, y, !!(action & MIRROR_FLAG), !!(action & FLIP_VERTICAL_BIT),
    def["poseModuleFrames"][group], def.poseModuleOffsetX[group], def.poseModuleOffsetY[group],
    atlas.widths, atlas.heights, art === infantry ? actor.drawParam : 0, art);
}
