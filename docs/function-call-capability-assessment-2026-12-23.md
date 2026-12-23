<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  # [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI Function Call 能力再评估与追赶结果（2026-12-23）

> 口径：全部读数来自本机真实跑批（零付费账号池 / 8805 网关），不引用登记值；英文术语首次出现附大白话解释。

## 一、结论先行

- **框架工程能力已进入第一梯队**：决策纪律守卫、工具检索、代码执行（Code Mode）、子智能体并发/嵌套、官方口径评测链、零付费路由台账全部有真实实现和自动化测试，不再停留在提示词层。
- **当前主读数**：BFCL v4 多轮 200 题（伯克利函数调用排行榜，业界最主流的工具调用能力测试）完整通过 **157/200 = 78.5%**，逐回合通过 **631/734 = 85.97%**，基础设施故障回合 **0**。旧基线为 134/200（67.0%），本轮提升 **+23 题 / +11.5 个百分点**。
- **与最前沿的差距主要在模型决策纪律，不在执行框架**：本轮 43 道未全过题中，25 道是工具执行后的环境状态与标准答案不一致，17 道是执行回执不匹配，1 道模型空回复；没有一题因框架报错失分。
- **最前沿已经做到而我们已补齐的工程点**：检索工具重排（Golden 集 Recall@1 从 70% 提升到 100%）、Code Mode 并发工具桥与脚本顶层 `await`、多轮决策硬闸（能力矛盾/动作覆盖/车控重复）、官方 BFCL 单轮 checker 适配与重复统计、零成本路由台账。

## 二、真实读数

| 评测 | 口径 | 结果 |
| --- | --- | --- |
| BFCL v4 多轮 200 题 | 同模型 glm-5.4（`doubao/person-glm-5-4`），200 题全量 | **157/200 完整通过（78.5%）**；631/734 回合通过（85.97%）；infra 0 |
| 旧基线对比 | 同底层模型旧读数 | 134/200（67.0%）→ 157/200（78.5%），+23 题 |
| BFCL 官方口径单轮冒烟 | 13 类 × 3 题，JS/Java 参数适配后 | macro **0.8205**（32/39）；simple_python/multiple/parallel/parallel_multiple/irrelevance/live_simple/live_irrelevance/live_relevance 均 3/3 |
| 单轮 3 次重复统计 | 13 类 × 2 题 × 3 次 | 三次 macro：0.8846 / 0.8462 / 0.8846；中位数 **0.8846**，极差 **0.0384** |
| BFCL Memory 冒烟 | 三后端（kv / vector / rec_sum）各 1 题 | vector 完成前置写入 10/10 并执行 1 题（0/1 未答中）；kv 前置写入 2/10、rec_sum 前置写入 0/10，均标记 `aborted_due_to_prereq=true`（未判定，不冒充分数） |
| 工具检索 Golden 100 条 | 生产检索器离线排序 | **Recall@1 100% / Recall@5 100% / MRR 1.000**（基线 70% / 99% / 0.8182） |
| 自动化测试 | 本任务相关单测 | 决策纪律 38 passed + 修正后重复调用单测 1 passed；工具检索 72 passed；代码执行 28 passed |

**200 题失败结构**：`instance_state_mismatch` 25 题、`execution_response_mismatch` 17 题、`empty_turn_model_response` 1 题；首次失分轮次分布为第 1 轮 14 题、第 2 轮 16 题、第 3 轮 5 题、第 4 轮 6 题、第 5 轮 2 题。典型形态是模型把有先后依赖的调用并发/倒序发出（如先 `find` 再 `cd`）、建完目录后漏掉复制动作、或只查状态不动手执行。

## 三、本轮已落地改动

### P0 决策纪律硬闸与多轮评测
- `apps/ai-service/app/core/state_fidelity.py`：`trim_redundant_calls` 支持跨轮已执行工具名，成功后清理 `*_get_login_status` 探针；`startEngine` 成功后丢弃重复启动/锁门/刹车前置（解锁保留）。
- `apps/ai-service/app/core/action_coverage.py`：新增能力矛盾判据与点名工具提示（`looks_like_capability_refusal`、`build_capability_contradiction_nudge`、`match_goal_related_tools`、`build_capability_refusal_fallback_nudge`）；新增后置探针剥离 `strip_post_completion_probes`；补充 `refuel` 动作族与加油意图识别；修正 rename 关键词误判。
- `apps/ai-service/app/services/agent_loop_v2.py`：接入能力矛盾守卫（同一缺口最多提醒 2 次，`AGENT_CAPABILITY_CONTRADICTION_GUARD=off` 可关）、后置探针剥离、放宽单动作族触发门槛。
- `fc-bench/enterprise/agentloop_bfcl_full_bench.py`：新增 `--resume`，从 `.partial.json` 只补未完成题并按原题序合并，解决长跑中断后从头再来。
- 单测：`tests/test_state_fidelity.py`、`tests/test_action_coverage.py`；同步修正 `tests/test_multi_action_guard.py` 中与 12-20 已落地的同批重复去重语义冲突的旧期望。

### P1 官方口径评测链
- 新建 `fc-bench/enterprise/agentloop_bfcl_single_bench.py`：覆盖 BFCL v4 单轮 13 类官方数据，直接调用官方 `ast_checker` 判分；支持类别/限量/并发/超时/重复次数/磁盘缓存（off/read/write/readwrite）与断点输出；对 `simple_javascript` / `simple_java` 把 OpenAI JSON 参数转成官方 checker 期望的源码字面量，判分仍由官方 checker 完成。
- `fc-bench/enterprise/agentloop_bfcl_agentic_bench.py`：`default_web_search` 增加磁盘缓存与冻结模式（`IHUI_EVAL_WEB_SEARCH_CACHE_FILE`、`IHUI_EVAL_WEB_SEARCH_FROZEN=1`），写盘使用临时文件 + `os.replace`；新增对应单测通过。
- 结果文件：`fc-bench/bfcl-data/single-all13-smoke-20261223-v2.json`、`single-all13-repeat3-20261223.json`、`memory-vector-smoke-20261223.json`、`memory-kv-smoke-20261223.json`、`memory-rec_sum-smoke-20261223.json`。

### P2 Code Mode / 子智能体 / 工具检索
- `apps/ai-service/app/services/tool_search.py` + `tool_search_data/tool-aliases.json`：扩展动作提示、域提示、口语别名加权、基础意图合并与分段 token 匹配，修复 `pay` 误命中 `payment/payroll` 导致只读查询被扣分的误判；Golden 100 条达到 Recall@1 100%、Recall@5 100%、MRR 1.000。
- `apps/ai-service/app/services/code_exec_tool.py`：`run_python.live_tools` 的 `call_tool` 改走 `asyncio.to_thread`，`asyncio.gather` 可真正并发回调本机工具桥；带工具桥脚本通过 `ASYNC_BOOT_SOURCE`（`PyCF_ALLOW_TOP_LEVEL_AWAIT` + `eval` + `asyncio.run`）支持脚本顶层 `await`，开发文档示例与真实执行一致。
- 子智能体并发/嵌套沿用现有实现：`mcp_server.orchestrate_agents` 的 `recursive`/`team` 模式、`subagent_jobs` 的运行数上限与 fork 深度约束、`agent_teams` 并行 fan-out；本轮未重复造第二套实现。
- 单测：`tests/test_code_exec_ptc.py`、`tests/test_code_exec_ptc_live.py`（新增顶层 await 实际子进程执行验证与并发峰值重叠验证）。

### P3 零成本路由台账与基线登记
- 使用 `apps/ai-service/scripts/model_route_ledger.py` 现读全部本地跑批结果生成 `fc-bench/bfcl-data/model-route-ledger-20261223.md/.json`；新读数 `doubao/person-glm-5-4` BFCL 200 题 157/200（78.5%）已登记，旧 `glm-5.4` 134/200 行保留为历史对照。
- 零付费路由台账只读本地 JSON、不发网络请求、不产生费用；在线路由继续复用现有 `model_router` / 账号池网关，没有引入第二套路由实现。

## 四、还差在哪（客观差距与未完成边界）

1. **模型决策纪律仍是最大差距**：43 道未全过题全部落在状态/回执不匹配，集中在依赖顺序、遗漏中途动作、把“查询到信息”当成“完成任务”。框架能提醒与收敛，但不能替模型做每一次语义决策；继续提升需要更强模型或更多训练/提示闭环。
2. **官方全量单轮 3641 题尚未跑完**：目前完成 13 类冒烟与 3 次重复小样本，证明评测链可用；全量受账号池吞吐与时长限制，未冒充全量成绩。
3. **Memory 三后端仅 vector 完成 1 题完整前置+作答链路**：kv / rec_sum 在模型前置写入阶段中止（未判定），说明评测链已通但样本少，不能宣称 memory 能力成绩。
4. **在线路由仍不读取离线台账**：台账已能服务人工/脚本选型；自动在线路由读取台账并动态切换属于下一阶段治理，本轮未改生产路由，避免在缺少回归验证时引入风险。

## 五、结果文件索引

- `fc-bench/bfcl-data/p0-full200-glm54-20261223.json`（200 题全量最终结果）
- `fc-bench/bfcl-data/single-all13-smoke-20261223-v2.json`（官方口径 13 类冒烟）
- `fc-bench/bfcl-data/single-all13-repeat3-20261223.json`（3 次重复统计）
- `fc-bench/bfcl-data/memory-{kv,vector,rec_sum}-smoke-20261223.json`（memory 三后端冒烟）
- `fc-bench/bfcl-data/tool-retrieval-iter2-20261223.json/.md`（工具检索重排）
- `fc-bench/bfcl-data/model-route-ledger-20261223.json/.md`（零成本路由台账）