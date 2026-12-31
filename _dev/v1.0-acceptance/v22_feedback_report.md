# V22 试玩反馈修复报告

来源：2026-12-31 朋友试玩反馈截图（直辖市等级 / 路线乱换 / 明升明降 / 任命仪式跳过不了 / 智能执行与工程待办 / 人物对话职位）。

| 编号 | 反馈 | 改动 | 位置 |
|---|---|---|---|
| V22-1 | 直辖市市长还是厅级 | 新增 `jurisIsMuni()` 读世界表真实省格；`gradeOf()` 对直辖市高配：市长正部级、副市长副部级、区长正厅级、副区长副厅级；普通省口径不变 | index.html `jurisNow` 后、`gradeOf` |
| V22-2 | 「明升明降」：省长(正部级)→副部长(副部级)被写成提拔 | 新增 `gradeLevelRaw()`；`promote()` 检测级别下调：日志写「调任」、toast 写「改任（副部级）」；仪式第一段红字「这次是调任、不是提拔」、文件增「级别变化：正部级 → 副部级（下调）」 | `promote()`、`openCeremony`、`ceremonyHtml` |
| V22-3 | 任命仪式太长、跳过不了 | 阶段三~五收进 `<details class="cer-fold">`；`.cer-btns` 改为 `position:sticky; bottom:0` 固定在弹窗底部；「跳过动画」仍只让全部内容立刻显示、印章静置；文件增「考核主责」行（focusOf 权重口径可见） | CSS `.cer-btns/.cer-fold`、`ceremonyHtml` |
| V22-4 | 路线几年一换、考核口径对不上 | 选线屏顶部加「沿用现在的路线：XX线」卡（不换口、不破格、走过的线不新增）；`autoPickTrack()` 现路线仍可走时优先沿用；仪式文件列「当前路线 + 考核主责」 | `pickTrackHtml`、`autoPickTrack` |
| V22-5 | 智能执行不把待办算进去、工程不自动办/扣分说不清 | 工程超期待办 `must:true, prio:2`；新增 `paceProjDrive()`：托管推进时当场按保守口径办结工程关口并 `pushLog("智能托管：工程关口…")`；`projGateFlush()` 跨月默认落地补一条 warn 日志 | `decisionTodoList`、`paceProjDrive`、`decDecStopReason`、`projGateFlush` |
| V22-6 | 人物对话看不到职位 | 新增 `eventSpeakerBar(ev,head)`：事件卡标「说话人：姓名（当前职务）· 与你：关系」，兼容 `ev.npc` 字符串/对象、`head.npcId`、`ev.person` | `eventHtml` 顶部 |
| V22-7 | 建议给 AI 装 design-principles / project-goals / empirical-research 三个 skill | 见交付说明（按用户指示尝试安装/自建适配） | — |

## 验证
- 新增探针 `_dev/v1.0-acceptance/probe-v22-feedback.mjs`：7/7（A 直辖市级别 / B 明升暗降 / C 仪式折叠与固定按钮 / D 路线沿用 / E 工程待办与托管 / F 说话人职位 / G 无 JS 错误），输出 `out/v22_feedback.json`。
- 回归（1.6.0 + V22 补丁）：probe-v21-review 12/12、probe-pace-default 4/4、probe-decisiondesk 18/18、_probe_loops 28/28、probe-copy-b6 8/8、probe-accept-ui 6/6、probe-v21-ui 8/8、probe-eco-tabs 7/7、probe-v21-guide 9/9、probe-v21-usage 5/5、probe-v21-dept 6/6、probe-v21-stops 3/3、probe-annc 12/12。
- 说明：REV-E 40 年模拟改按 1 年一段、每段前把主角健康补到 85（避免主角中途病故截断世界观测，口径与原有 5 年一段补健康一致）。
- 未升版本号（仍 1.6.0 build .173），未动工作区 index.html（干净 blob 入库，基线 `9913be7`）。


## 追补（同日 · 试玩反馈收尾）

| 编号 | 反馈 | 改动 | 位置 |
|---|---|---|---|
| V22-8 | 2010 开局新闻中心/现场直播出现 2011–2020 的稿子 | `prepAltEraWorld()` 推演期间把基准年拨回 `START_YEAR`（2010 开局真正推演 2001–2010），推演完 `rebaseAltEraYears()` 把各模块按相对年记账的字段统一回移（新闻/直播/国际大事/编年/政策任期序号与起止/人物履历/风闻/企业开办年/账本 hist 等），再把日历拨回所选开局年；绝对年字段（新闻 abs、直播 startAbs、编年 y、任期 absStart）本就算对，不动 | `rebaseAltEraYears`、`prepAltEraWorld` |
| V22-9 | 「哪个 ai 设计的等级」「明升明降」：职级表 rank 9 副部长是副部级，排在省长（正部级）之后，升上去反而降一档 | 职级表 rank 9 改「常务副部长」按正部级配，职级阶梯 0→14 级级别单调不降；`promote()` 对省长→常务副部长按平级调动落笔（日志「调任：常务副部长（正部级平级调动）」、仪式写「这次是平级调动」与「级别变化 正部级 → 正部级（平级调动）」）；原「级别下调」分支保留给降职类调任 | `ROLES[9]`、`promote()`、`openCeremony()`、`ceremonyHtml()` |

## 验证（追补）
- 新增 `_dev/v1.0-acceptance/probe-v22-altyear.mjs`：6/6（2010 家族长篇开局新闻/直播/国际大事/编年/风闻/人物履历/邸报/世界档案/省账本年份全 ≤2010 且相对年换算一致；次年新稿落 2011；2025 沙盒 25 年推演全 ≤2025、6 段任期、6 届调子线；2000 标准开局不变；2010 存读档往返一致；无 JS 错误）。
- `probe-v22-feedback.mjs`：7/7（B 改为断言职级阶梯级别不倒挂 + 省长→常务副部长平级调动文案）。
- `probe-p2-altEra` 8/8（含 P2-AE.3 届次线/任期数随年代变长）、`probe-decisiondesk` 18/18、`probe-pace-default` 4/4、`_probe_loops` 28/28。
- 未升版本号（仍 1.6.0 build .173）。
