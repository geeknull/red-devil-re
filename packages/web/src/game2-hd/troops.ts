import { wardrobe, type Tailor } from "../hd/uniform.ts";

// actorPng.bin[0]。五类士兵共享裤腿，头部、袖子和胸前的装备依照原图号分别覆盖。
function cap(p: Tailor, id: number) {
  const blue = p.palette === 4;
  const silk = blue ? "#80aaff" : "#faab16";
  const low = blue ? "#253d89" : "#aa4913";
  const tilted = id === 64;
  const c = p.ctx;
  if (tilted) {
    c.translate(1.5, -.5);
    c.rotate(.18);
  }
  p.shape("M.3 6.3L7.6 3 9 4 6.2 6Z", silk, .57);
  p.line("M1.7 5.9L6 4.5", "#ffe6ae", .43);
  p.shape("M6.1 4.7L3 4 6.1 2.6 8.8 3.4 7.1 5Z", low, .49);
  p.arm("M8 2.8L13.4 3.1 13 5 14 6.4 13.2 6.9 13 9.1 11.2 10.4 8.7 10 7.5 8.4 6.6 6.7Z", 3, 10);
  p.shape("M7 3Q5.3 3.4 6.4 6L7.3 8.8 8.8 9.6 8 7 9 6.8 9.2 5.6 10 4Z", "#693019", .5);
  p.line("M10.9 4.9L13.2 5.2M11.5 8L13.4 7.8", "#4b2119", .55);
  p.box(11, 5.5, 1.9, .9, "#fff3c1");
  p.box(12, 5.4, .7, 1, "#10181d");
  p.shape("M6.2 4Q6 1.4 9 .6Q13 .1 14.5 3.6L14 4.9 10.7 4 7.3 4.4Z",
    p.wash(.7, 4.8, "#f9ffff", "#e0edff", "#a0b8d2"));
  p.line("M7 3.4L8 1.8 9.3 1", silk, 1.3);
  p.line("M10 1.6L12.3 1.8 13 2.5", "#ffffff", .64);
}

function helmet(p: Tailor, id: number) {
  const c = p.ctx;
  const tilted = id === 80;
  if (id === 81) { c.translate(8, 1); c.scale(-.72, .85); }
  else if (tilted) { c.translate(1.6, -.5); c.rotate(.24); }
  const [dark, mid, base, light] = p.dye;
  p.arm("M3.5 4L9 4.7 8.5 6.3 9.7 8 8.7 8.3 8.4 10.5 7.5 11.4 5.5 11 2.2 9Z", 4, 11.4);
  p.line("M7.6 7.2L7.7 6.8M7.6 9.6L8.7 9.6", "#44180c", .71);
  p.line("M6 6.8L8.1 7.2","#21120b",.76);
  p.box(6.6, 7.28, 1.25, .62, "#fff8dc");
  p.box(7.33, 7.26, .52, .82, "#111212");
  p.shape("M.7 6.7Q.3 1.6 4.3 .7Q9.4 .2 10.3 5.8L9.5 6.5 6 6.1 4.9 6.5 3.5 11.4 1.5 10.7Z",
    p.wash(.5, 10, "#a2bdaf", base, light, mid, dark));
  p.line("M1 5.4L4 4.4 7.2 5.3 9.8 5.1M2.2 6.5L2.5 9.5", dark, .68);
  p.line("M2 3.7Q3 1.1 6 1.5M6.8 2L7.9 2.8", "#deefe4", .54);
  p.shape("M4 1.9L5 2.7 4.8 5 2.7 4.6Z", p.leather, 0);
  p.box(2.8, 6, 1, 1, light);
}

function mask(p: Tailor, id: number) {
  const c = p.ctx;
  if (id === 90) { c.translate(7, .3); c.scale(-.78, .8); }
  if (id === 89) { c.translate(1.7, -.4); c.rotate(.2); }
  p.shape("M1 8Q-.3 3 2 1.5Q7 -.9 8.4 4.2L8 9.5 6.4 11.5 2 11 .5 10Z",
    p.wash(.5, 11, "#3c3540", "#12151b", "#242326", "#080d12"));
  p.line("M1.7 4L2.5 2.4 4 1.7M3 8L6 9.1 7.2 8", "#48444a", .52);
  p.arm("M3.9 4.7L8.7 5.1 8.4 6.6 6.8 7.4 4.5 6.6Z", 4.5, 7.3);
  p.line("M5.3 5.3L7.5 5.9M7 5.8L7.1 6.3", "#251612", .55);
  p.line("M1 7L2.5 9.4", "#13141b", .65);
}

function legs(p: Tailor, id: number) {
  const [dark, mid, base, light, shine] = p.dye;
  if (id === 4 || id === 5) {
    const front = id === 4;
    p.cloth("M1 .4L11.4 1 10.5 7 8 9 6.6 14 2 14 3.5 8 1 6Z", 1, 13, !front);
    p.boot(1.4, 12, 10, true, !front);
    p.cloth(front ? "M.5 1L4.6 2 11.6 3 9.7 8 3 6.5Z" : "M.5 2L5.4 .5 12.4 4 10.6 9 5 11 3 8 7 6Z", .4, 10, front);
    p.knee(front ? 7 : 8, front ? 4 : 5, front);
    p.line("M3 1.4L5 4.1M3 8L5.4 9.1M3 11H6", dark);
    p.line("M4.1 6L5 7.8M5 2L7.8 2.6", front ? shine : base);
    return;
  }
  if (id === 17) {
    p.cloth("M1.4 2L5 1.3 9 0H20L23 4.7 20 7.4H5Q2 7.4 1.4 2Z", 0, 8);
    p.boot(-1, 1.3, 8, true, true, -1.4);
    p.boot(15, 3, 10, true);
    p.knee(17, 1);
    p.knee(10, 3.4, true);
    return;
  }
  if (id === 29) {
    p.cloth("M1 2L4 0H12L17 6 16 13 11 14 10 8 5 6Z", 0, 14, true);
    p.knee(13, 5, true);
    p.boot(10, 12.4, 9, true, true);
    p.cloth("M.5 .3H10L13 6 11.4 13.6H7L6.3 9 .7 4Z", .5, 14);
    p.line("M1 3L5 4 7 6M8 10L10 11", light);
    p.belt(1, 0, 12);
    p.knee(8.6, 6.1);
    p.boot(5, 13, 10, true);
    return;
  }
  if (id === 32) {
    p.cloth("M3 2L8 .8V6.8L3 6Z", 2, 7);
    p.boot(-1.8, 2.5, 10, true, false, -1.44);
    return;
  }
  if (id === 2 || id === 3) {
    const near = id === 3;
    const x = near ? 0 : 8;
    const c = p.ctx;
    c.save();
    c.translate(x, 0);
    p.cloth("M0 0H10L13.7 5 12.4 11.4 7.6 12 6.6 8.3 1 7Z", 1, 12, !near);
    p.boot(7, 10, 10, true, !near);
    p.knee(10.1, 4, !near);
    p.line("M8.5 8L12 8.4M3 2L5 2.7", dark, .7);
    if (near) p.line("M1 4L6 4.7 8 6.9", light, .75);
    c.restore();
    if (!near) {
      p.cloth("M3 7L8 3 8 .5 13 .5 12 7.5 4 10Z", 1, 10);
      p.knee(8.8, 4);
    } else {
      p.cloth("M0 4L6.3 4 5.6 7.8 3 10 0 9Z", 5, 10, true);
    }
    return;
  }
  if (id === 8 || id === 83) {
    const x = id === 8 ? 14 : 15;
    p.cloth("M11 0H20L21 5 20 11H15L14 7 10 6Z", 0, 11, true);
    p.line("M14 2L16 1.6 19 2.5M16 8H19", light);
    p.knee(17, 4, true);
    p.boot(x, 9, 9, true, true);
    p.cloth("M2 11L3 7 6.3 5 7.3 0H14L13.3 5.1 9.6 7.8 6 11Z", 0, 11);
    p.line("M9 2L11 2.8M4 7.6L5 8.4", shine, .63);
    p.line("M9 1L12 1.4M9 3L7 6M3.6 9L7 9", mid);
    p.knee(8.5, 4.3);
    p.boot(0, 9, 9, true);
    return;
  }
  const width = id === 1 ? 22 : 21;
  const height = id === 106 ? 17 : id === 1 ? 15 : 14;
  const c = p.ctx;
  c.save();
  c.scale(width / 22, height / 15);
  p.cloth("M10 0H17L20.2 6.8 19 12.5H14L12.8 8 9.2 6Z", .5, 12, true);
  p.knee(16.2, 4.6, true);
  p.line("M12 2L15 3 16 5", light, .62);
  p.boot(13, 10, 9, true, true);
  if (id === 108) {
    p.cloth("M2 8L6 6 9 0H14L11 8 5 11Z", 1, 11);
    p.boot(-1.5, 7.8, 9, true, false, -1.1);
    p.knee(7, 5.4);
  } else {
    p.cloth("M8 0H14L14 4 11 7 7.6 9 6.1 12H1.8L3.8 6.3 7 5Z", .5, 11.5);
    p.line("M8 2L11 3.6 9 5M4.9 7.5L4.5 10", shine);
    p.line("M7 3L10 4M4.1 6.6L7 7", mid);
    p.knee(6.8, 5.1);
    p.boot(.1, 10, 9, true);
  }
  c.restore();
}

function jacket(p: Tailor) {
  p.cloth("M2 4L5 .6 9 1 11 4 14.5 6.2 12.7 11.4 14 17H2.2L3 11 .7 8Z", 0, 16, true);
  p.line("M2 9L4.5 10 8 9M3 11L7 12M10 10L13 8", p.dye[2], .75);
  p.line("M5.8 1L7 3M12.3 5L12.6 7.6", p.dye[4]);
  p.belt(2, 12, 12.4);
}

function leaningBack(p: Tailor) {
  p.cloth("M.5 6L4.4 1 9 .4 12 4.8 14.6 8.9 13.7 15.5H2L3 11Z", 2, 15, true);
  p.line("M1.4 6.5L3.6 3.8 6 3.1M5 9L3 7", p.dye[4], .76);
  p.line("M2 7L5 10 8 9M6 6L8 8 10 8", p.dye[1], .68);
  p.belt(2.4, 10.9, 11.7);
}

function sleeve(p: Tailor, badge: boolean) {
  p.cloth("M1 9Q.1 4.8 3.7 2Q7.5 1 8.6 6.6L7 9Z", 1, 9);
  p.line("M2.3 4L4 3 5.7 3.8M1.9 7.9L6.6 6.6", p.dye[4]);
  if (badge) p.shape("M2.8 4.5H5.8L5.3 6.6 3.9 7Z", "#e3303c", .32);
}

function raised(p: Tailor, up: boolean) {
  if (up) {
    p.arm("M1.2 .4L4 .8 12.5 10 12 14 9.1 13 3.6 8Z", .5, 14);
    p.cloth("M8 13L10 9Q14.2 8 14.7 12.8V17.5H11Z", 9, 18);
    p.box(11, 10, 2.1, 1.7, "#d92d40");
    p.line("M4 4L5 7 9.5 10M5.3 8L7 11", "#ffcd80", .69);
  } else {
    p.arm("M2 15L7 9 9 5 13.4 8 10.6 13 5 18 2 18Z", 6, 18);
    p.cloth("M8 7Q9 3 13 2L14.7 .7 14.2 12 11.6 11Z", 1, 11);
    p.box(9.8, 5, 2.3, 2, "#d92d40");
    p.line("M3.6 14.4L6 12 7 9M7 11L10 11", "#ffd391", .69);
    p.shape("M1 15L5 15 7 17 5.2 19.5H2Z", p.leather);
  }
}

function emblem(p: Tailor, hand: boolean) {
  p.shape("M1.5 3L4 .6 7.2 1.5 8.2 5 6.8 7.9 3 8 1 6Z", p.wash(1, 7, "#bfd0d0", p.dye[2], "#243844"));
  p.line("M.5 3L2 2 5.7 2.7 7 5", "#12212f", .8);
  if (hand) p.arm("M2 4L3.4 4 4.5 6.2 7.2 6 6 7.7 3 7.4Z", 4, 8);
}

function prone(p: Tailor) {
  p.cloth("M1 13L2.2 8 8 2 13 .5 18 2 21.5 6 18 13 16 15H2Z", 1, 14);
  p.line("M4 9L7 6 8.2 11M8 4L11 5 13 7", p.dye[4], .7);
  p.line("M10 2L9 7 12 10M3 11L6 12", p.dye[0], .9);
  p.line("M3 8L7 3 9 2M4 10L6.5 7 7 9",p.dye[2],.85);
  p.line("M5 7L6.4 5 6.2 7",p.dye[0],.64);
  p.belt(5, 12, 12);
  p.cloth("M12 7L17 5 21.5 6 22 12 16 12.5Z", 5, 12);
  p.box(17.4, 7, 2.5, 2.1, "#e02433");
  p.arm("M14 9L17 11 22 10V15.1L12 14.8 10.8 12.8Z", 9, 15);
  p.boot(.2, 10.8, 8, true);
}

function crouched(p: Tailor) {
  p.cloth("M5 13L8 7 16 8 19 15 16 19.5H1Q-.4 17 5 13Z", 9, 20);
  p.knee(14, 15.6);
  p.boot(.4, 15, 8, true);
  p.cloth("M3 7L10 .8 15 3 19 9 16 14 7 13Z", 1, 14);
  p.belt(5.4, 11, 12.5);
  p.arm("M4 5L8 7 10 9 17 9 17 12H9L4.4 10Z", 5, 12);
  p.arm("M16 8L18 7 21.6 12 20 15 17 14Z", 7, 15);
  p.line("M6 5L8.2 6", "#d32538", 1.8);
}

function charge(p: Tailor, hit: boolean) {
  p.cloth(hit ? "M6 9L9 .6 15 2 23 4 20 9 11 7 12 13H1Z" :
    "M6 8L7 3 15 4 22 10 20 14 11 13 12 16H6Z", 2, hit ? 13 : 16);
  p.line(hit ? "M1 2L5 3 9 7" : "M1 1L6 3 12 8", "#141a21", 2.1);
  p.line(hit ? "M1 2L5 3" : "M1 1L6 3", "#adbbbc", .94);
  p.cloth(hit ? "M12 1L19 3 23 3.7 23 8.3H15L11 5Z" : "M10 5L18 7.5 22 9 20 14 11 11Z",
    hit ? 1 : 4, hit ? 9 : 13);
  p.line(hit ? "M13 3L17 5 21 5" : "M12 7L16 8 19 10", p.dye[4], .61);
  p.shape(hit ? "M22 3.4H26L27.5 6 26 9.2H22Z" : "M20 9L23 8 26 10 25 14 21 14 19 12Z",
    p.wash(hit ? 3 : 8, hit ? 9 : 14, "#dce8d7", "#829899", p.leather));
  p.belt(hit ? 2 : 6, hit ? 10.5 : 14.5, hit ? 10 : 11);
}

export const crew = wardrobe((p, id) => {
  const c = p.ctx;
  switch (id) {
    case 0: return jacket(p);
    case 58: return leaningBack(p);
    case 1: case 2: case 3: case 4: case 5: case 8: case 17:
    case 29: case 32: case 83: case 106: case 108: return legs(p, id);
    case 10:
      p.cloth("M4 8L10 6 13 12H4Z", 7, 12, true);
      p.shape("M2 8L6 4 10 3.3H16V6.8L11.8 7.2 7.4 10.8Z",
        p.wash(3, 8, "#b5d1dd", p.palette === 4 ? "#7c2405" : "#50616a", p.leather));
      p.line("M10.2 4.1H16", "#c4d9da", .83);
      p.line("M13.8 7L14.9 11.5", p.leather, 1.67);
      p.line("M12 8.8L13 9.4M13.3 5H15.2", "#192330", .51);
      sleeve(p, false);
      p.arm("M1.2 7L5.2 6.6 6 8.2 10.9 6.3 12.2 5 14 5.4 13.8 8 7 11.5 2.5 11.3 1 10Z", 5.5, 11.5);
      p.line("M3 8L5.4 8.2M11.9 6L12.8 7.5M12.8 5.7L13.5 6.9", "#a34723");
      return;
    case 12: case 13: return raised(p, id === 12);
    case 21:
      sleeve(p, true);
      p.arm("M2.4 7L6.9 6.2 9.3 7 14.9 6.4 15 10.9 8 10.9 3.5 10Z", 6, 11);
      p.line("M4 8L5.3 9.2 9 8.6", "#ffdc90");
      return;
    case 23: return prone(p);
    case 31:
      p.shape("M0 6L3 4H9V8L5 8 1 12 .1 12Z", p.leather);
      p.line("M1 6.2L3.1 4.8H9", "#b4d4d8", .8);
      p.belt(0, 12.5, 9);
      return;
    case 33: case 64: return cap(p, id);
    case 34:
      p.shape("M0 3.3H10L11 2.4H12L12.4 3.3H14.6V6.4H2L0 7Z", p.wash(3, 6, "#b8d2d8", "#445961", "#1d3038"));
      p.line("M0 4H9M11 4H13.7", "#e6f8fa", .57);
      p.line("M.6 6L3 6M3.6 4.6H7", "#273440", .61);
      p.box(0, 4.4, 5, 1, p.leather);
      p.arm("M0 6L5 5.2 7.4 6 6.4 7.7 2.3 8 0 10Z", 5, 9.4);
      p.line("M4 5.6L4.4 6.8M5 5.2L5.6 6.7", "#a54c24", .45);
      p.shape("M0 7L3.2 8 .4 11.6H0Z", p.leather, .7);
      return;
    case 37:
      p.arm("M0 7L2.6 6.7 5.9 8.2 6.1 12.3 3.4 14 0 13Z", 7, 13);
      p.shape("M1 6.1L4.7 7.9 6.7 11.8 5.7 14.6H3.9L4.2 11.4Z", "#e7f1ff");
      p.line("M4 8L2 4 1 .7", p.palette === 4 ? "#6292e4" : "#efa121", .89);
      return;
    case 42: p.cloth("M.4 4.5L2 2.3 5 .5 7.6 2.1 7.2 4.6Z", 0, 5); return;
    case 53: case 54: return emblem(p, id === 54);
    case 61: return crouched(p);
    case 63:
      p.shape("M1 5L7 4 10 2 15 3.6 19 5.5 12 7.2 8 7 6 6Z", "#ff5229", 0);
      p.shape("M.4 5.4L7 4 11 3.3 16 5.6 10 6.6Z", "#ffe66c", 0);
      p.line("M.6 5.5H12M3.5 .9L4 3M4.8 8L5.7 10", "#fff8d4", 1.04);
      p.box(3, 0, 1.1, 1.3, "#ed2331");
      p.box(5, 9.5, 1, 1.5, "#ed2331");
      return;
    case 68:
      jacket(p);
      p.arm("M7 6L13 8 19 4 20 1.9 23 2 23.6 6 20 7 12 12 6 10Z", 3, 11);
      p.arm("M4 7L8 6 10 9 17 6 19 4 21 5 21.8 7.2 18 9 11 13 5 12Z", 6, 13);
      sleeve(p, false);
      p.line("M15 8L17 7M19 5L20 7M20.3 2.3L21.3 4.1", "#b65f31");
      p.line("M6 9.1L9 10 13.4 8.5M21.3 3L22.1 4", "#ffdc96", .6);
      return;
    case 69:
      p.cloth("M.5 1L5 1 10 4 12 2H15.5V8L11.6 7.3 12 13.5 2 13.5 2 6 .5 6Z", 1, 14);
      p.line("M5 2.7L6 5 5 7M8 4L10 6", p.dye[1]);
      p.belt(2, 10, 11);
      return;
    case 70: case 71: {
      const left = id === 70;
      p.arm(left ? "M4.8 .6L5.4 3.5 4 5.3 4.9 10.4 1.4 11.7 .5 6.1 1.6 2 .8 .7Z" :
        "M.3 1L4 1 4.6 7.2 4 10 1.1 12.7 .3 9 1.6 6.8Z", 1, 12);
      if (left) p.cloth("M1 10L5.2 8 5.8 13.7 3 13Z", 8, 14);
      p.line("M2.5 1.5L2.3 3M2.3 4.5L2.9 7", "#ffe69c", .6);
      p.line("M1.4 1.1L1.7 2.4M3.3 1L3.4 2.8M4 1L4.3 2.5", "#933e1f", .37);
      return;
    }
    case 72:
      p.box(.4, .5, 12, 7.2, "#151a18");
      for (let i = 1; i <= 11; i += 2) {
        p.box(i, 1.2, 1.3, 5.9, p.wash(1, 7, "#f0aa59", "#cb6226", "#693615"));
        p.box(i, 1.8, .5, 3.2, "#ffe4a0");
      }
      return;
    case 73:
      p.line("M1 1.1L6 1.8 17 7.7 21 8.3", "#13161c", 2.2);
      p.line("M2 1L6 1.4 16 6.5 20 7.6", "#bddbdd", .67);
      p.shape("M.4 .6L4 .6 6 2 5.1 4 2.3 3.8 .5 2.7Z", p.leather);
      p.line("M11 4.4L10.1 6.9", p.leather, 1.4);
      p.line("M18 6L21 4.8", "#d1ebff");
      return;
    case 74:
      p.cloth("M2.6 3L6 1 11 .5 14 4 14 13.6H3ZM1 3H5L7 9H.5Z", 1, 14);
      p.line("M1.5 4L3 3.4 4 5M9 2L12 3.6", p.dye[4], .68);
      p.arm("M1 7L5 6 7 10.9 12 12 15 10.6 16.8 12.2 14.6 14.6H6L2 12Z", 7, 14);
      return;
    // 第五类在动作 3 俯身，手臂伸到膝旁。保持原图的 18×19 范围。
    case 76:
      p.cloth("M.5 13.4L1 7 5.5 1 9 .6 13 4 12 10 10 13.5Z", 1, 14, true);
      p.belt(1, 11.4, 9.5);
      p.arm("M5.4 6.4L8.8 5.5 10.5 9 14 12.2 16.8 14.3 17.5 17.4 15 18.4 12.2 16.1 10.2 13 6.9 11Z", 6, 18);
      p.line("M8.5 8.8L10 11.7 13 13.7M14.6 14.3L16 16", "#ffe294", .68);
      p.line("M13.4 16L14.4 17.3M14.6 15.6L15.9 17", "#913418", .49);
      p.cloth("M3.1 6.4L5.1 2 8.5 2.6 12 8 8 10.3 5.4 9.2Z", 2, 10);
      p.line("M4.7 5L5.8 3.3 7.4 4M7.4 9L10 7.9", p.dye[3], .69);
      return;
    case 78: p.arm("M.3 .9L3 1 3.8 3 1 8.7H.3Z", 1, 9); return;
    case 79: case 80: case 81: return helmet(p, id);
    case 82:
      p.box(.1, 0, 2.8, 26, "#07111a");
      p.box(.6, .6, 1.6, 24, p.wash(1, 26, p.leather, "#4f6368", "#18232d", "#35505a"));
      p.box(.6, 4, .64, 20, "#aed4d8");
      p.box(.6, 6, 1.1, 2, "#f8ffff");
      return;
    case 84:
      jacket(p);
      p.cloth("M3 2L8 1 13 4 12 9 5 7Z", 1, 9);
      p.arm("M2.7 4L5.6 5 5.6 9 10 12 8 14 3 11 .6 7Z", 4, 13);
      p.arm("M11 6L15 7 15 13 13 18 11 18Z", 7, 17);
      p.line("M4 3L7 2.3 9 3M6 5L7 6.2", p.dye[4], .66);
      p.line("M3.2 6L3.5 8.1 5 10M12.6 8V12", "#ffdda0", .74);
      p.line("M11.7 16L12 17M13 15L13.1 16.9", "#8b3f20", .56);
      return;
    case 87:
      p.arm("M1 1L4 .4 7 4.3 10 4 11.6 6.2 9.5 7.5H6L.5 3Z", 1, 8);
      return;
    case 88: case 89: case 90: return mask(p, id);
    case 92: case 93: return charge(p, id === 92);
  }
});

// 白衣军官单独使用 actorPng.bin[4]，站姿只有这一组。
export const officer = wardrobe(p => {
  const jacket = p.wash(11, 28, "#d7dae7", "#fffcf4", "#eeedf6", "#b7bacd");
  const trouser = p.wash(26, 40, "#8d95af", "#e4e5ef", "#b6bdcf", "#73778a");
  p.shape("M4 25L13 25 16 39H10L9 29 8 39H3Z", trouser);
  p.line("M6 28L5.7 36M12 28L13.4 36", "#ffffff", .8);
  p.boot(1, 37.1, 8, false);
  p.boot(9, 37.1, 8.7, false);
  p.arm("M.5 22L4 22 3 28H.9ZM14 22L18 22 18.4 27 15.2 28Z", 21, 28);
  p.shape("M5 11L11 10 15 13 18.3 24 15 24.6 13.4 20 14 28H3.3L3.8 20 3 24.7L.4 24 1.3 16Z", jacket);
  p.line("M2.5 16L4 18 5.1 14M13 16L13.8 21", "#787e8a", .63);
  p.shape("M4 11L8 14 12 10 11 14 8 16 5 15Z", "#b0bfd2", .48);
  p.line("M8.2 13.7V27.8", "#676d79", .68);
  p.line("M1 23L3.1 23M15.1 23.3L17.6 22.6M2.5 13.6L4.5 12M11.5 11.6L14 13", "#ecad32", 1.24);
  for (let y = 16; y < 26; y += 3) p.box(8.8, y, 1.2, 1.2, "#c88a14");
  p.box(11, 16, 2.2, .8, "#355aa3");
  p.box(11, 17, 2.2, .8, "#c5252c");
  p.arm("M4 4L11 5.4 10 11 8 13 5 12 4 10 3.2 9Z", 6, 12);
  p.shape("M8.5 6L12 6 11.8 9.2 10 11Z", "#211d22");
  p.line("M4 7.6L6.2 7.3M4.5 10.1L6.8 10.4", "#2f1615", .64);
  p.box(4.1, 8.1, 1.7, .62, "#fff7db");
  p.box(4.5, 7.7, .75, 1.1, "#18181c");
  p.line("M9.5 8L8.9 9.4M6 11.8L7.5 11.9", "#9e4829", .46);
  p.shape("M3.5 4L2.4 .7 10.2 1.4 15.5 4 13.1 6.7 8.9 6.1 6 5.4 2 5.7Z",
    p.wash(.5, 6.5, "#fff", "#ebf0fa", "#acafc5", "#414b76"));
  p.line("M2.8 4.7L6 4.3 10 5 12 6.4", "#222953", 1.04);
  p.box(5, 2.4, 1.6, 1.7, "#2558b8");
});
