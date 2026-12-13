import { wardrobe, type Tailor } from "../hd/uniform.ts";

// t.bin 图集 0。侦察兵和第二种士兵共用黑发、长袖制服和腰带，头盔是单独盖在头发上的模块。
function head(p: Tailor) {
  p.arm("M2.2 4L9 4 11 8 9 12 7 13.8 3.2 14.2 2.4 13 2.8 11 1.6 10.7 2.9 8Z", 5, 14);
  p.shape("M6.8 7L9 6 10 9 8 11 8 12.8 4 14 5 12.5 7.5 11Z", "#ad4621", 0);
  p.shape("M2 7L.5 6 2 4 .8 3.2 4 2.7 3.1 1.5 6 2 6.5 .5 9 1.8 10.3 1 10.7 3 12.5 4 11 5 12.6 8 11.7 11.3 9 12.7 8.5 9.5 7.4 8 6.7 9 5.8 6.6Z",
    p.wash(1, 8, "#182541", "#283753", "#0c111d", "#080b0e"));
  p.line("M2.2 4L4.4 3.3 4.6 4M5.2 2.8L6.8 2.6 7.6 3.6M8.9 2.4L10 3.6", "#6a7f9f", .54);
  p.line("M2.7 7.8L5.7 7M2.8 11.7L5.1 11.5M7.3 9.5Q8.5 7.2 9 9L8 10.7", "#551d16", .57);
  p.box(3, 8, 2, .9, "#fff4c3");
  p.box(3.4, 8, .76, 1.1, "#0e1521");
}

function helmet(p: Tailor) {
  const [, base, light, shine] = p.dye;
  p.shape("M.5 6Q.7 .6 7 .5Q12 1 12.6 6L12 10.3 9.6 10.2 8.5 7.8 7.8 5.8 1.4 6.7Z",
    p.wash(0, 10, base, shine, light, "#466277", "#1c334a"));
  p.line("M1 5.8Q5.7 4.4 8.8 5.1L10 8 12.3 7", "#1e2a38", .7);
  p.line("M1.7 4.2Q3.7 .9 7.2 1.6M2 5.5L6 4.9", "#fff4d3", .56);
  p.line("M6.9 1.2L7.6 4 9.4 6.9", "#df7a40", .54);
  p.box(10, 5.7, 1, 1, "#91bcc4");
}

function bowedHelmet(p: Tailor) {
  const [dark, , base, light] = p.dye;
  p.shape("M.6 9Q.2 3 5.2 1.3Q10 -.8 12.6 4.8L13.4 8.1 11.6 8.7 9 6.8 6 6.2 4.5 7 1 10.4Z",
    p.wash(.5, 9, "#344654", base, light, "#69869a", dark));
  p.line("M1 8.9L4.5 5 8 4.8 11.7 7.3", "#2e3942", .7);
  p.line("M1.8 6.8Q3 2.6 5.7 2M3.4 5.2L5 4.4", "#fff8d3", .62);
  p.line("M5.5 2.4L5.4 4.9 6.2 5.9", "#f89b41", .7);
}

// 金属亮边、红褐握柄与两只手属于同一片，随原画的抬臂和后仰一起移动。
function held(p: Tailor, span: number) {
  const c = p.ctx;
  c.save();
  c.scale(span / 27, 1);
  p.shape("M.5 2.3H3L3.6 1H4.6L5 2H9L11 1H23L26.7 2.2V5.4L18 4.9 15.9 8.4 12.3 8.3 13.4 5H8L7 4H.5Z",
    p.wash(1, 7, "#84aabc", "#375361", "#21333b", "#56829a"));
  p.line("M.9 2.8H6M11.3 1.9H20L21 2.3M14.7 4.8L13.6 7.7", "#d3f6ff", .65);
  p.box(7.3, 3, 5.4, 1.45, "#9c2218");
  p.box(15.8, 3.1, 9, 1.3, "#811e17");
  p.line("M9 2V4M12 2V3M14 2V3", "#182435", .42);
  p.arm("M6.5 3.7L8 3.3 10 4.3 11 5.6 9.7 7.1 7 6.1 6.4 5Z", 3, 7);
  p.line("M7.4 4L7.8 5M8.5 4L9.1 5.1", "#994319", .44);
  c.restore();
}

function ready(p: Tailor, id: number) {
  const c = p.ctx;
  const idle = id === 1, low = id === 17 || id === 18;
  const x = idle ? 0 : 4;
  const y = idle ? 5 : 0;
  c.save();
  c.translate(x, 0);
  if (low) {
    p.cloth("M7 7L14 4 23 4 27.4 8 27 13H7Z", 5, 13);
    p.cloth("M7 13Q6.5 8 12.7 8L17 9 20 13H7Z", 8, 14);
    p.line("M9 10L13 9 15 10M14 10L12 12", p.dye[1]);
  } else {
    const h = idle ? 15 : 20.5;
    p.cloth(`M10 ${y + 1}L19 1 23 1 26 6 24 ${h}H11Z`, 1, h, idle);
    p.belt(11, h - (idle ? 1.9 : 5.4), 13);
    p.line("M11.7 8L12 12 14 12M19 10L22.8 12.9", p.dye[1], .6);
    p.line("M12 10L15 11 17 10.7M13.2 12.5L16 13", p.dye[2], .6);
  }
  p.line("M18 1L23 9", "#5d1514", 2.2);
  p.line("M18 1L23 9", "#d97926", .63);
  c.restore();
  c.save();
  c.translate(id === 7 || id === 17 ? 1 : 0, y);
  held(p, id === 7 || id === 17 ? 29 : 28);
  c.restore();
  const u = idle ? 0 : 4;
  const v = idle ? 0 : -2;
  c.save();
  c.translate(u, v);
  p.cloth("M23 2Q26 2 28 5L28.5 9 26.2 11.5 22 12.8 20.2 9.4 23.7 8.4 22.6 5Z", 2, 12);
  p.line("M24 4L26.8 5.7 27 7.5M21 10.1L25.6 8.6", p.dye[4], .6);
  p.line("M23.1 8.7L26.4 8.2M24.5 9.4L26 9.5", p.dye[1], .54);
  p.arm("M15.5 8.5L16.3 6.5 18.5 6.4 21 8.7 22.4 12 20.8 13 17.9 12.4 16.5 10Z", 8, 12.8);
  p.line("M18 10L19 11.7M19.1 9.8L20.4 11.6", "#a4431a", .45);
  c.restore();
}

function legs(p: Tailor, id: number) {
  const [dark, middle, base, bright, white] = p.dye;
  if (id === 3 || id === 5) {
    const far = id === 5;
    p.cloth("M2 .5H14L13 6 11 10H6L7 4 3 4Z", 1, 11, !far);
    p.cloth(far ? "M1 .5H11L9 4 8 6 10 9 9 12H4L2 9 3 6 .6 3Z" :
      "M1 .5H8L10 4 13 5 12 9H7L3 6 .5 5Z", 1, 10, far);
    p.line(far ? "M2 2L5 4 4 6M6 3L4 8" : "M2 1L3 4 7 6M5 1.5L6 3 9 4", far ? base : white, .65);
    p.boot(2, 10, 9, false, !far);
    p.line("M9 2L12 1.5", "#b04a29", .9);
    return;
  }
  const walk = id !== 2;
  const far = id === 4;
  p.cloth("M6 .5H15L20 8 20 12H15L10 8 7 5Z", 0, 12, !far);
  p.boot(walk ? 12 : 13, id === 26 ? 10 : 9, 8.8, false, !far);
  p.cloth(walk ? "M3 0H10Q11 3 8.7 6L6.6 11H2.6L3.8 7 2 4Z" : "M4 0H10V4L8 6 8 11H4L2 4Z", 0, 11, far);
  p.line("M3 3L4.7 5 5 7M5 2L6.4 3", far ? base : white, .61);
  p.line("M6 5L8 4M6 8L8 6M12 4L15 5 16 7", dark, .56);
  p.line("M12 2L14 2 17 6", far ? white : bright, .53);
  p.line("M15 1L17 3", "#ca5026", .84);
  p.boot(0, id === 26 ? 10 : 9, 9.3, false, far);
  p.line("M6 10L4 10M16 10L18 10", middle, .5);
}

function fallen(p: Tailor) {
  p.arm("M20 10L24 9 26.5 11 25 13 20 13Z", 9, 14);
  p.line("M24 10L25 11M25 12L23 12", "#923e19", .54);
  p.shape("M16 11L19 6 22 6 24.4 9 22.7 12.7 20 13.3Z",
    p.wash(6, 13, "#394046", "#111d22", "#111519"));
  p.cloth("M2 11Q1 4 4 3Q7 1 11 4L14 8 16 13H2Z", 2, 13, true);
  p.cloth("M9 6L10 2Q13 .5 16 2L20 6 23 7 24 10 18 12 15 12Z", 1, 12);
  p.cloth("M.6 12L1 10 4 7 6 7 12 9 14 13.3H1Z", 6, 13);
  p.line("M4 4L7 4 9 6M11 3L14 2.4 16.3 4", p.dye[4], .68);
  p.line("M15.3 2.8L18 8 21.7 8.8M2 10L5 9.5 10 12", p.dye[1], .65);
}

function charging(p: Tailor, extended: boolean) {
  const c = p.ctx;
  if (extended) {
    p.cloth("M13 14H23L29 19 33 21 31 27 26 24 18 21 18 26H12L10 20Z", 14, 26);
    p.line("M12 18L12 21 15 23M22 17L26 20 29 21", p.dye[4], .68);
    p.line("M14 19L17 18 16 20M19 17L21 20 26 21", p.dye[1], .7);
    p.boot(9, 24, 10, false);
    p.boot(26.5, 22.5, 8, false, true, -1.3);
  } else {
    p.cloth("M7 15H18L24 23 22 30H17L12 24 10 29H5L4 23Z", 15, 29);
    p.line("M7 17L5 23 8 25M15 18L20 23 18 26", p.dye[4], .66);
    p.line("M14 17L12 21V24M11 21L8 22M17 24L20 24", p.dye[1], .8);
    p.boot(1.8, 28, 9, false);
    p.boot(16, 27.5, 10, false, true);
  }
  c.save();
  c.translate(extended ? 6 : 0, extended ? -2 : 0);
  p.cloth("M5 6L15 5 20 14 18 18H8L5 11Z", 5, 18, true);
  p.belt(8, 15, 12);
  p.line("M5 9L22 5 25 3", "#151c20", 2.1);
  p.line("M19 5.6L24 3.5", "#85a1a8", .63);
  p.line("M5 6L19 12", "#941c11", 1.8);
  c.translate(extended ? -6 : 0, 0);
  p.cloth(extended ? "M4 6L15 5 21 8 17 12 5 10Z" : "M4 6L11 5 15 9 11 11 4 10Z", 5, 11);
  p.line("M6 6.9L8 9M7 6L10 6.2", p.dye[4], .62);
  p.arm("M1 6.4L4.8 6 5.8 9.2 3.5 10.6 .6 9Z", 6, 10.5);
  p.line("M2 8L2.8 10M3.7 7.6L4.3 9.6", "#a54b1c", .52);
  p.line("M7 5.8L6 8.8 6.6 10", p.dye[0], .73);
  c.restore();
}

export const infantry = wardrobe((p, id) => {
  const c = p.ctx;
  switch (id) {
    case 0: return head(p);
    case 23: return helmet(p);
    case 1: case 6: case 7: case 17: case 18: return ready(p, id);
    case 2: case 3: case 4: case 5: case 26: return legs(p, id);
    case 8:
      p.cloth("M11 21L15 18 22 19 27 25 26 30H9Q4 28 8 24Z", 18, 29);
      p.boot(19, 25, 10, false, true);
      p.cloth("M12 9L19 8 26 15 23 24 11 23Z", 9, 23);
      p.line("M20 10L17 18", "#86221b", 2);
      p.line("M10 25L14 24 16 26M21 14L22 17", p.dye[4], .65);
      p.line("M10 27L14 27 13 29M10 23L14 23", p.dye[1]);
      c.save();
      c.translate(6, 2.8);
      c.rotate(-.25);
      head(p);
      c.restore();
      c.save();
      c.translate(2, 22);
      c.rotate(-.27);
      held(p, 20);
      c.restore();
      p.line("M1 19L2 20", "#ffedbd", .9);
      p.cloth("M20 12L24 11 27 18 19 22 16 19 22 17Z", 11, 22);
      p.line("M22 12L24 14 24 15M20 20L24 18", p.dye[4], .6);
      p.line("M21.5 16L25 17M18.2 18.4L20 21", p.dye[1], .65);
      p.arm("M15 19L18 18 19 21 16 22 14 21Z", 18, 22);
      return;
    case 9: return fallen(p);
    case 10: case 12:
      c.save();
      if (id === 12) c.translate(-.5, -4);
      p.cloth("M6 15L12 6 17 4 24 4 27 10 25 16H15L10 19Z", 4, 19);
      p.cloth("M11 12L21 11 26 19.9H18L15 17 14 20H7L8 16Z", 12, 20);
      p.line("M9 17L11 15 13 15M19 15L22 18", p.dye[4], .75);
      p.line("M17 13L15 16 12 17M20 15L24 15", p.dye[1], .52);
      p.line("M11 12L21 12 23 14", "#181e22", 1.68);
      p.box(18, 11.4, 2.2, 1.4, "#aab6bd");
      p.line("M21 5L24 8 23 11M16 6L19 7", p.dye[1], .64);
      p.line("M20 5L23 9 23 12", "#64231c", 1.82);
      c.save();
      c.translate(1, 11);
      c.rotate(-.32);
      held(p, 24);
      c.restore();
      c.restore();
      if (id === 10) {
        p.cloth("M22 4L29 4 36 11 34 14 25 11Z", 4, 15);
        p.line("M24 5L28 6 30 8M29 9L32 10", p.dye[4], .67);
        p.line("M26 6L27 9 29 9.6M31 8L30 11", p.dye[1], .67);
        p.arm("M33 11L37 11 39 14 35 16 33 13Z", 11, 16);
        p.shape("M33 14L36 12 39.5 13 38 17 34 17Z", p.wash(12, 17, "#c8f8ff", "#68949f", "#263e55"));
        p.line("M36 13L37.6 13.7M38 12L39 11", "#bdeaff", .67);
      }
      return;
    case 11:
      p.cloth("M2 0H9L11 6 8 7 4 5ZM12 0H21L25 7H17Z", 0, 7);
      p.boot(1, 3, 10, false);
      p.boot(19, 3, 9, false, true);
      return;
    case 13:
      p.cloth("M.5 16L8 8 11 5 14 7 11 14 7 16Z", 5, 16);
      p.line("M6 12L10 10 9 12", p.dye[1]);
      p.arm("M9 5L12 4 15 6 13 8 10 8Z", 4, 8);
      p.shape("M10 1L14 .5 16 2 15 5.8 11 6 9 3Z", p.wash(0, 6, "#f2fbff", "#73a2ac", "#34465a"));
      return;
    case 14:
      p.cloth("M9 11L12 3 19 1 24 11 32 18 29 21 16 17 10 21Q4 19 9 11Z", 7, 21);
      p.line("M9 14L12 13 16 16M21 13L25 17 27 17", p.dye[4], .64);
      p.line("M10 15L16 17 13 19M22 15L25 19", p.dye[1]);
      p.boot(7, 17, 10, false);
      p.boot(26, 16, 9, false, true, -.48);
      c.save();
      c.translate(7, 12); c.rotate(-.45); held(p, 20); c.restore();
      p.cloth("M4 9L14 5 18 .7 22 2 15 11 5 13Z", 2, 14);
      p.line("M5 10L10 9M14 7L16 8", p.dye[4], .72);
      p.arm("M.5 10L4 9 5 12 2 13 .5 12Z", 9, 13);
      return;
    case 15: return charging(p, false);
    case 16: return charging(p, true);
    case 19:
      p.boot(.1, -1, 10, false);
      p.cloth("M10 2.6L11 0H20V3.6H13Z", 0, 4);
      p.line("M13 1L16 1.6 19 1.3", p.dye[1], .65);
      p.line("M11 1L12.5 2", p.dye[4], .69);
      return;
    case 20:
      p.shape("M.1 3L3 2.5 4 0 5 2 8.9 2.7 7 5 5 4.6 3 6.9 2 4.8Z", "#ffb01a", 0);
      p.line("M1 3.5L7.8 3.5", "#fff89a", 1.4);
      p.line("M1.6 3.4L6 3.3", "#fff", .78);
      return;
    case 21: return bowedHelmet(p);
    case 22:
      p.line("M.5 11Q7 1.5 17.5 .5", p.dye[3], .89);
      p.line("M2 9Q6 4 11 2.3", "#f3faff", 1.1);
      return;
    case 25:
      p.cloth("M9 9L19 10 22 23 18 28 12 29 9 22 7 29 3 29 5 20Z", 9, 29);
      p.line("M6 22L10 20 7 24M16 26L18 22 19 22", p.dye[4], .7);
      p.line("M12 17L9 21 14 24M14 23L18 20", p.dye[0], .63);
      p.boot(2, 27, 9, false);
      p.boot(12, 28, 9, false);
      p.cloth("M14 3Q22 2 24 9L24 15 12 17 9 9Z", 2, 16);
      p.belt(9, 15, 12);
      c.save(); c.translate(.2, 0); c.rotate(.28); held(p, 24); c.restore();
      p.cloth("M19 4L22 4 25 9 24 13 20 14 18 11 21 9Z", 4, 14);
      p.line("M21 5L23 7 23 9M21 12L23 11", p.dye[4], .65);
      p.arm("M13 9L15 8 19 10 20 13 16 13Z", 8, 13);
      return;
    case 27:
      p.shape("M.5 3L6 3 4 .5 9 2 12 1 11 4 14 6 10 7 7 9 8 6 2 7 5 5Z", "#be1727", 0);
      p.line("M2 4L8 4.5 10 3", "#ff5736", 1);
  }
});
