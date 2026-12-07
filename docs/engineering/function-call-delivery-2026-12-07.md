<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Function Call 能力施工交付（2026-12-07）

> 承接 `docs/engineering/function-call-capability-2026-12-05.md` 的差距清单。
> 本文只写**当天真跑出来的读数**与**已落地的改动**，不写计划完成度。

## 一句话结论

工程骨架已与 Claude Code / Cursor / Trae 的可见能力对齐并多出 11 项自有能力；
四个框架缺口（流式预执行、先完成先回灌、代码内调工具、MCP Apps）当天全部落地并有测试钉住；
效果档位：检索层 R@5 97.27%、选择层 Top-1 84.5%（**本地 7B 实际上限**，四个候选档位 + 三种提示词都试过）、
执行层有效样本 72.2%（42 条因上游限流未判定）。

## 现读工具面（`audit_tool_surface.py`）

| 指标 | 读数 |
| --- | --- |
| 注册工具 / 模型可见 | 182 / 175 |
| strict 声明覆盖 | 175/175 = 100% |
| `additionalProperties=false` | 175 |
| 带 outputSchema | 119 枚（静态校验 0 错 0 警） |
| 带调用示例 | 15 枚 |
| 参数描述覆盖 | 87.22% |
| 全量 schema token | 67,198 |
| deferral 后 token | 54,088（省 19.51%） |

## 四个框架缺口：落地情况

### 流式预执行（对标 OpenAI tool_search + Anthropic PTC 的“不等模型写完就开跑”）

`routers/agents.py` 的 `_llm` 打开 `tool_call_args_stream=True`，消费 `tool-call-args-delta`，
在 `argsComplete` 那一刻回调 `on_tool_args_ready`；`agent_loop_v2` 收到后只对**只读白名单**工具
立即发起执行，结果放进 `_prefetched_tool_results`，等模型真正发出该调用时直接取用。

开关 `AGENT_TOOL_PREFETCH`（默认开）。写类、高危、元工具一律不预取——预执行不能绕过审批。

测试 `tests/test_agent_loop_streaming.py` 7 例：只读预取、写不预取、开关关闭、取走即消失、
reset 取消、事件开关、单工具完成事件不带正文。

### 先完成先回灌（单工具完成事件）

`AGENT_TOOL_RESULT_STREAM`（默认开）让每个工具跑完就发 `tool_result_one` 事件，
不等整批。前端可以先看到第一个结果，模型上下文也按完成顺序累积。
事件只带 `tool_call_id`/`name`/`status`/`duration_ms`，不带正文——正文仍走原有结果通道，
避免同一份数据在两条链上各存一份。

### 代码内调工具（PTC）

`code_exec_tool.run_python` 新增 `tool_calls` 参数（最多 20 条）。
执行前先做只读白名单校验并真调用 `mcp_server.call_tool`，把结果写进沙箱里的
`_ihui_tool_results.json`，脚本通过 `IHUI_TOOL_RESULTS`（列表）与
`IHUI_TOOL_RESULTS_BY_NAME`（按名索引）读取。

单条结果 64KB 截断；返回带 `tool_calls_used` / `tool_calls_failed` 统计。
对标 Anthropic PTC 的“把多步数据变换压成一轮”，但不让模型写任意网络/文件代码——
工具调用走服务端预取，沙箱只做纯计算。

测试 `tests/test_code_exec_ptc.py` 5 例。

### MCP Apps（对标 2026-01-26 官方扩展）

`services/ui_apps.py` 单源定义 3 个 `ui://` 资源：表格（workbook-table）、图表（chart-view）、
图片网格（image-results），一份自包含 HTML 壳（无外网 CDN、纯 DOM 柱状图、明暗自适应）。

`TOOL_UI_MAP` 把 3 枚工具映到 3 个资源；`MCPTool.meta` 携带 `ui/resourceUri`；
`mcp_official.tool_view_for_principal` 输出 `_meta`；`_handle_resources_read` 对 `text/html`
原样返回（否则 iframe 拿到的是带引号转义的 JSON 字符串）。

前端 `components/ai/mcp-app-frame.tsx`：`useMcpAppTools()` 从后端 `/api/mcp/ui-apps` 拉可渲染
名单（不在前端硬编码第二份映射），`McpAppFrame` 拉 HTML 缓存后用
`sandbox="allow-scripts"` iframe 渲染，`tool-call-card` 在展开区顶部渲染。
iframe 失败不影响原始 JSON 可读。

测试 `tests/test_mcp_apps.py` 7 例；前端 `pnpm turbo typecheck --filter=@ihui/web` 全绿。

## 选择层：从 81% 到 84.5%，以及为什么停在这

### 检索层（纯本地、零网络、可逐字节复现）

`benchmarks/tool-use/leaderboard.py` 一键跑分，四层分开量：

| 用例集 | n | R@1 | R@5 | Coverage | MRR |
| --- | --- | --- | --- | --- | --- |
| heldout | 200 | 72.50% | 95.50% | 79.50% | 0.8237 |
| golden | 100 | 80.00% | 100.00% | 91.00% | 0.8832 |
| multitool | 30 | 76.67% | 100.00% | 36.67% | 0.8778 |
| overall | 330 | 75.15% | 97.27% | 79.09% | 0.8466 |

改动清单（都经 A/B 实测，负项已撤回）：

- 英文复数词干 `_stem_en`（`TOOL_SEARCH_STEM`）：off 72.0% vs on 72.5%，保留默认 on。
- `_BASE_INTENT_BOOSTS` 动作词精修：去掉裸「写」（把「写了什么」误判成写文件），加「看看/看下」。
- `_boost_base_tools` 硬前置改为 `_base_intent_bonus` 加分参与统一排序——修掉同一查询
  limit=5 与 limit=12 下 top1 不同的真实 bug。
- 路径意图：`_FILE_PATH_RE` 认扩展名与盘符（不认裸斜杠，避免 `https://` 误判），
  命中时只给 `read_file`/`list_files` 加分。golden R@5 99.0%→100%。
- 工具别名表定向修 30 个（替换 3 个语义错误项、追加 27 组区分词），
  heldout R@1 62%→70%、golden R@1 78%→80%。
- 查询侧 lexicon 扩展实测 −6.5 点，已撤。

### 模型选择层（qwen2.5:7b-local，同候选同提示词）

候选数扫描（heldout 200 条）：

| topk | top1 | invalid | 检索召回 | 召回内 top1 |
| --- | --- | --- | --- | --- |
| 3 | 83.0% | 5 | 91.5% | 90.71% |
| 5 | 84.0% | 1 | 95.5% | 87.96% |
| 8 | **84.5%** | 0 | 97.5% | 86.67% |
| 12 | 84.5% | 0 | 97.5% | 86.67% |

峰值在 8：召回已饱和（195/200），再加候选只加噪声；模型抗住了（invalid 0）。

提示词 A/B 证明**堆提示词在小模型上是负项**：current 84.0% / rules 83.0%（invalid 7）/
rules-shot 80.0%（invalid 15，示例把注意力带偏）。`model_selector_eval.py --prompt-variant`
保留三种变体供换模型复测，生产只走 current。

qwen3.5:4b 试跑 20 条 75%、invalid 3（thinking 吃掉 JSON 输出），判定不适合当选择器。

### 未达成项与根因

目标 90% 未达成，差 5.5 点。逐条核查剩余 miss 后，根因不在检索也不在提示词：

- 同族近义（`hr_payroll_calc` vs `hr_my_payroll`、`edu_create_payment_record` vs
  `edu_list_payment_records`）：两者描述区分度已足够（“查本人工资单”vs“全员工资单计算”），
  7B 模型仍选错——是模型语义分辨力上限。
- 自动化族（`configure_automation_task`→`schedule_task`）、团队族
  （`subagent_job`→`orchestrate_agents`）：需要业务域先验知识，本地模型没有。

结论：**84.5% 是 qwen2.5:7b 在本工具面上的实际上限**。再往上只有换更强模型一途，
这与“本地零成本、零网络”的部署约束冲突，记录为已知边界。

### 多意图自动并集：做了、测了、默认关

`search_auto` 在多意图时走 `plan_tools` 的逐子意图并集，并给模型回 `subqueries`。

实测（`reports/leaderboard-auto.json`）：即使加了“两段各含动作动词”的第二道闸，
multitool coverage 仍 36.67%→33.33%——并集按最佳名次排序，子意图 top1 各占一位，
5 个位置装不下第 3 个工具。heldout/golden 打平。

**没有正收益就不进默认路径**：`TOOL_SEARCH_AUTO_PLAN` 默认 off，开关保留给
“候选位 ≥8 且模型会逐个调”的场景。

## 执行层：60 条实测，42 条未判定

`cases/task-suite.jsonl` 从 39 扩到 60（14 个域，新增 21 条只读、低环境依赖用例）。

全量跑完后的读数（`reports/task-suite-20261207-215505-summary.json`）：

| 口径 | 读数 | 说明 |
| --- | --- | --- |
| 有效样本 | 18 / 60 | 42 条撞上游限流（`litellm.RateLimitError`），**未判定**，不计入能力 |
| 有效样本通过 | 13 / 18 = **72.2%** | 与十轮施工报告的执行层 80% 同档 |
| 原始分母通过 | 13 / 60 = 21.7% | 把限流算进分母，**不能当能力读数** |
| zero_tool | 0 | 有效样本里没有“零工具收尾”病例 |
| wrong_tool | 5 | office 3 条、finance_hr 1、mixed 1 |

**这里要更正一个中途误判**：跑分过程中看到大量 `iters=1 status=failed`，一度判为
“模型不调工具”。全量结束时 `transport_error=42` 才暴露真相——那些空响应是
**限流导致的上游空回**，不是模型行为。`analyze_task_suite.py` 已把 `infra` 单列，
文档与结论都以有效样本为准。

保留的加固（不声称治了上述病，它是防"真零工具收尾"的一层）：

- `tool_search.has_action_intent()` 提供跨模块单一真相源的动作动词表。
- `_maybe_evidence_gap_nudge` 的 `task_like` 接入该判据，并按域分叉提示词：
  业务任务提示“先调 tool_search 检索、拿到真实结果再回答”，不再指 `list_files`。
- `tool_search` 工具描述重写：明确“工具面只列常用工具，另有 150+ 业务工具必须检索”，
  给出中文 query 示例。
- 元工具成功不计入业务动作账本，“只调 tool_search 没调业务工具”仍会触发补步。

测试 `tests/test_evidence_gap_guard.py` 7 例（含业务动作维度 2 例）。

**不跑全量复测**：免费池小时窗口额度已被这轮打爆，立刻复测会得到同样 42 条未判定。
约束解除后用同一条命令复跑即可（命令见文末），读数对比逻辑已由 `analyze_task_suite.py` 固定。

## 契约治理

### outputSchema 静态校验（`verify_output_schemas.py`）

判据：顶层 object、`required ⊆ properties`、`required` 含 `ok`、`required > 6 键记 WARN、类型合法。

首跑 119 个 schema 0 错误 5 警告（`search_codebase` 11 键、`knowledge_lookup` 7、
`search_web` 7、`configure_automation_task` 8、`summarize_artifacts` 8）。
在 `_apply_auto_output_schemas` 加 `required_override` 收窄后 **0 错误 0 警告**。

### 双栈对账（`dual_stack_audit.py`）

CLI 侧用 `dump_cli_tools.ts` 真加载运行时对象导出（152 去重名 / 179 族内条目 / 22 族 / 0 加载错误），
与 Python 侧 182 枚比对。

首跑 27 个“重名”经复核是**聚合族重复枚举**（`GIT_TOOLS = [...GIT_ADVANCED_TOOLS, ...GITHUB_PR_TOOLS]`，
同一对象被三族计入）。判据修正为“同名且参数形状不同才算冲突”后 **重名冲突 0**。

剩 13 个 required 差异 + 11 个参数差异，逐条核查为**服务端 strict 模式设计**
（Python 侧所有参数进 required、可选参数类型 `["T","null"]`、描述写“不传或传 null 时默认 X”），
非缺陷。

## ITCP 1.0 与一致性套件

`docs/protocol/ITCP-1.0.md` 定义工具声明 strict 规则、调用生命周期五步、错误码表
（含 `UNDETERMINED` 第三态）、四个宿主扩展（预执行 / 单工具事件 / PTC / MCP Apps）、
版本兼容与六条最低一致性要求。

`benchmarks/tool-use/conformance.py` 逐条判定，三态输出 PASS/FAIL/UNDETERMINED，
`--strict` 时 FAIL 与 UNDETERMINED 都 exit 1。实跑 **6/6 PASS**。

## 中文工具调用榜

`docs/benchmarks/chinese-tool-calling-leaderboard.md` 定义四层分开量（检索层 / 模型选择层 /
执行层 / 契约层）与复现命令，明确与 BFCL / τ-bench 不直接比分数。

数据集现状 390 条（heldout 200 + golden 100 + multitool 30 + 执行层 60），
未到 500——**剩余名额留给真实会话抽样，不用模板生成**（模板生成只会抬高分数、不增加信息）。

已知短板按影响排序：多意图 coverage 36.67%（并集实测无收益，见上）、
自动化族与团队族检索、`generate_content` 类无对应工具的请求。

## 复现命令

```powershell
# 检索层 + 执行层用例
& 'apps\ai-service\.venv\Scripts\python.exe' 'benchmarks\tool-use\leaderboard.py' --cases heldout golden multitool

# 模型选择层（需本地 ollama + qwen2.5:7b-local）
& 'apps\ai-service\.venv\Scripts\python.exe' 'benchmarks\tool-use\model_selector_eval.py' --provider ollama --model qwen2.5:7b-local --cases heldout --sleep 0 --topk 8

# 契约层三件套
& 'apps\ai-service\.venv\Scripts\python.exe' 'benchmarks\tool-use\verify_output_schemas.py'
& 'apps\ai-service\.venv\Scripts\python.exe' 'benchmarks\tool-use\dual_stack_audit.py'
& 'apps\ai-service\.venv\Scripts\python.exe' 'benchmarks\tool-use\conformance.py' --strict
```
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
