// 浏览器测试专用。按原包动作表枚举可达的拼帧，原版和高清各画一次，不推进游戏。
import { Graphics, Image } from "@red-devil/j2me-shim";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { SpriteAtlas } from "../../../game1/src/SpriteAtlas.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { drawActor as drawFirst } from "../../src/game1-hd/actors.ts";
import { drawActor as drawSecond } from "../../src/game2-hd/actors.ts";
import { load, loadCast } from "../../src/hd/view.ts";

type Sample = { group: number; action: number; frame: number };
type Draw = (sample: Sample, original: Graphics, hd: CanvasRenderingContext2D) => boolean;

// 两代全身、闪光和抛出物件在原坐标系合计覆盖 x[-22,41)、y[-60,15)。
const width = 76, height = 84, x = 30, y = 64, scale = 3;
const columns = 3, perPage = columns * 4, cellW = width * scale, labelH = 28, rowH = height * scale + labelH;

function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

function sheets(table: Int16Array[], expected: number, draw: Draw): string[] {
  const unique = new Map<number, Sample>();
  table.forEach((frames, action) => frames.forEach((group, frame) => {
    if (!unique.has(group)) unique.set(group, { group, action, frame });
  }));
  if (unique.size !== expected) throw new Error(`原包主角拼帧数量变更，预期 ${expected}，实际 ${unique.size}`);
  const samples = [...unique.values()].sort((a, b) => a.group - b.group);
  const frames = new Map<string, number>();
  const results: string[] = [];
  const classic = surface(width, height);
  const hd = surface(cellW, height * scale);
  const blank = hd.canvas.toDataURL();
  hd.scale(scale, scale);
  for (let start = 0; start < samples.length; start += perPage) {
    const page = samples.slice(start, start + perPage);
    const sheet = surface(columns * cellW * 2, Math.ceil(page.length / columns) * rowH);
    sheet.fillStyle = "#73777b";
    sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height);
    sheet.font = "bold 15px monospace";
    page.forEach((sample, index) => {
      const left = index % columns * cellW * 2, top = Math.floor(index / columns) * rowH;
      classic.clearRect(0, 0, width, height);
      hd.clearRect(0, 0, width, height);
      classic.save(); // 原版拼帧器每次 setClip 都会替换当前裁剪。
      const drawn = draw(sample, new Graphics(classic, width, height), hd);
      classic.restore();
      if (!drawn) throw new Error(`主角拼帧 ${sample.group} 缺少高清姿势`);
      const png = hd.canvas.toDataURL();
      if (png === blank) throw new Error(`主角拼帧 ${sample.group} 高清画面为空`);
      const duplicate = frames.get(png);
      if (duplicate !== undefined) throw new Error(`主角拼帧 ${duplicate} 和 ${sample.group} 被合成相同画面`);
      frames.set(png, sample.group);
      sheet.fillStyle = "#272b30";
      sheet.fillRect(left, top, cellW * 2, labelH);
      sheet.fillStyle = "#f0f2f4";
      sheet.fillText(`组 ${sample.group}  原版`, left + 10, top + 19);
      sheet.fillStyle = "#ffda87";
      sheet.fillText("高清", left + cellW + 8, top + 19);
      sheet.fillStyle = "#bdc4ca";
      sheet.fillText(`动作 ${sample.action} · 帧 ${sample.frame}`, left + cellW * 2 - 138, top + 19);
      sheet.fillStyle = "#575d62";
      sheet.fillRect(left, top + labelH + y * scale, cellW * 2, 1);
      sheet.fillRect(left, top, 1, rowH);
      sheet.drawImage(classic.canvas, left, top + labelH, cellW, height * scale);
      sheet.drawImage(hd.canvas, left + cellW, top + labelH, cellW, height * scale);
    });
    results.push(sheet.canvas.toDataURL());
  }
  return results;
}

/** 在首关已载入人物后调用。仅借用精灵定义，不调用 player.paint 或构造新演员。 */
export async function contact(game: 1 | 2): Promise<string[]> {
  const cast = await loadCast();
  if (game === 1) {
    const hero: GameScreen["player"] = Object.create(GameScreen.instance.player);
    const def = hero.spriteDef;
    // 一代原版拼帧会借用全局调色缓冲并分配合成图序号。同步输出后恢复现场。
    const pixels = SpriteAtlas.pixelBuffer.slice(), serial = Image["synthSeq"];
    try {
      return sheets(def["sequencePoseIndices"], 50, ({ action, frame }, original, hd) => {
        hero.frameIndex = action;
        hero.currentFrame = frame;
        def.paintSequenceFrame(original, x, y, action, frame, hero.drawParam, hero.orientation);
        return drawFirst(hd, hero, x, y, cast);
      });
    } finally {
      SpriteAtlas.pixelBuffer.set(pixels);
      Image["synthSeq"] = serial;
    }
  }
  const art = { ...cast, navy: await load("game2-hd/navy.webp") };
  const hero: GameCanvas["player"] = Object.create(GameCanvas.instance.player);
  // drawCell 会写入 currentImage，给样本独立的图集对象，原角色继续使用游戏的图集。
  const def: typeof hero.spriteDef = Object.create(hero.spriteDef);
  def["tileSheet"] = Object.create(hero.spriteDef["tileSheet"]);
  hero.spriteDef = def;
  return sheets(def["actionFrameGroups"], 57, ({ action, frame }, original, hd) => {
    hero.actionCode = action;
    hero.frameIndex = frame;
    def.drawFrame(original, x, y, action, frame, hero.palette, hero.drawAlpha);
    return drawSecond(hd, hero, x, y, art);
  });
}
