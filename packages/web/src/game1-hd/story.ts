import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { ActorType, GameState } from "../../../game1/src/constants.ts";
import { load } from "../hd/view.ts";
import { paintedPanel } from "./hud.ts";
import { drawProp } from "./props.ts";
import { drawVehicle } from "./vehicle.ts";

type Ctx = CanvasRenderingContext2D;
type Pose = Parameters<typeof drawVehicle>[1];

export async function loadStory(hero: HTMLImageElement) {
  const [jeep, objects] = await Promise.all([
    load("game1-hd/a-story-jeep.webp"), load("game1-hd/a-story-props.webp"),
  ]);

  // 复用原包的电台拼帧，天线穿过简报上沿的部分仍交给原作遮罩。
  function radio(c: Ctx, frame: number) {
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(objects, 840, 56, 28, 63, 32, -37, 4, 30);
    c.drawImage(objects, 840, 119, 28, 32, 32, -7, 4, 5);
    c.drawImage(objects, 618, 151, 340, 195, 0, -2, 49, 36);
    // 表盘下方的红色短键与指示灯分开，三帧都保留。
    c.fillStyle = "#1c110e";
    c.fillRect(24, 27, 6, 2.5);
    c.fillStyle = "#d84426";
    c.fillRect(24.5, 27.25, 5, 1.75);
    c.fillStyle = "#ff9470";
    c.fillRect(24.75, 27.25, 4.5, .5);
    // 依次点亮四盏灯中的前三盏，话筒右下方的信号同帧延伸。
    c.fillStyle = "#39251bee";
    for (let i = frame + 1; i < 4; i++) c.fillRect(17.4 + i * 4, 22.4, 2.4, 2.7);
    for (let i = 0; i <= frame; i++) {
      c.fillStyle = "#adcde1";
      c.fillRect(48 + i * 4, 36 + i * 4, 4, 1);
      c.fillStyle = "#e8fbff";
      c.fillRect(51 + i * 4, 34 + i * 4, 1, 2);
    }
  }

  return {
    panel: paintedPanel(hero),
    title(c: Ctx) {
      c.save();
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(objects, 68, 92, 384, 252, 4.5, 0, 48, 31.5);
      c.restore();
    },
    illustration(ctx: Ctx, pose: Pose, x: number, y: number) {
      const screen = GameScreen.instance;
      if (pose.typeId === ActorType.AtvVehicleBoss && screen?.state === GameState.MainMenu) {
        return drawVehicle(ctx, pose, x, y, jeep, true);
      }
      if (pose.typeId === ActorType.LevelExitGate && screen?.levelIndex === 0) {
        return drawProp(ctx, pose, x, y, radio);
      }
      return false;
    },
  };
}
