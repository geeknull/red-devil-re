import { wardrobe, type Tailor } from "../hd/uniform.ts";

// 一代 4 号救援目标。两次转头共用同一件白大褂，眼镜和白须随头部转向。
function coat(p: Tailor) {
  const white = p.wash(0, 26, "#cab991", "#fbf5e6", "#fffef5", "#cbbb9d", "#faf6ed");
  const shadow = "#887755";
  p.shape("M4 24L9 22 16 24 17.8 29.4H11L8.8 25 8.4 29.5H1.3L1.4 27.7Z",
    p.wash(25, 30, "#162019", "#334433", "#99aa99", "#29372d"));
  p.line("M2.6 28.4L4.6 27.6 7 27.6M12.3 28.2L16 28.3", "#c6d2c5", .57);
  p.line("M1.5 29.1H8M11.2 29.1H17", "#161b17", .65);
  p.arm("M.7 14L3.6 14.1 4 17.6 2.1 18.4 .8 17Z", 14, 18);
  p.shape("M5 .8L1.8 2.1 .5 8.7 .7 15.2 3.2 16.3 6.2 7Z", white);
  p.line("M2 7L1.8 13M.8 13.9L3.5 14.3", shadow, .79);

  p.shape("M3.8 .6H14L17.6 5 15.5 13.2 17.3 19 18.3 26.2H10.2L8.5 24 5.8 25.4 2.4 26 3.4 15 2.6 9.1Z", white);
  p.shape("M3.8 4L5.4 6 5.2 14 6.2 17 5.6 21 3.2 25 3.8 16 3.3 13Z", "#ccbb99", 0);
  p.shape("M12 1L16 6 15 16 17.8 25.9 15 25.9 12.6 21 13.3 14Z", shadow, 0);
  p.line("M7 5L7.7 14.8 8.4 23.9", "#392f24", 1.05);
  p.line("M9.2 8L9.6 18 10.7 23.8M4 14L5.7 14.8M11.4 15L14.1 14.8", "#c4ae86", .73);
  p.line("M9.9 8.8L11.7 6.3 10.1 5.4 12.4 3M4.5 5.2L6.1 8", shadow, .62);
  p.line("M4.8 15.7L4.5 21.8 3.7 23.7M10.3 13L11.5 17.4 11.6 23.9", "white", .87);
  p.arm("M15.2 14L17.7 12.5 19.5 14.8 18 16.4 15 17.1 14.2 16Z", 13, 17);
  p.line("M15.2 15L16.3 16M16.5 14.5L17.7 15.6", "#855223", .4);
  p.shape("M12.4 3.5Q13.5 .3 15 1.7L19 5.4 21.4 11 21 15 18.9 16.1 16.8 13.7 16.3 10.2Z", white);
  p.line("M13 4.4L17 9.6 17.7 12.8M17.4 13L20.5 13.9", shadow, .77);
  p.line("M14.7 2.6L17.4 5.5 19.4 10.7M18.1 11.8L19.6 12.5", "white", .92);
}

function professor(p: Tailor, right: boolean) {
  if (right) {
    p.ctx.translate(14, 0);
    p.ctx.scale(-1, 1);
  }
  p.shape("M1.3 10L.6 5Q.3 2 4.7 .6Q11.1 -.3 12 6L10 12.6 6.8 15.3 2 13Z",
    p.wash(1, 14, "#b36b29", "#e8a854", "#ffe083", "#c88032", "#80421e"));
  p.shape("M6.4 .7Q12 .5 13.1 4.6L13 11.8 10 13 10.5 8 9 6 5.4 6.3 7.6 3Z",
    p.wash(1, 11, "#fafffa", "#9baa9d", "#50604d", "#263329"), .65);
  p.line("M7 1.4L9.5 2.2 11 3.9M7.3 4.9L9 4.5 10.3 5.6", "#ffffff", .76);
  p.line("M2.6 3.8Q3 2.3 4.4 2.4M2 4.6L1.9 5.5", "#ffed87", .87);
  p.arm("M8.8 9Q10.4 5.8 11.1 8.3L10.8 10.4 9.1 11.5Z", 7.8, 11);
  p.line("M9.4 8.8L10.1 8.8 9.6 10", "#865121", .55);
  p.line("M1.3 7.4L3 7.8M4.7 7.6L7 7", "#4f3420", .89);
  p.line("M6.8 8.5L9.8 7.9", "#151713", .79);
  for (const x of [.4, 3.9]) {
    p.shape(`M${x} 8.2h3.2v2.6l-.8.9h-2l-.4-.9Z`, p.wash(8, 12, "#ffffff", "#aaeefd", "#f7ffff"), .8);
    p.box(x + 1.45, 8.8, .83, 1.44, "#16181e");
    p.line(`M${x+.3} 9.4l1-1`, "#ffffff", .55);
  }
  p.shape("M1.2 12.3L3.2 11.7 6.2 12 8.2 10.8 8.7 14.5 6 20.5 3.8 19.2 1.4 15.6Z",
    p.wash(12, 20, "white", "#dae5dd", "#ffffff", "#99aa99"));
  p.line("M2 13.5Q3.8 12.7 5.6 13.4", "#282820", .88);
  p.line("M2.6 14.5L5.4 14.5M7.2 13L6.3 16.8 5.8 18.9", "#99aa99", .62);
  p.line("M2.7 15.2L3.6 17 4.5 17.9M7.7 11.9L7.3 13", "#ffffff", .73);
}

export const rescue = wardrobe((p, id) => {
  if (id === 0) coat(p);
  else professor(p, id === 2);
});

// 一代 5 号被缚士兵。头发和受击效果是独立小图，第二组才会出现红色飞溅。
function kneeling(p: Tailor) {
  const dark = "#555500";
  const cloth = p.wash(2, 24, "#5b6008", "#9ba724", "#52590b", "#374001", "#9caa30", "#515807");
  p.shape("M9 4L14.7 1.7 18.3 6.7 21.9 12 21.2 20.3 17.5 24.8H7L4 18 5 11Z", cloth);
  p.shape("M16.6 21L21.5 18.5 21.9 23.5 21.2 25.5H14.8Z", p.wash(19, 25, "#6e7861", "#26332b", "#131d17"));
  p.line("M20.7 21.6L20.5 24", "#9bab9b", 1.12);
  p.shape("M12 3L15 2 17 5.2 15.1 9.2 11 11.1 10 8.5Z", p.wash(2, 11, dark, "#a6b23e", "#ddee55", dark));
  p.line("M13.2 7.1L14.5 4.6 14.5 6.8M11 8.3L11 10.6", "#e7f560", .82);
  p.arm("M16.5 10L17.3 6.5 19 6.8 20.6 10.5Z", 7, 11);
  p.line("M19.4 16.4L18.4 20H16M18.8 17.2L20.9 16", "#252605", .92);
  p.shape("M4 11L12 8 16 10 15.5 18.7 9.8 20.1 5.5 18.2Z", cloth);
  p.shape("M2.8 19.9L6.2 18.6 15.2 18.6 18.5 20 17.8 23.4 13.4 25.4H4.4L2.3 23.5Z", cloth);
  p.line("M6 19L6 22 7.4 24.8M8.8 19L9.2 23 11 25M11.1 19L12.7 22 15.4 22.5", "#39420a", .83);
  p.line("M4.8 20L5 21.7M8 20.8L8.3 22.6M11.7 19.7L13.5 20.3", "#e0ed63", .85);
  p.line("M3.5 20.5L3.7 22 4.7 22.4M10.2 19.4L10.8 21.3", "#f10228", .84);

  p.shape("M.6 0H9.4L12.3 2.5 9.6 7.2 8 10 5.1 10.8 3.1 9.6 2.9 7.8 1.3 7Z",
    p.wash(.2, 11, "#855222", "#d89540", "#ffdd55", "#db9f4b", "#925623"));
  p.shape("M9 .6L11.8 2.1 9.5 7.6 6.2 10.2 7.2 6.4 8.8 5.4Z", "#935618", 0);
  p.line("M2.5 2.8L5.3 2M3.2 7.9L5.3 7.8", "#301a0e", .73);
  p.line("M3.2 3.1L4.3 3.2M4.8 4.8L5.4 4.2", "#fff4ba", .8);
  p.line("M4.1 2.8L4 3.4", "#161313", .57);
  p.line("M9.1 3.3Q10.6 1.2 10.7 3.2L9.8 4.5", "#754215", .57);
  p.line("M5.4 9.1L6.1 8.7M3 5L3.1 6.6", "#a7541c", .56);

  for (let i = 0; i < 3; i++) {
    const y = 9.2 + i * 2.1;
    p.shape(`M4 ${y+3}L13 ${y+.7}Q17 ${y-.4} 21 ${y}Q23 ${y+1} 21 ${y+2.1}L13 ${y+2.7} 5 ${y+5}Z`,
      p.wash(y, y+4, "#66300f", "#bc4805", "#8a370d", "#652809"), .55);
    p.line(`M13.3 ${y+1.3}L18.5 ${y+.6}M7.1 ${y+2.6}L10.8 ${y+1.7}`, "#df8442", .51);
  }
  p.line("M12.3 10.6L13 16.1M13.2 10.1L13.9 15.8", "#422313", .67);
  p.line("M6.2 13L10.1 12.3M8.1 16.8L9.7 16.5", "#ffefe0", .89);
  p.line("M5.1 14.8L6 15.7 5.5 17M8.3 14.9L10.7 14.3", "#ff0022", .95);
}

export const prisoner = wardrobe((p, id) => {
  if (id === 0) {
    p.shape("M.4 4Q2 .5 6.6 .5Q12.8 0 13.6 4.6L12.1 7.4 10.7 6.1 9.3 7.4 7.8 4.8 6.2 7.4H1.7Z",
      p.wash(.3, 7, "#151927", "#0a0d12", "#050606"));
    p.shape("M5.9 7L7.8 4.6 9.7 7Z", "#855222", 0);
    p.line("M2.7 3.2Q4 1.8 6.6 1.7M8.6 1.7L10.5 2.3", "#38404b", .57);
  } else if (id === 1) {
    kneeling(p);
  } else {
    p.shape("M2.8 .4L6 .3 8 1.6 9.9 2.2V4L6 4.7 3.1 6 4 3.8 2.6 3 5 2Z", "#ff0022", 0);
    p.line("M1 1.2L2 1.7M.5 3.7H2M1.6 5.2L1.1 5.8", "#ff0022", .76);
  }
});

// 18 号军官。常态头部有正、侧两张。挥臂、跪地和倒地各自带头部或帽形。
function militaryCap(p: Tailor) {
  p.shape("M.5 6L2.1 4.4 2.6 1.3 6 .5 9 3.1 12.7 6.5 12.1 9.7 9.5 8.6 5.7 7.3 1 7.7Z",
    p.wash(.5, 9.5, "#555566", "#777799", "#53546b", "#292a40"));
  p.line("M3 1.4L5.8 1.2 8 3M7.6 3.2L9.4 5 11.9 6.4", "#bcbcd1", .69);
  p.line("M2.9 3.7L5.5 3.3 8.8 4.7", "#141621", .68);
  p.shape("M2.5 5L6.3 5.1 8.9 7 .5 7.4 .4 6.3Z",
    p.wash(5, 7.4, "#777799", "#bbbbcc", "#343448"), .66);
  p.line("M1.4 6.5L3.7 6.3", "#ffffff", .64);
  p.shape("M3.1 1.8L4.5 1.5 5.2 2.8 3.6 3.2Z", "#ffcc13", .33);
  p.line("M3.6 2.4L4.1 2.2", "#fffbaa", .38);
}

function officerHead(p: Tailor, profile: boolean, shouting = false) {
  p.shape("M2 6L11 6.6 11 11.4 9.2 15.2 7 17.3 4.2 18.4 1.4 17.5 1.8 14.3 .9 13.1 1.8 10Z",
    p.wash(8, 18, "#7b230e", "#ff9955", "#ffcc99", "#d86025", "#963214"));
  p.shape("M1.5 8.9L2 7H11.7V12L9.6 15.8 8 16.8 8.8 14.2 9.2 10.8 6.4 9.1Z",
    "#5d170e", .61);
  p.line("M8.6 12.7Q9.6 10.9 10 12.7L9.3 13.9", "#e67739", .69);
  p.line(profile ? "M2 10L3.8 10.4M3.9 10.5L6.4 9.7" : "M2 9.9L3.7 10.7M5.3 10.5L7.8 9.8", "#561909", .75);
  p.line(profile ? "M3.9 11.3H5.6M2.8 12.7L2.1 12.9" : "M2 11.4H3M5.5 11.4H7.3", "#fff0ca", .64);
  p.line(profile ? "M4.4 10.8V11.6" : "M2.5 10.9V11.7M6.2 10.8V11.7", "#201411", .68);
  p.line(profile ? "M2.7 11.7L1.4 13 2.6 13.4" : "M4.3 11.1L3.2 13 4.7 13.2", "#a7441a", .51);
  p.shape(profile ? "M1.3 13.4L3 13 5.4 14.3 3.2 14.1 1.3 14.6Z" :
    "M2.1 14.2L3.9 13 5.2 13.2 6.9 14.9 4.3 14.1 2.2 14.9Z", "#281614", .36);
  if (shouting) {
    p.shape("M1.2 13.9L4 13.6 5.2 15.3 2.4 16 .9 15.5Z", "#670e11", .48);
    p.line("M1.6 14.5H3.4", "#ffedd2", .54);
  } else {
    p.line(profile ? "M1.7 15.1L4.5 15.2" : "M3 15.5L5.4 15.4", "#713016", .6);
    p.line(profile ? "M2.6 16.3L4.5 16.5" : "M3.4 16.6L5 16.5", "#ffb471", .51);
  }
  militaryCap(p);
}

function wool(p: Tailor, d: string, top: number, bottom: number) {
  p.shape(d, p.wash(top, bottom, "#4c4b62", "#8989a7", "#64647e", "#555566", "#323348"));
}

function cuff(p: Tailor, x: number, y: number) {
  p.ctx.save();
  p.ctx.translate(x, y);
  p.shape("M.5 1.2L2.9 .7 4 2.6 3.2 4.7 1.1 4.2 .2 3Z",
    p.wash(.7, 4, "#efefff", "#bbbbcc", "#63647c"), .67);
  p.line("M.9 2L1.4 3M2.2 1.6L2.6 3.4", "#66647c", .47);
  p.line("M.3 .4L3.5 .4", "#242338", 1.2);
  p.box(2.4, .1, .9, .8, "#ffdc25");
  p.ctx.restore();
}

function officerBoot(p: Tailor, x: number, y: number, w: number, right: boolean, far = false, angle = 0) {
  const c = p.ctx;
  c.save();
  c.translate(x + w / 2, y + 2.5);
  c.rotate(angle);
  c.scale((right ? -1 : 1) * w / 8, 1);
  c.translate(-4, -2.5);
  p.shape("M3.5 .4H7.4V4.6H.5L.4 3.1 1.5 2.3 3.2 2Z",
    p.wash(.4, 4.4, "#383946", far ? "#555566" : "#777799", "#303042", "#10101a"));
  p.line("M.9 3.9H7.1M4.2 .9L4 2.5", "#10111b", .64);
  p.line("M1.1 3L2.7 2.6M4.9 1.1V2.6", far ? "#9999b0" : "#e6e5fb", .63);
  c.restore();
}

function step(p: Tailor, id: number) {
  if (id === 12) {
    wool(p, "M3.6 0H7.6V5H3.3ZM9.4 0H13L13.8 5H9.5Z", 0, 6);
    officerBoot(p, 0, 2, 8, false);
    officerBoot(p, 9, 2, 7, true);
    return;
  }
  if (id === 2 || id === 4) {
    const front = id === 4;
    wool(p, "M4 17H9L10.8 22.7 7.3 25H4.5L5.7 22Z", 18, 25);
    officerBoot(p, front ? 6 : 3, front ? 19.6 : 22, 7.6, !front, front);
    wool(p, "M6 18H11L13.3 22 10 24 7.7 22Z", 18, 24);
    officerBoot(p, front ? 3 : 7, front ? 22 : 19.6, 7.2, false, !front);
    p.line("M8.5 20L10.4 21.5", "#adaec0", .62);
  } else if (id === 3) {
    wool(p, "M7 18H12L16.4 23.5H13.3L10.1 21Z", 18, 24);
    officerBoot(p, 10, 21, 7, false, true);
    wool(p, "M5 18H10L6 24H1.3L3.2 21Z", 18, 24);
    p.line("M4.6 20.6L3.5 22.5", "#c6c5db", .7);
    officerBoot(p, 0, 21, 7.3, false);
  } else {
    wool(p, "M6 18H10.7L9.8 25H6ZM12 18H16L20 24H15Z", 18, 25);
    p.line("M7.4 21L7.1 23M15.5 21L17.4 23", "#c4c4da", .73);
    officerBoot(p, 3, 22, 7.6, false, true);
    officerBoot(p, 13, 22, 7, false);
  }
}

function officerCoat(p: Tailor, id: number) {
  const c = p.ctx;
  const stride = id === 1, still = id === 0;
  c.save();
  c.translate(stride ? 4 : id === 4 ? -1 : 0, still ? 0 : -1);
  if (!still) p.arm("M4 1L11 1 7 5 3 4Z", .5, 5);
  if (stride) {
    wool(p, "M5 4L.4 7 -2 10.6 1.4 12.5 6.8 7Z", 4, 12);
    cuff(p, -3.8, 10.5);
  } else {
    wool(p, "M4 2L1.7 3 .6 10.6 3 11.4 5 7Z", 2, 11);
    cuff(p, .3, 9.7);
  }
  p.box(3.3, 18.1, 10.5, 1.9, "#131420");
  wool(p, "M3 4L8 4 12.8 1 15 6.8 12.8 10 15 18.9 9.7 19.4 8.5 18.1 7 19.5 1.7 18.7 4 10Z", 3, 19);
  p.line("M4 5.5L7 8 10.5 4.7M6.8 9L7 17.8M4.9 11L3.8 16", "#2b2d42", .72);
  p.line("M4.4 12.3L3.2 16M8.8 11L8.8 16M10.6 12L12.8 16", "#a4a4bc", .61);
  p.line("M3 8.7H13.2", "#0d101b", 2.5);
  p.line("M3.4 8.7H12.7", "#781713", 1.14);
  p.box(5.5, 7.9, 1.7, 1.6, "#e5e7ec");
  const handX = still ? 14 : stride ? 16.4 : id === 3 ? 7.5 : 10;
  const handY = still ? 11.8 : stride ? 11.6 : 12.7;
  wool(p, `M11.2 4Q13 0 15.3 2L${handX + 3.5} ${handY}L${handX} ${handY+.6} ${handX < 12 ? 11.3 : 13.1} 6Z`, 1.5, 13);
  p.line(`M13 3.6L${handX < 12 ? 13.3 : 15} 4.7 ${handX+2.4} ${handY-1.5}`, "#bcbdd0", .71);
  p.line("M12.1 2L14.1 1.5 15.5 2.6", "#413f55", 1.63);
  p.line("M12 1.5L14 1.2 15.6 2.4", "#ffd334", 1.04);
  cuff(p, handX, handY);
  c.restore();
}

function order(p: Tailor) {
  wool(p, "M4 29L9 29 7 37H3ZM13 29H17L22.4 36.5H18Z", 30, 37);
  p.line("M5 33L4.6 35M16 33L19 35", "#afafc8", .7);
  officerBoot(p, 0, 34, 8, false);
  officerBoot(p, 16, 34, 7, false);
  wool(p, "M4.3 14L10 12 16 16 17.7 21 16.6 24 20.4 31.3H12.4L11 30 9 31.3H3L6.5 22Z", 13, 31);
  p.line("M10.3 17L12.6 21 12.4 28.6M8.4 24L6.8 28.7M13 23L16 29", "#323045", .74);
  p.line("M14 25L17 28.3M6.5 28L5.3 29.3M9 24L10 26", "#b4b4cd", .72);
  p.line("M6 21.4H17", "#111320", 2.58);
  p.line("M6.2 21.4H16.8", "#771415", 1.03);
  p.box(11, 20.5, 1.7, 1.5, "#eeeeff");
  p.ctx.save();
  p.ctx.translate(18.1, .1);
  p.ctx.scale(-1, 1);
  officerHead(p, true, true);
  p.ctx.restore();
  wool(p, "M7.9 15L4.8 16 4 12.1 1.4 12.1 .4 16.7 1.1 20 5 20.4 9 18.5Z", 11, 20);
  p.line("M.9 14L3.9 13", "#f1a82d", .84);
  p.line("M1.7 15L1.5 18.7M5.3 17L6.7 16.5", "#c3c3d7", .7);
  cuff(p, 2.3, 8.6);
}

function raisedArm(p: Tailor, close: boolean) {
  wool(p, close ? "M.1 13L3 10 4 5.5 8.5 6 7 12 3 15.7H.1Z" :
    "M0 10L4 9 9.6 5.6 13 8 9 12 3.2 14.6H0Z", 6, 15);
  p.line(close ? "M2 14L4.3 11 5 8.7" : "M2 10.7L5 10.1 9 7.7", "#b4b4cd", .77);
  p.line(close ? "M4 6L8.2 7.2" : "M8 7L11 10", "#212236", 1.7);
  p.line(close ? "M4 5.7L5.6 6.3" : "M7.9 6.8L9.2 8.2", "#c97d35", .83);
  p.ctx.translate(close ? -5 : 0, 0);
  p.shape("M10 6L9.1 3 10.1 1.8 11.1 2.3 11.7 .9 13 .5 14.5 2.4 14.2 5.6 12 7.2Z",
    p.wash(1, 7, "#ffffff", "#bbbbcc", "#777799", "#555566"));
  p.line("M10.6 2.6L11.3 4.9M12.8 1.2L13.4 3.4", "#ffffff", .68);
  p.line("M11.5 2L12 4", "#4e4f67", .53);
}

function collapse(p: Tailor, down: boolean) {
  if (down) {
    wool(p, "M.4 4L3 1.4 8.7 1 11 .5 15.2 1.4 22.2 6.6 23 10 19 12 9 12.6 4.8 10.3 2 7Z", .6, 12);
    wool(p, "M.6 9L3.1 6.7 7 7.4 8.7 11.3 2.3 11.8Z", 7, 12);
    wool(p, "M8 8L10.5 5.4 14.8 5.6 17.6 10.4 16 11.6 13 9.6 10.1 11.8Z", 5, 12);
    p.line("M1.8 3L6.2 2.4M10.2 1.3L13.4 1.5M9.8 7.8L13.3 6.6M2 8.8L3.8 7.9", "#bcbdd1", .75);
    p.line("M1.4 4.2H9L14 3.7 17.7 5.6M8.2 2L8 6.1M20 8L21.7 11.4", "#131423", 1.13);
    p.line("M16.6 2.5L19 6.5", "#414158", 1.1);
    p.shape("M20 11.5L21 9.3 24.4 9 25.5 11.2 25 12.5H21Z", p.wash(9, 13, "#eeeeff", "#777799", "#32334b"));
    p.line("M22.7 10.2L24 10.3", "#d5d5ec", .58);
    return;
  }
  wool(p, "M3 13H14L16 16 16 26 12 31 3 29 3.4 22Z", 13, 27);
  p.line("M2 21.3H13.5", "#19192e", 2.6);
  p.line("M2.3 21.3H13", "#780e0b", 1);
  p.box(5.3, 20.8, 1.5, 1.1, "#fff");
  wool(p, "M1.4 26L4.3 23 7 24.2 10.4 28.9 18 29.6 17.9 32.7H4.8L1.4 29Z", 23, 33);
  officerBoot(p, 14, 28.5, 7, true, false, 1.26);
  wool(p, "M2.1 28.9L6 25.1 10.7 23.2 14.5 26.6 14 31 7 31.4 4.9 30Z", 24, 32);
  p.line("M7 26.6L9 25.3 10.5 26.6M3.3 25.8L3.8 27.8", "#cfcde3", .63);
  officerBoot(p, 2.8, 29, 7.1, false);
  wool(p, "M12 16.5L14 13.8 16.5 15.4 18 21 16.7 26.7 12.1 25.8 14.1 21Z", 14, 26);
  p.line("M12.6 14.7L14.7 14.2 16.5 15.8", "#ffd431", .92);
  p.line("M15 17L16.3 20.4 15.6 23", "#b8b6d5", .82);
  cuff(p, 11.7, 24.9);
  p.ctx.translate(1.1, -.1);
  p.ctx.rotate(.04);
  officerHead(p, true, true);
}

export const commander = wardrobe((p, id) => {
  if (id === 0) return officerCoat(p, 0);
  if (id === 12) return step(p, id);
  if (id < 5) {
    step(p, id);
    officerCoat(p, id);
  } else if (id === 5) order(p);
  else if (id < 8) collapse(p, id === 7);
  else if (id < 10) raisedArm(p, id === 9);
  else officerHead(p, id === 11);
});
