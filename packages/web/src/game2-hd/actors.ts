import type { ActorBase } from "../../../game2/src/ActorBase.ts";
import { ActorType, FLIP_VERTICAL_BIT, MIRROR_FLAG, SEQUENCE_MASK } from "../../../game2/src/constants.ts";
import { drawUnit } from "../hd/uniform.ts";
import { playerArt } from "./player.ts";
import { crew, officer } from "./troops.ts";

type ActorFrame = Pick<ActorBase, "typeId" | "spriteDef" | "actionCode" | "frameIndex" | "palette">;

// 高清层只替换原图集中的部件。坐标、顺序、旋转、朝向和出场时机均由本帧的原作拼图决定。
export function drawActor(ctx: CanvasRenderingContext2D, actor: ActorFrame, x: number, y: number): boolean {
  const type = actor.typeId;
  const def = actor.spriteDef;
  const hero = type === ActorType.Player, npc = type === ActorType.NavalOfficerNpc;
  // 第 5 类的名称来自场景逻辑，实际小图是白色头饰的蹲姿士兵。
  if (!(hero || npc || type === ActorType.RiflemanGrunt || type === ActorType.VehicleGunner ||
    type === ActorType.GrenadierGrunt || type === ActorType.SentryGrunt || type === ActorType.TurretEmplacement)) return false;
  const action = actor.actionCode;
  const group = def["actionFrameGroups"][action & SEQUENCE_MASK]?.[actor.frameIndex];
  if (group === undefined) return false;
  const atlas = def["tileSheet"];
  return drawUnit(ctx, x, y, !!(action & MIRROR_FLAG), !!(action & FLIP_VERTICAL_BIT),
    def["groupTileIndices"][group], def.groupTileOffsetX[group], def.groupTileOffsetY[group],
    atlas["cellWidth"], atlas.cellHeight, hero || npc ? 0 : 3 + actor.palette,
    hero ? playerArt : npc ? officer : crew);
}
