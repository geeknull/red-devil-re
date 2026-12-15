import { wardrobe, type Tailor } from "../hd/uniform.ts";

const steel = ["#233652", "#7796b2", "#deeffa", "#93aec6", "#435977", "#253253"];
const gold = ["#fff5af", "#f9bd32", "#a0550b"];
const edge = "#0a1729";

function stack(p: Tailor, x: number, y: number) {
  for (let i = 0; i < 3; i++) {
    p.shape(`M${x} ${y + i * 2}h6v1.8h-6Z`, p.wash(y + i * 2, y + i * 2 + 1.7, ...gold), .52);
  }
}

// t.bin[1] 的铰链和外壳分片。装置抬起、收回和闪动时，各片仍依原表独立移动。
export const machinery = wardrobe((p, id) => {
  const c = p.ctx, h = c.canvas.height / 4;
  const chrome = p.wash(0, h, ...steel);
  switch (id) {
    case 0:
      p.shape("M.5 9V6L2 5V3L4 2.7 4.5 .4H10.5L11 2.7 13 3V5L14.5 6V9L13 10.5H2Z", chrome);
      p.line("M2 3H13M1 5.5H14M.7 9H14.3", edge, .84);
      p.line("M5 1.2H10M2 4.3H11", "#daeaf1", .8);
      for (let i = 2; i <= 12; i += 2) p.box(i, 6, 1.2, 2.75, edge);
      break;
    case 1: p.box(0, 0, 1, 1, "#ffd765"); break;
    case 2:
      p.shape("M.4 3.3L3.6 .3 5.6 1.6 2.2 4.7Z", chrome, .7);
      p.line("M2.2 2.4L3.9 .95", "#eefbff");
      break;
    case 3:
      p.shape("M.5 11L10 .5H20V3H22.5V10H20V5H17L12 11.5Z", chrome);
      p.line("M1.3 10.5H12L17 4.3M20 3V6", "#071b2e", .8);
      p.line("M10.3 1.5H18.5L19 2.1", "#fff");
      stack(p, 9.4, 5);
      break;
    case 4: case 6: {
      const x = id === 4 ? 0 : 4;
      p.shape(id === 4 ? "M.6 9.5L9 .5H16.5L7.8 9.5Z" :
        "M.5 13.8V8L8.5 .5H20.5L16 5 15 13.8Z", chrome);
      p.line(`M${x+2} 9L${x+10} .8`, "#d3edff", 1.5);
      p.line(`M${x+4} 9L${x+12} .8`, edge, .84);
      if (id === 6) {
        p.shape("M5 13.5L12 6 16 8 15 13.7Z", "#223554", .6);
        p.line("M7 12H14M9.4 10H13", "#6688a4");
      }
      break;
    }
    case 5: case 7: {
      const w = id === 5 ? 9 : 14;
      const mix = c.createLinearGradient(0, 6, 6, 0);
      steel.forEach((color, i) => mix.addColorStop(i / 5, color));
      p.shape(`M.6 5L5 .5 ${w} ${w-5}l-5 5Z`, mix);
      p.line("M1.7 5.9L5.8 1.65", edge, .85);
      if (id === 5) p.shape("M1 6L4 4.4 7 7 5.3 9Z", p.wash(4, 9, ...gold), .57);
      break;
    }
    case 8: {
      const side = c.createLinearGradient(0, 0, 7, 0);
      steel.forEach((color, i) => side.addColorStop(i / 5, color));
      p.shape("M.5 0H16.5V7H20V12H23.5V22.5H6L3 14Z", side);
      p.shape("M5 0H16.5V7H20V12H5Z", p.wash(0, 12, "#172039", "#324866", "#101d37"), .7);
      p.shape("M11 12V7.5H20V12", chrome, .78);
      p.shape("M6 12H23.5V22.5H6Z", p.wash(12, 23, ...steel));
      p.line("M6.2 13H22M6.9 13.1V21M7 1H11V4H7Z", "#ccf1ff", .6);
      p.box(9.4, 15.6, 9.8, 4.6, edge);
      for (let x = 10.4; x < 19; x += 3) p.box(x, 16.4, 1.8, 2.6, p.wash(16, 19, "#ffb598", "#db3320", "#650a0a"));
      break;
    }
    case 9:
      p.shape("M.5 2.4H12V.5H30.3L23 7.5H12V5.9H.5Z", chrome);
      p.line("M12 2.4V6M14 5.7H24L26 3.7", edge, .75);
      p.line("M1.4 3.5H11M13.3 1.3H28", "#f5ffff");
      break;
    case 10: case 12:
      p.box(0, 0, 15, h, p.wash(0, h, "#1c2b43", "#778ba5", "#152034"));
      for (let x = 1.1; x < 15; x += 2) p.box(x, .1, 1.1, h - .4, id === 10 ? "#e9f9fe" : "#273852");
      break;
    case 13: stack(p, .5, .5); break;
    default: throw new Error("未绘制的机关图块 " + id);
  }
});

export const consoleArt = wardrobe(p => {
  const c = p.ctx;
  p.shape("M.4 .4H15L19.5 12V34.6H2.5L.4 31Z", p.wash(0, 35, ...steel));
  p.shape("M.8 .9L3.2 12V33L.8 31Z", "#485268", .6);
  p.shape("M3 2.8H14.5L17 9.6H5Z", p.wash(3, 10, "#5191b8", "#c2faff", "#629dca"), .8);
  p.line("M6 3.4L9.5 9M9.1 3.4L11.8 7.6M12.5 5L14.8 8", "#edfcff", .95);
  p.line("M3.4 11.5H19.4M3.4 15.4H19.4", edge, 1);
  p.box(5, 17, 13.6, 16.4, edge);
  p.box(6, 18, 11.5, 14.5, "#213c57");
  p.box(7.2, 19.2, 9.2, 3, p.wash(19, 22, "#0d532b", "#75fd40", "#007b36"));
  p.box(7, 24, 3.2, 7, "#0a1025");
  p.line("M7.8 25H9.4M7.8 28H9.4", "#95c6eb", .82);
  for (const [i, color] of ["#c23731", "#94ee39", "#a3d6fa", "#e83a2d", "#97fa6d", "#94bdd6"].entries()) {
    const x = 11.5 + i % 2 * 3, y = 24 + Math.floor(i / 2) * 2.6;
    p.box(x, y, 2.2, 1.5, color);
    p.box(x, y, 1.3, .36, "#ffffffa0");
  }
  for (let i = 0; i < 5; i++) {
    c.fillStyle = ["#131c2b", "#be3232", "#152335", "#78e54d", "#162233"][i];
    c.fillRect(6.4 + i * 2.25, 12.5, 1.5, 1.65);
  }
});
