# NPC 人工智能与自主人生设计（NPC_AI_DESIGN）

> 适用版本：`index.html` @ `544c9e5`。锚点以函数名/字段名为准；所有结论均对应真实代码路径。
> 目标：NPC 不是静态人物卡，而是有独立人格、利益、目标、记忆、关系与自主行为的模拟主体；世界不因玩家不操作而停转。

## 1. 人物模型（真实字段）

| 类别 | 字段 / 来源 | 说明 |
|---|---|---|
| 身份 | `id`、`name`、`gender`、`age`、`birth`、`tier`（town/county/city/prov/nation/state）、`title`、`level`、`place`、`jur`、`terms[]`、`history`、`lifeEv[]` | 永久 ID；`terms` 记任职履历；`jur/place` 随调任/落座同步 |
| 状态 | `status`：`active` / `transfer` / `left` / `retire` / `investigate` / `removed` / `convicted` / `jailed` / `released` / `dead`；`alive` | 统一「在岗」口径为 `active`；`npcAtTitle`、`seatHolder`、`openMeeting` 的 `seated`、`nomSeats` 的 `byWid`、`echoLiveCast`、`buildLeadership` 等均只认 `active`（批1 修复 BUG-004~009） |
| 人格 | `persona{ amb, guile, warm, risk }`、`probity`、`toneBias`、`trait`、`villain`、`fixed`、`hist`、`close`、`closeTag`（`boss/disc/rival/peer/staff`） | 不同人格走不同行为评分与文本语域 |
| 派系 | `faction`（五派 `dev/stab/live/eco/prag`）；读取统一走 `hxFacOf(n)` → `bondFac(n)`（无 `faction` 时用 `factionFor(n, RNG)` 按气质临时推断，**不写回**） | 详见 `FACTION_AND_ELECTION_SYSTEM.md` |
| 目标 | `hxGoalOf(n)`、`hxGoalConviction(n)`（信念倍率 `line/strike/promote/keep/survive/cover`） | 目标影响派系诉求权重、行动取向与会议站队 |
| 健康/能力 | `health`、`probity`、`skillOf`（牌技等） | 影响退休/死亡、晋升、牌桌表现 |
| 记忆 | `mem`（长期记忆条目 `{text, cls, ...}`）、`lifeEv`、`notes` | `remember(n, text, cls)` 写入；`MEM_META` 定义类别（`good`/`grievance`/`warn`/`bad`/`scheme`/`up`/`meet` 等）与影响权重 |
| 关系 | 全局 `G.world.bonds[]`（`a,b,type,w,src,since,ev,evt,pub`）+ 玩家侧 `G.rel[id]{like,trust,favor,fear,known}` | 边类型含 `ally`/`sworn`/`patron`/`kin`/`inlaw`/`fellow`/`school`/`rival` 等；`bondW`、`bondBetween`、`bondsOf`、`bondCountOf/canBond`（上限 `BOND_MAX`） |

## 2. 自主行为与调度（世界不等玩家）

| 频率/入口 | 真实函数 | 行为 |
|---|---|---|
| 每月 | `livingTickMonth()`、`startOfMonth()` 系列、`HX.admin.tick`、`HX.npcLife`/`npcLifeTick`（年）、`hxFacTick` | 日常事件、关系/名分月结（`playerBondReview`）、辖区工程、家庭/项目推进 |
| 每年 | `livingTickYear()`、`npcLifeTick()`、`talentPerturb()`、`fillWorldVacancies()`、`rotateBoardChiefs()`、`settleHandovers()` | 年龄增长、到龄退休、病亡（`npcDie`）、空岗补位、主官轮换、离任交割 |
| 每年 | `hxFactionDriftTick(reports)`、`HX.factions.tick(G, reports)` | 派系转投/分裂/散伙、纲领与联盟博弈（写入年报/台账/风闻） |
| 每年 | `rankUpdate(reports)`、`HX.policy.tick`、`congressTick` | 名次考核、政策执行与跨届接续、时代政策 |
| 每年 | `HX.intl.yearTick`、`HX.economy.tickYear`、`HX.globe.tick`、`HX.histsim.tick` | 列国演变、企业兴衰、境外市场财报、历史模拟 |
| 事件驱动 | `npcDie`/`npcRetire`/`startInvestigation`/`resolveInvestigation`/`caseWriteback`/`hxMoveJurisdiction`/`flatTransfer`/`openMeeting` | 死亡、退休、司法流程、异地调任（同步 `jur/place/closeJur/主官 chiefId`，批2 修复 BUG-027/028）、会议与选举 |
| 记忆年结 | `memFadeTick()`、`echoTickYear(reports)` | 日常往来逐年淡化、重旧账保留；旧事回访 |
| 历史档案 | `G.worldArc`、`hxAnnalsLine/Year`、`HX.news` | 人物永久档案（履历/生平/司法/关系/新闻六段）、编年史、新闻中心 |

**世界自主性实测**：`_dev/_probe_loops.mjs` 的 `N1`（36 个月无玩家操作后 NPC 标题/层级/状态/任期变化占比 ≥5%）通过；`probe-audit-b1/b2/b3` 覆盖非 active 不得占位/主持/被提名/行使职权。

## 3. 自主决策逻辑

### 3.1 派系与议题取向
- 派系归属：`factionFor(n, r)` 按人格五维加权（`amb/risk/warm/probity/guile` + `toneBias`）加随机扰动择优。
- 议题关注点：`focusFor(n, facKey)` 以 `FACTIONS[fac].focus` 为底，按人格追加（如 `warm>0.68` 加 `popularity`，`amb>0.72` 加 `achievement`）。
- 会议表态/投票：`meetCast`/`meetElectCast` 汇总「与议题亲和度 + 派系立场 + 同派加成 `sameFactionElectBoost/VoteShift` + 党鞭位移 `factionWhipShift` + 关系（私交/靠山/盟友）+ 记忆旧账（`hasGriev`）」；`meetElectSettleByl` 在补选当选后按玩家实际投票（`lv.myVoteKey`，批5 起不再依赖 `lv.mine`）记情（like +8 / favor +1 / `remember`）。
- 目标权重：`hxGoalConviction(n)` 缩放派系诉求权重（`line 1.30 / strike 1.20 / promote 1.10 / keep 0.72 / survive 0.62 / cover 0.60`），方向仍由议题亲和度决定，不凭空翻面。

### 3.2 关系与记忆影响行为
- 关系边：`ensurePlayerTie(oid, type, src, w, asMentee)` 建立/升级玩家边（`ally` 可由 `sworn` 升级；`patron` 方向由 `asMentee` 决定，门生即 `a=PC_ID,b=oid`）；`bondW` 取权重，`bondBetween` 判存在。
- 玩家边月结：`playerBondReview()` 每月根据共事/提拔/冲突把名分沉淀为 `boss/disc/rival/peer` 等 `closeTag` 与关系数值。
- 记忆：`remember(n, text, cls)` 写入 `n.mem`（带类别与权重）；`memFadeTick()` 年结衰减（重大事件保留）；记忆影响后续（`hasGriev` 触发报复/冷淡；牌桌记忆进 `mem`；`echoTickYear` 旧事回访）。
- 关系数值：`G.rel[id]` 的 `like/trust/favor/fear/known` 直接参与谈话、拜访、互动、会议/选举投票、牌桌结算等（批5 起大会单位票也按代表 NPC 私交偏移 `electUnitRelShift`）。

### 3.3 NPC 之间的自主互动
- 关系网生成与维护：`relinkAllToWorld`/`rebuildPlayerBonds`/`makeClosePeople`/`closeJur` 在调任后重建身边人与辖区归属（BUG-028）。
- 竞争与结盟：`HX.factions` 派系联盟/合流/分裂、`hxGoal*` 目标、`formalPowerWhy` 权限判定、`frame/suppress/appoint` 等行动均受职级/层级/辖区约束（BUG-012~014）。
- 司法：`startInvestigation → resolveInvestigation → caseWriteback` 十二阶段司法履历，仅记程序阶段，生效后才服刑并到期释放（W-06）。
- 家庭/婚姻/代际：`HX.succession`（`quote/succeedWith/possessCandidates/possessQuote/succeedAsNpc/succeedAsDisciple/takeOverNonFamily`）、`HX.familyBiz`、`world/famtree.js`、`world/romance.js`/`npcmarr.js`。

## 4. 牌桌与微观交互 AI
- 牌风：`styleOf(npc)` 由 `TRAIT_STYLE`（性格→激进/保守/计算/新手）与 `styleFor(G,npc)` 决定；AI 决策 `aiDecide(H, seat, rng)`，牌技 `skillOf(G,n)` 随局数成长（`skillTick`）。
- 牌桌社交（批5）：`settleHand` 按牌风反馈——主动加注 ≥1 次时，激进者 like +1、保守者 like −1、其余性子 trust +1；大池获胜且同桌熟人 trust +1；情绪型大输 like −1；`finishHand` 直接触发 `settleHand`（`observe` 仍按 `H.pkp.seen` 去重）。
- 纪律风险（批5）：`recordHand` 对风险「高」（在职官员 / 私局 / 熟人同桌 / 大池 四项中 ≥3）按月累计 `G.pokerHeatM`，达阈 `G.hidden.discipline +1`（每月上限 4），影响考核与选举评分（`electScore` 对 discipline>60 扣分）。
- 语言与互动：`HX.voice`（语域画像 + 行动文本链）、`HX.talk`（闲话/交涉/摊牌）、`HX.visit`、`HX.reach`、`HX.travel`。

## 5. 防同质化设计
- 每名 NPC 由 `G.seed` + 永久 ID 派生独立随机流（`factionFor` 用 `new RNG(strHash(n.id)+77)`；单位代表用 `strHash("eunpc|seed|nm|id")`；牌局用 `mkRng("deal|tseq|handNo|seed")`），互不抢占序列。
- 人格/性格/目标/派系/关系/记忆/状态各异：行为结果由这些状态共同决定，不是同一套阈值。
- 玩家只是参与者：`advanceMonth()`/`yearEnd()` 不依赖玩家点击也会推进世界（N1 实测；`probe-pace-default` 4/4、`probe-decisiondesk` 18/18）。

## 6. 验证与证据入口
- `_dev/_probe_loops.mjs`：`L1/L2/L3`（晋升比较线/各职级通道/年限不足阳性对照）、`E1/E1b/E2/E3/E4/E5/E6`（大会人情/具名盟友/同派推举与对手回避/正职选举/补选记情/废选率）、`N1`（世界自主性）、`S1/S2/S3/S3b`（传承与在押不遗传）、`K1/K5/K5b`（牌桌社交与纪律风险）。
- `probe-audit-b1/b2/b3`：非 active 越权、在押正式权力、任免/打压/构陷权限、选举落座与补选建制等永久回归。
- `probe-meet`（会议 12/12）、`probe-poker`/`probe-poker-plus`（牌桌 15/15、18/18）、`probe-succession`/`probe-p0-succession`/`probe-p2-succession`（17/17、5/5、7/7）。
- 长期模拟与压力测试见 `LONG_TERM_SIMULATION_REPORT.md`；边界：外国普通社会人物不单列（不造假），见 `GLOBAL_SIMULATION_DESIGN.md`。
