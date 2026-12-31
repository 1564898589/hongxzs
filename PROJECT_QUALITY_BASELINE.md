# 《红线之上》1.0 商业级质量基线（PROJECT_QUALITY_BASELINE）

> 本文随 1.0 审计批次持续更新。所有数字均来自真实命令输出与 CDP 探针落盘证据；未执行或无法验证的项目明确标注「未验证」，不以「页面能开/不报错」冒充通过。

## 1. 版本与代码基线

| 项 | 实测值 | 取证方式 |
|---|---|---|
| 分支 / 起始 HEAD | `rebuild-v2` / `aac554bee474e3c02828272391a5f2b0fff21196`（release 1.4.1） | `git rev-parse` / `git log` |
| 游戏版本 / build | `GAME_VERSION=1.4.1`，`build 2026-12-31.168` | `node _dev/chk.mjs index.html sw.js` |
| 源码形态 | 单文件 `index.html`（CRLF），83 个内联 `<script>`，其中 75 个 `data-build` 块；禁跑 `_dev/build.mjs` | `chk.mjs` 实测 |
| 起始工作区字节 | 11,439,278 字节（含并行会话未提交改动） | 批前 `os.stat` / 快照备份 |
| 1.0 总指令原文 | `_dev/V20_1.0商业级终极总指令.md`（11,257 字，已从会话记录提取并去除引用标签） | 全文通读 |

## 2. 并行会话保护与回退机制（已验证）

- **非破坏检查点**：tag `audit-ckpt-before-1.0` 指向 stash 对象 `7ff61c996c8e1f96a86962f94368af3ab6a9f42a`。
- **批前工作区快照**：每次改工作区 `index.html` 前备份含并行改动的原件，批 1 前备份为 `_dev/_ckpt/index_before_b1_work.html`（11,439,278 字节，本地回退用，已加入 `.git/info/exclude` 不提交）。
- **不覆盖工作区、不抢并行改动**：
  - 打补丁用一次性 Python 脚本按唯一锚点断言（`count==1`），写前比对原字节与 mtime 做 CAS 重试，单文件句柄 `seek(0)/write/truncate` 写入，保留 CRLF。
  - 提交用 `git show HEAD:index.html` 取得纯净 repo blob，应用同一组补丁后 `git hash-object -w` + `git update-index --cacheinfo`，只更新索引中的 `index.html` 条目，不 stage 工作区里并行会话的改动，也不用工作区文件整文件覆盖索引。
  - 批 1 实测：补丁后工作区同时保有 `function playerCustody()`（1 处）与并行会话的 `manualAdviceHtml`；提交 blob 基于 `aac554b` 生成（23 个锚点全部 `count==1`）。
- **协同声明**：已在 `_dev/协同信箱.md` 顶部写明 1.0 审计范围、提交隔离法与近期修改函数边界。
- **回退方法**：单批代码回退用 `git revert <批次commit>`（不动并行未提交工作区）；如需把本地测试页退回批前状态，8791 的 `/pre-b1.html` 与 `_dev/_ckpt/index_before_b1_work.html` 均在本地留存。

## 3. 隔离测试环境

- **8791 隔离服务**：`_dev/_audit_srv.py`（后台运行，不影响 8780 其他会话）。
  - `/index.html`：优先返回 `_dev/_ckpt/test_index.html`（我方测试副本），不存在则回退旧快照。
  - `/baseline.html`：固定返回 11:00 工作区快照 `_dev/_ckpt/index_aac554b.html`（含当时并行未提交改动，**仅作参考对照**）。
  - 精确 git 基线：直接请求静态路径 `/_dev/_ckpt/pre_b1_head.html`（由 `git show aac554b:index.html` 导出，11,268,247 字节，**不含任何并行未提交改动**）。批 1 阴性对照以此为准。
- **CDP 驱动**：`node _dev/cdp.mjs <probe.mjs>`（独立 headless Chrome + 临时 profile），探针统一只打印 `FAIL` 与 `SUMMARY x/y`，证据 JSON 落盘 `_dev/`。
- **沙箱隔离**：涉及改局的自检均走 `simSandbox`（快照 `G`、`WORLD`、localStorage 三槽、槽指针、RNG），批 1 已修掉 `SAVE_PEND` 在 `readSave→flushSave` 中覆盖测试老档的沙箱泄漏点。

## 4. 起始自检与回归基线

### 4.1 内置自检（批前实测）

- 自检集共 68 项口径：干净首跑/补开局后复跑稳定失败 **3 项**（`debugCheckAdvisers` 在局内二跑 PASS，不属真失败）：
  1. `debugCheckSaveMigration`：`facts` 从 0 变 8、`ok:false`。
  2. `debugCheckOriginScenes`：3 条「职级窗口（0~0）与层级 town 对不上」。
  3. `debugCheckTrendLayer`：`flags:["真局那一条：结完案没把新月开起来"]`，「整局里一年记一张」为 false。
- 三项根因均为**自检脚本未走真实链路/口径过时**，业务引擎本身逻辑正确（详见 `FULL_AUDIT_REPORT.md` B1-01～B1-03）。修复坚持**不删断言、不放宽判据**，只把测试改到真实链路上并补充更严断言。
- 基线既有、非本批引入的已知探针项（承自 `_dev/接管进度.md` 与历史记录，后续批次核查）：
  - `probe-meet` 11/12：`CALL 点名摇摆者 no swing`（1.3.14 基线既有；批 3 已定位闭环，见下方 4.4：基线既有测试夹具只看 `agendas[0]` 遇到整桌无摇摆，且 `calledOn` 本身存在对立选项同加分的逻辑 bug）。
  - `_audit_events2` 7/8（R1 对 rank0 市级起点旧口径误报）、`_audit_events` E1 与 `probe-artmatch` A1 硬编码 200 事件条数口径（1.3.14 已增至 208 条）——**待后续批次复核是否同属测试口径过时**，本批未改也未计入通过。

### 4.2 批 1 后实测（当前批次证据）

| 验证项 | 目标地址 | 结果 | 证据文件 |
|---|---|---|---|
| 语法与行尾 `chk.mjs` | 工作区 `index.html` + `sw.js` | 83 script / 75 data-build，语法失败 0，CRLF 全量，版本 1.4.1 / .168 | 命令输出 |
| `probe-audit-b1.mjs`（批 1 永久回归，17 组断言） | `8791/index.html`（批 1 补丁版） | **SUMMARY 17/17** | `_dev/audit-b1-evidence.json` |
| 同一探针阴性对照（精确 git HEAD `aac554b`） | `8791/_dev/_ckpt/pre_b1_head.html` | **SUMMARY 1/17**（16 组准确抓出旧 bug，唯一通过项是原有司法时钟推进） | `_dev/audit-b1-head-evidence.json` |
| 基础回归 `_audit_gates.mjs` | `8791/index.html` | GATES `ok:true`（208/208 门控、0 issues）；DUPS `ok:true`（0 重复、0 坏条件）；EVGATE `ok:true` | 命令输出 |

### 4.3 批 2 后实测（2026-12-31，含最新 HEAD 与防回退）

> 批 1 提交 `db7fce4` 后，并行会话正式提交了 release **1.4.2**（新 HEAD `d8a7794`，含批 1 与并行改动，`build 2026-12-31.169`）。批 2 在保留 1.4.2 全部内容的前提下打补丁，基线快照导出为 `_dev/_ckpt/pre_b2_head.html`（`git show d8a7794:index.html`），批前工作区备份 `_dev/_ckpt/index_before_b2_work.html`。批 2 代码未升版本号（发版统一在 Task #8）。

| 验证项 | 目标地址 | 结果 | 证据文件 |
|---|---|---|---|
| 语法与行尾 `chk.mjs`（批 2 后） | 工作区 `index.html` + `sw.js` | 83 script / 75 data-build，语法失败 **0**，CRLF 全量，裸 LF 0，版本 1.4.2 / build 2026-12-31.169 | 命令输出 |
| `probe-audit-b2.mjs`（批 2 永久回归，30 项断言：24 bug 判据 + 6 阳性对照） | `8791/index.html`（批 2 补丁版） | **SUMMARY 30/30** | `_dev/audit-b2-evidence.json` |
| 同一探针阴性对照（批 2 前纯 git HEAD `d8a7794`） | `8791/_dev/_ckpt/pre_b2_head.html` | **SUMMARY 6/30**（24 项 bug 断言全部在旧代码失败；通过的 6 项全部是预设阳性对照） | `_dev/audit-b2-head-evidence.json` |
| 批 1 永久回归 `probe-audit-b1.mjs` 防回退 | `8791/index.html`（批 2 补丁版） | **SUMMARY 17/17** | `_dev/audit-b1-evidence.json` |
| 基础回归 `_audit_gates.mjs`（批 2 后，`HX_BASE` 显式指向 8791） | `8791/index.html` | GATES `ok:true`（208/208、0 issues）；DUPS `ok:true`（0 重复/0 坏条件/0 孤儿）；EVGATE `ok:true` | 命令输出 |
| 工作区代码与干净提交 blob 一致性 | `git hash-object index.html` vs `do_blob` | 两者均为 `1c01e13f83bf9a000be22dee0eaeb7664807ae0d`（字节级一致，提交零混入并行改动） | 命令输出 |
| 本批新交付设计/审计文档 | 根目录 `POLITICAL_POWER_SYSTEM.md` | 已写清正式权力 vs 非正式影响力、运行期接管链（105607 `takeover`）、权限矩阵、反噬链证据与未验证项 | 文档本体 |

### 4.4 批 3 后实测（2026-12-31，基线 HEAD `b1d7fd1` / 1.4.3）

> 验证期间并行会话连续提交了 1.4.3 相关更新（`f755657`、`626adb2`、`cfa2f31`、`b1d7fd1`），并一度在工作区保留未提交改动。批 3 采用干净 blob 隔离提交法：`test_index.html`（8791 `/index.html`）由 `git show b1d7fd1:index.html` 重放 22 组补丁生成（不含任何并行未提交字节），基线页 `pre_b3_head.html` 为同一 `b1d7fd1` 原始字节（`git show` 原样字节，LF 换行属 git 存储原貌，不影响浏览器执行）。工作区 `index.html` 用 CAS `r+b` 增量写入，保留工作区一切并行字节。

| 验证项 | 目标地址 | 结果 | 证据文件 |
|---|---|---|---|
| 语法与行尾 `chk.mjs`（批 3 后工作区） | 工作区 `index.html` | 168,172 行全 CRLF、裸 LF 0、裸 CR 0，83 script / 75 data-build，语法失败 **0**，版本 1.4.3 / build 2026-12-31.169（批 3 未自行升版） | 命令输出 |
| `probe-audit-b3.mjs`（批 3 永久回归，20 项断言） | `8791/index.html`（干净 `b1d7fd1` + 批 3） | **SUMMARY 20/20** | `_dev/audit-b3-evidence.json` |
| 同一探针阴性对照（纯 `b1d7fd1` 基线） | `8791/_dev/_ckpt/pre_b3_head.html` | **SUMMARY 2/20**（18 项 bug 断言全 FAIL；通过的 A2/D1 为防退化约束项） | `_dev/audit-b3-head-evidence.json` |
| `probe-meet.mjs`（含 CALL 加严后断言） | `8791/index.html`（批 3） | **SUMMARY: 12/12 passed**（CALL 实测 `s0:-0.079→s1:0.021, otherDelta:0`） | 命令输出 |
| 同一 `probe-meet.mjs` 阴性对照 | `8791/_dev/_ckpt/pre_b3_head.html` | **11/12**（仅 CALL 项 FAIL，`otherDelta:0.1` 抓住方向性 bug；全程 `pageErrors:[]`） | 命令输出 |
| 批 1 / 批 2 永久回归防回退 | `8791/index.html`（批 3） | `probe-audit-b1` **17/17**；`probe-audit-b2` **30/30** | 重跑证据存于 `_dev/_ckpt/audit-b1-after-b3.json` / `audit-b2-after-b3.json` |
| 基础回归 `_audit_gates.mjs`（批 3 后，`HX_BASE` 指向 8791） | `8791/index.html` | GATES `ok:true`（208/208、0 issues）；DUPS `ok:true`（208 条 0 重复/0 坏条件/0 孤儿）；EVGATE `ok:true` | 命令输出 |
| 本批新交付/更新文档 | `BUG_TRACKER.md`、`FULL_AUDIT_REPORT.md`、`PROJECT_QUALITY_BASELINE.md`、`POLITICAL_POWER_SYSTEM.md` | 批 3 新增 BUG-027～BUG-033 与 B3-01～B3-07 证据入库；BUG-020 闭环；新增文案-3 待批项 | 文档本体 |

## 5. 尚未执行 / 明确未验证的范围（不得视为通过）

- **完整内置自检 68 项全矩阵**：本批只实测了变更相关的 3 项自检 + 定向 17 组回归 + `_audit_gates`，未重跑全部 68 项（按省 token 开发期约定，统一验收阶段跑全矩阵）。
- **多随机种子长周期模拟（1/5/10/30/50/100/200/300 年）与 13 类极端压力测试**：尚未在本批执行，排入 Task #6；此前 `_dev/v1.0-audit/14_*.json` 为旧基线历史数据，不代表本轮 1.0 验收结论。
- **全板块二级页面与弹窗的真实 UI 点击验收**：未在本批执行，排入 Task #5。
- **提示语/措辞类问题**：按用户规则须先给清单获批后修改，本批代码门禁全部复用代码中已有的现成提示串，**未新增或替换任何面向玩家的文案**（待批清单见 `BUG_TRACKER.md` 与对话汇报）。
- **存档配额与超大存档长局往返**：历史曾测得 2004 年 4.49MB、20 年压缩分块后约 4.5MB；本批未重测 100/300 年存档体积与读回一致性，列入 Task #6 必测项。
