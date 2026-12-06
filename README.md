# 星尘测绘 · Stardrift Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/chenzui9577/stardrift-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/chenzui9577/stardrift-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

一款离线太空探索游戏。你是深空测绘船「拾星号」的船长，在一片程序生成的星区里跃迁航行：
扫描恒星系、逐颗测绘行星、回收数据核心与远古遗迹，集齐三块信标碎片，点亮归航之门——
然后在燃料与船体耗尽之前，活着回家。

*A complete offline space-exploration game in the browser: warp between procedurally
generated star systems, fly each one, time your scans, recover data cores and ancient beacon
fragments, and bring your survey ship home.*

## 玩法

- **星图跃迁**：在测绘图上点选恒星系，虚线航线标好了每跳的燃料消耗；金环代表星系已测绘完毕。
- **星系飞行**：惯性手感 + 阻尼，Shift 推进（耗燃料），别一头撞进行星大气层，也别去恒星日冕里取暖。
- **时机扫描**：靠近行星按 E 开始扫描，扫过绿区时再按一次 E 触发精密扫描，收益 +50%。
- **发现与日志**：数据核心、燃料晶矿、远古遗迹、漂流残骸、磁层陷阱……每次发现都会写进船长日志（带星历日期）。
- **随机事件**：太阳风暴、漂流信标、信标回声——跃迁出口永远有点惊喜。
- **结局与评级**：集齐碎片激活归航之门通关；船体归零或燃料耗尽漂流也会结算，按 S / A / B / C 评级，最佳成绩本地保存。

## 操作

| 按键 | 作用 |
| --- | --- |
| W A S D / 方向键 | 飞行 |
| Shift / 空格 | 推进（耗燃料） |
| E | 扫描 / 交互（绿区再按一次 = 精密扫描） |
| M | 打开星图 / 返回飞行 |
| P | 暂停 |
| R | 结算页重开一局 |
| 鼠标 | 星图点选目的地 |

## 运行

纯静态、零网络请求。用任意静态服务器打开 `game/` 即可，或在本仓库根目录：

```sh
node serve.ts        # 然后打开 http://localhost:8080
```

音效全部由 WebAudio 现场合成，没有任何外部音频、图片、字体或脚本文件。

## 结构

- `game/` — 游戏本体（`index.html` + `src/` 下的模块：星区生成、星图、飞行、渲染、日志、音效）
- `screenshots/` — 实机截图（飞行、星图、扫描、结算）
- `main.ts` — 参赛打包程序：把 `game/` 与 `screenshots/` 写入输出目录并生成 `dossier.json`
- `vendor/makefun-game.ts` — make.fun 官方 vendored 库（原样保留）

## 许可

MIT

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
