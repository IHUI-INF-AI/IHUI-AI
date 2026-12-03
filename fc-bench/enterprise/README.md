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

## 已知边界

单轮集仍是“工具选择 + 参数契约”，多轮集只覆盖 12 个确定性场景、8 个域，不等于真实企业日志；τ²-bench 未接，跨系统异步回写、权限回退、并发冲突还没覆盖。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
