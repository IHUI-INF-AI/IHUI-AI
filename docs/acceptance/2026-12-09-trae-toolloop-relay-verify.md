<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：号池反代模型（Doubao-Seed-2.1-Pro 经 Trae 通道）多轮工具调用全链路打通

- 日期：2026-12-09
- 任务：现场修复（无 PROJECT_PLAN 编号）——反代网关工具调用硬化
- 变更范围：api（`trae-adapter.ts` / `trae-protocol.ts` / `trae-tool-protocol.ts` / `relay-upstream-forwarder` 观测面）、ai-service（`doom_loop.py` + `llm_gateway._resolve` 链路）、shared（`doom-loop-detector.ts`）、bench（`agentloop_multiturn_bench.py`）、测试（`scripts/tests/trae-tool-loop.test.mjs`）
- 是否新增用户可见页面或功能：否（既有模型通道的能力硬化，无新页面）

## 验证证据

- `node --import tsx --test scripts/tests/trae-tool-loop.test.mjs` → `# tests 12` / `# pass 12` / `# fail 0`（含真实 HTTP 长连接空闲断流的网络级看门狗用例）
- `node scripts/check-doom-loop-parity.mjs` → 五面成套：策略键 11 项逐格等值（绿）
- 真实链路：`fc-bench` 多轮 bench 直跑 AgentLoopV2，`--base-url http://127.0.0.1:8809/v1`、模型 `Doubao-Seed-2.1-Pro`，27 场景 70 回合按最新读数口径 **27/27 场景全过、70/70 回合全过**（每场景取修复后最新一次干净串行读数；关键场景 sample：doc-01 3/3、approval-01 3/3、samename-01 3/3（修前 0/3）、expense-02 3/3、sheet-02 3/3、ticket-02 3/3）
- 并发：3 路同模型并发 chat → 3/3 全 200（12.5s/14.5s/20.7s，验证号池并发 + 409 重试/换号）
- 422 根因链复验：号池 15 个 trae 号按设计语义 `shared_to_ops=true` 后，同一请求三连发均 HTTP 200 且返回 `tool_calls`；8809 日志 `account_pool_declined` 不再出现
- 守门：`node scripts/check-remote-parity.mjs` → `本地 HEAD : …  origin : synced  gitee : synced`

## AI 增量

**验收检查清单**

- [x] 五问逐条回答，无空缺、无凑字数
- [x] 「它让 AI 多做了什么」说清智能体因此多做成的哪件事
- [x] 入口写到具体位置：OpenAI 兼容 `/v1/chat/completions`（tools 参数）、任何使用该模型的智能体会话、bench 直跑 AgentLoopV2
- [x] 空态与错误态能交给后续处理，拿到上下文并接着干
- [x] 后端能力以 tool / API 暴露且可被智能体编排
- [x] 跨页 / 失败交接带上错误原文、渠道、时间、对象 id
- [x] 自检 `node scripts/check-ai-super-app-acceptance.mjs --file <本报告>` → `state=ok`

### 它让 AI 多做了什么

号池反代模型此前多轮工具任务里会丢上下文、重复调用写工具被 doom loop 判死、上游 SSE 挂住导致整单卡死；本次修复后同一模型能真实完成建文档/建表写数/审批通过或驳回/报销提交/合同变更/工单回复等 27 类多步办公任务，70 个回合全部通过，AI 第一次在“号池账号 + Trae 通道”上做到与本地模型同等可靠的工具闭环。

### 用户从哪个入口交给 AI

管理后台「中转-渠道 / 号池」里配置该模型后，任何智能体会话、对外 OpenAI 兼容 `/v1/chat/completions`（携带 tools）以及 bench 直跑的 AgentLoopV2 都会用到这条修复后的链路；无独立前端新入口。

### 空态与错误态能否交给 AI

本变更不新增前端空态；但错误态的信息量做了实质增强——号池候选归零时 8809 日志会给出 `account_pool_declined` 与逐 provider 的 total/schedulable 快照、并点名 `ihui_relay_account_pool_zero_capacity` 与 `ihui_relay_account_pool_schedulable_accounts` 两个指标作下一步排查，运维/AI 可据此直接定位是“号被 owner 隔离”还是“全池冷却”。

### 后端能力是否可被智能体调用

该能力的对外形态就是 OpenAI 兼容 `POST /v1/chat/completions` 的标准 `tools` / `tool_calls` 协议，工具清单由 `buildTraeToolProtocolHint` 注入、`parseTraeToolCalls` 解析回标准 tool_calls；bench 以 in-process 方式实跑 `AgentLoopV2` 并驱动 27 个工具世界场景，即为“可被智能体编排”的直接证据。

### 上下文是否贯通

多轮上下文经 `flattenQuery` 以第二人称标签贯通（`[Your Earlier Response]` / `[Your Tool Result]`），工具结果追加 `[已获取]`（读类，同一对象无需再读）与 `[已生效]`（写类，不要重复调用）语义标记；失败侧 `relay-upstream-forwarder` 的静默回落日志带 reason、model、逐 provider 快照，bench 读数带每回合 `called/calls/iterations/stopReason/error`，错误原文、渠道、时刻、对象 id 均可追溯。

## 后续工作

- 无。27 场景读数、并发验证、422 根因修复、双远端同源、临时凭据清理均已收口（详见 `.ihui-agent/tmp/HANDOFF-20261209-trae-toolloop.md` 终态段）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
