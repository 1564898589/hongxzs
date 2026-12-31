# 国际与全球模拟设计（GLOBAL_SIMULATION_DESIGN）

> 基线代码：`index.html` @ `544c9e5`（1.0 审计批 5）。本文只描述当前真实实现的国际/全球层；国内层见 `WORLD_SIMULATION_ARCHITECTURE.md`，派系与选举见 `FACTION_AND_ELECTION_SYSTEM.md`，NPC 行为见 `NPC_AI_DESIGN.md`。
> 运行时实测：33 个国家（`HX.intlData.COUNTRIES.length=33`，`world/intl_ui.js` 注释「33 国」；`world/world_map.js` 注释写 34 国为旧注，以数据为准）、12 类外交行动（`HX.intl.ACTS`：visit/trade/invest/tech/energy/aid/mediate/sanction/unsanction/war/ceasefire/peace）、27 家境外交易所、198 家境外上市公司（`HX.globe.ensure(G)` 初始态）。

## 1. 模块与职责

| 模块（data-build） | 对外入口 | 职责 |
|---|---|---|
| `world/intl_data.js` | `HX.intlData`（CONTINENTS/TIERS/COUNTRIES/NAME_POOLS/NATURES/ORGS/WORLD_REST/OLD_BASE/FEUD） | 列国静态数据、世仇与组织底表 |
| `world/intl_sim.js` / `intl_sim2.js` / `intl_sim3.js` | `HX.intl.ensure/yearTick/canAct/act/onWorldEvent` | 列国状态机、年度演化、外交行动结算、世界事件回写 |
| `world/intl_model.js` | 列国年度/月度派生量 | 经济、军力、稳定、通胀、债务、外交倾向 |
| `world/intl_ui.js` / `intl_detail.js` / `intl_art.js` | `HX.intlUI` / 详情页 | 世界地图、列国卡片、对比表、国别详情三层 |
| `world/ext_art.js` / `world/policy.js` | `HX.extPol` | 对外政策路线、外部冲击、外事表态与预算挤压 |
| `world/warhome.js` | `HX.warHome` | 战争对本国后方/财政/民生的传导 |
| `world/globecon.js` | `HX.globe` | 境外交易所、境外公司、跨境资金流、境外持仓 |
| `world/histsim.js` | `HX.histsim` | 国家历史档案（11 页签）、编年压缩、全局检索 |

## 2. 列国状态模型（`G.intl`，`HX.intl.ensure`）

`I = ensure(G)` 顶层键：`v, seq, lastYear, sel, view, c, p, w, own, orgs, climate, climateHist, log, logSeq, chron, ui, last`。

- `I.c[countryId]` 每国字段：`rel`（对东澜关系 0–100）、`gdp`、`pop`、`mil`、`tech`、`stability`、`treaties{trade,invest,tech,energy}`、`sanction`、`sanctionBy`、`actYear`、`war`、`history`、`bloc`、`g`（增长）、`infl`、`debt`、`relHist`、`gdpHist`、`lean`、`lead`、`leadN`、`leadSince`、`lastElec`、`lastOffer`、`retY`、`incY`、`needAid`、`dcY`。
- `I.w`：世界态势（`tension` 等）；`I.own`：本国国际位（`prestige`、`tech`、`share` 等）；`I.orgs`：国际组织；`I.climate/climateHist`：气候演化与历史。

### 年度推进（`yearEnd` 内两次 `HX.intl.yearTick`，见 WORLD_SIMULATION_ARCHITECTURE 全序）

1. 列国经济/人口/军力/稳定/通胀/债务按各自模型演化；`lead` 更替与 `lastElec` 产生政权轮替；`rel` 受 `lean`、条约、制裁、战争、世仇 `FEUD` 牵引。
2. 生成/推进 `I.p`（外交事件/提案）与战争状态；`sanction/sanctionBy` 按条件维持或解除。
3. `onWorldEvent` 把国际事件写回国内（见 §4）。
4. `HX.warHome.yearTick`、`HX.extPol.yearTick`、`HX.globe.tick` 按各自频率读取列国状态，形成国内财政/民生/境外市场的下游账。

## 3. 玩家外交行动（`HX.intl.canAct/act`）

- 12 种行动统一走 `canAct(G,id,k)`：先过 `G.ended || playerCustody()` → `"这纸文件落不到你手里"`（批 6 统一），再判职级 `lvl(G) < m.lvl`、年内一次 `actYear[k]===G.year`、精力 `energy < m.energy`，最后按行动类型判门槛（如 visit 需 `rel≥35` 且非交战；trade/invest/tech/energy 需关系与无制裁；mediate 需双方 `rel≥40` 且开战满 1 年；sanction 需未制裁且非交战）。
- `act` 结算改变 `rel`、`treaties`、`sanction`、`prestige`、`tech`、`energy` 与日志，并触发 `HX.extPol.onIntlAct`、`HX.globe` 跨境资金与 `HX.intl` 事件队列。
- 界面上按钮禁用后缀取 `canAct(...).why`（现成字符串），在押时统一显示在押原因。

## 4. 双向传导

**国际 → 国内**（`onWorldEvent` + 年度 tick）：
- 战争/制裁/关系恶化 → `HX.warHome`（军费、后方压力）、`HX.extPol`（外事表态与预算挤压）、贸易与能源通道 → 国内 `economy/macro` 的出口、物价、GDP。
- 批 4 A/B 证据（探针 I1）：对某国关系/制裁状态改变后，国内 `gdpDiff −0.83%`、`expDiff −4.04%`、`clNet` 下降——国际变量真实进入国内宏观账，不是展示用装饰数。

**国内 → 国际**：
- 国内 `macro`（GDP、通胀、财政、科技）与 `HX.globe` 资金流回写 `I.own` 与相关国家 `rel/lean`；国内重大事件经 `HX.intl` 的 `onWorldEvent` 进入列国事件与 `I.log/chron`。
- 境外持仓（`HX.globe.hold`）并入玩家净资产（批 4），境外股价波动真实改变玩家财富。

## 5. 境外资本市场（`HX.globe`）

- 初始态：`ex` 27 家交易所、`firms` 198 家公司；`ensure(G)` 后字段含 `ex, firms, base, macro, flows, links, events, hold, trades, newsKeys, seq, eventsYear, ui, tickCount, world, history, stats, lastErr, _emitCap, tension`。
- 公司字段（实测首条）：`id,country,countryName,region,industry,sector,name,founder,founded,capital,initialFunds,employees,capacity,branches,factories,overseas,regions,products,ownership,status,stage,shares,freeSh,freeRatio,price,prevPx,ipoPx,eps,bvps,dps,payout,revenue,profit,assets,debt,equity,cash,rd,loans,risk,tech,exportShare,cycleBeta,listed,everListed,listYear,ex,halted,delistReason,age,lossStreak,winStreak,lowMonths,foreignOwn,stateStake,parent,subs,bars,ybars,hist,events,createdYear,closedYear,actions`。
- 月度 `HX.globe.tick`（按 `lastAbs`）：公司经营（营收/利润/现金/负债/研发/产能）→ 分红 `dps` → 价格 `price` 演化；批 4 修正：收益率 `ret` 扣除当月股息 `dyM = dps / max(0.1, price) / 12`，避免「价格收益 + 现金分红」双计；估值用 `ey = eps / price`。
- 生命周期：上市（IPO，`ipoPx/listYear/ex`）→ 增发/配股/拆股/回购（`shares/freeSh/price/actions` 勾稽）→ 停牌 `halted` → 退市（`delistReason`、`everListed`）→ 破产清算（`status/closedYear`），均写入 `events` 与公司 `hist`。
- 玩家接口：`buy/sell/find/holdings/instruments/firms/exchanges/macro/flows/history/chain`；持仓列表 `holdingList` 并入总资产与月结。
- 与国内股市：`HX.stock`（国内）与 `HX.globe`（境外）分账，互不覆盖；跨境资金经 `flows` 与 `I.own` 联动。

## 6. 对外政策、战争与历史档案

- `HX.extPol`：路线 `ROUTES`、`setRoute`、`shockScores` 外部冲击评分、`tickMonth/yearTick` 月度/年度推进、`applyBudgetSqueeze` 预算挤压、`meetStanceShift/optionTone` 会议表态倾向、`panelHtml/screenCardHtml/intlBarHtml/bodyHtml` 界面。
- `HX.warHome`：`ensure/yearTick/screenHtml/navHint/uiFilter`，战争期间的后方动员、财政与民生账。
- `HX.histsim`：`ensure/install/migrate/tick/simulate/apply/compressSaveText/decompressSaveText`；11 个页签（总览、年度全貌、大事记、财政债务、派系权力、人物履历、企业与股市、地区发展、军事国防、银行金融、档案检索）；`G.annalsArc` 分年代无损压缩归档，热表 ≤400 条，存档读写经 `compressSaveText/decompressSaveText` 往返一致。

## 7. 验证入口与证据

| 证据 | 位置/结果 |
|---|---|
| 长期模拟 1/5/10/30/50/100/200/300 年 × 多种子 | `_dev/v1.0-acceptance/`（本轮新建），输出 `_dev/v1.0-acceptance/out/` |
| 批 4 金融/境外市场回归 | `probe-globecon` ALL PASS、`probe-stock` 16/16、`_probe_bal` 22/22（含 B1/B2 基金联动、B3 申赎不刷钱） |
| 国际→国内传导 | `_probe_loops` I1（gdpDiff −0.83%、expDiff −4.04%、clNet 下降） |
| 批 5/6 不伤旧账 | `_probe_loops` 28/28、`_probe_bal` 22/22、`probe-copy-b6` 8/8 |
| 存读档 | `probe-migrate`、`probe-lifecycle-save`、长期模拟末段 `save/continueGame` 往返 |

## 8. 已知边界（不造假）

- 外国**普通社会人物**（非领导层 NPC）与外国**行政区划下钻**不在当前数据范围（对应 `IMPLEMENTATION_STATUS.md` R-NPC-03 / R-INTL-04），列国以国家级状态建模，不虚构未实现的下层实体。
- 国际组织 `I.orgs` 以影响系数参与列国倾向与事件，不模拟完整议事程序。
- 境外公司按行业/国家模板生成，经营模型是聚合账（非逐笔订单），与国内 `HX.stock` 同口径可对账。
- 国际层不提供「玩家直接操纵外国政局」的入口；玩家影响只经 12 类外交行动、外事表态与跨境资本渠道。
