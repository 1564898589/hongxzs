# NPC 分层与人物档案改造 · 审计 + 方案（待确认）

> 状态：方案稿，**尚未修改任何代码**。确认后再实施。
> 范围：① 人物档案界面去全局总数；② 抽象席位层 + 活跃具名池 + 按需确定性生成 + 回收降级。

## 一、审计位置（现行代码，index.html 行号为当前未提交版）

### 1. 界面上的全局人数（出戏来源）
| 位置 | 现状文案 | 数据口径 |
|---|---|---|
| `worldArc.screenHtml()` L170387 | `世界档案` 副标题「已建档人物 {pc} · 报道 {nc}」 | `pc = Object.keys(A.people).length`（含在职/退休/已故/历史/外国全部建档人物，约 400+） |
| `worldArc.peopleTab()` L170290 | `共 {res.total} 人 … 条已建档人物记录` | `res.total` 来自 `search()` L169900 遍历整个 `A.people` |
| `dossierScreenHtml()` L71157 | `同层级干部名录 · {world.length} 人可见` | `world = G.world.npcs.filter(...).slice(0,24)`，最多 24，但口径是全局 `npcs` 过滤 |
| `dossierScreenHtml()` L71154 | `身边人关系 {relN} 人` | 局部（身边人），合理，保留 |
| `worldArc.rosterTab()` L170230 | 不显总数，按岗位列 10 行 | 但 `rosterOffices()` L170205 对每个岗位现场 `makePerson` 生成 `registry:` 临时对象，点开才建档（已有"按需生成"先例） |

### 2. NPC 存储 / 生成 / 归档入口
| 环节 | 位置 | 说明 |
|---|---|---|
| 开局建世界 | `buildWorld` L48144 | 6 层级按 `W_TIER_QUOTA`（town 12 / county 16 / city 12 / prov 18 / nation 13 / state 28）≈ 99 人 |
| 外省班子 | `addProvincialRoster` L48130 | 每省 3 人 × 31 省 = 93 人（`provK` 标记） |
| 身边人 | `makeClosePeople` L48045 | 上级/纪委/对手/同僚/下属/办事的人 |
| 固定人名 | `placeFixedNames` L48181 | 反派 + 7 个固定名，写进存档 |
| 年度推进 | `yearEnd` → `yearTick` L50130 起 | 遍历全部 npcs：健康/退休/死亡/升迁；`npcGovernTick`；`fillWorldVacancies` L50520；`reconcileChiefSeats`；`closeCircleFlush`；`archiveDeadNpcs` L50485；`fadeBondsYear`；`peerTakeYear` |
| 年度补员 | `fillWorldVacancies` L50520 | `standingSeats()` L50424 补空位 + `cohortHire` L50469（每年至多 2 名年轻干部）+ 各层级补到配额 |
| 月度推进 | `livingTickMonthWorld` L49454 | 过滤全部 active npcs 做健康衰减、随机结盟/结仇；`schemesTick/secretTick/exposeTick/investigateTick/graveTick/agendaLedgerTick/npcCallTick`；`hxNpcActTick` L95492、`hxFactionQuarterTick` |
| 席位自愈 | `reconcileCivicSeats` L46657 | 每月（`U.tickMonth` L187706、`advanceMonth` 后 L37471）与跨年核对 `G.juris.{prov,city,county,town}` 主官 `chiefId`、`leadership`、身边人 |
| 已故归档 | `archiveDeadNpcs` L50485 | `npcs.length > 520` 时，离世满 8 年且非保护者压成 12 字段快照进 `G.world.deadArchive`（上限 1000/1200），`findNpc` L13573 透明回查 |
| 人物档案账本 | `world/archive.js` 内联块 | `syncAll` L169319 把每个 npc 同步进 `A.people`（`syncNpc` L168706）；`search` L169900 遍历 `A.people`；`G.worldArc` 为唯一人物档案账本 |
| 五级区划 | `HX.world`（`world/hx32.js` L132160 起，数据源 `src/v2/world.js`） | 32 省 → 277 市 → 2,244 县 → 29,226 乡镇 → 365,508 村；村由 `HX.world.villagesOf` L106594 按镇按需派生，不落 `G.juris`、不常驻 |
| `G.juris` 现状 | L42258 | 只有 `prov`（32 行含全国）、`city`（本省）、`county`（本市）、`town`（本县）四榜；乡村两级无席位账本 |
| 存档 | L74646-74647 | `SAVE_OMIT=["hxNpcGoals"]`；`SAVE_PACK_FIELDS` 含 `juris/world/worldArc` 等；`worldArc` 走 `packArc`（z:3 字符串池 + 定长数组） |

## 二、改造方案

### L0 抽象席位层（`G.civicSeats`，稀疏账本）
- 席位键：`s:<tier>:<regionCode>:<postIdx>`；`regionCode` 用 `HX.world` 的省/市/县/镇/村 id（如 `P06`、市/县/镇/村 id）。
- 只把「被访问 / 被事件绑定 / 被玩家交互 / 有变动」的席位写入账本：
  `{ seatKey, tier, code, post, termStart, holderRef?, vacant, agg:{probity, ability, risk}, assess, override?, pinned? }`
- 高层级（省/市/县/乡镇）沿用现有 `G.juris` 行 + `chiefId`；**不为 29,226 乡镇 / 365,508 村建对象行**，由参数 hash 派生；`G.juris` 不动，继续月度/跨年自愈。
- 基层只保留**聚合账**：按县/镇聚合的应配/在配/空缺/平均操守/风险指数，由 hash 派生 + 按年增量更新（分片 1/12）。
- 稀疏账本上限建议 2,000 条（超限按最旧未引用淘汰）。

### L1 活跃具名池（`G.world.npcs`，可配置上限）
- 新增 `G.world.npcCap`，**默认 600**（可配 300~1000；现 `archiveDeadNpcs` 520 阈值作下限参考）。
- 保护名单（不降级）：`close`、`fixed`、`villain`/`G.villainId`、`leadership`、`G.fam` 亲属、`G.npc.{boss,disc,rival,peers,staff}`、`G.rel` 有交情/好感/恩惠、`worldArc.watch`、`bonds/bondLog` 中连到保护人者、玩家同辖区/同单位现职、`holderRef` 指向的现职席位、`pinned`。
- 超限时对非保护、长期无互动者**降级冷归档** `G.world.coldArchive`：
  - 在职者先把席位写回 `G.civicSeats`（保留 `seatKey`、`termStart`、确定性种子），再从 `npcs` 移出；
  - 精简快照字段：`id,name,gender,tier,title,level,age,home,trait,probity,risk,status,alive,deadYear,place,jur,faction,seatKey,bio/posts 摘要`；
  - `G.rel` / `G.world.bonds` / `G.world.bondLog` / `G.fam` / `leadership` / 事件引用**保留 id 不删边**；
  - 冷归档上限建议 1,500 条，超限最旧淘汰。
- 访问恢复：`findNpc(id)` 依次查 活跃池 → `coldArchive` → `deadArchive` → `A.people`；`seat:` 派生 id 触发 `materializeNpc` 还原；`bondsOf`/`openPerson` 全链路透明。
- 字段口径不变：`age/health/persona/probity/risk/status/amb/hxGoalOf/mem/lifeEv/bio/posts`；不建第二本人账；`SAVE_OMIT=["hxNpcGoals"]`、LZW/HXZ2、IndexedDB 保持兼容。

### L2 按需确定性生成（`ensureSeatNpc` / `materializeNpc`）
- 种子：`strHash("seat|" + seatKey + "|" + termStart + "|" + G.seed)`；**同地同任期同人、异地不同人**。
- 姓名：按地区姓氏分布（优先 `HX.names`/`worldName` 地区姓池，缺失时按省 hash 选姓池 + 名池）。
- 属性：`persona/probity/risk/amb/health/edu/bg/home` 按职级分布（沿用 `makePerson` 同口径；乡镇/村偏年轻、基层出身、`level` 0-1）。
- 简履历：首次只合成 `bio/posts`（任期起点 + 上一站）；深度交互（`openPerson` / 事件绑定 / 写 `bond`/`mem`）时才补 `mem/lifeEv/hxGoalOf`，并标 `pinned`。
- `rosterOffices()` L170205 的 `registry:` 临时对象改走 `ensureSeatNpc`，点开即建档。

### L3 性能与 tick 边界
- `monthWorldTick` / `livingTickMonth` / `yearEnd` **只遍历活跃池（≤ cap）+ 稀疏席位账本（≤ 2,000）**；绝不遍历 29,226 乡镇 / 365,508 村。
- 基层健康/流动/考核走聚合账 + 分片桶 + 事件驱动（舆情/灾害/考核/信访命中才物化）。
- 不动 `yearEnd()` 内 `reconcileCivicSeats()` 的直接 return 语义与 1 月 `startNewYearMonth()` → `monthWorldTick(true)` 补齐流程；`simRunYears` / `fastForward` 正确。
- 淘汰顺序确定性（`seed + 年月 + 稳定排序`），保证同档重放一致。

### UI 口径改造
- 删除 `世界档案` 副标题「已建档人物 N」与人物档案「共 N 人」全局总数。
- 改为局部计数：
  - 人物档案 tab：无筛选时只显示标题「人物档案」；有筛选/搜索时显示「当前筛选 N 人」；
  - 世界档案副标题：只留「世界档案」或「本地区 N 人」；
  - 干部档案：`同层级干部名录 · 本辖区 N 人`（只计当前层级/辖区，不显全局）。

## 三、涉及文件 / 函数清单
- `index.html` 主脚本（L6552 起）：`makePerson` L13248、`findNpc` L13573、`worldName` L13230、`buildWorld` L48144、`addProvincialRoster` L48130、`standingSeats` L50424、`seatHolder` L50456、`fillWorldVacancies` L50520、`archiveDeadNpcs` L50485、`reconcileCivicSeats` L46657、`livingTickMonthWorld` L49454、`yearEnd` 尾部 L50130-50174、`dossierScreenHtml` L71054/71154/71157、`peopleCardHtml` L60742、`hxNpcActTick` L95492。
- `index.html` 内联 `<script data-build="world/archive.js">`（无独立 src 文件）：`syncNpc` L168706、`syncAll` L169319、`search` L169900、`rosterOffices` L170205、`peopleTab` L170262/170290、`screenHtml` L170387。
- 新增 `src/world/seats.js` + 内联 `<script data-build="world/seats.js">`（走 `_dev/sync-wts.mjs` PAIRS 同步）：`seatKeyOf`、`regionCodeOf`、`ensureSeatNpc`、`materializeNpc`、`coldArchiveTick`、`civicAggTick`。
- `_dev/sync-wts.mjs`：PAIRS 增加 `world/seats.js`。
- `src/world/hx32.js`：如需补充镇/村 code 查询（已有 `HX.world.locate/parentOf/villagesOf`）。
- 新增探针 `_dev/probe-npc-layers.mjs`；文档本文件。

## 四、风险点
1. **存档兼容**：旧档无 `G.civicSeats`/`coldArchive`/`npcCap`，需 ensure 兜底；新字段若进 `SAVE_PACK_FIELDS` 会走通用压缩（`packArc` 只特判 `worldArc`），必须测 LZW/HXZ2 往返与 300 年存档预算（< 6,000,000）。
2. **引用完整性**：`G.rel`/`bonds`/`bondLog`/`G.fam`/`G.npc.*`/`leadership`/事件/新闻里的 NPC id 不能失效；`archiveDeadNpcs` 现在会删 `G.rel` 和 `bonds`，冷归档**不能照搬**；`findNpc`/`bondsOf`/`openPerson`/`syncNpc` 全链路需回归。
3. **跨年/快进**：`yearEnd()` 的 `reconcileCivicSeats()` return 语义、1 月补齐、`simRunYears`/`fastForward` 不可漏月/重月；淘汰与派生必须确定性，否则存档哈希/一致性探针失败。
4. **性能/存档膨胀**：稀疏账本、`coldArchive`、聚合账若无上限会反噬存档预算；月度 tick 不得因 `ensureSeatNpc` 被误触发全量物化（调用点只限 UI/事件绑定/显式查询）。
5. **显示口径**：删除全局总数后，空态/搜索/筛选需局部计数；依赖 `res.total` 的既有探针/断言要同步检查。
6. **称谓**：新增基层岗位（乡镇/村）文案全架空共和制，沿用既有「村（社区）」「镇党委书记」等口径，不引入现实职衔/真名。
