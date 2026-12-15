import { loadPlayer as loadSecondPlayer } from "../../src/game2-hd/painted-player.ts";
import { loadTroops as loadSecondTroops } from "../../src/game2-hd/painted-troops.ts";
import { checkSequences as checkSecondSequences } from "../game2-hd/sequences.ts";
// 浏览器测试专用。按原包动作表枚举可达的拼帧，原版和高清各画一次，不推进游戏。
import { Graphics, Image } from "@red-devil/j2me-shim";
import { GameScreen } from "../../../game1/src/GameScreen.ts";
import { SpriteDef as First } from "../../../game1/src/SpriteDef.ts";
import { SpriteDef as Second } from "../../../game2/src/SpriteDef.ts";
import { SpriteAtlas } from "../../../game1/src/SpriteAtlas.ts";
import { GameCanvas } from "../../../game2/src/GameCanvas.ts";
import { drawActor as drawFirst } from "../../src/game1-hd/actors.ts";
import { loadPlayer } from "../../src/game1-hd/painted-player.ts";
import { loadFoes } from "../../src/game1-hd/foes.ts";
import { loadPeople } from "../../src/game1-hd/painted-people.ts";
import { checkPlayer } from "../game1-hd/painted-player.ts";
import { checkPeople } from "../game1-hd/painted-people.ts";
import { checkSequences } from "../game1-hd/sequences.ts";
import { checkProps } from "../game1-hd/painted-props.ts";
import { load } from "../../src/hd/view.ts";
import { drawActor as drawSecond } from "../../src/game2-hd/actors.ts";

type Sample = { group: number; action: number; frame: number };
type Draw = (sample: Sample, original: Graphics, hd: CanvasRenderingContext2D) => boolean;

// 两代全身、闪光和抛出物件在原坐标系合计覆盖 x[-29,41)、y[-64,15)。
const width = 76, height = 88, x = 30, y = 68, scale = 3;
const columns = 3, perPage = columns * 4, cellW = width * scale, labelH = 28, rowH = height * scale + labelH;

function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

// 对照原画的不透明区域和红色帽面。允许衣褶、帽徽和边缘抗锯齿改变。
function checkShape(classic: CanvasRenderingContext2D, hd: CanvasRenderingContext2D, group: number) {
  const a = classic.getImageData(0, 0, width, height).data;
  const b = hd.getImageData(0, 0, cellW, height * scale).data;
  let red = 0, found = 0, shared = 0, area = 0, cap = 0;
  const isRed = (p: Uint8ClampedArray, i: number) =>
    p[i + 3] > 160 && p[i] > 140 && p[i + 1] < 60 && p[i + 2] < 75;
  for (let i = 0; i < width * height; i++) {
    const x = i % width * scale, y = Math.floor(i / width) * scale;
    const j = 4 * ((y + 1) * cellW + x + 1);
    const orig = a[4 * i + 3] >= 128, newArt = b[j + 3] >= 128;
    if (orig || newArt) area++;
    if (orig && newArt) shared++;
    if (isRed(b,j)) cap++;
    if (!isRed(a,4 * i)) continue;
    red++;
    let nearby = false;
    for (let dy = -2 * scale; dy <= 2 * scale && !nearby; dy++) {
      for (let dx = -2 * scale; dx <= 2 * scale; dx++) {
        if (isRed(b, j + (dy * cellW + dx) * 4)) nearby = true;
      }
    }
    if (nearby) found++;
  }
  // 轮廓交并比按原生格中心计算。最小一顶是二代侧身抬腕，常有手臂挡住半边帽面。
  if (!area || shared < .68 * area) throw new Error(`主角拼帧 ${group} 轮廓偏离原图 ${shared}/${area}`);
  if (!red || cap < 10 || found < red * .52) {
    throw new Error(`主角拼帧 ${group} 红色区域过小或偏移 ${cap} 格，原位命中 ${found}/${red}`);
  }
}

function sheets(table: Int16Array[], expected: number, draw: Draw, role = "主角"): string[] {
  const unique = new Map<number, Sample>();
  table.forEach((frames, action) => frames.forEach((group, frame) => {
    if (!unique.has(group)) unique.set(group, { group, action, frame });
  }));
  if (unique.size !== expected) throw new Error(`原包${role}拼帧数量变更，预期 ${expected}，实际 ${unique.size}`);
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
      if (!drawn) throw new Error(`${role}拼帧 ${sample.group} 缺少高清姿势`);
      if (role === "主角" || role === "红帽") checkShape(classic, hd, sample.group);
      const png = hd.canvas.toDataURL();
      if (png === blank) throw new Error(`${role}拼帧 ${sample.group} 高清画面为空`);
      const duplicate = frames.get(png);
      if (duplicate !== undefined) throw new Error(`${role}拼帧 ${duplicate} 和 ${sample.group} 被合成相同画面`);
      frames.set(png, sample.group);
      sheet.fillStyle = "#272b30";
      sheet.fillRect(left, top, cellW * 2, labelH);
      sheet.fillStyle = "#f0f2f4";
      sheet.fillText(`${role} 组 ${sample.group}  原版`, left + 10, top + 19);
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

// 非主角的部分图集在首关没有加载。只在独立页面结束回放后取样，用完即关闭页面。
export async function troops(game: 1 | 2, painted = false) {
  if (game === 1) {
    const troops = painted ? await loadFoes() : drawFirst;
    const people = painted ? await loadPeople() : drawFirst;
    if (painted) {
      await checkSequences();
      await checkProps();
      checkPeople(people);
    }
    const actors = [[1, "侦察兵", 15], [2, "士兵", 15], [4, "白衣老人", 2], [5, "被俘特工", 2], [18, "军官", 10]] as const;
    return actors.flatMap(([typeId, name, count]) => {
      const draw = typeId === 4 || typeId === 5 ? people : troops;
      const def = First.loadFromBin(typeId)!;
      return sheets(def["sequencePoseIndices"], count, ({ action, frame }, original, hd) => {
        def.paintSequenceFrame(original, x, y, action, frame, 0, 0);
        return draw(hd, { typeId, spriteDef: def, frameIndex: action, currentFrame: frame,
          drawParam: 0, orientation: 0 }, x, y);
      }, name);
    });
  }
  const draw = painted ? await loadSecondTroops() : drawSecond;
  if (painted) await checkSecondSequences();
  const actors = [[1, "步兵", 19], [2, "乘员", 5], [3, "投掷兵", 19], [4, "哨兵", 8],
    [5, "蹲姿士兵", 4], [6, "军官", 1]] as const;
  return actors.flatMap(([typeId, role, count]) => {
    const def = Second.loadFromArchive(typeId)!;
    const palette = typeId === 6 ? 0 : 1;
    return sheets(def["actionFrameGroups"], count, ({ action, frame }, original, hd) => {
      def.drawFrame(original, x, y, action, frame, palette, 0);
      return draw(hd, { typeId, spriteDef: def, actionCode: action, frameIndex: frame, palette }, x, y);
    }, role);
  });
}

/** 在首关已载入人物后调用。仅借用精灵定义，不调用 player.paint 或构造新演员。 */
export async function contact(game: 1 | 2, painted = false): Promise<string[]> {
  if (game === 1) {
    const draw = painted ? await loadPlayer(await load("game1-hd/a-hero.webp")) : drawFirst;
    const hero: GameScreen["player"] = Object.create(GameScreen.instance.player);
    const def = hero.spriteDef;
    // 一代原版拼帧会借用全局调色缓冲并分配合成图序号。同步输出后恢复现场。
    const pixels = SpriteAtlas.pixelBuffer.slice(), serial = Image["synthSeq"];
    try {
      if (painted) checkPlayer(draw, def);
      return sheets(def["sequencePoseIndices"], 50, ({ action, frame }, original, hd) => {
        hero.frameIndex = action;
        hero.currentFrame = frame;
        def.paintSequenceFrame(original, x, y, action, frame, hero.drawParam, hero.orientation);
        return draw(hd, hero, x, y);
      }, painted ? "红帽" : "主角");
    } finally {
      SpriteAtlas.pixelBuffer.set(pixels);
      Image["synthSeq"] = serial;
    }
  }
  const draw = painted ? await loadSecondPlayer() : drawSecond;
  const hero: GameCanvas["player"] = Object.create(GameCanvas.instance.player);
  // drawCell 会写入 currentImage，给样本独立的图集对象，原角色继续使用游戏的图集。
  const def: typeof hero.spriteDef = Object.create(hero.spriteDef);
  def["tileSheet"] = Object.create(hero.spriteDef["tileSheet"]);
  hero.spriteDef = def;
  return sheets(def["actionFrameGroups"], 57, ({ action, frame }, original, hd) => {
    hero.actionCode = action;
    hero.frameIndex = frame;
    def.drawFrame(original, x, y, action, frame, hero.palette, hero.drawAlpha);
    return draw(hd, hero, x, y);
  }, painted ? "红帽" : "主角");
}
