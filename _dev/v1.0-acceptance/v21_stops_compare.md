# V21-1b 被拦下次数前后对比（probe-v21-stops）

> 口径：智能托管（full）下玩家反复点「推进到下一决策」(decNextDecision)，每次 `decDecStopReason()` 非空记一次被拦下，按类别归因后由玩家/托管办完再继续；3 种子各 60 年。
> 命令：`HX_BASE=<干净 blob 预览> node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-stops.mjs`
> 数据：`out/v21_stops_before.json`（基线 9b22b56）、`out/v21_stops.json`（V21-1b 后）。

| 种子/打法 | 基线次数 | V21-1b 后 | 降幅 | 基线 @6/8/10s | 后 @6/8/10s |
|---|---|---|---|---|---|
| 777001 / balanced / county | 2008 | 881 | -56% | 3.35 / 4.46 / 5.58h | 1.47 / 1.96 / 2.45h |
| 4242 / steady / farmer | 1944 | 1203 | -38% | 3.24 / 4.32 / 5.40h | 2.00 / 2.67 / 3.34h |
| 8888 / party / student | 2309 | 1286 | -44% | 3.85 / 5.13 / 6.41h | 2.14 / 2.86 / 3.57h |

标准：≤2,500 次；4–6 小时目标（@6–10s/次）。

## 基线构成（3 种子合计）

- 事件卡（mustAsk 本人答）：966 / 896 / 1176
- 事件卡（非 mustAsk，托管可代答却仍停）：153 / 154 / 172
- 月底摘要等纯告知卡（paceAutoHead 自动收却仍停）：418+38+149 / 418+38+165 / 462+42+175
- 预算：76 / 76 / 84；关键会议：7 / 5 / 9；工程关口：161 / 191 / 125；流程：40 / 0 / 64
- 普通例会已由 paceAutoMeeting 代办：157 / 181 / 160 次（不计被拦下）

## V21-1b 改动

1. `decDecStopReason()`（仅 full 档）：队列里的告知卡先走 `paceAutoHead()`（月底摘要/年报/提示/行动纪要/人物回执），非 mustAsk 事件卡走 `paceAnswerHead()` 代答；`budgetAuthYear===year` 时 `paceBudgetTryAuto()==="done"` 不再停；工程关口不再拦停（仍列待办决策台与工程卡，月底按默认口径落地；mustAsk 事件、连续流程、换路线、预算未授权、关键会议照停）。
2. `decNextDecision()`：full 档每格先 `paceAdminDrive()` 批办件托管（与 paceTimer 同源），不占玩家一次被拦下。
3. 未删任何功能、未改存档字段、未升版本；普通/手动档（fine/month/year）的 `decDecStopReason` 行为不变。

## 回归（干净 blob 预览）

probe-pace-default 4/4、probe-decisiondesk 18/18、_probe_loops 28/28、probe-copy-b6 8/8、probe-accept-ui 6/6、probe-v21-batch 冒烟 24/24。

## 备注

- 基线在 @8s 已落进 4–6h（4.32–5.13h），@10s 第三种子 6.41h 略超；V21-1b 后 @6–10s 为 1.47–3.57h，低于 4h 下限，但按单次真人决策 12–15s 估算为 2.9–5.4h。是否再把部分 mustAsk 事件分流到「可托管」留待 V21-5 多角色复核决定。
- 全托管下 60 年职业结局会随自动取舍变化（本次 3 局：sidelined@rank5、retire_invest@rank7、retire_invest@rank10），不属于本批被拦下次数口径。
