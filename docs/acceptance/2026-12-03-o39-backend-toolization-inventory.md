<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->

# O39 后端能力 tool 化盘点（2026-12-03）

## 元信息

- 任务：O39「后端能力 tool 化盘点」
- 交付人：主线 agent（李总授权「穷尽执行」）
- 状态：完成
- 取材面：HEAD 现读（`protocol/itcp-registry.json`、`apps/ai-service/app/tools/__init__.py`、`apps/api/src/routes/index.ts`）
- 结论一句话：后端能力已经是**双面工具化** —— CLI 面 127 个工具全部带 ITCP 契约，Python 面 46 个业务工具 0 契约；审批/预算/台账/守闸四件套齐备，但契约轴只覆盖 CLI 一侧，这是本轮盘点的核心缺口。

## 现读数字

| 面 | 工具数 | 契约声明 | 审批描述 | 预算治理 | 调用台账 |
| --- | --- | --- | --- | --- | --- |
| CLI（`apps/cli/src/tools/*`） | 127 | 127（ITCP v0.1） | `tool_approval_descriptor` | `tool_budget_governor` | `tool_invocation_ledger` |
| Python（`apps/ai-service/app/tools/*`） | 46 | 0 | 同上（治理层共用） | 同上 | 同上 |

CLI 面取自 `protocol/itcp-registry.json` 的 `source` 字段：`toolFiles=125 / registeredTools=127 / declaredTools=127 / skippedNonLiteral=3`。

Python 面取自 `apps/ai-service/app/tools/__init__.py` 的 `__all__`：62 个导出，其中 46 个工具函数、16 个描述常量。

## CLI 面：127 个已声明契约

按 `dangerLevel` 分：`read` 62 个、`write` 46 个、`dangerous` 19 个。

按 `permission.effectScope` 分：`system` 44 个、`workspace` 33 个、`network` 24 个、`repository` 23 个、`none` 2 个、`ask-user` 1 个。

按审批强度分：`requiresApproval=true` 只有 3 个，`alwaysAsk=true` 只有 2 个。

这意味着默认姿态是「不打断」：危险动作靠 `dangerLevel=dangerous` 加宿主 danger-gate（19 个），而不是靠逐次弹审批。`run_command` 与 `write_file` 的 `requiresApproval` 都是 `false`，证据就在导出物的 `permission` 字段里。

## Python 面：46 个业务工具

按域分组（全部在 `apps/ai-service/app/tools/`，经 `__init__.py` 统一导出）：

- 交付物与文档：`create_artifact`、`parse_document`、`extract_document_assets`、`document_tables`、`generate_report`、`generate_chart`、`sheet_formula_eval`、`sheet_formula_validate`、`init_agents_md`
- 内容与发布：`generate_content`、`precheck_content`、`prepare_publish_draft`、`list_publish_accounts`、`publish_preflight`、`create_publish_draft`、`update_publish_draft`、`get_publish_task`、`list_publish_tasks`、`get_publish_stats`、`get_publish_acceptance`
- 知识与学习：`search_knowledge`、`ai_tutor`
- 网页与浏览器：`fetch_readable`、`map_site`、`crawl_site`、`extract_web`、`capture_screenshot`、`selfcheck_report`
- 财务：`ai_bookkeeping`、`ai_tax_filing`、`ai_reimbursement`、`ai_payroll_handoff`、`social_insurance_calc`、`special_deduction_calc`、`finance_ledger_ops`、`finance_tax_ops`
- 人事：`hr_my_payroll`、`hr_my_payroll_periods`、`hr_my_attendance`、`hr_my_leaves`、`hr_payroll_calc`、`hr_insurance_readiness`、`hr_lifecycle_ops`、`hr_payout_ops`、`hr_gap_ops`
- 自动化：`create_automation`

0 契约的实际后果要说准：`agent_loop_v2.py` 第 3001 行起消费 `tool_contract_registry.load_registry()`，对未登记工具返回 `absent`；按 `tool_contract.human_approval_mandated` 的判序，`absent` ⇒ 该判据不参与（与 TS 侧逐字对齐，不是 fail-open）。也就是说这 46 个工具的审批强度目前**只由宿主自己的危险门决定**，契约轴对它们是盲区。

## 三个 tool 契约与调用样例

`run_command`（CLI，`dangerLevel=dangerous`，`effectScope=system`，`requiresApproval=false`，结果预算 truncate 16384/8192/2048 字节）：

```json
{
  "name": "run_command",
  "permission": { "permissionKey": "cmd.run", "riskLevel": "dangerous", "effectScope": "system", "requiresApproval": false, "alwaysAsk": null },
  "shape": { "visibleToProvider": true },
  "resultBudget": { "policy": "truncate", "inlineLimitBytes": 16384, "providerVisibleLimitBytes": 8192, "previewBytes": 2048 }
}
```

调用样例（agent 侧 tool_call 帧，宿主按 `dangerLevel` 走 danger-gate）：

```json
{ "tool": "run_command", "arguments": { "command": "pnpm turbo typecheck --filter=@ihui/api", "timeoutMs": 120000 } }
```

`write_file`（CLI，`dangerLevel=write`，`effectScope=workspace`，`permissionKey=fs.write`）：

```json
{ "tool": "write_file", "arguments": { "path": "docs/acceptance/2026-12-03-o39-backend-toolization-inventory.md", "content": "…" } }
```

`ai_tax_filing`（Python，当前 `absent`，下面是建议补齐的契约形态与调用样例）：

```json
{
  "name": "ai_tax_filing",
  "permission": { "permissionKey": "finance.tax.file", "riskLevel": "write", "effectScope": "workspace", "requiresApproval": true, "alwaysAsk": false },
  "shape": { "visibleToProvider": true },
  "dangerLevel": "write"
}
```

调用样例（经 `POST /api/agent-runtime/execute` 下发到 `agent_loop_v2` 的工具分发）：

```json
{ "sessionId": "…", "input": "按 2026-11 工资表完成个税申报草稿", "toolCall": { "tool": "ai_tax_filing", "arguments": { "period": "2026-11", "stage": "calc" } } }
```

现成可查的端点：`GET /api/tools`（工具清单）、`GET /api/agent-runtime/sessions/:sessionId`（会话状态）、`GET /api/agent-runtime/permission/check`（权限预检）、`POST /api/super-agent/triggers`（触发器）。

## 缺口与优先级

- P0：把 Python 面 46 个工具纳入 ITCP 声明。落点不是手写第二份清单，而是扩展 `scripts/itcp-export.mjs` 的扫描面到 `apps/ai-service/app/tools/*.py`，让导出物成为唯一真相源（当前导出器只认 CLI 字面量，`skippedNonLiteral=3` 就是收窄的证据）。
- P1：补齐后按 `effectScope` 分级审批 —— `workspace` 写档（财务/HR 计算类）至少 `requiresApproval=true`，`system` 与 `network` 档复用现有 danger-gate。
- P2：`GET /api/tools` 目前只反映 web 侧工具表，应与 ITCP 导出物对齐；否则 agent 在运行时"发现自己有哪些能力"仍要靠硬编码。

## AI 增量

### 它让 AI 多做了什么

把「后端有多少能力已经能被 agent 调用」从口头判断变成可复算的两张面：CLI 面 127 个工具全部带契约，Python 面 46 个业务工具 0 契约。智能体因此第一次有了「我还差哪 46 个工具没被登记」的明确清单，而不是笼统地觉得自己能干活。

### 用户从哪个入口交给 AI

入口是全局 AI 侧面板（`apps/web/src/components/layout/GlobalShell.tsx` 挂载的 `AISidePanel`），以及 `POST /api/agent-runtime/execute` 这条执行链；工具清单可直接查 `GET /api/tools`，会话状态查 `GET /api/agent-runtime/sessions/:sessionId`。

### 空态与错误态能否交给 AI

本报告自身没有交互面。若后续做「能力大盘」页面，空态应直接显示「尚未声明契约的工具有 N 个」并给出导出器命令（`node scripts/itcp-export.mjs`），错误态把 `unjudged`（注册表取不到）与 `absent`（确实没声明）分开呈现，禁止把两者读成同一件事。

### 后端能力是否可被智能体调用

CLI 面 127 个工具已登记进 `protocol/itcp-registry.json`，可被 `tool_contract_registry.load_registry()` 查到；Python 面 46 个工具经 `apps/ai-service/app/tools/__init__.py` 导出，可被 `agent_loop_v2` 调用，但契约轴对它们恒返回 `absent`。缺口就是 P0：扩展导出器扫描面，让 46 个工具也有声明。

### 上下文是否贯通

报告里的每个数字都能现读复算：导出物路径、`__all__` 计数命令、路由挂载行号（`index.ts` 第 954/1339/1412 行）全部写明；跨会话接手时按这些锚点重跑即可，不依赖记忆。

## 验证证据

- `node .ihui-agent/tmp/o39-itcp-stat.mjs` → `数组长度=127`、`withPermission=127`、`danger: read 62 / write 46 / dangerous 19`、`effectScope: system 44 / workspace 33 / network 24 / repository 23 / none 2 / ask-user 1`
- `apps/ai-service/app/tools/__init__.py` 的 `__all__` 现读 → `总导出 62 / 工具函数 46 / 描述常量 16`
- `apps/api/src/routes/index.ts` 现读 → `/api/agent-runtime`（第 1339 行）、`/api/tools`（第 954 行）、`/api` 下的 super-agent（第 1412 行）
- `apps/ai-service/app/core/tool_contract_registry.py` 头注 → 三态 `declared / absent / unjudged`，`absent` 不等于没声明

## 后续工作

- 扩展 `scripts/itcp-export.mjs` 扫描 `apps/ai-service/app/tools/*.py`，产出一份包含 46 个 Python 工具的注册表；同步补 `apps/ai-service/tests/test_tool_contract.py` 的镜像断言。
- 为财务与 HR 写档工具逐个补 `permission`，先补 `ai_tax_filing`、`ai_reimbursement`、`ai_payroll_handoff`、`hr_payout_ops` 四枚（都改钱）。
- `GET /api/tools` 与 ITCP 导出物对齐，并在返回体里标注每枚工具的契约三态。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
