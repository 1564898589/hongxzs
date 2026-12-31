# 《红线之上》全代码与游戏逻辑审计报告（FULL_AUDIT_REPORT）

> 口径：问题分级 P0（崩溃/存档损坏/严重数据污染）、P1（核心玩法失效/重大逻辑错误/严重越权或数值失衡）、P2（普通功能/交互/显示）、P3（细节体验）。每条注明「现象与运行时证据 → 根因 → 修复 → 回归」。未修复项一律留在 `BUG_TRACKER.md`，不提前写「已解决」。

## 批次 1：自检失真根因、NPC 失势越权居官、在押与终局正式权力黑洞

**测试证据**：`probe-audit-b1.mjs` 在批 1 补丁版 **17/17**（`_dev/audit-b1-evidence.json`），在精确 git HEAD `aac554b` **1/17**（`_dev/audit-b1-head-evidence.json`）；`_audit_gates` 全 ok；语法 83 块 0 错。

### B1-01 `debugCheckSaveMigration` 假读档（自检脚本根因失真）——已修复

- **现象与证据**：自检 `ok:false`、`before.facts=0 → after.facts=8`。读源码发现：
  - `readSave()`（原 76611 行）只做 `flushSave → slotRaw → inflateSave` 并**返回** `{raw:o}`，**从不给全局 `G` 赋值**。
  - 自检在 `localStorage.setItem` 后直接调 `readSave()`，从未执行 `G=s.raw` 或 `continueGame()`，随后跑的 `makeClosePeople` / `migrateSaveData()` / `after` 统计全在**旧内存 `G`** 上；`after.facts=8` 是旧 `G` 本来就有的 8 条 `policy_lg*` 事实，不是迁移塞的。
  - 另有三处测试缺陷：① 没清 `SAVE_PEND`，`readSave` 内的 `flushSave()` 会把旧 `G` 写回当前槽覆盖伪老档；② 把 `facts` 从 `SAVE_DEFAULTS` 删掉后，`before.facts` 人为变 0；③ `ok` 里含 `simRunYears(1)` 后的 `r.last.rank>=after.rank`，把**迁移正确性**与**后一年随机考核降级**绑成彩票断言。
- **修复**（不放宽断言，改测真实链路并加严）：
  - 写入伪老档前清 `SAVE_PEND/SAVE_DEFER` 与对应槽 `SAVE_IDB_MEM` 缓存；直接调用玩家真实读档入口 **`continueGame()`**，断言 `G!==oldG`（确实换成读档新对象）。
  - 双份老档实测：① 带 `facts` 老档——`facts` 条数与 id 序列逐项原样保留、`rank` 零漂移、`achievement` 漂移 `<1e-6`（`gainedByLoad===0`）；② `SAVE_DEFAULTS`（含 `facts`）全删老档——补出合法容器（`badType` 空）、`facts` 为 `[]` 且不凭空发奖、`checkSaveShape` 无漏登（`miss` 空）、`noLadder`/`dupFacts`/`noBehav` 全空。
  - 去掉随机降级彩票断言，换成更强的「载入零漂移 + 迁移后 `simRunYears(1)` 不死锁（`!r.stopped`）、无强制跳卡（`r.forced===0`）」；同时修返回字段 `yearAfter` 原读 `r.last.year`（`simSnapshot` 实际字段是 `y`）恒为 `undefined` 的小错。
  - 删除自检里刷控制台的调试 `console.log`，失败原因统一进 `flags` 便于自检面板显示。
- **回归**：`probe-audit-b1` 第 1、2 组 PASS（连跑两次沙箱均 `ok:true`）；纯 HEAD 基线上该两组 FAIL，证明断言真实有效。

### B1-02 `debugCheckOriginScenes` 层级口径过时（自检脚本根因）——已修复

- **现象与证据**：3 条 `「下面报上来的数」/「市长的讲话稿谁执笔」/「一个借调名额」的职级窗口（0~0）与层级 town 对不上`。
- **根因**：三事件为**市级起点 rank 0** 专属，经 `EVENT_RANK` 写入 `cond.rankMin/Max=0` 且运行期 `e.tier=["city"]`。真实判据 `condOk/condFail` 与事件池过滤（原 35144、35471 行）都用 `postTier()`；`postTier(rank)`（6816 行）对 `rank=0` 走 `originBandOf(G.origin)` 返回 `city`。自检却写死查静态表 `ROLES[lo].tier`，而 `ROLES[0].tier` 恒为 `"town"`（`ROLES` 不区分出身分轨）。实测 `condFail` 为空、`condOk` 为 true，即业务引擎完全正确。
- **修复**：自检改用 `postTier(lo)`（与真实事件过滤 `e.tier.indexOf(postTier())` 同源），`selfOk`、`cross.length===0`（不串门）、一生一次 `cd>=100||once`、报到文唯一性与接入开局页等所有其余断言原样保留。
- **回归**：`OriginScenes` `ok:true, flags:[]`；基线上仍精确复现那 3 条旧误报。

### B1-03 `debugCheckTrendLayer` 第③组跳过会议收尾（自检脚本根因）——已修复

- **现象与证据**：`flags:["真局那一条：结完案没把新月开起来"]`。逐年轨迹显示 `i=3` 时 `dAction="promote", meetElect=true`：`confirmYear()` 进入 `startPromoteElection(d)` 打开**会议选举**（`G.screen="meeting"`，`month` 仍为 12），测试却立刻断言 `month===1`，然后 `simDrainUi()` 直接把会议清空，下一轮又硬写 `G.month=12;G.year++` 跳年。`apprHist` 实际已正常记 4 张且年份递增。
- **真实机制**：`startNewYearMonth()`（`G.month=1; startOfMonth()`）只在 `afterYearDecision`、`applyTrackPick`、会议选举结束回调与 `electFinish` 里调用。`simDrainUi()` 只清屏不结算会议。
- **修复**：在 `confirmYear()` 后、`month!==1` 断言**之前**插入有界驱动循环（上限 90 步，防死循环）：`screen==="meeting"` 走 `simMeetDrive()`、`screen==="election"` 走 `simElectDrive()`、`pickTrack` 走 `simCloseHead()`，直至到达新月或终局。原有 `G.year===yb`、`G.month===1`（非终局时）、年报 3 张以上、数值范围与年份严格递增、`n>=3` 断言**一条未删全部保留**，反而补上了「晋升会议选举闭环到新月开启」的真实端到端验证。
- **回归**：`TrendLayer` `ok:true, flags:[]`；基线上仍精确复现旧失败。

### B1-04 `npcAtTitle` 黑名单漏判 + 偏好 `close` 导致落马者压过继任者（P1）——已修复

- **现象与证据**：原 10286 行只排除 `alive===false / retire / removed`。运行时探针给同一个 `__专席探针__` 分别设 `investigate/jailed/convicted/transfer/released`，`npcAtTitle` **全部返回该人**；若旧落马者 `close=true` 且排在名册前，还会通过 `if(x.close&&!hit.close)hit=x` 压过同 title 的 `active` 继任者。
- **影响链**：`nomSeats`（10396/10407）、干部任免/提名（40720 一带）、`electNomination`（73489 `if(who&&...)` 能处理 null，但收到错人会推错人）。
- **根因**：名册允许并存「旧非 active 人（`title` 故意保留作档案履历，`displayNpcOffice` 据此显示「原任」）+ 新 `active` 继任者」，座位查找却用黑名单而不是在职白名单。`seatHolder`/`fillWorldVacancies` 早已用 `status==="active"`，造成同一份名册两套口径。
- **修复**：`npcAtTitle` 改为 `if(x.alive===false||x.status!=="active")return;`（与全局既有 `isNpcActive` 完全同义；active 候选人之间原有的 `close` 偏好不动）。`npcAtTitle` 的调用方均已处理 `null`。
- **回归**：`investigate/jailed/convicted/transfer/retire/removed/released` 七种状态全部返回 `null`，`active` 正常返回；非 active `close` 不再挡住 active 继任者。

### B1-05 `buildLeadership` 黑名单兜底 + `runAudit` 检查失效（P1）——已修复

- **现象与证据**：`buildLeadership`（原 47357 行）第二重兜底只排 `retire/removed`，会把 `jailed/convicted/investigate/transfer` 者选进中央领导班子，并无条件覆写其 `p.place="云津市·"+L.dept` 和 `p.jur`（服刑人员档案单位被改写成现任部委）。基线探针实测 `leadershipEmptyNotJailed:false`。
- **附带发现**：`HX_STATE.runAudit`（105997 行）查领导班子时找 `L.wid===n.id || L.id===n.id`，而 `buildLeadership` 产出的元素结构是 `{post,dept,npc}`（存 `npc` 引用），导致这项审计**从来没匹配到过任何人**（基线 `runAuditCatchesJailedLeader:false`）；`isOff(st)` 也漏了 `jailed/convicted/transfer/suspend`。
- **修复**：去掉黑名单兜底只留 `x.alive && x.status==="active"`（空椅不塞非在职者，交给正常补位找 active 人，注释里「宁缺不造假人」原则保持）；`runAudit` 增加 `(L.npc && L.npc.id===n.id)` 匹配，`isOff` 改为 `st!=="active"`。
- **回归**：无 active 持有人时对应职位 `npc:null`；放入 active 继任者后 `entry.npc.id===succ.id`；把 active 领导改成 `jailed` 后 `HX_STATE.runAudit()` 能准确报出该 `G.leadership` 异常行。

### B1-06 `openMeeting` 与会者过滤漏非 active，服刑者主持会议（P1）——已修复

- **现象与证据**：`openMeeting` 内 `seated(wid)`（原 38752 行）用黑名单 `status!=="retire"&&status!=="removed"&&status!=="dead"`。`roll`、`delegs` 的 `extra/near` 补人池虽然用了 `active`，但 `boss/disc/rival/peers/staff` 熟人池和 `hostId`（`hostTag==="boss"` 的班长席位）全走 `seated`。
- **运行时证据**（纯 HEAD 基线探针）：把 `boss` 设为 `jailed`、其他熟人设为 `investigate/convicted/transfer` 后，`openMeeting("standing",{force:true})` 的 `roll`（6 人）里出现 4 个非 active id（`["n1","probe_b1_holder","n2","n3"]`），且 **`hostId` 就是 `jailed` 的 `n1`**（`hostOk:false`）。
- **影响**：被免职/停职审查/服刑的人照常参会、投票、进代表团，甚至主持常委会/书记办公会，直接违反总指令「无权限者不执行越权操作」「失去职位后不得保留正式权力」。
- **修复**：① `seated` 改为 `p.status==="active"`（连带修好 `hostId`：班长非 active 时落到 `pool` 里职级最高的在场 active 人主持，见原 38788–38796 行既有兜底）；② `openMeeting` 入口守卫补 `playerCustody()`，玩家自己在押期间不能召集主持会议。
- **回归**：5 种非 active 状态（含 boss 为 jailed）全部不在 `roll`、`hostId`、`delegs` 序列化内容中出现；同一批人恢复 `active` 后 `hostId` 正常等于班长 `wid`（阳性对照 PASS，证明不是把会议永久关掉）。

### B1-07 `nomSeats` 熟人座位 `byWid` 漏非 active（P1）——已修复

- **现象与证据**：原 10413 行 `if(!p||p.alive===false||p.status==="retire"||p.status==="removed")return;`。基线探针把 `boss`/`rival`/`peers` 指向 `jailed`/`convicted` 者，`nomSeats` 返回的座位里含 `"n1:jailed"`、`"n2:convicted"`。同函数 10430 行的盟友/靠山分支早已写 `p.status!=="active"`，唯独 `byWid` 漏了。
- **影响**：停职/服刑/闲职者继续占提名桌的 `seatVoice` 权重参与 `nomination` 计分，影响玩家与 NPC 的提名晋升。
- **修复**：`byWid` 改为 `p.status!=="active"` 跳过。
- **回归**：座位列表无任何非 active 的 `s.p`，且座位非空（阳性对照）。

### B1-08 `echoLiveCast` 把落马/服刑者当「如今在纪检线上」（P1）——已修复

- **现象与证据**：`echoLiveCast`（原 26156 行）过滤 `p.alive && status!=="retire" && status!=="removed"`，下游 `echoPickForm` 用 `/纪|审计|组织|巡|法|政/.test(p.title||"")` 判断此人现在纪检/法政线上以触发 `reopen_case`（旧事回查）。由于落马/服刑者故意保留旧 `title`，一个**正在服刑的前纪委书记**会被旧事系统当成「现任纪检干部」去重启旧案。
- **修复**：`echoLiveCast` 改为 `p.alive && p.status==="active"`。
- **回归**：服刑中 `title="纪委书记"` 者与一名 `active` 当事人同传进 `echoLiveCast`，结果只含 `active` 当事人 1 人。

### B1-09 调查未查实「文案去闲职、状态回原职」+ `transfer` 永不到龄退休（P1）——已修复

- **现象与证据**：
  - `resolveInvestigation` 未查实分支（原 49090 行）写 `p.status="active";p.note="";`，推送文案却是 `"p.name+"的事算是过去了，听说换了个清闲位子。"`——`title` 原封不动，状态回 `active`，照样占着原正职进 `npcAtTitle`/会议/提名，原正职也不会补新继任者。
  - 既有 `transfer`（闲职调任，如打压排挤 49776 行所设）在 `livingTickYear` 里走 `p.status!=="active"` 分支，只按高龄扣血/自然死亡处理，**永远不在 60/63 岁退休**，无限期挂在「已调任」状态里。
  - `investigateTick`（原 48534 行）结案后给玩家证据减值的分支写 `else if(p.status==="active")`，改成 `transfer` 后若不一起改会漏掉「查完了没事，你那一页轻了一截」的证据结算。
- **修复**：
  - 未查实分支落 `p.status="transfer"`、`p.note=absYear()+"年调整岗位"`、`p.caseUntil=null`，保留原文案（不新增任何文案），与 `suppress` 去闲职完全同一口径；原正职空出来交给 `fillWorldVacancies` 补 active 继任者；档案 UI 既有 `displayNpcOffice` 显示「原任：X」、`displayNpcCondition` 显示「现状：已调任，另有其任」，状态史由 `hxStateSweep` 自动记录 `previousOffice` 与 `statusHistory`。
  - `livingTickYear` 的 `p.status!=="active"` 分支补：`transfer` 且 `p.age>=` 分层退休年龄（town/county/city 60、prov 63、nation 65、state 68）时调 `npcRetire`（复用既有退休与讣闻/风闻逻辑，不新建函数）。
  - `investigateTick` 证据减轻分支改为 `else if(p.status!=="removed")`，覆盖 `transfer`。
- **回归**：固定 `r.chance=false` 走未查实分支，`status==="transfer"` 且出风闻；设 `tier="town", age=65` 跑 `livingTickYear()` 后 `status==="retire"`。

### B1-10 玩家刑事强制措施 `crimeCase` 期间正式权力全面失控（P1 严重越权）——已修复

- **现象与证据**：`playerCaseStart` 立案即写「同日被依法采取强制措施」，阶段 `investigate → sue → trial → convicted → appeal → final(endGame("fall"))` 由月度 `playerCaseTick()` 推进（约 9 个月）。但全文除案件自身 5 处外没有任何系统检查 `G.flags.crimeCase`。
- **纯 HEAD 基线运行时复现**（同一探针全抓出）：
  - **工作/职权动作**：`canDo` 漏 30+ 项正式工作动作（抽样前 5：`meeting, convene, petition, research, invest`），`perform(workA.key)` 在押照样执行并改变时段/状态（`performBlocked:false`）。
  - **年度晋升/选举**：`planDecision(95)` 在押期间跨职级返回 `1:promote, 3:promote, 5:promote, 8:promote, 11:elect, 12:elect, 13:elect`——**被采取强制措施的人年底照样提拔、照样上换届选举台**；且 `stallTick` 满 3 年停滞还会给他平调交流。
  - **外交职权**：`HX.intl.canAct`/`act` 在押返回 `ok:true`，`act` 实际执行成功（基线日志：「对铁岭汗国进行国事访问，双边关系升至 45（耗 8 精力）」，正常扣精力、改双边关系、发新闻）。
  - **政策职权**：`HX.policy.canOp`/`act` 在押返回 `ok:true` 并实际生效（基线日志：「已报送《对外开放与外贸稳规模》基层执行反馈（东澜省）：下年度执行修正 +4%」）。
  - **私下与会议动作**：`interact`、`startScheme`（照样扣 6 精力开局）、`openMeeting` 在押全部照常执行。
- **根因**：司法链作为 1.3.8 后加模块只写了「时间推进 → 判刑终局」，没有接入正式权力判定层；`actionGate` 11 道门禁只管职级/部门/月份/冷却，没有「人身自由与在职状态」这一前置闸门。
- **修复**（统一权限口径、不新造提示文案）：
  - 新增全局 `playerCustody()`：`G.flags.crimeCase` 存在且 `stage!=="final"` 为真（`final` 同时会触发 `endGame`，由 `G.ended` 接管）。
  - `actionGate`：在 `!a` 判断后第一时间拦截 `G.ended || playerCustody()`，返回**已有现成字符串** `"这纸文件落不到你手里"`。
  - `canDo`：拦截 `!G || G.ended`；在押时**只放行纯休整 `cost<0`**（`G.energy<98` 与昼夜判断同原逻辑），工作/职权动作（`cost>=0`）一律 `false`。保留休整通道是为了让玩家在押约 9 个月里能正常过时段、过月，等司法程序推进到终审 `endGame`。
  - `planDecision`：在 `promoAudit` 后拦截返回 `{action:"stay", custodyHold:true, why:"再压一压"}`（`why` 与字段全部复用现成值，`promoStayLabel` 输出既有句式）；`stallTick` 对 `d.custodyHold` 直接 `return null`，不再累积平调/退二线/停滞终局，也不落 `fire/demote` 处罚（法律后果由专案链负责）。
  - `HX.intl.canAct`：加 `!G || G.ended || playerCustody()` 拦截，复用既有职权不足文案公式 `"需"+LVL_NAME[m.lvl]+"及以上职权才能办理「"+m.n+"」"`；`act` 内部本来就调 `canAct`，自动同源拦截且不扣精力、不写 `actYear`。
  - `HX.policy.canOp` 与 `HX.policy.act`：两处都加 `G.ended || playerCustody()`，复用各自现成的 `"需"+LEVEL_NAME[req]` 和 `"权限不足：..."` 文案，保持界面禁用态与执行层完全一致。
  - `startScheme`（开头直接 return，不扣精力不入局）、`interact`（开头直接 return）、`openMeeting`（开头直接 return）均加 `G.ended / playerCustody()` 守卫。
- **回归**：
  - 在押期间工作 `canDo` 0 泄漏、`actionGate` false、`perform` 后精力/时段/队列零变化；纯休整在 `energy=50` 时 `canDo` 仍为 true。
  - 8 个职级（0~13 覆盖乡/县/市/省/国）`planDecision(95)` 全部 `stay` 且带 `custodyHold`；清除案件后 `planDecision` 不再带 `custodyHold`（阳性对照）；`stallTick` 返回 `null`。
  - `intl.act`、`policy.act` 在押均 `ok:false` 且不扣精力、不改年度记录；`startScheme`/`interact`/`openMeeting` 零副作用；未涉案时 `startScheme` 阳性对照正常起计。
  - 在押状态按月推进 `playerCaseTick()`，依次走完各阶段到达 `final` 并触发 `G.ended` 终局——证明没有因为封权把玩家困死在无限循环里。

### B1-11 终局 `G.ended` 后部分执行层函数仍可动世界（P2，随 B1-10 同源修复）——已修复

- **现象与证据**：`canDo(a)` 本身不查 `G.ended`（只靠 `perform` 入口挡），直接调 `canDo`/`HX.intl.canAct` 在 `G.ended` 时仍放行（基线 `endedBlocksCanDo:false`，`intl.canAct` 在 `ended` 下也是 `ok:true`——见 `baseline` 探针 `endedBlocksIntl` 项在批前代码同样失败；`_diag2` 早期也测得 `G.ended` 下 `HX.intl.actOk:true`）。
- **修复**：`canDo` 开头 `if(!a||!G||G.ended)return false;`；`actionGate` 同步挡 `G.ended`；`HX.intl.canAct`（故 `act` 也挡）、`HX.policy.canOp/act`、`startScheme`、`openMeeting`、`interact` 全部纳入 `G.ended` 守卫。
- **回归**：探针「G.ended 后 canDo/intl 正式动作门禁生效」PASS。

---

## 批次 2：统一正式权力管辖矩阵、`appoint` 真落子防刷、记忆类别纠偏与档案卡真实入口接管（2026-12-31）

**基线推进说明**：并行会话已将 1.4.2 正式提交（含我方批 1 `db7fce4`），批 2 基于新 HEAD `d8a7794`（`GAME_VERSION=1.4.2`、`build 2026-12-31.169`）开发与做阴性对照；批 2 未升版本号。

**测试证据**：`probe-audit-b2.mjs`（30 项断言）在批 2 补丁版 **30/30**（`_dev/audit-b2-evidence.json`），在批 2 前纯 HEAD `d8a7794` **6/30**（`_dev/audit-b2-head-evidence.json`——24 项 bug 断言全部失败，通过的 6 项全部为预先设定的阳性对照）；批 1 永久回归 `probe-audit-b1.mjs` 复跑 **17/17** 无回退；`_audit_gates` GATES/DUPS/EVGATE 全 `ok:true`；`chk.mjs` 83 script 语法 0 失败、裸 LF 0。工作区 `index.html` 哈希与干净 HEAD 补丁 blob 完全一致（`1c01e13f...`），提交零混入并行改动。全程**零新增面向玩家的文案**。

### B2-01 `appoint` 提拔亲信「假提拔」+ 同一人无限重复刷属性（BUG-012，P1）——已修复

- **现象与基线运行时证据**：原 `done`（49846–49853）只加 `rel.like+18/trust+15/favor+2`、`G.stats.peers+2`、`n.closeTag=n.closeTag||"appointee"`、`n.note` 与一条 `good` 记忆，再靠 `applyInteractImpact138` 建门生边；**`n.tier/title/level/place/jur/terms/lifeEv` 完全没变**，返回文案却写「被你扶了上去」。另外当 `n.closeTag` 原本是 `"staff"`/`"peer"` 等非空值时，`n.closeTag||"appointee"` 保留原值，`need` 里 `n.closeTag==="appointee"` 永远为假 → 可无限重复提拔。基线探针实测：首提后职务原封不动，第二次 `interact` 再扣 8 精力，把 `like` 从 29 刷到 48、`trust` 68→84、`peers` 22.6→24.6、`favor` 2→4；且无任何邸报/风闻（`rumorHit:false`）。
- **根因**：`INTERACT` 里 `appoint` 是早期写的「关系加成动作」，未接入后来成熟的世界阶梯晋升机制；防重复错用了「圈层标签 `closeTag`」（它身兼 `boss/peer/staff` 等多个含义）。
- **修复**（复用成熟机制，零新文案）：
  - 新增纯函数 **`appointTargetPost(n)`**（零随机消费，`need` 与 `done` 共用同一结果）：候选岗位来自运行期 `W_TITLES`，用全局统一尺 `npcGradeRank` 筛选「严格高于现职 `curG < cg`、且严格低于玩家职级 `cg < G.rank`、岗位层级不超过玩家 `myTierLevel()`」；排序先同层后紧邻上一层（跨层最多高 1–2 档），按职级升幅升序；只返回 `!seatHolder(tier,title)` 的空位（与 `fillWorldVacancies` 同一查座口径，不顶人、不造同名双 holder）。无合规空位返回 `null`。
  - `need` 增加 `if(n.appointedByPc||n.closeTag==="appointee")return "他已经是你提拔上来的人，再提一次也还是这一位"`（原句）与 `if(!appointTargetPost(n))return "他不在你的下级位子上，这个位子你给不了"`（原句），保留原 `G.rank>=4`、active、下级与 `trust>=30` 门槛。
  - `done` 成功时调用既有 **`applyAmbRung(n,{tier,title},out)`** 真实改写职务/层级/`place`/`jur`/`terms` 任期并写 `promotion` 生平；再照抄 `livingTickYear`/`cadreSettle` 的发布方式 `out.forEach(pushRumor)` + `gazettePersonnel(out)` 发风闻与邸报；设自有布尔字段 `n.appointedByPc=true`（不动原 `closeTag` 圈层标签，随档 JSON 持久化），保留原好感/信任/人情/`peers` 奖励、`done` 内原有的那一条具体提携记忆与门生边（因终身只能提一次，刷属性自然消失）。`done` 内对绕过 `need` 直接调且 `!post` 的情况也做了防御性拒绝。
  - `publicWord`（39002）改为 `if(n.closeTag==="appointee"||n.appointedByPc)`，原句「你提上来的人，当众不会驳你」对提拔后仍保留 `staff` 标签的人也生效。
  - 不调用重型 `fillWorldVacancies`：原单位空出的位子留给年末既有补位机制统一补人，避免单次私下操作带出无关新人风闻。
- **回归**：A1–A4 共 5 组断言全 PASS（预览与落子完全一致、`terms` 新增一条当前年新任期、`jur/level` 同步、该座 active 持有人唯一且是他、`lifeEv` 有 promotion、`rumor` 含其新职务、门生边 `patron a===PC_ID` 建成、`publicWord` 命中、JSON 往返字段不丢且只有 1 条具体提携记忆；二次提拔属性/精力/任期零变化；无空位时不改职不扣精力；D20 失败不落子）。基线上前 5 组中 4 组失败（1 组「D20 未过」属两侧都应通过的阳性对照，基线正常通过）。

### B2-02 `suppress` / `frame` 跨层级与跨辖区越权（BUG-013 / BUG-014，P1）——已修复

- **现象与基线运行时证据**：
  - `suppress.need` 原条件 `npcRankFine(n)>=G.rank && n.tier===postTier()` 含 `&& n.tier===postTier()`：目标级别不低于你、但 `tier` 与你不同即放行。且 `npcRankFine` 靠标题里有没有「副」字做 ±1 修正（`常务副县长` 被算成 2 而非 3），不如 `npcGradeRank` 精确。
  - 对同 `tier` 但已交流到外辖区（`n.jur` 为外县地名）的人，原 `need` 也完全不管。基线实测：县长（`G.rank=4`）对跨 tier 的 `city` 副职对象与 `jur="外县探针县"` 的副县长执行 `interact` 均成功把对方改成 `status:"transfer"`、精力从 100 扣到 92。
  - `frame.need` 原只查 `G.rank>=5` 与 `active`。基线实测 `G.rank=5` 对平级对象执行 `frame` 直接成功，把对方改成 `status="investigate"`、精力扣到 90。
- **修复**：
  - 新增纯函数 **`formalPowerWhy(n,kind)`** 返回 `null`（有权管）或现成提示串：
    1. `npcGradeRank(n)>=G.rank` 或目标 `TIER_LEVEL[n.tier]` 高于玩家当前 `postTier` 的 `myTL` → `suppress` 返回原句 `他与你平级或更高，你压不动他`，`frame` 返回原句 `你的位子还不够高，安排不了这种罪名`；
    2. 非 `close` 对象若 `n.jur` 与 `W_PLACE[n.tier]` 不一致（已被跨地区交流调出原单位）→ 返回 `actionGate` 既有原句 `不是你管的那个口子`。
  - 两个 `need` 在原 `status==="active"`（及 `frame` 原有重复立案检查）之后接 `formalPowerWhy`，其余 D20 `rate`、精力成本、`done` 概率与后果**一概不改**：
    - `suppress` 只对**本辖区正式下级**可把人调闲职（`transfer`）；
    - `frame` 成功依然只进入 `status="investigate"`、`caseBy="power"`、`caseUntil = now + 2~4 月` 的调查期，**绝不当场定罪/撤职**，后续交由 `investigateTick → resolveInvestigation` 按目标自身廉洁概率判定，未查实有既有反噬。
- **回归**：跨 tier 平级/上级、外辖区 `jur`、平级 `frame` 三组在基线全部越权成功、补丁版全部被 `need` 与 `interact` 双重拦截且不扣精力不改状态；本辖区下级 `suppress` 仍正常去闲职、`frame` 下级仍正常进入 2–4 月调查期（阳性对照不被误伤）；对已立案对象重复 `frame` 拦截。另实测边界：city 出身的 `rank 4` 走 `orgTrackPost`（市政府办公室主任，`postTier="city"`，`myTL=2`），所以判层级统一用 `TIER_LEVEL` 与 `postTier` 而不用静态 `ROLES` 猜。

### B2-03 `polCheck` / `polAct` 在押可请托与「挡风洗案」，且服刑/一审盟友能出面挡风（BUG-023 / BUG-024，P1，批 2 新发现）——已修复

- **现象与基线运行时证据**：`polCheck` 原完全不检查玩家 `G.ended` 或 `playerCustody()`。基线探针在设置 `crimeCase`（在押）后调用 `polAct`：先 `shelter` 再 `ask` 真实生效——纪律 `40→34`、审计 `40→32`、风闻 `40→29`、嫌疑 `30→24`（靠盟友把自己在押涉案的压力洗低），同时还 `trust:44→46`、`ach:28→30`（请托办事加政绩信任）、精力 `100→91`。此外 `polCheck` 原写 `if(kind!=="shelter"&&n.status!=="active")` 特意豁免了 `shelter` 的在职要求，基线实测 `jailed`（服刑中）与 `convicted`（一审已判）的盟友执行 `shelter` 均返回 `ok:true` 并真实削减玩家压力项。
- **根因**：`polAct` 把 5 种动作当作「纯私人关系往来」处理，忽略了 `ask` 加的是组织信任/政绩、`shelter` 改的是官方纪律/审计/嫌疑指标（本质仍是借权力网络影响组织处理结果）；同时对帮忙出面的 `shelter` 方缺少「他本人在押/在查/已撤职就没有出面名分」的校验。
- **修复**（只改 `polCheck` 一处，UI 与执行自动同源）：
  - `polCheck` 在 `def/n` 检查后加 `if(!G||G.ended||(typeof playerCustody==="function"&&playerCustody()))return {ok:false,why:"这纸文件落不到你手里"};`（原串）。
  - 新增 `if(n.status==="jailed"||n.status==="convicted"||n.status==="investigate"||n.status==="removed")return {ok:false,why:"他眼下不在位子上，这名分落不下去"};`（原句），保留原 `kind!=="shelter"&&n.status!=="active"`——因此非在押时退休 `retire` 老领导出面 `shelter`（个人威望、属非正式人脉）仍保留，与「退休留人脉不留正式行政权限」一致。
  - 因 `polMenuBlock` 每个按钮都调 `polCheck` 画 `disabled` 和 `chk.why`、`polAct` 首行调 `polCheck` 拦截后才扣精力和写冷却，一处修复三处同步。
- **回归**：非在押且关系达标时 `ask`/`shelter` 正常 `ok:true`（前置阳性对照 PASS）；进入在押后连点 `shelter`/`ask` 后精力、纪律、审计、风闻、嫌疑、信任、政绩与冷却表**全部零变化**、`polMenuBlock` 5 个按钮全 `disabled` 且显示现成原因；四种非自由/非在职状态的 `shelter` 全拒且不扣账，而同组全新盟友在 `active` 与 `retire`（非在押）下 `shelter` 正常生效、`retire` 的 `ask` 仍被拒。

### B2-04 `interact` 把打压/构陷/敲打成功写成「恩情」，并给没经历事件的人写记忆（BUG-025，P1/P2，批 2 新发现）——已修复

- **现象与基线运行时证据**：`interact` 末尾统一 `remember(n,act.name+(ok?"":"（似乎有所保留）"),ok?"good":"")`。基线实测：
  - `suppress` 成功后目标记忆为 `["good:打压排挤:7"]`（`MEM_META.good`：`k:"恩情", w:78, att:"记着这份好", imp:+7`）——同一次操作刚给他 `like-25`、设了 `rival` 梁子，却在他心里记了一笔 `imp:+7` 的**恩情**！
  - `investigate`（暗中查访）`ok`（叙事明写「没惊动/未抓到什么实据」的暗中调查成功分支）也照样给对方写 `cls:"good"` 恩情（`imp:7`）；
  - `warn`（当面敲打成功 `like` 下降）写 `good` 恩情；`boundary`（划清界限）成功降好感也写 `good`；
  - `praise`（替他美言）`!ok` 分支注释明写「话没递上去，他自然没有反应」，却也写一条「替他美言（似乎有所保留）」。
  - 后果：代码本有成熟的负向记忆驱动链——`MEM_META.grievance`（`w:90, imp:-9`）满足 `hasGriev`/`hasGrievance`（`cls==="grievance"&&w>=45`）后，在谈话系统里 `calcVeil` 遮掩分 **+12**（对你更戒备）、`intentOf` 易转为 `yuan` 怨怼口风、低好感走 `COLD` 冷档；`npcStressYear` 统计近 3 年 `imp<0` 条数累加压力（每条 +2、最多 +8），压力 ≥60 触发 `TRAIT_DRIFT` 性格漂移。错写 `good` 让这套因果链对打压/构陷完全失效甚至反向生效。
- **修复**：新增纯函数 `interactMemCls(key,ok)` 返回 `MEM_META` 现成的类别码（或 `null` 表示不写通用记忆），`act.name` 与记忆文本一字不改：
  - `appoint`：`ok` 返回 `null`（`done` 已写具体提携记忆，不再叠一条通用「提拔亲信」），`!ok` 写 `""`（往来，imp 0）；
  - `praise`：`ok` 写 `good`，`!ok` 跳过（话没递上去他不记得）；
  - `investigate`：`ok` 跳过（暗中未惊动），`!ok` 写 `scheme`（算计/心里挂了号，`imp:-4`）；
  - `suppress` / `frame`：`ok` 写 `grievance`（积怨，`imp:-9`），`!ok` 写 `bad`（冲突，`imp:-6`）；
  - `warn`：`ok` 写 `warn`（敲打，`imp:-3`），`!ok` 写 `bad`；`probe`：`ok` 写 `good`，`!ok` 写 `scheme`；
  - `boundary`：写 `""`（往来，`imp:0`，客气保持距离，不算恩情也不结死仇）；其余联络动作（`visit/dine/gift` 等）保持 `ok?"good":""` 不变。
- **回归**：基线上「`investigate` ok 无记忆」「`investigate` !ok 有 `scheme`」「`warn` ok 有 `warn` 无 `good`」「`suppress`/`frame` ok 有 `grievance` 无 `good`」「纯函数映射含 `praise`/`boundary`」6 组全部失败；补丁版全部通过，且 `visit` 日常好感正向记忆阳性对照正常保留（基线也通过，证明没把好记忆一起关掉）。

### B2-05 `schemeThird` 与 `applyAmbRung displace` 非在职者混入（BUG-015 / BUG-016，P2）——已修复

- **证据**：基线实测 `schemeThird` 在 `t` 的盟友 `j1` 状态为 `jailed` 且 `alive:true` 时直接返回 `j1`（即使同派系也无 active 人选，返回一个 `jailed` 人）；`applyAmbRung` `displace` 在同名 `jailed`（排前）与 `active`（排后）并存时把 `jailed` 者改 `retire`、留下 `active` 旧现任与新官并存（`oldJ:"retire", oldA:"active"`）。
- **修复**：`schemeThird` 两处候选过滤改 `n.alive!==false && n.status==="active"`（调用处原本就有 `if(third)` 空值保护）；`applyAmbRung` `displace` 现任筛选加 `&& x.status==="active"`。
- **回归**：全非 active 时 `schemeThird` 返回 `null`、补入 active 同派系人时正常返回该 active 者；`displace` 后 `oldJ` 保持 `jailed`、`oldA` 变 `retire`、新官落座。三项在基线全 FAIL、补丁版全 PASS。

### B2-06 档案卡被后置脚本接管 + 在押下按钮看似可点但点击静默（BUG-026，P2）——已修复

- **现象与运行时证据**：批 2 首轮给旧 `function personMenuHtml`（64184）加了在押 `reasons` 后，探针在 `playerCustody()===true` 下调用 `personMenuHtml()`，仍测出 **18 个职权按钮中 8 个没有 `disabled`**。全文件检索发现：`index.html` **105607** 行 `takeover()` 用 `window.personMenuHtml = function(){ return dossierHtml(n, orig); }` 覆盖了它，真正出按钮的是 **`pactBlocks(n, rel)`（105425–105485）**，其 `reasons` 只判时段/精力/`a.need`，不查在押与终局。
  - 同时 `schemeLaunchBlock` 原只按 `d.req` 决定 `ok` 与 `onclick`，在押下渲染带 `onclick="startScheme(...)"` 的可点按钮；而 `interact` 与 `startScheme` 批 1 的入口守卫是 `return` 静默返回——玩家在押点这些按钮**没有任何提示就被吞掉点击**（基线实测 `interactToasts:[]`、`schemeToasts:[]`）。`personMenuHtml` 也漏了「够不着（`reachOf>=2`）」的按钮禁用原因。
- **修复**（全部复用现成串 `"这纸文件落不到你手里"` 与 `"以你现在的位子，够不着他"`）：
  - 真实生效的 `pactBlocks` 与回落备份的旧 `personMenuHtml` 的 `reasons` 首位都加在押/终局原因；旧版同步补 `reachOf` 够不着原因（真实 `pactBlocks` 本身对 `reach>=2` 直接返回说明卡，本就有边界）。
  - `schemeLaunchBlock` 增加 `var noPower=!G||G.ended||playerCustody();`，`noPower` 时 `ok=false`（不输出 `onclick`，`startScheme` 与 `sow` 的 `openSowPick` 全不出现）并在 `pact-rate` 位置显示 `这纸文件落不到你手里`。
  - `interact` 与 `startScheme` 入口把在押改为 `if(playerCustody()){toast("这纸文件落不到你手里");return;}`（`G.ended` 仍直接 `return`），执行层不生效同时给出明确反馈。
- **回归**：在押下 `personMenuHtml` 中 `interact(`/`polAct(` 按钮数恰为 `13+5=18` 且 18 个全带 `disabled`；`schemeLaunchBlock` 含现成停权句且无 `startScheme(`/`openSowPick(`；直接调用 `interact("...","visit")` 与 `startScheme` 在押零副作用且 `toast` 收到现成句；`G.ended` 下同样锁定，解除 `G.ended` 后恢复可用（恢复阳性对照 PASS）。

### B2-07 测试环境注意：`personMenuHtml` 接管链与 `simSandbox` 边界（方法论沉淀）

- 改界面按钮逻辑前必须先查 `window.<fn> =` / `takeover()` 是否有后置覆盖，并以运行时 `window.fn.toString()` 或按钮 HTML 实测为准（本批用探针实测抓出了 105607 接管层）。
- `interact` 内 D20 检定走 `HX.d20.forInteract`（`INTERACT_DICE` 开启的 5 个 key）；探针通过临时替换 `forInteract` 并 `finally` 恢复，在 `simSandbox` 内确定性测试成功与失败两个分支（`visit/praise/boundary` 不在 `INTERACT_DICE` 中，探针对其用纯映射断言或高概率实跑，不写依赖运气的硬编码断言）。

---

## 后续批次已定位、尚未修复 / 待验证的问题（转入 `BUG_TRACKER.md` 跟踪）

1. **`perform` 门禁失败提示误报为精力不足（BUG-017 / 文案-1，待用户拍板）**：`perform` 在 `!canDo(a)` 时非休息动作一律 toast `精神还没回过来，歇一格再看`，把职级不够、部门不符、月份不对、在押停权全说成精力不足。逻辑门禁批 1–2 已修好，改提示语属界面文案，须按用户规则获批后再动（拟复用 `actionGate` 现成 `blockedReason`）。
2. **在押/终局子系统按钮显示后缀（BUG-018，部分已修）**：人物档案内 `interact`/`polAct`/`startScheme` 按钮在押已全禁用并显示现成原因；`HX.policy`/`HX.intl` 页面按钮的禁用后缀措辞留 Task #5 真实 UI 点击验收逐页核对（文案-2 一并待批）。
3. **正式大会逐票关系/派系兑现与 `probe-meet` CALL 既有失败（BUG-020）**：`nomSeats`/`seatVoice` 的门生盟友加成已核实接通，但全部会议类型的逐票链路与 `CALL 点名摇摆者 no swing`（1.3.14 起基线既有）未在本批深审，排入 Task #4。
4. **对手主动反制 AI 与跨年度政治报复强度**：`suppress`/`frame` 发动后的 `rival` 边、负向记忆、调查期与未查实反噬已核通；对手在调查期主动串联反告、派系集体施压的自动化强度未在本批做长局统计验证，排入 Task #4/#6。
5. **长局存档体积与配额（BUG-019）**：100/300 年 `statusHistory`/`lifeEv`/`worldArc` 增长后的存档字符数、`SAVE_FAIL` 与读回一致性未测，排入 Task #6。
6. **其余基线既有观察（BUG-021 / BUG-022）**：`_audit_events`/`probe-artmatch`/`_audit_events2` 的 200 条硬编码与 rank0 口径、`smoke.mjs` 收尾空 `G` 报错，待 Task #4/#5/#7 分别核查，不在本批冒然改动。
