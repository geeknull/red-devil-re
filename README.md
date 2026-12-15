<h1 align="center">红魔特种兵 1 &amp; 2</h1>

<p align="center">两款 J2ME 功能机游戏，15 关在线试玩。</p>

<p align="center">
  <a href="https://github.com/geeknull/red-devil-re/actions/workflows/deploy-pages.yml"><img src="https://github.com/geeknull/red-devil-re/actions/workflows/deploy-pages.yml/badge.svg?branch=main" alt="主分支验证与发布状态"></a>
  <a href="packages/j2me-shim"><img src="https://img.shields.io/badge/J2ME-4B5563" alt="J2ME 兼容层"></a>
  <a href="packages"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript"></a>
  <a href="packages/web"><img src="https://img.shields.io/badge/HTML5%20Canvas-E34F26?logo=html5&amp;logoColor=white" alt="HTML5 Canvas"></a>
</p>

| 红魔特种兵 · 8 关 | 深海战舰 · 7 关 |
| :---: | :---: |
| [经典](https://geeknull.github.io/red-devil-re/?game=1) [**高清**](https://geeknull.github.io/red-devil-re/?game=1&hd=1) [对比](https://geeknull.github.io/red-devil-re/?game=1&compare=1) | [经典](https://geeknull.github.io/red-devil-re/?game=2) [**高清**](https://geeknull.github.io/red-devil-re/?game=2&hd=1) [对比](https://geeknull.github.io/red-devil-re/?game=2&compare=1) |
| [![一代高清版，红帽跃过山谷](docs/screenshots/game1-hd.png)](https://geeknull.github.io/red-devil-re/?game=1&hd=1) | [![二代高清版，直升机飞过甲板](docs/screenshots/game2-hd.png)](https://geeknull.github.io/red-devil-re/?game=2&hd=1) |

用方向键选择「新游戏」，按 <kbd>Enter</kbd> 确认。网页默认静音，需同时开启「网页声音」和游戏内声音。

**对比模式**下，左侧经典、右侧高清，两边同步操作。按 <kbd>F</kbd> 定格后可保存对比图，再按一次继续。切换画质不影响进度。

<details>
<summary>展开查看同一帧的经典与高清画面</summary>

| 经典版 | 高清版 |
| :---: | :---: |
| <img src="docs/screenshots/game1-gameplay.png" alt="一代山谷，经典版" width="704"> | <img src="docs/screenshots/game1-hd.png" alt="一代山谷，高清版" width="704"> |
| <img src="docs/screenshots/game2-gameplay.png" alt="二代甲板，经典版" width="704"> | <img src="docs/screenshots/game2-hd.png" alt="二代甲板，高清版" width="704"> |

[逐帧查看二代甲板动作](https://geeknull.github.io/red-devil-re/deck/) · [动作覆盖与对照图导出](docs/04-验证方法-位级一致.md#主角动作逐组对照)

</details>

## 本地运行

使用 Node.js 24 和 pnpm 10，在仓库根目录运行以下命令。

```sh
pnpm install
pnpm dev
```

服务默认使用端口 `2005`，启动后可直接打开[一代](http://localhost:2005/?game=1)或[二代](http://localhost:2005/?game=2)。

## 移植与验证

两代游戏用 TypeScript 移植，通过 [J2ME 兼容层](packages/j2me-shim) 和 HTML5 Canvas 在浏览器中运行。高清版将画布宽高各放大 4 倍，重绘人物、背景和过场，保留原作的地图、碰撞和动作节奏。

[两代通关测试](docs/04-验证方法-位级一致.md#空存档连续通关)从空存档开始，在原始 JAR 和网页版分别回放相同的按键。两条路线共核对 **13,648 帧游戏状态**和 **11,882 帧经典画面**，均与原版一致。高清版单独核对动作和轮廓。系统字体、音色和真机时延不在比对范围内。

[项目文档](docs/README.md) · [移植规约](docs/05-移植规约.md) · [验证方法](docs/04-验证方法-位级一致.md) · [反馈问题](https://github.com/geeknull/red-devil-re/issues)

## 许可

本项目为非官方移植，仅用于存档和研究，未授予开源许可证。原作及素材的版权归原权利人所有，详见 [LICENSE](LICENSE)。
