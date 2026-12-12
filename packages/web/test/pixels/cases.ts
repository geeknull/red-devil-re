export interface Scene {
  game: 1 | 2;
  title: string;
  width: number;
  height: number;
  jar: string;
  jarHash: string;
  frames: number[];
  rgbHash: string;
  fixture?: {
    name: string;
    stateHash: string;
    saved: string;
    checkpoints: [frame: number, uiState: number, level: number][];
    positions?: [frame: number, pixelX: number, pixelY: number][];
  } & ({ mode: "results" } | { mode: "mission" | "route"; level: number } | { mode: "campaign"; level: 0 });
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
    ...game2, title: "二代飞扬标志与加载进度",
    // F46–63 为同一幅静止图。F64 无进度条，F65–87 每帧有变化。
    frames: [46, ...range(64, 87)],
    rgbHash: "61a8d64eaa323407f0cff5270fc74f51ccc6929efdca1259bdaa259df40d2edf",
  },
  // 以下回放从 F0 至最后一帧全部检查状态。只把没有系统文字的帧段列入整屏 RGB 检查。
  // 一代前三关含雨线，任务四的 F850–861 为连续半透明淡出。任务二、五失败后重试。
  {
    ...game1, title: "一代任务一开场与实战",
    fixture: {
      name: "game1-mission0", mode: "mission", level: 0,
      checkpoints: [[265, 10, 0]],
      saved: "0,0,1", stateHash: "663e151920bdc5b11c290903ddcfbf1bb5f953479c0455c07af41aa199529b47",
    },
    frames: range(183, 399),
    rgbHash: "60cd35065a10a86d59a99bc3184cce99b3e3112be6804602ec98e8b222aa25ab",
  },
  {
    ...game1, title: "一代任务一经下层通关并进入任务二",
    fixture: {
      name: "game1-beat-level0", mode: "route", level: 0,
      positions: [[379, 321, 192], [392, 144, 320]],
      checkpoints: [[199, 10, 0], [379, 20, 0], [392, 10, 0], [632, 19, 0], [662, 16, 0], [679, 2, 1], [778, 10, 1]],
      saved: "1,1,1", stateHash: "b95d8d5a0d996f20b2e8080f0bb76dede722f23627cdd3a161dba2eb53376b06",
    },
    frames: [...range(183, 662), ...range(762, 799)],
    rgbHash: "ece843b9dfdb58219a1280e1526e9bb9babe9269b259085a100a25a18bc4f9aa",
  },
  {
    ...game1, title: "一代任务二失败与重试",
    fixture: {
      name: "game1-mission1", mode: "mission", level: 1,
      checkpoints: [[265, 10, 1], [345, 18, 1], [410, 2, 1], [509, 10, 1]],
      saved: "1,1,1", stateHash: "40b0dd09e9e7b3ec1742c020768842e6b4938034bbd34c14ae3f52794f0e658b",
    },
    frames: [...range(213, 345), ...range(493, 559)],
    rgbHash: "dd714f66419949c1106f2eb4788ec189bfb463e1c93371fc1c3b327c4fa72d7c",
  },
  {
    ...game1, title: "一代任务三开场与实战",
    fixture: {
      name: "game1-mission2", mode: "mission", level: 2,
      checkpoints: [[265, 10, 2]],
      saved: "2,2,1", stateHash: "0e5998355a26532fad79c91eeeaaf028f9b1e62b3ee05e6907f85fd36543a326",
    },
    frames: range(213, 399),
    rgbHash: "1ddc966caea10f47f8ca7c11650764ec43cb3a47cce7ca13ab84bb1f5c8379ca",
  },
  {
    ...game1, title: "一代任务四至六连续通关并进入任务七",
    fixture: {
      name: "game1-beat-level3", mode: "route", level: 3,
      checkpoints: [
        [260, 10, 3], [838, 19, 3], [862, 16, 3], [904, 2, 4], [986, 10, 4],
        [1616, 19, 4], [1664, 16, 4], [1684, 2, 5], [1783, 10, 5],
        [1968, 20, 5], [2187, 20, 5], [2289, 20, 5], [2302, 16, 5], [2328, 2, 6], [2427, 10, 6],
      ],
      saved: "6,6,1", stateHash: "78b95db9e23f30168044bbf723c0903d6b9115ec5ff694c1046b270700e8e930",
    },
    frames: [...range(213, 862), ...range(987, 1664), ...range(1767, 2302), ...range(2411, 2463)],
    rgbHash: "eba5aa8a894b191a62f27114fc795272ba763997265dc4a1d8f988fa8e864b00",
  },
  {
    ...game1, title: "一代任务五失败与重试",
    fixture: {
      name: "game1-mission4", mode: "mission", level: 4,
      checkpoints: [[265, 10, 4], [389, 18, 4], [410, 2, 4], [492, 10, 4]],
      saved: "4,4,1", stateHash: "ebedd4a506538dbf51bd0221c9160ddfabf6f5690910859d0632270cded3db2d",
    },
    frames: [...range(213, 389), ...range(493, 559)],
    rgbHash: "79171aa34486f0b17a5b5d00ecb1109824fc7a5873729ef2bb0939c5f0d81d66",
  },
  {
    ...game1, title: "一代任务五实战通关并进入任务六",
    fixture: {
      name: "game1-beat-level4", mode: "route", level: 4,
      checkpoints: [[265, 10, 4], [876, 19, 4], [919, 16, 4], [944, 2, 5], [1043, 10, 5]],
      saved: "5,5,1", stateHash: "845c3822963afe78e7a4568a9aedc990b38ba765982cb7e5d7c41f30460de2a4",
    },
    frames: [...range(213, 919), ...range(1027, 1079)],
    rgbHash: "b4216aaad1fc50eb0010ef9a86b747b073f1cdc26dbbd706b91fc08b49b60acc",
  },
  {
    ...game1, title: "一代任务六开场与实战",
    fixture: {
      name: "game1-mission5", mode: "mission", level: 5,
      checkpoints: [[265, 10, 5]],
      saved: "5,5,1", stateHash: "bb63de4bdd4e2922edaebc1310134c07a3d7b3081bd58fd0333c42c71a6144ce",
    },
    frames: range(213, 399),
    rgbHash: "b560a0777051ab84f784a4cd72ff7100cf4a6321d0725c48b958705d884a7798",
  },
  {
    ...game1, title: "一代任务六实战通关并进入任务七",
    fixture: {
      name: "game1-beat-level5", mode: "route", level: 5,
      checkpoints: [[229, 10, 5], [414, 20, 5], [633, 20, 5], [735, 20, 5], [748, 16, 5], [774, 2, 6], [873, 10, 6]],
      saved: "6,6,1", stateHash: "1d179e869b8d7524e387589fda362633b63b268d872e4933b010a6e5704c04ca",
    },
    frames: [...range(213, 748), ...range(857, 909)],
    rgbHash: "9987f8e04b134a024b81357bd181ac37975811fee78ef89bab4c9ec6b69527db",
  },
  {
    ...game1, title: "一代任务七开场与实战",
    fixture: {
      name: "game1-mission6", mode: "mission", level: 6,
      checkpoints: [[265, 10, 6]],
      saved: "6,6,1", stateHash: "445a2b998cb517d4efead7811c9226232f90e6e97a22110527de79e1a57f46bd",
    },
    frames: range(213, 399),
    rgbHash: "b1c04bfadbcf3653542c4df96cd70d957df311456e4eb1bcc96aa058aedc43c6",
  },
  {
    ...game1, title: "一代任务八开场卷动与实战",
    fixture: {
      name: "game1-mission7", mode: "mission", level: 7,
      checkpoints: [[229, 21, 7], [296, 10, 7], [350, 10, 7]],
      saved: "7,7,1", stateHash: "b61bf63d071a88aa868b0c879cdfd0fd2118b73bcc7efdebfeeab7f5176dff2d",
    },
    frames: range(213, 399),
    rgbHash: "d7b07743f04d6f17967dccf44ff44e310018e502fe9667fca8cb201378fc7b92",
  },
  // 二代 F177/130 等简报和结算文字跳过像素采样，任务一 F208、562、563 保留镜像旋转。
  // 部分关卡过渡时会保留加载文字，例任务二 F109。等 HUD 完整覆盖后再采样。
  {
    ...game2, title: "二代任务一实战通关、任务二与菜单继续",
    fixture: {
      name: "game2-beat-level0", mode: "route", level: 0,
      checkpoints: [[187, 10, 0], [657, 16, 0], [905, 2, 1], [945, 10, 1], [970, 4, 1], [985, 2, 1], [1030, 10, 1]],
      saved: "1,0,1,1,14", stateHash: "5c94076daf18570bf2311d7d1ac3311ed009cc5cbb8fea373e0bdf948c5f5434",
    },
    frames: [...range(134, 176), ...range(178, 667), ...range(910, 930), ...range(936, 969), ...range(990, 1010), ...range(1021, 1059)],
    rgbHash: "0baa338b169ae94aab8f0afec7e00344b2fac8e23727138ee1242aaf22fb96d0",
  },
  {
    ...game2, title: "二代任务二开场与实战",
    fixture: {
      name: "game2-mission1", mode: "mission", level: 1,
      checkpoints: [[242, 10, 1]],
      saved: "0,0,1,1,0", stateHash: "bec45e988abc87c110d4e4995985860e799e9f140d5f81db86dabfc1e9b8fc3f",
    },
    frames: [...range(110, 130), ...range(132, 399)],
    rgbHash: "922df0a588b86e665b18021d6efc83e59d3ff9ce9b3db4a161f904caf9941ce5",
  },
  {
    ...game2, title: "二代任务三失败、重试与菜单继续",
    fixture: {
      name: "game2-fail-level2", mode: "route", level: 2,
      checkpoints: [[140, 10, 2], [369, 18, 2], [420, 2, 2], [460, 10, 2], [618, 18, 2], [665, 4, 2], [675, 2, 2], [720, 10, 2]],
      saved: "0,0,1,2,0", stateHash: "a9bb2a8e7b7804028d97e70b5268adf442c93201a2ca34a2ef6f4a5c1000f1cb",
    },
    frames: [...range(109, 129), ...range(131, 379), ...range(424, 444), ...range(451, 628), ...range(679, 699), ...range(711, 739)],
    rgbHash: "0337d707edbaba6cf5e4067a683025ce56800a154f676e6fd82192737027d9bc",
  },
  {
    ...game2, title: "二代任务四对话后的实战与失败",
    fixture: {
      name: "game2-mission3", mode: "mission", level: 3,
      checkpoints: [[124, 10, 3], [213, 10, 3], [286, 18, 3]],
      saved: "0,0,1,3,0", stateHash: "833bd7837ef994aab33b9299a09c8aa3636a4c25780aca357609989625f44e99",
    },
    frames: [...range(114, 123), ...range(193, 202), ...range(204, 296)],
    rgbHash: "c3952dde6740a2506377ddb9375d5f2f89936f8ac49d310bb10a5ac7bc6306e5",
  },
  {
    ...game2, title: "二代任务四两次传送",
    fixture: {
      name: "game2-warp-level3", mode: "route", level: 3,
      positions: [[335, 684, 160], [336, 48, 608], [475, 717, 608], [476, 48, 448]],
      checkpoints: [[192, 22, 3], [213, 10, 3], [336, 10, 3], [476, 10, 3], [510, 10, 3]],
      saved: "0,0,1,3,0", stateHash: "609f92a5b45ac4703f1dad896fe49c94eeeb93ae8f9e341f7eb294594432ae07",
    },
    frames: [...range(114, 123), ...range(193, 202), ...range(204, 510)],
    rgbHash: "097cc7071eb242613bafbe65fc9299b22866888c8561030c52feb641253f6fa7",
  },
  {
    ...game2, title: "二代任务五开场与实战",
    fixture: {
      name: "game2-mission4", mode: "mission", level: 4,
      checkpoints: [[123, 10, 4], [182, 10, 4]],
      saved: "0,0,1,4,0", stateHash: "f3410437921d9c50a2d7f05d68bcdccd48ec846450040a0cd0c84924097a6cf9",
    },
    frames: [...range(113, 122), ...range(162, 171), ...range(173, 399)],
    rgbHash: "aad637db38a3ffcd6489e868ef4cbeae6cc598b70b62a6e56a16fc99cd0cddab",
  },
  {
    ...game2, title: "二代任务六开场与实战",
    fixture: {
      name: "game2-mission5", mode: "mission", level: 5,
      checkpoints: [[119, 10, 5], [186, 10, 5]],
      saved: "0,0,1,5,0", stateHash: "62673a0fbed53886f876f0bb8aa7b117f7ce3efb08bbddbafc514ddd4ffb677d",
    },
    frames: [...range(109, 118), ...range(166, 175), ...range(177, 399)],
    rgbHash: "748d284282630f68099d715c95ddd8da7431793b8b300edda9a72fdfdbacdda1",
  },
  {
    ...game2, title: "二代任务七实战与失败",
    fixture: {
      name: "game2-mission6", mode: "mission", level: 6,
      checkpoints: [[121, 10, 6], [173, 10, 6], [338, 18, 6]],
      saved: "0,0,1,6,0", stateHash: "1722dd0a7c811d9ec95a519df40e45000a05a104e59cfb6246a015d9701f6c3b",
    },
    frames: [...range(109, 120), ...range(153, 162), ...range(164, 348)],
    rgbHash: "5d313b41b017b2643cc967eab9798c62a05a9d0335ebcb4b39a0253a0ad52ae0",
  },
  // 连续通关不读入预置存档。覆盖各关无系统文字的画面，含淡出、传送和片尾动画。
  {
    ...game1, title: "一代空存档新游戏连续八关至剧终",
    fixture: {
      name: "game1-campaign", mode: "campaign", level: 0,
      checkpoints: [
        [199, 10, 0], [632, 19, 0], [662, 16, 0], [679, 2, 1],
        [778, 10, 1], [1706, 19, 1], [1730, 16, 1], [1747, 2, 2],
        [1846, 10, 2], [2506, 19, 2], [2537, 16, 2], [2571, 2, 3],
        [2670, 10, 3], [3279, 19, 3], [3303, 16, 3], [3345, 2, 4],
        [3427, 10, 4], [4050, 19, 4], [4098, 16, 4], [4125, 2, 5],
        [4224, 10, 5], [4730, 20, 5], [4743, 16, 5], [4769, 2, 6],
        [4868, 10, 6], [5003, 20, 6], [5230, 20, 6], [6109, 19, 6], [6152, 16, 6],
        [6174, 2, 7], [6340, 10, 7], [6954, 19, 7], [6979, 16, 7], [7004, 15, 7], [7137, 4, 7],
      ],
      saved: "7,7,1", stateHash: "ee2cc27adfd06f4a2cd2bddc1b721b937a43246b92586c50ee9fe6cb1cd332b7",
    },
    frames: [
      ...range(183, 662), ...range(762, 1730), ...range(1830, 2537), ...range(2654, 3303),
      ...range(3428, 4098), ...range(4208, 4743), ...range(4852, 6152), ...range(6257, 6979),
      ...range(7005, 7075),
    ],
    rgbHash: "45582b6ea62476b5ebf2ce11efeb246aa22ae15f2266fb1bdebd47ee8b0c4ef6",
  },
  {
    ...game2, title: "二代空存档新游戏连续七关至片尾",
    fixture: {
      name: "game2-campaign", mode: "campaign", level: 0,
      checkpoints: [
        [187, 10, 0], [657, 16, 0], [905, 2, 1], [945, 10, 1], [1680, 16, 1],
        [1701, 2, 2], [1743, 10, 2], [2547, 16, 2], [2568, 2, 3], [2679, 10, 3], [4027, 16, 3],
        [4050, 2, 4], [4101, 10, 4], [4926, 16, 4], [4950, 2, 5], [5067, 10, 5], [5745, 16, 5],
        [5767, 2, 6], [5808, 10, 6], [6392, 10, 6], [6402, 10, 6], [6425, 16, 6], [6441, 21, 6], [6472, 4, 6],
      ],
      saved: "6,0,1,6,52", stateHash: "25d9c91df97207e831aecd5f5ae09fa227845a8a75d675c4ad0697a32724ac4b",
    },
    // F2572–2576、4054–4057 仍留有上一屏“载入中”，F6426–6435 仍留有末段对白。
    // 系统文字仅核对绘制调用与状态。末关的 21 组水花全程核对整屏。
    frames: [
      ...range(134, 176), ...range(178, 667), ...range(910, 930), ...range(936, 1640),
      ...range(1650, 1659), ...range(1668, 1690), ...range(1705, 1725), ...range(1734, 2557),
      ...range(2577, 2586), ...range(2642, 2655), ...range(2658, 2668), ...range(2670, 4037),
      ...range(4058, 4067), ...range(4073, 4088), ...range(4092, 4936), ...range(4954, 4963),
      ...range(4991, 5006), ...range(5058, 5537), ...range(5553, 5755), ...range(5771, 5782),
      ...range(5787, 5797), ...range(5799, 6401), ...range(6412, 6423), ...range(6442, 6456),
    ],
    rgbHash: "78ca76f2992b794713af0daf409f01fc1edf9c01acdb840d4f448f429623b9eb",
  },
  // 单独验证结算分支。强制进入胜利结算，不计入按键通关或逐关实战覆盖。
  {
    ...game1, title: "一代定向结算、片尾与返回菜单",
    fixture: {
      name: "game1-results", mode: "results",
      checkpoints: [[1086, 15, 7], [1219, 4, 7]],
      saved: "7,7,1", stateHash: "141dba0b6c43d0345c7dedf9acf82ccad17653b85aa233ced03fe4644431c56f",
    },
    frames: [...range(183, 207), ...range(1087, 1157)],
    rgbHash: "ceed4115717eb29e5e8791838d0cf48ea8aed2125dbf71e3a72e0fb07cf36d28",
  },
  {
    ...game2, title: "二代定向结算、片尾与返回菜单",
    fixture: {
      name: "game2-results", mode: "results",
      checkpoints: [[319, 21, 6], [350, 4, 6]],
      saved: "6,0,1,6,6", stateHash: "2167008ec8d0c983ae08529ac800f1ac4327d3a206cc522f3e66ef92ee518508",
    },
    frames: [...range(134, 146), ...range(189, 200), ...range(270, 281), ...range(297, 308)],
    rgbHash: "2f6479dcc0800ce45da11ae0b36d46af512361021b74a1ebf002e99b67d10d78",
  },
];

export const save = [5, 5, 1];
