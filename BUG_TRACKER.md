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

## 二、已定位待修 / 待复现问题（下一批及后续批次处理）

| 编号 | 级别 | 模块 | 问题摘要 | 证据 / 源码位置 | 状态 | 下一步方案 |
|---|---|---|---|---|---|---|
| BUG-012 | P1 | `appoint` 提拔亲信（49807 起 `done` + 63988 `applyInteractImpact138`） | 结果文案称「把他推到关键岗位上/被你扶了上去」并挂晋升叙事，但 `title/tier/terms/jur/level` 与职位 holder 全未变 | 源码已核：只改好感/信任/恩情、`closeTag` 与门生边 | 已坐实待修 | 运行时先复现留证；复用 `npcMoveUp`/`applyAmbRung` 真实落子晋升与邸报，并加目标层级/管辖权限上限 |
| BUG-013 | P1 | `suppress` 打压排挤（49769–49783） | 目标级别 ≥ 玩家但 `tier!==postTier()` 时 `need` 放行；跨层级跨辖区把别人直接改 `transfer` 去闲职 | `need` 条件 `npcRankFine(n)>=G.rank && n.tier===postTier()` 漏不同 tier | 已坐实待修 | 运行时复现不同 tier 高官被打压；按任免权限矩阵限制本级可任免范围与管辖关系，越权走正式失败/反噬而非改状态 |
| BUG-014 | P1 | `frame` 安排罪名（49791 一带） | 只查 `G.rank>=5` 与目标 `active`，对目标层级无硬上限；需核查调查权限矩阵与「不靠概率一键定命运」 | 源码定位，反噬分支在 48539–48552 | 待复现 | 运行时测高职目标、跨辖区、连续重复发动、在押/终局、调查结案与构陷败露反噬全链 |
| BUG-015 | P2 | `schemeThird`（50283–50295） | 挑第三方只查 `n.alive` 未查 `status`，可能把服刑/退休者拉进离间后果 | 静态定位 | 待复现 | 定向构造后收紧为 `active`（或符合剧情身份的合理状态）并回归 |
| BUG-016 | P2 | `applyAmbRung` `displace`（47193） | 顶替现任时筛选未查 `x.status==="active"`，可能把同名非在职旧档案改 `retire` 而真现任仍在 | 静态定位 | 待复现 | 收紧筛选 `x.status==="active"` 并验副国级递补正常 |
| BUG-017 | P2 | `perform` 失败提示（35011–35020） | `!canDo(a)` 一律 toast「精神还没回过来，歇一格再看」，把职级/职权/在押门禁误报成精力不足 | 源码定位（门禁逻辑批 1 已修好） | 待文案批准 | 已在给用户的文案清单中提出：改显示 `actionGate(...).blockedReason` 或 `actionBlockWhy` 现成原因；获批后实施 |
| BUG-018 | P2 | 在押期间界面按钮禁用态显示 | `actionButtons`/`policy`/`intl` 界面层部分按钮只按等级画禁用原因（如 `HX.policy.actionButtons` 第 119000 行先判 `lvl<req` 不查 `canOp`，在押时若 `lvl>=req` 才走 `canOp`） | 批 1 只保证 `canOp/act` 执行层一致拦截；`policy.actionButtons` 在 `lvl>=req` 时已走 `canOp` 会显示 `title` 原因，但按钮文字后缀用 `c.why`（现成字符串） | 待复核 | Task #5 真实 UI 验收时逐页看按钮禁用态与提示一致性，需要改措辞处统一列文案清单报批 |
| BUG-019 | P1/P2（待核） | 存档字段补全与状态史非枚举压缩 | 批 1 已验 `SAVE_DEFAULTS` 补全与 `continueGame` 往返，但长局后 `statusHistory`/`lifeEv`/`worldArc` 压缩块在 100/300 年体积与读回一致性未测 | 历史记录曾有 2004 年 4.49MB 配额教训，后做分块压缩至峰值约 3.5–4.5MB | 待复现 | Task #6 在 30/100/300 年分别实测 `save` 字符数、`SAVE_FAIL` 为空、读回后关键账一致 |
| BUG-020 | P2 | `probe-meet` CALL 项 | `CALL 点名摇摆者 no swing`（1.3.14 起基线既有失败） | `_dev/接管进度.md` 1.3.14–1.4.1 三次记录一致 | 基线既有观察 | Task #4/#7 单独定位 `meetCall` 对摇摆者的判定逻辑，不用改断言糊弄 |
| BUG-021 | P3（测试硬编码） | `_audit_events` E1 / `probe-artmatch` A1 / `_audit_events2` R1 | 前两者硬编码「200 条事件」（1.3.14 起为 208 条）；R1 用单出身口径判 rank0 市级起点 | `_dev/接管进度.md` 1.3.14 记录 | 基线既有观察 | 核实后修测试硬编码为 `EVENTS.length` 与 `postTier` 口径，不动事件业务逻辑 |
| BUG-022 | P2（待查） | `smoke.mjs` 末尾 `Cannot read properties of null (reading 'world')` | 历史观察项：冒烟脚本收尾读取空 `G` | 上轮压缩前观察记录 | 待复现 | Task #5/#7 重跑冒烟确认是脚本清理时序还是游戏内空指针 |

## 三、文案 / 提示语待批清单（未批准前不改任何界面文字）

> 按用户规则：面向玩家的提示语、说明文字改动先列「现在 → 建议改为 → 处数 → 影响面」获批再动。批 1 所有新门禁均**复用代码已有字符串**，未新增文案。

| 项 | 现在（界面原文） | 建议改为（全部取自代码已有字符串或规则模板，待您拍板） | 处数 | 影响面 |
|---|---|---|---|---|
| 文案-1：`perform` 被门禁拦截时的 toast | `精神还没回过来，歇一格再看`（休息动作以外的所有失败） | 优先显示该动作自己的 `actionGate` 现成 `blockedReason`（如 `这纸文件落不到你手里`、`不是你管的那个口子`、职级/月份/冷却各门禁的既有原因）或 `actionBlockWhy(a)`；只有纯精力不足时才保留 `精神还没回过来，歇一格再看` | 1 处函数（`perform` 内），覆盖全部行动卡 | 所有职级/部门/月份/在押拦截的点击反馈；不再把「没权/职级不够」误说成「累了」 |
| 文案-2：在押期间 `HX.policy.canOp` / `HX.intl.canAct` 禁用原因 | 复用的是职权不足句（`需…级职权` / `需…及以上职权才能办理…`），意思是不做事但原因写成级别不够 | 方案 A（不改文案）：维持复用现成职权句，零新增；方案 B（若您允许新增一句固定提示）：统一为一句固定说明在押停权原因（具体措辞由您定） | 3 处（`intl.canAct` 1、`policy.canOp` 1；`policy.act` 复用现成权限句） | 在押约 9 个月里外交与政策按钮的 `title`/禁用后缀 |
