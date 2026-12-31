# 《红线之上》问题追踪表（BUG_TRACKER）

> 状态口径：`已修复（待统一验收）` = 代码已改且专项探针通过，尚未跑完整 68 项自检/长期模拟全矩阵；`已坐实待修` = 源码或运行时证据确凿，尚未落补丁；`待复现` = 静态疑似，需运行时取证后定级；`待文案批准` = 逻辑已修或待修，涉及面向玩家文字按用户规则先报批；`基线既有观察` = 非本轮引入的历史问题，需独立核查。

## 一、批次 1 已修复并专项回归通过（2026-12-31）

| 编号 | 级别 | 模块 | 问题摘要 | 根因/证据摘要 | 状态 | 回归证据 |
|---|---|---|---|---|---|---|
| BUG-001 | P2（测试失真） | 自检 `debugCheckSaveMigration` | 调 `readSave` 后未替换 `G`，在旧内存 `G` 上验迁移；`SAVE_PEND` 覆盖测试档；`ok` 混入随机降级彩票 | `facts 0→8` 为旧 `G` 原有 facts；`readSave` 不赋值 `G` | 已修复（待统一验收） | 改走 `continueGame()`，双老档零漂移/零重奖/`r.forced===0`；`probe-audit-b1` 第 1–2 组 PASS |
| BUG-002 | P2（测试口径） | 自检 `debugCheckOriginScenes` | rank0 市级起点事件用 `ROLES[0].tier="town"` 判层级 | 真实过滤用 `postTier()`（按出身带为 `city`） | 已修复（待统一验收） | 改 `postTier(lo)`，`probe-audit-b1` 第 3 组 PASS |
| BUG-003 | P2（测试流程） | 自检 `debugCheckTrendLayer` | `confirmYear` 后未走完晋升会议选举就 `simDrainUi` 清会并硬跳月份 | 会议选举完成回调才调 `startNewYearMonth()` | 已修复（待统一验收） | 有界驱动 `simMeetDrive`/`simElectDrive`/`simCloseHead` 至新月，原严格断言全留；第 4 组 PASS |
| BUG-004 | P1 | `npcAtTitle` | 只排 `retire/removed`，`jailed/convicted/investigate/transfer/released` 被当作在岗，且 `close` 偏好压过继任者 | 与 `seatHolder` 的 `status==="active"` 口径分裂 | 已修复（待统一验收） | 7 种非 active 全返回 null，active 正常返回 |
| BUG-005 | P1 | `buildLeadership` + `HX_STATE.runAudit` | 黑名单兜底把非 active 拉回中央班子并改 `place/jur`；`runAudit` 查 `L.wid` 漏掉 `{npc}` 结构且 `isOff` 不全 | 双重兜底与审计字段名错位 | 已修复（待统一验收） | 空椅 null、继任者 active、改 jailed 后 `runAudit` 抓中 |
| BUG-006 | P1 | `openMeeting` | `seated` 黑名单使非 active 熟人进 `roll` 与 `delegs`，`jailed` 班长成 `hostId` 主持 | 基线实测 `rollBad` 4 人、`hostId="n1"`（jailed） | 已修复（待统一验收） | `seated` 改 `active`；5 种状态全排除；恢复 active 后班长正常主持 |
| BUG-007 | P1 | `nomSeats` `byWid` | `boss/peers/rival` 非 active 仍占提名座位参与计分 | 同函数盟友分支查 `active`，`byWid` 用黑名单 | 已修复（待统一验收） | 座位列表 0 个非 active 人 |
| BUG-008 | P1 | `echoLiveCast` | 落马/服刑者保留纪检旧 `title`，被旧事回查当作现任纪检触发 `reopen_case` | 过滤黑名单而非 `active` | 已修复（待统一验收） | 服刑纪委书记被排除，active 当事人保留 |
| BUG-009 | P1 | `resolveInvestigation` / `livingTickYear` / `investigateTick` | 未查实文案说去闲职却回 `active` 占原正职；`transfer` 闲职永不到龄退休；证据减轻漏 `transfer` | 状态与文案脱节；`transfer` 分支未接退休年龄 | 已修复（待统一验收） | 未查实落 `transfer`；65 岁 town `transfer` 年后 `retire` |
| BUG-010 | P1 | `crimeCase` 在押正式权力（`actionGate`/`canDo`/`perform`/`planDecision`/`stallTick`/`HX.intl`/`HX.policy`/`startScheme`/`interact`/`openMeeting`） | 被采取强制措施期间仍可工作、提拔、参选、国事访问、报送政策、起谋划、开会 | 专案链未接入任何正式权力门禁 | 已修复（待统一验收） | 新增 `playerCustody()`，工作全封/休整放行推进司法至终审；文案全复用现成串 |
| BUG-011 | P2 | `G.ended` 执行层守卫 | `canDo`/`HX.intl.canAct` 等不看 `G.ended`（只靠 `perform` 入口挡） | 直接调用执行层绕过终局 | 已修复（待统一验收） | `canDo`/`intl` 终局拦截 PASS |

## 二、批次 2 已修复并专项回归通过（2026-12-31，基线 HEAD `d8a7794` / 1.4.2）

> 统一验证证据：`probe-audit-b2.mjs` 补丁版 **30/30**（`_dev/audit-b2-evidence.json`），批 2 前纯 git HEAD `d8a7794` **6/30**（`_dev/audit-b2-head-evidence.json`，24 项 bug 断言全部在旧代码上 FAIL，通过的 6 项全部为阳性对照）；批 1 回归 `probe-audit-b1.mjs` **17/17**；`_audit_gates` 208/208 全 ok。代码与工作区零新增界面文案（全复用现成字符串）。

| 编号 | 级别 | 模块 | 问题摘要 | 根因 / 基线运行时铁证 | 状态 | 回归证据 |
|---|---|---|---|---|---|---|
| BUG-012 | P1 | `appoint` 提拔亲信 | 文案称「把你扶了上去」但 `title/tier/terms/jur` 完全没变；且当 `closeTag` 为 `peer/staff` 等非空值时，`n.closeTag=n.closeTag||"appointee"` 不改标签，可对同一人**无限重复提拔刷 `like/trust/favor/peers`** | `done` 只改 rel 与 `closeTag`；基线实测首提后 `title` 仍为原职、`holders:2`（连后续非 active 判定干扰），二次 `interact` 照扣精力再涨属性（`like 29→48`、`peers 22.6→24.6`） | 已修复（待统一验收） | 新增纯函数 `appointTargetPost`（`curG < cg < G.rank`、`seatHolder` 无 active 持有人、零 RNG）+ `applyAmbRung` 真落子并发邸报风闻/生平；`n.appointedByPc` 终身防刷；`publicWord` 认 `appointedByPc`；A1–A4 断言全 PASS |
| BUG-013 | P1 | `suppress` 打压排挤 | `need` 用 `npcRankFine(n)>=G.rank && n.tier===postTier()` 漏掉跨 tier 平级/上级，且对同层级但已交流到外辖区（`jur` 不同）者也直接改 `transfer` | 基线实测：县长（rank 4）对跨 tier `city` 副职（grade 5）及外县 `jur` 副县长均 `needBefore:null`，`interact` 后对象 `status` 变 `transfer`、精力 -8 | 已修复（待统一验收） | 新增纯函数 `formalPowerWhy`：按 `npcGradeRank(n)<G.rank`、层级不高于玩家、`jur` 归属（非 close 且 `jur!==W_PLACE[n.tier]` 挡）判管辖；复用原句与 `不是你管的那个口子`；S1–S4（含本辖区下级阳性对照）PASS |
| BUG-014 | P1 | `frame` 安排罪名 | `need` 只查 `G.rank>=5` 与 `active`，对平级/上级/更高层级对象也能借组织程序立案 | 基线实测 `G.rank=5` 对同级平级对象 `frame` 直接执行成功，把对方改成 `status:"investigate"`、扣精力至 90 | 已修复（待统一验收） | `frame.need` 接 `formalPowerWhy`；保留 2–4 月 `caseUntil` 调查期与既有查实/反噬结算，不当场定罪；对平级拦截、对本级下级正常立案不重复发动断言 PASS |
| BUG-015 | P2 | `schemeThird` | 挑第三方只查 `n.alive` 未查 `status`，服刑/退休者被拉进离间后果 | 基线实测 `bonds` 候选含 `jailed` 者时 `schemeThird` 直接返回该 `jailed` NPC（`status:"jailed"`） | 已修复（待统一验收） | 两处候选筛选统一 `n.alive!==false && n.status==="active"`；全非 active 返回 `null`、有 active 正常挑出阳性对照 PASS |
| BUG-016 | P2 | `applyAmbRung` `displace` | 顶替现任筛选未查 `x.status==="active"`，同名非在职旧档案排在前面会被误改 `retire`，真 active 现任却留任造成双 holder | 基线实测同标题 `jailed`（排前）与 `active`（排后）并存时：跑完 `displace` 后 `oldJ:"retire", oldA:"active"` | 已修复（待统一验收） | 筛选加 `&&x.status==="active"`；断言 `oldJ` 仍 `jailed`、`oldA` 变 `retire`、新官 `mover` 正常落座 PASS |
| BUG-023（批 2 新发现） | P1 | `polCheck` / `polAct` 在押请托与挡风 | 在押玩家仍可 `ask`（加组织信任/政绩、压审计纪律风闻）和 `shelter`（降纪律/审计/风闻/嫌疑洗掉自己的涉案压力）；`polCheck` 完全不查 `G.ended`/`playerCustody()` | 基线实测在押下连点 `shelter` 与 `ask`：`d:40→34, a:40→32, h:40→29, su:30→24, trust:44→46, ach:28→30`，精力 100→91，还写入冷却 | 已修复（待统一验收） | `polCheck` 首行加 `!G||G.ended||playerCustody()` 返回现成串 `这纸文件落不到你手里`；`polMenuBlock` 与 `polAct` 同源自动禁用；在押六项指标与精力零变化断言 PASS |
| BUG-024（批 2 新发现） | P1 | `polCheck` `shelter` 豁免在职检查 | 原 `if(kind!=="shelter"&&n.status!=="active")` 特意豁免 `shelter`，导致 `jailed`（服刑）、`convicted`（一审）的盟友也能替你「出面挡风」压案 | 基线实测 `jailed:true, convicted:true`——服刑者与一审被判者出面后真实扣掉了玩家纪律/审计/风闻 | 已修复（待统一验收） | 新增 `jailed/convicted/investigate/removed` 四态显式拦截，复用原句 `他眼下不在位子上，这名分落不下去`；非在押 `active` 与退休 `retire` 的 `shelter` 阳性对照保留 PASS |
| BUG-025（批 2 新发现） | P1/P2 | `interact` 记忆类别统一错标 | 末尾统一 `remember(n,act.name...,ok?"good":"")` 导致：① 打压/构陷成功给对方写 `cls:"good"`（`MEM_META.good`，`imp:+7` 恩情！），与 `like` 下降、`rival` 梁子完全矛盾；② 暗中查访未惊动对方（ok）也给对方写一条记忆；③ 美言话没递上去（`!ok`，注释明写「他自然没有反应」）也写「似乎有所保留」；④ 划清界限（降好感）成功记恩情 | 基线实测 `suppress` 成功后记忆 `["good:打压排挤:7"]`，`investigate` ok 写出 `cls:"good", k:"恩情", imp:7`；`hasGriev`（`cls==="grievance"&&w>=45`）永不触发 | 已修复（待统一验收） | 新增纯函数 `interactMemCls`（全用现成 `MEM_META` 码）：`suppress/frame` ok→`grievance`、`!ok`→`bad`；`warn` ok→`warn`(-3)/`!ok`→`bad`；`probe` `!ok`→`scheme`；`investigate` ok 跳过/`!ok`→`scheme`；`praise` `!ok` 跳过；`boundary`→`""`；`appoint` ok 跳过（`done` 已写具体提携记忆） |
| BUG-026（批 2 新发现） | P2 | 档案卡 `personMenuHtml` 被后置接管覆盖 + 在押按钮可点/静默 | `window.personMenuHtml` 在 105607 被 `takeover()` 覆盖为 `dossierHtml → pactBlocks`（105425），只改 64184 旧 `personMenuHtml` 不生效；且旧/新两版按钮均不查 `playerCustody`，在押下按钮看似可点，点击后 `interact`/`startScheme` 批 1 守卫直接 `return` 静默吞点击 | 基线/首轮实测在押下 18 个职权按钮中有 7–8 个无 `disabled`，`interact` 在押调用 `toasts:[]`（静默），`startScheme` 同样 `toasts:[]` | 已修复（待统一验收） | 真实生效的 `pactBlocks` 与回落旧 `personMenuHtml` 均加在押/终局原因；`interact`/`startScheme` 在押改为 `toast("这纸文件落不到你手里")`；`schemeLaunchBlock` 加 `noPower` 锁按钮。在押职权按钮 18/18 全 `disabled` 且显示现成原因断言 PASS |

## 三、已定位待修 / 待复现 / 基线观察问题

| 编号 | 级别 | 模块 | 问题摘要 | 证据 / 源码位置 | 状态 | 下一步方案 |
|---|---|---|---|---|---|---|
| BUG-017 | P2 | `perform` 失败提示（35011–35020） | `!canDo(a)` 一律 toast「精神还没回过来，歇一格再看」，把职级/职权/在押门禁误报成精力不足 | 源码定位（门禁逻辑批 1 已修好） | 待文案批准 | 已在给用户的文案清单中提出（文案-1）：改显示 `actionGate(...).blockedReason` 或 `actionBlockWhy` 现成原因；获批后实施 |
| BUG-018 | P2 | 在押/终局界面其余按钮禁用态 | 人物档案内的 `INTERACT`/`polAct`/`startScheme` 按钮在押禁用态批 2 已全修好；`policy`/`intl` 等子系统按钮的**显示后缀文案**是否准确仍待逐页核 | `HX.policy.actionButtons` 等在 `lvl>=req` 时已走 `canOp`，后缀取 `c.why`（现成串），需看实际显示措辞 | 部分已修（待 Task #5 复核） | Task #5 真实 UI 验收逐页看按钮禁用态与提示一致性；需要改措辞处先列文案清单报批 |
| BUG-019 | P1/P2（待核） | 存档字段补全与状态史非枚举压缩 | 批 1 已验 `SAVE_DEFAULTS` 补全与 `continueGame` 往返，批 2 验了 `appointedByPc` JSON 往返不丢；长局后 `statusHistory`/`lifeEv`/`worldArc` 压缩块在 100/300 年体积与读回一致性未测 | 历史记录曾有 2004 年 4.49MB 配额教训，后做分块压缩至峰值约 3.5–4.5MB | 待复现 | Task #6 在 30/100/300 年分别实测 `save` 字符数、`SAVE_FAIL` 为空、读回后关键账一致 |
| BUG-020 | P2 | `probe-meet` CALL 项 | `CALL 点名摇摆者 no swing`（1.3.14 起基线既有失败） | `_dev/接管进度.md` 1.3.14–1.4.1 多次记录一致 | 基线既有观察 | Task #4/#7 单独定位 `meetCall` 对摇摆者的判定逻辑，不用改断言糊弄 |
| BUG-021 | P3（测试硬编码） | `_audit_events` E1 / `probe-artmatch` A1 / `_audit_events2` R1 | 前两者硬编码「200 条事件」（1.3.14 起为 208 条）；R1 用单出身口径判 rank0 市级起点 | `_dev/接管进度.md` 1.3.14 记录 | 基线既有观察 | 核实后修测试硬编码为 `EVENTS.length` 与 `postTier` 口径，不动事件业务逻辑 |
| BUG-022 | P2（待查） | `smoke.mjs` 末尾 `Cannot read properties of null (reading 'world')` | 历史观察项：冒烟脚本收尾读取空 `G` | 历史观察记录 | 待复现 | Task #5/#7 重跑冒烟确认是脚本清理时序还是游戏内空指针 |

## 四、文案 / 提示语待批清单（未批准前不改任何界面文字）

> 按用户规则：面向玩家的提示语、说明文字改动先列「现在 → 建议改为 → 处数 → 影响面」获批再动。
> 批 1、批 2 所有新门禁、菜单禁用原因、在押点击 toast **全部复用代码已有字符串**（如 `这纸文件落不到你手里`、`不是你管的那个口子`、`他与你平级或更高，你压不动他`、`他眼下不在位子上，这名分落不下去` 等），**零新增字句**；记忆分类修正只是把数据 `cls` 归到代码现成的 `MEM_META` 类别（`积怨`/`冲突`/`敲打`/`算计`/`恩情`/`往来`），未改任何 `act.name` 或文案文本。

| 项 | 现在（界面原文） | 建议改为（全部取自代码已有字符串或规则模板，待您拍板） | 处数 | 影响面 |
|---|---|---|---|---|
| 文案-1：`perform` 被门禁拦截时的 toast（BUG-017） | `精神还没回过来，歇一格再看`（休息动作以外的所有失败） | 优先显示该动作自己的 `actionGate` 现成 `blockedReason`（如 `这纸文件落不到你手里`、`不是你管的那个口子`、职级/月份/冷却各门禁的既有原因）或 `actionBlockWhy(a)`；只有纯精力不足时才保留 `精神还没回过来，歇一格再看` | 1 处函数（`perform` 内），覆盖全部行动卡 | 所有职级/部门/月份/在押拦截的点击反馈；不再把「没权/职级不够」误说成「累了」 |
| 文案-2：在押期间 `HX.policy.canOp` / `HX.intl.canAct` 禁用原因 | 复用的是职权不足句（`需…级职权` / `需…及以上职权才能办理…`），意思是不做事但原因写成级别不够 | 方案 A（不改文案）：维持复用现成职权句，零新增；方案 B（若您允许新增一句固定提示）：统一为一句固定说明在押停权原因（具体措辞由您定）。注：目前人物卡 `interact`/`polAct`/`startScheme` 在押提示统一复用 `这纸文件落不到你手里`，若您选方案 B 也可一并替换成同一句新提示 | 3 处（`intl.canAct` 1、`policy.canOp` 1；`policy.act` 复用现成权限句） | 在押约 9 个月里外交与政策按钮的 `title`/禁用后缀（及人物卡停权句若选 B） |
