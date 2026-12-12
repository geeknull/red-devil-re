# jvm-oracle 保真审计 —— 「谁来验证验证者」

## 2026-12-12　从空存档到片尾的复核

下文 2026 年 8 月关于二代任务二、三、五（索引 1、2、4）“不可达”的判断已被实际按键回放推翻。早期探针没找到路线。现有两条连续输入都从新游戏开始，验证范围与逐关结算帧见[验证方法](04-验证方法-位级一致.md#空存档连续通关)。

| 回放 | 帧数 | 两端逐字节一致的绘制调用 | 原包路径断言 |
|---|---:|---:|---|
| [一代](../packages/jvm-oracle/regress/game1-campaign.txt) | 7,160 | 379,499 | [8 次结算、剧终、主菜单](../packages/jvm-oracle/coverage/game1-campaign.cover) |
| [二代](../packages/jvm-oracle/regress/game2-campaign.txt) | 6,488 | 877,292 | [7 次结算、水花、片尾、主菜单](../packages/jvm-oracle/coverage/game2-campaign.cover) |

二代末关的水花暴露了另一处反编译错误。原版 `tjge.k.b()` 在字节码偏移 561 调用一次 `j.c(20,-1)`，567 的 `dup` 和 568 的 `astore_2` 留下同一对象的引用，573 和 585 分别向它写入横纵坐标。CFR 的 [k.java 第 92–94 行](../reverse/game2/2-decompiled-cfr/tjge/k.java#L92-L94)多写了一次工厂调用，原移植也分配了两个对象。第一组应在 (148,163) 生成一朵水花，实际拆成了 (0,163) 与 (148,0) 两朵。F5832 整屏相差 9 个像素，F5833 相差 125 个，F5834 相差 173 个。全程共 21 组、63 帧。修正 [ProjectileActor](../packages/game2/src/ProjectileActor.ts#L151) 后全程绘制调用一致，水花相关帧的整屏 RGB 差异为零。

`pnpm verify` 会重跑两条输入。语义对照直接采集 Graphics 的 J2ME 调用，跳过对离屏历史的重复哈希。行为快照仍走完整的 Canvas 录制，`pnpm test:campaign` 另用原始 JAR 和浏览器核对实际画面。

## 初次审计及历次调查记录

> oracle（`packages/jvm-oracle/`）跑的是**原版未修改的字节码**，但它依赖的 MIDP/Nokia 桩
> 是**我方自写**的。**若桩错，oracle 会自信地说谎**——这比没有 oracle 更危险。
> 本文是对该风险的机械审计：把原版实际调用的每一个平台 API 逐个定性，不留「未知」。

**审计日期**：2026-07-15 ｜ **对象**：`reverse/game{1,2}/1-jar-unpacked/tjge/*.class`

## 方法

用 `javap -c -p` 反汇编两游戏全部原版 `.class`，机械抽取所有对
`javax/microedition/*` 与 `com/nokia/*` 的引用（Method / InterfaceMethod / Field / class）：

```bash
javap -c -p -cp reverse/game$g/1-jar-unpacked $(cd reverse/game$g/1-jar-unpacked && \
  find tjge -name '*.class' | sed 's#/#.#g; s#\.class$##') \
  | grep -oE '// (Method|InterfaceMethod|Field|class) (javax/microedition|com/nokia)[^ ]*'
```

> ⚠️ **正则陷阱（已踩）**：`invokeinterface #272,  11` 带 `, 11`，若正则写成
> `invoke[a-z]+\s+#[0-9]+\s+//` 会**静默漏掉所有 invokeinterface**——首轮因此漏了 15 个
> API，其中包括 game1 精灵渲染命脉 `DirectGraphics.drawPixels`。抽取脚本本身也要复核。

**结果**：game1 = 39，game2 = 47，去重合计 **57 个 API**。API 面极小，可穷尽审计。

## 核心判据

> **只有「返回值会喂回游戏逻辑」的 API 才可能让 oracle 说谎。**

只记录、返回 void 的绘制调用**按构造即忠实**——我们不解释像素，只如实记下
「游戏要求画什么」。桩即使不渲染任何东西，op 序列依然是游戏真实意图的忠实转录。

## 分类结果（57/57，无未知项）

### 一类：只记录 / 无返回值 → 按构造忠实 ✅

`Graphics.{setClip, setColor(I), setColor(III), setFont, drawLine, drawRect, fillRect,
drawString, drawSubstring, drawImage, drawRegion}`、
`DirectGraphics.drawPixels([SZIIIIIIII)`（game1 4bit 精灵）、
`Canvas.{repaint, setFullScreenMode, <init>}`、`FullCanvas.<init>`、
`Display.{getDisplay, setCurrent}`、`MIDlet.{<init>, notifyDestroyed}`、
`Sound.{<init>, play, setGain}`、`Player.{realize, start, stop, deallocate, setLoopCount}`、
`Manager.createPlayer`、`Controllable.getControl`、`VolumeControl.setLevel`、
`RecordStore.{addRecord, setRecord, closeRecordStore, openRecordStore, enumerateRecords}`、
`RecordEnumeration.{destroy, hasNextElement, nextRecordId}`、
`Image.{getGraphics}`、`Font.getFont`、`Graphics.getFont`

### 二类：返回值喂回逻辑 → 已审计**正确** ✅

| API | 谁在用 | 实测取值 | 判定 |
|---|---|---|---|
| `Canvas.getWidth/getHeight` | **game1 自适应布局**（`a.java:113-114` `a=getWidth(); b=getHeight()-32`） | 176×208 / 176×204 | ✅ 经 `ScreenConfig` 对齐 TS port |
| `Image.createImage([BII)` → `Image.getWidth/getHeight` | 两游戏（如 `atlasTilesPerRow = atlasImage.getWidth()/tileWidth`；game2 `a.java:176` `drawImage(v, 0, u.getHeight()+2, 20)`） | **game1 8 张、game2 20 张，尺寸全部非零**（116×60 / 144×112 / 176×146 …） | ✅ image.bin 内是 PNG，ImageIO 解出**真实**尺寸 |

> 曾担心 game1 的 4bit 自研精灵格式让 ImageIO 解不动 → 实测证伪：4bit 精灵走的是
> `DirectGraphics.drawPixels(short[])`，**不经 `Image.createImage`**。两条路互不干扰。

### 三类：返回值喂回逻辑 **但 shim 是编造的** → 🔴 **oracle 盲区**

| API | 盲区成因 | 谁受影响 | 影响面（已逐点核实） |
|---|---|---|---|
| **`Font.substringWidth`** | shim 返回 `len*6`；`getHeight()=13`。**真机字模我们根本没有** | **game2 `a.java:967`**：`n10 = n3 + graphics.getFont().substringWidth(...)` **参与坐标计算** | 🔴 **该处坐标 oracle 无权威性 → 跨端差分必须显式豁免** |
| `Sound.getState` | shim 里 `play()`→PLAYING 后**永驻**（无物随时间回落） | game1 `a.java:2160`：`if (T>=0 && S[T].getState()==0) return;`（不打断正在放的音） | ⚠️ **仅音频**。已核实静态 `T` **只出现在 playSound 内**（1670/1698/1762 的 `h2.T` 是 actor 同名字段，非此物）→ **不外溢到玩法/绘制** |
| `Player.getState` | 同上，`start()`→STARTED(400) 永驻 | game2 `GameMIDlet:112` `!=400` 回收、`:158` `==400` 停止 | ⚠️ **仅 player 记账**，不触绘制 |

**结论**：oracle 的盲区被压缩到 **①字体度量（一处坐标）+ ②音频状态机（不触绘制）**。

### 四类：前置条件（非盲区，但两侧必须一致）⚠️

**RMS 存档会驱动绘制**——这不是桩的缺陷，而是差分的前提：

| 游戏 | 存档字段 | 驱动了什么 |
|---|---|---|
| game1 | `tjge.a.Q[0]` 最高关 / `Q[1]` 当前关 / `Q[2]` 音效开关 | `a.java:238,247,275` 关卡选择；**`:322` `Q[2]!=1 ? 7 : var4_7` 影响绘制取值** |
| game2 | `GameMIDlet.k[2]`、`k[3]` | **`a.java:218` `drawString(o[k[2]==0 ? 7 : 3], ...)` 直接决定画哪段文字**；`:252,259` 分支 |

**oracle 新档实测**：`game1 Q = [0,0,1]`（3 字节）、`game2 k = [0,0,1,0,6]`（5 字节）——
与 `docs`/记忆记载的 RMS 布局（TGS_CT 3 字节 / REDDEVIL2 5 字节）吻合。

TS port 侧在 behavior-net 中 `localStorage` 未定义 → 走同一「无存档」默认分支。

> **差分 runner（任务 E）必须显式断言两侧存档字节一致**，不能假设。

## 独立佐证：oracle 不是「自说自话」

除逐 API 审计外，有一条**独立**证据表明桩没有实质性写错：

原版在我们的 shim 里跑出的状态时间线，与 **TS port** 被 behavior-net 记录的行为**精确吻合**：

- `game2-level` 场景注释写「InGame@~133」「~166 帧插入 MissionBrief」
- oracle 实测：**F133 进 InGame(10)、F166 进 MissionBrief(22)** —— 逐帧命中
- `game1-level`：oracle 达到的 6 个状态 `[1,4,2,22,14,10]` = behavior-net golden 覆盖的同一组

两个**独立实现**（原版 Java 字节码 / TS 移植）在同一输入下走出同一条状态链——
若桩有实质错误，游戏根本走不到这里，更不会逐帧对上。

## ✅ oracle 查出的第一个真缺陷：port 的 Nokia rot90/270 映射是反的（**已裁决并修复**）

**这是 oracle 的第一份产出，也正是行为网**永远**抓不到的那类缺陷**——因为 behavior-net 的
golden 是**从 port 自己录的**，port 一直错、golden 就一直把错的当基准。只有引入「原版」这个
外部参照才能发现。

`fidelity-gaps` 早已挂着一条待办：「game1 rot270+flip transform：纯镜像已位级一致；
**rot270 仅火箭弹触发，是经验映射未对拍**」。本次用 **FreeJ2ME**（第三方 J2ME 模拟器，
`tools/emulator/freej2me-v1.52/freej2me.jar`，CFR 反编译）作**独立参照**，把它裁决了：

| Nokia `manipulation` | FreeJ2ME `manipulateImage` → | TS port `manipulationToTransform` → | |
|---|---|---|---|
| `0` | TRANS_NONE(0) | 同 | ✅ |
| `8192` 水平翻转 | TRANS_MIRROR(2) | 同 | ✅ |
| `16384` 垂直翻转 | TRANS_MIRROR_ROT180(1) | 同 | ✅ |
| `24576` 双翻转 | TRANS_ROT180(3) | 同 | ✅ |
| `180` | TRANS_ROT180(3) | 同 | ✅ |
| **`90`** | **TRANS_ROT270(6)** | **TRANS_ROT90(5)** | ❌ **反了** |
| **`270`** | **TRANS_ROT90(5)** | **TRANS_ROT270(6)** | ❌ **反了** |

**根因**：Nokia DirectGraphics 的 `manipulation` 旋转是**逆时针**，MIDP Sprite 的 `TRANS_ROT90`
是**顺时针** → **Nokia 90° ≡ Sprite ROT270**。port 作者按字面直译（90→ROT90）故而反了。

**FreeJ2ME 语义已逐像素核对**（`PlatformImage.transformImage`）：
- `case 5`：`src(x,y) → dst(h-1-y, x)` = 顺时针 90° = TRANS_ROT90 ✓
- `case 6`：`src(x,y) → dst(y, w-1-x)` = 270° = TRANS_ROT270 ✓

**当前是潜伏缺陷、非活缺陷**：实测 `game1-level` 只出现 `m=0`（1811 次）与 `m=8192`（849 次），
**无任何 90/180/270 旋转** —— 与 `fidelity-gaps` 记的「rot270 仅火箭弹触发」吻合。故本场景差分
**无法裁决它**（两种映射在 0/8192 上一致）。

**已裁决（2026-07-16）**：查到 **Nokia UI API 官方文档**，直接一锤定音——
> ROTATE_90 … rotating an image **90 degrees counter-clockwise**；
> to rotate 90 degrees clockwise, **ROTATE_270** would be used。
（<https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/com/nokia/mid/ui/DirectGraphics.html>）

而 MIDP Sprite `TRANS_ROT90` 是**顺时针** → **Nokia 90° ≡ Sprite ROT270**。**三个独立信源一致**
（官方规范 / FreeJ2ME 实现 / 对 FreeJ2ME transformImage 的逐像素核对）→ **port 确证有误，已修**。

**缺陷范围比预想更精确**：逐一比对全 16 种组合发现，**只有「纯旋转无翻转」的 90 与 270 两项错**；
8 种纯翻转/180 组合、以及 6 种「翻转+旋转」组合**当年反而都推导对了**（内部自相矛盾，典型手工
推导缺陷）。修复即把两处 `return` 对调（`SpriteAtlas.manipulationToTransform`）。

**已锚定**：`packages/j2me-shim/test/nokia-manip.verify.ts` 按官方规范表锁定全 16 种组合，
已并入 `pnpm test:shim`。**该测试已验证能抓到旧缺陷**（回退修复→精确报出 90/270 两项不符→恢复回绿）。

**修复确证为潜伏（未触及任何已覆盖路径）**：修复后 `test:behavior` 6/6 golden **完全不变**、
两个跨引擎差分**仍绿**——与「game1-level 只出 m=0/m=8192」的实测吻合。

**剩余待办**：找到该路径的**实际触发场景**（唯一设 orientation=270 处是 `ProjectileActor.spawnAt`
的 `typeId=10 PlayerBounceShot 且 byArray[2]==2`，属**关卡数据放置**的弹反/地雷物，非玩家武器
——`spawnProjectile` 不设 orientation），以便差分也在 in-situ 覆盖它。探针见
`packages/jvm-oracle/src/harness/ProbeRot.java`（含已踩的两个坑）。

> ⚠️ **方法论要点**：`jvm-oracle` 侧的映射表（`com/nokia/mid/ui/NokiaManip.java`）**独立取自
> FreeJ2ME，绝不能抄 port 的 `manipulationToTransform`**——否则差分就是「用它自己验它自己」，
> 对映射错误永远盲。这正是它能查出本缺陷的原因。

## 🔴🔴 oracle 的第二份产出：**CFR 反编译出错，port 忠实照抄 → 真 bug**

**这条比 rot90/270 更重要：它动摇了「CFR = 权威基准」这个前提。**

差分模糊测试器（seed=110/111）捞出：玩家手雷的纵向速度两侧不同——原版近乎平飞（y 每帧 -1142
定点 ≈ -1px），移植每帧 -29696（≈ -29px）、**三帧就飞出屏幕消失**。

**定位过程**（每步都排除到底，未靠猜）：
1. 逐帧 dump 两侧 drawQueue → **队列逐字节相同**，只有手雷（typeId 15）分歧 → 排除敌人 AI/相机。
2. dump 速度字段 → `ay=0 mvy=0` 两侧皆是 → `launchArc` **未被调用**；两侧**生成 y 完全相同**
   （95114+1142 = 66560+29696 = 96256）→ 排除生成逻辑。
3. 分歧**纯在 `targetVelY`**（-1142 vs -29696），它来自 `computeHomingTrajectory`。
4. 按 CFR 手算：目标只能是 ACTOR0（typeId 1, y=81920）→ `bestDist=|96256-81920+15360|=29696`；
   `targetTop=61440`，手雷 `posY=96256 > 61440` → 走 `-bestDist` → **应得 -29696**。
   **port 得到的正是 -29696（符合 CFR），而跑真字节码的 oracle 得到 -1142。**
5. → 反推：**CFR 错了**。`javap tjge.l.f()` 尾部裁决：

```
214: iload 4     // n4 (bestDist)
216: iload_1     // n  (horizDist)
217: idiv
218: istore 4    // n4 = n4/n     ← ★ 无条件执行，在分支之前
226: if_icmple 235
229: iload 4 ; 231: ineg          ← 加载的是【已除过的】n4
235: iload 4                      ← 也是【已除过的】n4
237: putfield H
```

| | 语义 |
|---|---|
| **真字节码** | `n4 /= n;  this.H = this.D > n3 ? -n4 : n4;` |
| **CFR 产出（错）** | `this.H = this.D > n3 ? -n4 : (n4 /= n);` ← 把除法**沉进了 false 分支** |

算术印证：`29696/26 = 1142` → 真机 **-1142**（oracle ✓）；照抄 CFR → **-29696**（port ✓）。

**修复**：`packages/game1/src/ProjectileActor.ts` `computeHomingTrajectory` 末两行改为无条件先除
再进三元（行内注释已附字节码证据，防未来「照 CFR 改回去」）。

**方法论冲击（重要）**：
- **CFR 不是绝对权威**。项目一直把 `reverse/*/2-decompiled-cfr/` 当「权威反编译基准」，人工逐行
  移植也是对照它做的——**所以人工审查在原理上抓不到这类缺陷**（审查者与被审查者用的是同一个
  错误参照）。行为网同样抓不到（golden 从 port 自己录）。**只有跑真字节码能发现。**
- 今后遇到「port 与 oracle 分歧、但 port 看起来完全符合 CFR」时，**优先怀疑 CFR**，用
  `javap -c -p` 裁决，勿默认 port 错。
- CFR 的高危模式：**复合赋值/自增混在三元或复杂表达式里**（`(n4 /= n)`、`(segCursor -= 2)` 之类）。
  这类地方 CFR 可能把「无条件的副作用」错误地沉进某个分支。**该文件其余同类写法值得复查。**

**锚定**：`packages/jvm-oracle/regress/game1-grenade-homing.txt`（由捞出它的 fuzz seed=110 固化）+
`./diff.sh --script regress/game1-grenade-homing.txt 1`。**已证该夹具能抓旧缺陷**（回退→红且精确
复现 `<d=74,83` vs `>d=74,56`→恢复回绿）。⚠️ 现有 behavior-net golden **覆盖不到此路径**
（既有场景只开武器0=导弹，不走 computeHomingTrajectory），故修复后 golden 完全不变——
**必须靠本夹具锚定，否则重构再踩没人拦**。

## ✅ 第三份产出：game2 换色帧「零验证」是**记载失实**——它一直被验着，只是没人知道

**结论与预期相反，故必须显式记下来。** 待办里长期挂着「game2 换色帧（自创 PLTE 补丁 + 预解码）
**至今零验证**，没有任何 scenario 走到它」（`fidelity-gaps` 第 1 条、`behavior-net`「已知缺口」）。
**实测推翻**：`game2-level` 这条**既有**场景**一直**在画它——**586 条 `drawRegion`、跨 161 帧
（F134–F299，即进 InGame(F133) 的下一帧起）、两侧逐字节相同**。

| 图像身份 | 是什么 | game2-level 中出现次数 |
|---|---|---|
| `png:28fafafc267c` | t.bin 条目 0 **基础帧**（actorPng.bin 条目 0 原字节） | 1132 |
| `png:5498ccc2bbb4` | t.bin 条目 0 **换色帧 frame1**（PLTE 补丁后 PNG 字节） | **586** |

**为什么这个验证不是「自己验自己」**：两侧的补丁字节是**各自独立算出来**的——oracle 侧是
**原版字节码自己**在 `i.a(int)` 里 `System.arraycopy` 打补丁后喂给 `Image.createImage`（oracle 的
`Image.java:39` 对**入参字节**取 `png:<sha6>`）；port 侧是**自创**的 `TileSheet.a_PaletteFrames()`
离线**重算**同一段补丁字节。port 只要算错一位 → 哈希不同 → 红。

**已证该绿灯能抓旧缺陷**（变异测试）：把 `TileSheet.ts:170` 的 `getCachedImage(..., frame)` 改回
`getCachedImage(..., 0)`——即**精确复现** `fidelity-gaps` 第 1 条记载的历史缺陷「换色帧退化成基础色」
——差分**立刻红**，1246 行差异，**首个失配精确落在 F134**（换色 actor 首次绘制帧）：

```
< F134  drawRegion png:5498ccc2bbb4 src=0,17,22,15 t=2 d=140,157   ← 原版：换色帧
> F134  drawRegion png:28fafafc267c src=0,17,22,15 t=2 d=140,157   ← 变异体：退化成基础色
```
还原后回绿。**所以这个绿是挣来的，不是巧合。**

### 换色帧的真实语义（此前无记载）

- 全游戏**只有一个换色帧**：`/res/t.bin` 条目 0 的 frame 1（该条目 `imageCount=2`；其余 8 条均 ≤1）。
- t.bin 条目 0 = **人形共用图集**，被 9 个 SpriteDef 共享（def 0 玩家、1/2/3/4/5 步兵与炮台、
  7 拾取物、8 未命名、10 直射弹）。映射来源＝**a.bin 该条目的第 2 个字节**（字段 `n`，非硬编码表；
  已由 `javap tjge.d.b(int)` 裁决：`22: invokestatic a(InputStream)B / 25: i2s / 26: putfield n:S`）。
- **换色帧 = 敌兵的第二套制服配色**，由**关卡放置数据**挑中：`ActorBase.palette = byArray[6]`
  （`h.java:80`），绘制时当 imageFrame 传给 `i.a(Graphics,...)`（`h.java:206`）。
- **真字节码裁决 `tjge.h.F`（palette）全游戏只有 1 处 putfield（offset 142，取自 `byArray[6]`）
  + 1 处 getfield（offset 233，即绘制）**，无任何子类跨类写入（无 `Field tjge/h.F:I` 引用）
  → port 的「只在 spawnFromBytes 写一次」是忠实的，**没有漏掉写入点**。
- 实测 s.bin 全 7 关共 **96** 个 `palette=1` 实例（关 0..5 分别 15/12/19/17/17/16；关 6 Boss 关无），
  **无一例外全部落在 sheet 0 的类型上**，且只有类型 1/2/3/4/5。
  （`type 6 NavalOfficerNpc`「白制服人物」用的是 **sheet 4**，与换色帧无关，勿混淆。）

> **方法论教训（与 §「CFR 不是权威」同构）**：这次错的不是代码，是**记载**。
> 「零验证」这个标签和当年「CFR = 权威」一样，**一旦写下就不再被检验**——它替我们做了
> 本该由测量来做的认知工作。**代价是反的：那次让我们过度信任，这次让我们低估了自己已有的覆盖，
> 差点去重造一条已经存在的场景。** 结论同一条：**别信标签，去测。**

## 覆盖断言：让「绿」必须携带信息量（`coverage/*.cover`）

上一节暴露的真问题**不是**缺覆盖，而是**覆盖是偶然的、没人担保**：若有人改动 scenario 致
换色帧不再被画，`game2-level` 会**继续绿**——一个什么都没验的空洞绿灯，且无人察觉。
这正是本项目栽过的那个跟头（拿静态绿灯冒充已验证）的**新变体**。

故 `diff.sh` 增加第 5 步：按 `packages/jvm-oracle/coverage/<场景>.cover` **断言必达路径**，
把「本场景覆盖了什么」从**偶然**变成**机器断言的不变量**。

```
op    <最少次数> <op 子串（可含空格）> | <说明>
state <状态号>                        | <说明>
```

- **断言取 oracle 侧**（信任根＝原版字节码）：断言「**原版**在这条输入下确实走了该路径」。
  port 侧无需另断言——op 已逐字节相同，原版画了 port 必然也画了。
- 断言失败 → **exit 4**，措辞明确写「op 一致但目标路径没被走到 → 这个绿没有信息量」。
- **删条目 = 公开承认放弃该块覆盖，必须写清理由**（豁免只能收紧不能放宽）。
- 无 `.cover` 文件 → 打印「该绿灯不含覆盖信息」，**不假装有**。

**已证该机制本身能红**（负测试）：往 cover 里塞一条不存在的 op（`png:deadbeefdead`）与一个
达不到的状态（16 LevelClear）→ 两条都被点名、exit 4；移除后回绿。

现有清单：`game1-level.cover`（blitSprite 4bit 精灵路径 + 5 状态）、
`game2-level.cover`（**换色帧 frame1 + 基础帧 frame0** + 4 状态）、
`game1-grenade-homing.cover`（**`blitSprite 25x9 t=0 d=74,83`** ＝ F187 手雷的原版位置；
历史缺陷会把它变成 `d=74,56`）。最后这条尤其要紧：**behavior-net golden 覆盖不到手雷路径**，
一旦该夹具空转，那个缺陷就再无防线。

## 🔴🔴 第四份产出：**oracle 自己有个洞——两侧不共享时钟**（本文原先的断言是错的）

**这条最该记：它不是 port 的缺陷，是[信任根]自己的缺陷，而且是本文自己写错的。**

**发现方式**：状态覆盖引导的差分模糊器第一次走到 **MissionFailed(18) / CaptureCutscene(20)**
（死亡/结算路径，**此前从未被任何 scenario 覆盖**），当场翻出：

```
< F2127  drawStr [所用时间: 0:00] 36,105,20   ← oracle（原版字节码）
> F2127  drawStr [所用时间: 3:06] 36,105,20   ← port（移植）
```

**真字节码裁决**（`javap tjge.a`，game1；game2 同构）：

| 位置 | 字节码 | 语义 |
|---|---|---|
| `<init>` | `5: ldc2_w // long 100l` → `8: putfield W:J` | 帧周期 **100ms** |
| `paint()` bci 1655 | `invokestatic System.currentTimeMillis` → `putfield D:J` | 关卡开始打点 |
| `paint()` bci 3078 | `currentTimeMillis` → `lsub` → `putfield D:J` | `D = now − D`（耗时） |
| `paint()` bci 2246 / 3202 | `getfield D:J` → `a(J)Ljava/lang/String`（`1000l/60l/60l`）→ `drawString(s,36,105,20)` | mm:ss 显示 |

→ **`System.currentTimeMillis()` 有 3 处在 `paint()` 内**，且该值**直接驱动绘制**。

**根因＝两侧 harness 不共享时钟**（不是两侧实现有别）：
- oracle harness **不虚拟化时钟**，按固定帧预算全速直调 `paint()` → 2127 帧只花 <1s 墙钟 → `0:00`
- port 的 behavior-net harness **有假时钟**（每帧 +100ms）→ 1860 帧 = 186s → `3:06`

**谁对？** 真机 10FPS 跑 1860 帧就是 186 秒 → **`3:06` 才对**。**port 对，oracle 错。**
（算术闭合，且帧周期 100ms 是**独立取自原版字节码**的，不是抄 port。）

### 本文原先错在哪（失效模式值得单独记）

原文写：
> 时钟：原版 `run()` 线程只做 sleep/gc/repaint()，**不改任何游戏状态**（已对 CFR 核实：全部逻辑在
> `paint()` 内）…故 harness 直接按固定帧预算调 `paint()` 与该线程零竞争，**无需虚拟化时钟**。

- **前提为真**：`run()` 确实不改状态、逻辑确实都在 `paint()` 内 —— 这一条**被认真核实过**。
- **推论为假**：`paint()` **自己会读墙钟**。「逻辑都在 paint 内」**恰恰意味着读时钟的也在 paint 内**——
  前提不但不支持结论，**反而是反证**。

> **这次的失效模式与前两次都不同，值得单列**：
> - `复盘-CFR不是权威`：**参照物**错了（信任根是坏的）。
> - 「换色帧零验证」：**记载**错了（标签替代了测量）。
> - **本次：前提对、推论错。** 核实了「run() 改不改状态」，却从没问真正该问的那句
>   ——「**到底有没有东西读时钟？**」。而那只需要一句 `grep currentTimeMillis`。
>
> **为什么能活这么久**：因为**没有任何 scenario 走到会显示耗时的界面**。
> 一条从未被覆盖到的断言，**等于一条从未被检验的断言**——哪怕它写在「审计」文档里、
> 哪怕写它的人（包括我）当时非常认真。**覆盖之外无真相。**

### 影响面（已用字节码收紧，不靠猜）

`D:J` 全部 **7 处读写都在 `paint()` 内**；两处读**都**直接进 mm:ss 格式化再 `drawString`
——**不参与玩法/计分/存档**。**实测印证**：命中的那一轮整整 **130932 条 op 只差这 1 条**（seed=70080）。
故 `fuzz.ts` 只**逐 op** 豁免它（签名收紧：同帧 + 两侧都是 drawStr + **坐标完全相同** +
时间戳之前文本**完全相同** + 仅 mm:ss 不同），**其余照常判定**——不是把整轮放过。
200 轮实测：命中 28 轮、**每轮恰好 1 条**，与字节码推断吻合。

### ✅ 已根治（2026-07-17）：虚拟时钟 `patch-clock.mjs` + `harness/VClock.java`

**手法：只改常量池，不动任何一条字节码指令。** `invokestatic #M` 里的 M 是个
`Methodref(Class, NameAndType)`：
1. 在常量池**末尾追加** `Utf8("harness/VClock")` + `Class(→它)`（**追加不移动既有索引**）；
2. 把 `Methodref(java/lang/System, currentTimeMillis:()J)` 的 **class_index 两字节**改指向新 Class。

于是每条 `invokestatic #M` 自动落到 `harness.VClock.currentTimeMillis()J`——**方法名与描述符一字未改**，
故**无需遍历指令流**（不需要 opcode 长度表、不需要 ASM）。`Class("java/lang/System")` 本身不动 →
`System.gc()` / `System.out` 等照常。实测：每游戏命中 **2 个类、2 个 Methodref**
（`tjge.a` 里 6 个调用点共用同一个 Methodref → 一次重定向全覆盖）。

**步长 W 独立取自原版字节码，不是抄 port**（否则就成了「用它自己验它自己」）：
game1 `tjge.a.<init>` 的 `ldc2_w long 100l → putfield W:J` → **100ms**；
game2 `tjge.a.run()` 的 `ldc2_w long 80l` 紧邻 `Thread.sleep` → **80ms**。
（port 侧 `game{1,2}-adapter.ts` 的 `frameStepMs` 恰是 100/80 —— **来源独立而结论吻合**，是佐证不是依据。）

**语义对齐**：port（`installClock(0)`）从 0 起、**每帧 paint 之后** `advance(frameStepMs)` →
第 f 帧 paint 期间时刻 = `f*step`。故 harness 必须 **paint 之后**才 `VClock.tick()`。
（两侧都只用**差值**，绝对原点无关；但每帧步进必须一致。）

**RNG 安全性（已核实，非假设）**：两游戏**构造函数**里都有 `c.setSeed(System.currentTimeMillis())`
（`javap` 确认在 `public tjge.GameMIDlet()` 内，不在 `startApp`）→ 补丁后变成 `setSeed(0)`。
**无影响**：harness 在 `newInstance()` 之后、`startApp()` 之前把 `GameMIDlet.c` 整体替换为固定种子的
`LoggingRandom` → 构造函数里那个 Random 当场被丢弃。

#### ⚠️ 方法论代价：信任根变了，必须诚实标注

oracle 的核心卖点是「**直跑原版未修改的字节码**」。本补丁**修改了字节码** → 严格说信任根从
「原版 `.class`」变成「原版 `.class` + 本补丁」，**本补丁自己就成了一个「中间物」**
（判据见 `复盘-CFR不是权威.md` §2.2：**隔 ≥1 跳且中间物未验证 = 只能证「没变」不能证「对」**）。
**这正是 CFR 当年的位置。** 所以不能只靠「我写得很小心」：

**`--verify` 机器验证补丁的最小性**：用 `javap` 逐行对拍补丁前后的反汇编，
**断言唯一差异就是 `java/lang/System.currentTimeMillis` → `harness/VClock.currentTimeMillis`**，
行数变化或任何其它差异一律 **exit 1**。已并入 `diff.sh` / `run.sh`（补丁失败即 exit 3，拒绝出结论）。

#### 实证（决定性）

- **修前**：捞出它的 `s70080` 脚本 → `< 0:00` vs `> 3:06`，2 行差异。
- **修后**：同一脚本 **130932 条 op 逐字节一致**，oracle 现在显示 **`3:06`**（与真机 10FPS 跑 1860 帧吻合）。
- **豁免已彻底删除**（根因已修，留着失效豁免会掩盖将来的真 bug；删豁免属「收紧」）：
  **同样 200 个种子**（其中原本 28 轮需要时钟豁免）→ **200/200 全绿、豁免为零、不可判定为零**。
  这是「根因真修了」而非「被糊过去」的证据。

## 提交前门禁 `pnpm verify`（行动项 F）

一条命令跑完全部闸门：`test:shim` → `test:behavior` → `oracle:diff` 两条 level →
**`regress/` 下全部夹具**（所属游戏按文件名前缀 `game1-`/`game2-` 推断，**新增夹具自动纳入**）。

**已证门禁能红**：把 `ProjectileActor.computeHomingTrajectory` 退回 CFR 的错误形态
（`H = D > n3 ? -n4 : (n4 /= n)`，即那个真缺陷）→ 门禁 **exit 1**。
**但真正值得看的是「谁抓到了它」**：

| 闸门 | 结果 | 为什么 |
|---|---|---|
| `test:shim` | ✅ 过 | 不碰游戏逻辑 |
| `test:behavior`（golden） | ✅ 过 | **结构性抓不到**——golden 是从 port 自己录的，port 错则 golden 把错的当基准 |
| `oracle:diff game1-level` | ✅ 过 | **走不到手雷路径**（既有场景只开武器0=导弹） |
| **`regress` 夹具** | ❌ **红** | `blitSprite 25x9 t=0 d=74,83` → `d=74,56`，**唯一抓到的** |

> **这张表就是整个项目方法论的实证**：一个**玩法可见的真缺陷**，能同时躲过
> 单元测试、行为回归网、**以及锚在真字节码上的跨引擎差分**——只因为**没有场景走到它**。
> 「有绝对闸门」**不等于**「被闸门覆盖」。**闸门 × 覆盖，缺一不可。**
> 这也正是 `regress/` 夹具与 `coverage/*.cover` 必须存在的理由。

## 状态覆盖现状（诚实标注：哪些走到了、哪些没有）

差分模糊测试（状态覆盖引导）+ 定向夹具的实际覆盖。**未达到的状态＝未被验证，不许当已验。**

| 游戏 | 已达状态 | **未达状态（覆盖缺口）** | 缺口原因 |
|---|---|---|---|
| game1 | 1,2,3,4,6,10,13,14,18,20,21,22（**12/15**） | **15 Ending / 16 MissionComplete / 19 GoalCutscene** | 见下 |
| game2 | 1,2,3,4,6,10,19,20,22,100（10/13；18 见下） | **16 LevelClear / 18 LevelFailed / 21 GameComplete** | 见下 |

**已由本轮新增覆盖**：game1 **21 LevelScroll**（`game1-level-scroll` 夹具，存档注入跳关卡7）、
**18 MissionFailed / 20 CaptureCutscene**（模糊器死亡路径）；game2 **100 NoSave / 19 About / 6 Help**（模糊器菜单探索）。

### 缺口分层（字节码 triage 裁决，非猜测）

- **`beat-level`（必须真打到某关 goal，随机输入与存档注入都省不掉）**：
  game1 **GoalCutscene(19)**（横穿关卡 + 通常需清场 + 在 goal 触发器按动作键；关卡0 的 goal 是 prop 触发器非纯 hold-right）、
  game1 **MissionComplete(16)**（GoalCutscene 的收尾，须先到 19）、
  game2 **LevelClear(16)**（走到关卡收尾剧本 / 打完 Boss 段）。
  → **存档注入只能把你送进目标关卡的开头，送不到终点。** 要覆盖须**录一段能确定性通关卡0的输入脚本**
  （打到 goal 触发器），那是一项独立的、不小的投入；本轮**未做**，如实标为缺口。

- **`beat-game`（须打穿末关）**：game1 **Ending(15)**（唯有关卡7完成结算才进）、
  game2 **GameComplete(21)**（唯有关卡6 LevelClear 结算动画播完才进）。**随机不可能**，存档注入也只到末关开头。

- **game2 LevelFailed(18)——理论 `cheap-input`，实测却够不到**：玩家在横向关卡内被打死即进
  （与 game1 已达的 MissionFailed 同层）。但玩家 10 血、每击仅 1–3 伤，**相当耐打**。实测证据：
  ①原地不动 900 帧存活；②持续向右走入敌群、不开火 1200 帧仍存活；③模糊器 150+33 轮均未死。
  → 与预期相反，**随机输入与简单脚本都杀不死玩家**；要覆盖它得**标定「走到某敌近旁并滞留挨打」的
  精确战斗脚本**——与 `beat-level` 同一投入档，本轮**未做**，如实标为缺口。
  （对比 game1 MissionFailed 之所以达到：那是模糊器 seed=70080 的一次**偶然**死亡，非可靠路径。）

> **方法论一致性**：这张表本身就是「覆盖之外无真相」的应用——**不把「没走到」粉饰成「已验证」**。
> 要消除 `beat-level`/`beat-game` 缺口，正确做法**不是**继续加随机模糊里程（原理上到不了），
> 而是**录确定性通关脚本**（一次跑可同时覆盖 GoalCutscene→MissionComplete 等链式状态）。

### 通关脚本起点（给未来会话——省得重新 fan-out 推一遍）

**为什么值得做（不只是刷覆盖）**：结算/终点屏的渲染代码**从未与原版对拍过**。按本项目规律（bug 藏在
「移植方不得不自己发明、且没被覆盖」处，手雷弹道即如此），这里完全可能藏着照抄错反编译的保真缺陷。
打通关卡 = 去**体检一块从没体检过的渲染代码**，非刷数字。

**目标状态的触发条件（字节码 triage 已裁决，file:line 可直接跳）**：
- **game1 GoalCutscene(19)**：关卡0 的 goal 是 **prop 触发器**（非 Boss）。条件＝横穿关卡到 goal actor +
  **清场**（`enemyAliveCount<=0` / `scriptFlagL`）+ 在触发点**按住动作键**（`player.stateFlags & 1`）。
  各类型 setter：`EffectActor.ts:188` GatedTrigger(type12)、`:278` RescueTargetNpc(type4)、
  `:292` CaptureTrigger(type5，要 `scriptFlagL && reinforceBudget<=0 && enemyAliveCount<=0 && posY>490000`）。
- **game1 MissionComplete(16)**：19 的**自动收尾**（`GameScreen.ts:889` 关卡1/3 stateTimer>23 淡出后 /
  `:900` 玩家走出视野 posX>cameraX+viewWidth+px(10) 且 stateTimer>32）。到了 19 就会进 16，一次覆盖两个。
- **game2 LevelClear(16)**：`GameCanvas.ts:678` showResult(true)，由 `LevelScene.ts:395/434/505/547/582/715/826`
  的关卡收尾剧本调（走到剧情终点 / 玩家走过相机边界 frameGroupIndex===0）。

**实操起点**：
- 进关卡引导（已实证）：game1 `100,48,1 / 101,48,0`（新游戏直进关卡0）；game2 `100,53,1 / 101,53,0 / 130,22,1 / 131,22,0`。
- 键码→动作映射：game1 `GameScreen.keyCodeToAction`（约 :1717）；game2 `GameCanvas.keyPressed`（:1037，case 54=Right/53=Fire/55=Reload…）。
- **逐帧步进观察玩家/敌人状态**推导下一步输入：`DUMP_ACTORS=1`（port）/ `-Doracle.dumpActors=true`（oracle）
  逐帧 dump drawQueue 里每个 actor 的 typeId/posX/posY——用它盯着「玩家 x 逼近 goal」「enemyAliveCount 归零」。
- **验证同旧夹具**：① 先证脚本真达 state 19/16（statesSeen 含之，走不到＝白做）；② 差分绿/红定性到根因
  （红→可能就是没对拍过的保真缺陷，照手雷流程 javap 裁决 CFR 是否又错）；③ 固化 `regress/` + `coverage/*.cover`
  + 变异测试证夹具能抓旧缺陷。
- ⚠️ 诚实预期：这条得摸关卡0 地形/敌人布置、标定移动时序，**未必一次成功**；做不到就如实说卡在哪，别硬凑。

### 本会话实测修正与现状（2026-07-18）——上面几条有**事实错误**，以此节为准

本会话按上节起手，用**逐帧 port 内部字段观测**（复刻 game1/2-adapter 但直接读 screen/canvas 内部）
把关卡0 的 goal 机制**从字节码/关卡数据钉死**，纠正了上节的推测错误。**但两条通关脚本都未标定成功**，
诚实标注卡点如下。

**🔴 game1 关卡0 goal ≠ prop 触发器（上节错）**：关卡0 的 actor 放置数据（`LevelLoader.actorTypeId/SpawnX/SpawnY`
逐条 dump）里**根本没有 type4/5/12/13**。实测 goal＝**击败 type18 ScrollChaserHeavy**（关卡数据 actor #11，
像素坐标 (681,240)，位于地图右下角的坑内）。机制链（javap/源码逐句核实）：
- 玩家 **roll（actionId 19**：走路态 actionId===5 时按 **DOWN**，`PlayerActor.handleDownPress` :1148 `setFrame(19)`，
  沿朝向 px(8) 冲）撞上敌人 → `EnemyActor.handleKnockback` :186 置 `knockedBack`、把玩家击退并 `setFrame(0x14=20)`；
- 玩家 actionId 自动 20→21（`stepTransition20` :660）；`handleKnockback` :196 见玩家 actionId===21 且 |Δx|<px(40)
  → 敌 `aiState=9`、type18 `setFrame(3)`；
- `scrollChaserHitCheck` :794：aiState 9 且 `actionLow24===3 && timerB>2 && (玩家 stateFlags&1)!==0` → `GoalCutscene(19)`。
- **`stateFlags & 1` ＝着地态 bit0**（非上节说的"按住动作键"；出生 `resetForLevel` :232 即置 1）。
- **清场那条路（type5 CaptureTrigger）走不通**：`reinforceBudget` 关卡0 恒＝30（`:1675` 初值，唯一递减在
  `PlayerActor.stepVehicleLevel` :314，那是**关卡4 载具专属**）→ `reinforceBudget<=0` 永不成立。

**game1 关卡0 地形**（`tileMap.queryColumnTileAt` 逐格 dump）：44×22 tile（704×352px，16px/tile）。出生 tile(2,7)。
敌人坑＝右下角 cols 34-43 / rows 15-19，被 **row10 天花板**（cols 33-43 全 solid）+ **col33 竖墙**（rows 10-17 solid）
封死，**唯一入口在底部 row18-19**（col33 在此开口）。顶层走廊(rows 4-10)可横穿到 col42（多种自动导航实证达到），
但**"下坑"路线未标定**——须从左侧竖井下到 row19 再右行到坑。camera 脚本 case0（`GameScreen.ts:1332`）在
camera 到 tile(33,11)＝到坑区上方时置 `scriptFlagL`，与 type18 goal 无因果（是另一段过场）。

**🟢 game2 关卡0 goal（实测钉死，可复用）**：clear＝玩家走进 **type-2 触发器 AABB x∈[1450,1470] y∈[548,612]**
（`triggerTable[#1]`，cutscene 编码值＝9 → `cutsceneState[0]=0, [1]=9`）→ `LevelScene.runCutsceneScene0` :387/395
`showResult(true)` → `GameCanvas.showResult` :678 `uiState=LevelClear(16)`。关卡0 触发表 14 条（dump 见下），
mapWidth=1536：`#0` type2 cutscene=0(开场,x-50..252)、**`#1` type2 cutscene=9(结局,x1450..1470)**、
`#2` type0 相机点(x902)、`#3` type1 战斗波(x1286..1360)、`#4-13` type3 formation(抓钩机关,x195..1017)。

**game2 入关引导（实测修正上节）**：`100,53`（菜单 Fire→CutsceneIntro）→ **`130,22`（SoftRight 结束开场过场）**
→ **`180,22`（SoftRight 结束任务简报）→ InGame(10) Normal @F190**。keyCode **22→SoftRight**
（`GameCanvas.keyToAction`；仅 MainMenu 时是 Fire）。⚠️ **InGame 中再按 22 会重新打开简报**（`keyPressed` :1040 软键→
MissionBrief），别多按。之后玩家自 x=194 向右走，**卡在 x~470 的 type3 formation**（抓钩/攀爬机关，
需 `reserved&1` 置位 + ClimbUp key50，见 `PlayerActor` :804）。

**现状（诚实，本单元主目标未达成）**：**两条脚本都没标定成功，结算/终点屏渲染仍未与原版对拍。**
- **game1** 卡在"顶层走廊 → 下坑"的平台跳跃。试过：hold-right+卡墙跳、梯度制导（宽松 BFS 距离场）、
  waypoint 跟随（中等 BFS 模型路径）、**真实模拟器 beam search**。beam 能横穿到 col29(h=5) 但**下不去坑**
  （maxLowY 始终≈row9，无宏序列把玩家降到 row9 以下）；根因＝**无精确跳跃/落体物理模型**，宽松-BFS 启发式
  把玩家往顶层右侧拉，而真入口在左下竖井 → 启发式误导，且坑口是窄缝，8 帧粗粒度宏对不准。
- **game2** 卡在 x~470 抓钩机关（ClimbUp 机制未解）＋后续 x~1286 战斗波（须清敌）。

**给下会话的可复用杠杆（本会话踩通的）**：
1. **静态重置使单进程批量模拟可行**（自动搜索的关键使能）：game1 每次 `new GameMIDlet` 前须清
   `LevelLoader.actorPools/activeActors/spriteDefPool/spriteDefRetained` 与 `.tileMap`，否则 `buildActorPool`
   复用旧 screen 的池 → 玩家不生成（表现为 posX 恒 0）。清了就能在**一个 node 进程里重放上千次**。
2. **正解方向**：要么建**精确移动模型**（每条边用真实模拟验证可达，做真物理 flood-fill 得可信距离场），
   要么**手工分段标定**（game1 顶层横穿已解决，只剩「下坑／底部右行／跳上敌人／roll」四段各自标定）。
3. **game2 更接近**（goal 是干净坐标 x≈1460，启发式可简化为"活着最大化 x"），但需先解抓钩机关(ClimbUp)与
   战斗波清敌两个子机制。

### 一代任务一可经下层通关（2026-12-12 纠正 2026-07-18 的判断）

当时两次搜索最深只到地图第 14 行，据此推断主角到不了下层。搜索遗漏了过场结束时的位置重置。这条推断和由它得出的“关卡 0 无法进入 GoalCutscene”一并撤回。

- 原始 JAR 的 `res/s.bin` 在偏移 `0xDC` 处为 `16 40 01 99 00 02 09 14`。类型 22 的区域位于 (320,153)，末两字节指定目标格 (9,20)。
- [EffectActor](../packages/game1/src/EffectActor.ts) 的 `updateGrabAnchorZone` 设置传送目标。按上后，[GameScreen](../packages/game1/src/GameScreen.ts) 的 `paintCaptureCutscene` 在过场末尾更新位置。只检查连续移动、攀梯与碰撞会漏掉这种转移。
- [game1-beat-level0](../packages/jvm-oracle/regress/game1-beat-level0.txt) 从新游戏开始，F379 在 (321,192) 进入状态 20，F392 在 (144,320) 回到状态 10。F632 进入终点过场，F662 进入通关状态，F679 存档更新为 `1,1,1`，F778 进入任务二。原版和移植版 36,600 条绘制调用逐字节相同。FreeJ2ME 与 Chromium 还对照了 800 帧状态和 518 帧整屏像素。

当时转向任务四的原因是该关有明确的救援目标。后来的[连续回放](../packages/jvm-oracle/regress/game1-beat-level3.txt)从任务四一直打到任务七开场。最近的整体覆盖范围见[验证方法](04-验证方法-位级一致.md)。

**关卡3 全解剖（攻到 col78/85，只差最后 boss）**：
- **入关**：`save=3,3,1` + Continue（`100,6 / 130,48`）→ 关3 Playing @~F232，出生 tile(2,14)。地图 88×16，row14 平地板。
- **战斗 gauntlet**：一路远程 type1/2 敌，HP 10 掉到 col39 剩~3。开火(key48)=导弹制导 type1/2 清敌。
- **桶谜题 cols39-43**：ExplosiveBarrel(type7) 在 col40/41/43 + row13 小方块 col39/42 挡路。
  **手雷(fireWeapon20) 是落地弹、spawn 在玩家头顶(posY-px35)→对隔开的桶无用**；桶须
  **weapon1(PlayerBounceShot,直飞) --hitPoints**（桶 3 血）——须先**换武器 key35(action32)**。血包在 col62。
- **终点**：col82 梯子(rows9-13)→row8 平台→RescueNpc(type4)@col85。走到它着地→GoalCutscene(19)。
- **🔴 最终 boss（强制、相机锁死）**：AtvVehicleBoss(type8)@col81 守着梯子。camera 脚本 case3 在 col68+ 置 `scriptFlagL`→
  boss 激活 + **相机锁在竞技场(cols~68-79)**，玩家困在 col78 前进不了直到 boss 死。boss **waveCount=9(指标~20 击)**、
  **冲刺(phase3)撞玩家 3 伤/次、~5 次即死**；**只在静止(`targetVelX===0`)时可伤**：导弹/弹跳弹 1 伤、手雷 3 伤
  （`BossActor.onProjectileHit` :396-421）。**关3 打死 boss 不直接给 GoalCutscene**（那是关6 专属 :225-229）——
  是**解锁相机**让玩家爬梯到 RescueNpc 才 GoalCutscene。
- **进度**：战斗感知 best-first 搜索**攻到 col78 hp7**（过了 gauntlet+桶群+血包），**唯一未破＝这个 9 波相机锁 boss**。

**⭐ 本轮踩通的快速搜索工具链（下会话直接复用）**：
1. **no-op 图形上下文**（Proxy 全返 no-op 函数）：跳过渲染、**逻辑逐字节不变**（实测玩家末位/状态一致）、**4.5×提速**→ ~12ms/400帧 sim。
2. **静态重置** + **no-op 图形** → 单进程可重放上万次真物理 sim。
3. **save 注入**（`save=N,N,1`+Continue）可进任意关。
4. **战斗 best-first 搜索**：状态=(col,hp,facing,weaponIdx,活跃桶数)、**parent 指针重建路径**（修 OOM，别每节点存全事件表）、队列上限。
5. **⚠️ 规模瓶颈**：每次扩展**从头重放全程**（无法克隆游戏状态）→ 深层 boss 战搜索（~20 击 × 多周期）不实际。
   **正解＝boss 战感知规划器**（boss 血进状态 + weapon0/1 + 静止窗口开火 + 冲刺时后撤闪避），或按上面钉死的机制手工分段标定。

当时关卡 3 卡在最终 9 波相机锁 boss，后续已打通。关卡 0 的下层可达性见上方更正。
结算屏 16/19 仍未对拍——但已把「哪关能到、每关卡在哪、怎么打」全部钉死，且工具链就绪。

### ⭐⭐ ultracode 续（2026-07-18 收官）——关卡3 **完整通关**，结算/通关屏 19→16 **首次与原版逐字节对拍**

上节卡在 boss。**本轮打穿了它，并把 GoalCutscene(19)+MissionComplete(16) 的结算/通关渲染钉进门禁**——
这是此前**任何 scenario/存档注入/模糊器都到不了**的路径（随机输入打不穿 boss，存档注入只送到关卡开头不送到终点）。

**产出（`pnpm verify` 6→7 全绿）**：
- 夹具 `packages/jvm-oracle/regress/game1-beat-level3.txt`（900 帧，`save=3,3,1` 头）+
  `coverage/game1-beat-level3.cover`。**oracle 与 port 逐 op 对拍 41518 条绘制调用逐字节一致**，
  statesSeen 含 **19、16**。
- **变异测试证夹具能抓缺陷且覆盖差分够不到的路径**：把 `BossActor.onProjectileHit` 导弹伤害 `--health` 改成 `-=2`
  → 本夹具**红**（首个失配 F561，正是 boss 战内）、而 `game1-level` 夹具**仍绿**（它根本走不到 boss）→
  **证明本夹具覆盖了既有夹具够不到的路径**（闸门 × 覆盖，缺一不可）。还原→复绿。

**boss 机制补全（上节钉死的基础上，本轮实测新增/修正）**：
- **武器0（导弹）换弹免费＝无限弹**：`PlayerActor.reloadFromReserve` `case 0: magazineAmmo=10`（无备弹消耗）→
  key51 换弹动画结束即补满 10。∴ boss 战**弹药不是约束**（上节曾误以为要够 20 发/须捡 col65 弹药，作废）。
- **boss 每波结算后自动左冲刺**（不止「被碰才冲」）：`updateAtvVehicleBoss` 一波血耗尽 `health=5; phase=2`（:242）
  **不置 phaseTriggered** → 该 phase2→3 冲刺期 `!phaseTriggered && intersectsActor→takeDamage(3)` 仍生效 →
  **冲刺扫过整条竞技场地板，站/蹲都被撞**。∴ 每波（9/8/7 死后共 3 次）必须**腾空躲**。
- **躲法＝leapleft**：boss 进 phase2 蓄力(subTimer≥6)时**先面左(按左)再起跳(UP→leap 64)**，腾空(row<14)让
  左冲的 boss 从脚下穿过；面右起跳会跳进冲刺路径（撞死）——方向是关键。
- **boss 导弹**（row12 平飞左）**蹲伏(DOWN)即躲**（腰以上判定，蹲下穿头而过）；但 DOWN 有**前冲翻滚**副作用
  （`handleDownPress` :1141 `actionId===5||lastInputDir===8&&ihc∈[1,3)`），连续蹲(ihc 恒 0)不翻滚，蹲firing 交替处易触发→撞 boss。
- **打法总纲**：竞技场入口 col~72、hp9；静止窗(boss.targetVelX===0，未碰 boss 时恒静止)开火→撞静止 boss 各 -1；
  20 击穿 4 个有血波→相机解锁(scriptFlagL=false)→走 col82 爬梯(UP)→col85 RescueNpc 着地→GoalCutscene(19)→(自动)MissionComplete(16)。
  末态 hp9、耗时 1:05（时钟已虚拟化，两侧同值）。

**方法（可复现，scratch 已删）**：`packages/behavior-net` 下写**闭环反应式控制器**——真物理 sim 逐帧读内部
（boss phase/tvx/col、玩家 col/hp/ammo/inputHoldCount、来袭导弹）、按规则决策单键、**录键位成脚本**。
参数（camp/backoff/蹲伏阈值/冲刺躲法/触发相位）用**单进程网格搜索**（972 组 37s）扫出通关组合。
**关键教训（又一次「内部声称≠可复现」）**：控制器内部 `reached19=true`，但录出的脚本**独立重放**（新进程 boss-sim）
却 died——因录制**漏了 nav 宏的 keyframe**（只录了 ENTRY+控制器输入）。**独立重放当场揪出**，补录 nav 后才真绿。
→ 印证 verification-epistemics：**「我写了个能通关的控制器」≠「录出的脚本能通关」，必须独立重放/oracle 对拍裁决**。

### 通关脚本录制器 `packages/behavior-net/recorder/`（把夹具变成可复现制品）

上面那条教训催生了这个工具：`regress/*.txt` 通关夹具此前是**不可复现的 blob**（唯一出处是一次性 scratch 控制器）——
与本仓「信任根/可复核」精神抵触。录制器把「策略→脚本」变成**可从源码重生**的一等制品：
- `record.ts` 真物理 headless sim + 逐帧 policy 决策 + 录键位；`policies.ts` 场景/策略注册表；`cli.ts` 录制→自检→写夹具。
- **三层验证**：① 录制阶段自检必达状态；② **独立重放自检**（`replay-states.ts` **子进程+真 behavior-net 适配器**，
  刻意不复用录制器自写 sim→最大独立性，专抓「漏帧/不可复现」）；③ oracle:diff（绝对闸门）。
- game1-beat-level3 已迁入，**逐字节复现原提交**（非注释内容相同），头注释指向重生命令。
- ⚠️ **game2 不做静态重置**：实测 `resetStatics(2)` 清 `LevelScene.cutsceneState` 会破坏开场跳伞过场初始化
  （玩家卡 reserved=4）；game2 与真 game2-adapter 一样依赖新进程原生初始化。

### game2 LevelClear(16) recon（下一单元，已 recon 未打）

并行 fan-out 摸清（**结论：substantial 专项，别当快活**）：LevelClear(16)=`GameCanvas.showResult(true)`，
7 关任一 goal 过场都能触发。**存档跳关约束（实测扫 save[3]）：save[3]=1..6→关卡1..6(Continue)；关卡0 只能 New Game**。
各关 goal：**L0 walk-to-trigger**（净 goal x~1460，但路上抓钩机关 x~470 + 战斗波 x~1286 两道历史未解闸）/
L1 scripted / L2·3·4 walk-to-trigger（未验证闸）/ L5·6 boss。关卡0 机制（键映射/跳伞入关/抓钩=snapToLedge tile==4/
战斗波=相机锁竞技场打光刷怪/**关内按 22 会重开简报**）全部钉死于记忆 [[jvm-oracle]]。
**现状：录制器 game2 init 已通（跳伞过场推进正常），剩 briefing 交接→抓钩→战斗波→goal 四段须逐一打通。**

### ⭐ 本 session（2026-07-18/19）：game2 LevelClear **证难** + **LevelFailed(18) 首次对拍达成** + 单进程重置

按上节起手攻 LevelClear(16)。**结论：LevelClear 经充分探针+真物理搜索证为硬骨头**（与两轮前会话一致）；
**改攻同属 game2 未对拍覆盖缺口的 LevelFailed(18) 并达成**（`pnpm verify` 7→9）。全程四层验证，无一处凑绿灯。

**① 必做第一步：验证录制器 game2 自写 sim（捞出并修好时钟洞，merge 5186250）**
逐帧对拍「录制器 setupSim(2) 自写 sim」vs「真 behavior-net game2-adapter」（game2-level 场景 300 帧）：
gameplay 字段（uiState/subState/sceneSubState/player posX·posY·velX·frameIndex·health·reserved/camera）
**逐帧逐字节全同**——sim 逻辑本身忠实；唯 `levelStartTime`（`GameCanvas:435 = Date.now()`）分歧：133 帧起
adapter=10640（=133×80ms 虚拟时钟）vs recsim=真 epoch 毫秒（**record() 从不装虚拟时钟，跑真墙钟**）→
167/300 帧分歧、不可复现。该字段驱动 `elapsedSeconds`（:673）→ **结算屏耗时显示**，正是本单元要对拍的界面。
修法＝record() 与 driver/replay/oracle 对齐：installClock(0) + 每帧 paint **之后** advance（game1=100/game2=80ms）。
修后同对拍 0/300 帧分歧。**这是典型「参照物错」**：用一个跟真适配器/oracle 不一致的 sim 驱动策略搜索。

**② 全 7 关触发器地图 + goal 机制钉死（字节码/实测）**
每关 2 个 type-2 触发器：GOAL#0 在出生点（subX=0，开场过场）+ end-goal（较大 b18）。`fireTriggerBossScript`
（`LevelScene:1288`）解码 byte-18 → `cutsceneState[0]=b18/10, [1]=b18%10` → `runCutsceneSceneN` → `showResult`。
**goal 触发条件 = 玩家在 goal AABB 内 + 着地（reserved&1）**：触发→BossScript 相位→`PlayerActor.update` BossScript
分支（:296-298）grounded 时置 `dead=true`（`dead` 是「boss脚本定身」误名，非真死）→BossScript→Cutscene→showResult。
- **LevelClear(16)=showResult(true)；LevelFailed(18)=showResult(false)**（`GameCanvas.showResult` :670-682，**共用**
  `elapsedSeconds=(Date.now()-levelStartTime)/1000` 计时）。各关 end-goal：L1 x119-329(与 wave 同 AABB)/L2 x840-929(高)/
  **L3 x24-184,y200-311(出生已在 x 段内、须下探)**/L4 x598-745(高,2 wave)/L5 x938-1072(boss 关,reserved&1 守卫)。
- Continue 跳关：`GameCanvas:368 levelIndex=saveRecord[3]`（save[3]=N→关卡 N，1-6 走 LevelIntroLoading 跳过跳伞过场）。

**③ 🔴 LevelClear(16) 证难（决定性，非「没做到」是「很难」）**
真物理 best-first 搜索（用已验证 sim + 单进程重置，见 ⑤）在 L3 上被两道墙夹死：
- **迷宫启发式陷阱（game1 同款教训）**：L3 goal 在 col13（出生左下方），manhattan 启发式指向**左**，但唯一下探口
  在**最右 col112 的地板缺口**（上层地板 row20-23 全宽实心 cols0-111）→ 启发式把搜索拉向死胡同。
- **col52 致命战斗要冲**：走右到 col52 被多名步兵(t1/t3)+炮台(t7)交叉火力 + 敌弹(t10)覆盖，实测 hp10→0
  **约 60 帧致死**（搜索按死亡剪枝→过不去）。过了它还有 far-right 下探迷宫须绕回左下 goal（路径极长）。
  → 与两轮前会话「game2 关卡是 combat+maze gauntlet」结论一致。**如实标注：本 session 未打通 LevelClear。**

**④ ✅ 改攻 LevelFailed(18) 并达成（merge d479065，`regress/game2-fail-level2.txt`）**
LevelFailed(18) 是**同属 game2 未对拍覆盖缺口**（模糊器 150+33 轮杀不死玩家；game2-level 从不死），且与
LevelClear 共用 showResult→elapsedSeconds 时钟渲染——**正好检验本 session 修的时钟洞**。
- 脚本＝Continue 跳关卡2 → 过开场简报 → 走右撞敌交叉火力致死 → LevelFailed(18)。**oracle 28407 op 逐字节一致**。
- 结算屏对拍：`任务三失败`／`击毙敌人:0`／`继续次数:1`／**`所用时间: 00:20`**（时钟已虚拟化两侧同值）／`继续`／`菜单`。
- **变异测试**：`paintLevelFailed` 计时渲染 `drawString(timeStr,140,116)`→`140,117` → 本夹具**红**、`game2-level`
  夹具**仍绿**（结构上到不了 LevelFailed）→ 闸门 × 覆盖，缺一不可。
- **🔴 关键约束：只能选开场走 `enterBriefing` 的关（L2），不能选走 `MissionDialog` 的关（L3/4/5）**——后者
  `renderDialogBar→drawWrappedLines` 按宽度自动换行，撞 shim 字体度量盲区（`substringWidth` 编造 len*6 vs 真 12/13px
  → 换行断点不同→其后整段推歪→结构性不可对拍）。**实测 L3 LevelFailed 首个失配正是该盲区**（对话文字换行分歧，
  非真缺陷），故避之。L2 开场＝enterBriefing（过场 sub1→MissionBrief→Normal，无 sub4 对话），与 game0 同为干净简报路径。

**⑤ ✅ game2 单进程静态重置（兑现旧 TODO，merge 4664f6a，`reset-game2.verify.ts`，verify 8→9）**
`resetGame2Statics()` 把有状态静态量重置回**类静态初始化块原值**，使单进程内第 2,3… 次 new GameMIDlet 与
全新进程**逐字节一致**（③ 的搜索靠它才能单进程跑）。**踩死的坑**：`ammoReserve` 静态块置 [99,6,3]、
`throwCooldownQueue` 置 4×Int32Array(3)，多清少清都偏离 fresh。制度化＝单进程 3 跑证「不重置→污染、重置→复现 fresh」。

### ⭐⭐ 本 session（2026-08-03）：game2 L2 LevelClear **可达性已决定性证明** + 全路线机制解码（夹具未落地，卡点如实标注）

按上节「未来若再攻 LevelClear」处方执行：真物理 sim + 地形距离场启发式 + 宏动作 best-first 搜索
（单进程 resetGame2Statics，sim ~3ms/次，峰值 2 万+ sims）。**结论：LevelClear(16) 从开局可达，
godmode（锁血）全链已在录制器 sim 中走到 uiState=16 并可复现**（同种子确定性重放两次成功，F995 达 16）。
诚实（不锁血）+ policy 化夹具**未落地**，卡点见末段。捎带修了 bash 3.2 UTF-8 locale 的
`$var紧跟全角字符` 潜伏炸弹（`${var}` 化，7 处，commit 0ce207f——旧 session 环境 locale 不同故从未触发）。

**① L2 触发器表（运行时 dump，修正记忆里的 recon 值）**
```
#0 type=2 AABB=[64,530..129,607]  b18=20        开场过场（scene2 sub0→enterBriefing）
#1 type=0 AABB=[262,284..282,304] b18=57 b19=38 ★开关：布防 switchPending；着地按 Up→TransitionOut
                                                 →setTilePosition(57,38)=传送(912,608)（LevelScene:255-262）
#2 type=1 AABB=[761,265..833,344] b18=44 b19=12 战斗波（相机锁(704,192)；y336 大地板入口结构性必触发）
#3 type=2 AABB=[840,355..929,412] b18=29 b19=30 ★goal：scene2 sub9→showResult(true)→16
```
- **goal 有守卫检查（记忆里没有的关键暗门）**：`fireTriggerBossScript` 先查 `cutsceneState[3]=b19=30`
  → `activeActors[30]` 活着就 early-return **不触发**。守卫= **t21 FinalBoss 型「被抱触发器」@(908,397) hp10**，
  `BossActor.onHitBy`：`cP===0` 时**吸弹免伤**（子弹打不死）；`updateFinalBoss`（`BossActor:345-366`）：
  玩家 `collidesWith` 它→生成 GrappleMarker+`actionLocked=true`→**`heldAction===16`（按住 Fire）→
  `health=0; player.levelCleared=true`**→守卫检查通过→过场→16。`isAlive()` 对 type21 = `health>0`。
- **L2 无着地守卫**：`fireTriggerBossScript:1289` 的 `(reserved&1)` 守卫**只对 levelIndex===5 生效**
  （记忆里「着地缺一不可」对 L2 不成立——进 AABB 即触发，但守卫必须先死）。
- **开关的真语义**：type0 触发器=玩家碰 AABB 每帧 `triggerSwitch(true)` 布防 `switchPending`（不清除）；
  之后**任意位置**着地按 Up → `triggerSwitch(false)` 消费 → TransitionOut 黑幕 → 传送。
  开关 AABB 悬在半空——设计上跳跃擦到布防、或站 y320 台（x256-286，身体∩AABB）布防。

**② 碰撞语义（颠覆此前所有地图推理的三大发现）**
1. **attr 1=实心；attr 2=单向平台（`collideLeft/Right/Down` 只判 `tile===1`——不挡水平/上行，只可站）；
   attr 4=梯/可站面**。走廊板、天桥、y336 大地板、口袋平台全是 attr2。左半图与右半图在 attr1 意义上
   **完全不连通**（x512-543 全高墙+塔封死），唯一通道=#1 开关传送。
2. **穿板梯顶头自动翻上**：爬升顶头→feet 钉板下 8px+`ceilingBlocked`→`stepActionVaultCeiling`
   （fg22，`PlayerActor:441-453`）动画完 `posY-=8` 脱爬态站立=**站上板顶**。x488 梯从地面直通走廊顶实测 ✓。
   下行对称：站板上梯孔处按 Down（`snapToLedge(1)` 探 feet+10px 穿薄顶行抓 attr4）→posY+=24 下穿。
3. **幽灵棱**：游戏碰撞 `tileAt` 用**角点采样**（`col<<3,row<<3`），中心采样地图看不见的 RLE 边界棱
   **真实存在**（走廊 x290 东行挡、y424 板 x152-158 双向挡（柱顶≥y385，二段跳 388 仍差 4px）、y336 板 x118 东行挡）。
   任何用中心采样自建的地图都会漏它们——**只能实测**。

**③ 移动机制（全部实测标定）**
- **二段跳**：空中 fg14（仅 fg14 吃输入，fg15 不吃）再按跳→`posY-=20; velY=-5`（`handleInputJump` 尾分支）。
  条件 `canJump`（probeVault 无障碍=type0 才 true；**贴墙起跳 type5 会禁二段**——离墙≥26px 起跳）。
  单段站跳仅 23px；带跳+二段 ~41px；二段在 fg14 末帧触发可再+~20px。
- **冲刺跳落地接翻滚**（fg25/26→fg23）：低姿态 8px/f 推进，**是穿天桥下 32px 净空的唯一方式**
  （站走 x374 顶头）；走路中按 Down 也起滚，滚中按住 Down 续滚；**滚不滚取决于落地时动画相位
  （fg25 落地=滚 / fg26 落地=干净站立）——对起跳格点与按键帧奇偶极端敏感，是夹具未落地的直接元凶**。
- **空中自动攀沿**（vaultLocked→fg17/35）：带速撞 48-56px 墙沿自动爬上（y368 板、y320 台的正解）；
  但抓点过低时爬升在顶前 4px 熄火回落（走廊→y424 板的 vault 版本必败，须用二段跳飞越）。
- 地面 vault（probeVault fall-through：**case1/2 着地时故意 fall-through 到 case3/4**，原版手法）：32-40px 台阶。

**④ godmode 全链（F995 达 16，可复现；宏带记录于此，防丢失）**
```
R6,R6,R6,JR,R2,JR,D8,JRU,U16,L20,D8,D8,L6,JLU,L2,JR,JRU,        ← 左世界→传送(912,608)
L6,L6,JL,L6,L2,JL,JLU,R20,L6,L6,JR,JL,JLU,U16,U16,U16,R6,JRU,  ← 右世界→塔顶(616,80)→飞落 y336 地板
W8,W8,W8,R2,D8,D8,D8,D8,D8,D8,R6,F10,F10,W8,F10,F10,W8         ← 战波(控制器打)→梯孔下穿→贴t21按住Fire
（宏：R6/L6=走6帧,R2/L2=2帧,JR/JL=跳2帧+空1帧二段,JRU/JLU=跳2帧+按住Up,U16=Up16帧,D8=Down10帧,W8=idle,F10=Fire10帧；
 驱动=replay-seq 语义：宏仅 sub∈{0,5} 推进、sub=5 时反应式战波控制器接管（同层 dy≤16 优先、|dx|>90 逼近、弹尽按55换弹）」）
```
路线：跳上 block1(x224-319,y576)→x272 冲刺跳→落地翻滚穿天桥下(x384-480)→x488-500 梯直上走廊顶(y464)
→滚西至 x246→x222 站跳二段左漂上 y424 板(面 y432)→东段 x177 站跳二段撞 y368 板西壁(x224)攀沿上(239,368)
→站跳东攀上 y320 开关台(271,320)（身∩AABB 布防）→着地按 Up→**传送(912,608)**→走左→跳抓 x552-564 梯(底 y540)
→顶穿上平台→…→**塔内梯 x584-592 爬到塔顶帽(616,80)**→冲刺跳东**自由落体 250px 落 y336 大地板(824,336)**
（穿战波 AABB 必触发 sub=5，反应式清波 ~300 帧）→梯孔(x872-887)按 Down 下穿→落口袋(880,400)→滚右贴
t21(908,397)→actionLocked→**按住 Fire→Cutscene(2/9)→showResult(true)→LevelClear(16)** ✓✓

**⑤ 🔴 夹具未落地的两个卡点（如实）**
1. **确定性但混沌**：路线含 3 个 8px 格点敏感 stunt（y424 上板的滚/不滚、幽灵棱 4px 差、走停惯性滑步），
   录制器 record() 世界与调参用 replay 世界存在 1 帧级世界分岔（简报长度同、F119 帧世界态异、根因未查明）
   → 盲宏带跨驱动器必错位；位置门控状态机在 y424 上板段被「二段跳落地滚过幽灵柱」反复夹死
   （落点 177+滚 27px=150，柱 152-158 双向挡，西侧二段极限 388 差 4px 过不了柱顶）。
   **下一步正解：在 record() 驱动器内直接网格搜索 phase5 起跳帧×二段时机×落地按键（三维小空间），
   找出「fg26 干净落地」参数；或把 y424 段换成从走廊直接 JLU 攀沿的帧级枚举。**
2. **诚实生存未调**：godmode 链上已知受伤点=走廊横穿 3×3 伤（engage 清 t4 已验证可将至 -3）、
   右世界 t3@714/t5@630（一枪脆皮，须定点补枪）、战波 ~300 帧站桩（同层清波控制器已建，
   伤源=远程炮台抛射，须先杀 t5@630）。素材都有，等 stunt 段落地后合成。
   ⚠️ 另实测 godmode 站桩对射僵局下 **hp=10 也会 ui=18**（疑似超时判负或 intra-paint 死亡判定），未深究。

**方法论沉淀**：①「先证可达再投入」执行成功——探针（godmode）与投产（诚实夹具）分离，可达性结论已锁定，
不因夹具未落地而失去价值；②幽灵棱教训=**自建参照地图（中心采样）与被验对象（角点采样）不同源仍会说谎**，
与 verification-epistemics #5 同构——地形结论必须用游戏自己的 tileAt 实测；③混沌 stunt 的调参要在
**最终驱动器**里做，跨驱动器调参必然错位（本 session 在 3 个驱动器间来回吃了大亏）。

### ⭐⭐ 本 session（2026-08-16）：L2 LevelClear 夹具**未落地**——record() 世界不可达的决定性反证 + 全图精确几何 + 上节多处 recon 更正

按上节处方在 **record() 驱动器内**直接施工（铁律遵守：全部调参/网格/探测都跑 record()，
harness 固化于 `packages/behavior-net/recorder/experiments/l2-route-probe.ts`）。结论**推翻上节的可达性结论的适用范围**：

**① 盲宏带重放实证（`experiments/l2-macro-replay.ts`）**：F995 宏带按审计语义（宏仅 sub∈{0,5} 推进、
战波控制器接管、godmode）在 record() 内重放，**F164（宏 idx≈24）即错位**，全带耗尽 finalState=10。
上节「godmode 全链 F995 达 16 可复现」的验证世界是其**私有搜索 sim**，从未在 record() 世界发生——
上节卡点 2「1 帧世界分岔」的完整版结局。

**② 全图精确几何（游戏自身 tileAt dump，`--dumpmap`/`--cells`）——上节 recon 表多处更正**：
- 「幽灵柱 152-158」**不存在**：真身是 **x160-207 实心塔体（y304-399）**，其西壁挡 y424 板东行于 x150
  （站姿头 397 与塔体相交）；「y424 板 x64-191、东段 x152+」→ 实为 y424 板 x64-191、**东段被塔体罩死**。
- 「走廊 x290 幽灵棱」真身=**悬柱 x256-287（y384-431）**：柱底 432 与走廊面 464 净空 40px<站高 48
  → 站走挡、滚可穿（走廊被分为西段 x192-246 / 东段 x296-447）。
- 开关台 y320 (x256-287) / y368 板 (x224-351) / y336 罩板 (x288-351) / y240 大平台 (x224-319,attr2)
  构成的「开关腔体」（AABB[262,284..282,304] 在其中）**四面密闭**：顶=attr2 单向板（可从下穿上、
  不可从上穿下）+实心；东西=实心；从走廊向上 96px（二段跳实测最高 **46px**，d=2）。
- 左右半图：x512-543 全高墙可从左侧「自动爬山」登顶 (534,240)，但墙顶东行被**塔西壁 (544-559,y96-255)**
  封死（壁底 256 与墙顶面 240 重叠 16px、壁顶 96 高不可越）——**左→右无传送外通道**（该维度上节结论维持）。
- 塔内梯 x584-599 实际 y88-**312**（非 343）；其唯一入口（y272 阁楼 x640-679+x648-663 梯，底 319 悬空）
  在 record() 世界同样不可达。口袋 (864-927,400) 唯一入口=大地板梯孔 x872-887（梯段 y344-376）下穿。

**③ 新机制钉死（file:line 级，全部实测）**：
- `isFootOnGround()`（PlayerActor:1336，原 w()）真实语义=**站起所需头顶净空检查**（探头顶上方 3 行）；
  **滚停必产 fg2 蹲滞态**（stepActionRollRecover:503），fg2+头顶遮挡时移动/跳跃输入**全聋**
  （PlayerActor:600,690），蹲射 fg9/28 播完回 fg2 死循环——y424 板东段是 fg2 锁死区。
- 站跳（fg14）才有二段窗口；**走路中起跳无水平分量**（「冲刺跳」实为 vault type3 的 fg35）；
  **空中方向键完全无效**；水平漂移唯一来源=**二段后 targetVelX=5px/f**（stepActionAirborne:456）；
  **二段会杀 vault/抓沿**（canJump=false → updateVaultMotion:1133 直接 return）；
  空中 probeVault 设过 vaultTarget 也禁二段（handleInputJump:729 条件）→「离墙 26px」的真机理。
- `handleInputUp` 的 snapToLedge(0) **任何时候按 Up 都探抓**（不走被二段锁死的 updateVaultMotion）
  ——JLU/JRU 宏「跳+按住 Up」的真义；抓梯判定=头行 tile==4（单行窗口）。
- 跳跃实测：单跳 23px；二段 d=1/2/3 = 41/46/43px。地面 vault（probeVault fall-through）窗口
  =沿顶距脚 24-39px（hitHeight 3-4 行）+沿上沿后空；48px 台阶（y320 台、y336 罩板→y304）恰在窗内。
- 滚：固定 6 步 48px 动程+惯性；起滚有 1 帧走路惯性 (+8px)；滚中 release 一周期停、按住 Down 续滚；
  走停惯性滑步 5-8px（policy 须提前一帧松键，见 harness `walkTo`）。
- **godmode「hp=10 却 ui=18」悬案结案**：showResult(false) 仅两调用点——死亡链
  （PlayerActor:318 health≤0→fg3→fg4→:535）与 **runCutsceneScene6 剧情杀**（LevelScene:771，
  player.kill() 后 step3 强制判负，与 hp 无关）。且每帧粒度的锁血挡不住**同一 paint 内**
  health≤0→fg3 的状态机转移（死亡动画锁进后回血只是假象）——「intra-paint 死亡」假说证实。

**④ 本 session 可复现产出**：godmode 位置门控 policy 稳定推进 15 个 phase 到墙顶 (534,240)（F614），
含自动爬山（站跳 vault 重试）、滚穿悬柱、爬梯 fg22 翻上、y304 vault 等全部已证原语——但 16 不可达。

**⑤ 🔴 卡点定性与下一步处方（如实）**：record() 世界内纯几何+已证机制的可达集已穷尽（含 150+ 组合
网格搜索与逐格 tileAt 推演），16 不在其中。两个世界 tile 静态相同 → 上节 sim 世界若真达 16，
其路线必然利用了**非几何位移**（敌人击退 fg5 位移/手雷爆推等，搜索时被 best-first 无意利用）。
下一步正解：**在 record() 内重建带击退建模的搜索**（工程量=重建上节 best-first 基建于 record() 之上），
或先给两驱动器做逐帧世界态 diff 定位 F119 分岔根因（消除分岔后上节宏带即可直接复放）。
夹具（regress/game2-beat-level2.txt）**仍未落地**；`pnpm verify` 维持 9 项。

### ⭐ 本 session 续（2026-08-16）：字体度量洞已修（解锁中文排版对拍）+ 六关侦察 + L1/L4 深度地形

**① 修掉 oracle 的第二个「两侧不共享编造值」洞——字体度量**（commit 见分支 feat/game2-beat-level-16）。
与此前「两侧不共享时钟」完全同构：真机字模缺失是固有盲区，两侧**都只能编造**，但「都在编造」
≠「可以各编各的」。游戏 `drawWrappedLines` 按 `stringWidth` 决定换行断点，两侧编造值不同 →
同一段文本切成不同的行 → op 流分歧。实测（L4 开场 MissionDialog）：
`oracle drawStr [嘿！这家伙怎么还在动？]`（汉字 6px，11 字一行）vs `port drawStr [嘿！这家伙怎么还在]`（汉字 13px，10 字换行）。
修法＝oracle 平台桩 `javax/microedition/lcdui/Font.java` 逐值复刻 `j2me-shim/src/Font.ts`
（CJK 全宽/ASCII 半宽、getHeight=px+1、getBaselinePosition=px-2、getFont 按 (face,style,size) 分档缓存）。
**改动只限 oracle 自备平台桩，原版 jar 分毫未动**。修后同一探针 27769 op 全绿，`pnpm verify` 9/9 无回归
（现有夹具文本用固定坐标绘制，不依赖 stringWidth，故此前「两侧同为 6px」的巧合一致与修后一致同时成立）。
⚠️ 仍**无法判定谁对**（残余风险 #1 原样保留），但「结构性不可对拍」降级为「可对拍，两侧同为编造值」——
**此前审计把它归因为「字体度量盲区、工程不可解」是根因归属错误**（前提对、推论错，与时钟洞同一失效模式）。

**② 六关侦察表**（`recorder/experiments/l-recon-levels.ts`，运行时 dump 触发器表 + goal 归宿）：

| 关 | 开场 | goal 触发器 | goal 归宿 | 守卫 |
|---|---|---|---|---|
| L1 | 干净(enterBriefing) | #3 scene1 sub9 AABB[119,408..329,520] | →MissionDialog→case1→sub2→`showResult(true)`(:434) | actors[22]，由**同 AABB** 战斗波生成 |
| L2 | 干净 | #3 scene2 sub9 | 直达 `showResult(true)`(:505) | actors[30]=t21 抓取型 |
| L3 | 🔴有 MissionDialog | #5 scene3 sub9 | 直达(:547) | actors[44]=t21 hp10 已在场 |
| L4 | 🔴有 MissionDialog | #3 scene4 sub9 AABB[598,262..745,354] | 直达(:582) | actors[46] 未生成 |
| L5 | 🔴有 MissionDialog | **无 sub9** | — | — |
| L6 | 🔴有 | 仅 1 触发器 | 站桩即 ui=18（Scene6 剧情杀） | — |

（MissionDialog 一列在 ① 之后已不再是排除项，仅作记录。）

**③ 新机制钉死（file:line 级，全部实测）**——通用于所有关：
- **实体路障**：t11 MobileGunEmplacement / t13 DestructibleConsole / t17 PatrolLauncher 撞上会把玩家
  `posX` **钉在其边缘**（`PlayerActor:993-1001` onCollide），必须打掉才能过；t13 hp≤0 后走 fg3 销毁动画
  → fg4 + layer=10 + box 归零才真正不挡（`BossActor:309-340`）。**hp=0 ≠ 立即让路**。
- **血量字段分家**：`EnemyActor.hp`（:49）vs `BossActor/PlayerActor.health` —— 读错字段会看到 `undefined` 而误判打不中。
- **贴身打不中**：子弹自枪口生成时已越过目标，实测 t5(hp1)@-6px 连打 180 帧不掉血 → 交战需 |dx|≥20。
- **走路态开火无效**：`handleInputFire` 要站立态，fg1 时按 Fire 不出弹 → 必须先松键停步。
- **fg2 蹲滞聋态**：滚停后头顶被挡（`isFootOnGround` 实为**头顶净空检查**，:1336）→ fg2，此时
  **跳跃输入也聋**（`handleInputJump` 对 fg2 只 `setAction(0)` 不起跳）→ 需先转 fg0 再跳，或改用翻滚。
- **爬梯态方向键不推进**：`reserved&2` 时只有 Up/Down 有效。
- **玩家被相机视口钳制**：`PlayerActor:240-250` 把玩家夹在 `cameraX+4 .. cameraX+viewportWidth-4`。
- **梯顶 fg22 翻上对 attr1 实心行同样有效**（此前只在 attr2 单向板上验证过）：L1 实测 y384 楼板的梯
  x520-535 爬到 y264 顶头 → fg22 → `posY-=8` → 站上 **y256 实心楼板顶面**。
- **受击无水平击退**：`takeDamage`（:1012）只切动作并 `targetVelX=0` ——「用敌人击退位移绕过几何」这条
  假说**就玩家受击而言不成立**（爆炸推力另说，未验）。
- **tileAt 走 `camera.sampleCollision`**（`ActorBase:509`）形式上依赖相机，但已实测「出生时远处采样 ==
  玩家抵达后现场采样」（L1 x552-584 两次采样逐值相同）→ 出生快照可信，**排除**「参照物时点不同源」的怀疑。

**④ 🔴 L1/L4 与 L2 同构：goal 区域被几何隔断（record() 世界，用已证机制不可达）**
- L4：goal 腔体 (x592-751,y256-351) 四面封闭；楼板层东行最远 x566（右缘 575 < AABB 左边 598，**差 23px**），
  被 x576-591 贯通柱（天花板 y232→楼板 y352）封死。已打通「底层清 4 个 t13 路障 → 开关#1 → 传送 (240,352)
  → 滚穿 32px 净空」全链，卡在最后一堵墙。
- L1：goal 大厅（y416-511 西部）唯一入口是 y384 楼板 x576-671 的洞，只能从东侧进；而
  x192-207 墙贯通 y32-127（隔断顶层东段）、x560-575 墙贯通 **y152-400 无缝**（隔断 y256 甲板与 y384 楼板东段）。
  已打通「梯孔下穿 → y256 西段 → 坠 y384 → 梯 x520-535 顶头 fg22 翻上 y256 甲板」全链，卡在 x550。
- **三关同构不可达 + 原版必然可通关 ⇒ 存在尚未识别的通用机制**（认知缺口，如实标注）。已排除：
  受击击退（③）、参照物时点不同源（③）。剩余候选：手雷/爆炸推力位移、某种未试的输入组合、
  或跳关入口（Continue）与正常流程入口的状态差异。**这是下一单元最该先攻的问题——
  它比任何单关路线都上游：解决它，L1/L2/L4 三条链可能同时打通。**

### ⭐⭐ 本 session 再续（2026-08-16）：**game2 首次走到 LevelClear(16)**（关卡0，godmode 下可复现；诚实链未通）

六关侦察后改选**关卡0**（此前从未攻过，审计只标注过「关卡0 未单独验证」）——它的 goal 条件远优于 L1/L2/L4：
`#1 AABB[1450,548..1470,612] scene0 sub9 → showResult(true)` **直达**（LevelScene:395）、**b19=0 无守卫**
（不必清波），出生 (194,608) 与 goal 同在 y608 一线；入场＝New Game，正是 oracle 已对拍的 `game2-level` 同一入口。

**结果**：`experiments/l0-route-probe.ts --god --nocombat` 下 F703 抵达 (1443,608) 触发 goal →
`statesSeen=[1,2,3,4,10,16,20,22] final=16` ✅ **可复现**。这是 game2 在 record() 世界**第一次**走到 16。

**路线（7 段，全部 tileAt 实测）**：出生 →[梯 x560]→ y528 平台 →[二段跳跨 x600-639 缺口]→ 柱顶 x672-703
→[落地板东行]→[梯 x840-855 顶头 fg22 翻上]→ y464 层 →[x1118-1126 起跳二段越柱 x1152-1167]→ y432 层
→[梯 x1448-1463 按 Down 下穿]→ y528 平台 →[西缘掉落]→ goal 地板 → x1443 命中。

**🔴 一个自打脸的发现（可能推翻上一节的部分结论）**：我的脱困器跳模式此前 `doubleAt=0`＝**从不二段**，
只有 23px，24-46px 的障碍**一律过不去**。本关的越柱正是靠改成二段（46px）才成功。
⇒ **上一节 L1/L4 的「几何不可达」结论必须回头复核**——它们至少部分可能是这个控制器 bug 造成的假阴性，
而非地形使然。（三关同构不可达那条「存在未识别通用机制」的推断，也因此要降级为待复核。）

**另两条新钉死的机制**：① **贴墙起跳 probeVault 返 type5 会禁二段**——x1142（距墙 10px）起跳只有 23px 且
零漂移，退到 x1118-1126（离墙≥26px）才拿到二段+漂移（审计旧记「离墙≥26px」在此获得独立复现）；
② 跳跃**落地瞬间受击(fg5) 会吞掉 jumpSeq 的 landed 信号** → 关键节点必须用位置**锁存**判据
（`walkTo` 在目标达成后把玩家带回头的同类 bug 本轮出现三次）。

**🔴 诚实链未通（如实）**：沿途 t5 炮台发 type16 抛射（**3 点重击**）。路径上的 t5@(1332,432) hp1 本可一枪清掉，
但与玩家**异层**（dy=32）——game2 按姿态选平/蹲/上/下射，本控制器只会平射，故打不到，在 y432/y528 段被磨死
（最好成绩：满血进高层，F586-656 间归零）。血量拾取 t7 已在起作用（实测回满过一次）。
**下一步＝给战斗层加异层射击（按 dy 选上/下射姿态）或走位规避**；这是把 16 从 godmode 变成可落地夹具的唯一缺口。

### 本 session 收尾（2026-08-16）：诚实链推进 ~260px 至 goal 地板；**射击姿态**机制钉死

承接上一节（关卡0 godmode 已达 16）。本轮攻诚实链，从「死在 x1094」推进到
**稳定抵达 goal 地板 x1342-1356**，距触发点 x1443 差 ~90px 血耗尽（final=18）。三条使之成立的发现：

**⭐ 射击姿态决定弹道高度（此前一直只会平射，是诚实链打不动的直接原因）**：
`handleInputFire` 按当前动作组选 `fireSlot` —— fg0→1（站射，平飞）／fg2→2（**蹲射**，低弹道）／
fg25→3（斜下射 velY=+12）／**`inputAction==ClimbUp` 且着地→0（垂直上射 velY=-12）**。
注意上射不是按 Fire 触发的：`handleInputUp` 在「无梯可抓、无开关可消费」时会**落到 handleInputFire**，
此时 inputAction 仍是 ClimbUp → fireSlot=0。
实测代价：站射子弹 box[T-2,B3] 落在 y≈posY-26，而 t5 炮台 box[T-18,B0] 只占 posY-18..posY
→ **子弹从其头顶 5-8px 飞过**，同层连打十余次 hp1 岿然不动。矮目标（boxTop > -24）必须先蹲再打。

**⭐ 补给是诚实链的一部分**：关卡0 在 x1172/1222/1296 各放一个 t7 回血物，主动绕去拾取实测能从 4 血回到 9。
**⭐ 血低时禁战斗全速冲刺** 优于停下交战——每次受击硬直都在延长暴露。

**🔴 剩余卡点**：y392 层 x1406 处有个 8px 台阶，玩家贴着它（2px）起跳 → `probeVault` 返 type5
→ **禁二段且零漂移** → 原地磨，连掉 6 血。（同一机制本轮第三次咬人，见上节 x1142。）
试过在脱困器里加「卡久了先后退再跳」，**反而把已跑通的 godmode 链弄回归**（卡在 x470）——已回退，
教训：给通用脱困器加启发式会破坏已调好的段，宁可在**具体 phase** 里就地处理。
下一步＝解决 x1406（拉开 ≥26px 再跳，或改走 y432 层绕过 y392），预计即可打通诚实链并落地夹具。

### ⭐⭐⭐ 收官（2026-08-16）：**game2 关卡0 完整通关夹具落地**，`pnpm verify` 9 → 10

`regress/game2-beat-level0.txt` —— **game2 首次覆盖 LevelClear(16)**（此前 game2 只对拍过 LevelFailed(18)）。
**诚实链**（不锁血、不禁战斗），四层验证全过：

| 层 | 结果 |
|---|---|
| ① 录制自检 | `statesSeen=[1,2,3,4,10,16,20,22] finalState=16`，709 keyframes |
| ② 独立重放（子进程＋真适配器） | 同样达 [10,16] ✅ |
| ③ oracle 逐 op 对拍 | **89405 条绘制调用跨引擎逐字节一致** ✅ |
| ④ 覆盖断言 + 变异双证 | 7 条断言全中；注入 `elapsedSeconds+1` → **本夹具红、`game2-level` 仍绿** → 还原回绿 |

④ 的双证是关键：它证明本夹具带来了**既有覆盖够不到的新信息量**（结算屏耗时 `00:41` 由虚拟时钟驱动，
顺带把此前的时钟修复也锁进了回归网）。

**通关链**（scene0 sub9 → `showResult(true)`，LevelScene:395，**无守卫**）：
出生(194,608) →[梯 x560]→ y528 平台 →[二段跳跨 x600-639 缺口]→ 柱顶 →[梯 x840-855 顶头 fg22 翻上]
→ y464 层 →[离墙≥26px 二段越柱 x1152-1167]→ y432 层 →[**贴墙 vault**(fg17→fg35) 上 y392]
→[梯 x1448-1463 按 Down 下穿]→ y528 →[西缘掉落]→ goal 地板 → x1443 命中。

**诚实生存的四条要点**（缺一不可，均实测）：① 矮目标必须**蹲射**（站射子弹 y≈posY-26，t5 炮台 box T-18 打不到）；
② 主动拾取 t7 回血（关卡0 在 x1172/1222/1296）；③ 血低时**禁战斗全速冲刺**优于停下交战；
④ 挡在 goal 前的 **t11**（hp10、box 宽 64px 会钉住 posX、且会对射）必须用**手雷**——平射对磨必输
（实测到达时仅 5 血，被磨死在 x1374，距触发点差 69px；换手雷后血剩 2 通关）。

**两条反直觉的机制**（都曾让我把路走死）：
- **vault 要贴墙、二段跳要离墙 ≥26px，条件相反**。y432→y392 那段原版靠**贴墙 vault**（probeVault type2/3
  把玩家抛上 y387）；我一度加了「后退 26px 再二段跳」，两头落空、把已跑通的链弄回归。**已删除并注释勿再加**。
- **卡住判据必须容忍 ±8px 抖动**：受击(fg5/6)会把玩家在 x1398↔1406 之间推来推去，用「位置严格相等」
  会让脱困计数不断归零 → vault 迟迟不触发 → 在原地被磨掉 6 血。改判据后这 6 血凭空省出来，
  是诚实链能通的直接原因之一。

## 残余风险（诚实标注）

1. **字体度量**：oracle 与 port **都不是**真机字模。差分只能豁免该处，**无法判定谁对**。
   这是真机字模缺失的固有限制，不是工程可解的。
2. **音色**：oracle 只到「调用了哪个音效/曲目」，**音色不可判** —— 仍需人耳。
3. **音频触发时序**：因 Sound/Player 状态永驻，第一次之后的播放判定与真机有别 →
   **oracle 不能担保音效触发序列**（可担保「游戏在哪一帧请求了播放」这一层意图）。
4. **未覆盖路径**：审计只保证「被调用的 API」正确；覆盖面由 scenario 决定（任务 G）。
5. **原计划的「FreeJ2ME 像素交叉体检」未做**，须如实标注。理由：(a) `freej2me-lr` 的抓帧
   是对自由运行墙钟线程的**非确定性采样**（实测同输入两次跑，连去重后的规范序列长度都不同：
   13 帧 vs 14 帧），本身不构成稳定参照；(b) 它只能给**最终像素**，而 oracle 产出的是
   **绘制调用**，两者要对比需先把 op 渲染成像素——等于再造一个渲染器，那个渲染器又需要被验证。
   **本文改用「状态时间线与 TS port 独立吻合」作为替代佐证**（见上节）。若将来要更强的独立性，
   可考虑给 FreeJ2ME 的 `PlatformGraphics` 打 javaagent 插桩取其 op 流（机制已验证可行，
   见调研记录），与本 shim 的 op 流对拍——那才是真正同层的交叉验证。

## 复核方式（任何人可重跑）

```bash
cd packages/jvm-oracle
./run.sh 1          # 达 state=10、3 次运行逐帧逐字节一致
# 危险区 API 实测取值：
java --patch-module java.base=out/.respatch1 --add-opens java.base/res=ALL-UNNAMED \
     -Djava.awt.headless=true -Doracle.width=176 -Doracle.height=208 \
     -cp out:../../reverse/game1/1-jar-unpacked harness.Audit 1
```

`harness/Audit.java` 会 dump：Canvas 尺寸、全部 Image 的解码尺寸（**0 个为零**才算忠实）、
Font 编造值、RMS 存档字节。`Image.instances` 登记表是**纯观测**——加入前后
`traceHash` 不变（game1 `2e55301e6ae2` / game2 `17f1fb27ef52`）已验证。
