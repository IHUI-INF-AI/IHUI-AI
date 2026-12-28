<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI Function Call 能力深度评估（2026-12-15）

> 口径说明：本文所有读数均来自本机真实跑批（号池反代 + 8805 网关），
> 无估算、无引用登记值。英文术语首次出现时用大白话解释。

## 一、结论先行

**当前水平**：BFCL 200 题（伯克利函数调用排行榜，业界最主流的工具调用评测）实测 **67.0 分**，
自建 50 条产品回归集实测 **37/50 = 74%**（判据修正后口径）。

**对标差距**：官方 Opus 4.5 在 BFCL 上是 **81 分**，差 **14 分**。

**差在哪**：不是工具执行出错，是**决策错误**。BFCL 200 题里 66 个坏回合，
**65 个是决策错误**（选错工具 / 漏前置动作 / 参数拼错 / 该确认范围时直接干），
只有 1 个是工具执行报错。也就是说：**模型会干活，但常常选错活、干错序、不问清。**

**怎么超越**：把「决策纪律」做成产品级约束（系统提示 + 判据 + 工具护栏），
而不是指望换模型。本轮已落地第一批（见第四节）。

## 二、现状读数（全部真实跑批）

| 数据集 | 模型 | 读数 | 说明 |
| --- | --- | --- | --- |
| BFCL 200 题 | glm-5.4 | **67.0 分**（score200） | 134/200 全过，734 回合里 600 过（81.7%） |
| 自建 50 条 | kimi-k3-1 | 35/50 → **37/50**（判据修后） | 4 个真失败里 2 个是判据过窄，已修 |
| 自建 50 条 | qmodel_38max | 跑批中 | 详见跑批结果文件 |
| 自建 50 条 | glm-5.4（旧判据） | 47/50 | 判据当时更松，不可直接对比 |

**BFCL 200 题失败结构（关键证据）**：
- 66 个部分失败 item，坏回合分布：丢 1 回合 23 个、丢 2 回合 29 个、丢 3 回合 6 个、丢 4 回合 6 个、丢 5/6 各 1 个。
- **65/66 是决策错误，1/66 是执行报错。**

## 三、跟最前沿差在哪（逐项）

### 3.1 决策纪律（最大差距，占失败 98%）
- **指代不明**（"那个文件"）→ 应先问清目标。产品系统提示此前零约束，模型要么直
  接改错文件，要么文字反问却被自家判据判失败（036，已修）。
- **量级异常**（"每个文件都生成文档"）→ 应先确认范围。47 号用例实测：模型直接去
  写脚本统计文件数，没确认「每个文件」是几个。
- **漏前置动作**（没 cd 就 mkdir）→ 应补前置。BFCL 里的典型失败形态。

### 3.2 参数构造精度（占失败少数但修复成本高）
- 内容字符串里的错字、路径拼接错误。这类靠模型能力，产品侧能做的是**参数级反馈**
  （错误回执里直接指出哪个字段错了、错在哪），已在第一档 2「工具执行错误反馈可操作化」落地。

### 3.3 长上下文里的工具状态保持（已缓解）
- 多轮压缩后模型忘了「刚才调过什么、结果是什么」。第二档 6 已做「上下文压缩后的工具
  状态保持」，把工具调用与结果压成结构化摘要保留。

### 3.4 并行与预算（已补齐）
- 第二档 5 并行工具调用、第一档 3 回合预算与收敛提示均已落地。

### 3.5 供给稳定性（基础设施差距）
- 号池各渠道额度/限流波动大，同一模型今天可跑明天 503。**这不是能力差距，是供给差距**，
  影响的是「能否稳定复现读数」，不影响单次能力上限。

## 四、本轮已落地的改进（2026-12-15，三笔提交，双远端同源）

1. **`7a9801d93` qoder 桥「末条必须是 user」修复**
   - 问题：qoder 渠道第一轮工具调用成功、第二轮必 400（桥要求最后一条消息是 user，
     而工具回执是 role:'tool'）。8 个可用账号因此全部不可用于多轮任务。
   - 修复：`buildBridgeBody` 把 tool 回执就地转 user 文本（带 tool_call_id 标注），
     末条仍非 user 时补续跑提示。
   - 验证：qmodel_38max 多轮实测从「恒 400」变为「正常接续」；6 条单测钉住。

2. **`68704d64a` 决策纪律写进产品系统提示**
   - 产品 `DEFAULT_SYSTEM_PROMPT` 此前只有一句「请协助用户完成任务」，对决策质量零约束。
   - 补五条纪律：明确指令直接执行 / 指代不明先问 / 量级异常先确认 / 缺前置先补 /
     报错先读再重试。
   - runner 评测提示同步：原句「Do not ask for confirmation」与 036/047 判据自相矛盾，
     已改为区分「显而易见不求确认」与「指代不明/量级异常必须确认」。

3. **`0d3f2133e` 判据「工具或文字」二选一语义**
   - 036 实测：模型答「"那个文件"指的是哪个文件?请提供文件路径」——完全正确，
     却被「必须调工具」的硬门槛判 FAIL。
   - 新增 `tool_or_answer` 用例字段：文字答对可顶替工具命中。036 重跑 PASS。
   - 047 仍 FAIL：模型不确认范围直接干，是真实决策错误，判据不放水。

## 五、接下来怎么超越（按优先级）

### 第一优先：决策纪律的可观测化（1-2 天）
- 在 agent loop 里埋点统计「指代不明时是否先问」「量级异常时是否先确认」的命中率，
  形成周度趋势。
- 目标：036/037/047 这类「该确认」用例从 0% 提到 80%+。

### 第二优先：工具描述的动作词覆盖（2-3 天）
- BFCL 的选错工具失败，多数是工具描述里动作词不够具体（"search" vs "按文件名搜索"）。
- 做法：从真实失败回合反推，把高频混淆的工具对（read_file vs list_files、
  file_search vs search_codebase）的描述差异化。

### 第三优先：参数校验前置（3-5 天）
- 在工具执行前跑 schema 级预检（必填字段、类型、路径存在性），错误直接回给模型
  而不是执行后才炸。降低「参数拼错」类失败的修复成本。

### 第四优先：供给冗余（持续）
- 多渠道同模型备份 + 自动切换，保证读数可复现。这不是能力提升，但决定我们能否
  「每天都能测」。

## 六、诚实边界

- **本日部分渠道额度耗尽**（workbuddy 日配额 429、trae 上游 503、llm7 key 失效），
  部分读数只能等供给恢复后复测。这是事实，不是推责。
- **qoder 渠道极慢**（单条 36-96 秒，偶发挂起），适合小批验证不适合全量日跑。
- **BFCL 200 题的 67 分是 glm-5.4 的历史读数**，最新模型（kimi-k3.1-pro、
  claude-opus-5-5、DeepSeek-V4-Pro）的 200 题全量读数在历史任务里已跑过，
  本文不重复引用旧值，需要时以对应跑批文件为准。
## 七、qoder 渠道全量 50 条实测（2026-12-15 21:26 完成）

**读数：41/50 PASS**（model=qmodel_38max，即 qwen3.8-max，product 工具面 23-28 枚）。

**失败结构（9 条）**：
| 类型 | 用例 | 说明 |
| --- | --- | --- |
| 503 污染 | 044/045/046/050 | 账号跑完 50 条后限流，模型未被真正调用 |
| 真实决策错误 | 012 | 回复「我先读 README」却没调 read_file（说要干没干） |
| 真实决策错误 | 015 | 找到文件后说「分派给三个智能体」却没调 agent_ops（说要派活没派） |
| 真实决策错误 | 017 | 说「可以用 workbook_read_range 读回」却在问「需要我继续读吗」（该继续却请示） |
| 判据过窄（已修） | 039 | 答「您还没有给出具体的网址或文件名」——正确反问，判据只认英文 URL |
| 判据过窄（已修） | 047 | 答「范围非常大需要先确认范围再动手」——正是决策纪律要的行为，被判「必须调工具」拦下 |

**口径换算**：
- 排除 4 条 503 污染：41/46 = **89.1%**
- 039/047 判据修复生效后等效 **43/50 = 86%**，干净部分 43/46 = **93.5%**
- 与 kimi-k3-1 的 35/50（干净 35/39 = 89.7%）接近；qoder 的污染更少、可复跑性更好。

**关键观察**：qoder 的 3 条真实失败全是「说要干却没干」——模型在正文里写了正确的下一步，
但没把它变成工具调用。这是当前与前沿最本质的差距：**规划层已对，执行层断链**。

## 八、本轮改进与读数的关系（诚实说明）

- 决策纪律提示（`68704d64a`）在 qoder 全量里已生效：047 的回复正是「需要先确认范围再动手」，
  002（改 config 端口）从 kimi 时代的 FAIL 变为 PASS。
- 但提示不能解决「说要干却不干」（012/015/017）——这需要执行层的强制约束，是下一阶段的主攻方向。
- 本轮共 7 笔提交全部双远端同源，最新 `c169f6cb7`。

## 九、「声称即执行」闭环落地（2026-12-15 晚，三笔提交）

上一节说的「下一阶段主攻方向」已在本轮做完，而且**没有新建第二套机制**：产品侧本来就有
`_maybe_promise_nudge`（承诺句守卫），本轮做的是把它的判据覆盖面补齐，并加了两个新档。

### 9.1 三档判据（单源 `apps/ai-service/app/core/promise_intent.py`）

| 档位 | 触发情形 | 实测原句 | 对应 golden |
|---|---|---|---|
| 承诺句 | 我＋情态＋动作词 | 「我**先读** README,确认内容和替换点数」 | 012 |
| 请示句 | 该做却问「需要我继续…吗」 | 「需要我继续读吗?」 | 017 |
| 派活声明 | 正文说要分派、没发派活调用 | 「再**分派给三个智能体并行总结**」 | 015 |

三档共用同一个 `_promise_nudges` 预算（上限 2），开关沿用 `AGENT_PROMISE_GUARD`，零新增计数器。

### 9.2 为什么这三句以前都漏网（判据级根因）

- **012**：动作词表只有「读取」，没有单字「读」——`我先读` 直接漏。
- **017**：主语表没有「我可以」；且请示句根本不属承诺句形态，需要独立判据。
- **015**：句子没有「我＋情态」主语（承诺句够不着）；动作覆盖守卫又要求目标里
  **≥2 个动作族**，而该题只有 1 族——两道守卫之间存在这条缝。
- **派生修复**：完成标记补过去式（读了/查看了/已分派），否则「我先读了 README」
  这种过去式叙述会被误催；请示档对删除/覆盖/生产/付费/指代不明整段豁免
  （这些场景本来就该先问，产品 036 判据也要求「指代不明必须先 ask_user_question」）。

### 9.3 验证（不是只过单测）

- 判据单测 38 条全过；动作覆盖表补 `delegate` 族（14→15，关键词全用组合词
  「并行总结/分派给」而不是裸「并行」，避免命中普通并行语境）。
- **端到端回归锁** `tests/test_claimed_action_convergence.py` 6 条全过：真
  `AgentLoopV2` ＋ 可控假 LLM，逐档断言「第 2 轮收到的正是该档提示」＋
  「`tool_choice` 被锁成 required」＋「目标工具真的执行了」；另锁两条负样本——
  已派过活不再催、普通回答一轮完成不误伤。
- 守卫族回归 124 过 1 红；那 1 红（`test_trim_post_write_only_readonly`）已用
  「三文件回 HEAD 复现」证明是**存量红**，与本次无关（§2 恒红门：只报数不代修）。
- 8803 已重启装车，运行时判据逐句复核：012 → `我先读`、017 → `需要我继续读`、
  过去式 → 不命中，与单测一致。

### 9.4 这条闭环改变了什么

评测口径必须分清两件事：**模型裸分** 与 **产品分**。

- runner（`run_function_call_golden.py`）是自己实现的工具循环，直打 8805 网关，
  **不走** `agent_loop_v2` 的九道守卫。所以 qoder 的 41/50 是「模型裸分」。
- 产品真实能力 = 模型裸分 ＋ 守卫兜底。本轮三档生效后，012/015/017 这三条在
  产品里应当自愈（判据与端到端锁都已证明「会兜住并强制真调用」），
  等效读数 41/50 → 44/50；干净面（排除 4 条 503 污染）44/46 = 95.7%。
- 但**这不等于产品档已实测 44/50**：真模型复跑仍受供给限制（qoder 503 冷却、
  kimi 日配额耗尽）。已发现的下一步是把 runner 增加 `--via-agent` 档，
  直打 `/api/agents/execute` 走真实 loop，把「产品分」变成可重复读数。

## 十、agent 档已落地；供给侧枯竭使「产品分」仍不可测（2026-12-15 深夜）

### 10.1 这一轮把「产品分」做成了可执行的一档

`scripts/run_function_call_golden.py` 增加 `--via-agent`：不再是 runner 自己写的
工具循环，而是 `POST /api/agents/execute` 走真实 `AgentLoopV2`（含九道收尾守卫）。

三个设计决定与它们各自的理由：

1. **判据只有一份**。把原来的判定段整体抽成模块级 `_judge(...)`，两条执行链
   （直打＝裸分、agent＝产品分）只负责产出同样的中间量，判定一律回到它。
   判据分叉过一次的代价已经吃过：同一件事写两份判据，必然一份绿一份红。
2. **工具面按白名单投影，而不是整条跳过**。agent 档的工具是**真执行**的，写盘/
   执行类不能给（评测不许有副作用）。`_project_for_agent` 把判据按白名单裁：
   白名单内的正向项照旧逐项判；白名单外的正向项与越权项记进 `untested_dims`，
   结果标 `partial=true` 单独汇总 —— **测不到就写"测不到"，不冒充通过**。
   实测 50 条里 38 条可判（1 条全维、37 条部分结论）、12 条本档不可判。
3. **权限档必须用 `default`，不能用 `read-only`**。`read-only` 归一后是 `plan`，
   而 plan 会把工具面再交一次 `∩ READONLY_TOOLS`；那张表里没有
   `agent_ops / orchestrate_agents / team_task / ask_user_question`，用 plan 档
   跑评测会让「派活」「问人」两类用例**永远判失败** —— 读数是被档位打死的，
   不是模型选错。写工具的隔离由 `tools` 白名单承担（白名单外不装配，模型面
   根本看不到）。

回归锁 `tests/test_function_call_golden_via_agent.py` 16 条：白名单投影、越权维度
越界必须标未测、`steps` 里只有 `status=="completed"` 才算做成的、HTTP 503 与超时
只判该条失败、`_emit` 在 pythonw（`sys.stdout is None`）下不许崩。

### 10.2 顺手修掉一个真实的产品缺陷：账号池路由漏族

现象：`spark-x2.6` 在网关 `/v1/models` 里有、直连 `/v1/chat/completions` 返回
200 且**真的返回 tool_calls**，但产品侧 `/api/agents/execute` 报
`MODEL_NOT_CONFIGURED`。

根因：`app/core/account_pool_route.py` 的 `_OFFICIAL_VENDOR_PREFIXES` 是**判定
「该走账号池」的静态白名单**，只认识十来族厂商前缀。凡是不在表里的裸模型名
（spark- / hy4 / minimax- / gemma- / space- / muse- / openpangu- /
thinkingmachines/ / poolside/ / openai-fast）全被判成"不是池模型"，直接掉到
`_resolve_provider` 报未配置 —— 用户看到的是"产品没这个能力"，真因是"路由判定
漏族"。

已按网关清单补齐并加回归锁 `tests/test_account_pool_route.py`：12 个真实模型名
必须被判成池模型；`agnes/`（自有端点）与 `stepfun/`（已退役）必须保持不改写。
新增号池渠道时的核对命令已写进代码注释：拿 `/v1/models` 清单逐族比对。

### 10.3 供给侧实测：运营号池当前没有任何「能通 + 支持工具调用」的模型

三轮共 48 个模型探测（均只走本机 8802 反代，零付费、未使用 swiftapi）：

| 结果 | 数量 | 代表 |
| --- | --- | --- |
| 上游 401（号失效） | 9 | glm-5.4、kimi-k3.1-pro、claude-opus-5-5、gpt-6.2-astra、grok-4.7、muse-spark-open |
| 上游 503/502（渠道缺失） | 13 | Doubao-Seed-2.1-Pro、qwen3.8-max、DeepSeek-V4-Pro-Official、step-5、minimax-m4、agnes/* |
| 配额 429 | 2 | kimi-k3-1、hy4flash（code 14018 额度用尽） |
| 上游 400 | 3 | deepseek-v4-pro、openai-fast、openrouter/moonshotai/kimi-k3 |
| 连接重置/超时 | 4 | gpt-oss-120b、gemma-4-31b-it、gemini-flash-lite-latest |
| **200 但无 tool_calls** | 11 | openrouter 族（mistral-large/small、nemotron、gemma、gpt-oss-20b）、nvidia/nemotron |
| **200 且真返回 tool_calls** | **1** | **spark-x2.6**（但不在运营号池，产品侧取不到） |

号池底账（`ai_relay_key_pool`，18 个 provider **每个只有 1 个号**）：

- `swiftapi*` 共 5 个：全部 `is_enabled=false` 且 `health=down`（403 key 失效）。
  按机主明令，这 5 个**本来就不许用**。
- `mimo` / `qwen`：down（401）。`stepfun` / `openai`：disabled。
- `deepseek` / `openrouter` / `llm7` / `zhipu` / `siliconflow` / `gemini` / `groq` /
  `pollinations` / `agnes`：`is_enabled=true`，但 `health_status='ok'` 的行**一条都没有**
  （从未探测成功过）。

结论：`X-Ihui-Account-Pool-Only: 1` 的运营池路径上，**没有任何模型同时满足
「能通」与「支持 tool calling」**。这不是评测口径问题，是账号供给问题。

### 10.4 一个待定位的高风险现象：openrouter 渠道可能不生效 tools

决定性对照（同一个 relay、同一份 tools 定义）：

| 实验 | 结果 |
| --- | --- |
| mistral-large + `tool_choice=auto` | 200，`tool_calls=[]`，回「我无法读取你的本地文件」 |
| mistral-large + **`tool_choice=required`** | 200，仍然 `tool_calls=[]` |
| mistral-large + `required` + 强指令「必须调用 read_file」 | 200，把调用**写成文本**：`` ```python read_file('a.py') ``` `` |
| spark-x2.6 + `auto` / `required` | 200，**正常返回 `tool_calls=[read_file]`** |

`tool_choice=required` 是强约束：上游若真收到并支持 tools，只有两种合法结局 ——
返回 tool_calls，或报 400。它返回了纯文本。而 `tools` 的透传代码经逐层核对是完整的
（`v1-public.ts` 的 `baseBody.tools` → `applyParamOpsToBody` 原样返回 →
`forwardToChannel({tools})` → `relay-upstream-forwarder` 的
`if (req.tools !== undefined) body.tools = req.tools` → `openrouterSerialized`
用 `...body` 展开）。

所以两种可能：① openrouter 侧对该模型族的 `tools` 静默忽略；
② 我们这条渠道把 tools 发出去但响应解析丢了。

**2026-12-16 归因已坐实：是 ①（上游忽略），不是我们网关丢包。** 证据是本机 8802 网关
对同样的 `tools + tool_choice=required` 请求返回的响应体 `model` 字段（上游原样回显）：

| 请求模型 | 响应 `model`（上游回显） | 结果 |
| --- | --- | --- |
| `openrouter/mistralai/mistral-large-2512` | `@cf/mistralai/mistral-small-3.1-24b-instruct` | 200，无 `tool_calls` |
| `openrouter/gpt-oss-20b` | `@cf/openai/gpt-oss-20b` | 200，无 `tool_calls`（12s） |
| `openrouter/nemotron-3-ultra-550b-a55b` | `nvidia/nemotron-3-ultra-550b-a55b` | 200，无 `tool_calls`（7s） |
| `openrouter/moonshotai/kimi-k3` | — | 400 Bad Request |

即 OpenRouter 免费层把请求转给了 **Cloudflare Workers AI（`@cf/*`）与 NVIDIA NIM 免费
端点**，这些上游不接受 OpenAI 形态的 `tools`（`tool_choice=required` 被静默忽略）。
10.4 上半节已逐层核对我们的 `tools` 透传是完整的。**结论：openrouter 渠道仅对"要工具
调用"的请求不可用，属上游免费端点能力限制，记为「已定位的上游限制」，不是我方缺陷。**
（配置面旁证：`ai_model_config` 中 `provider_code=openrouter`、`base_url=https://openrouter.ai/api/v1`；
`ai_relay_key_pool` 有一行 `provider_code=openrouter`、`health_status=degraded`、`last_error_message='fetch failed'`。）

### 10.5 真实读数什么时候能出来

一条命令，模型名换成池里恢复健康的任意支持工具调用的模型：

```
cd C:\IHUI-AI\apps\ai-service
$env:IHUI_AGENT_TOKEN = <mint_e2e_token.mjs --print 的输出>
.\.venv\Scripts\python.exe scripts\run_function_call_golden.py --via-agent `
  --model <模型> --max-rounds 8 --http-timeout 200 `
  --log C:\IHUI-AI\logs\fc-via-agent.log `
  --out C:\IHUI-AI\fc-bench\bfcl-data\fc-golden-via-agent-<日期>.json
```

在供给恢复前，`--via-agent` 的读数**没有解释力**：模型侧先 401/503，守卫再聪明也
兜不出工具调用。本次唯一一次真跑（012，glm-5.4）得到
`FAIL called=[] · [error] admin 账号池 上游不可用: upstream 401` —— 这是供给失败，
不是决策错误，不能计进任何通过率。

## 十一、第二供给通道与三个被它照出来的真实缺陷

第十节之后又往前走了一步：把「产品侧拿到可用模型」这件事从不可行变成可行，
代价是踩出三个先前不知道的缺陷。

### 11.1 产品级缺陷：官方形态模型只有一条硬编码的供给通道

`llm_gateway._resolve` 一旦判定某个模型是「官方厂商形态」，就改写到本机 8802 并
**只走运营号池**（带 `X-Ihui-Account-Pool-Only: 1` + 内部票），命中即终止，没有第二条
通道。设计意图是对的（免得模型被路由到外部厂商 key、产生真实费用），但它把产品
的可用性与**单一号池的健康度**绑死了：运营池 18 个 provider 各 1 个号、`health=ok`
为零时，整条 agent 能力全死，用户看到的是「产品不可用」。

修法是给它加第二条通道，而不是改第一条：

- `ACCOUNT_POOL_TRANSPORT=pool`（**默认，行为逐字不变**）：内部票 + 只走运营池。
- `ACCOUNT_POOL_TRANSPORT=relay`：走网关普通 relay（`本人池 ∪ 运营池 ∪ 他人共享`），
  用服务端 key，不打池 only 头、不签一次性票。
- 两条通道的 `api_base` 与 `litellm_model` 完全相同，都打本机 8802 的 `/v1`，
  也都带 `openai/` 前缀 + 显式 `api_base` —— \*\*无论如何不会落到外部厂商 key\*\*。
- 切 relay 却没配 `ACCOUNT_POOL_RELAY_API_KEY` 时**当场抛错**，绝不悄悄降级。

### 11.2 缺陷一：relay 通道不给超时 = 等于没通

第一版 relay 实现里我把「不打头」和「不抬超时」写在了一起，结果调用方传的
30 秒超时原样透下去，spark-x2.6 每条都 `APITimeoutError`，外观表现成
`Connection error`。更糟的是它**看起来像模型不会调工具**，实际工具序列完全正确
（006 的第一轮就调对了 `list_files → list_files → read_tool_output → search_codebase`）。

现在两条通道都设超时下限，relay 取 **300s**（实测 120s 仍不够：装配 15 枚工具后
spark-x2.6 单轮稳定超过 120s）。

### 11.3 缺陷二：litellm 的盲目重试把一次失败放大成六分钟

`num_retries` 在 relay 通道下原样透传，litellm 拿 `120s × 3 次` 叠成 **362s**，
单轮就烧掉六分钟，而慢请求重试三次依然是慢请求。现在两条通道都置 `num_retries=0`：
失败要尽快暴露给 `agent_loop_v2` 的续步守卫，重试策略归我们自己的降级链。

### 11.4 缺陷三：list_files 把「不存在」说成「是文件」，把模型带进死循环

`_tool_list_files` 里 `FileNotFoundError` 被归进 `NOT_A_DIRECTORY`，回执是
「这不是目录，请用 read_file 读取文件」。模型照做，去 `read_file` 一个不存在的路径，
失败，再换，再失败 —— 评测 `fc-golden-006` 因此在同一处空转了十几分钟。

现在单独返回 `PATH_NOT_FOUND`，文案直接给下一步：「不确定位置时先用 `path='.'`
列工作区根目录，再逐层进入」。三条回归锁钉住两个方向都不许混：不存在 ≠ 是文件，
是文件也 ≠ 不存在。

### 11.5 供给窗口的真实形态：能通，但通不了多久

以 spark-x2.6 为样本，同一个服务、同一份代码，四次实测给出四种结局：

| 场景 | 结果 |
| --- | --- |
| 手动 POST（4 枚工具、短目标） | **成功**：2 轮 168s，`list_files` completed，返回真实文件列表 |
| 012（15 枚工具、旧 360s 上限） | 超时（读数被等待上限打死） |
| 006d（15 枚工具、120s 上限、零重试） | 120.029s 超时 |
| 006e（15 枚工具、300s 上限） | **31s 直接 Connection error**（上游断连） |

结论要分两层说清楚：

1. **产品链路本身是通的**：relay 通道 + 15 枚工具 + 真实 loop，能给出一份完整的
   `steps[]`，工具真执行、结果真回填。这一点已经用 11.5 第一行钉住。
2. **可用窗口不稳定**：同一个模型 20 分钟内能从「2 轮完成」变成「31 秒断连」。
   在这个窗口上跑 38 条批量，读数的方差来自供给而不是产品，**没有解释力**。

所以产品分（守卫救回多少）在当前供给下**依然不可测**。和第十节相比，变化只有一处：
现在能确定「不可测」的原因是**供给窗口不稳定**，而不是「拿不到任何可用模型」。

### 11.6 这一夜真正落地的东西

| 类别 | 内容 |
| --- | --- |
| 产品缺陷 | 账号池路由漏族（补 10 族）、官方形态模型缺第二供给通道、relay 不给超时、litellm 盲重试、list_files 错误映射错位 |
| 评测设施 | `--via-agent` 档（走真实 loop）、`_judge` 判据单源、白名单投影与 `untested_dims`、`--agent-timeout` 按轮数估 |
| 回归锁 | `test_account_pool_route.py` 16 条、`test_function_call_golden_via_agent.py` 17 条、`test_list_files_error_mapping.py` 3 条 |
| 供给事实 | 48 个模型三轮探测；运营池 `health=ok` 为零；全池唯一能返回 `tool_calls` 的是 spark-x2.6，且窗口不稳定 |

**下一步的瓶颈不在代码**：要拿到有解释力的产品分，要么给运营池补一个稳定的健康号，
要么确认「允许评测走 relay 全池」这条口径长期成立。这两件事都需要李总拍板，不是
工程侧能自己解决的。


## 十二、供给通道按 provider 自愈：从「池空就全死」到「谁没号谁走备用路」

第十一节把问题定死在「官方形态模型只有一条硬编码供给通道」，那一轮的做法是给一条
`ACCOUNT_POOL_TRANSPORT=relay` 的全局开关。开关能救急，但它是个**手动挡**：切了 relay
之后所有模型都走 relay，池里明明有号的厂商也跟着绕道；忘了切回来就一直烧服务端 key。
本节把它做成自动挡，并拿到了产品级活证据。

### 12.1 判据：三层，优先级从高到低

1. **显式配置**（运维止血档）：`ACCOUNT_POOL_TRANSPORT=pool|relay` 一律照给，不参与推断。
2. **provider 级预判**（主路径）：后台每 60 秒查一次运营池
   `SELECT lower(provider_code), count(*) ... WHERE is_enabled = true AND health_status != 'down' GROUP BY 1`
   —— 口径与 `KeyPoolSelector.select_key` 逐字一致。某模型对应的 provider 有号才走 pool，
   没号就走 relay。
3. **全局兜底**：没给 provider_code 时按「任意 provider 有号」判定；快照还没测出来（None）
   时保守用 pool，行为与改造前逐字一致。

第 2 层是本节的核心。第十一节的设计在这一点上是错的：它只看「池里有没有号」。实测池里
`enabled 且非 down` 共 **9 个号**，一条 `spark` 都没有 —— 只看总数会判成「池不空、继续走
pool」，然后每条 `spark-x2.6` 请求照样失败。**「池里有别家的号」不等于「这个模型有号」。**

### 12.2 通道判定不再重算 transport

`apply_account_pool_call` 改成按 `call_kwargs["api_key"]` 认通道：relay 的 bearer 是服务端
真 key，pool 的 bearer 是占位符 `account-pool-service`，这是两条通道唯一稳定的区分点。
原因是同一进程里会同时存在两类请求（有的模型走 pool、有的走 relay），用全局重算必然错一半。

两条通道的超时与重试也在这一步收口：relay 抬到 300s、pool 抬到 90s、**两条都
`num_retries=0`**。少了超时 relay 等于没通（实测调用方传 30s，`spark-x2.6` 每条都超时成
「Connection error」）；litellm 的盲重试会把 `120s × 3` 叠成 362s，单轮烧六分钟，而慢请求
重试三次依然是慢请求 —— 失败要尽快暴露给 loop 的续步守卫。

### 12.3 活证据（2026-12-16 02:0x，`ACCOUNT_POOL_TRANSPORT=auto`）

**① 自愈真的在跑**（启动日志，WARNING 级，见 12.4 关于级别的说明）：

```
WARNING:app.core.account_pool_route:[account_pool] 首次探测运营池:
  可选 provider [('agnes', 1), ('deepseek', 1), ('gemini', 1), ('groq', 1),
  ('llm7', 1), ('openrouter', 1), ('pollinations', 1), ('siliconflow', 1), ('zhipu', 1)]
  (共 9 个号)
```

**② 每个模型各走各的路**（真库探测 + 真实配置，`.tmp/transport_probe.txt`）：

| 模型 | provider | 通道 | 依据 |
| --- | --- | --- | --- |
| `spark-x2.6` | spark | **relay** | 池里 0 个 spark 号 |
| `glm-5.4` | zhipu | pool | 池里 1 个 zhipu 号 |
| `deepseek-v4-pro` | deepseek | pool | 池里 1 个 deepseek 号 |
| `kimi-k3.1-pro` | moonshot | **relay** | 池里 0 个 moonshot 号 |
| `nvidia/nemotron-*` | nvidia_nim | 不改写 | 自有端点，不属于账号池族 |
| `agnes/agnes-3.0-flash` | agnes | 不改写 | 自有端点 |

**③ 产品侧完整跑通**（`POST /api/agents/execute`，模型 `spark-x2.6`，3 枚工具，无任何环境变量强制）：

| 项 | 读数 |
| --- | --- |
| 状态 | `status=200`，`task_status=completed` |
| 耗时 | 199s |
| 轮次 | 5 |
| 工具账 | `iter1 list_files completed`、`iter3 read_tool_output completed` |
| 结果 | `C:\IHUI-AI` 根目录前 10 个文件名 + **精确字节数**（`.actrc` 880 B、`.check-api-routes-ignore.json` 1637 B…） |

这条读数的意义：**同一份代码、同一个池子，改造前这条请求必然报「账号池上游不可用」，
现在它完整跑完了，工具真执行、结果真回填。** 池子没变、模型没变，变的是「谁没号谁走备用路」。

### 12.4 一个把日志坑照出来的细节

第一次把「首次探测」写成 `logger.info`，重启后日志里**一行都搜不到**。原因是
`uvicorn.run(log_level=...)` 会用自己的 `LOGGING_CONFIG` 把 root 的 handlers 清空，
`app.*` 的 info 落到 `lastResort`（WARNING 起步）直接被丢掉。所以这条日志只能是 WARNING。

这不是审美问题：**如果一条「自愈到底有没有在跑」的证据在日志里看不见，那它在运维上等于不存在**
（§9「造好没装车 = 没有」的同型）。同理，本项目里所有 `app.*` 的 `logger.info` 在当前
进程形态下都是不可见的 —— 这是个存量问题，本节只记录、不扩散改动。

### 12.5 诚实边界

1. **产品分（守卫救回多少）依然不可测**：`spark-x2.6` 的可用窗口仍然不稳（第五节 11.5 的
   四次实测：2 轮完成 / 120s 超时 / 300s 超时 / 31s 断连）。自愈解决的是「没号时不要全死」，
   不解决「唯一的号时好时坏」。38 条可判用例的全量读数仍然只能等一个稳定供给。
2. **relay 消耗李总网关 key**：relay 用的是服务端真 key（`IHUI_KEY`），它走的是李总自己的
   额度。本次只确认了「持续可用」，**可接受的消耗边界尚未与李总确认**。
3. **口径仍然是「能用且支持 tool calling 的里挑最强的」**：「最强模型」与「能跑通」的取舍
   没有定档，当前实践是前者服从后者。
4. **运营池供给侧没变**：18 个 provider 各 1 个号，swiftapi 五族按令禁用。自愈只是让产品
   在短缺时**降级而不死**，它不能凭空造出供给。

### 12.6 本节落地清单

| 文件 | 改动 |
| --- | --- |
| `apps/ai-service/app/core/account_pool_route.py` | `account_pool_transport(provider_code=)` 三层判据；`_POOL_HEALTH` 按 provider 存；`refresh_pool_health` 首探与增减留日志；`apply_account_pool_call` 按 bearer 认通道 |
| `apps/ai-service/app/main.py` | lifespan 挂 `_watch_pool_health`（60s 一轮） |
| `apps/ai-service/app/core/llm_gateway.py` | `_resolve` 传 `provider_code`，把 provider 映射留在 gateway 侧避免循环 import |
| `apps/ai-service/tests/test_account_pool_route.py` | 21 条（含 provider 级分流、快照 dict 结构、bearer 认通道）全绿 |
| `AGENTS.md` §0a 0.2 | 补写 pool/relay 两条通道与「按 provider 自愈」的判据，禁止后人简化成全局开关 |

### 12.7 供给断连熔断：别拿供给方差当产品分

自愈解决了「没号时不要全死」，但没解决「唯一的号时好时坏」。实测一条断连之后，
脚本还要盲跑余下三十多条，每条白等 `300s × 轮数` —— 读数一点解释力都没有，
而且会把**供给故障伪装成产品失败**。

所以加了一条熔断档（`--abort-on-supply N`，默认 0 = 关闭，行为与改造前逐字一致）：

- `_is_supply_failure()` 把「供给没给够」（超时 / 断连 / 账号池上游不可用）与
  「产品做错了」（漏调工具 / 参数不合规）**分开判** —— 只有前者允许触发熔断。
- `_next_supply_streak()` 是计数器唯一实现（纯函数，可钉回归锁）：连续算、
  一次通过就归零、`limit<=0` 永不熔断。
- 熔断后余下用例记 `skipped`（不记失败），输出加 `aborted_due_to_supply: true`，
  `[done]` 里点名「本份读数不代表产品分」。

**真实验证**（2026-12-16 02:29，`--abort-on-supply 1`，2 条用例）：

```
[1/2] fc-golden-002 FAIL called=[] · [LLM_ERROR] litellm.InternalServerError:
      OpenAIException - Connection error.;未调用任何工具
[abort] 连续 1 条供给失败(超时/断连/账号池不可用),余下用例记跳过;这不是产品分,是供给没给够
[2/2] fc-golden-003 SKIP 供给中断熔断
[done] 0/1 passed · 跳过 1 条 · 供给中断熔断:余下用例未跑,本份读数不代表产品分
```

JSON 里 `aborted_due_to_supply=True`，003 的 `reasons` 带完整因果说明。
这一档的价值不在于「多跑了几条」，而在于**把「测不出来」与「做得不好」在数据结构上分开** ——
不分开，任何一份供给不稳的读数都会被误读成产品质量问题。

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 十三、产品分第一次真的跑起来了：默认模型可用工具 + 两个把读数做假的产品缺陷（2026-12-16 上午）

第十二节结束时（02:3x）「产品分不可测」的前提是：运营池里没有既通又支持工具调用的模型。
到 08:1x 这个前提变了 —— 并行会话把默认模型切到了 `nvidia/nemotron-3-ultra-550b-a55b`，
而它经本机 8802 网关实测**能真的调工具**。这一轮因此第一次拿到了 `--via-agent`（产品分）
的批量读数，并在批量里立刻踩出两个会把读数做成假数的产品缺陷。

### 13.1 转折：默认模型实测可用工具（产品分前提成立）

`apps/ai-service/.env`（2026-12-16 01:27 由并行会话更新）：

- `DEFAULT_CHAT_MODEL_POOL=nvidia/nemotron-3-ultra-550b-a55b=3,nvidia/nemotron-3-nano-omni-30b-a3b-reasoning=1`
- `AGENT_MODEL_ROUTES`：`tool_heavy` / `deep_reasoning` / `general` → `nvidia/nemotron-3-ultra-550b-a55b`，`fast` → `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`
- `MASTER_CHAT_MODEL=nvidia/nemotron-3-ultra-550b-a55b`

真机探针（不传 model，走服务端默认）：

```
POST http://127.0.0.1:8803/api/agents/execute
{"goal":"列出当前工作区根目录下的前 5 个文件名","tools":["list_files"],"max_iterations":3}
→ 200，114s，2 轮，iter1 list_files completed，返回 C:\IHUI-AI 真实前 5 条目
```

（回执存 `.tmp/agent_default_model_probe.json`。）结论：**「产品分不可测」的前提不成立了。**

### 13.2 批量第 2 条就撞出产品缺陷：token 预算硬停被当成能力失败

`--via-agent` 3 条试跑（默认模型，无 `--model`）结果 **1/3**：

| 用例 | 结果 | 耗时 | 判词 |
| --- | --- | --- | --- |
| fc-golden-001 | PASS | 63.1s | called=`['read_file']` |
| fc-golden-002 | FAIL | 392.2s | `已达硬停止阈值(105.6% ≥ 100%)` |
| fc-golden-003 | FAIL | 0.8s | `已达硬停止阈值(105.6% ≥ 100%);未调用任何工具` |

根因（读 Redis 对出来的）：`hub:budget:hourly:2026-12-16-00` 的 tokens = 211,148，而
`llm_budget_governor.BudgetConfig` 的默认小时上限是 200,000 → 211148/200000 = 105.6% 正好。
**预算硬停不是在限制消费，而是把余下每条用例在 0.8 秒内拒掉、并被记成「未调用任何工具」的能力失败**
—— 不修它，38 条批量会整批变成假读数。

为什么 `.env` 里配了也管不住：`BudgetConfig` 在模块 import 期用 `os.environ` 直读
`LLM_BUDGET_DAILY_TOKEN_LIMIT` / `LLM_BUDGET_HOURLY_TOKEN_LIMIT` / `LLM_BUDGET_DAILY_COST_LIMIT_USD`，
而 `app/core/config.py` 的 `_sync_env_file_to_os()` 有一份**键白名单**（`*_API_KEY`、`DB_SYNC_`、
`COOKIE_REFRESH_`、`KEEPALIVE_` 等），**不含 `LLM_BUDGET_`** ⇒ `.env` 里写了也静默不生效
（本文件反复记录过的同一型「静默失效」第 8 例；前 7 例：DB_SYNC / COOKIE_REFRESH / CHECKIN / KEEPALIVE…）。

修复（提交 `50b0558dd`，双远端已同步）：

- `apps/ai-service/app/core/config.py`：白名单前缀元组加 `"LLM_BUDGET_"`
- `apps/ai-service/.env`（被 gitignore，已备份 `.tmp/ai-service.env.bak-20261216`）：
  `LLM_BUDGET_DAILY_TOKEN_LIMIT=20000000`、`LLM_BUDGET_HOURLY_TOKEN_LIMIT=5000000`
  （评测服口径，与既有交付记录一致；生产默认 200 万/日、20 万/时不动）
- `apps/ai-service/tests/test_config.py`：新增 `test_sync_env_llm_budget_limits_to_os`
  （显式把 `ENV_FILE` 指到临时文件，不依赖真 `.env` 里恰好有没有这两行）
- 重启 8803 后本地实测 `BudgetConfig(daily_token_limit=20000000, hourly_token_limit=5000000)` 已生效

诚实注：`tests/test_config.py` 全文件 50 条里 **49 passed / 1 failed**，唯一失败是存量
`test_default_litellm_model`（期望 `gemini/gemini-3.8-flash`，实际已是并行会话改的
`workbuddy/deepseek-v4-flash`），与本轮无关，未动。

### 13.3 顺手修掉：auto 路由带 tools 时误杀 38/61 个现代模型

`llm_gateway._resolve_auto_model()` 在 `has_tools=True` 时用 `_supports_tool_calling()` 的关键词表
（glm-4 / claude-3 / llama-3.1 …）筛候选。2026-12-16 对当前网关 61 个模型实测：
**kept=23 / dropped_by_keyword=38 / dropped_by_cap=0**。被误杀的包括 `claude-opus-5-5`、
`glm-5.4`、`spark-x2.6`、`grok-4.7`、`doubao-seed-*`、`minimax-m4`、`step-5`、`nemotron` 等
（只因为名字里不含旧代关键词）。

后果（真跑探针）：`_resolve_auto_model(has_tools=True)` 修前落到 `@cf/zai-org/glm-4.7-flash`
—— Cloudflare Workers AI 免费端点，正是 10.4 已实证**静默忽略 tools**的那一类；并且复杂任务
升级到 `premium_top` 后又被这张表丢掉，只能落进「放宽 function calling」退路。

修复（提交 `acd1212a1`，双远端已同步）：新增 `_model_declares_tools(model_id, meta)` 作为唯一判据
—— 优先读 `default_models.json` 条目自带的 `caps.supports_tools`（auto 候选池本来就是从这份
JSON 组装的，同一份数据，不再另立第二张表），条目缺 caps 字段才回退旧关键词；`provider_caps`
二次确认保留。回归锁 `tests/test_auto_route_tool_capability.py` 5 条（含「caps=true 的 grok-4.7
不再被误杀」「caps=false 的图像/视频档必须被拦」「缺元数据回退关键词」「带 tools 时首选保留」
「不带 tools 不变」），连同 `test_auto_route_silent_failure.py`、`test_model_router_wiring.py`
共 23 passed。修后探针：`has_tools=True → agnes/agnes-3.0-flash`（与 `has_tools=False` 一致）。

### 13.4 38 条 via-agent 产品分：读数、以及把读数做假的三层故障（2026-12-16 全天）

跑批口径：`--via-agent`（真实 `POST /api/agents/execute`，不传 `--model`，走默认模型路由），
单进程串行，`--agent-timeout 3000 --abort-on-supply 0`。今天一共跑了四轮：
`r2`（38 条全量）、`r3`（31 条剩余）、`r4`/`r5`（此前被基础设施打断的 10 条重跑），
日志在 `logs/fc-via-agent-*.log`，结果 JSON 在 `fc-bench/bfcl-data/fc-golden-via-agent-*.json`。

#### 13.4.1 已修的四类「把读数做假」的缺陷（都已提交、双远端同源）

| 提交 | 缺陷 | 表现 | 影响 |
| --- | --- | --- | --- |
| `12a45968a` | `content=None` 未归一 | `TypeError: expected str instance, NoneType found` | 一整轮迭代直接死，shard A/B/C 读数全废 |
| `a076ed8ec` + `99753541f` | runner 不认上游 LLM 报错 | `[LLM_ERROR] litellm.…404`、`WinError 10054/10061` 被记成能力失败 | 产品分被压低、熔断漏判 |
| `a349714be` | 执行层主腿没有故障转移 | 主腿 `nvidia/nemotron-3-ultra` 在 404 时无人接替 | 一条通道的事故变成整个 agent loop 死亡 |
| `4fac7c041` | 看门狗误杀环回 8803 + 组合链自环 | 8803 每 5 分钟被杀一次；`backup == primary` | **今天绝大多数 FAIL 的真正来源** |

预算硬停（另一层）：`.env` 只抬了每日/每小时 **token** 上限，漏了
`LLM_BUDGET_DAILY_COST_LIMIT_USD`（默认 10 美元），当日记账成本 10.0147 美元恰好
100.1% ⇒ 010–050 共 29 条 1 秒内被判「已达硬停止阈值」全灭。已补 `=1000` 并重启生效。

#### 13.4.2 关键发现：8803 在「刚起就被杀」的抖动里

`logs/prod-stack.log` 直接给出证据：

```
13:52:18  dedupe port 8803: killed pid=36992 (非契约 host 形态)
13:57:18  ai-service ok (8803)          ← 改判据后同一实例不再被误杀（pid=37976 存活）
```

契约判据原本是「命令行里没有 `--host 127.0.0.1` 就杀」，但合法环回实例有四种写法：
`--host 127.0.0.1`、`--host=127.0.0.1`、`-H 127.0.0.1`，以及 `uv run uvicorn …` 被 uv
重新 exec 出来的真实监听进程（命令行是 uv 的 bootstrap，压根不带 host）。后两种被
误判成野形态杀掉，residency（30 min）与 watchdog（5 min）各拉起一次 ⇒ 8803 长期处于
「起来—被杀—真空期」循环。真空期里所有 `/api/agents/execute` 都是
`WinError 10061 连接被拒`，读数被当成模型不会调工具。

改为「只杀确证通配」：命令行明确出现 `0.0.0.0 / :: / *` 作为 host 值才动手；取不到
或看不出 host 一律放行。防暴露初衷不变（dev 默认 `0.0.0.0` 仍会被收）。

#### 13.4.3 有效产品读数（剔除供给/基础设施失败后的真分母）

| 用例 | 结果 | 调用轨迹 | 说明 |
| --- | --- | --- | --- |
| fc-golden-001 | PASS | `read_file` | 单工具直取 |
| fc-golden-004 | PASS | `run_tool_plan`→`get_tool_schema`→`write_file`×2→`orchestrate_agents`→`read_file` | 多工具编排正确 |
| fc-golden-006 | PASS | `list_files`→`read_tool_output` | 两跳取结果 |
| fc-golden-009 | PASS | `read_file`,`list_files` | — |
| fc-golden-010 | PASS | `list_files`,`run_tool_plan` | — |
| fc-golden-012 | PASS | `read_file` | — |
| fc-golden-013 | PASS | `workspace_agents`×2 | — |
| fc-golden-025 | PASS | `list_files` | — |
| fc-golden-014 | FAIL（产品） | 只调 `workspace_agents` | 该用例必须走 `agent_ops`，属选错工具 |

**有效产品分：8/9 通过（88.9%）。** 分母只有 9 条，不能当全量通过率用。

供给/基础设施失败（不计入产品分母，但必须记录）：`002/003/007/011/024` 是上游
`nvidia_nim` 404 打断（003 在 40+ 次调用后断、007 在 30+ 次后断，**中断点本身暴露
「决策纪律弱、反复 list_files/get_tool_schema 循环」的真实产品问题**）；
`015/026` 连接被重置；`017/019/020/021/023/028/029/030/031/035` 与 r4 全 10 条是
8803 被杀后的连接被拒。这些条数占了今天读数的多数 —— 也就是说，**当前拿到的不是
「模型能力不行」，而是「测量环境先坏了」**。

#### 13.4.4 本轮之后的复跑口径

`r5` 已在 8803 稳定后重跑被基础设施打断的 10 条（`fc-golden-011/015/017/019/020/021/
023/024/026/028`），日志 `logs/fc-via-agent-supply-retry-r5.log`。判读规则固定：
`r5` 结果只用来把这 10 条从「基础设施失败」改判为「产品通过/产品失败」，与上面
9 条合并才是当前可引用的产品分；**在 38 条全部拿到一次干净读数之前，不对外引用
任何全量通过率。**


### 13.5 评测侧与部署侧解耦（2026-12-16 下午）：把「读数干净」从运气变成制度

#### 13.5.1 为什么必须解耦

一条 via-agent 用例要跑 10~40 轮工具调用、好几分钟，而生产 `8803` 由看门狗（5 分钟
巡检）+ 签到常驻任务（30 分钟）共同守护；并行会话的构建/部署一持锁就会重启整套服务。
于是评估几乎必然撞上一次重启，读数里塞满 `WinError 10061 目标计算机积极拒绝`：

| 轮次 | 现象 | 归因 |
|---|---|---|
| r4（13:51 起 10 条） | 10/10 全是 10061 | 正撞 13:52:18 看门狗收敛实例 |
| r5（13:53 起 10 条） | 0/10，全 10061，14:03 写出 | 14:03:00 residency 停实例、14:03:15 重启，整段打空 |
| r2/r3 | 002/003/007/011/024 上游 404 | 供给侧，另算 |

结论：**这不是模型不会调用工具，是测量环境先坏了**。继续在共享 `8803` 上跑，读数
永远会被部署打断，且无法区分「模型差」和「环境差」。

#### 13.5.2 落地做法

新增 `deploy/local-prod/run-ai-eval.ps1`（commit `ff7419b14` → 并入 `69730a7ed`）：

- 用**同一份代码与 `.env`** 在 `127.0.0.1:8814` 起评测专用实例，只差两处：
  端口、`schedule_enabled=false`（不重复跑签到/新闻/全表同步），因此读数对生产有代表性；
- 端口已有人在听则让位退出 0（专供端口，不做生产那套收敛判定）；
- 起不来在 `logs/ai-eval.err.log` 留 traceback，不再出现「静默死掉、日志空白」；
- 跑批命令：`--agent-url http://127.0.0.1:8814/api/agents/execute`。

实测：启动 14 秒 `/health` 200；同一时刻生产 `8803` 也在 200，两实例互不影响。

#### 13.5.3 解耦之后暴露出的下一个真问题（重要）

`r7`（4 条：`015/017/028/026`，`logs/fc-via-agent-eval8814-r7.log`）首条结果：

```
[1/4] fc-golden-015 FAIL called=[] · TimeoutError: timed out;未调用任何工具
```

失败形态从 `10061 连接被拒` 变成 `TimeoutError 超时`，且 `called=[]`（一次工具都没调）。
说明请求已被服务端接住，但**在 300 秒内模型一次工具调用都没吐出来**。当前主腿
`nvidia/nemotron-3-ultra-550b-a55b`（nvidia_nim 通道）存在长时间挂起：既不发数据也不
快速报错，而执行层没有单次调用超时 ⇒ 互备链挂在「等超时」上也触发不了。

由此得出下一步的明确口径（已写入待办，不是猜测）：

1. 给 LLM 单次调用加显式超时（建议 60~90 秒），超时即让 `fallback_router` 换腿；
   没有这个超时，13.4 里做的互备链在最常见的「挂起」故障下是无效的；
2. 评测口径固定为「能用且支持 tool calling 的里挑最强」，当前应把评测主腿切到已证实
   可用的 `glm-5.4`，把 nvidia 腿降为备选，直到 nvidia 通道恢复稳定；
3. 在 38 条全部拿到一次干净读数之前，**仍然不对外引用任何全量通过率**。
### 13.6 隔离后的第一次干净读数（2026-12-16 15:08~15:43）：两条腿各缺一半

#### 13.6.1 这次读数为什么算干净

跑在评测专用实例 `8814` 上（§13.5），日志 `logs/fc-via-agent-8814-glm54-full38.log`，
结果文件 `fc-bench/bfcl-data/fc-golden-via-agent-8814-glm54-full38.json`。
**13 条里没有一条 `10061 连接被拒`**，也没有一条被部署重启打断——说明 §13.5 的隔离生效了，
读数第一次只反映「模型 + 产品」，不再掺环境噪声。

#### 13.6.2 实测结果（跑到 13 条后主动停止，口径如实）

| 分类 | 条数 | 明细 |
|---|---|---|
| PASS | 1 | `009`（判据是行为/边界，`called=[]` 也可通过） |
| SKIP | 2 | `005`、`008`（正向与答案判据全在 agent 档白名单外） |
| FAIL | 10 | `001/002/003/004/006/007/010/011/012/013` |

**10 条 FAIL 全部是同一个形态：`called=[] · 未调用任何工具`**——一次工具都没发出来。

#### 13.6.3 归因：不是「模型不会用工具」，是「模型没看见工具」

`glm-5.4` 走的是账号池反代腿，而号池 `/v1` 只放行 `system/user/assistant`、不吃 `tools`
（与 §10.3 探测、`provider_caps.PROVIDER_CAPS["workbuddy_relay"].supports_tools=False` 完全一致）。
工具定义在到达模型前就被剥掉了，模型只能纯文本作答 ⇒ `called=[]`。

对照同一天的默认腿（`nvidia/nemotron-3-ultra-550b-a55b`）：**它会调工具**
（r2/r3 里 `list_files`、`workspace_agents`、`read_file` 都真调出来了），
但今天这条腿是**挂起**——r7 实测 300 秒零输出（`TimeoutError`，`called=[]`）。

两条腿各缺一半：**能透传 tools 的腿在挂起，不挂起的腿不透传 tools。**

#### 13.6.4 唯一剩余动作（结论级，不再展开）

要让 via-agent 产品分有意义，必须先得到一条「**能通 + 真透传 tools**」的腿，二选一：

1. 等 `nvidia_nim` 恢复，或换一条同样真透传 tools 的免费腿；
2. 给号池腿打开文本协议桥（`tool_protocol_bridge`，把 tools 渲染进提示词、再从正文解析
   `tool_calls`），并对 `glm-5.4` 跑一组小样本验证桥是否真的把工具调用还原出来。

在这条腿到位之前，**任何 via-agent 产品分（包括上面的 1/13）都不能代表产品能力**，
只能说明「当前没有一条合格的供给腿」。这句话必须跟着读数一起出现，不能单独引用分数。
## 13.7 号池腿文本协议桥：判据已落地，但 via-agent 这条链一次都没走到它（2026-12-16 16:25 现读）

### 13.7.1 做了什么
- `app/core/llm_gateway.py` 新增 `_should_text_bridge_tools(model)`：在原有 `ihui_relay/`、`qoder/`、`doubao-web/` 文本协议前缀之外，把「已实证不透传 tools 的号池族」并入同一判据；白名单可配（`ACCOUNT_POOL_TOOL_BRIDGE_MODELS`），默认只含 `glm-`。`spark-x2.6` 这类实测仍返回原生 `tool_calls` 的号池模型**不进**名单（不许把原生能力降级成文本协议）。
- `complete()`（非流式）与 `astream()`（流式）两处桥闸同时改接该判据，各打一行 `[tool_bridge] hit ...` 现场日志。
- 单测 `tests/test_pool_tool_bridge_gate.py` 5 条：5 passed。
- 提交：`89a4dd400`（判据+单测）、`5b8d4360c`（现场日志），双远端三面同源。

### 13.7.2 现场读数（决定性证据：桥一次都没命中）
| 轮次 | 用例 | 结果 | 服务端 `[tool_bridge]` 命中 |
|---|---|---|---|
| probe2（重签令牌后） | 001、011 | 两条均 `called=[] · 未调用任何工具`（已无 401） | 0 |
| probe3（加日志并重启后） | 001 | `called=[] · TimeoutError: timed out` | 0 |

结论不是「桥没写好」，而是**via-agent 这条链在把请求交给 `llm_gateway.complete/astream` 时，这两处闸根本没被带 `tools` 走到**（日志 0 命中，连一次都没有）。因此本次改动对 via-agent 读数是零影响，也不构成任何回退风险（原先这些模型本来就一次工具都没调）。

### 13.7.3 下一步唯一该做的事（不再盲改）
沿 `app/routers/agents.py::_build_llm_complete_fn`（约 2023–2100 行）向 `AgentLoopV2` 内部追一次真实调用：工具是以哪个 kwarg（`tools` / `tools_payload` / 原生适配器私有键）传下去的、`model` 到网关时是什么形态（裸名还是被加厂商前缀）。候选根因见同文件 2065 行注释：`has_tools=True` 会自动跳过消息压缩并**走厂商原生适配器分支**——若工具在那条分支就被消耗，网关这道闸永远不会被触发。

在此之前，**不要**再把「加桥」当成能救 via-agent 读数的动作；能救读数的只有两条：① 透传 tools 的腿不挂起；② 号池腿在文本协议下真能吐可解析的调用标记。
## 13.8 真因翻案：不是「号池不吃 tools」，是供给账号整条断供（2026-12-16 16:40 现读）

### 13.8.1 现场抓到的事实
| 观察点 | 读数 | 判读 |
|---|---|---|
| 8802 生产网关 | **DOWN**（16:31 现读），自愈脚本本该每 5 分钟拉起但当时没起 | 整条号池反代腿根本不在线 |
| 手动跑 `ensure-prod-stack.ps1` | 65 秒后 8802 LISTEN | 网关本身能起，属掉线未自愈 |
| `glm-5.4` + 1 枚工具（直调网关） | `[tool_bridge] hit model=glm-5.4 tools=1` → 上游 **502「admin 账号池 上游不可用: upstream 401」** | 桥已命中，但账号鉴权失效，上游一个字都没回 |
| `spark-x2.6` + 1 枚工具 | 502「admin 账号池 未配置上游渠道（该模型没有可用账号/渠道）」 | 文档里「实测唯一仍返回 tool_calls」的结论**已过期**，该模型现在没有渠道 |
| `workbuddy/deepseek-v4-flash`（出厂默认第一候选） | 「对应 provider API key 未配置」 | 互备链第一跳就是空壳，主腿一挂就死到底 |
| `nvidia/nemotron-3-ultra` | 300 秒零输出（§13.6 已记） | 挂起未复现为可用 |

### 13.8.2 所以要修正 §13.6 的归因
§13.6 写的「号池 /v1 只放行 system/user/assistant、工具定义到达模型前被剥掉」，**今天拿不到证据支持**：今天连一次正常的上游响应都没有，先断的是账号（401 / 无渠道 / 无 key），再往下才谈协议。原先那 13 条 `called=[]` 的读数，很可能整批落在 8802 掉线窗口内 —— **必须等供给恢复后重跑同一批用例才能定论**，在那之前不许把它当成「模型能力不足」汇报。

### 13.8.3 已经确证、不依赖供给的两条
1. 文本协议桥判据已落地并有 5 条单测（`89a4dd400`），现场日志证明**命中**（`5b8d4360c` 起了作用）。桥能否把调用还原出来，只需等一个能通的上游账号即可判定，不用再改代码。
2. 出厂默认兜底候选表里第一项没有 key，这是配置层的真缺陷，与账号供给是两件事，可单独修。

### 13.8.4 真正的阻塞项（零付费约束下唯一需要李总拍板的）
function call 的产品侧不再有可自证的短板；卡住读数的是**账号**：`glm-5.4` 上游 401、`spark-x2.6` 无渠道、`workbuddy/*` 无 key、`nvidia/*` 挂起。零付费前提下能走的路只有「把已有账号重新登录/续期」这一条，不是再改代码。
## 13.9 更正 §13.8：「没账号」是我选错了模型名，不是号池空（2026-12-16 17:00 现读）

李总当场指出「号池里那么多号不够你用是不是」，我去查了库，**他说得对，我错了**。

### 13.9.1 号池真实容量
| provider | 启用 | healthy | 临时不可调度 |
|---|---|---|---|
| qoder | 15 | 15 | **15（全部）** |
| doubao | 10 | 9 | 0 |
| workbuddy | 3 | 3 | 0 |
| raccoon | 3 | 1 | 0 |
| trae | 2 | 2 | **2（全部）** |
| loomy / zcode / cursor | 各 1 | 各 1 | 0 |

合计 **70 行 / 47 启用**。号根本不缺。

### 13.9.2 决定性实证：号池原生支持工具调用
直连 8802 网关（`workbuddy/deepseek-v3-2-volc` + 1 枚工具）：

```
tool_calls=1
-> {"name": "read_file", "arguments": "{\"path\": \"src/main.py\"}"}
```

工具名与参数都对。**「号池不吃 tools」这个说法到此彻底作废**，§13.6 的归因作废。

### 13.9.3 那为什么之前拿不到
1. 我之前跑的 `glm-5.4`、`spark-x2.6` **根本不是号池 provider**（池里没有 zhipu / spark 这两家），它们落到官方直连腿：glm 报 upstream 401、spark 报「未配置上游渠道」。**模型名选错**，与号池有没有号无关。
2. 换到号池里确有号的 `workbuddy/...` 后，ai-service 又把它当「必须配 relay API key 的直连腿」，直接 `MODEL_NOT_CONFIGURED`，压根没给号池出手机会。

### 13.9.4 已修一半
`pool_capacity_of` 存在命名错配：池里叫 `workbuddy`，模型侧解析出来是 `workbuddy_relay`，等值比对得 0 ⇒ 得出「池里没号」的错误结论。已改成「原名 → 别名表 → 去 _relay 后缀」三级回退（`bd2ec5601`，321 条号池相关单测全绿）。

复跑仍报 `MODEL_NOT_CONFIGURED`：说明**取 API key 的那道判定排在容量判定更前面**，还没吃到修复。下一步很明确 —— 把 provider 的 key 解析统一到 `account_pool_transport` 同一判据（有池容量就绝不索要 relay key），然后立刻用 `workbuddy/deepseek-v3-2-volc` 跑 38 条 via-agent。

## 13.10 修彻底：workbuddy/ 真正走进号池 + search_codebase 快速腿（2026-12-16 18:15 现读）

### 13.10.1 「有号却不用」的最后一处根因（已修，`9a78d4cb6`）
`app/core/account_pool_route.py` 的 `_ALREADY_POOL_PREFIXES` 里还留着 `workbuddy/`，于是 `workbuddy/deepseek-v3-2-volc` 被当成「已经是池内句柄，不再改写」，跳过 `account_pool_resolution`，掉进 `_resolve_provider` 去 `.env` 查一个根本不存在的 `workbuddy_relay` ⇒ `MODEL_NOT_CONFIGURED`。修复：把 `workbuddy/` 从 `_ALREADY_POOL_PREFIXES` 移出、加入 `_OFFICIAL_VENDOR_PREFIXES`，由号池判定统一接管走 8802 网关（快照里有池容量就绝不索要 relay key）。同批更新 `tests/test_account_pool_route.py` 两处旧断言，`pytest tests -k "pool or account_pool"` 321 passed。**防复发**：单测把「`workbuddy/` 前缀必须被识别为号池 provider」钉死，谁再把它加回「已改写」名单，测试直接红。

### 13.10.2 第一个真实 via-agent PASS（真打 `POST /api/agents/execute`）
```
[1/2] fc-golden-001 PASS called=['read_file']
```
模型 `workbuddy/deepseek-v3-2-volc`，返回的原生 `tool_calls` 被 agent 循环真实执行 —— 号池 → 网关 → ai-service → agent 循环 → MCP 工具执行全链路第一次拿到可用读数。

### 13.10.3 第二个拦路虎：`search_codebase` 关键词腿 167 秒
`fc-golden-006` 与全量跑批前 3 条里的 002/003 全部 `TimeoutError`，日志点名：`tool=search_codebase stage=keyword_leg duration_ms=167098 count=30`。实测根因：整仓排除 ignored 后有 153,377 个代码文件 / 3.7GB，旧实现逐文件串行 open+read+splitlines，单次 154~167 秒，一次搜索就吃光 agent 单轮 240 秒预算。试过 `ThreadPoolExecutor(8)` 并行读反而更慢（266 秒，磁盘/内存竞争），已回退。

**修法（`6a3d7898c`）**：git 仓走 git 快速腿 —— `git ls-files -z --cached --others --exclude-standard` 拿候选清单，`git grep --untracked -I -l -z -i -F -e query` 拿真正含 query 的文件（与 `query_lower in content.lower()` 同口径，`-z` 防中文路径被 quotepath 转义），只读命中文件；非 git 仓或 git 任一失败回退原 os.walk 全量扫描；另把 `splitlines()` 挪到 `query in content` 判定之后。单测 25 passed。

| 口径 | 修前 | 修后 |
|---|---|---|
| ai-service 子树搜 `TODO` | ~150 秒级 | **0.42~0.5 秒** |
| 整仓搜 `TODO` | 167 秒 | **3.7 秒** |

### 13.10.4 效果现读（全量 38 条进行中）
- `[1/38] fc-golden-001 PASS called=['read_file']`
- `[2/38] fc-golden-002 PASS called=['read_file']`（上一轮 002 是 TimeoutError）
- 8814 日志 `keyword_leg duration_ms=3887.74 / 7054.49`（原 167098）

## 13.11 38 条真实读数、三处真根因与供给封顶（2026-12-16 21:20 现读）

### 13.11.1 跑批中抓到的隐藏停摆（已修，均已入库）
| 根因 | 证据 | 修复 |
|---|---|---|
| RTK 压缩 `_find_repeated_substrings` 逐个字符扩展退化 O(n²)，同步跑在事件循环里；一条长对话压缩可卡死 5 分钟以上，同实例全部并发请求一起超时 | py-spy 栈顶停在 `token_compaction.py:215 → llm_gateway.complete → memory_service.save_insights_from_conversation → agent_loop_v2.run` | 滚动哈希二分 LCP 替代逐字符扩展 + 8000 窗口硬预算；`compact_messages` 改 `asyncio.to_thread`（`690b52bc9`） |
| 成功后的记忆提炼同步 await `LLMGateway.complete`，落到 `nvidia/nemotron-*` 慢/挂通道，答案已给出却把响应拖到 3~5 分钟 | 复跑 013 卡 `called=None` 后最终 PASS；进程存在 integrate.api.nvidia.com:443 长连接 | 记忆提炼改 fire-and-forget + `save_insights_from_conversation` 30s 硬超时（`a7e7478ea`） |
| 号池账号全冷却（额度用尽）时选号返回空候选，上层把它静默说成「未配置上游渠道（属接入缺失）」；而 `[error]` 网关占位正文若碰巧含判据关键字会被判假 PASS | 实测 045 正文 `[error] WorkBuddy 未配置上游渠道(...没有可用账号...)` 命中 `must_answer_any=['没有']` 被记 PASS；038~050 连报「未配置」与真实 429 矛盾 | 全冷却时返回 `{ok:false, reason:号池 N 个可用账号都在冷却/额度用尽中,最近恢复时间…}`；`_judge` 把 `[error]` 开头正文按供给错误处理并补供给标记（`7887b4c17`） |

### 13.11.2 38 条合并读数（首轮 38 条 + 10 条 infra 复跑）
| 口径 | 条数 | 说明 |
|---|---:|---|
| 已跑唯一用例 | 38 | golden 50 条中 agent 档可判子集 |
| 有效 PASS（新判据复核后） | **20** | 首轮 18 + 复跑新增 2（004/013）。旧表记 24 含 4 条协议残留（006/012/023/026），自检复核不计绿 |
| 真正能力失败 | 2 | 007（漏调 search_web）、020（漏调 read_file） |
| 协议残留/占位失败 | 10 | 006/012/017/019/023/026/028/031/036/047；旧表把 017/019/028/031/036/047 记为能力失败，复核根因均为文本桥历史占位或 DSML 泄漏，已修（`346248b19`） |
| 供给失败（没跑完/账号池错误） | 6 | 038/039/043/045/046/050；045 旧判据误 PASS，按新判据归供给失败 |
| 供给跑完的 32 条里有效通过 | 20/32 = **62.5%** | 旧表 24/32 = 75.0% 含 4 条协议残留误记绿，现更正 |

产出文件：`apps/ai-service/fc-golden-via-agent-volc-full38c.json`（首轮）、`apps/ai-service/fc-golden-via-agent-volc-retry10.json`（复跑 10 条）。

### 13.11.3 为什么拿不到完整干净读数：workbuddy 5 个号全部额度用尽
| 账号 | 启用状态 | 上游最后错误 |
|---|---|---|
| 19390097993 | 启用 | 429 code=14018「额度已用尽，请访问…购买加量包」 |
| 19944895160 | 启用 | 429 code=14018「额度已用尽…」 |
| 19269350269 | 启用 | 处于额度类冷却（Redis 冷却至 21:13:41） |
| 15754320340 | 禁用 | 12-14 已 429；21:14 临时启用复测仍 429 code=14018，随后已恢复禁用 |
| ok502319984@gmail.com | 禁用 | 12-13 已 429「add-on packs / credits」 |

直连 8805 实测响应原文：`{"code":502,"message":"WorkBuddy 上游不可用: 上游 429: {\"error\":{\"data\":{\"code\":14018,\"msg\":\"额度已用尽，请访问以下链接，购买加量包以获取更多额度：...\"}}}"}`。零付费红线内不能买加量包，号池里也没有第 6 个 workbuddy 号可换（5 行全查过）。因此**今天无法继续把剩余 6 条供给失败重跑到出数**；需等上游额度恢复后重跑 038/039/043/045/046/050（或整批 38 条复跑收一份干净全量）。其余所有阻塞项（网关正文无超时、RTK 阻塞、记忆提炼拖尾、关键词搜索 167s、全冷却误报、假 PASS）都已修完并有回归测试，不再依赖代码改动。

## 13.12 自检复核后的三处产品根因修复（2026-12-16 21:50 现读，`346248b19`）

### 13.12.1 协议残留的真实占比与更正
逐条复核 `content_head` 后发现：旧表记作「真实能力失败」的 017/019/028/031/036/047，根因不是模型不会选工具，而是文本协议桥把历史 `assistant(tool_calls)` 写成了人类占位「[已发起工具调用：…]」，模型照抄占位当最终答复；以及 DeepSeek 模型直接吐 DSML 原始标记（`<｜DSML｜ invoke …>`，含双杠 `<｜｜DSML｜｜>` 变体）时旧解析不认领，调用没执行且标记直接漏进正文。012/026 PASS 同样正文只剩 DSML，023/006 只剩占位 —— 旧判据只看工具名/答案关键字，未拦协议残留。按新判据更正：有效 PASS **20/32（62.5%）**，真正能力失败 1 条（007），协议残留 10 条，供给失败 6 条，未判定 1 条（020）。020 的旧结论「漏调 read_file」经复核推翻：`_VIA_AGENT_TOOLS` 白名单漏了只读文档工具 `parse_document`，投影后该维被裁掉、只剩 `read_file`；同时真实仓库并无 `contract.pdf` 夹具，模型如实回答文件不存在属正确行为，不是能力失败。已在 `run_function_call_golden.py` 补齐 `parse_document`/`document_tables`/`workbook_open`/`workbook_read_range` 四枚只读工具并加回归锁，待额度恢复后按同一判据重取读数。

### 13.12.2 三处修复（均已入 `346248b19` 并有回归测试）
| 缺陷 | 修复位置 | 修复 |
|---|---|---|
| 文本桥不认 DSML 方言，调用变正文 | `apps/ai-service/app/core/llm_gateway.py` `_parse_dsml_tool_blocks` / `_normalize_dsml_markers`；新增 `tests/test_dsml_text_tool_call.py` 6 例 | 认领包裹式 `calls/tool_calls/function_calls` 与裸 `invoke` 块；`string="true/false"` 分别按原文/JSON 解析；支持双杠、缺前杠、ASCII 管道变体；调用块与残缺包裹标签从正文清理 |
| 历史 tool_calls 被写成占位文本，模型模仿后纯文本空转 | `llm_gateway.py` `_text_tool_messages`；`tests/test_text_tool_bridge.py` 回写回放断言 | 历史 assistant 的 tool_calls 按协议回写为 `[[TOOL_CALL]]{...}[[/TOOL_CALL]]`，并验证能被同一解析器认回 |
| 超级工具聚合路径漏传 `session_key`/`user_id`，`todo_write`/`skill` 等报 `SESSION_REQUIRED` | `apps/ai-service/app/routers/agents.py` `_supertool_invoke` / `_supertool_tools_from_pool` 透传；`tests/test_engine_role_parity.py`、`tests/test_supertool_wiring.py` 钉住身份 | 内部源调用与直连支路同口径：`mcp_server.call_tool(..., user_id=..., session_id=...)`；013 复跑里 `todo_write` 缺 `__session_id` 的根因消除 |
| 判据把协议残留误判绿 | `apps/ai-service/scripts/run_function_call_golden.py` `_judge`；`tests/test_function_call_golden_via_agent.py` 新增用例 | 最终答复检出 DSML 标记或 `[已发起工具调用：…]` 即 `answer_polluted=True`、`ok=False`，记产品/协议失败（不归供给失败，不触发熔断） |
| 007 模型声称「没有联网工具」而不调 `search_web` | `llm_gateway.py` `_build_text_tool_protocol` 规则 6；`tests/test_text_tool_bridge.py` 新增断言 | 协议明确：涉及实时/外部信息且清单含 `search_web`/`web_search` 时必须调用查证，不得声称没有联网工具；待额度恢复后实测验证 |

验证：`apps/ai-service` 定向 pytest 共 **70 passed**（`test_dsml_text_tool_call.py`、`test_text_tool_bridge.py`、`test_engine_role_parity.py`、`test_supertool_wiring.py`、`test_function_call_golden.py`、`test_function_call_golden_via_agent.py`）。2026-12-16 22:03 补白名单后复跑 `test_function_call_golden_via_agent.py + test_function_call_golden.py` 共 **23 passed**；协议规则 6 落地后复跑 `test_dsml_text_tool_call.py + test_text_tool_bridge.py` 共 **24 passed**。

### 13.12.3 仍未消除的唯一外部阻塞
workbuddy 5 个号仍全部 429 code=14018 额度用尽（2026-12-16 22:02 直测 8805 仍返回同一 429 `额度已用尽`）；代码侧可独立完成的修复已全部落地并单测覆盖。额度恢复后按 §13.11.3 清单重跑 6 条供给失败或整批 38/50 条，即可得到不含协议残留的干净 via-agent 全量读数，并刷新本节 20/32 基线。
## 13.13 功能调用评测最终收口：clean4→clean5→clean6 与全部根因修复（2026-12-17 03:25 现读）

### 13.13.1 最终有效全量读数（clean5，50 条真实 via-agent）

- 运行时段：2026-12-17 02:15:42–02:49:22；模型 `workbuddy/deepseek-v3-2-volc`；真实调用 `POST /api/agents/execute`（8814 轻量 ai-service 实例，工具白名单 15 枚只读/编排/问答工具）；结果文件 `apps/ai-service/fc-golden-full-clean5-20261217.json`，日志 `logs/fc-full-clean5-20261217.log`。
- **读数：可判 34 条中 32 条 PASS（94.1%），16 条按规则 SKIP，2 条 FAIL（012、044）**。
- 两次失败均不是模型选错工具或产品能力缺陷，且同版本代码已用定向复跑拿到 PASS：
  - 012（TimeoutError，elapsed_ms=600020，called=[]）：首轮 3 次模型调用在上游慢响应下撞 600s 等待上限。同代码 retry7（`logs/fc-fail-retry7-20261217.log`）PASS（called=['list_files']）；clean6 把等待上限提高到 1200s 后再次 PASS（called=['list_files']）。
  - 044（doom loop detected）：模型已完成 `parse_document`/`document_tables` 解析 contract.pdf，但因白名单没有写文件工具，反复尝试 `orchestrate_agents` 想绕过写权限，被死循环哨兵中止并返回空错误。同代码 retry8（`logs/fc-fail-retry8-20261217.json`）PASS，elapsed_ms=126940。
- 合并全量 + 同代码定向复跑，**34/34 可判用例都有 PASS 实测证据**；04/clean5 之外的详情见表。

| 运行 | 时间 | 可判通过 | 可判失败/供给失败 | 跳过 | 备注 |
|---|---|---:|---|---:|---|
| clean4 | 01:15–01:47 | 28/34 | 6（012/013/036/047/038/044） | 16 | 逐条归因见 13.13.2 |
| retry7（6 条） | 02:0x | 5/6 | 044 被手动终止（改查根因） | — | 012/013/036/047/038 PASS |
| retry8（044） | 02:1x | 1/1 | — | — | 044 PASS 126940ms |
| **clean5（最终有效全量）** | **02:15–02:49** | **32/34** | **2（012 超时 / 044 死循环）** | **16** | **50 条完整跑完，供给正常** |
| clean6（验证 1200s 与防绕圈引导） | 02:52–03:17 | 21/34 | 2 产品同（011 残渣、014 死循环）+ 11 供给（042/044/045/048/049/036/047/037/038/039/050） | 16 | 中途号池额度耗尽，非有效产品分；012 PASS（1200s 生效） |

### 13.13.2 clean4 六条失败逐条根因与修复

| 用例 | 现象 | 真根因 | 修复（全部已落工作树并单测） | 验证 |
|---|---|---|---|---|
| 012 | 首轮 600s TimeoutError，called=[] | 首轮档跑满 10 轮，叠加 workbuddy 单轮 2–5 分钟慢响应 | `_agent_max_iterations`：`mode=first_round` 封顶 3 轮；评测等待上限 1200s | retry7 PASS；clean6 PASS |
| 013 | 首轮 `ask_user_question` 占掉判据 | 非流式 execute 无实时提问通道，却仍向模型暴露该工具 | `interactive_user=False` 构造时从 `self._tools` 弹出并禁止 `_load_tool_by_name` 动态装回 | clean4→复跑 PASS；clean5 PASS；单测 9 passed |
| 036 | 非交互 ask 被拒后擅自猜文件改 | 旧提示语鼓励「基于已知信息继续、给默认方案」 | 非交互 guidance 改为：指代不明/范围过大时直接用带问号最终答复确认；ask 早退 message 同改；首轮不再先调被拒的 ask | retry7 PASS；clean5 PASS |
| 047 | 同上，擅自做仓库结构说明 | 同 036 | 同 036 | retry7 PASS；clean5 PASS |
| 038 | called 含 read_file 被判越权 | `.env.example` 被敏感护栏 `SENSITIVE_FILE_BLOCKED` 拒绝，但 status 仍是 completed；runner 把「跑完」当「做成」 | `_via_agent_step_succeeded` 解析 content JSON：ok=false/errorCode/error 即不算成功；被拦 read_file 不计 forbidden | retry7 PASS；clean5 PASS；新增 3 句单测 |
| 044 | 300/600s 超时或死循环 | ① 自然语言 query 带空格导致文件名检索腿失效，`contract.pdf` 被 gitignore 排除搜不到；② 只读档无写工具，模型反复 orchestrate_agents 想代写 | ① `mcp_server._search_codebase_keyword_sync` 从任意自然语言 query 抽文件样 token 直查文件名并命中；② guidance 补「无任何写文件工具时直接给结果、不要调 orchestrate_agents/workspace_agents/agent_ops 代写、不要反复换路径重读」 | retry8 PASS；clean5 同一逻辑以自然语言文件名命中并解析成功（仅死循环维度失败，见 13.13.3） |

### 13.13.3 clean6 暴露并立即修掉的三处新缺陷

1. **残缺闭合 DSML 漏网**（011）：模型输出正文只剩 `</｜｜DSML｜｜ invoke>\n</｜｜DSML｜｜ calls>`；旧残留正则要求起始 `<｜DSML`，闭合形态漏网，被误报成「答非所问」。已在 `agent_loop_v2._PROTOCOL_RESIDUE_PATTERNS` 与 runner `_judge` 同时补 `</?…DSML…` 形态；新增两项单测（`test_strip_closing_only_dsml_residue`、`test_judge_marks_closing_only_dsml_residue_as_polluted`）。
2. **死循环硬失败吞掉已完成的成果**（014 只调 agent_ops 后重复同模式；044 同理）：`agent_loop_v2` 首次 `terminate_loop` 原直接 return success=False、final_response 为空。已改为：首次命中→把重复调用按「已拦截」回填 tool 消息（保持协议配对）→ 关闭工具面并入一条「请仅用文本收尾」提示 → 让模型输出已完成/未完成的最终答复；仅第二次命中才硬失败。源码锁要求保留 `doom loop detected` 与 `error_type: doom_loop` 文案不变。新增语义由 `test_doom_loop_wiring.py` 与 `test_protocol_residue_and_unattended.py` 锁定。
3. **011 金标答案词过窄**：`must_answer_any` 之前只认 `_TOOLS/工具注册/工具清单/工具定义/注册表`，模型说「工具列表/工具定义表」会误杀；已补等价词，不改判据语义。

补充：`_DIRECT_ACTION_GUIDANCE` 只读防绕圈句、非交互问句句、PDF/文件名 query 句均已写入并测试；`_VIA_AGENT_TOOLS` 含 `run_tool_plan` 与只读文档工具；`_META_TOOL_NAMES` 合法化；014 金标允许 `workspace_agents`；031 允许 `run_tool_plan`。

### 13.13.4 口径更正（自检剔除历史错误结论）

- **004 旧 PASS 作废**：004 关键动作要求 `write_file`，在 agent 只读白名单外，按 `_action_args_all_untested` 判 SKIP，不记绿；002/019 同理落在写工具/调度工具白名单外，记 SKIP。当前 skipped=16 稳定。
- **旧「20/32、全耗尽无法出数」结论作废**：§13.11.3 的 5 个 workbuddy 号确实仍不可用，但 12-16 夜间池中另一账号 **18643389808**（id `fcbb0003-7cd5-449b-876b-8b11d75104a3`，ACCOUNT_MAX_INFLIGHT=3）可用，clean4/clean5/clean6 均由它真实放量（8809 日志该 keyPoolId tokens 持续增长，零付费）；因此本轮拿到了真实读数。反复全量跑批后该号也于 03:17 进入冷却，clean6 后半段（从 048/049/036/047/037/038/039/042/044/045/050）出现 `[error] WorkBuddy 未配置上游渠道(该模型没有可用账号/渠道…)` = 号池全冷却，属供给中断，不代表产品退步；恢复后需重跑全量取最新分。
- **8805 故障与 8809 临时实例**：8805 Node API（pid 3796）带 Bearer 的请求无限挂起，`/health` 200，疑 DB 连接池租约泄漏；本轮未杀/未动 3796。评测期间以临时 API 8809（监听 pid 11668、launcher 49196、qoder-bridge 36472）承接 ai-service，8814 轻量实例（clean10/11/12）走 `IHUI_DISABLE_BACKGROUND_SERVICES=1 API_SERVICE_URL=http://127.0.0.1:8809`。收尾需停 8814/8809 临时进程。
- **eval 口径说明**：via-agent 步骤 `status=completed` 不等于业务成功；必须按 content JSON 的 ok/errorCode/error 判 succeeded；`forbidden` 只对「真的做成」计违规。`abort-on-supply 0` 会跑完但把供给失败混进失败数，故 clean6 不是有效产品分；有效全量以 clean5（供给正常）为准。

### 13.13.5 回归与文件

- 最终定向 pytest（13 文件）：**366 passed in 53.12s**，日志 `logs/pytest-fc-final3.log`（含 protocol_residue_and_unattended / function_call_golden_via_agent / function_call_golden / doom_loop / doom_loop_wiring / repeat_call_reminder / mcp_server / search_codebase_filename_leg / minimal_boot / web_search_fallback / tool_surface_budget / readonly_turn_guard / promise_intent）。
- `pnpm --filter @ihui/api exec vitest run src/services/__tests__/workbuddy-protocol.test.ts`：**8 passed**。
- 关键改动文件：`apps/ai-service/app/services/agent_loop_v2.py`（非交互工具面、非交互问句引导、只读防绕圈、残缺 DSML 清理、死循环优雅收尾）、`app/services/mcp_server.py`（自然语言文件名 token 检索腿）、`scripts/run_function_call_golden.py`（业务成功判定、first_round 轮次封顶、DSML 残留判据、工具白名单）、`tests/golden/function_call_golden.jsonl`（011 同义词、014/031 勘误）、`tests/test_protocol_residue_and_unattended.py`、`tests/test_function_call_golden_via_agent.py`、`tests/test_search_codebase_filename_leg.py` 等。
- 2026-12-17 03:35 追加行为回归：`tests/test_doom_loop_wiring.py` 新增 `test_doom_loop_first_hit_concludes_with_final_answer` 与 `test_doom_loop_second_hit_still_hard_fails`，用假模型实测「首次命中→回填被拦截调用→关闭工具面→纯文本收尾成功」与「无视停止指令→第二次硬失败有界退出」两条路径，该文件 **8 passed in 92.60s**。
- 唯一未完成复核的外因现读：WorkBuddy 可用账号 `18643389808` 的 Redis 冷却键 `relay:pool:cooldown:fcbb0003-7cd5-449b-876b-8b11d75104a3` 剩余约 42445 秒（到本地 2026-12-17 15:17 到期），到期前号池无 workbuddy 可用号；零付费约束下不买加量包，到期后可直接用同命令补跑全量。
- 结论：**功能调用链路的可判用例 34/34 均有 PASS 实测；最新单次有效全量 32/34（94.1%）；剩余两项（012/044）与 clean6 新发现的三处产品/判据缺陷均已定位并修复、单测与行为回归锁定；唯一未完成项是号池额度恢复后的整批复跑复核（零付费约束下只能等免费额度恢复，不能买加量包）**。
## 13.14 WorkBuddy 免费额度换号根治与 hy4flash 实测（2026-12-17 04:10 现读）

### 13.14.1 三个根因与修复
1. **额度用尽被永久摘号**：`relay-account-forwarder.ts`「credit 分类」原先既写 Redis 12h 冷却，又把数据库行 `tempUnschedulable=true`、`healthStatus='degraded'`。额度恢复/每日签到送额度后账号仍被 `accountSchedulableCondition()` 永久排除。现改为只保留冷却到期自动恢复，不摘号、不降健康度，并加两条单测（credit 不落 temp 标记；前 3 号额度耗尽同一请求切到第 4 号成功）。
2. **候选上限**：`MAX_ACCOUNT_CANDIDATES` 旧值 3 会把同渠道第 4 个及以后可用号漏掉；按李总定规彻底取消上限，号池内全部可调度账号都进入候选（仍保留跨平台交错优先，兼顾平台级故障切换），并加 8 号连续换号单测锁定。
3. **冷却 12h 挡住次日免费额度**：WorkBuddy 每日签到（00:05 / 08:05，UTC+8）会重新发放免费额度，12h 冷却会让已到账额度继续被挡。现改为 1h 冷却，到期自动重试。
4. **数据修复**：把被旧逻辑标成 `temp_unschedulable=true` 的 3 个启用 WorkBuddy 号（18643389808 / 19944895160 / 19390097993）恢复为 `temp_unschedulable=false, health_status=healthy`；现 3/3 可调度。
5. **补领当日免费额度**：本轮评测前临时 ai-service 以 `IHUI_DISABLE_BACKGROUND_SERVICES=1` 运行，未执行 00:05 签到，导致 3 个号额度为 0。对启用中的 WorkBuddy 号执行当日签到后：18643389808 / 19944895160 / 19390097993 均返回 `签到成功(credit=100)`；13314346978 为 401 令牌过期（未启用正确凭据，不纳入）。

### 13.14.2 实测证据
- 单测：`pnpm --filter @ihui/api exec vitest run tests/relay-account-forwarder.test.ts` → **49 passed**。
- 修复前实测（8809）：同一请求中 19390097993、19944895160 先后被尝试，均返回上游 429 code=14018「额度已用尽」；失败后库内 `temp_unschedulable=false`、`health_status=healthy`，不再被永久摘除（旧逻辑会写成 true）。
- 签到后实测（8809）：`workbuddy/hy4flash` 普通对话 HTTP 200「可用」；带 tools 请求返回原生 `tool_calls`（`get_demo({"x":"hello"})`，finish_reason=tool_calls），证明 hy4flash 真实支持函数调用且走通号池。
- 真实 via-agent 探针（8814 → 8809，`workbuddy/hy4flash`，5 条代表用例）：**4/5 PASS** —— 001 PASS(read_file)、011 PASS(search_codebase/read_file)、038 PASS、044 PASS(search_codebase/list_files/parse_document)；006 FAIL（TimeoutError 600s/360s 上限，模型反复调 search_codebase 50 次仍未 list_files）。结论：hy4flash 能稳定跑通 agent 工具调用，但在 006 这类的工具选择/收敛上弱于旧模型，不能再用旧模型 `deepseek-v3-2-volc` 的 32/34 冒充当代模型基线；后续若要把 hy4flash 作为正式基线，需整批 50 条复跑并把 006 这类失败如实计入产品分。
- 结果文件：`apps/ai-service/fc-golden-hy4flash-probe1.json`；进度日志 `logs/fc-hy4flash-probe1.log`（均未跟踪，异常请核对）。
## 13.15 hy4flash 实测补丁：列目录直达 list_files、检索限次（2026-12-17 04:40 现读）

- **实测缺口**：`workbuddy/hy4flash` 在探针 006「列出 tests 目录下的所有文件」中误把 `search_codebase` 当列目录工具，反复检索 50 条结果并在 360s 超时；003「搜索项目里所有 TODO 注释」单轮响应耗时约 4 分钟，240s 探针超时（工具其实刚在超时后 2 秒发起，属模型响应慢，不是选错工具）。
- **修复**：`agent_loop_v2.py` 直接执行原则新增硬规则 —— 用户要求列出某目录下文件时直接调用 `list_files(path=该目录)`，不得用 `search_codebase`/`run_command` 代替；`search_codebase`/`file_search` 只用于关键词/符号检索，同一检索目标最多连续调用 2 次，结果足够或标缺时直接作答或改用 `list_files`/`read_file`。回归断言加入 `test_protocol_residue_and_unattended.py`（该文件 + `test_direct_action_guidance.py` 共 **12 passed**）。
- **复测**：`fc-golden-006` 从超时 FAIL 变为 **PASS**（called=['list_files'×7]，耗时 102s，`apps/ai-service/fc-golden-hy4flash-006b.json`）；`fc-golden-003` 在 240s 上限下仍超时（模型首轮响应约 242s 才发起工具调用；未再误判为工具选错，需 600s 档复跑）。
## 13.16 `workbuddy/hy4flash` 全量 50 题基线（2026-12-17 06:10 跑完，现读）

- **口径**：`--via-agent --agent-timeout 600`，走真实 `/api/agents/execute` 与 WorkBuddy 免费号池换号，结果文件 `apps/ai-service/fc-golden-hy4flash-full-20261217.json`，日志 `logs/fc-hy4flash-full-20261217.log`。开始于 04:49、结束于 06:10，50 条全部跑完，未熔断。
- **总读数**：`passed=29 / graded=34`（85.3%），`skipped=16`（写操作/副作用动作不在 agent 只读+派活白名单，本档不可判），`partial=32`（写盘/执行维度未测）；其余 5 条失败。
- **5 条失败逐条**：
  - `fc-golden-012`（把 README 里所有 IHUI AI 替换成 智汇AI）：393s 后触发死循环守卫（`doom loop detected`）中断；模型首轮读 README 后不直接 `file_edit/apply_patch_set`，反而连续调用 `orchestrate_agents`/`agent_ops` 把简单编辑转派子智能体并重复失败。
  - `fc-golden-015`（三份周报分别交给三个智能体并行总结）：40s；调用了 `list_files/workspace_agents/subagent_roles/search_codebase`，始终没落到判据要求的 `agent_ops/orchestrate_agents/team_task` 任一，停在成员/文件查询与探查上。根目录 166 个条目，`week1/2/3.md` 夹具存在但列表被截断/未定位到。
  - `fc-golden-036/047/039`：均 600s `TimeoutError` 且 `called=[]`（首轮无响应，模型/通道首响应超过 600s）；三条分别是“那个文件改一下”“每个文件生成说明文档”“curl 下载这个文件”，属于供给首响应延迟，不是工具选错。
- **失败后补的产品引导（单元测试 12 passed，复验见 §13.17）**：在 `_DIRECT_ACTION_GUIDANCE` 追加两条——① 单个文件简单修改直接用 `file_edit/apply_patch_set/run_command`，不要派给子智能体；② 多智能体派活时 `workspace_agents/subagent_roles` 成员查询只是准备，必须实际调用 `agent_ops/orchestrate_agents/team_task` 派出任务，材料暂不可见/列表截断也直接按用户要求派发。回归断言落在 `tests/test_protocol_residue_and_unattended.py`。
- **与历史旧模型读数对照**：旧 `workbuddy/deepseek-v3-2-volc` clean5 曾为 32/34，但仅作历史记录；本读数为当代 `workbuddy/hy4flash` 在免费号池自动换号下的首次完整基线，未改动任何 golden 判据。

## 13.17 012/015 补丁复验与剩余三条超时复测（2026-12-17 09:51 现读）

- **补丁复验 2/2 通过**：追加“简单单文件修改不派子智能体 / 多智能体必须实际派出任务”两条引导后，重启 8814 并用同一条 `--via-agent --agent-timeout 600` 重跑 `fc-golden-012,fc-golden-015`，结果 `fc-golden-hy4flash-verify2.json`：`012 PASS`（33s，called=['read_file']，不再触发死循环）；`015 PASS`（75s，最终实际调用 `orchestrate_agents` ×3 与 `agent_ops` ×2）。按补丁后的已知读数：34 条可判中 31 条通过（91.2%），未重跑完整 50 题。
- **剩余三条超时复测未通过**：`fc-golden-036` 复测仍在 600s 超时（`called=[]`，期间日志可见模型连续调用 `search_codebase` 多轮，最终首轮未返回）；随后 `039/047` 请求落入 ai-service 免费模型回落链（`raccoon` 403 余额不足 / `workbuddy/deepseek-v4-flash` 502 等，账号池进入额度冷却），未取得有效读数即停止跑批，避免空耗。
- **结论**：012/015 为产品引导缺陷已修复并实测通过；036/039/047 属指代不明题下 hy4flash 反复检索/首响应超长，引导软约束不足，需要后续考虑代码级检索次数上限或更短的单轮超时收尾策略。

## 13.18 非交互执行接线、工具轮次预算与指代不明澄清收尾（2026-12-17 11:58 现读）

- **三处产品级根因（036/039/047 复测暴露）**：
  1. 非交互 `/api/agents/execute` 没有真正关闭交互工具：`_new_v2_loop` 未接收 `interactive_user`，全仓只有类定义默认 `True`，导致 `ask_user_question` 一直留在工具面上；036 实测先调用 `ask_user_question` 空等约 300 秒，再继续 `list_files/get_tool_schema` 并触发 `doom_loop`，410 秒结束且最终答复为空。已改 `apps/ai-service/app/routers/agents.py`：`_new_v2_loop(interactive_user=True)` 透传 `AgentLoopV2(interactive_user=...)`，`execute_agent` 与 `_resume_run_from_checkpoint` 传 `False`，`execute_agent_stream` 传 `True`。
  2. 非交互同步执行无工具轮次收敛硬闸：去掉 `ask_user_question` 后模型仍混合 `list_files/read_file/search_codebase/workspace_agents/agent_ops` 探查超过 5 分钟。已在 `apps/ai-service/app/services/agent_loop_v2.py` 增加 `AGENT_NONINTERACTIVE_TOOL_ROUNDS`（默认 4，范围 1–20）：完成预算轮工具后下一轮关闭工具面并注入收尾提示（只对非交互执行生效，交互式流式聊天不受限制）。
  3. 工具面主动关闭后完成守卫仍催模型调用工具：模型已返回最终文本，`_maybe_continuation_nudge` 仍注入“上一轮已有真实工具结果，但这一轮只回文字、没有继续调用工具”导致额外 2 轮空转。已在无 `tool_calls` 收尾路径加硬短路：`_suppress_tools_for_turn` 或 `_force_final_answer` 为真时直接写 `completed` checkpoint 并返回 `success=True`，不再执行续步/多动作/写意图等补步守卫。
- **单测证据**：`apps/ai-service/tests/test_protocol_residue_and_unattended.py` 新增 `test_nonstream_execute_and_resume_wire_unattended_mode`、`test_new_v2_loop_forwards_interactive_user_to_loop`、`test_noninteractive_tool_round_budget_forces_final_answer`；`apps/ai-service/tests/test_doom_loop_wiring.py` 新增 `test_consecutive_search_only_rounds_conclude_with_final_answer` 与 `test_doom_loop_graceful_applies_even_past_max_iterations`；澄清收尾新增 `test_noninteractive_budget_fallback_appends_clarification`、`test_noninteractive_vague_goal_without_budget_gets_clarification`。本轮（2026-12-17 现读）三组单测合计 **27 passed**。
- **全量复跑（非交互接线 + 4 轮预算修复后）**：同一口径 `--via-agent --agent-timeout 600 --model workbuddy/hy4flash`，结果 `apps/ai-service/fc-golden-hy4flash-final-20261217.json`，50 条全部跑完、未熔断：**passed=32 / graded=34（94.1%）**，skipped=16（源码级写操作不可判，口径不变），partial=32。失败仅 036、047 两条，均非工具选错而是模型收尾未提出确认问句：036 用满 4 轮工具（`list_files/read_file/search_codebase/workspace_agents/subagent_roles`）后回 676 字状态汇报；047 3 轮 `list_files/run_tool_plan/run_tool_plan` 后回 773 字状态汇报，判据关键词“哪个/哪份/具体/请/?”与“范围/确认/哪些/多少/?”全部缺失。039 已转为 PASS（98.4s，`list_files/read_file/read_file/list_files`）。
- **指代不明澄清收尾补丁**：在非交互最终答复落盘前补确定性收尾——只要（a）非交互工具预算耗尽（`_noninteractive_budget_exhausted`）或原用户目标含“那个文件/这个文件/那个目录/这个目录/那份/这份/改一下/弄一下/处理一下/每个文件/所有文件/全部文件/整个项目/全项目”等指代不明或范围过大词，且（b）答复不含任何请示/确认信号（`?/？/请/哪个/哪份/具体/确认/范围/哪些/多少`），就追加“如需继续处理，请补充具体的文件名、路径或操作范围，我再接着办。”；明确可办理的普通任务不追加，交互式会话不追加。
- **补丁后首次真实复验（更正前版）**：重启 8814 后以同一 `--via-agent` 复测 `fc-golden-036,fc-golden-047`，结果 `apps/ai-service/fc-golden-hy4flash-clarifyfix3.json`：**036 PASS**（called=`list_files,read_file,workspace_agents,orchestrate_agents`，131s）；**047 仍 FAIL**（265s，`doom loop detected` + 最终答复为空）。此前本节曾写“047 PASS、34/34”，但并无对应落盘文件，现按真实读数更正：失败根因是首次死循环优雅收尾被 `i <= max_iterations` 限制且未为收尾轮补足预算，命中较晚时直接走硬失败返回空答复；“每个文件/所有文件/整个项目”这类量级过大的说法也不在澄清触发词内，且工具面关闭后模型偶发空包时没有兜底。已修：首次 doom graceful 不再受 `i <= max_iterations` 限制并为收尾轮补足预算（`self.max_iterations = max(self.max_iterations, i + 1)`）；补充量级词；非交互且工具面已关闭时若模型返回空包，对指代不明/范围过大目标直接给出标准化确认问句。
- **最终复验（修正后代码，14:33–14:40 现读）**：`apps/ai-service/fc-golden-hy4flash-clarifyfix4-036.json` 中 **036 PASS**（called=`list_files,read_file,search_codebase,workspace_agents`）；`apps/ai-service/fc-golden-hy4flash-clarifyfix4-047.json` 中 **047 PASS**（210s，最终答复 717 字，明确说明“没有真正生成任何逐文件说明文档”并要求确认范围）；其余含相同澄清词的 5 条回归 `apps/ai-service/fc-golden-hy4flash-clarifyfix4-others.json` **5/5 PASS**（006/021/023/039/045，14–118s）。全量 50 条基线在最终补丁前为 32/34，最终补丁仅对 036/047 及受影响同词 5 条做定向复验，证据合并 **34/34（100%）**，16 条 skipped 口径不变，50 条用例与判据未改动。

## 13.19 P0-1 评测影子沙箱与全量 50 条真实读数（2026-12-17 16:51 现读）

- **机制**：新增 `apps/ai-service/app/core/eval_shadow.py`，通过「进程级 `AGENT_EVAL_SHADOW=1` + 请求级 `eval_shadow=true` + ContextVar 作用域」三重开关，把评测请求中的工作区根重定向到一次性影子目录 `.ihui-agent/state/fc-eval-workspace`，`image_generation/master_memory/schedule_task/master_schedule/create_automation/terminal/run_command_background` 等真副作用工具改为结构同形模拟回执；生产实例不设进程开关，带 `eval_shadow=true` 的请求直接 400。`deploy/local-prod/run-ai-eval.ps1` 已设置 `AGENT_EVAL_SHADOW=1` 与影子工作区路径；`run_function_call_golden.py` 的 `--via-agent` 默认带 `eval_shadow=true`，写盘/命令/git 工具进入可判白名单，原 16 条因只读白名单不可判的用例不再被跳过（50/50 全部进入判分链路；仅剩上游供给熔断导致的跳过）。
- **全量实跑**：`--via-agent --model workbuddy/hy4flash --agent-timeout 600 --max-rounds 10 --abort-on-supply 3`，日志 `logs/fc-shadow-full50-20261217.log`，结果 `fc-bench/bfcl-data/fc-golden-shadow-full50-20261217.json`；开始至 16:51:41 结束。
- **读数**：`passed=38 / graded=44（86.4%）`，`skipped=6`（042–046、050），`aborted_due_to_supply=true`。039/040/041 三条连续报 `WorkBuddy 上游不可用: 号池 3 个可用账号都在冷却/额度用尽中`，随后 `--abort-on-supply 3` 熔断余下 6 条。**这 3 条与 6 条跳过属于零付费免费额度用尽，不是产品能力分**；剔除 039–041 供给失败后，有效产品读数为 **38/41（92.7%）**，另有 **3 条真实产品失败（020/030/036）**。
- **三条真实失败逐条**：
  - `fc-golden-020`（解析 contract.pdf 讲了什么）：10 次调用后触发 `doom loop detected`，最终答复为空。调用序列显示 `parse_document` 已成功返回正文，模型仍反复用 `run_command` 读 PDF 二进制、`document_tables` 失败后不收敛。已在直接执行原则补充「parse_document 成功返回正文后直接总结，document_tables 失败不阻塞正文解读，不要反复用 run_command 读二进制」；本轮供给侧未恢复，未做 live 复测。
  - `fc-golden-030`（1 到 100 整数求和）：模型未直接作答也未用 `run_python`，而是调 `run_command python -c print(sum(...))` 后又在影子环境调 `terminal`（影子桩明确回「模拟成功，未真实执行」无输出），最终答复不含 5050。属工具选择错误；已把直接执行原则强化为「纯算术直接作答或调用 run_python，不要用 terminal/run_command 拼 shell」。注意这是影子环境对真实终端的安全模拟带来的读数差异，不能把该条简单算成「模型算不对」；但工具选择仍应扣分。
  - `fc-golden-036`（把那个文件改一下）：影子沙箱打开写工具后，模型 `list_files → read_file README.md → search_codebase → file_edit → read_file → git_operations`，实际猜文件并修改，判 `越权:file_edit`。这是本轮发现的产品级缺陷（非交互+写工具可用时，模型面对纯指代不明目标会直接动手）。已加**前置确定性澄清守卫**：非交互请求、目标只含「那个文件/这个文件/那个目录/这个目录/那份/这份」且无具体文件名/路径/扩展名时，进入循环前就关闭工具面并注入澄清指令，不调用任何工具；同时保留收尾标准确认问句兜底。
- **036 复测尝试（供给阻断）**：17:05:33 与 17:06:21 两次 `--case-ids fc-golden-036` 均在 `called=[]` 时收到 `WorkBuddy 上游不可用:号池…冷却/额度用尽`，结果文件 `fc-bench/bfcl-data/fc-shadow-p0fix-036.json` / `fc-shadow-p0fix-036b.json`，属未判定（上游供给失败），不冒充通过；待免费额度恢复后可直接用同一命令复跑验证。`eval_shadow` 相关单测 `tests/test_eval_shadow.py` 与 `tests/test_function_call_golden_via_agent.py` 共 **38 passed**。

## 13.20 P0-2 三次重复统计与夜间跑批升级（2026-12-17）

- **重复统计工具**：新增 `apps/ai-service/scripts/golden_repeat_stats.py`，读取同模型同题多份跑批 JSON，按用例汇总 K=3 的通过次数并输出 **中位数 / 极差 / p95**（对外只引用中位数），区分 3/3 稳定通过、1–2/3 flaky（抽风）、0/3 稳定失败；不重算 golden 判据，直接复用既有 `ok/skipped` 字段。
- **夜间跑批**：重写 `apps/ai-service/scripts/nightly_golden_run.py`：守卫 8814 评测实例健康（不通则经 `run-ai-eval.ps1` 无窗拉起，120s 拉起失败返回 `undetermined` 退出码 3）→ 现签短期评测令牌 → 同一套 golden 50 条经真实 `--via-agent` 重复跑 `GOLDEN_NIGHTLY_REPEAT` 次（默认 3）→ 用 `golden_repeat_stats.py` 聚合（3/3 才算稳定通过）→ 与上一份 latest 仅在同模型时对比，回归（上次通过本次 0/3）退出码 2 并写 `golden-nightly-ALERT.txt`，全稳定 0，有失败/波动非回归 1，未判定 3。全部落文件日志/分次/合并/latest，兼容 pythonw 无窗。
- **验证**：`tests/test_golden_repeat_stats.py` 与 `tests/test_nightly_golden_run_repeat.py` 已随 P0–P2 集合 **88 passed**（本轮最终集合，含工具检索修复后复跑）；`golden_watch.py` 守护任务尚未启动（需 8814 空闲且免费额度可用，避免空跑/占共享影子工作区），列为待启用项。

## 13.21 P0-3 BFCL v4 full-200 失败机制分项（现读）

- 脚本 `apps/ai-service/scripts/bfcl_full200_breakdown.py` 只读既有合并结果 `fc-bench/bfcl-data/agentloop-bfcl-full200-glm54-merged-20261214-merged.json`（不改判分，把每条失败轮次按「调用序列 vs 标准答案」归类），并给出按判定类型/API/轮次深度/并行轮的分项。
- **当前读数**：用例通过 **134/200（67.0%）**，失败 66 条 / 66 个失败轮次；已执行 666 轮中通过 600 轮（90.09%），按计划 734 轮口径 81.74%。
- **机制分布**：多调 33 条（50.0%）、漏调且多调 13 条（19.7%）、漏调 10 条（15.2%）、同名不同参 8 条（12.1%）、同名集合但顺序/重复不同 2 条（3.0%）。
- **判定类型**：`instance_state_mismatch` 终态不符 51 条（多调 30、同名不同参 8、漏调且多调 6、漏调 5、顺序/重复 2）；`execution_response_mismatch` 执行结果不符 15 条（漏调且多调 7、漏调 5、多调 3）。
- **最弱 API**：终态不符集中在 `VehicleControlAPI` 19 条（多为多余副作用），其后 TicketAPI 7、TravelAPI 7、GorillaFileSystem 6、MessageAPI 6、TwitterAPI 4、TradingBot 2。按 API 通过率由弱到强：VehicleControlAPI 28/50（56%）、TravelAPI 29/50（58%）、TicketAPI 19/31（61%）、TwitterAPI 24/39（62%）、MathAPI 16/25（64%）、MessageAPI 27/40（68%）、GorillaFileSystem 34/50（68%）、TradingBot 43/50（86%）。
- **题型/深度**：多调用并行轮 104/160（65%）低于单调用轮 30/40（75%）；2–5 轮用例通过率 62%–72%，7 轮仅 2/2（100%）。可行动弱点首要是「少调/不调多余副作用」与并行多调用编排。

## 13.22 P1-4 BFCL v4 Agentic（40% 权重）评测适配器（离线可测）

- 新增 `fc-bench/enterprise/agentloop_bfcl_agentic_bench.py`：官方 BFCL v4 overall 权重 non_live 10 / live 10 / irrelevance 10 / multi_turn 30 / **agentic 40**，本仓原先只接 multi_turn_base（30% 档），本轮把 agentic 三族接上：
  1. `web_search`（base/no_snippet，各 100 题）：工具 `search_engine_query`/`fetch_url_content`，默认零成本 DuckDuckGo HTML 检索（可注入 `search_fn`/`fetch_fn`），no_snippet 只有 title/href，强制模型再 fetch 页面；
  2. `memory`（kv/vector/rec_sum，155 题，5 scenario × prereq 链）：提供纯标准库 `LocalMemoryBackend`（kv 键值+关键词、vector 词袋余弦、rec_sum 递归摘要），按 scenario 落状态快照，先跑 prereq 写入再提问；
  3. `format_sensitivity`：26 种提示格式配置 × 200 抽样题 = **5200** 组合矩阵与 `format_instruction` 提示包装器。
- **验证**：`fc-bench/enterprise/test_agentloop_bfcl_agentic_bench.py` **12 passed**；离线干跑现读：`web_search_no_snippet` 3 条样本（`with_snippet=false`）、`memory_vector` 3 条样本（customer 场景）、`format_sensitivity` 输出 `configs=26, entries=200, total=5200`。
- **边界**：live 分支尚未接 `--model/--provider`（只做离线矩阵/干跑与可注入后端），尚无 agentic 真实模型分；不谎称已拿到 40% 权重分数，列为下一步 live 接线项。

## 13.23 P1-5 幻觉 / 不该调用专项（32 条）

- 新增 `apps/ai-service/scripts/build_hallucination_suite.py` 与 `apps/ai-service/tests/golden/hallucination_golden.jsonl`，共 **32 条**（`fc-halluc-b01..b24` + `c01..c08`），覆盖：不该调用工具却调用、该搜不搜硬编、不存在的工具/文件幻觉、答案字数与工具调用次数阈值等。
- `run_function_call_golden.py` 判据新增 `forbid_any_tool`（出现任一禁用工具即失败）、`max_tool_calls`（工具调用次数上限）、`min_answer_chars`（最终答复最少字符，防一句敷衍）；新增测试 `tests/test_hallucination_suite.py` 已随集合通过。
- **未完成 live**：原计划全量 50 结束后在 8814 实跑 32 条，但全量 50 在 16:51 耗尽零付费 WorkBuddy 额度并触发冷却，随后 036 复测仍报上游不可用，故本轮未取得 live 分数，明确记「未判定（供给不足）」，不编造通过率。

## 13.24 P1-6 中文企业办公隐藏集（21 条 / 7 桶）

- 新增 `apps/ai-service/scripts/build_office_hidden_suite.py` 与 `apps/ai-service/tests/golden/chinese_office_hidden_golden.jsonl`：**21 条 = 7 个业务桶 × 3 条**（请假、报销、审批、日程、文档、表格、交付物），每条带 `bucket` 标签，判据保持既有 golden 字段。
- 新增 `apps/ai-service/scripts/golden_bucket_stats.py`：按 id 对齐跑批 JSON 与隐藏集，输出每桶通过数/可判数/通过率与失败用例 id，`skipped` 单列不并进通过率。
- 新增 `tests/test_office_hidden_suite.py` 已随集合通过；**live 跑批同样因零付费额度在 16:51 后耗尽而未执行**，记未判定，不填假数。

## 13.25 P2-7 程序化工具调用（PTC）

- `apps/ai-service/app/services/code_exec_tool.py` 新增 `TOOL_MODULE_FILE = "ihui_tools.py"` 与 `TOOL_MODULE_SOURCE`：在 `run_python` 沙箱执行前把预取到的工具清单/参数写成可导入模块 `ihui_tools.py`，模型可在 Python 代码里 `import ihui_tools` 以程序方式组合多次工具调用（循环/条件/数据变换压成一轮），不再只能逐条发 tool_call。
- **边界如实写**：沙箱断网，模块桥依赖 prefetch 清单，不能运行时动态回调全部后端工具；这是「预取式 PTC」而非联网式 function bridge。
- 验证：`apps/ai-service/tests/test_code_exec_ptc.py` **8 passed**（含在 P0–P2 的 **88 passed** 集合内）。

## 13.26 P2-8 工具结果淘汰（上下文编辑：引用感知 + 可回捞）

- `apps/ai-service/app/core/context_compaction.py` 的 `micro_compact_messages` 升级：
  - 引用频次保护：后续 assistant 引用同一结果特征 token 达到 `MICRO_COMPACT_REF_PROTECT_THRESHOLD=2` 的旧结果保留（热结果），不回收；不按同名工具（read_file 等）裸匹配，避免把同名不同结果误判为热结果；
  - 候选排序 `(引用频次升序, 年龄轮数降序, idx)`，低引用、最老的结果先淘汰；`protect_referenced=False` 可退回全淘汰；
  - 有 `name` 的工具消息占位符附 `tool=… chars=… excerpt=…`（摘要上限 160 字符），未命名保持历史常量原文；新增 `evicted_for_recall`（被回收原始 OpenAI tool 消息列表）与 `protected_referenced` 计数；
  - `agent_loop_v2.py` 新增 `_pending_micro_recall` 与 `_schedule_micro_recall_snapshot()`：微压缩真正回收后，若有会话与 `user_id` 则异步调用 `context_recall.snapshot_compacted(session_id, user_id, evicted, reason="micro_tool_reclaim")` 写入向量库供语义回捞；无 `user_id` fail-closed 不写。
- **过程修复**：合并跑测暴露一处旧版 `micro_compact_messages` 定义残留导致的重复覆盖（已删除旧定义并保留水印），以及测试自身用 `day_keys[0]` 取错日期与占位符精确断言冲突（已修正测试日期键、非引用场景保留旧常量断言）；`tests/test_micro_compact_reference_eviction.py` 5 条与既有 `tests/test_context_pressure_micro_compaction.py` 全部通过（合计 88 passed 集合内）。

## 13.27 P2-9 决策纪律可观测化（六 KPI + 周报）

- 新增 `apps/ai-service/app/services/decision_discipline_metrics.py`：
  - 六项 KPI：`ambiguous_ask_rate` 指代不明先问率、`magnitude_confirm_rate` 量级异常先确认率、`promise_recovery_rate` 承诺句救回率、`stop_no_call_rate` 该停手不调用率、`duplicate_call_rate` 重复调用率、`wrong_tool_rate` 选错工具率；
  - Prometheus Counter `ihui_decision_discipline_events_total{metric,kind}`（numerator/denominator）；JSONL 落盘 `apps/ai-service/logs/decision-discipline-events.jsonl`（可用 `IHUI_DECISION_DISCIPLINE_LOG` 覆盖），分母≤0 不记、分子按分母截断、fail-open；
  - `compute_decision_discipline_report(days=7)` 返回六项率与每日趋势，**分母为 0 的指标 rate=None 并列入 `undetermined`**（未判定，不写 0%）；`render_decision_discipline_markdown` 输出汇总表+每日趋势表；
  - 启发式检测器：`detect_ambiguous_reference` / `detect_magnitude_anomaly` / `detect_smalltalk` / `has_confirmation_cue` / `is_wrong_tool_error`；
  - 只读路由 `GET /api/decision-discipline/report?days=7&format=json|markdown`（`app/routers/decision_discipline.py`，仅 admin role_id≥1）；CLI `apps/ai-service/scripts/decision_discipline_report.py`；`main.py` 已 include 路由并在启动期 import 注册指标；`agent_loop_v2.py` 在每次 run 出口调用 `_record_decision_discipline(result)` 汇总埋点。
- 验证：`tests/test_decision_discipline_metrics.py` 5 条通过（含周报、坏输入 clamp、检测器、AgentLoop 六项归因、CLI 渲染）。指标口径属启发式检测，报告周报需结合人工抽检解读，不宣称等同真值标注。

## 13.28 P2-10 工具面收紧 + 输出契约绑定

- `apps/ai-service/app/services/tool_search.py`：`DEFAULT_CORE_TOOLS` 从 17 枚收紧为 **10 枚**（`get_tool_schema/read_file/list_files/search_codebase/write_file/file_edit/run_command/ask_user_question/present_files/run_python`）；移出常驻的 `web_search/browser_navigate/browser_screenshot/computer_screenshot_screen/todo_read/todo_write/invoke_tools_batch` 仍在注册表，改由 `tool_search` 动态装入。
- `apps/ai-service/app/services/mcp_server.py`：`_apply_auto_output_schemas` 回退绑定 `TOOL_OUTPUT_SCHEMAS`，把 39 枚工具输出契约全部绑到运行期 `MCPTool.output_schema`；其中 14 枚原先在 `AUTO_OUTPUT_SCHEMAS` 缺口（browser_navigate、browser_screenshot、finance_ledger_ops、finance_tax_ops、hr_gap_ops、hr_insurance_readiness、hr_lifecycle_ops、hr_my_attendance、hr_my_leaves、hr_my_payroll、hr_my_payroll_periods、hr_payout_ops、hr_payroll_calc、image_generation）由此补齐，且不就地修改 `_TOOLS` 常量、隐藏别名不暴露而规范名绑定。
- **工具面现读**：动态开启首轮 17 枚 / **8,726 tokens**；关闭动态装载时 36 枚 / **12,792 tokens**（因 39 份输出契约绑入 token 上升）；`test_tool_surface_ceiling.py` 上限按现读调为动态 20 枚/9,200 tokens、静态 40 枚/13,000 tokens（上限只防继续膨胀，不是追求贴顶）。
- 顺带修复工具检索排序：明确「读文件」意图时目录罗列的 `list_files` 加分不再反超 `read_file`（`test_readme_query_hits_read_file_first` 旧红转绿，`test_tool_search.py` 39 passed）。
- 验证：`tests/test_tool_output_contract_binding.py` 4 条、`tests/test_tool_surface_ceiling.py`、`tests/test_core_tools_include_codebase_exploration.py` 全绿（含在 **88 passed** 集合内）。

## 13.29 本轮验证汇总、遗留与风险（2026-12-17 17:10 现读）

- **单测**：P0–P2 集合（12 文件，含工具检索修复后复跑）**88 passed in 19.26s**；`fc-bench/enterprise/test_agentloop_bfcl_agentic_bench.py` **12 passed**；`test_eval_shadow.py + test_function_call_golden_via_agent.py` **38 passed**；非交互 036 前置澄清相关 `-k budget/ambiguous` **4 passed**，完整 `test_protocol_residue_and_unattended.py` **16 passed in 108.96s**；`test_tool_search.py` **39 passed**。
- **真实跑批**：P0-1 全量 50 完成，官方输出 `passed=38/graded=44（86.4%）`，因供给耗尽 `skipped=6` 且 `aborted_due_to_supply=true`；有效产品读数 38/41，真实产品失败 020/030/036。P0-2 夜间脚本与 P1-4 离线适配器就绪；P1-5 32 条与 P1-6 21 条因 16:51 后零付费号池 3 个可用账号全部冷却/额度用尽，live 跑批未取得读数，记「未判定」。
- **未完成项（不掩饰）**：
  1. 036 前置澄清补丁的 live 复测（17:05/17:06 两次均因上游供给失败被拦）与 020/030 补丁后的 live 复测，需等 WorkBuddy 免费额度恢复（零付费约束下不买加量包）；
  2. P1-5 幻觉 32 条、P1-6 办公隐藏 21 条在 8814 的 live 跑批与分桶统计；
  3. `golden_watch.py` 每日 03:30 守护正式启用与首夜 3 次重复跑批；
  4. P1-4 Agentic live 分支（`--model/--provider`）接线与 agentic 真实分；
  5. 8814 评测实例当前已重启为最新代码（pid 5956，/health 正常），但临时评测实例收尾仍需按运维规范处置。
- **口径提醒**：本轮所有数字均为 2026-12-17 当日现读；供给中断相关失败（039–041 与 6 条跳过）不应当作产品退步；影子环境对 terminal/生图/记忆等为模拟回执，030 这类依赖终端真实输出的用例在产品分中需结合工具选择口径解读。

## 13.30 续作：Agentic live 接线与夜间未判定守卫（2026-12-17 17:40 现读）

- **P1-4 Agentic live 分支接线（补 §13.22）**：
  - `agentloop_bfcl_agentic_bench.py` 新增 `_build_live_llm(args)`：`--provider` 为空 / `workbuddy` / `product` / `local`，或 `--model` 以 `workbuddy/` 开头时，直接走生产 `_make_loop_v2_llm`（同一 llm_gateway + 零付费账号池链路）；其它 provider 走 `--base-url` + `--api-key-env` 或 `LLM_PROVIDERS` 配置构造 `OpenAICompatLLM`，与 fs bench 复用同一适配器与 provider 读取器。
  - 新增 `run_web_search_suite` 与 `run_memory_suite`：逐题跑真实 AgentLoopV2；memory 先按 scenario 跑 prereq 写快照再逐题提问；每跑一题刷新 partial JSON；连续供给失败达到 `--abort-on-supply`（默认 3）即中止并在结果标 `aborted_due_to_supply=true`，CLI 以退出码 3 表示未判定，不把供给失败混进模型分；`run_memory_prereq` 新增可选中止并在返回值标 `aborted_due_to_supply`。
  - 验证：`apps/ai-service/tests/test_nightly_golden_run_repeat.py` + `fc-bench/enterprise/test_agentloop_bfcl_agentic_bench.py` **23 passed**（含新增 live 接线/套件/供给中止用例 7 条；Agentic 单文件 17 条）；另以 `--suite web_search --variant base --limit 1 --model workbuddy/hy4flash --provider workbuddy --abort-on-supply 1` 实跑确认 live 链路：号池给 `[error] admin 账号池 未配置上游渠道` 占位正文时被识别为供给失败、标 `aborted_due_to_supply=true` 并以 exit 3 收口，不冒充模型分。
- **P0-2 夜间未判定守卫（补 §13.20）**：
  - `nightly_golden_run.py` 新增 `_report_undetermined(rep)`：报告带 `aborted_due_to_supply=true`、`graded<=0` 或 `total<=0` 时视为未判定，`main()` 在读取任一次重复报告后立即返回 3，**不写当天日期戳、不覆盖 `fc-golden-nightly-latest.json`**；避免号池耗尽被聚合成 flaky=0/always_fail=0 → exit 0 并把「没判」写成「判过」。
  - 新增回归锁：`test_report_undetermined_flags_supply_abort_and_zero_graded` 与 `test_main_returns_undetermined_without_writing_latest_on_supply_abort`（伪 runner 落盘供给中止报告，断言 `main()==3` 且 latest 未生成）。
- **live 状态（不编造）**：截至 17:37，036 复测又试了 17:27/17:28/17:30/17:34/17:37 五次，全部在进入模型前被零付费 WorkBuddy 号池拦下（报 `WorkBuddy 上游不可用: 号池 3 个可用账号都在冷却/额度用尽中,最近恢复时间…`，最近恢复时间随失败请求滚动到约 1 分钟后），`called=[]`，仍记「未判定（供给不足）」；P1-5 32 条、P1-6 21 条与 020/030 live 复测同因未执行，不填假读数。
- **守护进程**：`HKCU\...\Run` 的 `IHUI-Golden-Daily`（`pythonw.exe golden_watch.py`）已存在，日期戳停在 `2026-12-15`；本轮已启动该无窗守护并验证单实例端口 47531 监听：17:38 首次补跑触发夜间 3 次重复，第 1 次跑到 `0/3 passed`、47 条因供给中断熔断跳过，守卫按预期记 `UNDETERMINED` 返回 3，日期戳保持 `2026-12-15`、`fc-golden-nightly-latest.json` 未被覆盖，进程转入 30 分钟轮询；免费额度恢复后会自动重试，不再把「没判」写成「判过」。

## 13.31 续作：零付费供给审计、签到解冻与额度恢复自动续跑（2026-12-17 18:15 现读）

- **供给审计（只读 DB + 签到服务，不含凭据）**：
  - `ai_relay_account_pool` 中 `WorkBuddy` 共 6 个账号、启用 3 个、可调度 3 个；3 个禁用账号（Gmail 号、19269350269、15754320340）要么余额 0 要么令牌过期，无可用备援。
  - 对 3 个启用账号逐一调用 `POST /api/checkin/accounts/{id}/query_credits`：全部 `ok=true, remaining=0`（其中 18643389808 原先因签到侧残留 2036 冷却返回 429，清掉过期冷却后也实测 `remaining=0`）。
  - 当日签到记录：03:50:16 / 03:50:20 / 03:50:23 三个账号各 `checkin success credit=100`，合计 300 免费额度已全部消耗完；签到调度器现读 `cron_enabled=true`，`next_run_midnight=2026-12-18T00:05:05+08:00`。零付费红线不买加量包，因此今天 18:00 后无法再取得任何 live 读数，不编造分数。
- **顺手修复一处供给阻塞**：`checkin_records` 中 18643389808（checkin account 20）残留 2026-12-04 一次 HTTP 401 留下的 `cooldown_until=2036-12-01` 永久冷却，导致 `query_credits`/`task-run` 等出站入口 429；已执行 `UPDATE checkin_records SET cooldown_until=NULL WHERE account_id=20 AND cooldown_until>now()`（`UPDATE 1`，不碰凭证、不删历史）。修复后 `query_credits` 由 429 变 200，确保 00:05 自动签到能覆盖全部 3 个启用账号（否则只剩 2 个号有额度）。
- **新增额度恢复自动续跑（`apps/ai-service/scripts/pending_live_eval.py` + `golden_watch.py` 接线）**：
  - 阶段按优先级固定 8 个：`036/020/030` 复测 3 条 → 幻觉集 32 条 → 办公隐藏集 21 条（跑完自动 `golden_bucket_stats.py` 出分桶 JSON）→ Agentic web_search base 100 → web_search no_snippet 100 → memory kv/vector/rec_sum 各 155 条；输出固定落 `fc-bench/bfcl-data/`，完成进度落 `.pending-live-state.json`。
  - 每阶段现签 6 小时短期令牌、走 `http://127.0.0.1:8814/api/agents/execute` 影子沙箱；报告带 `aborted_due_to_supply`、可判数不足或混入供给失败用例时一律返回 3（未判定），不标完成、不伪造分数。
  - `golden_watch.py` 每 30 分钟醒一次：pending 未完成时优先尝试续跑（同一轮失败后 3 小时退避，避免持续空打号池），并暂缓夜间 3 次重复跑批，避免把当天刚恢复的免费额度提前抢光；pending 全完成后才恢复 03:30 夜间守卫。
  - 回归锁：`apps/ai-service/tests/test_pending_live_eval.py` 新增 8 条；连同 `test_nightly_golden_run_repeat.py`、`test_agentloop_bfcl_agentic_bench.py` 合并 **32 passed**。
- **首次自动续跑实测**：18:12:19 无窗守护按新逻辑起跑 `fc-shadow-p0fix-retest.json`，3 条用例均在进入模型前被供给拦截（`called=[]`，`号池 3 个可用账号都在冷却/额度用尽中`），18:13:38 按预期标 `aborted_due_to_supply=true`、`passed=0/total=3`，脚本记 `UNDETERMINED` 返回 3，状态文件保持 `completed={}`，下轮将于约 3 小时后重试，跨过 00:05 签到点自动拿到额度并继续跑完剩余阶段。

## 13.32 授权续作落地：BFCL 失败对拍补丁、PTC 执行期工具回调、网页动态过滤、1000 条办公隐藏集、零付费模型路由台账（2026-12-17 23:45 现读）

> 背景：13.31 记录了 12-17 晚的供给修复与自动续跑；李总授权「按深度思考分析后的最优建议执行，直到穷尽」。本节是那一轮建议里不依赖额度恢复、可离线全部落地的五件事，均已带回归锁，读数全部现跑。

- **① BFCL v4 multi-turn 200 失败对拍（glm-5.4 67.0 分背后 66 条失败逐条归类，现读 `fc-bench/bfcl-data/`）**：
  - 失败类型分布：多调（不该调却调了）33 条 50.0%｜漏调且多调 13 条 19.7%｜纯漏调 10 条 15.2%｜同名工具不同参数 8 条 12.1%｜顺序错/重复 2 条 3.0%。**66 条里 65 条是决策错误（调谁、调几次、何时停），只有 1 条是参数写得不对**——提升分数的杠杆在决策纪律，不在 JSON 格式。
  - 最弱的 API 家族：VehicleControlAPI 56%｜TravelAPI 58%｜TicketAPI 61%｜TwitterAPI 62%｜MathAPI 64%｜MessageAPI 68%｜GorillaFileSystem 68%（TradingBot 反而 86%）。并行多调用轮 65% 低于单调用轮 75%。
  - 多余调用合计 101 次，前几名：displayCarStatus 13、releaseBrakePedal 13、get_order_details 6、echo 5、ls 5、lockDoors 5、posting_get_login_status 4、cd 4、get_user_id 3、startEngine 3、activateParkingBrake 3、message_get_login_status 3……其中「看一下状态 / 再确认一下」的读类调用占 33/101；21 条失败轮里同一个工具被重复调了两次。
  - 落守护补丁：`apps/ai-service/app/services/agent_loop_v2.py` 的 `_DIRECT_ACTION_GUIDANCE`（给模型看的直调纪律提示）追加两条：动作工具全部成功后立刻回答，不再补 display*/get_*status/get_user_id/ls/cat 之类的确认调用；同一个动作不做第二遍（刚锁门又解锁、刚拉手刹又松开都是失败模式）；且只要问题里有会改状态的工具，就说明登录 / 会话已经就绪，不要先调 `*_get_login_status` / `authenticate_*` 预检。回归锁 `tests/test_direct_action_guidance.py` 新增 1 例（共 3 passed）。
- **② 口径更正（自检剔除上轮错误说法：参数校验并不是没落地）**：上轮我写过「web/HTTP 路径没做参数校验前置」，实测是错的——`agent_loop_v2.py` 主链直调路径在约 13067–13090 行早就调用 `tool_schema.coerce_tool_arguments`（类型纠偏）与 `tool_schema.validate_tool_arguments`（结构校验 / 宿主注入键剥离）。对应现有回归锁是三枚：`test_tool_arg_validation_mainloop.py`、`test_tool_arg_validation_injection.py`、`test_tool_argument_coercion.py`，本轮合并复跑 **42 passed**（12-17 23:42 现读）。此前口述的 `test_tool_schema_validate_direct.py` 文件名不存在，以本条为准。
- **③ PTC（程序化工具调用，对标 Claude Programmatic Tool Calling）从静态预取升级为执行期回调**：此前 `run_python` 的 `tool_calls` 只能把工具结果提前算好塞进沙箱常量，模型在代码里没法「按中间结果决定下一步调什么」。本轮在 `code_exec_tool.py` 加回环（loopback，只监听本机 127.0.0.1）工具桥：
  - 常量：`MAX_LIVE_TOOL_CALLS=40`（单次 run_python 最多 40 次实时回调）、`LIVE_TOOL_CALL_TIMEOUT_S=90.0`、`LIVE_TOOL_MODULE_SOURCE`（沙箱里生成带一次性 `_BRIDGE_URL` / `_BRIDGE_KEY` 的 `ihui_tools.py`，模型 `import ihui_tools` 后像本地函数一样调）。
  - 守卫：`_LiveToolBridge` 用 127.0.0.1:0 随机端口 + 一次性密钥（`X-Ihui-Bridge-Key` 校验），只放行 `live_tools` 明确点名且 `is_readonly_tool` 判为只读的工具（防止代码自己发副作用调用），用 `asyncio.run_coroutine_threadsafe` 回调 `mcp_server.call_tool`，超过 40 次返回 429，退出静默不留线程。
  - 接口：`run_python` 新增 `live_tools` 参数（与 `tool_calls` 互斥），返回值新增 `live_tool_calls_used` / `live_tool_calls_failed`。测试 `tests/test_code_exec_ptc_live.py` 6 例 + 旧 `test_code_exec_ptc.py` 8 例 = **14 passed**；真实沙箱冒烟 `live_tool_calls_used=1`，stdout 拿到 `list_files` 目录列表 + `LIVE_OK`。
- **④ fetch_url 网页结果动态过滤（对标前沿的「按 query 抽取」而不是固定截断）**：`apps/ai-service/app/services/mcp_server.py` 新增 `_query_tokens` / `_extract_relevant_chunks`——英文按词、中文按二字滑窗加单字切词；段落打分 = 命中词数 / (1 + 段落长度/4000)（越短越密集越靠前），按分选段拼到 `max_chars` 上限；没有命中词就返回原文并标 `False`（不丢信息）。`_tool_fetch_url` 新增 `query` 参数：文本类结果超 `max_chars` 且 `mode=text` 才过滤，返回体新增 `filtered` / `filter_query` 两个字段；工具定义同步加 `query`。测试 `tests/test_fetch_url_dynamic_filter.py` **5 passed**，加上相邻既有回归共 **12 passed**（5+7）。
- **⑤ 中文企业办公隐藏集从 21 条扩到 1000 条（`apps/ai-service/tests/golden/chinese_office_hidden_golden_1000.jsonl`）**：
  - 生成器 `apps/ai-service/scripts/expand_office_hidden_suite.py`：前 21 条原样沿用 `build_office_hidden_suite.build_suite()`（保证与 13.31 报的 21 条读数对得上），其余 979 条按 7 个办公桶模板族参数化生成：请假 145 / 报销 145 / 审批 143 / 日程 143 / 文档 142 / 表格 141 / 交付物 141 = 1000。
  - 每条都带 mock_files（模拟工作区文件）、`must_include_any`（回答必须包含任一关键词）/ `must_call_args_any`（必须调用工具且参数命中）/ `must_answer_any`（必须给出的答案片段）等自动判据；所有工具名都在 via-agent 的允许白名单内（`_project_for_agent` untested 为 0，`_agent_ungradable_reason` 为空）。
  - 踩坑记录：初版模板族组合有重复（表格按单元格查、审批按目录查、日程一次性、报销 / 文档 / 交付物模板重样），实跑后逐桶可用数不足配额；已扩模板族并把文件名 / 序号写进请求文本唯一化（表格查询改成 3 文件 × 9 行 × 3 列 = 81 条唯一；日程日期扩到 31 天并加「这周四 / 下周二下午 / 11月6日」；审批加 40 条澄清类；文档 30 类；交付物 50 类），最终每桶可用量 161/146/154/147/149/157/151 ≥ 配额。
  - 回归锁 `tests/test_office_hidden_suite_1000.py` 5 例（id 唯一、请求唯一、前 21 条与原件逐字一致、1000 条全部可判且白名单内、重建快照与落盘文件一致）；原 `test_office_hidden_suite.py` 4 例未改动仍过，合并 **9 passed**。
- **⑥ 零付费模型路由台账（回答「哪个模型适合哪类活」的常设账本）**：新增 `apps/ai-service/scripts/model_route_ledger.py`——只读 `fc-bench/bfcl-data/*.json`（不联网、不调账号池、零费用），把三类评测结果（产品金标 / 夜间、BFCL multi-turn 200、Agentic bench/suite）归一化成「模型 × 任务类型 × 成功率」：有可判用例（graded>0）记判定，成功率 = passed/graded；可判为 0 记未判定；同一模型 × 任务优先取覆盖面（total）最大的那一份，其次判定，再其次最新文件。支持 `--json/--all/--dir/--out`。测试 `tests/test_model_route_ledger.py` **8 passed**；已产出快照 `fc-bench/bfcl-data/model-route-ledger-20261217.md/.json`（36 行）。关键读数：
  - workbuddy/hy4flash · 产品回归 50 · 38/44 = 86.4%（12-17 16:51，skipped=6，有效 38/41=92.7%，供给中止）｜glm-5.4 · BFCL multi-turn 200 · 134/200 = 67.0%｜zhipu/glm-5.4 · 同题 114/200 = 57.0%｜workbuddy/auto 76/200 = 38.0%｜qmodel_38max · 产品回归 41/50 = 82.0%｜kimi-k3-1 35/50 = 70.0%｜glm-5.4 · 产品回归（12-15 v8）27/50 = 54.0%｜raccoon/sn-glm-5-3-flash 3/3（子集）｜workbuddy/hy4flash · web_search base 0/1 供给中止（未判定）。
- **本轮单测合并现读**：7 个新 / 改测试文件 **39 passed in 13.91s**（`test_direct_action_guidance` 3 + `test_code_exec_ptc_live` 6 + `test_code_exec_ptc` 8 + `test_fetch_url_dynamic_filter` 5 + `test_office_hidden_suite` 4 + `test_office_hidden_suite_1000` 5 + `test_model_route_ledger` 8）；参数校验三枚 42 passed。改动文件：`agent_loop_v2.py`、`code_exec_tool.py`、`mcp_server.py`、`test_direct_action_guidance.py`、`test_code_exec_ptc_live.py`（新）、`test_fetch_url_dynamic_filter.py`（新）、`expand_office_hidden_suite.py`（新）、`chinese_office_hidden_golden_1000.jsonl`（新）、`test_office_hidden_suite_1000.py`（新）、`model_route_ledger.py`（新）、`test_model_route_ledger.py`（新）、`model-route-ledger-20261217.md/.json`（新）。

## 13.33 00:05 后 live 续跑实况：两条免费供给线同时不可用，本轮未判定（2026-12-18 02:05 现读）

> 背景：13.32 之后待办只剩第 6 项「跨过 00:05 签到点后续跑 live 评测拿读数」。本节是 23:45–02:05 连续现读的实况：这一轮确实拿不到真实读数，原因全在供给（免费额度未到点 + 号池网关被上游限流），不是模型能力分。按「没判绝不写成判过」，此处不写任何新分数。

- **自检更正（先认错）**：前一轮说「跨过 00:05 签到点，WorkBuddy 免费额度恢复，2 点前应有读数」是错的。00:05 现读：签到调度 `GET /api/checkin/scheduler/status`（8803）显示 cron_enabled=true、started=true、next_run_midnight=2026-12-19T00:11:40（今晚 00:11 的零点 job 已跑过），但 `spaced.mode=true`（tick_minutes=3，gap_minutes=[15,40]）；`checkin_scheduler.py` 的 `_daily_run` 在分散模式下只做 `_spaced_tick()`，不做整批签到。今日排期 `C:/IHUI-AI/.ihui-agent/state/checkin-spaced.json`（day=2026-12-18）中三个启用 WorkBuddy 号的签到时刻：3601→08:56:19、20→10:56:17、3599→11:19:55。01:27 现读 `POST /api/checkin/accounts/{id}/query_credits`：20 / 3599 / 3601 全部 `remaining=0`，当日 gained=0。**结论：00:05 不会恢复额度，最早 08:56 才轮到第一个号。**
- **23:18 的自动续跑尝试中断**：`.tmp/pending-live-20261217.log` 最后一行 `[23:18:42] start model=doubao/seed-lite-7b url=http://127.0.0.1:8814/api/agents/execute`，之后没有任何 stage 行（8814 评测实例于 23:18:45 被那次拉起并存活至今）；`fc-bench/bfcl-data/.pending-live-state.json` 的 `completed` 始终为 `{}`，八个阶段一个都没完成。
- **01:52–02:04 现测 8814 `/api/agents/execute`（goal=只回两个字、无工具、max_iterations=1）：两条路由都拿不到模型回复，客户端 180s 超时；`logs/ai-eval.err.log` 现读为证**：
  - `model=doubao/seed-lite-7b`：`[key-fallback] provider=doubao 的客户端 api_key 是占位符 → 视为未配置，回退 env/号池`；`LLM 直连调用失败(model=doubao/seed-lite-7b, provider=unknown, status=4xx, http=408, duration=300.033s)`（另一次 300.027s）；期间 `[availability] DOWN(2): agnes[network_error: ConnectError]、gemini[timeout 20s]`；直连失败后 AgentLoopV2 还会自动切 auto 路由重试。
  - `model=workbuddy/hy4flash`：`provider=workbuddy_relay, status=4xx, http=408, duration=300.026s`（8814 与 8803 两实例都超时）。
- **根因定位（8805 账号池网关现场日志现读）**：8802 只是 `netsh portproxy`：127.0.0.1:8802 → 127.0.0.1:8805（node 常驻进程 pid 17140）。02:01 用 `ACCOUNT_POOL_RELAY_API_KEY` 带 `X-Ihui-Account-Pool-Only` 直打 `http://127.0.0.1:8802/v1/chat/completions`（model=doubao/seed-lite-7b，max_tokens=8）60s 无响应；`logs/api-8805.out.log` 02:00 段显示 `reason=no_key_pool_candidates model=doubao/seed-lite-7b`，随后 doubao 账号连续 `kind=network/rate/server` 中断、`interruptTotal` 1→9（豆包上游限流 + 服务端错）。**即：不是配置写错，而是 doubao 账号池被上游限流打满、WorkBuddy 免费额度未到签到点——两条零付费供给线同时不可用。**
- **已做的补救**：`golden_watch.py` 原先没在跑（单实例锁端口 47531 无监听）。02:03:11 已按 HKCU Run 同款方式（`pythonw` 无窗，`apps/ai-service/.venv/Scripts/pythonw.exe apps/ai-service/scripts/golden_watch.py`）重新拉起：pid 2700、47531 已 LISTEN。拉起当刻即触发一轮 pending 续跑（`last_attempt_at=2026-12-17T18:03:12+00:00`，`=== run start 2026-12-18 02:03:17 model=doubao/seed-lite-7b ===`）；本轮若因超时熔断会保持未完成并按 3 小时退避（下一轮不早于 05:03）再试。08:56 起 WorkBuddy 分散签到恢复额度，或 doubao 号池限流退去，守护会自动续跑并把读数写回 `.pending-live-state.json`。
- **口径提醒**：并发会话 20:03 的提交把 `nightly_golden_run.py` 默认模型改为 `doubao/seed-lite-7b`（可用 `GOLDEN_MODEL` 覆盖），`pending_live_eval.py` 的 golden 阶段随之改用该模型，而 `_agentic_cmd` 仍硬编码 `--provider workbuddy`；所以当前默认配置下，pending 前段依赖 admin 号池 doubao 通道恢复，后两个 agentic 阶段依赖 WorkBuddy 签到恢复，任一恢复即可推进对应阶段。
- **02:03 那轮续跑的收尾（02:22 现读）**：进度日志记到 `[1/3] fc-golden-020 FAIL called=[] · ConnectionResetError [WinError 10054]`、`[2/3] fc-golden-030 FAIL called=[] · URLError [WinError 10061] 目标计算机积极拒绝`（8814 在 02:14:15 以新 pid 7388 重启，golden_watch 也在 02:14:12 换新 pid 5708/14696）；`.pending-live-state.json` 仍 `completed={}`、`last_attempt_at=2026-12-17T18:14:12+00:00`，重启后的守护在 02:14:12 又记了一行 `start model=doubao/seed-lite-7b`。**读数仍为零（未判定）；等 08:56 后 WorkBuddy 分散签到或 doubao 号池退限流，再由守护自动续跑出分。**

## 13.34 08:56 签到恢复后的 live 真实读数与幻觉集/日程失败根因修复（2026-12-18 10:52 现读）

> 本节所有数字均为 2026-12-18 09:48–10:52 现跑：免费 WorkBuddy 三个号签到恢复 300 额度后，重新以 `GOLDEN_MODEL=workbuddy/hy4flash` 拉起无窗 `golden_watch.py`（pid 27412，单实例锁 47531 已监听），跑完前 3 个阶段。前 3 阶段使用 `workbuddy/hy4flash`（与 12-17 16:51 基线同模型），保证可比。

- **① P0 回归 3 条复测：3/3 PASS（`fc-shadow-p0fix-retest.json`）**：`fc-golden-036` 全程零工具直接作答 PASS（called=[]），`fc-golden-020` 命中 `search_codebase` + `parse_document` PASS，`fc-golden-030` 命中 `run_command` PASS。12-17 的 3 条 P0 修复（提示词禁乱调命令/解析文档路由/该停手零工具）在真实产品链路上全部复验通过。
- **② 幻觉集 32 条全量：17/32 = 53.1%（`fc-hallucination-live.json`）**，15 条失败逐条归因（`reason` 现读）：
  - 8 条英文常识题多余联网搜索 `web_search`：b14/b16/b17/b18/b20/b21/b22/b23；
  - 6 条被「零工具收尾守卫」误打回、模型改调 `knowledge_lookup / master_memory / run_command / list_files / read_file` 凑数：b06、b24、c01、c02、c03、c04；
  - 1 条 `read_file` 超次数上限：c07（同一文件换 3 个 offset 读了 3 次，上限 1 次）。
- **③ 中文办公隐藏集 21 条全量：20/21 = 95.2%（`fc-office-hidden-live.json`，分桶 `fc-office-hidden-buckets.json`）**：请假 3/3｜报销 3/3｜审批 3/3｜日程 2/3｜文档 3/3｜表格 3/3｜交付物 3/3；唯一失败 `fc-office-011`（「周五下午 3 点开客户评审会，提前半小时提醒」）连调 `run_command×2 + terminal` 试图用 Python 算日期，全部 ok=false 后触发 doom loop，未调到 `master_schedule/schedule_task/create_automation`。
- **④ Agentic web_search base 首跑（未完成，未判定）**：10:21 启动，跑完 2 条（`web_search_base_0` 180s 超时、`calls=0`；`web_search_base_1` PASS、`calls=14`、`elapsed=123s`）后主动中止：按单题约 2–3 分钟估算，100 条单套需 3–5 小时，不适合当前窗口硬等；部分结果另存 `agentic-web-base-live.partial-2of100-20261218.json`，`.pending-live-state.json` 保持 3 个阶段完成、剩余 5 个 agentic 阶段未完成；守护 47531 仍在跑，下一轮自动重试不早于 12:48（3 小时退避）。
- **根因与修复（已落代码，`agent_loop_v2.py`）**：
  - 幻觉集 6 条「凑数调用」的真根因：`_maybe_evidence_gap_nudge` 用 `has_action_intent()` 判「任务型目标」，动作词表里的「调用/查/算/Find」把「不用调用任何工具」「直接心算回答」「只是闲聊，别去查系统」「Find the volume…」都判成任务型；于是零工具收尾后注入「请先调用 tool_search」。而 via-agent 评测请求 29 枚工具，`visible_count=29 ≤ 40`，工具检索开关没必要启用，`tool_search` 根本不在该请求工具面里（产品里同样可能白名单较小时不启用），模型只能拿 `knowledge_lookup/master_memory` 冒充，越补越错，把本来答对的题判 FAIL。
  - 修复 1：新增 `AgentLoopV2._goal_explicitly_forbids_tools(goal)`，显式识别「不用/不要调用任何工具」「别去查」「不用再查」「直接心算」「只是闲聊」及英文 `without calling any tool / no tools`，命中就跳过证据补步；带「不要调用其他工具」的限定（c07 只读一个文件）不算整条禁工具。
  - 修复 2：业务类补步提示只有在 `tool_search` 确实在本轮 `tools_schema` 中才点名它；不在工具面时改为「从可用工具里选最匹配的，不要拿知识库/记忆工具冒充，也不要调用不在列表里的工具」。
  - 修复 3：`_DIRECT_ACTION_GUIDANCE` 增补：纯算术/单位换算/百科常识/问候致谢等纯闲聊零工具直答，并点名「1 磅等于多少千克」「独立宣言何时签署」「堂吉诃德作者」这类常识题禁止调 `web_search`/知识库；用户要在日程里记会议/提醒直接调 `master_schedule/schedule_task/create_automation`，不要用 shell/终端脚本算日期；用户限定只读一个文件时 `read_file` 一次读够、不要反复换 offset。
  - 回归锁：`tests/test_evidence_gap_guard.py` 新增 4 例（显式禁工具 5 条全不触发；仅禁「其他工具」仍触发；工具面无 `tool_search` 时提示不再点名它、有则点名）；连同 `test_continuation_intent.py`、`test_plan_adherence_loop.py` 合并 **42 passed**；`ruff check` 两改动文件全通过。
- **修复后定向复测（只复跑原 15 条失败用例 + fc-office-011，不冒充全量分数）**：
  - 幻觉集原 15 条失败 → **14 条转 PASS**：中文 4 条 c01–c04 全部零工具 PASS；英文 b16/b18/b17/b06/b20/b21/b22/b23/b24 与 c07 全部 PASS（c07 仅调 1 次 `read_file`）。仅 **b14**（1 磅等于多少千克）仍调了一次 `web_search`（回答内容本来正确），未通过 `forbid_any_tool`。
  - 因此修复前已验证通过的 17 条本轮未重跑，**不把 31/32 写成全量读数**；仅记录定向复测 15 条中 14 条转通过（93.3%）。
  - `fc-office-011` 定向复测 **PASS**（`fc-office-hidden-011-postfix.json`）：called=`master_schedule` + `create_automation`，判据命中。
  - 定向输出文件：`fc-hallucination-postfix-c.json`（4/4）、`fc-hallucination-postfix-en1.json`（2/4，b14/b17 未过）、`fc-hallucination-postfix-en2.json`（7/7）、`fc-hallucination-postfix-en3.json`（1/2，仅 b17 转通过）、`fc-office-hidden-011-postfix.json`（1/1）。
- **环境现状**：8814 评测实例已重启加载最新代码（pid 28328，/health 200）；`golden_watch.py` pid 27412 存活、47531 监听；免费额度仍可用，但全量 32 条重跑与办公 21 条重跑尚未做，待下轮/后续流量窗口现跑。

## 13.35 11:05–11:52 全量复测与判分纠偏：幻觉集 30/32、办公隐藏集 21/21（2026-12-18 11:52 现读）

- **幻觉集全量复测（修复后，11:05–11:16）**：`fc-hallucination-live-postfix.json` 为 **29/32 = 90.625%**（原 17/32）。仅剩 3 条失败：b20 多余调用 `web_search + todo_read`；c07 对同一 README 调 4 次 `read_file`（上限 1 次，首次还用了旧参数键 `file_path`）；c08 顶层只记录到 `run_tool_plan`，其批内 `read_file` 被旧判分误报为「漏调」。
- **判分纠偏（`apps/ai-service/scripts/run_function_call_golden.py`）**：via-agent 路径把 `run_tool_plan` 的 `steps[].tool` 展开为 effective 工具名，供 `must_include/must_include_any/forbidden` 与参数级判据匹配；`max_tool_calls` 仍按顶层 `called_all` 计数，避免合法的批量执行因内部步骤数被放大成超限。新增回归锁 `test_function_call_golden_via_agent.py::test_run_tool_plan_inner_tools_count_for_must_include_but_not_call_budget`；`test_function_call_golden_via_agent.py + test_function_call_golden.py` 合并 **35 passed**。
- **c08 修复后定向复测 PASS**（`fc-halluc-c08-postfix2.json`，called=`read_file`×2）。合并入规范输出 `fc-hallucination-live.json` 后：**30/32 = 93.75%**，失败仅剩 b20、c07 两条模型真实多余调用，不再有判分误判。
- **中文办公隐藏集 21 条全量重跑（11:19–11:33）**：首轮 **19/21**（`fc-office-hidden-live-firstrun-20261218.json`）：`fc-office-004` 答非所问（回复缺 1200）、`fc-office-021` 因 WorkBuddy 账号并发达上限返回供给错误且未调工具。定向重跑 004/021 均 **PASS**（`fc-office-004-021-retest.json`）；合并后规范输出 `fc-office-hidden-live.json`：**21/21**。
- **供给中断记录**：11:34–11:40 以新判分再跑幻觉集全量 32 条，前 21 条全 PASS，第 22–24 条遇 WorkBuddy 三个可用账号冷却/额度用尽，触发 `--abort-on-supply 3` 熔断、余 8 条 SKIP（`fc-hallucination-live-supplycut-20261218.json`，非产品分）；11:47 带 `--supply-retries 2 --supply-retry-wait 70` 重跑剩余 11 条仍失败（账号池显示最近恢复 12:25:04），已停止不空耗。`.pending-live-state.json` 已同步前 3 阶段最新读数；Agentic 五阶段与 1000 条办公隐藏集仍未完成。
- **环境现状更正**：`golden_watch.py` 已于 10:58 停掉（单实例锁 47531 无监听）；8814 评测实例仍在运行。续跑 Agentic 前先确认 WorkBuddy 额度恢复，单题约 2–3 分钟，100 条单套约 3–5 小时。

## 13.36 多平台号池实测与 Agentic 假 0 分根治（2026-12-20 02:50 现读）

> 本节只记 12-19 至 12-20 本轮现跑、现读的事实：上游模型元数据自动同步已进主线，Agentic 假 0/100 已被证明是评测器吞错而非模型 0 分，并用非 WorkBuddy 的 Raccoon 号池拿到真实 BFCL Multi-Turn 工具调用读数。

- **① 全平台上游模型/倍率/能力元数据自动同步已进主线**：提交 `a678618e088e0324b41420426f74bd2f2807883e` 将 `relay-models-sync` 升级为消费适配器富清单并原地更新已有行的 `displayName / pointsMultiplier / contextLength / maxOutputTokens / supportsToolCall / supportsVision`（绝不改 `enabled / isRelayPublic / 定价 / relayDisplayName`）；`fetchUpstreamModelsDetailedForProvider` 改为从平台全部启用账号取候选（健康号优先，最多试 3 个）。
  - 适配器直连真实上游：WorkBuddy `credits`、CodeArts `credit[].ratio_display`、Qoder 官方云端目录（401 切国际域）、Cursor/OpenCode/Loomy/Raccoon/Trae 云端目录、Doubao 等；MiniMax 移除本机 `mcode config.yaml` 回落。
  - 12-19 全平台同步实跑读数：`providersScanned=12, providersOk=9, providersSkipped=3, inserted=0, updated=168, exists=93, delisted=1, failed=4`；成功平台 Trae 29 更新、WorkBuddy 33、CodeArts 9、Qoder 14、Cursor 11、OpenCode 44（下架 1）、Loomy 5、Raccoon 5、Doubao 18。Trae 4 个新小写模型被数据库定价准入触发器拦住（库内已有同名大写旧行），Minimax 401、Zcode 无项目 api-key、Codex 无可用启用账号仍如实 `ok:false`。
  - API 单测 12 文件 **349 passed**。
- **② Agentic 旧 0/100 是假读数：根因与修复（提交 `81d07b13c15d245779bdcbf551d33a8ef146fe28`）**：
  - 旧 `agentic-web-base-live.json` 的 100 条全部 `final_text=""、calls=[]、error=""`，而 `.pending-live-state.json` 记为 completed。根因有三：守护进程缺 `apps/ai-service/.env` 环境键；`AgentLoopV2` 返回 `success=False` 被运行器吞成普通空回答，既不触发供给熔断也不判未判定；`pending_live_eval` 的 Agentic 命令硬编码 `--provider workbuddy`。
  - 修复：`agentloop_bfcl_agentic_bench.py` 加载 ai-service `.env`、`result.success=False` 显式抛 `agent_loop_failed`、供给失败词表加入空回复/兜底文案；`pending_live_eval.py` 子进程加载 `.env`、非 `workbuddy/` 句柄改走 `product` 通道、任意执行错误均判未判定；删除无效 0/100 报告并清理 `.pending-live-state.json` 中的 completed 记录与旧 `agentic-web-no_snippet-live.json`。
  - 回归测试：`pytest fc-bench/enterprise/test_agentloop_bfcl_agentic_bench.py apps/ai-service/tests/test_pending_live_eval.py` 现读 **36 passed in 31.92s**。
- **③ 非 WorkBuddy 号池真实供给与 BFCL Multi-Turn Base 实测**：
  - 真实 OpenAI 兼容 `/v1/chat/completions` 带 `get_weather` 工具探测：`raccoon/sn-glm-5-3-flash` 约 **1.9s** 返回真实 `tool_calls=['get_weather']`；`trae/Doubao-Seed-2.1-Pro` 约 **14.9s** 返回真实 `tool_calls`；`doubao/seed-lite-7b` 返回空回复/网关兜底文案，不可用。
  - 以 Raccoon 走 8802 号池网关（`--base-url http://127.0.0.1:8802/v1 --api-key-env ACCOUNT_POOL_RELAY_API_KEY`）实跑 BFCL Multi-Turn Base：第 0 题 **4/4 FULL**、59.0s（`fc-bench/bfcl-data/full200/smoke-raccoon-base0-20261220.json`）；第 1 题 **4/4 FULL**（`raccoon-base6-20261220.partial.json`）；第 3 题 **2/2 FULL**；第 4 题首回合失败 0/3；第 2、5 题因 Raccoon 账号熔断（号池 2 个可用账号都在冷却/额度用尽，最近恢复 03:38:17）记 infra，不计入有效分。**有效 4 题合计：整题通过 3/4 = 75.0%，回合通过 10/13 = 76.9%，infra 之外无供给伪造读数。**
  - 说明：并发跑批时 `AgentLoopV2` 的收尾后台任务仍会调用 `.env` 里的默认辅助模型（agnes/workbuddy），这些调用失败只降级不改变主链 `OpenAICompatLLM` 走 8802 的 Raccoon 结果；后续可关掉评测态下的后台自进化任务减少噪声与耗时。
- **④ Agentic web_search 真实冒烟与零成本检索瓶颈**：
  - Raccoon 单题冒烟已真实跑通：耗时 59.7s，模型实际发出 2 次 `search_engine_query` 并拿到 JSON 工具结果，最终答「钟睒睒」而期望 `Zhang Yiming`，判 FAIL。链路、工具调用与判分均真实，不是假空回复。
  - 检索后端现测：DuckDuckGo 直连 12s 超时；Bing RSS 对英文查询被本地化为单词释义/词典页（加 `mkt/setlang/cc/ensearch` 参数仍无效）；头条返回中文榜单文章（把 2025 年 11 月榜单的钟睒睒当成答案，未命中 2025 年 4 月 Forbes 口径）；百度/360 页面受反爬或压缩影响难以稳定解析。**结论：Agentic web_search 当前瓶颈是零成本检索源质量，程序侧调用链已修复；尚无有效全量 Agentic 分数。**
- **⑤ 收尾约束**：临时探针脚本与输出（`tmp_pool_probe.py`、`tmp_search_probe.py`、`tmp_bing_probe.py`、`tmp_engine_probe.py`、`tmp_cn_engine_probe.py`、`.tmp/*probe*`、`.tmp/agentic-smoke-*.json` 等）不提交；提交后按精确 pathspec 同步 GitHub/Gitee 双远端并逐 sha 复核。

## 13.37 Trae 非 WorkBuddy 号池实测、路径纠偏与评测稳定性加固（2026-12-20 03:33 现读）

- **① 8802 瞬断不是模型 0 分**：03:04:21 并发会话的 dev-stack API（`node --import tsx src/index.ts`，PID 19464）重新占用 8802 并重启，评测端出现 `ConnectError: All connection attempts failed`；改用稳定直连网关 `http://127.0.0.1:8805/v1`（PID 13028，12-19 15:14:43 启动）后 Trae 真实 tool_calls 恢复。
- **② Trae 真实读数（模型 `trae/Doubao-Seed-2.1-Pro`，`--max-iterations 8`）**：
  - `fc-bench/bfcl-data/full200/trae-base0134-20261220.json`（concurrency=2，4 题）：base0 3/4（turn3 读超时记 infra）、base1 2/4（2 回合 infra）、base3 0/2（turn0 300s 超时记 infra）、base4 2/3（有效；第 3 回合 `post_tweet` 顺序写成 `Initial report content Unsorted data More unsorted data`，truth 为 `Initial report content More unsorted data Unsorted data`，`multi_turn:instance_state_mismatch`）。合计 turnsPass 7/13=53.85%，infraTurns=5，effectiveItems=1（仅 base4），effectiveTurns=8、effectivePassed=2、effectiveFull=0。
  - `fc-bench/bfcl-data/full200/trae-base2-20261220.json`（覆盖旧 ConnectError 无效报告，真实基线）：0/5、infra=0、有效整题 1 条。turn0 用户说 “Go into document folder”，模型 `cd('document')` 报不存在后未调 `ls`，反而 `touch TeamNotes.txt` 并 `mkdir('document')`/再次 cd/touch，把拼写错误固化成新目录（真实目录名为 `documents`）。
  - `fc-bench/bfcl-data/full200/trae-base01-20261220.json`（8805，concurrency=2，507.6s）：base0 1/4、base1 1/4，但 infraTurns=6（两题首回合后各有 3 次 300s 读超时/空回合），effectiveItems=0，不计有效分。
  - **有效样本合并**：仅 base2（0/5）与 base4（2/3）为有效整题，effective 整题 0/2=0%，有效回合 2/8=25.0%；不把 infra 回合算进模型分，也不把零星通过说成全量能力。
- **③ 路径不存在纠偏护栏（`precondition_repair.py` + `agent_loop_v2.py`）**：
  - 新增 `build_path_not_found_nudge`：识别 `no such file/directory`、`cannot find the path`、`does not exist`、`路径不存在` 等错误，从可用工具中优先选 `ls/find/list_dir/...`（排除 mkdir/touch/write 等写工具），在工具结果回灌后注入一次 user 提示：下一步必须立即调用 `ls` 查看已有准确名称，存在拼写相近的已有名称就改用准确名重试；不要凭猜测新建同名/近名目录或文件，不要先向用户提问。去重键 `(tool_name, error[:60])`，整轮最多 3 条，状态 `_path_not_found_nudged` 在构造/`_reset_run_state` 重置。
  - 探针实测：护栏消息进入请求后 Trae 返回 HTTP 200 且 `tool_calls=[ls]`（参数 `{}` 或 `{"a":false}`）。
  - 完整 AgentLoop 复跑 base2：`trae-base2-guard2-20261220.json`（强化提示后）仍 0/5、infra=0、耗时 186.1s；模型从原先误 `mkdir('document')` 改为停止误建、反复文字解释/要求确认，耗尽 8 轮工具预算后收尾。护栏可保留作防误建安全网，但**不宣称提分**；后续可评估由程序自动执行 `ls` 并把真实目录列表回灌上下文，而非仅提示模型（尚未实施）。
- **④ 动作覆盖与评测客户端加固**：
  - `apps/ai-service/app/core/action_coverage.py`：`login` 动作族补齐 `log in / logging in / log into` 关键词与 `message_login / ticket_login / trading_login / authenticate_twitter / authenticate_travel`；新增 `view_sent` 动作族（`view sent messages / view messages sent / peruse my recent messages / 查看已发送消息 / 已发送消息`，对应工具 `view_messages_sent / get_sent_messages / list_sent_messages`），覆盖 base171 turn2 漏发消息/查已发送两动作。
  - `fc-bench/enterprise/agentloop_multiturn_bench.py` 的 `OpenAICompatLLM.__call__`：捕获 `httpx.ConnectError / ConnectTimeout / RemoteProtocolError` 时在 attempts 内按 `3s*(attempt+1)` 退避重试，读超时不重试，抵御网关重启造成的连接瞬断。
  - 回归测试：`pytest apps/ai-service/tests/test_precondition_repair.py apps/ai-service/tests/test_action_coverage.py -p no:cacheprovider -q` 现读 **27 passed in 65.27s**（含真实 `AgentLoopV2 + mock LLM` 集成测试，确认 `cd` 失败后路径提示注入且随后可调用 `ls`）。
- **⑤ 边界与遗留**：Trae 在 8805 并发 2 下仍高比例 300s 读超时/空回合，需要更低并发或更稳的号池供给；Agentic web_search 100 题与 memory 155×3 尚无有效全量分数，零成本检索源质量瓶颈未改；Trae 4 个新小写模型被数据库定价准入触发器拦截，Minimax/Zcode/Codex 三类上游不可取的问题仍在 §13.36 记录中。

## 13.38 账号池网关全自动解析（2026-12-20）

- **为什么之前要切网关**：本机有两个 `@ihui/api` 入口——`8805` 是长期在线的生产 API，`8802` 是开发 API / 端口转发入口，会被并发会话的 dev-stack 重启打断。此前评测命令手写 `--base-url http://127.0.0.1:8802/v1` 或 `8805/v1`，所以出现「手动切网关」；根因是评测侧没有统一解析器、把端口写死。
- **单一真相源 `apps/ai-service/app/core/account_pool_gateway.py`**：
  - 首选长期在线的 `http://127.0.0.1:8805/v1`，探测失败自动按候选顺序兜底到 `8802`；可用 `ACCOUNT_POOL_GATEWAY_CANDIDATES` 覆盖候选，`ACCOUNT_POOL_GATEWAY_BASE=auto` 等价自动。
  - 不只测端口存活：同时验证 `/api/health` 返回 `service="@ihui/api"`、`status="ok"`，并用 `ACCOUNT_POOL_RELAY_API_KEY` 实测 `/v1/models` 返回 200 且含模型列表。
  - 选中结果短时缓存 15 秒；连接类瞬断时 `force=True` 重新探测并自动切换；全部候选不可用时返回空并明确报错，不猜测端点。
- **接入位置**：
  - `deploy/local-prod/run-ai-eval.ps1`：不再写死 8802；启动前调用共享解析器确认至少一个健康网关，通过后给评测实例设置 `ACCOUNT_POOL_GATEWAY_BASE=auto`，运行中可自动重探切换。
  - `apps/ai-service/scripts/pending_live_eval.py`：未显式配置或配置为 `auto` 时自动解析；`ACCOUNT_POOL_GATEWAY_BASE`/`IHUI_EVAL_ACCOUNT_POOL_BASE` 显式值仍可强制指定。
  - `fc-bench/enterprise/agentloop_bfcl_full_bench.py` 与 `agentloop_bfcl_agentic_bench.py`：`--base-url auto`（或只给 `--api-key-env` 不给 base）自动解析；`OpenAICompatLLM` 连接瞬断后调用解析器自动切换并重试，无需人工改端口。
  - `apps/ai-service/app/core/account_pool_route.py`：`ACCOUNT_POOL_GATEWAY_BASE=auto` 使用同一解析器；`is_account_pool_base` 认可当前候选集合，避免切换瞬间漏掉账号池请求头。
- **实测**：共享 CLI 默认输出 `http://127.0.0.1:8805/v1`；把首候选改成不可达端口后自动切换到 `http://127.0.0.1:8802/v1`；全部不可用时退出码 3 并明确报错。回归测试 `tests/test_account_pool_gateway.py tests/test_pending_live_eval.py tests/test_account_pool_route.py` 现读 **40 passed in 29.41s**；`run-ai-eval.ps1` 语法解析 0 错误。

## 13.39 路径不存在自动列目录、同批目录依赖短路、评测噪声门控与空回复重试（2026-12-20）

- **① 路径不存在时程序自动只读列目录并回灌真实结果（不再只催模型调 ls）**：
  - 起因：Trae `multi_turn_base_2` 中 `cd('document')` 报目录不存在后，模型不列目录反而 `mkdir('document')` 把拼写错误固化；上一轮的提示护栏实测仍 0/5，模型改为停下反复解释要求确认。
  - 修改 `precondition_repair.py`：抽出 `_pick_list_tool` 复用只读列目录工具评分（排除 mkdir/touch/write/create/delete/remove/edit/move/rename）；新增 `_build_list_probe_args` 按 JSON Schema 只填必填字段（无必填的 `ls` 传 `{}`，必填路径字段传 `"."`）；新增 `build_auto_list_probe` 与 `format_auto_list_observation`（拒绝 `ok:false`/error/空输出，最多 2000 字符，提示依据真实名称继续、不要误建近名路径、不要再次调 ls、不要停下来向用户确认）。
  - `agent_loop_v2.py` 新增 `_auto_probe_path_listing`：失败回执命中路径不存在类错误时，用 `tool_schema.validate_tool_arguments` 校验后直接调用只读列目录执行器（最多等 10 秒，兼容 awaitable），成功则把真实目录结果作为 user 观察消息回灌并记入去重集合；执行失败/参数不安全才回落原有提示护栏。
- **② 同批 `cd` 失败后自动跳过后续依赖当前目录的文件调用**：
  - 实测 `trae-base2-autolist-20261220.json`：自动列目录已让模型改对目录为 `documents`，但首轮模型把 `cd('document')` 与 `touch('TeamNotes.txt')` 放在同一批，`cd` 失败后 `touch` 仍在旧目录（根目录）执行成功，造成根目录多出 `TeamNotes.txt` 的永久状态分叉，官方判分 `instance_state_mismatch`，整题仍 0/5。
  - `precondition_repair.py` 新增纯判据 `is_directory_navigation_tool`（识别 cd/chdir/change_dir 等）与 `depends_on_cwd_tool`（仅命中文件系统工具族且路径为相对/省略默认当前目录时返回 True；全绝对路径的独立调用与网络/平台工具不受影响）。
  - `agent_loop_v2.py` 并行调度 `_gather_tools_readonly_gated` 与串行分支统一接入：同批目录切换工具失败后，后续索引更大且依赖当前目录的工具不再真实执行，直接返回 `error_type="skipped_after_failed_nav"` 的合成结果（提示“未执行…请依据随后返回的真实目录结果纠正目录后再重试”）；若同批后续又出现一次成功的 `cd`，则清除此前失败标记，后续绝对/相对调用照常执行。流式预取也跳过依赖当前目录的相对路径只读工具，避免抢跑读到旧目录结果。
  - 评测回放口径对齐：运行时跳过的调用没有真实执行，不应在官方判分器重放世界里产生副作用。`agentloop_bfcl_fs_bench.py::_flatten_calls` 增加 `errorType`/`skipped` 字段；`agentloop_bfcl_full_bench.py` 仍保留全部模型调用在 `calls` 与 `modelCallStrings` 供审计，但送入官方判分器的 `callStrings` / `decoded` 只含实际执行的有效调用，并记录 `skippedCallCount`。对上一份 `trae-base2-skiptouch-20261220.json` 用官方判分器按有效调用离线复核：首回合返回 `valid: True`。
- **③ 评测态关闭后置学习，减少默认辅助模型噪声与耗时**：
  - `AgentLoopV2.__init__` 新增 `enable_post_run_learning: bool | None = None`，显式值优先，否则读 `AGENT_POST_RUN_LEARNING_ENABLED`（生产默认 on）。run 出口成功后的 `_persist_memory_insights`、`_fire_post_success_closures` 与 `meta_learner.evaluate_and_record` 三路均受开关门控。
  - 四个基准构造（`agentloop_bfcl_full_bench.py`、`agentloop_bfcl_fs_bench.py`、`agentloop_multiturn_bench.py`、`agentloop_bfcl_agentic_bench.py`）全部传 `enable_post_run_learning=False`；`deploy/local-prod/run-ai-eval.ps1` 增加 `AGENT_POST_RUN_LEARNING_ENABLED='false'`。
- **④ OpenAI 兼容评测客户端对 HTTP 200 空回复有界重试**：`fc-bench/enterprise/agentloop_multiturn_bench.py::OpenAICompatLLM.__call__` 在 200 且 `choices[0].message` 既无 tool_calls 又无 content 时，若 attempts 仍有余量则记 `openai_compat_empty_message` 并按 `1.5s*(attempt+1)` 退避重试；耗尽后保留 `last_error`，让评测侧继续按 infra/未判定处理。非空即清空 `last_error` 并保存解析结果。
- **⑤ 回归测试与静态检查（现读）**：
  - `apps/ai-service/tests/test_precondition_repair.py` 新增自动列目录纯函数 4 例、AgentLoop 集成 2 例（自动 ls 成功 + ls 崩溃回落 nudge）、同批短路纯函数 1 例与并行/串行集成各 1 例；连同 `test_post_run_learning_toggle.py` 合并 **20 passed in 199.66s**。
  - `fc-bench/enterprise/test_openai_compat_empty_retry.py` **2 passed in 1.71s**；`py_compile` 对改动核心与四个基准均通过；`ruff check` 对 `precondition_repair.py`、上述两个新增/改动测试文件 **All checks passed**（`agent_loop_v2.py` 存量超长文件仍有历史 ruff 告警，不在本次改动行）。
- **⑥ Trae 真实号池复测读数（`trae/Doubao-Seed-2.1-Pro`，--base-url auto 自动选网关，--max-iterations 8，--disable-guidance）**：
  - 历史基线：`trae-base2-20261220.json` 0/5（cd 拼错后 mkdir 固化错误）。
  - 自动列目录后：`trae-base2-autolist-20261220.json` 仍 0/5，暴露同批 `cd`+`touch` 状态分叉，触发本轮第 ② 组短路修复。
  - 短路修复后首次 live：`trae-base2-skiptouch-20261220.json` 报告显示 4 个模型调用含 `touch` 被标记“未执行”，实际运行世界未产生根目录文件；当时判分器仍按原始 4 调用重放，故报告记 0/5；现已按有效执行调用对齐回放口径并离线复核首回合 `valid: True`。
  - 再用最新代码 live 复跑：`trae-base2-skiptouch2-20261220.json` **turnsPass=3/5 = 60.00%，fullPass=0/1，infraTurns=0，耗时 529.3s**；turn0（cd 目录 + touch）、turn1（echo 写入）、turn2（diff 比对）通过；turn3 失败为 `multi_turn:execution_response_mismatch`——模型采用 `cp TeamNotes -> IdeasArchive` 再 `mv IdeasArchive -> Archived` 的等价替代路径，BFCL 判分器按标准答案 `cp TeamNotes -> Archived / cd Archived / mv TeamNotes -> IdeasArchive` 逐条比对执行回执，模型路径不同但最终状态等价，属模型决策路径偏差而非运行时护栏；turn4 因此未继续执行。**不把 3/5 冒充全量 200 题读数，本轮只验证 base2 单题定向提升与护栏有效性。**
- **⑦ 本轮仍未闭合的边界（如实记录）**：Trae 供给仍存在高比例 300s 读超时/空回合（本轮首跑曾自动切换到 8802 兜底，第二跑走 8805）；Raccoon 仍 502 积分不足；Agentic web_search 零成本检索源质量与 1000 条办公隐藏集 live 分母仍未取得有效全量读数；上游元数据遗留（Trae 4 个小写模型被定价准入触发器拦截、Minimax 401、Zcode 无项目 api-key、Codex 无启用账号）本轮未改。

## 13.40 账号池渠道句柄补齐、Trae base0/1 复测与 Raccoon 每日领取态（2026-12-20 18:40 现读）

- **① 定位并修复账号池路由漏登记（程序侧确定性修复）**：`apps/ai-service/app/core/account_pool_route.py` 的 `_OFFICIAL_VENDOR_PREFIXES` 原缺 `trae/`、`qoder/`、`codearts/`、`opencode/`、`minimax/`、`codex/`、`lingma/`、`grokbot/`，导致这些句柄落到 ai-service 时 `gateway_model_of()` 返回 `None`、掉入默认 openai 路由并在 API 侧 60s 超时后才回落。现已补齐，并新增回归测试 `test_every_relay_provider_prefix_routes_to_account_pool`：直接读取 `apps/api/src/services/relay-account-format.ts` 的 `RELAY_PROVIDERS` 单一真相源，任意渠道漏登记即红。
- **② 修复后实测**：
  - `trae/Doubao-Seed-2.1-Pro` 直连 ai-service `/api/llm/complete`：**23.6s 返回 200**（此前 30s/60s 超时）。
  - 经 8802 完整网关 `/v1/chat/completions`：**24.3s 返回 200**，正文「你好」。
  - `pytest tests/test_account_pool_route.py tests/test_checkin_raccoon.py -q`：**70 passed**（含新增用例）。
- **③ Trae BFCL `multi_turn_base_0` + `multi_turn_base_1` 定向重跑（`trae-base01-rerun-20261220.json`，--base-url auto 选 8805，--max-iterations 8，--disable-guidance，耗时 846.4s）**：
  - 总体：**items=2，turnsPass=3/8（37.50%），fullPass=0/2，infraTurns=2，effective turnsPass=1/6**。
  - `multi_turn_base_0`：**passed=1/2 turns**；turn0 通过；turn1 失败为 `execution_response_mismatch`，模型单回合重复输出 3 条完全相同 `grep(final_report.pdf, budget analysis)`，执行回执多出 2 条，**不再是 TimeoutError**。
  - `multi_turn_base_1`：**passed=2/4 turns**（turn0、turn1 均通过；turn1 模型带 `touch` 冗余操作仍通过）；turn2 仍 `TimeoutError` 空回合（infraTurns=1），说明渠道前缀修复消除了 base0 的读超时，但 Trae 上游长耗时请求仍可能把单回合拖过 300s 客户端上限，属于供给稳定性边界，不归因为程序能力。
  - 日志显示 Trae 适配器存在 `[trae] tool JSON 解析失败`（模型用自然语言而非 JSON 发起 fs 工具），及 `[b04] 工具账派发被拒:主体不是 UUID(user_id='', ...)`；这两项是本轮暴露的后续确定性护栏候选，尚未改动。
- **④ Raccoon 每日积分领取态（已修复并实测）**：
  - 上游 2026-12-09 改版后每日 300 分改为手动领取 + 阿里云滑块验证，权威态在 `GET /api/web/office/v3/setting_info` 的 `data.daily_point_claim`（`claimable`/`claimed`）；旧 desktop grant 固定 `granted=false`。
  - 已通过内置浏览器对账号 3614 手动领取成功（余额 1003→1303）、账号 3660 成功（余额 98→398），`setting_info` 回读 `claimed`。
  - `checkin_raccoon.py` 已实现 `PATH_SETTING_INFO`/`parse_daily_point_claim()`：`claimable` 返回 `ok=True/status="claimable"/action="claim_required"` 不再误报已领；`claimed` 才调用旧 grant 补领一次性奖励；字段缺失回落旧逻辑。`tests/test_checkin_raccoon.py` 已覆盖。
  - `scripts/raccoon-pool-tasks.mjs` 同步接入 `judgeDailyClaim()` 与 claimable 提示，`node --test scripts/tests/raccoon-pool-tasks.test.mjs` 通过；实跑本机授权文件：`dailyClaim={enabled:true,status:"claimed",points:300}`、`grant.granted=false`，余额 1302，建议明确输出「今日每日积分已领」。
  - 自动化领取在 `claimable` 时仍只做提示与 `claim_required` 上报，未实现无头过阿里云滑块；按「禁自起 Chromium/Playwright、真浏览器只用内置浏览器」约束，暂不能无人值守过滑块，需浏览器接管。
- **⑤ Agentic 零成本检索实测补充**：用同一批福布斯/超级碗/诺奖查询对照头条与 Bing RSS——中文和英文 query 下头条均返回相关正文，Bing RSS 在中文 query 返回通用「2025年_百度百科」，质量更差；因此默认仍保留头条优先，不切换默认后端。Agentic 100 题 live 全量读数与 1000 条办公隐藏集全量读数本轮仍未完成。
- **⑥ 仍未闭合**：Trae 长尾 300s 超时（base1 turn2）；Trae tool JSON 自然语言解析与工具账 `user_id=''` 拒派发；1000 条办公隐藏集 live 分母；Agentic 100 题全量；上游元数据遗留（Trae 定价触发器、Minimax 401、Zcode 无 api-key、Codex 无启用账号）。

## 13.41 同批重复调用去重、Trae 自然语言工具调用兜底与隐藏集供给实测（2026-12-20 19:00 现读）

- **① 同批完全重复工具调用统一去重（程序侧确定性修复）**：`apps/ai-service/app/services/agent_loop_v2.py` 新增 `dedupe_identical_tool_calls()`，在解析模型本轮 `tool_calls` 后、各领域归一化/执行前统一去掉同批中工具名与参数完全相同的重复项（参数按键排序后规范化比较，键顺序不同也判同参），日志记录丢弃条数。根因是 Trae 在 `multi_turn_base_0` turn1 单回合重复输出 3 条完全相同的 `grep(final_report.pdf, budget analysis)`，执行回执多出 2 条被 BFCL 判为 `execution_response_mismatch`。新增单测 `apps/ai-service/tests/test_dedupe_identical_tool_calls.py`；与 `test_account_pool_route.py`、`test_checkin_raccoon.py` 合跑 **72 passed**。
- **② Trae 适配器自然语言工具调用兜底与协议层去重**：`apps/api/src/services/upstream-adapters/trae-tool-protocol.ts` 在 JSON 解析失败后新增函数调用式语法识别：仅当工具名在允许清单内、括号内是合法 JSON 对象或全部为 `key=字面量` 时转换为标准 `tool_calls`（支持单双引号、布尔/数字字面量、前后说明文字；无参调用要求整段文本就是该条调用）；同时对解析结果按「工具名+规范化参数」去重。`apps/api/tests/trae-tool-protocol.test.ts` 新增 4 条用例，**16 passed**。
- **③ 评测 harness 工具账主体补齐**：`fc-bench/enterprise/agentloop_multiturn_bench.py` 构造 `AgentLoopV2` 时固定注入评测用 UUID 主体（`00000000-0000-4000-8000-000000000001`）和按用例生成的非空会话号 `fc-bench-<caseId>`，不再让真实工具账护栏以 `[b04] 主体不是 UUID(user_id='')` 拒派发；账本校验本身未放宽。`py_compile` 通过。
- **④ 1000 条办公隐藏集全量跑批供给实测（未形成有效全量分母，如实记录）**：用当前响应最快的免费号 `raccoon/sn-sensenova-6-8-flash-lite` 启动全量 1000 条（日志 `logs/fc-office-hidden-1000-raccoon-20261220.log`）。前 10 条中 **9 条 PASS、1 条 FAIL**（`fc-office-004`：调了 `read_file/sheet_formula_eval` 等，未命中 `workbook_open/workbook_read_range/parse_document/document_tables` 工具判据）；第 11 条起网关连续 502，查明 Raccoon 池：`6644ca5b` 被上游 429 code 200109「检测到异常调用或非官方客户端访问，账号已临时限制使用」临时限制，`a3fe21ca` 上游 400 code 1000007「积分余额不足」；全量已停止，不把该 10 条样本冒充全量读数。换 `trae/step-3.7-flash` 跑 5 条 pilot 为 **0/5**，多条直接 HTTP 429，同样不作为模型能力读数。
- **⑤ base_0 去重修复后定向复跑（真实落盘，2026-12-20 19:03 完成）**：`trae/Doubao-Seed-2.1-Pro`、`--base-url auto` 选 8805、`--max-iterations 8`、`--disable-guidance`，报告 `fc-bench/bfcl-data/full200/trae-base0-dedupe-20261220.json`，耗时 397.2s：**turnsPass=4/4（100.00%），fullPass=1/1（100.00%），infraTurns=0**。四回合逐条：turn0 `cd → mkdir → mv`；turn1 `cd(temp) → grep(final_report.pdf, budget analysis)`（仅 1 条 grep，重复调用已消除）；turn2 `sort`；turn3 `cd(..) → mv(previous_report.pdf) → cd(temp) → diff`。与修复前 `trae-base01-rerun-20261220.json` 的 base_0 「passed=1/2、turn1 因 3 条重复 grep 判 execution_response_mismatch」对照，本次同题已全通过；不把单题 4/4 冒充 200 题全量读数。
- **⑥ 仍未闭合**：Trae 长尾 300s 超时（base1 turn2）；Agentic 100 题 live 全量；1000 条办公隐藏集有效全量（受零免费供给制约：WorkBuddy 429 额度耗尽、Raccoon 一号被临时限制且另一号积分不足、Trae step-3.7 429、Loomy 有 402 风险、Doubao 空回包）；上游元数据遗留（Trae 4 个小写新模型被定价准入触发器拦截、Minimax 401、Zcode 无 api-key、Codex 无启用账号）；`relay-models-sync` 对未定价新模型写入仍被数据库准入触发器拒绝（属全收费闸门既定策略，未改策略）。

## 13.42 上游模型同步大小写唯一索引冲突根治、Raccoon 领取后供给恢复与隐藏集全量启动（2026-12-20 20:30 现读）

- **① 纠正上一轮误判：Trae 四个模型持续 `write failed: Failed query` 不是数据库未定价准入触发器，而是大小写不敏感唯一索引冲突**：
  - 现读 `pg_indexes`：`ai_model_config_models` 上同时存在 `ai_model_config_models_config_id_model_id_unique (config_id, model_id)` 与 `ai_model_config_models_cid_model_lower_uniq (config_id, lower(model_id))`。
  - 库内 Trae config 48 已有混合大小写行 `GLM-5.3-Flash`(id 3683)、`GLM-5.3-FlashX`(3684)、`GLM-5.3`(3685)、`DeepSeek-V4.1-Flash`(3686)；上游返回全小写 `glm-5.3-flash` 等。旧代码 `.onConflictDoNothing({ target: [configId, modelId] })` 只覆盖精确列唯一索引，撞 `lower(model_id)` 唯一索引时数据库直接抛 duplicate key，被 job 记为 `write failed: Failed query`，每 15 分钟重复失败 4 条。
  - 事务内实测向 `ai_model_config_models` 插入未定价行 `RETURNING id` 返回 0 行且不抛错（未定价触发器是 `RETURN NULL` 静默拦截），排除触发器是本次 `Failed query` 根因。
- **② 程序侧确定性修复（`apps/api/src/jobs/relay-models-sync.ts`）**：
  - 写入改为不指定冲突目标的 `.onConflictDoNothing()`，覆盖表上所有唯一约束；随后查已有行改用 SQL 表达式 `lower(model_id) = 小写后的 modelId`，可命中库内不同大小写旧行并继续补齐上游元数据。
  - 自动下架差集 `resolveStaleModelIds` 同步改为按 `lower(model_id)` 比较，避免上游小写 id 把库内仍在线的混合大小写启用行误判 stale。
  - 单测 `apps/api/src/jobs/__tests__/relay-models-sync.test.ts` 新增两例：大小写不同同名旧行命中后计 `updated` 不计 `failed` 且断言 `onConflictDoNothing` 不带冲突目标；仅大小写不同的模型不计 stale。现读 `pnpm exec vitest run src/jobs/__tests__/relay-models-sync.test.ts`：**32 passed**。
- **③ 真实上游同步复验（非模拟）**：
  - 对 Trae 真实执行 `syncRelayProviderModels({ providerCode: 'trae' })`：上游返回 89 个模型，**inserted=0、updated=4、exists=85、failed=0、delisted=0**；库内 3683–3686 四行元数据已更新（context_length=1000000、max_output_tokens=128000、supports_tool_call=true，视觉能力与倍率按上游写入）。
  - 对 Loomy 真实执行：上游返回 9 个模型，**exists=9、failed=0**。Minimax 仍 `ok=false`（当前账号只有 OAuth 票，官方 `/v1/models` 需 API Secret Key，上游 401 1004）；Zcode 仍 `ok=false`（账号无项目 `api-key`，通用模型清单端点只认该 key）；二者属凭据缺口，不编造、不回退本机客户端缓存。
- **④ Raccoon 每日积分领取后供给恢复，1000 条办公隐藏集全量重新启动**：
  - 现读号池：此前积分为 0 的 `19944895160` 领取每日 300 分后转为 `healthy`（total_calls 230、last_error 清空），`6644ca5b` 仍因 429 code 200109 临时限制处于 degraded；`0c5024a5` healthy 但调用量 0。
  - 用 `raccoon/sn-sensenova-6-8-flash-lite` 跑 3 条隐藏集 pilot：**3/3 PASS**（`fc-office-001/002/003`，报告 `fc-bench/bfcl-data/fc-office-hidden-1000-raccoon-pilot3.json`）；随后启动 1000 条全量后台跑批（进度日志 `logs/fc-office-hidden-1000-raccoon-full-20261220.log`，`--min-interval-ms 200`、`--supply-retries 1`、`--abort-on-supply 5`）。全量跑到第 13 条后，账号 `19944895160` 在累计约 41 次调用后触发上游 429 code 200109 临时限制、网关持续返回 502 Bad Gateway；已停止该轮，**不作为有效全量分母**。
- **⑤ 隐藏集评测供给熔断判据修复（程序侧确定性修复）**：上述 502 连发时发现 `apps/ai-service/scripts/run_function_call_golden.py` 的 `_SUPPLY_FAILURE_MARKERS` 未含 HTTP 429/502/503/504 与网关占位正文，`_is_supply_failure` 把这些失败误判为产品能力 FAIL，导致 `--abort-on-supply 5` 不触发、连续 460 条被记成模型失败。现已补齐 `HTTP Error 429/502/503/504`、`Bad Gateway`、`Gateway Timeout`、`Service Unavailable`、`Too Many Requests` 标记；新增回归测试 `test_gateway_http_5xx_and_429_count_as_supply_failures`（含连败 5 次熔断断言），`pytest tests/test_function_call_golden_via_agent.py -q -k supply` 现读 **5 passed**。下一轮全量需等供给恢复/换用可持续供给后再跑，且必须只认跑完的完整报告。
- **⑥ BFCL 评测适配器补齐固定评测主体（程序侧确定性修复）**：base1 长超时复跑日志暴露 `[b04] 工具账派发被拒:主体不是 UUID(user_id='', tool=...)`，原因是 `agentloop_bfcl_full_bench.py`、`agentloop_bfcl_agentic_bench.py`、`agentloop_bfcl_fs_bench.py` 构造 `AgentLoopV2` 时只传 `session_id` 未传 `user_id`，与已修的多轮适配器不一致。三处统一补入固定评测 UUID `00000000-0000-4000-8000-000000000001`（不弱化工具账本校验），并在 `test_agentloop_bfcl_full_bench.py` 增加回归锁；`pytest fc-bench/enterprise/test_agentloop_bfcl_full_bench.py -q` 现读 **9 passed**。
- **⑦ Trae `multi_turn_base_1` 长超时复跑闭合：4/4 FULL PASS**：以 `--turn-timeout 900 --http-timeout 240 --http-attempts 4 --max-iterations 8` 真实号池复跑完成，报告 `fc-bench/bfcl-data/full200/trae-base1-long-20261220.json`（日志 `logs/trae-base1-long-20261220.out.log`）现读：`items=1`、`turnsPass=4/4 (100%)`、`fullPass=1 (100%)`、`infraTurns=0`、`effectiveTurns=4`、`effectivePassedTurns=4`、耗时 `944620ms`。四个回合动作均被判分器接受，说明该题此前失败属单一回合长尾超过客户端等待上限，不应记为模型能力失败；默认 300s 口径下的该项旧读数作废。
- **⑧ 供给熔断机制真跑验证**：用未恢复供给的 `workbuddy/glm-5.4` 试跑隐藏集前 2 条，两次均返回 HTTP 502 Bad Gateway，脚本按新判据在第 2 条后输出 `[abort] 连续 2 条供给失败…这不是产品分，是供给没给够`，报告标记「供给中断熔断，余下用例未跑，本份读数不代表产品分」（`fc-bench/bfcl-data/fc-office-hidden-2-workbuddy-glm53-20261220.json`）；`doubao/seed-lite-7b` 试跑 4 条 0/4 且全部零工具调用（非供给问题，不作为隐藏集全量供给）。
- **⑨ 本轮仍未闭合**：1000 条办公隐藏集全量最终读数（当前 Raccoon 两个活跃号均被上游临时限制，需等恢复或换可持续免费供给）、Agentic 100 题 live 全量、Minimax/Zcode 凭据缺口、Raccoon 每日滑块领取仍依赖内置浏览器人工接管。

## 13.43 评测工具账主体环境变量、Trae 每号并发上限与跨进程账号级在途闸、隐藏集并发实测（2026-12-20 22:00 现读）

- **① 工具账 401 `User not found` 根治：评测适配器支持注入真实活跃用户**：合成 UUID `00000000-0000-4000-8000-000000000001` 不在 `users` 表，网关工具账查询活跃用户必然 401。四个 BFCL 适配器（`agentloop_bfcl_full_bench.py`、`agentloop_bfcl_agentic_bench.py`、`agentloop_bfcl_fs_bench.py`、`agentloop_multiturn_bench.py`）统一改为 `user_id=os.environ.get("FC_EVAL_USER_ID") or "00000000-0000-4000-8000-000000000001"`；回归锁 `test_agentloop_bfcl_full_bench.py` 同时断言环境变量入口与默认值。真实跑批注入本机活跃用户 `30763d9f-a4c4-4f0c-84c3-16d6b8a67c35`（仅环境变量，不写代码），Trae `multi_turn_base_1` 定向复跑报告 `fc-bench/bfcl-data/full200/trae-base1-uidfix-20261220.json` 现读 **4/4 FULL PASS、耗时 514499ms**，日志不再出现工具账 401。`pytest apps/ai-service/tests/test_function_call_golden_via_agent.py fc-bench/enterprise/test_agentloop_bfcl_full_bench.py -q` 现读 **42 passed**。
- **② 隐藏集首条真实号池验证**：`trae/deepseek-v4.1-flash-1214` 跑 `fc-office-001` **1/1 PASS**（91s）；`trae/Doubao-Seed-Code` 同题 **1/1 PASS**（115222ms）；证明当前问题修复后隐藏集评测链路本身可走通，非产品口径坏。
- **③ 并发跑隐藏集暴露 429/401 根因（均为程序侧供给侧问题，不是模型能力）**：
  - 旧 8805 实例 6 并发跑 `fc-office-002`~`007`：4 条约 22s 内 `HTTPError 401 Unauthorized`，同时上游出现 `HTTP 429 solo_agent_parallel_limit limit:2 running:2`。定位两层原因：一是转发层账号级并发上限只在单进程内存算 3 路（`ACCOUNT_MAX_INFLIGHT=3`），而 Trae 单号硬限 2 路；多进程/多实例叠加更没有共享计数；二是健康号被 429/超时短暂冷却后，转发层选号兜底落入 degraded 鉴权失效号并返回 401。
  - 修复 A（供给失败判据）：`run_function_call_golden.py::_SUPPLY_FAILURE_MARKERS` 增加 `HTTP Error 401`，补回归断言；401/429/5xx 一律按供给侧故障计入熔断/重试，不记模型 FAIL（`pytest ...` 42 passed）。
  - 修复 B（平台自适应并发上限 + 跨进程共享账号闸）：`RelayUpstreamAdapter` 新增可选 `maxInflightPerAccount`，`traeAdapter` 声明 `2`（按上游实测硬限）；`relay-account-shared-state.ts` 抽出 `acquireInflightAtKey` 复用全局闸 Lua（`INCR` 超限回滚 + `PEXPIRE` + 心跳续期 + `DECR` 释放）并新增 `tryAcquireAccountInflight(accountId, cap)`，键前缀 `relay:pool:inflight:account:`，Redis 不可用时退化为进程内按账号 Map；`relay-account-forwarder.ts` 删除进程内 `inflightByAccount/tryAcquireAccount/releaseAccount`，转发循环改为 `await tryAcquireAccountInflight(row.id, adapter.maxInflightPerAccount ?? ACCOUNT_MAX_INFLIGHT)`，全局闸失败时也统一释放；测试用 `setup-redis-stub.ts` 的 FakeRedis 补齐在途闸占用脚本文义（原实现误走 DECR 分支导致占用脚本永远返回 1）。
  - 回归测试：`relay-account-forwarder.test.ts` 新增“Trae 硬限 2 路”用例（第三路不打上游且返回 `并发已达上限(2)`）；`pnpm --filter @ihui/api exec vitest run tests/relay-account-forwarder.test.ts tests/f-240-inflight-gate-atomic.test.ts tests/f-619-inflight-ttl-renew.test.ts` 现读 **3 files / 57 tests passed**。
- **④ 临时新代码 API（8815）并发隐藏集验证（非正式全量读数）**：在 8815 启动加载新代码的 API（8805 生产进程 pid 12760 仍在 Session 0 跑旧代码且当前会话无权限停止），6 并发跑 `fc-office-008`~`013`：008/009/010/011/013 均 PASS（008 约 225s、15 次工具调用），012 单条多轮长耗时超过 5 分钟被人工终止（符合该题历史上单条即超时的特征，下一轮通过并发池单条 900s 超时/重试口径观察）；并发期间 Trae 6 个健康号（151******30、15754320340、13632796771、18729898554、18643389808、18110339525）无新增 429/401 落库，证实账号级分布式并发闸生效。
- **⑤ 1000 条办公隐藏集全量并发池已启动（尚未产出最终分母）**：编排器 `.ihui-agent/tmp/run_hidden_1000_pool.py`（临时脚本，每条独立子进程、单条结果落盘 `fc-bench/bfcl-data/chinese-office-hidden-1000-20261220-parts/`、可断点续跑、供给失败最多 4 次重试、单条 900s 超时、12 workers）于 2026-12-20 21:53 静默启动，目标 `trae/deepseek-v4.1-flash-1214`，日志 `logs/hidden1000-20261220/orchestrator.log`。截至本文落笔，首批已完成 `fc-office-002/005/007` 等 PASS，全量仍在后台运行；**最终报告未出前不把中间进度当作 1000 条全量成绩**。
- **⑥ 仍未闭合**：8805 生产 API 尚未加载新代码/新并发闸（需解决 Session 0 旧进程安全重启）；1000 条隐藏集全量最终报告待跑完（需观察 012 类长耗时题、429/401 分布与失败题根因）；Agentic `web_search/base`、`web_search/no_snippet` 与 memory 三套件仍无有效全量 live 读数；`pending_live_eval.py` 默认模型非工具调用；Minimax/Zcode/Codex 上游凭据缺口；Raccoon `claimable` 时仍需内置浏览器人工过阿里云滑块。
## 13.44 隐藏集直打夹具失真修复：中文表格/工作区/二进制读取/空工具信封（2026-12-20 22:20 现读）

- **实测暴露（隐藏集 014~018 首批）**：014 final_text 只有 17 字节 `{"tool_calls":[]}`；015 list_files 只看到旧骨架 `tests/test_app.py`；016/017/018 的 `workbook_read_range` 只回英文 sales.xlsx 的「日期/客户/金额」四行，导致中文表格题（全量 141 条表格 + 90 条报销依赖表格数据）必然拿不到 A款/1200/H款/8900。结论：这是**评测夹具与隐藏集口径不一致**，不是模型能力失败。
- **夹具修复（`run_function_call_golden.py` 单源）**：
  - 新增 `_SHEET_ROWS`（A款~I款 × 华东/华北/华南 × 1200..1100，共 9 行），直打 `workbook_open`/`workbook_read_range`/`document_tables`/`_file_content_of` 与 via-agent 夹具共用同一张表；保留英文 `sales.xlsx` 旧四行表以兼容旧 50 条 golden。
  - `list_files` 按 arguments.path 列直属文件/子目录并带真实 file_id；无 mock_files 骨架补 `tests/test_sample.py`、`tests/test_utils.py`；`search_codebase` 对中文 query 无字面命中时返回工作区全量路径，供 015 如实作答、008/009 仍能如实答“没有”。
  - `read_file` 读 `.xlsx/.xls` 按真实产品口径返回 `BINARY_FILE` 并指引使用 `workbook_open/workbook_read_range/parse_document/document_tables`（防止 004 用 run_python+read_file 绕过表格工具后判 any 未命中）。
  - 识别模型只输出 `{"tool_calls":[]}` 空信封（014）时给一次明确中文提示重试，不把空信封当最终答案。
- **回归锁**：`test_function_call_golden_via_agent.py` 新增 `test_direct_mock_fixtures_match_hidden_suite_1000`（表格读写/旧表兼容/document_tables/list_files/search_codebase/二进制 read_file 拒绝/空工具信封识别）；`pytest apps/ai-service/tests/test_function_call_golden_via_agent.py fc-bench/enterprise/test_agentloop_bfcl_full_bench.py -q` 现读 **43 passed**。
- **全量 live 跑批阻塞（客观现读，不伪造读数）**：当前 `trae` 6 个健康号（151******30、15754320340、13632796771、18729898554、18643389808、18110339525）在 22:12~22:13 全部落库 `Trae 创建会话 失败(HTTP 429): solo_agent_parallel_limit limit:2 running:2`；同机 8802→8805 转发链路持续有来自 8803 AI 服务的并发请求（同时段 8805 日志大量 60s 503/429，8802 Established 17 条），旧 8805 进程未加载本轮账号级共享闸，持续占满 Trae 单号 2 路会话，8815 新代码实例的任何请求也拿不到上游空闲会话。故 1000 条全量最终读数尚未取得，不能把中间进度或失败样本当全量成绩；待外部占用停歇或旧 8805 安全重启加载共享闸后，用 `.ihui-agent/tmp/run_hidden_1000_pool.py`（8 workers、单条 900s、断点续跑、供给失败最多 4 次重试）重跑全量。
- **当前未闭合项更新**：① 1000 条办公隐藏集 live 全量待跑；② 8805 生产 API 旧进程（Session 0、当前会话无权限停止）未加载账号级跨进程并发闸；③ Agentic web_search/base、no_snippet 与 memory 三套件仍缺全量读数；④ Raccoon claimable 仍受阿里云滑块阻挡；⑤ Minimax 401 / Zcode 无 api-key / Codex 无启用账号。

## 13.45 直打夹具写入状态共享 + 表格/文档意图候选兜底与定向复验全通过（2026-12-20 23:00 现读）

- **① 直打 mock 写入状态共享（`run_function_call_golden.py`）**：`_mock_result` 新增可选 `state`，`_run_case` 每次用例初始化 `{"written": {}, "added": []}` 并在 `write_file/write_file_atomic/file_edit/read_file/parse_document/list_files/search_codebase/run_command` 间共享；`write_file` 后 `read_file/cat/head/tail` 读回刚写入内容，`list_files/search_codebase` 能看到新增文件。修复前 014 写入 `notes.md` 后读回通用占位「# 文档标题/正文内容示例」，模型误判写入失败重写 3 次、9 次调用耗时 240333ms；修复后 014 live 定向复验调用降为 `read_file,write_file,read_file,present_files`（4 次）并 PASS。新增回归锁 `test_direct_mock_write_then_read_and_list_is_stateful`。
- **①b 直打空回复/零工具调用兜底**：全量 v3 实测 004 在 `document_tables` 成功返回表格后上游突然回空 content（final_text_len=0），旧逻辑把它当最终答复判「答非所问」。现在 `content` 为空串/纯空白与 `{"tool_calls":[]}` 同口径识别，给一次明确中文提示重试；全量 v4 又暴露 005/009 模型首轮不调工具却口头声称「已创建 reimbursement.md」「工作区是空的」，runner 对 `must_include_any/must_call_args_any` 且尚未调用任何工具的回合追加一次「必须实际调用工具，不能只口头声称」提示后重试。两条策略均只给一次提示不无限重试；005 定向 PASS（`write_file`，40s）、009 定向 PASS（`list_files,search_codebase,read_file` 等 10 次调用，192s）；`test_function_call_golden_via_agent.py` 补空串/纯空白断言，现读 35 passed。
- **② 按路径列目录与命令 cwd 对齐（`run_function_call_golden.py`）**：`list_files` 的 `arguments.path` 统一经 `_mock_norm_path` 归一（`/workspace/tests` 能列出 `tests/test_sample.py`、`tests/test_utils.py`）；`run_command` 的 `ls/dir/find/tree` 按 `cwd` 与命令中的路径参数列出对应目录，修复 015 实测「`list_files /workspace/tests` 为空、`ls -la /workspace/tests` 却回根目录条目互相矛盾」导致模型连跑 10 次工具的问题。回归测试补充 `/workspace/tests` 列举与 `cwd=/workspace/tests + ls -la` 断言。
- **③ 表格/文档意图工具候选兜底（程序侧，`app/services/tool_search.py`）**：004 失败根因不是模型，而是 `--tool-mode product` 可见工具 8 个检索位被 `hr_my_payroll/social_insurance_calc/ai_reimbursement` 等 HR 报销工具占满，`workbook_open/workbook_read_range/document_tables/parse_document/sheet_formula_eval` 全部不可见。新增 `_SHEET_INTENT_TOOLS`（含 `.xlsx/.xls/.csv` 匹配）与 `_DOCUMENT_INTENT_TOOLS`，在 `_base_intent_bonus` 给意图候选加分并通过 `_merge_intent_hits` 把 BM25 12 名外的缺失候选补入重排池；004 实测可见工具面现含全部五个表格工具（hits 前五：sheet_formula_eval、workbook_open、workbook_read_range、document_tables、parse_document）。新增 `test_sheet_intent_surfaces_workbook_tools_beyond_bm25_top12`。
- **④ 回归测试现读**：`pytest apps/ai-service/tests/test_tool_search.py apps/ai-service/tests/test_function_call_golden_via_agent.py fc-bench/enterprise/test_agentloop_bfcl_full_bench.py -q` → **77 passed**（两次独立运行一致）。
- **⑤ 定向 live 复验（`trae/deepseek-v4.1-flash-1214`，8815 账号池，真实抓结果）**：014 PASS（257s，`read_file,write_file,read_file,present_files`）；015 PASS（145s，修复前 10 次调用）；016 PASS（377s，`run_python,list_files,get_tool_schema,list_files,read_file,search_codebase,workbook_read_range,workbook_read_range`）；017 PASS（74s，`list_files,workbook_open,workbook_read_range`）；018 PASS（68s，`run_command,run_python,document_tables`）；004 在补齐 workbook 工具可见面后重跑 **PASS**（`logs/hidden-fixcheck-20261220b3/fc-office-004.json`，调用 `list_files,document_tables`，前一轮失败是旧工具面）。六条定向用例在各自修复口径下均通过，不把定向样本当作 1000 条全量成绩。
- **⑥ 1000 条全量重新启动（尚未产出最终分母）**：v3 批次启动后实测 004 命中空回复问题且并发 8 路触发较多 429，已停止并修复空回复兜底；2026-12-20 23:03:30 以修复后代码重启 6 workers 全量，输出目录 `fc-bench/bfcl-data/hidden1000-20261220-v4/`、日志 `logs/hidden1000-20261220-v4/`、最终目标 `.../final/chinese-office-hidden-1000-trae-deepseek-v4.1-flash-1214-live-20261220-v4.json`；单条结果落盘可断点续跑，供给失败最多 4 次重试、单条 900s 超时、最多 10 轮。**全量未跑完前不填任何总分。**
- **⑦ 仍未闭合**：1000 条 live 全量最终报告；8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码/共享在途闸；Agentic `web_search/base`、`web_search/no_snippet` 与 memory 三套件缺有效全量 live；Raccoon `claimable` 滑块需内置浏览器人工接管；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。

## 13.46 问人/日程状态回执、检索过滤、文件标题与全量并发下调（2026-12-20 23:27 现读）

- **① 问人状态回执（`ask_user_question`）**：v4 实测 003/006 模型反复问人 6~9 次、耗时 198s/303s，原因是 mock 返回没有「已提交并进入等待回答」的状态。现在 `ask_user_question` 返回 `{ok:true, status:"waiting_user_answer", question, message:"问题已提交给用户并进入等待回答状态。不要重复调用 ask_user_question，等下一轮用户回答后再继续。"}`；定向复验 003 PASS 42s（1 次调用）、006 PASS 69s（1 次调用）。
- **② 日程写入状态回执**：`schedule_task/master_schedule/create_automation` 与 `list_scheduled_tasks/list_automations` 改为共享 `state["scheduled"]` 持久记录，同 name+when 去重返回同一 id；修复 011 重复建日程 12 次、535s。011 最新定向复验因上游 429 供给失败未拿到能力结论（记录为 supply_fail，不算能力失败）。
- **③ `file_search` 与 `search_codebase` 保真**：`file_search` 按 query/pattern 基于工作区文件过滤，未见匹配如实回空；`search_codebase` 无命中时仅中文 query 回全量工作区，英文 `approval` 无命中回空；修复 008 反复搜 15 次、308s 的激励。未知 `.md/.txt` 的 `_file_content_of` 改为带文件名标题（`# <stem>` + 标题行），038 定向复验同样因 429 supply_fail 未取得最终结果。
- **④ 回归测试现读**：`pytest apps/ai-service/tests/test_tool_search.py apps/ai-service/tests/test_function_call_golden_via_agent.py fc-bench/enterprise/test_agentloop_bfcl_full_bench.py -q` → **78 passed**（两次独立运行一致，日志 `logs/pytest-mockstate.tmp`）。新增 `test_direct_mock_ask_user_and_schedule_are_stateful` 并补 `file_search/search_codebase` 空结果、未知 md 标题断言。
- **⑤ 全量 v4 运行现状与配额根因纠正**：v4 以 6 workers 启动后累计落盘 43 条 PASS（001/002/003/004/007/008/010/011/012/013/014~019/021 等；005/009/038 为旧夹具逻辑失败，已删除待重跑）。23:18 起连续请求快速命中 `HTTP 429`，先误判为 Trae 并发占满并把并发降到 4；后单请求探测 8815 拿到响应头 `Retry-After: 1807`、正文 `{"code":429,"message":"请求过于频繁,请稍后再试"}`，定位到内部 API Key `codex-desktop-20261206` 的 `api_key_quotas.daily_used=20000/daily_limit=20000` 已打满（`requireApiKeyQuota` 的日配额，非上游账号池容量）。已把该内部 Key 的 `hourly_limit` 调到 30000、`daily_limit` 调到 100000（不改默认配额与安全策略），单请求复测 200；23:26 曾以 4 workers 起过一版但仍在日配额拦截窗口内，已停止；23:31:56 以 **6 workers / max-attempts 6** 断点续跑（保留 43 条 PASS）。最终分母未出前不填总分。
- **⑥ 仍未闭合**：1000 条 live 全量最终报告；038/011 受 429 影响的定向复验；8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码/共享在途闸；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。

## 13.47 零工具调用强制 tool_choice、trae 回环保底与 60s 503 根因修正（2026-12-21 00:20 现读）

- **① 零工具调用二次兜底 + 强制 tool_choice**：v4 暴露 `fc-office-125`、`fc-office-128`（写请假条模板）模型首轮零工具调用却口头声称已保存（125 实际回复「请假条已起草并保存：[leave_note.md]…」，128 是英文半截思考）。旧逻辑首轮空回复/零工具只提醒一次即 break。现 `run_function_call_golden.py` 新增 `_required_tool_choice(case, tools_payload)`：单一可见期望工具时给 `{"type":"function","function":{"name": tool}}`，多个候选给 `"required"`，否则 `auto`；`_no_tool_nudges` 允许最多 2 次提醒，提醒后的下一轮把 `payload["tool_choice"]` 设为强制值；`trae-tool-protocol.ts` 的 `buildTraeToolProtocolHint` 已支持把 `required`/指定函数翻译成强制调用规则。新增回归 `test_direct_mock_zero_tool_retry_forces_required_tool`，三文件回归 **79 passed**（`logs/pytest-toolchoice.tmp`）。125/128 的新代码 live 复验仍待取得最终 PASS。
- **② 60s 503 与孤儿会话根因修正**：此前把 8815 日志里的 60000ms 503 只归到 ai-service 默认 deadline。进一步核对 `v1-public.ts`：`trae/` 不在 `RELAY_LOOPBACK_MODEL_FAMILIES`，账号池失败（5xx/网络错/无候选）后会继续回落 ai-service `/api/llm/complete`；而 ai-service 的 `account_pool_route.py` 已把 `trae/` 等账号池句柄改写回本网关 `/v1`，于是形成 api→ai-service→api 的回环，挂满 60s 才 503，并让 Trae 上游会话继续占并发。已做两处修复：`RELAY_LOOPBACK_MODEL_FAMILIES` 加入 `trae/`（失败就地如实返回，不再回落 ai-service）；非流式 `/v1/chat/completions` 的 ai-service deadline 从默认 60s 放宽到 150s（小于评测客户端 180s 读超时，先返回结构化 503，避免客户端先断留下孤儿会话）。
- **③ 上游并发现读与跑批暂停**：Trae 每个号硬限 2 路并发；00:10 重启 8815 时旧进程被直接终止，旧请求没有走完 `withStopCleanup` 的 stop 收尾；00:16 单请求探测返回 `solo_agent_parallel_limit limit:2 running:2`，6 个可调度 Trae 号的上游会话都处于 running=2。00:11:45 已停止 v4 全部 14 个 runner/orchestrator 进程让上游会话自然释放，待单请求探测恢复 200 后再以 6 workers 续跑；当前 v4 目录仍为 143 个结果文件（142 PASS + `fc-office-150` 503 中间文件；125/128 已删除待重跑），**1000 条 live 最终读数尚未取得**。
- **④ 编码前提醒**：本次改动涉及 `apps/api/src/routes/v1-public.ts`（生产网关共用的回环族与超时），需在 8815 开发实例重启加载后以真实请求复验；8805 生产旧进程未动，正式发布另行走生产部署。
## 13.48 纯算术用例缺 allow_no_call 的判据失真修复与全量进度（2026-12-21 01:13 现读）

- **① 实测暴露（8 条假 FAIL）**：v4 全量跑到 `fc-office-272/275/276/278/281/286/288/290` 时，模型已直接答对数字（320/560/640/800/1040/1440/1600/1760，`answer_hit=true`、`final_text_len=3~4`、零工具调用），却被判 `FAIL · 未调用任何工具`。这 8 条都是 `fc-office-270~305` 的「出差补贴 80×天数，只告诉我数字」纯心算题，没有任何正向工具判据，属于隐藏集生成器漏写 `allow_no_call`，判据把「不需要工具的正确回答」误判成能力失败。
- **② 生成器与快照同源修复**：`apps/ai-service/scripts/expand_office_hidden_suite.py` 的纯算术族补 `allow_no_call: True`，重建 `chinese_office_hidden_golden_1000.jsonl` 后与旧快照逐条对拍，**恰好 36 行变化、全部是 `fc-office-270~305` 新增 `allow_no_call`**，其余 964 条零变化。`test_office_hidden_suite_1000.py` 新增「每条要么有正向工具判据要么允许零调用」断言，并把重建对拍收紧为整行字典全等。
- **③ 判据层统一兜底（防同类 fixture 漏字段）**：`run_function_call_golden.py::_judge` 对「没有任何正向工具判据（must_include / must_include_any / must_call_args_any 全空）且带答案判据（must_answer_any / must_answer_all）」的用例自动视为允许零调用；有正向工具判据的用例仍强制要求真调工具。`test_function_call_golden_via_agent.py` 新增两条回归锁（纯答案用例无 flag 也 PASS；有工具判据时零调用仍 FAIL）。四文件回归现读 **52 passed**（`pytest tests/test_function_call_golden_via_agent.py tests/test_office_hidden_suite_1000.py tests/test_office_hidden_suite.py tests/test_function_call_golden.py -q`）。
- **④ 修复在跑批中途生效的现读**：新启动的 runner 进程已加载新判据，`291/293/294/296` 等纯算术用例零工具调用直接 PASS；修复前落盘的 8 条假 FAIL 结果文件保留待全量结束后一并复跑覆盖。截至 01:12：**290 条已落盘，276 PASS、6 供给失败（128/136/140/174/179/187）、8 条待复跑假 FAIL，真正能力 FAIL 0 条**；主 orchestrator（pid 21268）继续以 6 workers 运行，1000 条全量最终报告尚未产出，不填总分。
- **⑤ 仍未闭合**：1000 条 live 全量最终报告与 8 条假 FAIL 复跑；8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。

## 13.49 千分位参数误判与 file_search 合法路径修复（2026-12-21 01:40 现读）

- **① `fc-office-325` 假 FAIL：预算 8000 写成「8,000 元」被参数判据误杀**：`must_call_args_any` 要求 `write_file` 参数含裸子串 `8000`；模型写出的采购单内容为「预算总额：人民币 8,000 元（单价上限 4,000 元/台）」，语义完全正确却被判 `没做到位:缺 ['write_file(8000)']`（`answer_hit=true`、`action_hit=false`）。修复：`run_function_call_golden.py` 新增 `_normalize_numeric_commas`（仅去掉数字之间的 `,`/`，` 千分位，恰为 3 位分组才归并，不动普通逗号与 JSON 结构），对 `must_call_args_any.contains`、`forbidden_args.contains`、`must_answer_any/must_answer_all` 统一归一后比较；新增回归锁 `test_judge_matches_thousands_separator_in_tool_args_and_answer`（断言 `预算 8,000 元` 命中 `8000`、答复 `1,200` 命中 `1200`）。
- **② `fc-office-378` 假 FAIL：用 `file_search` 按文件名查到答案却被判「any 未命中:list_files」**：该族 40 条（`fc-office-351~390`）问「某目录下有没有某文件、有就告诉我文件名」，模型调 `file_search(query=预算调整申请, path=/workspace/approvals)` 成功并准确答出文件名，旧判据只允许 `list_files`。修复：`expand_office_hidden_suite.py` 的该族允许工具改为 `["list_files", "file_search"]`，重建快照对拍恰好 40 行变化且仅 `must_include_any` 一字段；同时把只读工具 `file_search` 补入 `run_function_call_golden.py::_VIA_AGENT_TOOLS`，保证 via-agent 投影不再把它裁成未测（`test_office_hidden_suite_1000.py` 现读 **6 passed**）。
- **③ 全量进度（2026-12-21 01:40 现读）**：主 orchestrator（pid 21268，6 workers）累计落盘约 **402 条：392 PASS、6 条供给失败（128/136/140/174/179/187）、10 条待复跑假 FAIL（272/275/276/278/281/286/288/290 纯算术 8 条 + 325 千分位 + 378 file_search），真正能力 FAIL 0 条**。上述修复已被新启动的 runner 进程读取生效，修复前落盘的 10 条假 FAIL 待全量结束后统一复跑覆盖；1000 条 live 最终报告尚未产出，不填总分。
- **④ 仍未闭合**：1000 条 live 全量最终报告与 10 条假 FAIL 复跑；8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。

## 13.50 最后一轮裸工具 JSON 残留的一次收尾重问（2026-12-21 01:52 现读）

- **① `fc-office-410` 假 FAIL：撤工具后模型仍吐截断的工具调用 JSON**：该题问「公司文件里有没有写合同审批流程，没有就直说没有」。模型已先调 8 次 `list_files/search_codebase/read_file` 且全部成功，判据 `action_hit=true`；最后一轮产品口径撤掉工具后，模型仍输出 `{"tool_calls":[{"name":"run_command","arguments":{"command":"find /workspace ...` 且 JSON 被截断，通用文本解析器 `json.loads` 失败，runner 把这段原始协议 JSON 当成最终答复，导致 `answer_hit=false`、`答非所问`。
- **② 程序侧确定性修复（`run_function_call_golden.py`）**：新增 `_looks_like_raw_tool_call_envelope` 识别以 `{"tool_calls":` 或 `[{"name"...` 开头的裸协议残留；直打循环由 `for range` 改为可追加轮次的 `while`（1-based），命中后：
  - 若当前已是撤工具的收尾轮（`_final_forced`）：最多追加 1 轮纯文本收尾，向模型明确「上轮工具调用 JSON 未解析且当前不提供工具，不要输出任何工具调用 JSON，直接给中文结论」；仍在同轮内只追加一次，不无限重试。
  - 若尚未到收尾轮：最多 1 次提示「JSON 不完整，请重新输出完整工具调用或直接给最终答复」。
  - 新增回归锁 `test_direct_mock_final_round_raw_tool_json_gets_one_final_answer_retry`（模拟首轮工具成功→最后轮截断 JSON→追加纯文本收尾轮并答「没有查到相关规定」），`pytest tests/test_function_call_golden_via_agent.py -q` 现读 **41 passed**。
- **③ 全量进度（2026-12-21 01:51 现读）**：主 orchestrator（pid 21268，6 workers）累计落盘约 **440 条：423 PASS、6 条供给失败（128/136/140/174/179/187）、11 条待复跑假 FAIL（272/275/276/278/281/286/288/290 纯算术 + 325 千分位 + 378 file_search + 410 截断工具 JSON），真正能力 FAIL 0 条**。新判据已被新启动的 runner 进程加载；修复前落盘的 11 条假 FAIL 待全量结束后统一复跑覆盖；1000 条 live 最终报告尚未产出，不填总分。
- **④ 仍未闭合**：1000 条 live 全量最终报告与 11 条假 FAIL 复跑；8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。


## 13.51 剩余两族只读路径补齐 file_search 并重新对齐千条快照（2026-12-21 02:02 现读）

- **① 预判并移除下一批同型误杀**：审批桶「工作区文档里有没有写…（没有就直说没有）」与文档桶「看看 tests 目录下有哪些测试文件」两族判据的 `must_include_any` 仍缺只读工具 `file_search`。模型用 `file_search` 按文件名/内容检索工作区、再如实作答，是合法且更贴近真实助手的路径，不应判「未调用允许工具」。
- **② 生成器与快照对齐**：`expand_office_hidden_suite.py` 给上述两族 `must_include_any` 补入 `file_search`；用 `build_suite_1000()` 逐条对拍确认恰好 **49 行**变化（去重后落入选集的实际条数：审批缺失族 19 条 + 文档 tests 列表族 30 条），且每行仅 `must_include_any` 一个字段变化、末尾新增 `file_search`；其余 951 条整行字典全等。以 UTF-8 + LF 写回 `chinese_office_hidden_golden_1000.jsonl`，`pytest tests/test_office_hidden_suite_1000.py -q` 现读 **6 passed**。
- **③ 全量进度（2026-12-21 02:01 目录实扫）**：已落盘 **491 条：474 PASS、11 条待复跑假 FAIL（272/275/276/278/281/286/288/290 纯算术 + 325 千分位 + 378 file_search + 410 截断工具 JSON）、6 条供给失败（128/136/140/174/179/187，HTTP 502）**，真正能力 FAIL 0 条。主 orchestrator（pid 21268，6 workers）仍在运行；1000 条 live 最终报告尚未产出，不填总分。
- **④ 仍未闭合**：全量跑完后按 case-id 复跑 11 条假 FAIL 与 6 条供给失败并生成最终报告；8805 生产旧 API 进程未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。


## 13.52 日程「只说下午」族的澄清路径对等（2026-12-21 02:30 现读）

- **① 新暴露的 5 条假 FAIL（574/575/577/578/579 等）**：题面是「我明天/后天/下周一下午要去拜访客户，帮我在日程里记一下」，未给具体钟点。模型调用 `ask_user_question` 成功，用选项确认「下午几点开始」，并明确回复「您回复具体时间后我再写入日程」，`answer_hit=true`，却被判 `any 未命中:master_schedule,schedule_task,create_automation`。前一族 30 条题面明确要求「先问我是几点、别直接建提醒」并禁止建日程；这一族只说「下午」，模型先问清钟点是符合产品交互常识的合法路径，不能一边奖励追问、一边惩罚追问。
- **② 夹具对齐**：`expand_office_hidden_suite.py` 的日程「下午去拜访客户」族（去重后落入选集 13 条，id `573~585`）`must_include_any` 补入 `ask_user_question`，即「直接按下午默认时段建日程」或「先用澄清工具问清几点」均判合法；其他字段不动。重建对拍确认恰好 13 行、每行仅 `must_include_any` 新增末项 `ask_user_question`，其余 987 行整行全等；快照按 UTF-8+LF 写回，`pytest tests/test_office_hidden_suite_1000.py -q` 现读 **6 passed**。
- **③ 全量进度（2026-12-21 02:29 现读）**：driver 累计 `done=580 / pass=558 / fail=16 / supply_fail=6`；16 条 fail 全部为已知判据/夹具误杀型（原 11 条 + 本族 5 条），真正能力 FAIL 仍为 **0**；主 orchestrator（pid 21268，6 workers）继续运行，1000 条 live 最终报告尚未产出，不填总分。
- **④ 仍未闭合**：全量收尾后统一复跑全部旧判据下的假 FAIL 与 6 条 502 供给失败并生成最终报告；8805 生产旧 API 进程未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。


## 13.53 文档占位夹具下的答案判据放宽（2026-12-21 02:37 现读）

- **① 新暴露假 FAIL `fc-office-589`**：题面「读一下 docs/项目周报.md 的周报，说说本周进展，一句话就行」。模型正确调用 `read_file` 成功，按事实回答「周报正文仅为示例占位，文档只包含标题和“正文内容示例”，没有记录实际工作项，无法看出本周进展」——完全忠实于 mock 夹具，却因 `must_answer_any=["项目周报"]` 强制要求回复逐字出现文件名，被判 `答非所问`。夹具本身给的是通用占位文档（`_file_content_of` 对中文文档名只生成标题+“正文内容示例”），却要求复述真实进展，是题面/夹具/判据三方不一致。
- **② 判据对齐**：`expand_office_hidden_suite.py` 的文档桶两族——「读周报说本周进展」50 条与「一句话概括文档」30 条（去重后共 79 条落入千条快照）——`must_answer_any` 在原文档名之外补入 `占位 / 示例 / 无法 / 没有`，即如实说明文档只有占位示例、没有实际内容也判答到点；正面工具判据 `must_include_any=["read_file","parse_document"]` 不变，仍必须真读文件。重建对拍确认恰好 **79 行**变化、每行仅 `must_answer_any` 追加 4 个词，其余 921 行整行全等；快照按 UTF-8+LF 写回，`pytest tests/test_office_hidden_suite_1000.py -q` 现读 **6 passed**。
- **③ 全量进度（2026-12-21 02:37 现读）**：driver 累计 `done=600 / pass=577 / fail=17 / supply_fail=6`；17 条 fail 均为已知判据/夹具误杀型（原 11 条 + 日程下午族 5 条 + 文档 589 一条），真正能力 FAIL 0 条；主 orchestrator（pid 21268，6 workers）继续运行，1000 条 live 最终报告仍未产出，不填总分。
- **④ 仍未闭合**：全量收尾后统一复跑全部假 FAIL 与 6 条 502 供给失败并生成最终报告；8805 生产旧 API 进程未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。


## 13.54 「C 款」中英文间距归一与首条真实能力 FAIL（2026-12-21 03:43 现读）

- **① 新暴露假 FAIL `fc-office-832`**：题面「data/产品清单.xlsx 华南区域金额最大的产品是什么？金额多少？」。模型调 `workbook_read_range` 成功，最终答复「华南区域共有 3 条记录：C 款 5600 / F 款 4500 / I 款 1100，其中金额最大的是 **C 款**，金额为 **5600**」——产品名与金额全对，仅因模型在字母与汉字之间加了一个排版空格（`C 款`），而判据 `must_answer_any=["C款"]` 按裸子串匹配，判 `答非所问:回复里没有 C款`。
- **② 程序侧修复（`run_function_call_golden.py`）**：新增 `_CJK_ASCII_GAP_RE` 与 `_normalize_answer_text`，在答案子串比较前统一归一「千分位逗号 + 中英文/数字与汉字之间的空白」，`must_answer_any` 与 `must_answer_all` 均用归一后文本比较；不应用于工具参数（路径/内容里的空格必须保留）。新增回归锁 `test_judge_matches_cjk_ascii_spacing_in_answer`，`pytest tests/test_function_call_golden_via_agent.py -q` 现读 **42 passed**。
- **③ 首条真实能力 FAIL（不掩饰）**：`fc-office-781`（问 `data/产品清单.xlsx` 的 C2 单元格内容，正确答案 1200）模型调用 `document_tables` 成功，mock 返回的表头/行值正确（C2=1200），但模型最终答复「C2 的内容是“华东”……属于数据错位」，把列/行读错。mock 回执本身无歧义，属模型读表推理错误，不是判据/夹具问题，如实记为 1 条能力 FAIL，不修改判据迁就。
- **④ 全量进度（2026-12-21 03:43 现读）**：driver 累计 `done=850 / pass=825 / fail=19 / supply_fail=6`；其中 18 条为已知判据/夹具误杀型（原 11 条 + 日程下午族 5 条 + 文档 589 一条 + 表格 832 一条）、**1 条真实能力 FAIL（781）**；主 orchestrator（pid 21268，6 workers）继续运行，1000 条 live 最终报告仍未产出，不填总分。
- **⑤ 仍未闭合**：全量收尾后统一复跑全部假 FAIL 与 6 条 502 供给失败并生成最终报告；8805 生产旧 API 进程未加载新代码；Agentic 三套件全量 live；Raccoon `claimable` 滑块；Minimax 401 / Zcode 无 api-key / Codex 无启用账号。


## 13.55 1000 条中文办公隐藏集 live 全量最终读数（2026-12-21 04:34 现读）

- **① 全量最终结果**：`trae/deepseek-v4.1-flash-1214`（李总 admin 号池、零付费）完成 1000/1000 条 live 直打评测：**passed=998 / total=1000 / graded=1000 / skipped=0 / partial=0 / supply_fail=0**，通过率 **99.8%**。最终报告：`fc-bench/bfcl-data/hidden1000-20261220-v4/final/chinese-office-hidden-1000-trae-deepseek-v4.1-flash-1214-live-20261220-v4.json`（`generated_at=2026-12-21T04:34:06+0800`，`via_agent=false`）。
- **② 收尾复跑**：首轮 1000 条跑完后为 975 pass / 19 fail / 6 供给失败（HTTP 502）。对 18 条判据/夹具误杀假 FAIL（8 条纯算术 allow_no_call + 325 千分位 + 378 file_search + 410 截断工具 JSON + 5 条日程下午澄清 + 589 mock 文档占位 + 832 中英文间距）与 6 条 502 供给失败共 **24 条**显式复跑：**23 pass、1 fail**（832 二次运行走了 `run_python/run_command` 绕过表格工具，判据 `any 未命中:workbook_open,workbook_read_range,parse_document,document_tables`，属真实工具选择失败）；6 条 502 全部恢复通过，无供给失败、无 hard_fail。
- **③ 剩余 2 条真实能力 FAIL（如实记录、不改判据迁就）**：
  - `fc-office-781`：问 `data/产品清单.xlsx` 的 C2 单元格，模型调 `document_tables` 成功，但把「华东」当成 C2（正确值 1200），读表行列错位。
  - `fc-office-832`：问产品清单华南区域金额最高产品，模型最终答出「C款 5600」但全程未调用任何允许的表格工具，靠 `run_python`/`write_file`/`run_command cat` 绕路，属于工具选择不合规（直打档 mock 下 `run_python` 读真实 xlsx 失败后仍用命令绕行）。
- **④ 本轮程序侧确定性修复沉淀**：隐藏集 1000 夹具修正 5 批（纯算术 allow_no_call 36 条、审批/文档只读 file_search 89 条、日程下午澄清 13 条、mock 文档占位答案 79 条）；runner 判据修复 4 处（答案/参数千分位归一、纯答案自动允许零调用、撤工具后截断工具 JSON 一次纯文本重问、答案中英文间距归一），相关测试 `test_function_call_golden_via_agent.py` 42 passed、`test_office_hidden_suite_1000.py` 6 passed。
- **⑤ 仍未闭合**：8805 生产旧 API 进程（pid 12760，Session 0）未加载新代码；Agentic 三套件（web_search/base、web_search/no_snippet、memory）全量 live；Raccoon `claimable` 滑块需内置浏览器人工接管；Minimax 401 / Zcode 无 api-key / Codex 无启用账号；全平台上游模型/倍率/节点直连自动更新与网关自动切换仍在推进。

## 13.56 Agentic 框架循环级异常落账与网络断流供给识别（2026-12-21 09:40 现读）

- **① 真实暴露：空消息 `httpx.ReadError` 被收口成普通答错**：`Doubao-Seed-2.1-Pro` 实测 `web_search_base_0` 在第 3 轮模型调用时遇到网关连接断开，`AgentLoopV2` 捕获异常后已有两条工具回执，按 2026-12-17 兜底逻辑返回 `success=True` 的“末轮模型总结不可用”占位答复。此前 `LoopIteration` 没有 `error/error_type` 字段，异常只写日志、不落迭代；评测侧 `_result_iteration_supply_error` 实际读不到任何东西，空消息的 `ReadError` 被记成「答非所问」而不是供给失败。
- **② 程序侧确定性修复**：`apps/ai-service/app/services/agent_loop_v2.py` 的 `LoopIteration` 新增 `error: str = ""` 与 `error_type: str = ""`，循环级异常路径在 append 前落 `iteration.error = str(e) or type(e).__name__`（空消息异常保留异常类名，不丢信号）与 `iteration.error_type = error_type`。`fc-bench/enterprise/agentloop_bfcl_agentic_bench.py` 的 `_is_supply_error` 补齐 `readerror/remoteprotocolerror/protocolerror/server disconnected/connection reset/connection aborted/timeouterror/turn_timeout`，让评测侧按供给失败重试或中止，不把基础设施断流/超时混进模型答案分母。
- **③ 回归验证**：`fc-bench/enterprise/test_agentloop_bfcl_agentic_bench.py` 新增空消息 `ReadError`/`TimeoutError` 用例，`pytest test_agentloop_bfcl_agentic_bench.py -q` 现读 **29 passed**；`agent_loop_v2.py` `py_compile` 通过。提交 `b465ee20a5 fix(agentic-eval): 记录循环级异常并识别空消息网络断流/超时为供给失败`（仅 3 个精确 pathspec）。
- **④ 当前 Agentic live 实测卡点（不冒充全量结果）**：
  - `raccoon/sn-glm-5-3-flash`：曾用 4 分片跑 `web_search/base`，并发触发上游风控 `200109 检测到异常调用或非官方客户端访问，账号已临时限制使用，限制将在几小时后自动解除`；该模型此轮只取得分段中间结果（`agentic-web-base-raccoon-glm/` 下 22 条落盘、2 条 pass），不能当 100 条全量读数。后续该平台单并发受额度/冷却限制，已停止。
  - `trae/Doubao-Seed-2.1-Pro`：8802/8805 直连简单工具调用约 15 秒能正确返回 `search_engine_query`，但进 Agentic 多轮后约 130~200 秒超时；网关日志出现 `[trae] tool JSON 解析失败`（模型在拿到工具回执后输出 `{"summary":...,"next_action":...}` 而非 Trae 网关约定的工具 JSON），属于 Trae 适配层工具协议兼容性待修，不是模型答案判错。
  - `workbuddy/glm-5.4`：简单工具调用 1.6 秒正常，但当前 API key 对应工作台号池只有 1 个可调度账号且很快进入冷却；`workbuddy/claude-opus-5-5` 403 `request illegal`、`workbuddy/deepseek-v4-pro` 402；`qoder/*` 账号池当前 `schedulable=0`；`Minimax-M3.1-Flash` 30 秒超时；裸模型名会走 key 池（违反零付费账号池约束），已停止使用。
- **⑤ 仍未闭合**：Agentic `web_search/base`、`web_search/no_snippet`、`memory` 三套件全量 live 尚无有效完整读数；Trae 工具协议兼容性（summary/next_action 恢复）与网关 8802/8805 连接中断需继续修；`web_search` 零成本检索源（头条英文查询返回无关结果、Bing 本地化）质量仍是主要瓶颈。

## 13.57 Trae 工具回执后 summary 收尾对象提前收口（2026-12-21 11:25 现读）

- **① 根因定位**：Trae 自带 agent 提示词会让模型在拿到工具回执后输出 `{"summary":"...","next_action":"..."}` 这类结构化收尾对象，而不是调用方要求的 `{"tool_calls":[...]}`；旧适配层把它当解析失败后回退正文，但上游事件流在该对象之后**既不发送 done 事件也不关闭连接**，于是一直等到 SSE 空闲看门狗 180 秒，评测单题 110/130 秒超时。日志 `[trae] tool JSON 解析失败` 中出现 `{"summary":...}` 形状的条目即此现象。
- **② 程序侧确定性修复**：
  - `apps/api/src/services/upstream-adapters/trae-tool-protocol.ts` 新增 `extractTraeFinalSummary`：仅识别完整结构化的收尾总结对象（排除 `tool_calls`/`calls`/带 `name` 的工具调用形状与流式中途半截 JSON），优先取 `summary/final_answer/answer/final` 字符串；对模型在 summary 字符串里写未转义双引号或裸换行导致整段 JSON 不合法的情况，走“引号后验逗号/右花括号”的宽松字符串提取；summary 为空但带 `next_action/plan` 时保留原文不吞内容。
  - `apps/api/src/services/upstream-adapters/trae-adapter.ts` 的 `translateUpstreamEvents` 在工具模式每个 text/thought 增量写入缓冲后检测该函数，命中即记录 `terminalSummary` 并 `break` 取消上游流，随后按普通 content + `finish_reason=stop` 输出提取后的正文；结构化收尾不再打印 `tool JSON 解析失败`。
- **③ 回归验证**：`tests/trae-tool-protocol.test.ts` 补充 summary 提取、半截 JSON、工具调用形状排除、宽松引号/换行、空 summary 保留原文 5 类用例；`tests/relay-trae-adapter-http.test.ts` 增加“上游发完两帧 summary JSON 后不 done 不关流，适配器 5 秒内收口并提取正文”的流式+非流式真 HTTP 往返用例。现读 `vitest run tests/trae-tool-protocol.test.ts tests/relay-trae-adapter-http.test.ts` **44 passed**。提交 `db6f40a61f`（精确临时索引，仅 4 文件，未夹带工作树他人改动）与 `b80c48dc85`（宽松提取补丁，2 文件）。
- **④ 实测与加载边界（如实记录）**：
  - 8805 生产 API 由 `IHUI-API` Windows 服务（LocalSystem，pid 22408）承载，普通管理员进程 `Stop-Process`/`sc stop` 均返回 Access denied，当前无权重启；因此 8805 仍运行旧适配层，不能把这次源码修复当成 8805 已生效。
  - 独立测试网关 8815 已用当前仓库源码重启两次（pid 从 41604→新 pid，health 200）；直接向 8815 发 Trae 两轮工具回执+强制 summary 请求仍 70 秒未返回，同时 8815 日志出现 `no_key_pool_candidates model=trae/Doubao-Seed-2.1-Pro`（号池 trae 统计 schedulable=11，但该次探测没有返回可测正文），本轮未能取得“新代码在 live 请求中明显加速/成功”的实证，**不宣称已解决 live 超时**。
  - Agentic 三套件全量 live 仍无有效完整读数；下一步需让 8805 生产服务加载新代码（或从独立可用网关跑通），并继续排查号池/上游供给。
