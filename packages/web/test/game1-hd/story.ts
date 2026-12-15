// 在连续回放的四倍画布上取样，避免单独测绘图函数时漏掉接错关卡或菜单的问题。
export function checkStory(canvas: HTMLCanvasElement, frame: number) {
  const briefing = [700, 1768, 2592, 3366, 4146, 4790, 6195].includes(frame);
  if (!briefing && !(frame >= 97 && frame <= 99 || frame >= 119 && frame <= 121 || frame === 205 || frame === 664)) return;
  const ctx = canvas.getContext("2d")!;
  const pixel = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data;
  function detail(x: number, y: number, w: number, h: number, label: string) {
    // 容忍不同浏览器的采样差异，只拦截误用低分辨率裁片或缺图。
    const data = ctx.getImageData(x, y, w, h).data;
    if (new Set(new Uint32Array(data.buffer)).size < w * h / 4) {
      throw new Error(`一代 F${frame} 的${label}缺少原画细节`);
    }
    return data;
  }
  function beret(x: number, y: number) {
    const data = detail(x, y, 100, 60, "主角头像");
    let red = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      if (r > 95 && r > 3 * data[i + 1] && r > 2 * data[i + 2]) red++;
    }
    if (red < 200) throw new Error(`一代 F${frame} 在主角头部未找到红帽`);
  }

  if (briefing) {
    beret(68, 690);
    detail(539, 54, 90, 59, frame === 1768 || frame === 3366 ? "简报人物" : "简报电台");
  } else if (frame <= 99) {
    beret(550, 481);
    detail(94, 39, 184, 120, "标题红帽");
    detail(500, 590, 70, 65, "菜单驾驶员");
    // 主菜单画向左的车。中间姿势车身降低一格，两个轮胎底边始终在 y=190。
    const top = frame === 99 ? 614 : 610;
    if (pixel(478, top - 2)[0] > 80 || pixel(478, top + 2)[0] < 80) {
      throw new Error(`一代 F${frame} 菜单车挡风玻璃位置异常`);
    }
    for (const x of [435, 598]) {
      if (pixel(x, 754)[0] < 15 || pixel(x, 760)[0] > 15) throw new Error(`一代 F${frame} 菜单车轮悬空或越界`);
    }
    // 从左右靴面向下扫描到车斗，不应露出黑色背景。
    for (const x of [581, 635]) {
      const { data } = ctx.getImageData(x, 627, 1, 12);
      for (let i = 0; i < data.length; i += 4) {
        if (Math.max(data[i], data[i + 1], data[i + 2]) < 8) throw new Error(`一代 F${frame} 主角未踩到菜单车踏板`);
      }
    }
  } else if (frame <= 121) {
    beret(68, 690);
    detail(539, 54, 90, 59, "简报电台");
    for (let i = 0; i < 3; i++) {
      const lit = pixel(573 + i * 8, 100)[1] > 150;
      const signal = pixel(639 + i * 8, 121 + i * 8)[2] > 150;
      if (lit !== (i <= frame - 119) || lit !== signal) throw new Error(`一代 F${frame} 电台灯与信号未同步`);
    }
  } else if (frame === 205) {
    beret(130, 725);
    if (pixel(130, 805)[1] < 240) throw new Error(`一代 F${frame} 底栏血条被遮挡`);
  } else {
    // 结算首帧 F663 只出文字，下一帧主角才登场。
    beret(296, 544);
  }
}
