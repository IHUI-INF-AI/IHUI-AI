<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 函数调用（Function Call）能力：现读、对标与超越路线
> 日期：2026-12-05。本文所有数字分三档标注：**实测**（本轮真跑）、**仓库记录**（既有测试/决策账的读数，标明日期）、**构造语料**（离线题库，不代表线上流量）。读法纪律：判定“某项能力在不在”必须同时看 HEAD 与工作树两个面；判定“差多少”只认带样本量的实测。

## 0. 结论

工程骨架已经进入前沿区间：多厂商协议适配、工具面经济学、中文工具检索、契约治理、失败恢复五项达到或超过对标程序；调度回灌、流式入参、程序化工具调用三项落后半代到一代；**效果证据落后一个量级**——目前唯一一组真模型函数调用读数是 10 道题、轮次准确率 13.51%，且 4 道被上游限流。

二次核验推翻了一个初判：注册表全量 164 枚、173,693 字节是**索引体量**，不是任何一条生产路径的发送面。真正发给模型的是两道装载闸之后的结果——`tool_names` 为空时走检索装载（13 枚核心 + 高危常驻 + 三个元工具，约 37 枚 / 7.8k 词元）；`tool_names` 非空且命中数 ≤40 时按白名单直给；聊天路径没有名单就根本不进 tool loop。所以“每轮 4.34 万词元固定成本”不成立，该结论已从判据里剔除。

## 1. 本轮实测（2026-12-05）

| 项 | 读数 | 命令/入口 | 口径 |
|---|---|---|---|
| 服务端注册工具数 | **164 枚** | `mcp_server.list_tools()` | 实测，注册表全量，非发送面 |
| 全量工具定义体量 | **173,693 字节** | 同上，`name+description+input_schema` 序列化 | 实测，注册表全量 |
| 全量词元估算 | **43,435（4B/token）/ 48,101（中英混合）** | 同上 | 实测，注册表全量，**不是每轮发送成本** |
| 体量 top5 工具 | agent_ops 4,804B；orchestrate_agents 4,737B；ai_tax_filing 4,302B；desktop_browser 4,213B；video_generation 3,391B | 同上 | 实测 |
| BFCL v4 多轮基础档 | 4 道 / 15 轮，**通过 0**，rateLimited=4，耗时 142.9 秒 | `BFCL_LIMIT=4 node fc-bench/bfcl-multi-turn-bench.mjs` | 实测，全部 ERR，属通道不可用，不记能力读数 |
| 历史真模型读数 | 10 道 / 37 轮，通过 5 轮，**13.51%**，整题通过 0 | `fc-bench/bfcl-data/bfcl-mt-1796294294853.json`，模型 GLM-5.3-Flash | 实测（2026-12-03），样本小 + 限流 4 道 |
| 本地零成本评测通道 | 3 道 / 13 轮，通过 1，**7.69%**，ERR 1，178 秒 | 同命令，`BFCL_LIMIT=3` | 实测，首次通道验证；小样本偏差大 |
| 本机 7B 快循环基线 | 40 道 / 130 轮，通过 35，**26.92%**；整题通过 6，**15%**；限流 1；5 分 38 秒 | `BFCL_LIMIT=40 BFCL_CONC=2 BFCL_MODEL=qwen2.5:7b-local node fc-bench/bfcl-multi-turn-bench.mjs` → `bfcl-mt-1796473510935.json` | 实测，链路回归基线；7B 模型不代表产品能力 |
| 本机 3B 规模对照 | 40 道 / 130 轮，通过 37，**28.46%**；整题通过 6，**15%**；限流 0；2 分 25 秒 | 同命令，`BFCL_MODEL=qwen2.5:3b-local` → `bfcl-mt-1796473955319.json` | 实测，与 7B 同区间且更快 ⇒ 小模型档无区分力 |

命令行栈的既有读数（仓库记录，2026-11-27/28）：151 枚工具，全常驻 38,279 字节，默认面 15,674 字节（省 59.1%），常驻 38 / 延迟 113，揭示预算 6,000 字节；中文检索 hit@5 49/49、97/97 语义唯一查询 hit@1 100%（构造语料）。

## 2. 能力矩阵与前沿对照

评分是工程判断（五档），不是实测分数；实测数字见各维备注。

| 维度 | 本仓 | 前沿 | 差距判断 |
|---|---|---|---|
| 多厂商协议适配 | 16 家能力表，按 provider 过滤 tools/tool_choice/response_format/stream_usage，strict 三档 | 各家主推自家最佳形态 | 广度持平，深度略逊 |
| 工具面经济学 | 命令行侧省 59.1%；服务端检索装载后约 37 枚 / 7.8k 词元（注册表全量 43.4K 仅为索引体量） | 官方工具检索把工具定义压到数千词元量级 | 两端都接近前沿 |
| 工具检索质量 | 中文词法器 + 词法桥 + 相关性下限 + 揭示预算；hit@5 100% | 向量语义检索 + 真实流量验证 | 中文场景领先，泛化未证 |
| 并行调度 | 批内并行（默认 10 / 硬顶 64）、批间串行、读写分离门 | 先完成先回灌、依赖图、动态并发 | 落后半代 |
| 流式工具入参 | 有工具执行期增量帧（tool-delta），入参构建另有事件帧 | 逐段入参流式 + 提前校验 | 落后一代 |
| 结果治理 | 24,000 字符上限、长输出落盘、结果校验、去重、预算、契约 | 类似，另有上下文编辑 | 接近 |
| 失败恢复 | 包装名解析 168/168、错拼建议 388/388、死循环与重复失败守卫 | 类似 | 领先 |
| 程序化工具调用 | `run_tool_plan` 只读白名单 + 独立 REPL 沙箱 | 通用：代码里调工具，中间结果不进上下文 | 落后 |
| MCP 生态 | stdio/SSE/streamable-http + OAuth + 资源/模板/提示词 + 市场 | 再加 MCP Apps（带界面工具） | 接近 |
| 契约治理 | 129 枚 100% 覆盖，一致性 ok | 无同形态公开方案 | 领先 |
| 可观测与评测 | 三层评测设施；真模型读数仅 10 道且限流 | 公开榜单 + 持续评测 | **最大短板** |

竞品对标账（`fc-bench/competitor-parity-1796130679637.json`）对 Claude Code 与 Cursor 共 16 项：12 present / 4 absent（Claude Code 后台命令逐行回喂、Cursor 工具调用无上限、图片生成、hooks.json）。

## 3. 差距根因

**双栈分裂。** `apps/ai-service`（164 枚业务工具）与 `apps/cli`（151 枚开发工具）各有一套检索、调度、预算实现。同一问题两套语义，任何一端改进不会自动出现在另一端，读数不可比。

**评测被上游配额卡死。** 历史三个候选模型分别撞 429 限流、402 欠费、路由降级；本轮 4 道 BFCL 再次 4/4 ERR。没有可用配额，就无法产出带置信区间的曲线，优化只能靠构造语料，而构造语料天然过拟合——仓库自己已写明“自然说法 32 条参与过同义词补齐，不能对外宣称独立泛化读数”。

**工具太多，靠检索补救。** 164 枚与 151 枚都在“工具爆炸”区间。前沿做法相反：少量原子工具 + 强组合 + 协议扩展。工具越多，检索越关键，模型越容易在“找不到”与“选错”之间消耗轮次。

**判据面与发送面混淆（本轮自纠）。** 注册表体量 43.4K 极易被误读成“每轮固定成本”；真实发送面经两道装载闸后约 7.8K 词元。这类误读会让优化排错方向——本轮初稿差点据此去改 `routers/llm.py:5434` 的 `list_tools()` 调用点，而那里是 `tool_map.get(name)` 的查找表，把上下文传进去会把查找表打窄、造成白名单工具静默消失。判据必须钉“模型实际收到什么”，不能钉“注册表里有什么”。

## 4. 超越路线

### P0（先做，不做完后面都是自嗨）

| 工单 | 动作 | 落点 | 验收判据 |
|---|---|---|---|
| P0-1 评测通道恢复 🟡 进行中 | 已确认本机 Ollama 两个模型（`qwen2.5:7b-local` / `qwen2.5:3b-local`）具备 tools 能力且零限流；7B 已跑出 40 条基线（26.92%）。下一步同一套 40 条题在前沿档模型上跑对照，两档差值才是可引用的差距 | `fc-bench/bfcl-multi-turn-bench.mjs`、`apps/ai-service/scripts/probe_tool_call_capability.py` | 对照档与基线档题集一致；两档报告均含 `rateLimited` 且非零时标“环境受限”；差值带样本量 |
| P0-2 白名单区间回归 ✅ 已完成 | 检索执行面已按 `scope` 过滤（`agents.py:531` 的 `hit.name in scope`）；已补 41–164 枚白名单专项用例并通过（1 passed），水印注入校验通过 | `app/routers/agents.py` 的 `_build_tool_search_tools`；`apps/ai-service/tests/test_tool_search_whitelist_scope.py` | 60 枚注册表 / 37 枚白名单：走检索装载、不越界、内长尾可命中、外独有词零命中 |
| P0-3 先完成先回灌 | 调度器返回面改成结果回调或异步迭代器，谁先完成谁先回填；保持结果顺序与输入一致 | `apps/cli/src/tools/tool-call-scheduler.ts` 的 `executeToolCallsInBatches`；`apps/ai-service/app/services/agent_loop_v2.py` 的 `_gather_tools_readonly_gated` | 三个 100ms 工具 + 一个 1,000ms 工具：首枚结果回填时刻 < 整批完成时刻；保序断言不破 |

### P1（追平）

| 工单 | 动作 | 落点 |
|---|---|---|
| P1-1 工具面收敛 | 164 枚合并同族到 60 枚以内，把“检索补救”变成“设计前置”；合并清单先出，再动代码 | `app/services/mcp_server.py` 的 `_TOOLS` |
| P1-2 流式入参 | 工具调用参数逐段可解析，必填字段一满足即预执行只读部分；中断/截断语义与现有一致 | `agent_loop_v2.py` 的流式装配段、`apps/cli` 的 tool-delta 消费面 |
| P1-3 依赖图调度 | 把“批”换成 DAG：读写冲突边 + 数据依赖边，无冲突并行、有冲突排队 | `tool-call-scheduler.ts`、`agent_loop_v2.py` |
| P1-4 双栈统一注册表 | 一份工具定义、一份检索内核、两个运行时适配；先统一“工具面经济学”读数口径 | `packages/agent-sdk` + `app/services/tool_search.py` |
| P1-5 观测三率一表 | 先落本地 JSONL：成功率 / 延迟分位 / 单次成本；不引 OTel | 两端执行器出口 |

### P2（差异化超越）

| 工单 | 动作 | 为什么能超 |
|---|---|---|
| P2-1 中文检索产品化 | 用真实会话日志重算命中率，把“构造语料 100%”换成“线上流量 X%”，对外发布中文工具检索读数 | 前沿全是英文中心，中文是真空 |
| P2-2 契约协议对外 | 把 ITCP v0.1 与 129 枚 100% 覆盖发布成第三方工具可验证接入规范 | 业内无同形态公开方案 |
| P2-3 程序化工具调用三段式 | 从“只读计划”扩到“计划—批准—执行”，中间结果留沙箱不进上下文 | 直接对标前沿 PTC 的核心收益 |
| P2-4 MCP Apps | 工具结果可带界面卡片，补齐“带界面的工具”这一格 | 当前只有 12/16 竞品项 |

## 5. 三件不要做

不自研模型。模型侧的结构性差距靠工程补不回来，工程优势应押在“同样模型下做得更多”。

不在 49 条查询上继续调味。词表已长到需要跨域护栏防互抢，再调就是拟合题库。

不在没有评测的情况下扩工具。每加一枚都在给每一轮请求加固定成本，工具数量是负债不是资产。

## 6. 口径边界与未闭环

- 43,435 词元是 4B/token 粗估；混合估算 48,101。分词器精确值需按实际模型重算，本文不用它做对外宣称。
- `tight` 档上限取自代码定义（`_TIGHT_TIERS`），**未在本轮真跑装配验证**；验收必须以实测可见枚数与字节为准。
- “20 个调用点全部未传 `surface_context`”的搜索面 = `apps/ai-service/app/**/*.py` 对 `.list_tools(` 的全量命中；不含 `apps/cli`、测试夹具与运行时动态调用，故结论限定在服务端生产路径。
- **本轮二次核验推翻的初判（保留记录，防止再犯）**：初稿写“43.4K 词元是每轮固定前缀、工具面预算接线断裂导致从未生效”。二次核验读了三条真实装配路径后判定该结论**不成立**：`_build_loop_v2_tools` 在 `tool_names` 为空时按 `visible_count>40` 走 `_build_tool_search_tools`（核心 + 高危 + 元工具，约 37 枚 / 7.8k 词元），非空时按白名单直给；`routers/llm.py:5434` 是查找表而非 schema 出口。`surface_context` 全仓零传参这一事实本身成立，但它只说明“预算轴是未接线的防御层”，不构成性能病灶。

## 7. 二次核验：三条路径的真实发送面

| 路径 | 触发条件 | 实际发送面 | 判据位置 |
|---|---|---|---|
| 聊天（`/llm/chat` 类） | `agent_tools` 为空 | 不进 tool loop，零工具 schema | `routers/llm.py:5415` 的 `if agent_tools:` |
| 聊天带名单 | `agent_tools` 非空 | 按名单构造，逐枚 `tool_map.get(name)` | `routers/llm.py:5434` |
| Agent（`run_converged_agent`） | `tool_names` 为空 | 走检索装载：`DEFAULT_CORE_TOOLS` 13 枚 + 高危 + `tool_search`/`invoke_tool`/`get_tool_schema`，约 37 枚 / 7.8k 词元（仓库记录，2026-12-03 注释） | `agents.py:1392` 的 `_is_tool_search_enabled(visible_count)` |
| Agent 带名单 | `tool_names` 非空且命中 ≤40 | 白名单直给，`get_tool_schema` 强制纳入 | `agents.py:1412` 的 `if tool_names and mt.name not in tool_names` |

四条路径都不发送 164 枚全量。注册表体量只影响两件事：进程内检索索引的构建成本，以及 `get_tool_schema` 反查时的可选面。二者都不进模型上下文。

## 8. 本轮已落地

| 动作 | 结果 | 证据 |
|---|---|---|
| 零成本评测通道 | 打通：本机 Ollama 两个模型具备 tools 能力，零限流 | `http://127.0.0.1:11434/api/tags` 返回 `capabilities:["tools","completion"]` |
| 40 条快循环基线 | 26.92% 轮次准确率、15% 整题准确率、限流 1、5 分 38 秒 | `fc-bench/bfcl-data/bfcl-mt-1796473510935.json` |
| 白名单边界回归 | 新增用例，1 passed；水印注入并校验通过 | `apps/ai-service/tests/test_tool_search_whitelist_scope.py` |

回归用例钉住四件事：60 枚注册表 / 37 枚白名单下走检索装载；常驻面不含白名单外工具；白名单内长尾（`hr_roster_*`）可被检索命中；白名单外独有关键词（跨境结汇）零命中。

## 9. 下一轮待办

快循环基线只解决“有没有读数”。3B 与 7B 落在同一区间（28.46% / 26.92%），差异小于样本噪声，且 3B 快 2.3 倍、零限流——这说明这套 40 条题在小模型档**没有区分力**，不能用于“模型越大越好”的论证。能力对标必须由前沿档模型完成。但 3B 的两次独立运行逐项一致（见第十一节），说明它可以当**回归锚**：判“有没有变差”够用，判“有多强”不够用。

## 10. 对照档取证（2026-12-05）

| 通道 | 模型 | 结果 | 原因（实测原文要点） |
|---|---|---|---|
| 本机 Ollama | qwen2.5:7b-local | 26.92% | 可用，5 分 38 秒 |
| 本机 Ollama | qwen2.5:3b-local | 28.46% | 可用，2 分 25 秒，零限流 |
| StepFun | step-5 | 阻断 | HTTP 402 `quota_exceeded` |
| Agnes | agnes-3.0-pro | 阻断 | HTTP 403 预扣额度失败，剩余 $0.000044，本次需 $0.000338 |
| OpenRouter 免费 | nvidia/nemotron-3-ultra-550b-a55b:free | 阻断 | `rate-limited after 4 attempts` |
| OpenRouter 免费 | baidu/ernie-5.5-flash-preview:free | 阻断 | 4/4 ERR 限流 |

判读三条：外部前沿档全部被**余额或限流**挡住，不是模型不支持 tools；本机两个小模型同区间，说明该题集对小模型无区分力；因此“差多少”目前只能定性，定量对标要等一条有额度的前沿档通道。这解释了项目历史上真模型读数长期缺位的真实原因——不是没做评测，是对照端拿不到。

**红线声明**：本链路取证全程遵守“不充值、不订阅”，上述 402/403 通道一律放弃，不申请额度、不垫付。

## 11. 日常回归入口（已通过复现性验证）

```powershell
$env:OPENROUTER_API_BASE='http://127.0.0.1:11434/v1'; $env:OPENROUTER_API_KEY='ollama-local'; $env:BFCL_MODEL='qwen2.5:3b-local'; $env:BFCL_LIMIT='40'; $env:BFCL_CONC='2'; node fc-bench/bfcl-multi-turn-bench.mjs
```

基线锚点：`37/130 = 28.46%`，整题 `6/40 = 15%`，限流 0。

复现性证据：2026-12-05 与 2026-12-06 两次独立运行，**逐项完全相同**（37/130、6/40、0 限流）；耗时 144.8 秒 → 93.1 秒，属模型缓存预热，不影响判定。请求侧已固定 `temperature: 0`、`tool_choice: 'auto'`（`bfcl-multi-turn-bench.mjs:195`），因此读数的任何变化都可归因于代码、提示或工具面改动。

判定口径：`passedTurns` 低于 37 即判回归，**没有噪声带可以辩解**；`rateLimitedItems > 0` 整档标“环境受限”，不记能力；`fullItemPass` 只做辅助参考（40 条粒度太粗，1 条整题差异就能造成 2.5 个百分点抖动）。

选 3B 不选 7B 的理由：读数同区间（28.46% vs 26.92%），快 1.5–2.3 倍，零限流，回归成本更低。7B 保留作“异构复算”，只在怀疑 3B 结果异常时跑一次。

## 12. 工具收敛方案（P1-1，2026-12-06 盘点）

现读：**170 枚、180,205 字节**（比 2026-12-05 的 164 枚多 6 枚，增量来自 `deferred:<ns>` 动态条目——注册表仍在生长）。族分布前十二：`hr` 12 枚 / 14,852B、`ai` 5 / 12,665B、`edu` 14 / 10,713B、`agent` 2 / 6,920B、`browser` 16 / 6,888B、`create` 3 / 5,754B、`video` 2 / 4,444B、`run` 3 / 4,401B、`image` 4 / 4,345B、`list` 6 / 4,215B、`computer` 10 / 2,672B、`workbook` 4 / 2,908B。

**收益口径要先说清**：检索装载已把模型可见面压到约 37 枚，所以合并的主要收益不是省 schema 字节，而是**减少同义竞争、降低模型的选择负担**，其次才是索引体量。按字节算收益会高估，按“可见枚数”算才真实。

### 三类判定

| 类别 | 判定 | 代表 | 处置 |
|---|---|---|---|
| 可合并（低风险） | 同一对象的动作拆分，参数可归一，调用方以 agent 为主 | `computer_*` 10 枚、`workbook_*` 4 枚、`edu_list_*` 6 枚 | 合并为 `computer` / `workbook` / `edu_query`，旧名保留别名 shim |
| 需别名（中风险） | 名称已对外暴露给前端或 MCP 客户端 | `browser_*` 16 枚 | 先盘点调用方，再合并；别名至少保留一个发布周期 |
| 不可合并（高风险） | 高危工具、动账、审批入口；合并会绕开审批门 | `write_file` / `run_command` / `ai_tax_filing` / `hr_payout_ops` | 保持独立，只做描述瘦身 |

### 建议试点（三族，低风险）

| 族 | 现在 | 合并后 | 可见面变化 | 字节变化 |
|---|---|---|---|---|
| `computer_*` | 10 枚 / 2,672B | `computer`（action 十选一） | −9 枚 | 约 −2,170B |
| `workbook_*` | 4 枚 / 2,908B | `workbook`（open/read/write/close） | −3 枚 | 约 −2,100B |
| `edu_list_*` | 6 枚 / 约 4,500B | `edu_query`（entity + filters） | −5 枚 | 约 −3,000B |
| 合计 | 20 枚 / 约 10,080B | 3 枚 | **−17 枚** | 约 −7,270B |

### 调用方核对（2026-12-06，只读）

试点三族**不是**纯 agent 内部工具。仓库内已确认的引用面：`packages/types/src/capability-catalog.ts`（能力目录）、`packages/types/generated/capabilities.json`（名称→capability 映射）、`packages/shared/src/chat/tool-display.ts`（每枚工具的展示名 i18n key）、`packages/shared/src/chat/tool-category.ts`（分类）、`packages/shared/src/sse/local-engine-frames.ts`（SSE 帧白名单）、`packages/api-client/src/stream.ts`（注释示例）、`benchmarks/tool-use/reports/*`（历史报告）。

结论：工具合并会横跨 **Python 注册表 + TS 类型 + 展示层 + SSE 契约 + 生成产物**，约 6–8 个文件；且用户看到的工具卡片要按 action 重新设计。这不是“改个注册表”，是一次跨端契约变更。

### 两个方案

| 方案 | 内容 | 契约影响 | 成本 | 建议 |
|---|---|---|---|---|
| A 描述裁剪（零契约变更） | 把 `TOOL_DEFERRAL` 的字段级 description 裁剪从 `api_*` 长尾扩到**非高危、非核心**的内置长尾工具，保留 properties/type/required；核心与高危一条不裁 | 不改名、不改参数结构，只减描述 | Python 侧 1–2 个文件 + 40 条回归 | **推荐先做** |
| B 工具合并（跨端契约变更） | `computer_*` 10→1、`workbook_*` 4→1、`edu_list_*` 6→1，旧名保留别名 shim | 需同批改 6–8 个文件与展示层 | 高，需排期 | 需拍板，不擅自做 |

方案 A 的风险点要写明：字段级描述删掉后，模型可能不知道字段含义，参数构造准确率可能下降。这正是 `TOOL_DEFERRAL` 当初对内置工具“一条不裁”的原因——此前一刀切把 `parameters` 置为最小占位，模型看不到 `run_command` 需要 `command`，直接退化成纯文本。所以 A 的验收必须是 40 条回归不低于 37/130，且抽样检查参数构造错误率不上升；任一条不过就回滚该族。

### 验收判据（两方案通用）

旧名 shim 逐名可调，且参数映射正确（仅 B 涉及）；40 条回归 `passedTurns` 不低于 37/130；`_build_tool_search_tools` 的常驻面不因合并而丢掉高危工具；`test_tool_search_whitelist_scope.py` 与 `test_tool_surface_gate.py` 全绿。

### 不做什么

不做“一次性 170→60”的大爆炸合并。理由：工具名是对外契约，前端、MCP 客户端、提示词三处都可能引用；一次全改无法定位回归来源。按族合并、每族一次回归，才能把“改坏了哪一族”钉住。也不做“只为数字好看”的合并：常驻面已只有约 37 枚，合并的真实收益是减少同义竞争，不是把 170 这个数字改小。

## 13. 工具面审计：真正的差距在 schema 质量（2026-12-06）

用仓库自带的 `benchmarks/tool-use/audit_tool_surface.py` 跑出精确读数（分词器 `cl100k_base`，非估算）：

| 指标 | 读数 | 对照前沿最佳实践 |
|---|---|---|
| 工具数 | 170 | — |
| 全量 schema | **57,978 tokens** | — |
| deferral 后 | 47,605 tokens（仅省 **17.9%**） | 工具检索应把定义压到数千 token 量级 |
| **strict 兼容** | **12 枚 / 7.1%** | 应为 100% |
| `additionalProperties=false` | 102 枚 | strict 的前置之一 |
| 全属性 required | 22 枚 | strict 的另一前置 |
| 参数说明覆盖率 | 84% | 应接近 100% |
| 描述被截断 | 97 枚 | 截断会丢“何时使用”语义 |
| **带 outputSchema** | **0 枚** | 前沿强调结构化输出 |
| **带工具示例** | **0 枚** | 前沿用 Tool Use Examples 提升参数正确率 |
| 同义/近义工具对 | 1 对（`web_search` / `search_web`；已确认实现同源，仅入口名不同，已在描述层标注别名分工） | 应清零或标注别名 |

**判读**：工具数量不是主要问题——同义对只有 1 对，说明 170 枚不是“重复堆出来的”，而是覆盖面确实宽。真正的差距在三处：**strict 兼容率 7.1%**（93% 的工具无法用模式保证参数合法）、**outputSchema 全缺**、**工具示例全缺**。这三点决定了“模型第一次调用就构造对参数”的概率，比工具数量重要得多。

### 修复路线

| 步 | 动作 | 预期收益 | 验证 |
|---|---|---|---|
| S1 strict 兼容 | 优先拆 15 枚“多动作合一”宽工具（见第十四节）；剩余窄工具再按“必填 + 可空”收口 | 试点族 strict 兼容从 7.1% 提升到 100% | 试点族 strict 静态断言零失败；40 条回归不低于 37/130 |
| S2 输出结构 | 不改协议字段（避免 provider 兼容风险），把**实测的**返回结构写进 description；已在 terminal 六枚落地 | 模型能预期返回结构，减少二次调用确认 | 六枚描述含结构；后续按族推广 |
| S3 工具示例 | 给 10 枚高频工具加 1–2 条 `input` 示例（对齐前沿的 Tool Use Examples） | 参数构造正确率提升，尤其嵌套对象与数组 | 任务套件 `cases/task-suite.jsonl` 参数错误率对比 |
| S4 同义分工 | 已确认两者实现同源（`_tool_web_search` 内部第 5658 行直接调 `_tool_search_web`），只在描述层分工：`web_search` 标注为兼容别名、新代码优先 `search_web` | 消除选择歧义，零破坏 | 不改注册面，无需回归 |

### 为什么 S1–S3 暂不动手

**验证手段缺失**。BFCL 40 条用的是它自带的工具集，测不到本仓 170 枚业务工具的参数构造；能测的 `cases/task-suite.jsonl` 需要模型通道，而 StepFun 402、Agnes 403、OpenRouter 免费档限流三条全断（见第十节）。纯本地能跑的只有检索类基准，而 S1–S3 改的是参数 schema，检索基准覆盖不到。

按“没判绝不写成判过”的纪律：可以给出方案与预期，但不能在没有验证的情况下改生产 schema。等模型通道恢复，按 S1→S3 逐族改、每族跑一次任务套件，才是正路。

## 14. 工具粒度：拆分优先于合并（2026-12-06 修正）

第十二节曾把“合并工具”列为候选方案，第十三节的审计数据否定了这个方向。现读三个数：

- 顶层参数 **824 个**，其中可选 **646 个，占 78%**；
- 天然全必填只有 **22 枚**，需“可空”收口 **143 枚**；
- 带 `action` 枚举的宽工具 **15 枚，枚举值合计 105 个**。

再读宽工具的参数密度：`agent_registry` 30 参数 / 11 动作、`agent_ops` 30 参数 / 13 动作、`desktop_browser` 18 参数 / 19 动作、`sandbox_session` 11 参数 / 15 动作。

**这组数字说明 646 个可选参数不是“描述写得松”，而是“多动作合一”设计的必然产物**：一枚工具承载十几个动作，只能用 `action` 区分，其余参数全部条件生效，于是全成“可选”。严格模式要求全参数必填，这种结构天然不可能兼容。

对照前沿做法：Anthropic 与 OpenAI 的工具设计都是“一工具一动作”，单工具 3–8 个参数、全必填、全 strict。我们的方向恰好相反——宽工具、多动作、大量可选参数。这才是 7.1% 这个数字的根因。

### 判断修正

| 原判断 | 修正后 | 依据 |
|---|---|---|
| 合并工具到 60 枚 | **改为拆分**：15 枚宽工具拆成约 105 枚单动作工具 | 合并会让每枚参数更多、strict 更不兼容，方向相反 |
| 工具多了要减 | **数量不是问题**：常驻面只有 37 枚，注册表变大不影响每轮上下文 | 检索装载只挂 37 枚，注册表 170→260 只影响索引体积 |
| 可选参数靠 nullable 收口 | **先拆再收**：拆完的窄工具天然全必填，剩余零散可选参数再可空化 | 646 个参数里绝大部分是宽工具的条件参数，拆开即消失 |

### 拆分的账

- 15 枚宽工具 → 约 105 枚单动作工具，注册表 170 → 约 260 枚；
- 单工具参数从平均 15.6 个降到 3–5 个，全必填，strict 兼容；
- schema token：15 枚宽工具现约 30KB，拆后 105 枚 × 约 400B ≈ 42KB，注册表净增约 12KB；
- **常驻面 37 枚不变**，每轮模型上下文零增加——这是拆分方案最关键的一点：收益（strict 兼容）落到模型调用上，代价（注册表变大）只落在索引上。

### 风险与处置

| 风险 | 处置 |
|---|---|
| 工具名是对外契约，改名会断前端展示、SSE 帧、MCP 客户端 | 保留旧名别名一个版本；新名与旧名同时注册，旧名内部转发 |
| 105 个新工具的描述需要重写 | 动作名 + 原 action enum 的语义直接生成，不新增创作 |
| 拆分后模型可能选错工具 | 正是拆分要解决的问题：单动作工具的 description 可精确描述“何时用”，比 action 枚举更清晰 |
| 跨文件改动（约 6–8 个文件） | 按族拆、每族一次回归，不做一次性全量 |

### 验证方案（不依赖模型通道的部分）

拆分后的 schema 质量可以**纯静态断言**：每枚单动作工具的参数必须全必填、`additionalProperties=false`、无 `action` 枚举。写一条测试对试点族断言这三条，就能在不调模型的情况下证明“strict 兼容 100%”。模型侧效果（选对工具的概率）仍需任务套件，等通道恢复。

### 建议的第一步

选 `terminal`（11 参数 / 6 动作）作为试点族——参数最少、动作最独立、调用方最少。

实测它的参数描述，**每个参数的归属动作已经写在 description 里**（`terminal_id: open 之外的操作必填`、`command: open:启动命令`、`input: send:写入的文本`、`since_seq: read:从哪个序号之后开始读`、`signal: signal:信号类型`），所以拆分是照抄归属、不是重新设计。拆成 6 枚：

| 新工具 | 参数 | 参数数 |
|---|---|---:|
| `terminal_open` | `command` / `cwd` / `env` | 3 |
| `terminal_send` | `terminal_id` / `input` / `enter` | 3 |
| `terminal_read` | `terminal_id` / `since_seq` / `wait_s` / `max_chars` | 4 |
| `terminal_signal` | `terminal_id` / `signal` | 2 |
| `terminal_close` | `terminal_id` | 1 |
| `terminal_list` | 无 | 0 |

拆分后 `action` 枚举消失，单工具参数 0–4 个，`terminal_id` 从“条件必填”变成真必填。验收三条：试点族全必填项静态断言通过、6 枚新工具名在 `tool-display` 有展示名、旧名 `terminal` 保留别名转发一个版本。

跑通后再推进到 `agent_ops` 这类 13 动作的大件。

### 落地记录（2026-12-06）

**先修了一个安全缺口**。实测 `_matches_high_risk_name("terminal")` 返回 `False`：`terminal` 只在 `_ADMIN_ONLY_TOOLS`（角色门槛）里，不在 `_DEFAULT_HIGH_RISK_TOOLS`（审批门）。它的 schema 自述“admin-only 且与 run_command 同档审批”，实际只有前者。而它开的是真 PTY，能绕过 `run_command` 的命令白名单，能力面更大。已把它补进高危名单，并把 `terminal_` 加进前缀族——拆分后的 6 枚单动作工具自动继承审批门，拆分不会成为绕过审批的通道。

**已落地**：

| 项 | 结果 |
|---|---|
| 6 枚单动作工具定义 | `terminal_open` / `send` / `read` / `signal` / `close` / `list`，注册表 170 → **176 枚** |
| 薄壳处理器 | 注入 action 转发原 `_tool_terminal`，行为一致 |
| 注册表映射 | `_TOOLS` 176 与 `_TOOL_HANDLERS` 176 一致 |
| 审批门 | `terminal` 进高危名单，`terminal_` 进前缀族；`llm._TOOL_DANGER_LEVELS` 同批补 6 枚 high（两份判定必须同时改，只改一边会留下“本地判高危、前端不弹窗”的旁路） |
| 本地引擎白名单 | `local-engine-frames.ts` 34 → 40 枚，测试同步并新增“新增只能是 `terminal_` 族”的断言 |
| 展示名 | `tool-display.ts` 6 行映射 + 5 语言 × 6 词条（zh-CN / zh-TW / en / ja / ko） |
| 测试 | 新增 `test_terminal_approval_gate.py` 8 条；`test_high_risk_tool_list.py` 4 条、`test_tool_search.py` + 白名单边界 31 条、`test_mcp_server.py` 188 条、`local-engine-frames.test.ts` 8 条全绿 |
| 回归 | 40 条 37/130、6/40、0 限流，与改前基线**逐项一致**（第三次复现） |

**诚实修正一处乐观表述**：拆分的收益是“动作歧义消失”，不是 strict 直接达标。6 枚里只有 `terminal_close`（单参数必填）与 `terminal_list`（零参数）天然 strict 兼容；`terminal_open` 的 command / cwd / env 与 `terminal_read` 的三个参数都是**真有默认值**的可选参数，不是跨动作条件参数。剩余可选参数需要 nullable 化才能进 strict，这一步留到 S2。

**未做**：旧 `terminal` 未摘除（保留一个版本过渡）。MCP stdio 桥已确认是纯透传（`mcp_stdio_bridge.py` 不按工具名过滤），新工具自动暴露，无需改动。

### 一致性校验器抓到第二处存量漏洞（2026-12-06）

新增 `tests/test_tool_surface_consistency.py`，把“三处名单必须一致”写成可执行判据：本地引擎白名单无幽灵名；终端族必须同时判高危且危险等级 high；危险等级 high 的已注册工具必须同时进审批门。

首次运行就抓到一条存量漂移：**`sandbox_session` 危险等级判 high、角色门槛有（admin-only），审批门漏名**。它的 action 含 `exec` / `write_file` / `rollback`，能力面与 `run_command` 同级，属于“能执行命令但不用审批”的同型缺口。已补进 `_DEFAULT_HIGH_RISK_TOOLS` 并跑通 46 条相关测试。

这条漏洞不是我改动引入的，是校验器把“靠人记得三处同批”变成机器判据后自然暴露的。它证明了一件事：三处名单分头维护时，漏改不是偶发失误而是结构性问题——本次拆 terminal 时我自己就漏了两处。

### 端到端验证：拆分后的工具真的能执行（2026-12-06）

前面的薄壳测试都是 monkeypatch 假处理器，只证明“action 注对了”。补了一次真实进程验证，并把结果固化成第 9 条用例：

| 步 | 实测结果 |
|---|---|
| `terminal_open` | 返回真实 `terminal_id` 与 PID，cwd 落在工作区根 |
| `terminal_list` | 能列出该会话 |
| `terminal_read` | `chunks` 里读到 stdout `hello_ihui`，`next_seq=1` |
| `terminal_close` | 关闭成功，收尾后会话数归零 |

**验证过程本身给出了 S2 的实证依据**：我第一次读返回值时按 `output` / `text` 取字段，全部落空——真实结构是 `chunks: [{seq, stream, text}]`。一个熟悉代码的调用方尚且要试两次，模型面对 176 枚没有 `outputSchema` 的工具时只能靠猜。这不是理论收益，是刚刚发生的真实困惑。

这条经历把 S2（输出结构定义）从“锦上添花”提升为“有实证支撑的缺口”，也说明为什么它排在严格模式之后：严格模式管输入合法，输出结构管调用方能不能正确消费结果，两者缺一不可。

### S2 第一步：把实测的返回结构写进描述（2026-12-06）

六个动作的真实返回（全部实测，不是推测）：

| 动作 | 返回结构 |
|---|---|
| `terminal_open` | `{ok, terminal:{terminal_id, pid, cwd, running, next_seq}}` |
| `terminal_send` | `{ok, terminal_id, bytes_written}` |
| `terminal_read` | `{ok, chunks:[{seq, stream, text}], next_seq, running, exit_code, gap, truncated}` |
| `terminal_signal` | `{ok, terminal_id, signal, running}` |
| `terminal_close` | `{ok, terminal_id, closed, exit_code, forced, survived}` |
| `terminal_list` | `{ok, total, terminals:[...]}` |

已逐条写进六枚工具的 description。**选择写描述而不是加 `outputSchema` 字段**，理由是：MCP 的 outputSchema 是给客户端做校验用的，多数 OpenAI 兼容 provider 不读这个字段，多传还有兼容风险；description 是模型一定能读到的位置，收益直接。

验收：六枚描述均含“返回”结构说明，注册表 176 枚不变，12 条相关测试通过。后续按族推广——每拆一族，就用实测返回补一次描述。

**推广到三枚高频只读工具**（同日）：实测 `read_file` 返回 `{ok, path, content}`、`list_files` 返回 `{ok, path, total, truncated, entries:[{name, type, size}]}`、`file_search` 返回 `{ok, total, truncated, matches:[{file, path, line_numbers, preview}], enum_engine, enum_degraded}`，均已写进描述。累计 9 枚工具带返回结构说明，33 条检索与一致性测试通过。

**推广到两枚执行面工具**（同日）：实测 `run_command` 返回 `{ok, command, exit_code, stdout, stderr, streamed, interactionCount, message}`（`streamed=true` 表示输出经 SSE 流式下发、stdout 可能只含尾部），`git_operations` 返回 `{ok, action, repo, output, exit_code, message}`。均已写进描述。累计 **11 枚**工具带返回结构。

**差点改错一次行为**：曾判断“`git_operations` 的 action 有 enum 却不在必填 ⇒ 缺陷”，把它改成 `required: ["action"]`。实测不传 action 会**默认执行 status**（`ok=true`、`message="git status 完成"`），是有意的默认动作设计。已回滚 required，改为在描述里写明“不传 action 默认执行 status”。

教训：schema 看着不合规范，不等于行为是错的。必填化之前必须先实测“不传会怎样”，否则会把设计当缺陷修掉。42 条相关测试通过，注册表 176 枚不变。

## 15. 最终状态与遗留清单（2026-12-06 收尾）

### 已完成（全部有可复现证据）

| 项 | 证据 |
|---|---|
| 40 条回归基线 | 四次复现逐项一致：`37/130`、整题 `6/40`、限流 `0` |
| 零成本评测通道 | 本机 Ollama `qwen2.5:3b-local`，`temperature=0`、`tool_choice=auto` |
| `terminal` 拆分 | 6 枚单动作工具 + 旧入口保留，注册表 176 枚，真进程端到端验证（PID、stdout、回收） |
| 安全漏洞修复 | `terminal`、`sandbox_session` 补审批门；`terminal_` 前缀族覆盖拆分件 |
| 三处名单一致性 | `test_tool_surface_consistency.py` 3 条，首次运行即抓到 `sandbox_session` 存量漏洞 |
| 返回结构（S2） | 15 枚工具带实测返回结构说明（终端族 6 + 只读 3 + 执行面 2 + 旧终端 1 + 原有 3） |
| 同义工具（S4） | `web_search` 标注为 `search_web` 兼容别名（实现本就同源） |
| 描述质量看板 | `benchmarks/tool-use/tool_description_audit.py`，读数落 `reports/desc-audit-20261206.json` |
| 测试总量 | 七套关键测试 **244 条**全绿；新增测试 2 个文件 12 条 |

### 遗留清单（按优先级，附验收方式）

| 项 | 现状 | 下一步与验收 |
|---|---|---|
| S2 剩余 25 枚宽工具 | 清单在 `reports/desc-audit-20261206.json` 的 `missing_return_wide` | 每枚实测一次返回键、写进描述；用看板脚本复跑，`missing_return_wide` 归零即完成 |
| S3 调用示例 | 0 枚 | 给 10 枚高频工具各加 1–2 条 description 内示例；看板 `with_example` 计数验收 |
| S1 剩余 14 枚宽工具拆分 | 仅 `terminal` 完成 | 按 `terminal` 模式逐族拆，每族跑一次 244 条套件 + 40 条回归 |
| 旧 `terminal` 摘除 | 保留中 | 调用方迁移完成后摘除，摘除时同步三处名单与词条 |
| 前沿档对照评测 | 未做 | 通道余额恢复后跑一次，补“差多少”的定量答案 |

### 接手入口（三条命令）

```powershell
# 描述质量看板（缺口清单来源）
.\apps\ai-service\.venv\Scripts\python.exe benchmarks\tool-use\tool_description_audit.py --json benchmarks/tool-use/reports/desc-audit-<日期>.json

# 40 条回归（低于 37/130 即退化）
$env:OPENROUTER_API_BASE='http://127.0.0.1:11434/v1'; $env:OPENROUTER_API_KEY='ollama-local'; $env:BFCL_MODEL='qwen2.5:3b-local'; $env:BFCL_LIMIT='40'; $env:BFCL_CONC='2'; node fc-bench/bfcl-multi-turn-bench.mjs

# 七套关键测试（244 条）
cd apps/ai-service; .\.venv\Scripts\python.exe -m pytest tests\test_mcp_server.py tests\test_terminal_approval_gate.py tests\test_tool_surface_consistency.py tests\test_tool_search.py tests\test_tool_search_whitelist_scope.py tests\test_high_risk_tool_list.py tests\test_llm_tool_approval_gate.py -q
```

### 结论

工程骨架已在前沿：工具循环、审批门、检索装载、MCP 协议、跨端展示五件齐备。
效果证据落后一个量级：只有本机小模型读数，没有前沿档对照——瓶颈是通道余额，不是实现。
差距的落点已经量化为三个数：严格模式兼容 **7.1%**、返回结构覆盖 **15/176**、调用示例 **0 枚**。这三项是接下来唯一值得投入的方向，其余（工具数量、同义重复）已被数据排除。
- BFCL 本轮 4/4 ERR 是通道问题，不是能力读数；历史 13.51% 样本仅 10 道且 4 道限流，不得对外引用为“能力水平”。
- 命令行栈的 59.1%、97/97、168/168、388/388 均为仓库记录（2026-11-27/28），本文未重跑；引用时须注明日期与“构造语料”属性。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
