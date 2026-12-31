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

## 后续批次已定位、尚未修复的问题（转入 `BUG_TRACKER.md` 跟踪）

> 以下问题已完成源码级定位，部分已确认调用链，但**尚未完成本批修复与运行时闭环验证**，不冒充已解决：

1. **`appoint`（提拔亲信）假提拔（疑似 P1，结果文案与世界状态不符）**：`done`（原 49815–49822）只改 `rel.like/trust/favor`、`G.stats.peers`、`n.closeTag="appointee"`、`n.note` 与 `remember`，`applyInteractImpact138` 建门生边（`ensurePlayerTie(...,"patron",...,true)`，第 5 参方向已核实正确）；但 **`n.title`/`n.tier`/`npcRankFine`/`n.terms`/辖区职位 holder 全都没变**，结果文案却说「把他推到关键岗位上」/「被你扶了上去」并挂晋升叙事。代码库已有可复用的真实晋升函数 `npcMoveUp`（48960）与 `applyAmbRung`（47189，同步改 `tier/title/level/place/jur`、`terms`、`lifeEv`、邸报），下一批复用它们落地，并补目标层级/管辖权限上限。
2. **`suppress`（打压排挤）跨层级跨辖区越权（疑似 P1）**：`need`（49772）只查 `G.rank>=4` 与 `n.status==="active"`，判「压不动」的条件是 `npcRankFine(n)>=G.rank && n.tier===postTier()`——若对方级别不低于你但 `tier` 不同（如相邻层级的副省长），`need` 放行；加 `reachOf` 对 `abs(tierGap)<=1` 无需引荐，县处级玩家可对不同辖区高官直接 `n.status="transfer"`。且 `done` 直接把对方状态改掉，缺正式任免权限矩阵与管辖关系约束。
3. **`frame`（安排罪名）缺调查权限与目标层级上限（P1 待运行时验证失败/反噬闭环）**：`need` 只要求 `G.rank>=5` 与目标 `active`，高级别目标只降低 `rate` 而不设权限上限；虽有调查期与 `resolveInvestigation` 结案及构陷反噬分支（48539–48552，含 `caseBy==="fabricate"` 败露扣好感/恐惧/热度与结仇记忆），但仍需核对权限矩阵与「不能一键定命运」要求。
4. **`schemeThird`（50283 一带）只查 `n.alive` 未查 `status`**：离间等后果挑第三方时可能把已退休/服刑者拉进来互动，待运行时复核后收紧。
5. **`applyAmbRung` 的 `displace`（47193）把同职现任直接设 `retire`**：筛选只查 `x.tier===g.tier && x.title===g.displace && x.alive && x!==p` 未查 `x.status==="active"`，可能误改同名非在职档案，待核对。
6. **`perform` 门禁失败提示误报为精力不足（文案类，待用户拍板）**：`perform`（35011 一带）在 `!canDo(a)` 时非休息动作一律 toast `"精神还没回过来，歇一格再看"`，导致职级不够、部门不符、月份不对、在押停权全部显示成精力不足。逻辑门禁本批已修，但**把提示语改成显示真实 `blockedReason` 属于界面提示文案修改，按用户规则须先给清单获批后再动**。
