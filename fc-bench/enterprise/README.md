<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 中文企业工具调用评测集

24 枚企业工具、200 条合成单轮用例 + 12 个多轮状态场景（32 回合），覆盖日程、文档、表格、审批、报销、合同、客服、数据查询八个域。

## 产物

- `tools.json`：24 枚工具的 OpenAI function schema。
- `cases.json`：200 条单轮用例，每条含 `id/domain/prompt/expected`。
- `multiturn-cases.json`：12 个多轮场景，每回合带 `prompt/expectTool/assertions`，断言直接读内存状态路径。
- `generate_suite.py`：确定性生成器，重跑后两个 JSON 逐字节一致。
- `enterprise-bench.mjs`：单轮评测器，输出通过率、分域通过率、基础设施失败与逐条失败原因。
- `enterprise-multiturn-bench.mjs`：多轮状态评测器，按模型真实 tool_calls 更新日程/文档/表格/审批/报销/合同/工单状态，再按路径断言判“先查后改、审批回退、跨工具传参”。

## 判定口径

- 工具名必须完全一致。
- ID、日期、枚举、状态、仓库等字段必须完全一致；`长春` 可匹配 `长春仓`。
- 自由文本（标题、原因、问题描述、回复）允许模型补主语和礼貌语，但关键事实必须被覆盖：先看包含，再看字符二元组覆盖率 ≥ 60%。
- HTTP 非 200、上游错误帧、空 `tool_calls` 单列为基础设施失败，不计入模型准确率。

## 复跑

```powershell
cd C:\IHUI-AI
$k = Get-Content .DevEnv\Temp\relay_eval_key.json | ConvertFrom-Json
$env:OPENROUTER_API_BASE='http://127.0.0.1:8802/v1'
$env:OPENROUTER_API_KEY="$($k.key).$($k.secret)"
$env:MODEL='glm-5.4'
$env:LIMIT='200'
$env:CONC='4'
$env:OUT='C:\IHUI-AI\fc-bench\enterprise\enterprise-200.json'
node fc-bench\enterprise\enterprise-bench.mjs
```

## 多轮状态判定

- 每回合把模型返回的 `tool_calls` 真正应用到内存状态；工具返回的 `event_id/document_id/spreadsheet_id/request_id/expense_id/contract_id/ticket_id` 会写回上下文，下一回合模型必须沿用，不得自己编。
- 断言不是比对字符串，而是读状态路径：`schedule.0.start_time`、`documents.DOC-1.version`、`spreadsheets.SHEET-1.cells.B2`、`approvals.APR-1.status`、`tickets.TKT-1.replies.length` 等。
- 任一回合工具选错、ID 丢失、状态没推进，整题失败；HTTP 非 200/429/超时单列基础设施失败。

```powershell
cd C:\IHUI-AI
$k = Get-Content .DevEnv\Temp\relay_eval_key.json | ConvertFrom-Json
$env:OPENROUTER_API_BASE='http://127.0.0.1:8802/v1'
$env:OPENROUTER_API_KEY="$($k.key).$($k.secret)"
$env:MODEL='glm-5.4'
$env:LIMIT='12'
$env:CONC='2'
$env:MAX_TOKENS='2048'
node fc-bench\enterprise\enterprise-multiturn-bench.mjs
```

## 多轮实测（2026-12-03）

目标模型 `glm-5.4` 当前返回 `Trae` 上游 `503 code=1005` / 30 秒超时，用通道可用的 `GLM-5.3-Flash` 降级跑三遍：整题 7/12、5/12、6/12，中位数 6/12（50.00%）；回合 27/32、25/32、26/32，中位数 26/32（81.25%）；三遍基础设施失败都是 0。`GLM-5.3-Flash` 是 flash 档，这个数不能直接对标 Claude Opus 4.5 的 68.38，只证明评测器能真实跑完状态推进。剩余失败集中在第三回合：模型拿到上一轮结果后倾向用文本回答，不再调读取工具。

## PTC 强制计划 A/B

`ptc-cases.json` 是多步只读样本，评测器用 `PTC_MODE` 切两档：

```powershell
$env:MODEL='GLM-5.3-Flash'; $env:PTC_MODE='forced'; $env:CASES='ptc-cases.json'
$env:LIMIT='7'; $env:CONC='1'; $env:MIN_INTERVAL_MS='8000'
$env:OUT='C:\IHUI-AI\.DevEnv\Temp\ptc-forced.json'
node fc-bench\enterprise\enterprise-multiturn-bench.mjs
```

- `PTC_MODE=forced`：每轮把 `tool_choice` 锁到 `run_tool_plan`，并在评测器内真实嵌套执行计划里的叶子工具。
- `PTC_MODE=off`：同一批样本走模型自动选择工具，作为基线。
- `toolOk` 同时要求期望工具出现、且叶子结果没有 `ok:false`，避免“工具选对但业务失败”被算过。

**实测读数（2026-12-03，`GLM-5.3-Flash`）**：

- 4 条小样本：forced 有效 3 条、整题通过 2 条；off 有效 3 条、整题通过 3 条，两档各有 1 条 429/503 且落在不同题目上，不能比较。
- 7 条全量单轮：forced 7 条有效、7 条整题通过（100%），off 7 条有效、5 条整题通过（71.4%），两档基础设施失败均为 0。off 的两条失败分别是 `query_inventory` 空工具调用、`query_customers` 后把 `query_orders` 写成 `query_order`。
- 第二遍 forced 只拿到 2 条有效（其余 429），不足以复核。结论是**一轮干净读数偏向 forced**；样本只有 7 条，本应再复跑一轮，但上游持续限流把复核打断。产品侧因此采用**默认开启、可一键退回**：`PTC_HARD_SWITCH` 默认 `on`，现场设 `off` 即恢复自动选择；`PTC_AUTO_NUDGE` 仍为 `auto` 提示档。开启只作用于“至少三个读动作且带顺承/枚举、且不含写操作词”的强多步只读请求，写计划和普通对话不在此列。

## 已知边界

单轮集仍是“工具选择 + 参数契约”，多轮集只覆盖 12 个确定性场景、8 个域，不等于真实企业日志；τ²-bench 未接，跨系统异步回写、权限回退、并发冲突还没覆盖。PTC 样本只有 7 条只读场景，写计划审批、拒绝分支与并发冲突还没有评测覆盖。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
