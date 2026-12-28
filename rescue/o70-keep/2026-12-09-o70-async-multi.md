<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->

# 交付报告：O70 总管异步派发从「仅 single」扩到多智能体编排

- 日期：2026-12-09
- 任务：O70（PROJECT_PLAN）
- 变更范围：`apps/ai-service/app/services/master_tools/ops.py`（`_dispatch` 的 multi 分支加异步腿、`_dispatch_multi` 接受外部 runId、`async` 参数说明放开到 multi）；`apps/ai-service/tests/test_master_ops_async_dispatch.py`（补 multi 异步用例）
- 是否新增用户可见页面或功能：否（同一条 `agent_ops.dispatch` 工具，`async=true` 现在对 multi 模式生效）

## 根因与方案

原实现里 `async` 只在 single 分支被读取（`if _truthy(payload.get("async"))` 仅存在于 `_dispatch` 的 single 尾段）。多智能体（parallel / pipeline / debate / vote / critique / decomposed / hierarchical / team / recursive）一律同步 `await` 整条编排，快则几秒、慢则几分钟，总管这一轮被整条链路挂住，SSE 先被网关掐断，用户什么也拿不到。

本轮把异步腿接到 multi 分支：`_dispatch` 判到 multi + `async=true` 时先生成 runId、把整条 `_dispatch_multi` 交给后台 task（复用 `_BACKGROUND_TASKS` + `add_done_callback`），立刻返回 `queued`；`_dispatch_multi` 新增可选 `run_id` 入参，让后台执行复用同一个 runId（账本、控制面、产物归属都不变）。暂停/续跑/停止仍走既有 `/api/master/runs/{runId}/{action}`，多模式暂停续跑的边界由 `_PAUSABLE_RUN_MODES` 白名单决定（team / recursive 明确不纳入，返回 `AGENT_RUN_PAUSE_UNSUPPORTED`）。

## AI 增量

### 它让 AI 多做了什么

总管的「派活」从此不再被编排长度绑死：一次拆出多个智能体并行/流水/辩论/评审的编排，可以像单智能体一样「建好就返回 runId」，用户不用干等，回到「我的任务」看进度，跑完看结果与产物。这是从「一个总管能开会话」到「一个总管能调度多个智能体替你办完整件事」的分水岭能力。

### 用户从哪个入口交给 AI

仍是总管对话（`POST /api/v1/ai/master/chat`）里的 `agent_ops.dispatch` 工具；用户在总管内说「用几个智能体并行/流水做这件事」，总管传 `mode=parallel|pipeline|...` 且 `async=true` 即可。无新页面。

### 空态与错误态能否交给 AI

不涉及新空态；`async=true` 但 `planOnly` 预演时仍只回计划不建 run（保持原语义）。

### 后端能力是否可被智能体调用

是：`agent_ops.dispatch` 本就是总管固定四工具之一，本次只扩它的 `async` 适用范围，不新增第二个派发入口。

### 上下文是否贯通

贯通：后台执行的 `_dispatch_multi` 复用调用方生成的 `runId` 与 `masterSessionId`；账本 `create_run`、控制面 `register_run_control`、产物归属会话全部沿用原链路，runId 前后的「我的任务 / 当前对话产物」能对上。

## 验证证据

- 语法：`python -m py_compile ops.py` → exit 0
- ruff：`ruff check ops.py test_master_ops_async_dispatch.py` → exit 0
- 定向回归：`test_master_ops_async_dispatch.py` → 4 passed（新增 `test_multi_mode_async_returns_queued_and_runs_in_background`：parallel + async 在 1 秒内返回 `queued` runId，后台在 Event 未放行前不完成，放行后收口）
- 组合回归：`test_master_ops_async_dispatch.py + test_master_ops_tool.py` → 36 passed
- 多模式续跑/控制面/账本：`test_master_multimode_resume.py + test_master_runs.py + test_master_run_ledger.py + test_master_run_status.py` → 20 passed
- 全量 master 套件：185 passed，1 failed（`test_master_registry_tool.py::test_list_builds_payload_and_unwraps_result`，registry 列表摘要与工作树他处在途改动不一致，和本次 ops 改动无关，属存量/在途问题）

## 后续工作

- 真实库多智能体异步派发（真库 + 真模型）尚未跑，本轮以单元用例钉住「立刻返回 queued、后台执行、runId 复用」的行为契约；真库 E2E 可复用 `MASTER-CONTROL-PLANE-DELIVERY.md` 的 pause / resume 复跑入口补一次。
- 后台 task 建账与前台返回 runId 之间存在极短的可见性窗口（几 ms），`run_get` 极早调用可能瞬时读不到，下一次可考虑在 `_dispatch` 前台先落 queued 账本再交后台。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
