<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# IHUI-AI 函数调用能力差距报告（2026-12-03）

## 一句话结论

壳层已经进入第一梯队，函数调用质量仍在第二梯队，评测可信度刚刚补到“能看”而不是“能信”。这次真正把三个会让工具链断掉的网关 bug 修掉了，也把 BFCL 多轮从“字符串对答案”升级成“文件系统状态对答案”；固定 `glm-5.4` 的全量 200 题已跑出 396/734 轮（53.95%）、48/200 整题全过（24%），但单次运行仍有 24 条账号限流，不能拿一次成绩当产品能力。

## 这次实际改了什么

### 工具面默认按需装载

`apps/ai-service/app/services/tool_search.py` 新增 `AUTO_TOOL_SEARCH_MIN_TOOLS=40`，`is_tool_search_enabled(tool_count=None)` 默认 `auto`。`agents.py` 透传同一判据，`capability_matrix.py` 默认改 `auto`。

实测全量面 159 枚工具、51,586 词元；按需装载后常驻 22 枚、4,957 词元，下降 90.39%。对比只做检索装载的 42,634 词元，再降 87.16%。

### schema 闭包硬化

新增 `apps/ai-service/app/services/tool_schema.py` 的 `close_object_schemas`：递归给“声明了 properties 的对象”补 `additionalProperties:false`，自由键 map 保留，显式 `true` 尊重，深拷贝、幂等。

读数：`additionalProperties:false` 从 91 枚升到 157 枚；全量 127 枚工具里 113 枚可安全转 strict（88.98%），其余 14 枚均为嵌套自由键对象，strict 无法表达，保守跳过；根级零参工具（`browser_close_tab` / `todo_read` 等）本轮补进 strict。`glm-5.4` 实测接受 function 级 `strict:true`：单轮返回 `read_file`，可选参数 `offset=0`、`limit=null`，耗时 2.6 秒。

### 入参类型纠偏

同一文件新增 `coerce_tool_arguments`：按工具 schema 把 `"5"` 转整数、`"true"` 转布尔、JSON 字符串转对象/数组、数字转字符串；不补必填键、不删多余键、不猜枚举，失败保留原值。

接线点在 `agent_loop_v2.py` 的 `_execute_single` 最前面，审批、守卫、执行看到的是同一份参数。新增 `tests/test_tool_argument_coercion.py` 8 个用例，工具面 8 个测试文件合计 541 passed。

### strict schema 与输出契约

`tool_schema.py` 新增 `to_strict_schema`：先做对象闭包，再把所有 property 放进 required；原来可选的 property 包成 `anyOf: [原 schema, {"type":"null"}]`。带 `$ref`、嵌套自由键 map 的工具直接跳过；根级零参工具（空 properties 且未声明自由键）转成 `required:[] + additionalProperties:false`，不再被误判。`agent_loop_v2._build_tools_schema` 默认对全部可转换工具写 `function.strict=true`，环境变量 `TOOL_STRICT_SCHEMA_MODE=off|priority` 可回退。

实测全量 127 枚可见工具中 113 枚可转（88.98%），参数词元从 26,192 增至 32,205（+6,013，+23.0%，`tiktoken cl100k_base`，只算 name+parameters）。`glm-5.4` 上游接受 strict，返回的可选参数为 `null`；`coerce_tool_arguments` 会丢弃“非 required 且值为 null”的键，避免执行期把 null 当真实值。

输出面新增 `TOOL_OUTPUT_SCHEMAS` 与 `validate_tool_output`：先给 15 枚核心读写/执行/图像/数据/日程工具登记最小公共契约（结果恒带 `ok:bool` 与 `tool:string`），执行后按契约校验；不符合的结果回填 `TOOL_OUTPUT_INVALID` 结构化错误，不让脏结果进上下文。先扩 6 枚浏览器/交互/生成类，共 21 枚；第二批再扩 18 枚财务/人事/文档/表格业务动作工具，合计 39 枚。MCP `tools/list` 的 `outputSchema` 与执行校验同源。第一批提交后从干净 HEAD 导出启动 8804，`/health` 返回 200，`tools/list` 当时 161 枚工具、其中 21 枚带 `outputSchema`，能力声明含 `extensions:{"io.modelcontextprotocol/tasks":{}}`，证明提交内容本身可启动、契约确实进了运行时；第二批后本地装配面现读 39 枚带契约。

工具示例从 0 补到 10 枚：`read_file/list_files/file_search/web_search/image_search/image_generation/read_tool_output/read_image/browser_navigate/run_tool_plan` 把可直接照抄的 JSON 参数拼进描述，官方 MCP `tools/list` 与模型装配面共用同一份；按 `tiktoken cl100k_base` 现测只增 245 词元。

计划器的“只读”承诺补了执行前硬校验：此前只挡高危名单，财务/人事动作型工具不在名单里，模型仍可经 `run_tool_plan` 一次改多笔账。现在 `_is_plan_read_only` 用保守白名单（`list_/read_/get_/search_/hr_my_/edu_my_` 前缀 + 浏览器读取/文档解析/表格计算等显式工具），不在名单内直接回 `TOOL_NOT_READ_ONLY`；写工具、生成工具、外发工具必须单独调用并走原审批门。`test_tool_search.py` 增了 `finance_ledger_ops` 经计划器被拒的反例。

Tasks 的“`tasks/list` 未实现”按 2026-07-28 扩展规范不是缺口：该版本已删除 `tasks/list` 和 `tasks/result`，只保留 `tasks/get/update/cancel`；`tasks/update` 的规范动作就是接收 `inputResponses` 后空 ack，未知或已满足键忽略（规范：https://modelcontextprotocol.io/extensions/tasks/overview）。

任务输入回流已从“没有任务会进入 input_required”补成真实闭环：声明 Tasks 扩展但未声明 elicitation 的客户端调用 `ask_user_question` 时，先落一个 `resultType:"task"`，worker 不阻塞等宿主，而是把问题写成 `inputRequests` 并进入 `input_required`；客户端用 `tasks/update` 带回 `inputResponses`，任务层校验归属和工具后直接完成，`tasks/get` 能读到答案或 `USER_DECLINED`。声明 elicitation 的客户端仍走原来的 MRTR `requestState` 分支，旧客户端仍拿同步结果。

同时修掉“能看见、不能调”的注册缺口：`ask_user_question` 此前不在 `capabilities.json` 的 `toolScopeMap`，官方 MCP 面对已认证主体 `tools/call` 恒回 `TOOL_NOT_REGISTERED`，MRTR 只在单测里成立。现在登记到 `agents:read`（只读交互，不写业务表），干净 HEAD 导出的运行时里 `check_tool_access` 返回允许，真实任务流实测 `working → input_required → completed`，答案 `A` 能从 `tasks/get` 读回。新增 4 条回归，七文件 **157 passed / 20.82 秒**。

### 网关工具链三个真 bug

这三个 bug 是这轮最有价值的发现，全部在 `/v1/chat/completions` 真实链路上复现并修掉。

请求面：`apps/api/src/routes/v1-public.ts` 的 Fastify body schema 只允许 `system/user/assistant` 且强制 `content` 为字符串。带 `role:"tool"` 的第二轮在 2ms 内被 AJV 拒成 400，根本没进模型。已放宽为 `system/user/assistant/tool/developer/function`，`content` 允许 null/数组，补 `tool_calls/tool_call_id/name/tools/tool_choice/parallel_tool_calls`。

消息面：`relay-account-forwarder.ts` 的 `toNormalized` 先把 `role:tool` 文本化，但 `bodyOverride` 随后把原始 messages 整段覆盖回去，第二轮仍然 400。已改为在 `bodyOverride` 之后再执行一次 `flattenToolLoopMessages`。

响应面：账号池非流式请求聚合出了 `tool_calls`，但 `v1-public.ts` 只在 `usedChannel` 时透传上游 message，账号池路径被重建成 `{role,content}`；同时 200 响应 schema 没声明 `tool_calls`，`fast-json-stringify` 又把它过滤一次。已改为两条链路统一优先透传上游 message，并在响应 schema 声明 `tool_calls/reasoning_content`。

复测结果：`sn-glm-5-3` 非流式单轮返回完整 `tool_calls`（`get_weather`，参数 `{"city":"北京"}`）；非流式第二轮带 `role:"tool"` 返回 200 且正常回答。流式两轮同样 200。

## 当前读数

工具面：159 枚工具、51,586 词元；按需装载后 22 枚、4,957 词元；`additionalProperties:false` 157/159；strict 113/127 可转（88.98%）；outputSchema 39 枚；工具示例 10 枚（+245 词元）；参数说明覆盖 90.48%。

BFCL v4 multi_turn_base（状态化评分，固定模型 `glm-5.4`）：

| 模型                  | 题数 |      轮级状态通过 |      整题全过 |   耗时 | 备注                                                 |
| --------------------- | ---: | ----------------: | ------------: | -----: | ---------------------------------------------------- |
| `glm-5.4`             |  200 | 396/734（53.95%） | 48/200（24%） | 740.2s | 全量基线，并发 4；24 条账号限流                      |
| `glm-5.4`             |   50 |  44/159（27.67%） |    3/50（6%） | 254.7s | 小样本基线，并发 3；与 200 题差异来自题集难易分布    |
| `glm-5.4`             |   10 |   10/37（27.03%） |   2/10（20%） |  87.4s | 同模型小样本，用于稳定性对照                         |
| `sn-glm-5-3`          |   10 |        0/37（0%） |          0/10 |      — | 加“空调用不算过”保护后；13/37 是含空调用误判的旧口径 |
| `Doubao-Seed-2.1-Pro` |    5 |    4/18（22.22%） |           1/5 |      — | 唯一一组加保护后仍有状态命中的样本                   |
| `sn-qwen4-max`        |   10 |        0/37（0%） |          0/10 |      — | 与 GLM 同题同分，题目区分度不足                      |

模型稳定性探针（单轮 `get_weather`，各 3 次）：`glm-5.4` 3/3 成功，2.7–5.4 秒；`sn-glm-5-3` 首次 429 账号临时限制、随后 503；`sn-qwen4-max`、`MiniMax-M3` 503；`Doubao-Seed-2.1-Pro` 503 且响应体以 `data:` 开头；`kimi-k3.1-pro` 403。当前只把 `glm-5.4` 当稳定评测模型。

BFCL 200 题结果文件：`fc-bench/bfcl-data/bfcl-mt-1796288787430.json`；运行日志 `.DevEnv/Temp/bfcl-200.log`。评分口径是每回合结束后的虚拟文件系统状态与官方 ground_truth 完全相等，模型少调、乱调、空调用都不算过。

对照前沿：Claude Opus 4.5 的 BFCL v4 多轮公开总分 68.38，Sonnet 4.5 为 61.37。按 200 题全量 53.95% 对 68.38%，差 14.43 个百分点；状态机只覆盖 GorillaFileSystem 常用动作，Twitter 等状态仍是 no-op，这个差值只能当方向，不能当精确结论。当前结果离“超越”还有距离，先把状态机覆盖和复跑稳定性补齐，再谈超越。

### 自建中文企业工具集（200 条）

`fc-bench/enterprise/` 新增 24 枚中文企业工具（日程、文档、表格、审批、报销、合同、客服、数据查询）和 200 条合成单轮用例，覆盖工具选择与关键参数匹配。用例是确定性生成的合成场景，不是真实企业日志；目标不是刷分，而是把“中文表达 → 正确工具 + 正确事实”变成可重跑的回归集。

固定模型 `glm-5.4`、并发 4 的全量结果：200 条里 186 条有效、183 条通过（98.39%）；14 条基础设施失败（7%，`Trae` 上游错误帧/空响应），按口径不计入模型准确率。3 条真实失败：两条是“下周一/这次”这类依赖上下文的时间与指代，一句是客服回复改写后语义仍对但 bigram 覆盖不足。这个分数说明单轮中文工具选择已经可用，不能说明多轮状态推进能力。

多轮企业状态集已落 `fc-bench/enterprise/multiturn-cases.json`：12 个场景、32 回合，覆盖日程、文档、表格、审批、报销、合同、客服、跨工具八个域。评测器把模型每回合真实 `tool_calls` 应用到内存状态，再按 `schedule.0.start_time`、`documents.DOC-1.version`、`spreadsheets.SHEET-1.cells.B2`、`approvals.APR-1.status`、`tickets.length` 这类路径断言判状态推进；工具返回的 `event_id/document_id/spreadsheet_id/request_id/expense_id/contract_id/ticket_id` 会写回上下文，下一回合必须沿用。

目标模型 `glm-5.4` 当前仍返回 `Trae` 上游 `503 code=1005` / 30 秒超时，本轮用通道可用的 `GLM-5.3-Flash` 降级跑三遍，结果如下：

| 轮次   | 整题全过       | 回合通过        | 基础设施失败 |
| ------ | -------------- | --------------- | ------------ |
| 第一遍 | 7/12（58.33%） | 27/32（84.38%） | 0            |
| 第二遍 | 5/12（41.67%） | 25/32（78.13%） | 0            |
| 第三遍 | 6/12（50.00%） | 26/32（81.25%） | 0            |
| 中位数 | 6/12（50.00%） | 26/32（81.25%） | 0            |

`GLM-5.3-Flash` 是 flash 档，这个 50% 不能和 Claude Opus 4.5 的 68.38 直接对标；它证明的是评测器能真实跑完、状态断言能区分“查了再改”和“没查就改”，不是最终产品能力。三遍之间仍有 1–2 题波动，剩余失败集中在第三回合：模型已经拿到上一轮结果后，倾向直接用文本回答，不再调用 `read_document` / `read_spreadsheet` / `list_pending_approvals` 等读取工具。评测器侧本轮修了三处会制造假失败的缺陷：`tickets` 是 id 键对象，`tickets.length` 改按对象键数解释；中文地点比较去空白（`3 楼会议室` 与 `3楼会议室` 等价）；`max_tokens` 从 512 提到 2048，避免推理模型的思考段吃光预算后不返回 `tool_calls`。

## 差在哪

模型层：号池强模型第一轮能出 tool_calls，但多轮稳定性差，账号切换后会出现空响应、503、参数截断。`swiftapi` 余额为负，`opencode` 免费额度 429，`codearts` token 全过期，`qoder` 本机桥未装。现在不是“没有强模型”，是“强模型不可按请求稳定复现”。

壳层：Python 带内 MCP 已补 2026-07-28 无状态核心（`server/discover`、无会话发现、`structuredContent`、39 枚 `outputSchema`），并且本轮把 Tasks 扩展、MRTR、`subscriptions/listen` 真正落地：任务先用 SQLite 落库再返回 `resultType:"task"`，`tasks/get/update/cancel` 全接；`ask_user_question` 对声明 elicitation 的客户端返回 `input_required` + 签名 `requestState`，带 `inputResponses` 重试可返回答案；SSE 订阅先 ack 再推 `notifications/tasks`。未声明能力的客户端调用任务方法回 `-32021`，不会虚报。PTC 侧本轮补了 prompt 级自动提示：`ptc_policy.py` 判定“多步只读请求”后在 system 段追加“优先 run_tool_plan 一次编排”，用 `PTC_AUTO_NUDGE=off` 可关；同一模块新增 `should_force_plan` 与 `agent_loop_v2._ptc_force_plan_tool_choice`，对“至少三个只读动作 + 顺承/枚举、且不含写操作词”的请求，在第一轮直接下发 `tool_choice={"type":"function","function":{"name":"run_tool_plan"}}` 锁到计划器，`PTC_HARD_SWITCH=off` 可关。实测 `GLM-5.3-Flash` 经 8802 网关返回 200，并真的回了 `run_tool_plan` 调用，证明 tool_choice 对象在网关与模型侧都能落地；但开/关准确率 A/B 仍未跑成：12 题企业多轮关闭组出现 9 条 429 基础设施失败（按自家 5% 口径整组作废），三城市探针的 auto/forced 两组又都在 60 秒超时，当前上游只能证明“链路能锁到计划器”，不能证明“硬切换提升准确率”。Anthropic 的 PTC 公开数据是平均 +11% 准确率、-24% 输入 token。

评测层：BFCL 之前只比调用集合字符串，且用免费预览档跑 20 题，轮级 0.1、0 题全过，测的是模型下限。现在升级成状态机评分，并跑完官方 200 题全量；但状态机只实现 GorillaFileSystem 的常用动作，Twitter 等状态还是 no-op；τ²-bench 未接。中文企业多轮状态集已建 12 个场景/32 回合，目标模型不可用时用 `GLM-5.3-Flash` 降级跑出三遍中位数 6/12 整题、26/32 回合、0 基础设施失败，证明评测器可跑，但 flash 档不能当最终对标成绩。BFCL 侧本轮用 `GLM-5.3-Flash` 跑 10 题只有 5/37 回合（13.51%）、4/10 限流（40%），已超过 5% 门槛，不作为成绩，只证明降级模型不适合这项评测。

## 接下来怎么超越

### P0：先把评测变成可信仪表盘

固定一个可用强模型和一个固定账号，跑 BFCL v4 multi_turn_base 全量 200 题，状态化评分，记录 pass@1、95% 置信区间、失败类型分布。全量第一遍已跑：`glm-5.4` 396/734 轮（53.95%）、48/200 整题（24%）、740.2 秒、24 条账号限流；还差第二、第三遍取中位数，不能拿这一遍当最终结论。目标模型当前不可用时，`GLM-5.3-Flash` 跑 10 题只有 5/37 回合（13.51%）、4/10 限流（40%），说明降级模型不适合这项评测，结果只用于确认评测器能跑通，不并入成绩。

把“号池 503/空响应”单列为基础设施失败，不计入模型准确率；基础设施失败率超过 5% 时，评测结论标记为不可用。这次 200 题有 24 条账号限流（12%），按自家口径已超过 5%，所以 53.95% 只能当“方向读数”，不能当对外宣称的最终分数。

CI 加一个小型回归集：20 条中文工具调用提示，覆盖单轮、两轮、并行、缺参、错类型、拒绝执行，三条模型路由各跑一遍，任何一条 tool_calls 丢失即红。

### P1：把高频工具做成“模型不容易调错”的契约

从 159 枚里按“可安全转换”全量转 strict：当前 127 枚里 113 枚已开，剩下 14 枚是嵌套自由键对象，strict 无法表达，保守跳过；根级零参工具也已补进 strict。所有 property 进 required，可选参数用 nullable 表达，`additionalProperties:false` 全覆盖。

给剩余高频工具补 outputSchema 和两个正例、一个反例；当前已给 39 枚核心读写/执行/图像/数据/日程/浏览器/交互/生成/财务/人事/文档/表格类工具补最小输出契约并在执行后校验，第二批把契约扩到表格/文档/财务/人事 18 枚业务动作工具，失败回填结构化错误，不让脏结果进上下文；下一步补审批流与第三方代理工具（它们的返回形态不归本服务控制，要先做适配层）。

入参纠偏已经落地，下一步补“缺参追问”和“枚举纠偏”：模型传了枚举外的值，返回可选值清单，而不是直接执行失败。

### P2：把壳层从“工具箱”升级成“编译器 + 验证器”

Python 侧已补 MCP 2026-07-28 的发现面（`server/discover`）、无会话调用、`structuredContent`、Tasks/MRTR/subscriptions；下一步与 CLI 共用一套协议版本判据，给任务存储补跨进程恢复与多实例一致性，并把 optional capability 一格格补齐。

PTC/code mode 已有 `run_tool_plan` 安全版（2–8 步、只读白名单硬校验、并行/串行、45 秒总预算）和 prompt 级自动提示 `ptc_policy.py`：多步只读请求会在 system 段提示优先一次编排，`PTC_AUTO_NUDGE=off` 可关。硬切换已落地，下一步用同一模型做开/关 A/B，指标看准确率、输入 token、端到端延迟三条曲线。

并行批次从当前的 10/64 上限继续压测，重点看 20 路并发下的 tool_calls 完整率和 429 率。

### P3：建自己的中文企业工具集

200 条中文企业单轮集已落 `fc-bench/enterprise/`（24 枚工具、8 个域）；12 个场景/32 回合的多轮状态集与评测器也已落，覆盖“先查再改、审批回退、跨工具传参”。下一步扩到 50 个以上场景，并补权限回退、并发冲突、跨系统异步回写。

用同一模型跑“裸模型 / 加壳 / 加壳+PTC”三组，分离模型分和壳分。只有壳分正向显著，才能证明超越路线成立。

## 风险与未完成

号池是最大变量：同一模型同一题，三次运行可能一次 35%、两次 0%。在固定模型和固定账号之前，任何“超越 Claude”的结论都不成立。

BFCL 状态机还不完整：Twitter、部分文件系统动作是 no-op，读操作回合靠“至少调一次工具”防作弊，仍可能高估。

`swiftapi` 强模型路线因余额为负不可用，按零付费红线不充值；`opencode`、`qoder`、`codearts` 的修复价值需要单独评估。

这轮改动：`apps/ai-service` 的 `tool_search.py`、`tool_schema.py`、`agent_loop_v2.py`、`agents.py`、`capability_matrix.py`、`mcp_server.py`、`mcp_export.py`、`mcp_official.py`、新增 `mcp_tasks.py`、工具面测试、MCP 协议测试与新增 `test_mcp_tasks_mrtr.py`；`apps/api` 的 `v1-public.ts`、`relay-account-forwarder.ts`；`fc-bench` 的 BFCL 多轮脚本、`lib/gorilla-fs.mjs`、`enterprise/enterprise-multiturn-bench.mjs`、`enterprise/multiturn-cases.json`。工作区另有其他席位的改动，提交时按文件核对，不能整仓 `git add`。

## 收口状态（2026-12-03）

第二批收口提交 `6f83bc468` 把输出契约从 21 枚扩到 39 枚，覆盖财务/人事/文档/表格 18 枚业务动作工具；动作型工具成功结果由 `api_ops_common.api_request` 统一补 `tool`，后端 `data` 不能覆盖。计划器补了只读白名单硬校验，`finance_ledger_ops` 这类写动作不再能经 `run_tool_plan` 绕过审批。`HEAD` 树内 `output_schema_tools=39`、`tool_examples=10` 现读成立。

任务输入回流与能力注册已提交 `11db14cf4`：`ask_user_question` 登记到 `agents:read`，`capabilities.json` 的 `toolScopeMap` 从 99 条变 100 条；七文件复跑 **157 passed / 20.82 秒**，能力目录守门 64 scope/64 登记/100 映射通过，TS 能力目录两文件 34 passed。`HEAD`、`origin/main`、`gitee/main` 三处同为 `11db14cf42753b7189a96f5011dba6eafdf53c23`。

生产面已恢复：8802 API 与 8803 ai-service 都返回 `/health` 200。8803 已从 `11db14cf4` 干净导出到 `.ihui-agent/prod/ai-service-11db14cf4`，不再跑旧 `9bb0ad4d4`；注入旧根密钥后启动日志不再出现 `JWT 密文不可解`，但多条签到记录仍由“解密环第 1 把旧密钥”解开并告警，说明主密钥仍未重写这些行，后续应做一次重加密迁移。HTTP `/api/mcp` 真实验证：`initialize` 200（protocolVersion `2026-07-28`），`tools/list` 对 roleId=1 返回 90 枚可见工具、`ask_user_question` 在列，`tools/call` 返回 `resultType:"task"`，任务进入 `input_required`，`tasks/update` 接受答案后 `tasks/get` 读到 `completed` 与 `answer:"A"`。这次 JWT 由 8803 自身 `.env` 的 `JWT_SECRET` 现场签发，之前“本地验签通过、服务端 401”的差异按“签发进程与校验进程密钥不一致”处理，不再复现。

剩余未完成仍是能力问题而不是部署问题：`run_tool_plan` 只有只读白名单，带审批的写计划未实现；第三方代理工具与审批流的输出契约未扩；PTC 硬切换的开/关准确率 A/B 仍被上游 60 秒超时阻塞，不能把“链路能锁到计划器”当成“准确率提升”。8802 本轮是手工拉起，计划任务 `IHUI-Services` 每 5 分钟会兜底；8803 的手工导出目录与 supervisor 的 `apps/ai-service` 启动面并存，下次机器重启后由 supervisor 拉起工作区代码，导出目录只作为当前生产快照保留。

## 复现命令

评测用的临时 key `bench-fc-eval-20261203` 当前仍是 `active`（`permissions=models:read,chat:write`），复跑可直接用 `.DevEnv/Temp/relay_eval_key.json`；如走固定渠道 key，替换 `OPENROUTER_API_KEY` 即可。收尾前没有撤销这条 key，下一位接手人用完请按需撤销，避免长期留权。

```powershell
# 工具面测试
cd C:\IHUI-AI\apps\ai-service
.\.venv\Scripts\python.exe -m pytest tests/test_tool_search.py tests/test_tool_schema_close.py tests/test_tool_argument_coercion.py tests/test_mcp_tool_deferral.py tests/test_agents_role_parity.py tests/test_tool_contract.py tests/test_tool_struct_contract.py tests/test_agent_loop_tools_wire.py tests/test_mcp_protocol_completeness.py -q -n 0

# 从 HEAD 干净导出后复跑 MCP/PTC/工具面六文件（本轮实测 144 passed）
# 先 git archive HEAD apps/ai-service packages/types/generated，再在导出目录跑:
#   python -m pytest tests/test_mcp_tasks_mrtr.py tests/test_mcp_protocol_completeness.py tests/test_tool_schema_close.py -q -n 0

# BFCL 状态化评测
cd C:\IHUI-AI
$k = Get-Content .DevEnv\Temp\relay_eval_key.json | ConvertFrom-Json
$env:OPENROUTER_API_BASE='http://127.0.0.1:8802/v1'
$env:OPENROUTER_API_KEY="$($k.key).$($k.secret)"
$env:BFCL_MODEL='glm-5.4'
$env:BFCL_LIMIT='50'
$env:BFCL_CONC='3'
$env:BFCL_STREAM='1'
node fc-bench\bfcl-multi-turn-bench.mjs

# 中文企业多轮状态评测
$env:MODEL='GLM-5.3-Flash'
$env:LIMIT='12'
$env:CONC='2'
$env:MAX_TOKENS='2048'
node fc-bench\enterprise\enterprise-multiturn-bench.mjs
```

<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
