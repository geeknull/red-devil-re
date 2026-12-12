export interface Scene {
  game: 1 | 2;
  title: string;
  width: number;
  height: number;
  jar: string;
  jarHash: string;
  frames: number[];
  rgbHash: string;
  fixture?: { name: string; result: 16 | 18 };
}

const game1 = {
  game: 1, width: 176, height: 208,
  jar: "红魔特种兵.jar",
  jarHash: "337bf1dacbc6a8c0a4992932ea731e04127d6d9719330412d82b83002fe59d63",
} as const;

const game2 = {
  game: 2, width: 176, height: 204,
  jar: "红魔特种兵2-深海战舰.jar",
  jarHash: "c15d83c787713b4b195174906a29bd7e75f8569f28cd46f931832923df179b21",
} as const;

function range(first: number, last: number) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

// 帧号从 0 开始。指纹来自 FreeJ2ME 实测，按顺序拼接所有整屏 RGB24 字节。
export const scenes: Scene[] = [
  {
    ...game1, title: "一代任务六开场",
    frames: range(213, 259),
    rgbHash: "8a7f1a9143a7352113c038678df8d15107b0ebc9a3eac0134e2d945320d74aac",
  },
  {
    ...game1, title: "一代任务四开场、实战与通关淡出",
    fixture: { name: "game1-beat-level3", result: 16 },
    // F850–861 连续叠加半透明黑色。F862 切换状态，F863 开始绘制结算文字。
    frames: range(213, 862),
    rgbHash: "bc4c1bf6d5124bb54241f516606333a1db44c371cfc6af48410f53aee4ea6f1e",
  },
  {
    ...game2, title: "二代飞扬标志与加载进度",
    // F46–63 为同一幅静止图。F64 无进度条，F65–87 每帧有变化。
    frames: [46, ...range(64, 87)],
    rgbHash: "61a8d64eaa323407f0cff5270fc74f51ccc6929efdca1259bdaa259df40d2edf",
  },
  {
    ...game2, title: "二代任务一开场、实战与通关展开动画",
    fixture: { name: "game2-beat-level0", result: 16 },
    // F177 画简报文字，F668 起画结算文字。F208、F562–563 涵盖镜像旋转。
    frames: [...range(134, 176), ...range(178, 667)],
    rgbHash: "f9944d4e91764052a95603e55efe31e3fcde36327688172d015b841dffbb2a3e",
  },
  {
    ...game2, title: "二代任务三开场、实战与失败展开动画",
    fixture: { name: "game2-fail-level2", result: 18 },
    // F130 画简报文字，F380 起画结算文字。
    frames: [...range(109, 129), ...range(131, 379)],
    rgbHash: "bb71388b32a70b05f71995772da3327105157ef6cea7dc0e8ca68c24ab3dccb6",
  },
];

export const save = [5, 5, 1];
