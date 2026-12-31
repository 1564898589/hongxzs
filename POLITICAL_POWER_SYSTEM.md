# 《红线之上》政治权力与权限系统（POLITICAL_POWER_SYSTEM）

> 1.0 审计交付文档第 4 份（随批次 1–2 实测编写，后续批次持续更新）。
> 口径：正式权力与非正式影响力分开记录；玩家失去职位、被采取强制措施或终局后不得行使正式权力；所有权限结论均以**运行时真实函数与 CDP 探针证据**为准，不只看源码片段。凡未实测的部分明确标「未验证 / 待后续批次」。

---

## 1. 正式权力与非正式影响力的边界

| 维度 | 正式职位权力（本文件核心） | 非正式影响力（保留但不冒充正式权力） |
|---|---|---|
| 来源 | 当前正式职位（`G.rank` / `ROLES` / `orgTrackPost` 职级与层级）、在职身份（非在押、非终局）、管辖辖区（`jur` / `W_PLACE`）、制度名分（会议主持、组织人事归口 `ledgerOwns`） | 好感/信任/畏惧/人情、盟友/门生/靠山/故旧关系边、派系 clout、个人声望与口碑、退休后的老领导故旧网络 |
| 失去职位 / 退休 / 交流到外单位后 | **立即重算、立即消失**（门禁按当前 `G.rank`、`postTier()`、`playerCustody()` 现算，不缓存历史职位权力） | 关系边、记忆与好感保留；退休老领导可在**非刑事司法挡案之外**以个人情面出面（如选举 `CAMPAIGNS.elder`、非在押下的退休靠山 `shelter`） |
| 刑事强制措施期间（`crimeCase` 未 `final`） | **全面停止行使**（含行政工作、提拔、参选、召集/主持正式会议、政策报送、外交行动、借组织程序或人事话语权的权力手段、请托办事与托人出面挡风压案） | 个人休整恢复精力（用于推进月度司法时钟直至终审）；查阅档案与个人合法表达渠道 |
| 终局（`G.ended`）后 | **全面停止**（`actionGate`/`canDo`/各子系统 `canOp`/`canAct`/`polCheck`/`interact`/`startScheme` 统一封锁） | 档案只读回看 |

---

## 2. 运行时真实入口核验（重要：防「改了被覆盖的死代码」）

本批实测发现，档案卡 `personMenuHtml` 存在**后加载脚本接管覆盖**：

- 基础定义：`function personMenuHtml()`（批 2 前约 64104 行）；
- **真实生效入口**：`index.html` 约 **105607** 行 `window.personMenuHtml = function(){ ... dossierHtml(n, orig); }`（`takeover()`），其「接触」页签按钮由 **`pactBlocks(n, rel)`（约 105425–105485 行）** 生成，再拼上 `window.polMenuBlock(n)`、`window.schemeLaunchBlock(n)` 等。
- 只改 64104 的旧函数**不会改变玩家正常看到的卡片**（本批首轮探针因此在 18 个职权按钮里测出 8 个仍可点击，顺藤摸瓜抓出接管层）。
- **处置**：批 2 已同时给**真实生效的 `pactBlocks`** 与**回落备份的旧 `personMenuHtml`** 都加上同一在押/终局原因（复用现成串 `这纸文件落不到你手里`），确保正常路径与异常回落路径行为一致。

其余批 2 修改的全局函数经全文件检索无同名后置覆盖（`interact` 唯一于 50845、`polCheck` 唯一于 64007、`startScheme` 唯一、`openMeeting` 唯一）。

---

## 3. 统一正式权力状态与门禁分层

### 3.1 权力判定的输入状态（全部每次现算，不存静态缓存）

1. `G.ended`：本局是否已终结（含被判刑后 `endGame("fall")` 等一切终局）。
2. `playerCustody()`（批 1 新增，14515 行）：`G.flags.crimeCase` 存在且 `stage !== "final"`。
3. `G.rank`：玩家在全局 0–14 职级刻度上的位置（`ROLES` 索引：`4` 正处级、`5` 副厅级、`6` 正厅级、`7/8` 副部/正部、`9/10` 部委副/正职、`11/12` 副国/正国、`13/14` 国家主席/总议事长）。
4. `postTier(G.rank)` 与 `myTierLevel()`：**任职层级**，与 `G.rank` 不是一回事——
   - 实测「市级出身（city band）」走 `orgTrackPost` 市直阶梯，`rank 4` 为「市政府办公室主任」，`postTier()` = `"city"`、`myTierLevel()` = `2`；而县乡线 `rank 4` 为县长、`postTier()` = `"county"`、`myTierLevel()` = `1`。
   - 因此「够不着」`reachOf`（按 `tierGapTo` 层级差）与「职级高低」`npcGradeRank`（0–14 统一刻度）是两把互补的尺，不能混用。
5. 辖区 `jur`：世界 NPC 初始与升迁后 `jur = W_PLACE[tier]`；会议人事「跨地区交流」（`cadreExchange` / `cadreMoveDown`）会把 `jur` 改为新单位地名——`jur` 改变即代表**人已离开原单位**（`secretTick`、`seatHolder`、`npcAtTitle` 均以此为准）。

### 3.2 门禁层级与「查询/执行/界面」同源原则

| 层级 | 门禁/判据函数 | 执行入口 | 界面禁用态来源 | 本批一致性核验 |
|---|---|---|---|---|
| 通用日程行动卡 | `actionGate(a,ctx)`（第一关 `!a` → 第二关 `G.ended \|\| playerCustody()`） | `canDo` → `perform` | `canDo` / `actionGate` | 已一致（注：`perform` 被挡时的 toast 文案误报精力，列文案-1 待批） |
| 外交 | `HX.intl.canAct` | `HX.intl.act`（内部调 `canAct`） | `canAct` | 已一致 |
| 政策 | `HX.policy.canOp` | `HX.policy.act`（内部判 `lvl<req \|\| G.ended \|\| playerCustody()`） | `canOp` | 执行已一致（按钮文案后缀 Task #5 复核） |
| 政治往来与请托（`POL_ACTS` 5 项） | **`polCheck(G,n,kind)`** | `polAct(id,kind)`（首行调 `polCheck`） | `polMenuBlock`（每个按钮 `chk=polCheck(...)`，`!chk.ok` 即 `disabled` 并显示 `chk.why`） | **单源驱动，本批完全闭环** |
| 私下 13 项动作（`INTERACT`） | `interact` 内依次判：终局/在押 → 手头队列 → `alive/convicted/jailed` → 时段 → 精力 → **`act.need(n,rel)`** → `reachOf`/`HX.reach.canTouch` | `interact`（`done` + `applyInteractImpact138`） | 真实 `pactBlocks`（读 `a.need`、时段、精力）+ 本批补的在押/终局原因 | 本批已同源（`need` 纯函数无副作用） |
| 长线谋划（`SCHEME_TYPES`） | `startScheme` 入口守卫 + `def.req` + `reachOf` | `startScheme` | `schemeLaunchBlock`（`noPower` 锁全部按钮） | 本批已同源 |
| 正式会议 | `openMeeting` 入口守卫 + `seated`（`status==="active"`） | 会议流程状态机 | 入口按钮与会议状态机 | 批 1 已闭环 |
| 会议人事表决（任免） | `cadreSettle`：`ledgerOwns(G.rank)` + `ag.topic==="cadre"` + 投票 `v.pass` | `cadreMoveUp` / `cadreExchange` / `cadreMoveDown` | 会议议题卡与表决结果 | 复用既有成熟链，未另造平行体系 |

> 刻意保留的非正式表达渠道：`HX.reach`（写材料递上去等批复）已有 `!G || G.ended` 守卫，**在押未封**。理由：它是个人递话/表达材料渠道，不是以行政职权下令办事；若未来判定在押连递材料也应限制，须作为规则变更单独立项。

---

## 4. 当前权限矩阵（批 2 后实测状态）

### 4.1 玩家对 NPC 的权力/权力型手段

| 动作 | 玩家门槛 | 目标状态要求 | 目标职级 / 层级边界 | 辖区边界 | 结果与反噬机制（非一键定命运） | 越界提示串（全部现成） |
|---|---|---|---|---|---|---|
| `suppress` 打压排挤 | `G.rank>=4`；非在押/终局；精力 8；白天；`reachOf<2` 或 `HX.reach.canTouch` | `status==="active"` | `npcGradeRank(n) < G.rank`（按 0–14 职级严格下级），且 `TIER_LEVEL[n.tier] <= myTierLevel()` | 非 `close` 者须 `n.jur` 属于当前任职辖区 `jurisNow()[n.tier]` 或老家名册辖区 `W_PLACE[n.tier]`（批 3 起兼容玩家异地交流后的新班子，同时仍拦外辖区人） | D20 概率；成功落 `status="transfer"`（闲职，非刑事定罪；原职腾出来交正常补位，本人到龄正常退休）；扣 `peers`，加目标畏惧、降好感，建 `rival` 边；失败目标捅到上面、`peers-3/like-10`；记 **`grievance` 积怨**（`imp:-9`，失败记 `bad` 冲突 `imp:-6`） | 平级/上级：`他与你平级或更高，你压不动他`；外辖区：`不是你管的那个口子` |
| `frame` 安排罪名 | `G.rank>=5`；非在押/终局；精力 10；白天；`reachOf` 可达 | `status==="active"`（已 `investigate`/`removed` 另挡重复发动） | `npcGradeRank(n) < G.rank`，且目标层级不高于玩家层级 | 同 `suppress` 的 `jur` 口径 | **绝不当场定罪**：成功仅设 `status="investigate"`、`caseBy="power"`、`caseUntil = 当前月 + 2~4 月`，交既有 `investigateTick → resolveInvestigation` 按目标自身 `(1-probity)+risk/200` 概率核查；查实才处理，未查实落 `transfer` 闲职并记恨玩家（好感 -20、恐惧 +10、`bad` 记忆、`hxHeatAdd(6)`）。发动即扣 `integrity-8`、`discipline+10` 并发风闻；失败 `discipline+12`、`hxHeatAdd(10)`、`like-30`；同时建 `rival` 边、记 `grievance` 记忆 | 平级/上级/层级超权限：`你的位子还不够高，安排不了这种罪名`；外辖区：`不是你管的那个口子`；重复立案：`他已经立了案，再往案子里添东西只会引火烧身` |
| `appoint` 提拔亲信 | `G.rank>=4`；非在押/终局；精力 8；白天；`reachOf` 可达 | `status==="active"`；且非已提拔者（`n.appointedByPc` 或旧 `closeTag==="appointee"`） | 新岗 `npcGradeRank` 严格高于现职（`curG < cg`）且**严格低于玩家**（`cg < G.rank`，不把自己的同级位子送人），岗位层级 `<= myTierLevel()` | 落子到空缺的正式席位（`seatHolder` 无 active 持有人，不顶人、不造双黄蛋）；同层优先、紧邻上一层其次（跨层最多高 1–2 档）；落子后 `jur/place` 与目标层级一致 | D20 概率；**真实执行 `applyAmbRung`**：改写 `tier/title/level/place/jur`、追加 `terms` 任期、写 `lifeEv` 晋升生平、发 `gazette` 风闻与 `gazettePersonnel` 邸报；同时加好感/信任/人情、建门生边（`patron`，`a=PC_ID`）。**同一 NPC 终身只能由此手提拔一次**（自有布尔字段 `appointedByPc` 标记，不抢占原 `closeTag` 圈层标签，随档 JSON 持久化） | 重复提拔：`他已经是你提拔上来的人，再提一次也还是这一位`；无合规空位/非下级：`他不在你的下级位子上，这个位子你给不了` |

### 4.2 政治往来与请托 `POL_ACTS`（由 `polCheck` 单源判定）

| 动作 `kind` | 目标名分/关系门槛 | 目标状态门槛（批 2 后） | 玩家在押 / 终局 | 作用实质 |
|---|---|---|---|---|
| `ally` 结盟 | 好感/信任 ≥34、非已有盟友/梁子/亲眷、盟友上限 4 | `status==="active"` | 拒绝（`这纸文件落不到你手里`） | 非正式盟友名分（进 `seatVoice` 等） |
| `patron` 认靠山 | 目标职级高于玩家、好感 ≥25、信任 ≥45 | `status==="active"` | 拒绝（同上） | 非正式靠山边（放宽玩家提拔信任门槛） |
| `mentor` 收门生 | 目标职级低于玩家、好感/信任 ≥40、非已有门生/靠山 | `status==="active"` | 拒绝（同上） | 非正式门生边（不加任何职务，名分是关系标签） |
| `ask` 请托办事 | 有盟友/靠山/门生名分或好感信任均 ≥45；冷却到 | `status==="active"`（批 2 起 `retire`/`transfer` 也不可替你在任内递话办请托） | **批 2 新拦截**：原先在押可 `ask` 刷组织信任/政绩并压审计/纪律/风闻 | 成功后加信任/政绩、概率降审计纪律、耗 `rel.favor`（你欠人情） |
| `shelter` 出面挡风 | 有盟友/靠山/门生名分、`tie.w>=0.45`、当前有压力项（`polPressure.on`）、冷却到 | **服刑 `jailed`、一审 `convicted`、审查 `investigate`、撤职 `removed` 一律拒绝**；`active` 可；`retire`（退休老同志以个人威望说话）与 `transfer` 在非在押下允许（与退休留人脉原则一致） | **批 2 新拦截**：原先在押可靠 `shelter` 把纪律 -6、审计 -8、风闻 -8、嫌疑 -6 洗掉 | 非在押下正常生效，代价为 `tie.w` -0.15、`rel.trust` -3、冷却 |

### 4.3 NPC 侧在职与晋升口径（玩家无权越过的世界规则）

- **统一在职白名单**：`status==="active"`（`alive!==false`）。批 1–2 已将 `npcAtTitle`、`seatHolder`、`buildLeadership`、`openMeeting.seated`、`nomSeats.byWid`、`echoLiveCast`、`schemeThird`、`applyAmbRung(displace)` 全部统一到这一口径（凡不再担任原职的人保留 `title` 作履历展示，`HX_NPC.displayNpcOffice` 显示「原任：X」）。
- **`status==="transfer"`（调往闲职）**：不属于「被罢免下野消失」，而是平调/调整到清闲岗位：不占原 `active` 正职席位、不参与会议/提名/现任班子；年度 `livingTickYear` 到达分层退休年龄（60/63/65/68）正常 `npcRetire`；调查未查实者批 1 起也落此状态并保留「换了个清闲位子」口径。
- **NPC 自然晋升**：`livingTickYear → ambitionTick` 仅对 `p.status==="active"` 生效，沿开局预生成 `p.amb.rungs` 阶梯（由 `ambStep` 生成，封顶 `AMB_TOP_TIER="nation"` 部委层）逐档 `applyAmbRung`；玩家 `appoint` 提拔后 `ambitionTick` 对低于新职级的旧 rung 会因 `npcGradeRank(g)<=npcGradeRank(p)` 自动跳过，不会把提拔后的人又拉回低位。

---

## 5. 非正式影响力如何进入考核、提名与会议（代码实证）

针对用户「关系好的、提拔的人，在大会上/竞争位置时会不会替你说话」的追问，本批核到以下**已接通**的真实链路（文件 `index.html`）：

1. **进入提名评议座次（`nomSeats`，约 10420–10436 行）**：遍历玩家的 `ally` 与 `patron` 边——盟友、靠山（`x.b===PC_ID`）、门生（`x.a===PC_ID`）都会被拉进 `nomSeats` 座位表（要求该 NPC `alive && status==="active"`），门生权重 `w=1.1`（`kind:"seat"`）、靠山 `w=1.5`（`kind:"boss"`）、盟友 `w=1.2`。
2. **座次态度计分（`seatVoice`，约 10440–10480 行）**：
   - 盟友/生死之交：`v += .32`（理由「你的盟友，票上跟你走」）；
   - 门生（`_pt.a===PC_ID`）：`v += .34`（理由「你是他的靠山，他自然挺你」）；靠山（`b===PC_ID`）：`v += .28`（理由「老领导在里头替你说话」）；
   - 结梁子对手：`v -= .28`（理由「你们结着梁子，他会投反对」）；另有派系季度动员 `hxSeatFactionWord`、好感信任/恩怨、把柄页互持等加减分。
   - 因此 `appoint` 提拔成功后建立的门生边，**确实会进入提名评议计分**；批 2 再补上 `publicWord` 对 `appointedByPc` 的识别（`你提上来的人，当众不会驳你`），门生身份不再因原 `closeTag==="staff"` 而丢失提示。
3. **大会/会议逐票与派系推举**：并行会话近期在 1.3.15 / 1.4.1 已接入 `sameFactionVoteShift`、`meetElectScore`、`electUnitLean` 等同派系推力；**本批尚未对全部会议类型逐票链路做独立深审**，且已知 `probe-meet` 存在基线既有失败项 `CALL 点名摇摆者 no swing`（BUG-020）。这部分明确留 **Task #4** 做运行时专项验收，不在此提前写成「全部大会必然按关系投票」。

---

## 6. 不正当手段的「发现—反制—调查—失败—反噬」闭环评估

| 环节 | 现状（代码与运行时已核） | 评估 |
|---|---|---|
| 发动成本与概率 | D20 检定（`HX.d20.forInteract` 与成功率 `rate` 同源展示）；每次耗精力 6–10；`INTERACT` 内有 `rate` 上下限 | 已有成本，无「100% 必成按钮」 |
| 发动即留下的痕迹 | `frame` 成功 `integrity-8/discipline+10` + 风闻，`frame` 失败 `discipline+12/hxHeatAdd(10)`；`suppress` 无论成败扣 `peers`；`applyInteractImpact138` 对 `suppress`/`frame` 成功建立 `rival` 边（`ensurePlayerTie`） | 已有明面代价与梁子边 |
| 程序性时间延迟 | `frame` 成功进入 `investigate` 并设 `caseUntil = now + r.range(2,4)`（2–4 月后由 `investigateTick` 结案） | 不是当场一键改人命运 |
| 调查能否坐实 | `resolveInvestigation` 按目标自身廉洁/风险概率查实：构陷清廉者（高 `probity`）大概率落入未查实分支 | 构陷并非必然成功 |
| 构陷失败/未查实的反噬 | 未查实落 `transfer` 闲职同时：`investigateTick` 对 `caseBy==="power"` 非 removed 分支扣目标好感 20、加恐惧 10、写「你安排的罪名没立住，他记恨上了你」`bad` 记忆、`hxHeatAdd(6)`；加上 `rival` 边在评议/表决中持续拆台 | 反噬链存在；批 2 修正了 `interact` 把发动那一刻错写成「恩情」的矛盾 |
| 记忆驱动长期行为 | `MEM_META.grievance`（`w:90, imp:-9`）满足 `hasGriev`（`cls==="grievance" && w>=45`）与 `hasGrievance`：谈话遮掩分 `calcVeil` **+12**（对你更戒备）、`intentOf` 倾向转为 `yuan`（怨怼口风）、对话库在好感低时走 `COLD` 冷档；`npcStressYear` 统计近 3 年 `imp<0` 条目数累加压力（每条 +2、最多 +8），压力 ≥60 触发 `TRAIT_DRIFT` 改变 NPC 性格特质（amb/guile/warm/risk） | 批 2 后打压/构陷/敲打/查访失败**真正接通**这条长期后果链 |
| 对手主动反制 AI / 报复性串联 | 本批未系统实测对手在调查期主动找证据反告玩家、串联盟友的政治反击强度与频率 | **未验证 / 待 Task #4 深审**（列入后续批次，不写成已完备） |

---

## 7. 本批验证证据汇总（全部可复跑）

| 验证项 | 目标地址 | 结果 | 证据文件 |
|---|---|---|---|
| 语法与行尾 `chk.mjs` | 工作区 `index.html` + `sw.js` | 83 script / 75 data-build，语法失败 **0**，CRLF 全量，裸 LF 0，版本 1.4.2 / build 2026-12-31.169 | 命令输出 |
| 批 2 永久回归 `probe-audit-b2.mjs`（30 项断言：24 项 bug 判据 + 6 项阳性对照） | `http://127.0.0.1:8791/index.html`（批 2 补丁版） | **SUMMARY 30/30** | `_dev/audit-b2-evidence.json` |
| 同一探针阴性对照（批 2 前纯 git HEAD `d8a7794`） | `http://127.0.0.1:8791/_dev/_ckpt/pre_b2_head.html` | **SUMMARY 6/30**：24 项 bug 断言全部 FAIL；通过的 6 项全部是预先设定的阳性对照（未涉案请托可用、非在押挡风可用、日常走访正常记好感、D20 失败不变职、已立案防重复、终局解除后恢复可用） | `_dev/audit-b2-head-evidence.json` |
| 批 1 永久回归 `probe-audit-b1.mjs`（防回退） | `http://127.0.0.1:8791/index.html`（批 2 补丁版） | **SUMMARY 17/17** | `_dev/audit-b1-evidence.json` |
| 基础回归 `_audit_gates.mjs` | `http://127.0.0.1:8791/index.html` | GATES `ok:true`（208/208、issues 0）；DUPS `ok:true`（重复 0、坏条件 0、孤儿 0）；EVGATE `ok:true`（flags 空） | 命令输出 |
| 工作区代码与提交 blob 一致性 | `git hash-object index.html` 与 `do_blob` 产物比对 | 两者均为 `1c01e13f83bf9a000be22dee0eaeb7664807ae0d`（字节级一致，无并行未提交改动混入） | 命令输出 |

---

## 8. 尚未覆盖 / 未验证项（诚实清单）

1. **在押/终局提示语措辞是否改为更直白的「停职/在押」专属句**：目前全部复用现成串 `这纸文件落不到你手里`（零新增文案）。是否允许改成更直白的专属句，列入 `BUG_TRACKER.md` 文案-2 由用户拍板。
2. **`perform` 被拦时的精力误报提示（BUG-017 / 文案-1）**：门禁本身已拦死，但 toast 仍显示「精神还没回过来，歇一格再看」，改提示语属界面文案，待批后实施。
3. **`polAct` 在押按钮已禁用后，`ask`/`shelter` 对 `transfer`（调往闲职）非在押目标是否也应收紧**：本批保留 `transfer` 与 `retire` 的非在押 `shelter`（闲职干部出面打招呼属非正式人脉），而 `ask` 因原 `kind!=="shelter"` 规则本就不对非 `active` 开放，维持原设计。
4. **对手主动调查玩家、跨部门联合反制、派系报复的自动化强度**：留 Task #4。
5. **100/300 年长局后权限状态字段（`appointedByPc` 等）在超大档中的体积影响**：`appointedByPc` 是每被提拔 NPC 一个布尔值，增量极小；全档体积与配额验证统一在 Task #6 实测。
