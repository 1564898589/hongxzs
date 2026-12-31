# 派系与选举系统（FACTION_AND_ELECTION_SYSTEM）

> 适用版本：`index.html` @ `544c9e5`（含 1.0 审计批5：选举人情/派系回避/补选记情）。
> 口径：派系不是标签，选举不是剧情；两者均落到状态、票数、关系、记忆、人事与派系读数上。

## 1. 派系体系

### 1.1 五派与玩家九派的对齐
- `FACTIONS`（`world/factions.js` 段）：
  | key | 名称 | 核心关注 `focus` | 气质 `tone` |
  |---|---|---|---|
  | `dev` | 发展派 | economy, achievement | +0.55 |
  | `stab` | 稳定派 | petition, safety | −0.50 |
  | `live` | 民生派 | livelihood, popularity | −0.10 |
  | `eco` | 环保派 | environment | +0.20 |
  | `prag` | 务实派 | competence, finance | 0 |
- `FACTION_KEYS=["dev","stab","live","eco","prag"]`。
- `NPC_FAC_ALIGN`（会上五派 ↔ 画像九派）：
  - `dev:["develop","techno","reform"]`
  - `stab:["order","steady","central","org"]`
  - `live:["people","local","steady"]`
  - `eco:["reform","local","people"]`
  - `prag:["techno","steady","develop"]`
- `playerFactionClout()`：取 `factionStandings()[0]`，按 `FAC_BAND_MAP` 档位给 `lv`（0 无归属 / 1 临时盟友 / 2 骨干 / 3 自己人）与 `k/n/support`。
- `facAlignWithPlayer(fk)`：`pc.lv=0` 或 `pc.k` 空 → 0；`NPC_FAC_ALIGN[fk]` 含 `pc.k` → 返回 `pc.lv`；否则 `pc.lv>=2` 返回 −1（阻力），`pc.lv=1` 返回 0。
- `sameFactionVoteShift(n)`：同路 +0.08/0.05/0.03，异路 −0.02；`sameFactionElectBoost(n)`：同路 +15/10/6；`sameFactionWhy` 提供界面解释。
- 派系读数缓存：`profSig()`/`profNow()`/`standings()`/`facStand(k)` 按行为账落账笔数失效，不按年月冻结。
- 派系演化：`hxFactionDriftTick`（转投/分裂/散伙）、`HX.factions.tick`（纲领/联盟/合流）、`factionLedger`/`politicalAxis`/`hxNpcGoals`；五色视觉编码 `fac-dev/stab/live/eco/prag`。
- 归属读取：`hxFacOf(n)` → `bondFac(n)`（`n.faction` 优先，否则 `factionFor(n, new RNG(strHash(n.id)+77))` 临时推断，不写回）。

## 2. 大会与选举

### 2.1 选举配置 `ELECTIONS`
| 目标 rank | 会议 | 席位 | 过半门槛 `need` | 对手基准 `base` | 主办 `host` | 目标职务 |
|---|---|---|---|---|---|---|
| 11 | 中央委员会全体会议 | 26 | 0.50 | 66 | 中央 | 入常 |
| 12 | 全国人民议会 | 40 | 0.52 | 70 | 全国议会 | 政务院总理 |
| 13 | 全国人民议会 | 40 | 0.55 | 74 | 全国议会 | 国家主席 |
| 14 | 中央委员会全体会议 | 30 | 0.52 | 78 | 中央 | 东澜国总议事长 |

- 竞选动作 `CAMPAIGNS`：`visit`（逐个拜访代表团，耗精力 3、逐单位）、`elder`（请老领导出面，一次）、`media`（舆论造势，一次）、`promise`（许诺位置，一次）。
- 数值常量：`BAL.electBase=66`、`electBiasSpan=27`（单位天然偏向 ±）、`electRivalSpread=22`（对手实力浮动 ±）、`electFailBar`（落选抬门槛，见 `electNeed`）。

### 2.2 单位与对手
- 单位生成：`electUnits(cfg)` → 中央：`electPlaceUnits("head")`（各省书记/市长）+ `_ELECT_UNIT_POOL["中央"]`；全国议会：`electPlaceUnits("deleg")`（各省代表团）+ `_ELECT_UNIT_POOL["全国议会"]`；超池以「（二）」续名。
- 单位属性：`dim=unitDimFor(nm)`（界别按 `_ELECT_UNIT_DIM`；地方取 `unitBaseVal` 最低一格）、`val`、`shut=unitShut(nm)`（组织/纪检/军队/办公厅/政法/中央纪律不接私人拜访）、`fac/facW/facSrc=electUnitFac(nm)`（界别按 `_ELECT_SECTOR_FAC` 成色 0.62；地方按该省 active NPC 派系多数 `clamp(best/tot,0.45,0.85)`，不足 3 人按种子 `w=0.55`）、`bias/rbias`（独立随机流 `ru = RNG(seed + year*577 + rank*31 + 104729)`）。
- 对手 `electRivals(cfg, r, count)`（rank≥13 取 2 人，其余 3 人）：
  1. `okR(n)` 排除：非 active/close；与玩家同派（`pcK && fk===pcK`）；`facAlignWithPlayer(fk)>=2`（lv≥1 时）；`ally/sworn >= 0.5`；`patron >= 0.5`。
  2. 先从 `prov/nation/state` 且标题含 `书记|长|主任|主席` 的池中取（`shuffle`）；不足时用同层级更宽名册（含 `city`、不限标题）补，**绝不把同派人放回场上**。
  3. 仍不足则生成化名对手，`fac` 从 `FACTION_KEYS` 中排除同派/同路后抽取。
  4. 实力 `strength = clamp(bar + r.range(-spread,spread) + persona.amb*8 + (villain?10:0), 25, 99)`。

### 2.3 开选与计票
- `startElection(targetRank)`：构造 `G.elect.st = {target,cfg,units,rivals,score,netInfo,quota,visits,elder,media,promise,leaks,phase:"nominate",result,seed,fac0}`；`score = clamp(electScore(target)+netInfo.bonus,0,100)`；`st.nom=electNomination(st)`；`G.screen="election"`。
- 单位代表绑定（批5）：每个单位 `npcId = electUnitNpcId(nm)`——从 active 的 `prov/nation/state` 高官中按 `strHash("eunpc|seed|nm|id")` 最小者稳定选取（地方单位优先本省 `provK/place` 匹配者）；旧档单位无 `npcId` 时偏移为 0，向后兼容。
- 单位票 `electUnitMine(u, st)`：
  `score + bias + gain + speakGain + electUnitRelShift(u) + 派系对齐加成`
  - `electUnitRelShift(u)`：读 `G.rel[u.npcId]`（不新建条目、不写回），`like>40` 加分 `(like-40)*0.12`、`like<-10` 扣分 `(like+10)*0.10`；`trust>40` 加 `(trust-40)*0.08`、`trust<-10` 扣 `(trust+10)*0.06`；`favor` 每点 +0.7（上限 4 点）；结果夹在 `[-8,12]`。
  - 派系对齐：`al>0` 时 `(al===3?12:(al===2?6:3))*(u.facW||0.6) + (al===3?4:0)`；`al<0` 时 `-3*(u.facW||0.6)`。
- 对手单位票 `electUnitRival(u, rv, st)`：`rv.strength + u.rbias`；同派 +6×facW；异派非 prag 各 −1。
- 计票 `electUnitTally(u,st)`：`lead = mine - max(rivals)`；`lead>=0` 记作支持（`electUnitSupport`）；`electCount()` 返回 `{sup,total,rate}`。
- 具名好友游说（批5）：`electNetworkInfo()` 输出 `friends`（`ally/sworn/patron >= 0.5` 的 prov/nation/state 高官，按 `w` 降序）与 `bonus`（派系位次 + 好友数量加成）。`startElection` 为每位好友分配最多 2 个未 `shut` 且未被游说的单位，`speakGain += 1.5 + w*4.5`（w=0.9 时约 +5.55/单位），记 `speakBy`。
- 提名 `electNomination(st)`：机构/联名（`joint`/`jointFac`/`need`），名单与对手去重；提名阶段不通过则进入后续流程。
- 正职/补选会议选举（`world/meet_exec.js`）：
  - `meetElectCast(ms, ag)` 逐代表计票（`sameFactionElectBoost`、`factionWhipShift`、关系、议题亲和）；
  - `meetElectVote(candIdx)`：补选允许玩家投票（`myVoteKey`），生成 `lv`（`mine/mode/candRows/winnerKey/pass/need/...`），写 `ms.lastVote` 并调 `meetElectSettleByl`；
  - `meetElectSettleByl(ms, ag, lv)`：当选者落座（`title/level/place/jur/note/terms/lifeEv` + 邸报/风闻/日志）；**只要玩家实际投了票（`lv.mine || lv.myVoteKey`）**：投给当选者 → 该 NPC `like+8`、`favor+1`、`remember("大会补选…你投了他一票")`；投给落选者 → 当选者 `like−2`、落选者 `like+4` 并记忆；
  - `meetPromoElectFinish` 写 `G.electLog`（`pass/by/rate/need`），`planDecision` 按 `electFailsFor(target)*0.15` 折减后续概率（触底 0.08）；`electFailsFor`/`electPrior` 读同一本账。
- 选举结果长期影响：`G.elect.wins/fails`、`electScore`（wins×4、fails×6、纪律>60 扣分）、派系读数 `fac0` 对照、关系/记忆/邸报/风闻、落座改变班子与后续会议/晋升。

## 3. 1.0 审计批5 修复点（选举）
| 问题（基线） | 根因 | 修法 |
|---|---|---|
| 高级别大会私交冷热不改变票（E1 diff=0） | `electUnitMine` 无任何关系项 | 单位绑定代表 NPC + `electUnitRelShift`（中性未知=0，不写 `G.rel`） |
| 具名好友只改名单文案不拉票（E1b diff=0） | `electNetworkInfo.friends` 只参与 `bonus` | `startElection` 让好友定向游说单位（`speakGain/speakBy`） |
| 同派对手仍出场（E2 devRivals=2） | 过滤后 `keepPool.length<count` 退回完整 `pool` | 严过滤 + 宽名册补位 + 非本派化名兜底；同派单位票加权（12×facW+4） |
| 补选投给当选者不记情（E5 likeDelta=0） | `meetElectSettleByl` 只在 `lv.mine` 下记情 | 条件改 `lv.mine || lv.myVoteKey` |

## 4. 实测证据（`_dev/_ckpt/loops_b5.json`，页面 `544c9e5`）
| 用例 | 结果 | 关键数据 |
|---|---|---|
| E1 高级别大会私交冷热 | PASS | 26 单位：冷 12 → 热 20，diff=8（门槛 ≥3） |
| E1b 具名盟友定向游说 | PASS | 12 盟友：sup 12 → 16，diff=4（门槛 ≥2），friends 0→12 |
| E2 同派推举与对手回避 | PASS | sup 10 → 14，diff=4（门槛 ≥2）；自己人开选对手含 dev 0 人 |
| E3 正职大会私交兑现 | PASS | 60 代表：冷 0 票 → 热 60 票 |
| E4 正职大会同派投票 | PASS | dev 30 票 vs stab 0 票，diff=30 |
| E5 补选投给当选者记情 | PASS | winnerKey=myVoteKey=c_n1，like +8、favor +1、记忆变化 |
| E6 两人竞争废选率 | PASS | 200 局：youWin 100%、noWinner 0% |

回归：`probe-meet` 12/12、`probe-audit-b1` 17/17、`b2` 30/30、`b3` 20/20 均在 `544c9e5` 上通过。

## 5. 已知边界与待批项
- 界面文案/专名（如单位游说/私交偏移的提示文本、基金名称与代码）未擅自改动，见 `_dev/待批文案与专名清单.md`。
- 旧档单位无 `npcId` 时保持原口径（关系项为 0），新开选自动绑定。
- 选举平衡随 1.5.0 难度/玩法差异与多随机种子长跑复核（见 `LONG_TERM_SIMULATION_REPORT.md`）。
