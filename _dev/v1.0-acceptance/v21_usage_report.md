# V21-2 功能使用率统计与情境引导 · 实测报告

> 基线 `6c397a6`（V21-1b）；探针 `_dev/v1.0-acceptance/probe-v21-usage.mjs`、`probe-v21-guide.mjs`；数据 `out/v21_usage.json`、`out/v21_guide.json`。

## 1. 做了什么

**A. 内部使用统计 `G.devUse`（只记录，不入任何界面）**

| 字段 | 含义 |
|---|---|
| `items[key].disc` | 首次发现：导航/入口第一次渲染到屏幕（`nbBtn` 渲染时写入，不打开界面） |
| `items[key].first` | 首次使用：`{y 绝对年, m 月, age 年龄, rk 职级, t 阶段名}` |
| `items[key].n` | 使用次数（每次进入界面/入口 +1） |
| `items[key].fx` | 使用后是否真实影响：同一月离开该功能时，核心数值/功能状态（钱、职级、信任、政绩、能力、廉洁、声望、人脉、精力、项目/隐患/已结/人脉/履历/日志数、地方经济/财政/民生、经济页签、新闻页签与阅读）与进入时不同，记 +1 |
| `items[key].from` / `last` | 从哪个入口/界面来、最近一次使用时间 |
| `items[key].jumps` | 由情境引导 chip 点开该入口的次数 |
| `G.devUse.jumps` | 最近 80 次界面间跳转（`{f 从, t 到, c 引导上下文, y, m}`） |

- 接入点：`openScreen` / `closeScreen` / `openBudget` / `openMeetingPicker` / `openPerson`（进入/离开统一走 `devUseEnter`、`devUseFxFlush`）；`nbBtn` 渲染即记首次发现。
- 键名：`scr:<界面名>`（32 个入口）、`entry:person`（人物卡）、`entry:announce` / `entry:termQuest` / `entry:succession`（非界面入口）。
- 旧档无 `devUse` 时按需创建，不改存档结构；`probe-v21-guide` 验证 `grabSaveText(G)` 可回读 `devUse`。
- 未渲染进任何界面（`probe-v21-guide` 检查页面文本不含 `devUse/使用次数/首次发现/首次使用`）。

**B. 情境引导（既有界面入口，不新增功能、不强制弹窗）** — `devGuideHtml()` 复用 `.mini-btn`/`.stat-help`，点击先 `devGuideHit()` 记跳转再执行原入口：

| 情境 | 位置 | 入口 |
|---|---|---|
| 关系变化 | 人物卡「关系怎么变的」、人物关系面板「近期关系变化」 | 看关系网 / 派系格局 / 登门拜访 |
| 企业报告 | 经济企业屏概览下方 | 企业名录 / 个人财务 / 证券账户 / 全国地图 / 新闻中心 |
| 金融月结 | 主屏「上月收束」月结复盘卡 | 个人财务 / 证券账户 / 房与车 / 家族产业 |
| 干部管理 | 干部档案屏 | 政务运行 / 派系格局 / 拜访 / 中央领导 / 新闻中心 |
| 重要新闻 | 新闻中心屏正文下方 | 经济企业 / 全国地图 / 国际世界 / 现场直播 / 运行总览 |

## 2. 5 档打法使用矩阵（各 8 年，simSandbox + 逐界面打开并做屏内动作）

| 档位 | 种子/出身 | 发现 | 使用 | 生效 fx | 用一次 | 持续(≥8) | 引导点开 | 跳转记录 | 终局职级 |
|---|---|---|---|---|---|---|---|---|---|
| 只关注晋升 promotion | 777001/county | 33 | 7 | 1 | 0 | 7 | 4 | 32 | r2 |
| 经济经营 economy | 4242/farmer | 32 | 10 | 1 | 0 | 10 | 4 | 32 | r3 |
| 人物关系 relations | 8888/student | 33 | 8 | 0 | 0 | 8 | 2 | 16 | r3 |
| 政治斗争 politics | 777001/county | 33 | 9 | 0 | 0 | 9 | 6 | 48 | r2 |
| 探索全功能 explorer | 777001/county | 33 | 32 | 2 | 0 | 32 | 30 | 80 | r2 |

- 分类口径：未出现在 `items` = 完全没发现；有 `disc` 且 `n=0` = 发现不用；`n=1` = 用一次放弃；`2≤n<8` = 偶尔用；`n≥8` = 持续用。8 年里各档每年点一次，故所用入口均落「持续用」。
- `fx` 只统计「同月离开时核心状态/功能状态真变了」：探针只在屏内做两类真实动作（政务运行 `simAdminDrive`、经济页切到企业名录），其余界面只开不操作，故 `fx=0` 是如实结果，不代表功能无效。
- 每档 `first` 记录在 2001 年 / 乡镇或县市级（开局次年首次点开），阶段与职级随 `first.t/rk` 落库。

## 3. 引导与统计探针 `probe-v21-guide` 9/9

- discover.nav：首屏导航渲染即记 32 个入口（`scr:bank` 已发现未用 `n=0`）。
- guide.econ / cadre / news / fin / rel：五处情境引导行均渲染，chip 数 5/5/5/4/3。
- guide.click：干部档案里点「派系格局」→ `G.screen=factions`，`jumps+1`、目标 `n+1`、上下文 `cadre`、来源 `scr:dossier`。
- usage.noUiLeak：页面文本无统计字段、无 JS 报错。
- usage.save：存档序列化含 `devUse`。

## 4. 回归（补丁版干净 blob 预览）

probe-pace-default 4/4、probe-decisiondesk 18/18、`_probe_loops` 28/28、probe-copy-b6 8/8、probe-accept-ui 6/6、probe-v21-guide 9/9、probe-v21-usage 5/5、probe-v21-stops 3/3（881/1203/1286 不变）、probe-v21-batch 冒烟正常。

## 5. 备注

- 未升版本、未推送；待 V21-3/V21-4/V21-5 完成后统一升版本/公告/CHANGELOG/sw.js。
- `G.devUse` 随存档增长约 3–4KB（8 年 33 项），可接受。
