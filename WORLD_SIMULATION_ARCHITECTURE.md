# 世界模拟架构（WORLD_SIMULATION_ARCHITECTURE）

> 适用版本：`index.html` @ `544c9e5`（169,304 行，LF，单页 74 个内联 `<script data-build>` 模块）。
> 口径：本文只写代码里真实存在、可定位的结构；行号会随合并漂移，一律以函数名/模块名为锚点。
> 维护：架构变动（时间轴顺序、存档字段、模块边界、统一门禁）必须同步更新本文件。

## 1. 总体结构

游戏是**单文件、无构建依赖**的客户端模拟器：`index.html` 即全部逻辑与界面；`assets/`、`portraits/`、`audio/`、`music/` 为静态资源；`sw.js` 为离线缓存。
禁止运行 `_dev/build.mjs`（历史构建脚本，与当前单页结构不符）。

内联模块（`data-build` 名，按页面顺序）：

| 层 | 模块 |
|---|---|
| 核心/数据 | `v2/core.js`、`data/geo_base.js`、`world/intl_data.js`、`world/world_map.js`、`v2/names.js`、`v2/geo_elev.js`、`v2/geo.js`、`v2/world.js`、`data/scenes.js` |
| 世界/地区 | `world/ext_art.js`、`world/map.js`、`world/village.js`、`world/drill.js`、`world/transport.js`、`world/admin.js`、`world/dynamics.js`、`world/famtree.js`、`world/romance.js`、`world/npcmarr.js`、`world/diff.js`、`world/hx32.js`、`world/region.js`、`world/region_events.js`、`world/households.js`、`world/command.js`、`world/forecast.js`、`world/news.js`、`world/live.js`、`world/timeline.js`、`world/travel.js`、`world/visit.js`、`world/reach.js`、`world/talk.js` |
| 经济/财政/金融 | `economy/economy.js`（`HX.economy`）、`world/policy.js`（`HX.policy`）、`economy/macro.js`（`HX.macro`）、`world/bank.js`（`HX.bank`）、`world/stock.js`（`HX.stock`）、`world/estate.js`（`HX.estate`）、`world/globecon.js`、`world/items.js` |
| 政治/派系/会议 | `world/factions.js`（`HX.factions`）、`world/meet_exec.js`、`story/core.js`、`politics/policy_depth.js` |
| 国际/全球 | `world/intl_sim.js`、`world/intl_sim2.js`、`world/intl_sim3.js`、`world/intl.js`（`HX.intl`）、`world/intl_model.js`、`world/intl_ui.js`、`world/intl_detail.js`、`world/intl_art.js`、`world/globecon.js`、`world/histsim.js`、`world/archive.js` |
| 人物/叙事 | `story/content.js`、`story/events_lib.js`、`story/memoir.js`、`story/npc_life.js`、`story/dossier.js`、`story/marriage.js`、`story/voice.js`、`world/persona.js`、`world/dice.js`、`world/warhome.js` |
| 资产/牌桌 | `world/poker.js`、`world/poker-plus.js` |
| 表现/音频 | `ui/viz.js`、`ui/scenes.js`、`ui/portraits.js`、`world/music.js`、`world/musicdyn.js`、`world/ending_art.js` |

核心对象：全局 `G`（存档根）、`WORLD`（开局世界设定）、`root`/`window`（跨模块共享根）、`HX.*`（子系统命名空间）、`BAL`（数值平衡常量表）。

## 2. 时间体系

### 2.1 统一时钟与确定性随机
- 年月：`G.year`（1 起）、`G.month`（1–12）；`absYear()`、`absY(G)`、`ay()`、`ayG(G)`、`ymOf(G)`、`monthSeq()`、`curAbs(G)` 是各模块读时钟的统一入口。
- 月序号：`curAbs(G) = absYear()*12 + (month-1)`（`HX.stock`）；`HX.wealth.stepMarket` 的 `toAbs` 与 `HX.stock.lastAbs` 存在固定月基数偏移，批4 起以 `offS = S.lastAbs - toAbs` 归一再比较，禁止各自另起一套时间。
- 随机：世界层以 `G.seed` + 字符串标签哈希派生（`strHash`/`hash01`/`rngFrom`/`mulberry32`/`mkRng`/`new RNG`），同种子同标签结果可复现；跨模块不得共用隐式全局随机流。探针/长跑依赖这一确定性做 A/B 对照。

### 2.2 月推进 `advanceMonth()`（`v2/core` 主循环）
顺序（节选真实调用）：
1. 月末收口：`noteMissedCalendar()`、`cpgMonthEnd()`、`caseMonthEnd()`、`paceMonthTally()`、`politicalTickMonth()`、`HX.viz.recordTrend(G)`、快照 `G.prevSnap`。
2. `G.month++`；若 `>12` 则 `G.month=1; G.year++; G.age++` → **跨年分支**：`livingTickYear()` → `HX.wealth.monthTick(G)` → `HX.stock.tick(G)` → `HX.familyBiz.monthTick(G)` → `yearEnd()` → 月结复盘 → 直接返回（不跑本月其余流程）。
3. 普通月：`startOfMonth()` → `inspectMonthTick()` → `HX.chain.tick()` → `HX.live.monthTick(G)` → `HX.news.monthTick(G)` → `livingTickMonth()` → 月结复盘 → `save(); render();`。

`startOfMonth()` 内固定顺序（保证脏数据先夹回合法区间）：
- `HX.items.eraYearTick` → `worldGate()`（整档体检/夹取）→ `playerBondReview()`（关系名分月结）→ `initSched()` → `projGateFlush()`；
- 主线/专项/查办/工程：`checkHighLevelPurgeTrigger`、`checkFourCase*`、`checkRehabPool`、`checkCampaigns`、`checkCases`、`hxFacTick`；
- 辖区/家庭/项目/预算等月结：`HX.roadPlan/zoneNeed/hhChain/migLedger/infoGate/intGroups/facGrid/pubQuota/buildPull/hhDetail/followLife/extPol/arcLight/multiVoice/toneShow/budgetMix/pension/xChain/labFactor` 各自 `tickMonth`，`HX.admin.tick`；
- 精力/健康/病倒阀：按 `BAL.energy*`、`BAL.hpWear*`、`BAL.hpRecover*` 结算；健康 <20 触发两年一次的病倒住院；
- 地方态势自然漂移：`BAL.drift`（信访/口碑等带联动修正）。

### 2.3 年推进 `yearEnd()`（年度结算总闸）
真实顺序（`yearEnd` 函数体）：
1. `politicalProfileYear()` → `ensureProjects()` → `resolveFacts()` → `annualFinance()`。
2. **国际先于国内经济**：`HX.intl.yearTick(G, reports)` → `HX.warHome.yearTick` → `HX.extPol.yearTick` → `HX.dyn.contractTick` → `HX.regEv.yearTick` → `economyYearTick(reports)`（`HX.economy.tickYear` + `tickFiscal` + `HX.macro.yearTick`）→ `HX.dyn.yearTick`。
3. 政治结构：`hxFactionDriftTick(reports)` → `HX.factions.tick(G, reports)` → `rankUpdate(reports)` → `settleHandovers()` → `HX.policy.tick(G, reports)`；每 `BAL.termEvery` 年 `doTermChange/stateTermChange/pushTermGazette` + `HX.policy.termHook`。
4. 时代政策与扰动：`congressTick(reports)` → `yearFlowTrigger()` → `worldPerturb()` → `memFadeTick()` → `npcLifeTick()` → `talentPerturb(reports)` → `exitNotice(reports)` → `headlineYearNote` → `famYearNote`。
5. 考核与文书：`computeAppraisal()` → `planDecision(appr)` → 生成 `apprDoc/dutyDoc/talkDoc/deptDoc/invDoc/sumDoc/noticeDoc` → `G.queue.push({yearReport...})` → `playStyleTick()` → `topPowerTick()` → `echoTickYear()` → `crYearTick()`。
6. 年尾：`HX.termQuest.tickYear` → `hxAnnalsYear(reports)` → `HX.intl.yearTick`（第二次，按设计用于年尾国际演变/新闻同步）→ `HX.hh.yearTick` → `HX.live.tick` → `HX.items.eraYearTick` → `HX.news.tick` → `HX.globe.tick(G)` → `HX.histsim.tick` → `save(); render();`。

### 2.4 更新频率约定
| 频率 | 系统 |
|---|---|
| 每月 | 玩家行动/日程/查办/专项/工程/项目/预算/家庭/辖区/家庭产业/工资月供/股票逐月行情/牌桌风险累计 |
| 每年 | 国际与宏观、企业与财政、政策执行与评价、派系漂移与博弈、名次考核、任期换届、记忆衰减、NPC 人生、年报文书、全球市场年度财报、历史模拟 |
| 特殊时点 | 会议/大会选举（`startElection`、`openMeeting`/`meetElectVote`）、换届、重大事件链、司法阶段 |

## 3. 状态与存档
- 存档根 `G`；默认字段表 `SAVE_DEFAULTS`；`save()`/`continueGame()`/`slotScreenHtml` 负责三档存读、导出、删除、另存。
- 旧档迁移：读档时按 `SAVE_DEFAULTS` 补全缺省字段并做形状检查（`probe-audit-b1` 的 `debugCheckSaveMigration` 即验此项）；批5 新增字段（`G.pokerHeatM`、`elect.st.units[].npcId/speakGain/speakBy`、`anc.crimeCase`）均为可选缺省，旧档读入不报错。
- 体积控制：`worldArc`、`statusHistory`、`lifeEv` 等长历史采用字符串池/定长数组/压缩归档；长期模拟需复核 30/100/300 年存档字符数与读回一致性（见 BUG-019 与 `LONG_TERM_SIMULATION_REPORT`）。
- 红线：测试输出必须隔离（`_dev/v1.0-acceptance/`），不得覆盖 `_dev/v1.0-audit/14_*.json` 等既有证据；不得把测试数据写进正式存档键。

## 4. 统一权限与在押门禁
- `playerCustody()`：`G.flags.crimeCase` 存在且 `stage !== "final"` 时为真（刑事强制措施/审判期间）。
- 正式权力统一口径：`actionGate()`、`canDo/perform`、`planDecision`、`stallTick`、`HX.policy.canOp/act`、`HX.macro.canAddLead/canAdvancePromote`、`HX.intl.canAct`、`startScheme`、`interact`、`openMeeting` 等均先查 `G.ended || playerCustody()`；拦截提示复用既有串「这纸文件落不到你手里」。
- 管辖权限：`formalPowerWhy` 统一判定（职级/层级/辖区 `jurisNow()`），`suppress`/`frame`/`appoint` 等不得越级越辖区。
- 传承去污染：`succeedWith`/`takeOverNonFamily` 归档前代 `crimeCase` 到 `anc.crimeCase` 并清除 `G.flags.crimeCase`，接棒人不继承在押状态。
- 属地：`playerProv(G)` 优先 `G.place2.prov` 再回落 `WORLD.province`；政策与招商落点均走同一口径。

## 5. 系统联动主链（数据流）
```
国际(HX.intl) ──computeClimate/partnerWeight──▶ 各省外向度/出口/物价/订单
      ▲                                             │
      │ onWorldEvent（国内政策/事件/战争）            ▼
国内事件/政策 ──▶ 经济(HX.economy: 企业/就业/税/GDP) ──▶ 省财政(HX.macro/政策)
      │                     │                              │
      ▼                     ▼                              ▼
名次考核 rankUpdate ◀── 企业兴衰(HX.dyn/regEv)      财政支出/预算/项目
      │
      ├──▶ 派系漂移/博弈(HX.factions) ──▶ 大会/补选/正职选举(meet/elect) ──▶ 人事落座/关系/记忆/邸报
      │
玩家资产：HX.wealth(现金/存款/基金/理财/贷款) ⇄ HX.bank / HX.estate / HX.stock(国内股市) / HX.globe(境外市场)
      ▲
牌桌(HX.poker/poker-plus)：筹码与净资产并表、社交反馈、纪律风险累计
家庭/家族产业/传承(HX.succession/HX.familyBiz)：跨代折算关系与门生，案底不遗传
```

## 6. 事件、记忆与历史留痕
- 事件池 `EVENTS`（`data/scenes.js`/`story/events_lib.js`）+ 事件链 `HX.chain`；事件入 `G.queue` 以卡片呈现，选择结果写 `G.facts`/属性/关系/日志。
- 人物记忆 `remember(npc, text, cls)` + `MEM_META` 分类，年末 `memFadeTick()` 衰减（重大旧账不衰减）；记忆参与后续行为（如 `hasGriev`、选举/会议/谈话/牌桌）。
- 历史留痕：`pushLog`（近况）、`hxAnnalsLine/hxAnnalsYear`（编年史）、`HX.news`（新闻中心/永久档案）、`G.worldArc`（世界档案：人物/新闻/国家历史）、`lifeEv`（人物生平）、`G.history`（玩家履历）、`D.ancestors`（家族先代）。
- 一致性原则：新闻/记忆/历史必须来自同一结算数据；不允许「报道了但世界没变」或「世界变了但无记录」。

## 7. 质量门禁与验证工具
- 运行期体检：`worldGate()` 每月夹取非法值；`worldPerturb()` 年度扰动；`BAL` 集中数值常量。
- 探针驱动：`node _dev/cdp.mjs <probe.mjs>`，headless Chrome CDP，`HX_BASE` 切页，探针只打 `FAIL` 与 `SUMMARY`，证据写 JSON；`simSandbox(fn)` 在隔离深拷贝上跑用例，不污染主档。
- 既有回归入口：`_dev/_probe_loops.mjs`（28 项，晋升/大会/政策/国际/牌桌/传承）、`_dev/_probe_bal.mjs`（22 项，金融/股市/房产/家族产业/在押）、`probe-stock/globecon/bank/loan118/integ-bank/p2-familybiz/poker/poker-plus/meet/audit-b1..b3/succession/pace-default/decisiondesk`。
- 长期验收：见 `_dev/v1.0-acceptance/`（隔离输出）与 `LONG_TERM_SIMULATION_REPORT.md`。

## 8. 已知边界与约定
- 游戏以 `index.html` 为准；`_dev/build.mjs` 禁用；并行会话文件（工作区未提交改动、`_dev/接管进度.md`、`lifecycle-evidence/*`、`v1.0-audit/14_*.json`）不得覆盖或误 stage。
- 合并 `index.html` 必须以真实共同基线（当前为 `08d272f`）做三方合并，并核对批4/批5标记（`stkbuyout`、`electUnitRelShift`、`pokerHeatM` 等），因为 `12fc0a8` 曾基于旧工作树把批4改动回退。
- 未覆盖/不伪造：外国普通社会人物、外国行政区划下钻不在当前数据范围（见 `GLOBAL_SIMULATION_DESIGN.md` 边界节）；界面文案/专名改动需先过待批清单。
