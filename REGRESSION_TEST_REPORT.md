# 回归测试报告（REGRESSION_TEST_REPORT）

> 被测页：批 6 候选 `_dev/_ckpt/variants/b6.html`（= `544c9e5` + 批 6 六处替换，169324 行）；合并页 `b6_merged.html`（并入并行会话 `5601374`，169510 行，保留其 225 行新增字符串 0 缺失）复跑 `probe-copy-b6` 8/8、`_probe_loops` 28/28。
> 日志：`_dev/v1.0-acceptance/reg_*.log`、`_dev/_ckpt/b6_*.log`、`_dev/v1.0-acceptance/out_*.log`。

## 1. 批 6 新增/修改验证

| 探针 | 结果 | 说明 |
|---|---|---|
| `probe-copy-b6.mjs`（新） | **8/8** | 文案-1 三态（在押/职级门禁/纯精力不足）、文案-2 两处、文案-3 新旧句、基金专名与旧 id 兼容 |

## 2. 关键回归（b6 页）

| 探针 | 结果 | 探针 | 结果 |
|---|---|---|---|
| `_probe_loops` | **28/28** | `_probe_bal` | **22/22** |
| `probe-bank` | **14/14** | `probe-loan118` | **9/9** |
| `probe-stock` | **16/16** | `probe-globecon` | **ALL PASS** |
| `probe-poker` | **15/15** | `probe-poker-plus` | **18/18** |
| `probe-meet` | **12/12** | `probe-audit-b1` | **17/17** |
| `probe-audit-b2` | **30/30** | `probe-audit-b3` | **20/20** |
| `probe-succession` | **17/17** | `probe-p0-succession` | **5/5** |
| `probe-p2-succession` | **7/7** | `probe-pace-default` | **4/4** |
| `probe-decisiondesk` | **18/18** | `probe-p2-familybiz` | **7/7** |
| `probe-integ-bank` | **5/5** | | |

## 3. 本轮新增验收套件（`_dev/v1.0-acceptance/`）

| 脚本 | 结果 | 输出 |
|---|---|---|
| `probe-accept-long.mjs` + `probe-accept-long-merge.mjs` | **16/16** | `out/longsim_a.json`、`out/longsim_b.json`、`out/longsim.json` |
| `probe-accept-stress.mjs` | **13/13** | `out/stress.json` |
| `probe-accept-ui.mjs` | **6/6** | `out/ui.json` |

## 4. 已知旧探针口径差异（非本轮引入）

- `probe-v8policy` / `probe-v8macro`（0.9x 旧探针）在批 4 基线 `test_index.html` 与批 6 页上同样失败，属旧探针期望（BOOT/Y7、账本字段名、经济屏面板 id）与现行实现不一致，未修改业务代码，仅记录。
- 历史证据 `_dev/v1.0-audit/14_*.json` 未被覆盖；旧 `lifecycle-evidence/*.json` 保留原样。

## 5. 结论

批 1–6 的全部已落地修复（权限门禁、政治模拟断链、金融平衡、选举人情/派系、属地/招商、牌桌社交、传承在押、文案与专名）在最新代码上回归全绿；并行会话 `5601374` 的 225 行改动完整保留。
