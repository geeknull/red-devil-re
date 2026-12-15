# 红魔特种兵 1 & 2 — 逆向复刻

把两款 2005 / 2006 年的功能机 J2ME 游戏搬进现代浏览器（TypeScript + HTML5 Canvas），直接就能玩。这是对自己持有的老游戏做的存档保护与再实现。

**🎮 在线试玩**：[游戏1 红魔特种兵](https://geeknull.github.io/red-devil-re/?game=1) · [游戏2 深海战舰](https://geeknull.github.io/red-devil-re/?game=2)

**[一代高清 · 全 8 关](https://geeknull.github.io/red-devil-re/?game=1&hd=1) · [二代高清 · 全 7 关](https://geeknull.github.io/red-devil-re/?game=2&hd=1)**　可在按键说明下方切换经典与高清画面，沿用同一局游戏和存档。[画面范围与验证](docs/04-验证方法-位级一致.md#一代高清实战)

**[一代左右对比](https://geeknull.github.io/red-devil-re/?game=1&compare=1) · [二代左右对比](https://geeknull.github.io/red-devil-re/?game=2&compare=1)**　左边经典，右边高清，同一套按键控制两边。从开场到片尾都可以按 **F** 定格，点「保存对比图」下载标有帧号的 PNG，再按 **F** 继续。也可以在单屏游戏中点「左右对比」。

**一代八关和二代七关已统一使用 A 版画稿。** 从主菜单选「新游戏」即可体验。标题、简报、实战、结算和片尾共用同一套人物和场景画风。网页声音默认关闭。

两代 15 关沿用原包地图的图块位置和碰撞，在四倍画布上重绘场景。一代能看到树冠和叶脉、洞口岩层、残砖和工厂管线，二代能看到甲板防滑纹、舱壁接缝和海面远近不同的波纹。两代主角戴原作的红色贝雷帽，67 个动作共引用 107 组画面。人物沿用原作的动作表、播放节奏与朝向。一代按姿势选择红帽画稿，单独合成手指、掌中物、闪光和受击标记。二代按原包动作表切换画稿，分别核对俯冲、攀爬、换手和站蹲两组投掷，保留敌人的帽色和服装差异。站立或蹲下时按 **K**（一代）或 **O**（二代），可以对照换手动作、选框和计数。[查看动作覆盖范围和对照图导出方法](docs/04-验证方法-位级一致.md#主角动作逐组对照)。

二代 23 类角色、载具、机关、道具和特效共 136 个动作、304 个序列帧。含配色和四种朝向的 [1,928 项对照](docs/04-验证方法-位级一致.md#二代高清实战) 逐项核对经典画面与原始 JAR 的整屏摘要，并检查高清画面的轮廓、配色和容易遗漏的细节。

**[二代高清动作样片 · 甲板腾跃](https://geeknull.github.io/red-devil-re/deck/)**　同步查看原始 JAR 和网页版高清实战画面，支持逐帧和慢放。样片只展示任务一的 14 帧。[取帧与验证方法](docs/04-验证方法-位级一致.md#甲板动作样片)

<p align="center">
  <img src="docs/screenshots/game1-menu.png" alt="游戏1 主菜单" width="258">
  &nbsp;
  <img src="docs/screenshots/game1-gameplay.png" alt="游戏1 关卡" width="258">
  &nbsp;
  <img src="docs/screenshots/game1-hd.png" alt="游戏1 高清实战" width="258">
  &nbsp;
  <img src="docs/screenshots/game2-hd.png" alt="游戏2 高清实战" width="258">
</p>

|  | 游戏1 红魔特种兵 | 游戏2 深海战舰 |
|---|---|---|
| 发行 / 开发 | Sina / TGS | Sina |
| 目标机型 | Nokia N-Gage QD | Motorola E398 |

## 怎么做的

原版反编译后逐行翻成 TypeScript，跑在一套自己实现的 J2ME 兼容层上：

```
Web 运行壳 (Vite)
   ↓
游戏逻辑 (game1 / game2)    逐行对应反编译源
   ↓
J2ME 兼容层 (j2me-shim)     Random · Graphics · Image · Resource · Sound
```

## 快速开始

```bash
pnpm install
pnpm --filter @red-devil/web dev   # 打开 http://localhost:2005
```

`?game=1` 红魔特种兵 · `?game=2` 深海战舰，按键说明在页面右侧。

默认使用**经典版**。一代按 176×208、二代按 176×204 绘制，再将每个像素原色放大为 3×3。用 `?game=1&hd=1` 或 `?game=2&hd=1` 可直达高清模式。开机画面、菜单、关卡、过场和片尾分别使用一代 704×832、二代 704×816 画布。游戏保持原视野和节奏，测试回放的快进只在验证时使用。

**网页默认静音**，点顶部「网页声音 · 关」可开启。原游戏菜单的声音选项仍由游戏存档控制，两个开关都打开才会出声。刷新网页或切换代数会重新静音。

## 还原度怎么验

- `pnpm verify` 核对原始 JAR、19 个资源文件、逻辑回归和原版字节码发出的绘制指令。
- `pnpm test:controls` 用浏览器键盘操作正式网页，检查移动时序、长按、松键、暂停恢复、刷新读档和经典版 3 倍画面。
- `pnpm test:game1-hd` 检查一代人物、道具、地形、画质切换与故障回退，在高清开启时复跑八关连续按键并核对经典画面。
- `pnpm test:game2-hd` 检查二代人物、地形、道具、船体、底栏与画质切换，在高清开启时复跑七关连续按键并核对经典画面。
- `pnpm test:deck` 检查甲板样片的两侧像素、红帽位移和播放操作。
- `pnpm test:campaign` 从空存档开始，用同一份按键分别驱动每代原始 JAR 和 Chromium，检查连续通关、存档、片尾和返回菜单。
- `pnpm test:pixels` 用 FreeJ2ME-Plus 运行原始 JAR，逐帧核对 Chromium 的游戏状态、存档和整屏像素。Pages 发布前运行验证脚本、网页按键测试、两代高清测试、甲板样片测试和 `pnpm test:pixels --web-only`，比对已记录的原版摘要。

**两代均已从新游戏纯按键连续通关，共 15/15 关。** [一代 8 关](packages/jvm-oracle/regress/game1-campaign.txt)和[二代 7 关](packages/jvm-oracle/regress/game2-campaign.txt)各用一次连续回放，合计核对 13,648 帧状态和 11,882 帧整屏 RGB。结果限定在记录的路线、随机种子及采样帧内。系统字形、设备音色和真机时延单列，详见[验证方法](docs/04-验证方法-位级一致.md)。

## 文档

设计、逆向、验证、移植规约、实现细节等完整文档都在 [`docs/`](docs/)。

## 许可

本仓库**未附带开源许可**：自有原创部分（代码 / 文档 / 脚本）保留权利；原版游戏 JAR、反编译产物与素材版权归原始权利人（Sina / TGS），仅作存档 / 研究收录。详见 [LICENSE](LICENSE)。
