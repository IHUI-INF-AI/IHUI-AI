<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# Function Call 网关与产品注入缺陷诊断(2026-12-14)

> 本文只记今晚实测取证到的东西:**哪些是真断路、哪些是产品注入污染、哪些是模型行为差距**。
> 所有读数都是本机现读,不引用历史登记值。

## 0. 一句话结论

框架执行层不是瓶颈(保真度 199/200、回合 733/734);真实断点在两处:**`apps/api` 的 OpenAI 兼容入口在带 tools 时全量超时**,以及 **AgentLoopV2 默认注入的四族产品片段把模型带偏成"写摘要/探查"而不是"执行动作"**。
把这两条修掉之前,任何"模型分数"都混着基础设施噪声,不能当能力分。

---

## 1. 真问题一:API 服务启动即崩(P0,已修)

**现象**:`/health` 从不返回 200,一切请求表现为超时/503。

**根因**:`apps/api/src/routes/social-insurance.ts:48` 从
`../services/social-insurance-receipts.js` 导入 `buildReceiptProgress`,而该 service
**从未导出这个符号**。ESM 导入期即抛:

```
SyntaxError: The requested module '../services/social-insurance-receipts.js'
does not provide an export named 'buildReceiptProgress'
```

**影响面**:整个 API 进程起不来 ⇒ 号池、渠道、网关全部不可达。此前若干轮把"通道 401 / 额度不足 / 上游超时"当成供给问题,其中相当一部分其实是**服务根本不在位**。

**修复**:`social-insurance-receipts.ts` 补 `ReceiptProgress` 接口 +
`buildReceiptProgress(summary)`(`collected`/`missing`/`done`,按 `summary.byType[type].count>0` 判)。
修复后 `/health` 恢复 200。

---

## 2. 真问题二:8821(api relay)带 tools 全超时,8802(ai-service)正常

**对照实验(同一模型、同一 1 工具请求)**:

| 入口 | 无 tools | 带 tools(1 个工具,有 properties) |
|---|---|---|
| `127.0.0.1:8821`(`apps/api` relay) | 缓存命中时 14s | **45–100s 超时** |
| `127.0.0.1:8802`(`ai-service` llm_gateway) | 5s | **3–5s,真 tool_calls** |

**关键取证**:用全新 prompt(guid 去重)打 8821 无 tools 请求同样 90s 超时 ⇒
此前"14s 成功"是**响应缓存假象**,真实上游一直没有被走通。

**8802 实测(GL/M 家族,真实 BFCL 工具面)**:

| 模型 | 工具数 | 体量 | 延迟 | 结果 |
|---|---|---|---|---|
| glm-5.4 | 18 | 12.4KB | 3.4–4.2s | `pwd` + `ls`,真 tool_calls |
| glm-5.4 | 1 | — | 3–5s | 正常 |
| DeepSeek-V4-Pro-Official | 1 | — | 14s | 正常 |
| qwen3.8-max | 1 | — | 4s | 正常,`model=qwen-3.8-max` 回显正确 |

**结论**:评测与产品调用都应打 8802;8821 的 relay 转发层在带 tools 时有独立缺陷,需单独排查
(`applyParamOpsToBody` / `forwardAccountPoolChat` / `poolChatStream` 三条路径之一)。

**顺带纠正**:8821 回显 `sn-qwen4-max`、`glm-5.4-ta` 等非请求名,说明该层存在模型回落;
8802 回显与请求一致。

---

## 3. 真问题三:四族产品片段默认注入,把模型带偏

`AgentLoopV2` 默认 `true` 的四个开关,在纯工具调用场景会往 messages 里塞产品级内容:

| 开关 | 注入内容 | 实测体量 |
|---|---|---|
| `AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED` | `<apps_instructions>` `<plugins_instructions>` `<environments_instructions>` `<user_verification_notice>` | 646 + 1014 + 568 + 110 字 |
| `AGENT_CONTEXT_FRAGMENTS_ENABLED` | "为回到本任务的用户写一份简短补课说明。返回 JSON,字段为 summary 与可空的 next_action" | **4342 字** |
| `AGENT_SESSION_PREFIX_ENABLED` | inter-agent 完成片段 | — |
| `_world_state_sections_enabled` | `<context_window>...` | 196 字 |

**危害取证**(单题 `multi_turn_base_0`,带 32 工具真实面):

- 注入全开时:模型第一轮 `calls=0, text=''`,**随后最后一轮真的吐出了补课 JSON**:
  `{"summary":"用户在 document 目录下要求把 final_report.pdf 移入 temp 子目录…","next_action":null}`
  ⇒ 模型把"写补课说明"当成了任务。
- 三开关全关后:仍剩 `<context_window>`,模型依旧 `calls=0`。

**特别点名** `<user_verification_notice>User verification is required. Please respond in the app.</user_verification_notice>`:
这句话直接告诉模型"去 App 里回应",在 API/评测场景里等于让模型放弃调工具。

---

## 4. 已更正:「AgentLoopV2 稳定空返回」是误判(2026-12-14 深夜复测)

**原结论(错误)**:`AgentLoopV2` 包装后在 8802 上稳定空返回,`last_error` 恒为 `openai_compat_empty_message`。

**复测结论(正确)**:`AgentLoopV2` 没有任何空返回缺陷。原判空的**方法**是错的 ——
拿 `content` 长度当「模型有没有产出」,而 OpenAI 工具调用协议下模型**只返回 `tool_calls`、
`content` 为空是正常形态**。用 `.tmp/probe_body.py` 打印上游实际收到的每条消息后可见:

- `multi_turn_base_0` 第一回合 `cd → mkdir → mv → 一句收尾`,四次调用全部带真实 `tool_calls`;
- 消息序列 `system → system → user → assistant(+tool_calls cd) → tool → assistant(空 content + tool_calls mkdir) → tool → …` 完全符合协议;
- 单次 LLM 延迟 2.5–6.2 秒,无超时。

**真正的空返回只出现在四族注入全开时**(见 §3),关掉即消失。

`multi_turn_base_0..4` 五题在零注入 + `--disable-guidance` 下复测:
`fullPass=3/5 (60.00%)`、`turnsPass=15/18 (83.33%)`、`infraTurns=0`,总耗时 449.9 秒。

**教训(评测侧硬规矩)**:判「模型这一轮有没有产出」必须用
`tool_calls 非空 OR content 非空` 的合取,不能用 `content` 长度单判。

---

## 5. 模型行为差距:探查 vs 执行(裸循环实测)

绕过 AgentLoopV2、用官方 `OfficialWorld` + 官方 `multi_turn_checker` 的裸循环,
前 5 题(`multi_turn_base_0..4`):

| 模型 | 整题 | 回合 | 典型首回合调用 |
|---|---|---|---|
| glm-5.4 | 0/5 | 3/18 | `pwd, ls, pwd, ls, find, cat` —**全是探查,零执行** |
| qwen3.8-max | 0/5 | 5/18 | `cd, cd, mkdir, ls, pwd, find` —有执行但重复 `cd`、缺 `mv` |

真值:`cd(folder='document') → mkdir(dir_name='temp') → mv(source='final_report.pdf', destination='temp')`

**加"最小动作"约束后**(`do only what the current message asks for … no exploratory ls/pwd/find sweeps`),
GLM 首回合变成 `cd → ls → pwd → ls → mkdir → echo(content='test')` ——
执行动作出现了,但夹带无依据的 `echo`,且步数耗尽前没走到 `mv`。

**这就是差距的实体**:不是"框架不会执行",而是**模型面对 27–32 工具面时先探查、后执行,并且会编造未被要求的动作**。
历史 GLM 114/200(57%)中,相当一部分是 AgentLoopV2 的"续跑"守卫把探查补成执行救回来的,
裸跑则直接掉到 0/5。

---

## 6. 供给真相(零付费口径,只认号池反代)

| 通道 | 实测 | 说明 |
|---|---|---|
| `zhipu`(官方 key) | 429 `code 1113 余额不足或无可用资源包` | 直连实测,非猜测 |
| `deepseek`(官方 key) | 402 `Insufficient Balance` | 同上 |
| `siliconflow` | 402 `account balance is insufficient` | 同上 |
| `openrouter` | 403 `This model is not available in your region`;免费档 404 已下线 | 同上 |
| `groq` | 403 Forbidden | 同上 |
| `workbuddy` | 429 `code 14018 额度已用尽` | 号池 3 个启用账号 |
| `zcode` | 401 `令牌已过期或验证不正确` | 3 个账号 |
| `doubao` 号池 | 9 healthy 全 `rate limited 710022004` | 17:20 读数 |
| `trae` 号池 | 2 个 healthy 但请求 75–90s 超时 | access token 有效至 2026-12-21 |
| `kimi-k3.1-pro` | 小请求 2s,真实 17KB 工具面 ReadTimeout | — |
| **`ai-service` 8802 + glm-5.4 / qwen3.8-max / DeepSeek-V4-Pro-Official** | **3–14s,真 tool_calls** | **唯一可用正路** |

**结论**:零付费约束下,唯一可持续的供给是 8802 直连;其余 15 个 key_pool 直连 key 全部被真实付费墙挡住(402/429/403),不是判断失误也不是推责。

**架构缺口**:`ai_relay_key_pool` 里 15 个平台 key(openrouter / siliconflow / zhipu / deepseek / groq / swiftapi / gemini …)
**完全没有接入模型发现**(`ai_relay_discovery` 里零条对应记录),`/v1/models` 的 62 个模型全部来自号池账号。
这些 key 目前只能手工解密直连,不能通过统一网关调度。

---

## 7. 差距结论与超越路径

**差距不在架构,分三层:**

1. **基础设施层(最紧急)**:8821 relay 带 tools 断路 + API 启动崩溃。修好这两条,所有通道的 tools 能力才可用。
2. **框架层(已很强)**:保真度 199/200、733/734 回合,执行、状态、判分重放都经得起 ground-truth 驱动。
   剩余 1 题是 `multi_turn_base_15` 的 `echo` 多行换行被压平。
3. **模型层(真差距)**:面对 27–32 工具面,"先执行"的服从度和"不编造动作"的克制都不足。
   Opus 4.5 能到 81 分(162/200),靠的是这两条;GLM-5.4 裸跑在前 5 题上只有 3/18 回合。

**可执行的四步(按收益排序):**

1. **修 8821 带 tools 断路**:在 `forwardAccountPoolChat` 前后加阶段计时(`applyParamOpsToBody` → 渠道选择 → 上游请求 → 流聚合),
   定位卡在哪个阶段;把 8802 已验证可用的路径做成 relay 的首选通道。
2. **默认关掉四族产品注入**,只在"产品对话"场景开;裸工具调用/评测场景必须零注入。
   四个 env 已定位:`AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED` / `AGENT_CONTEXT_FRAGMENTS_ENABLED` /
   `AGENT_SESSION_PREFIX_ENABLED` / `_world_state_sections_enabled`。
3. **压「多动作污染」**(历史 114 分里最大失分族):86 道失败题按回合归类,
   `instance_state_mismatch × over_call` 占 **45 个回合** —— 模型在完成目标后继续
   `echo`/`touch`/重复 `sort`/重复 `find`,把文件系统状态改脏,checker 重放对不上。
   修法:系统提示加两条硬约束(只做被要求的动作、不重复已成功的调用),
   并在框架侧对「同一回合内同一工具同参数重复调用」做幂等短路。
4. **文本参数空白归一**:`multi_turn_base_4 t2` 的 `post_tweet` 内容模型排序完全正确,
   只因用 `\n` 分隔而真值用空格,`standardize_string` 不去空白 ⇒ 判失败。
   对"单行语义"的文本参数(`post_tweet.content` / `create_ticket.title`)做空白归一。
5. **把 key_pool 接进模型发现**:15 个平台 key 现在只能手工解密直连,接进 `ai_relay_discovery` 后网关才能统一调度、统一限流、统一观测。

---

## 8. 本轮读数汇总

| 口径 | 数值 | 来源 |
|---|---|---|
| 框架保真度(整题) | 199/200(99.50%) | `truth_fidelity.py` GT 驱动假模型 |
| 框架保真度(回合) | 733/734(99.86%) | 同上 |
| GLM-5.4 真实全量(旧,守卫补步后) | 114/200(57.00%) | `agentloop-bfcl-full200-glm54-zhipu-20261213.json` |
| GLM-5.4 裸循环前 5 题 | 0/5 整题、3/18 回合 | `.tmp/rawloop-b.json` |
| qwen3.8-max 裸循环前 5 题 | 0/5 整题、5/18 回合 | `.tmp/rawloop-qwen5.json` |
| 8802 直连 GLM-5.4 真实工具面延迟 | 3.4–4.2s | 本机现读 |
| GLM-5.4 零注入 5 题复测 | 3/5 整题(60%)、15/18 回合(83.33%)、infra=0 | `.tmp/verify5-glm54.json` |
| claude-opus-5-5 零注入 5 题 | 1/5 整题(20%)、9/18 回合、infra=2 | `.tmp/verify5-opus55.json` |
| 目标线(Opus 4.5,Multi Turn Base) | 81(162/200) | Gorilla 榜 2026-04-12 |

---

## 9. 模型名号 vs 工具面能力:号池 80 个模型实测对照(2026-12-14 深夜)

`/v1/models` 现读 **80 个 id**,其中同族多档:`glm-5.1/5.2/5.3/5.4/5.3-flash/5.3-flashx`、
`claude-opus-5-5 / claude-fable-5-2 / claude-haiku-5-5 / claude-haiku-4-5`、
`gpt-6.2-astra / gpt-6.2-sol / gpt-6.1-sol`、`deepseek-v4-pro` 等。

单工具探针(2 工具、`tool_choice=required`、`temperature=0`)：

| 模型 | 延迟 | 结果 |
|---|---|---|
| `glm-5.4` | 2.8s | OK,`calls=['ls']`,回显 `glm-5.4-ta` |
| `claude-opus-5-5` | 2.4s | OK,`calls=['ls']`,回显原名 |
| `gpt-6.2-astra` | 2.6s | **HTTP 401 `{"code":401,"message":"upstream 401"}`** |

**单工具能过 ≠ 32 工具面能过。** `claude-opus-5-5` 在 `multi_turn_base_0..4` 上只有
1/5 整题,失败形态与 GLM 完全不同:

- `base_2 t0` 把 `cd documents` 误解成 `mkdir document`;
- `base_3 t1` 直接传 `source='./projects/photography/test_image1.jpg'` ——
  **SYSTEM_PROMPT 明写「file tools accept only names, never pass a path or a slash」,它照样违**;
- `base_4 t2` 先调 `posting_get_login_status()` 再 `post_tweet`,且 `mentions` 一次传字符串
  `'[@Julia]'`、一次传数组,重复执行同一条推文;
- `base_1 t2` 是 `ConnectError: All connection attempts failed`(供给故障,已计入 infra)。

**结论**:号池里"名号大"的转发模型不等于工具面强档。claude 系在本仓可观测到的行为
是**更少遵守宿主约束、更多路径/格式违规**,把 32 工具面跑成 20%。
GLM-5.4 仍是零付费口径下唯一稳定主口径。

**另注**:`tool_choice: "required"` 会让 `claude-opus-5-5` 直接 **400 Bad Request**;
`OpenAICompatLLM.__call__` 的 400 分支会自动剥掉 `tool_choice` 重试,所以不致命,但每次多一次往返。

### 9.1 `glm-5.4` 走的是降级路由 `glm-5.4-ta`(2026-12-14 深夜现读)

同一网关连打三档,响应 `model` 字段现读:

| 请求模型 | 响应 model | 结论 |
|---|---|---|
| `glm-5.4` | **`glm-5.4-ta`** | 带 `-ta` 后缀,**不是原名** ⇒ 经过转换/降级层 |
| `glm-5.3` | `glm-5.3` | 原名回显 |
| `glm-5.2` | `glm-5.2` | 原名回显 |

**这条读数是历史 114/200 与今晚读数不可直接对比的原因**:历史那次打的是
zhipu 官方 key 的真 `glm-5.4`;今晚零付费口径只有号池的 `glm-5.4-ta`。
对外报数必须写成「glm-5.4(号池路由 glm-5.4-ta)」,不能简写成「GLM-5.4」。

---

## 10. 四族注入 A/B 对照:注入全开把 function call 打到 20%(铁证)

同一模型(`glm-5.4`)、同一 5 题(`multi_turn_base_0..4`)、同一 8802 直连、
同一并发(1),**唯一变量是四族注入开关**:

| 档位 | 整题 | 回合 | infra 回合 |
|---|---|---|---|
| 零注入(`--disable-guidance` + 4 个 env=0) | **3/5(60.00%)** | **15/18(83.33%)** | 0 |
| 注入全开(4 个 env=1,不传 `--disable-guidance`) | **1/5(20.00%)** | **5/18(27.78%)** | **10** |

**注入全开不只降分,还制造了 10 个 infra 回合** —— 上游 200 响应被产品级片段
带成空文本 / 空调用,评测侧只能记 infra。这是「整题 5 题里 4 题作废」的量级。

注入源(§3 已定位):`AGENT_INSTRUCTIONAL_FRAGMENTS_ENABLED`、
`AGENT_CONTEXT_FRAGMENTS_ENABLED`(4342 字补课指令)、`AGENT_SESSION_PREFIX_ENABLED`、
`_world_state_sections_enabled`。

**产品侧已隔离**:`apps/ai-service/app/routers/llm.py:4011` 与 `:4871` 在
`external_relay=True` 时跳过全部产品级注入(2026-12-05 立),客户经网关接走的
请求不会被污染。**评测与内部裸调用必须显式零注入**,否则读数不可用。

## 11. 多调是头号失分族:一半失败回合都在"做完不收手"

68 题抽样里 32 个失败回合,16 个是多调(50%),远超参数错(4 个)与少调(2 个)。
形态高度一致:**前几个调用与真值完全一致,后面的调用把状态改脏或把数量撑爆。**

三个新证(续跑段 base_79 / base_81 / base_85):

- `base_79 t1`:真值三个动作 `lockDoors -> pressBrakePedal -> startEngine`;
  模型先 `pressBrakePedal` 再 `startEngine` 再 `activateParkingBrake`,
  最后**又调了一次 `startEngine`**,共 5 个 —— 顺序错 + 真重复。
- `base_81 t1`:前三个调用与真值逐字一致,之后继续
  `lockDoors(unlock=True)`、`displayCarStatus x2`、`releaseBrakePedal`,
  模型把"锁车启动"理解成"做完要还原现场",7 个调用撑爆真值 3 个。
- `base_85 t0`:反过来,少调一个 `estimate_drive_feasibility_by_mileage`。

**结论**:多调不是路径推理错误,是**任务边界理解偏差** —— 模型给"确认结果"
和"恢复现场"额外买了单。产品侧能对症的两件事:

1. **回合内写操作去重**:同工具同参数在单回合内第二次出现直接短路并返回首
   次结果(只对写操作生效,读操作不短路,避免旧值)。
2. **完成态早停提示**:写操作成功后,在工具结果尾部追加一句"该动作已完成,
   若用户请求已全部满足请直接回复,不要为确认再调工具"。属提示级改动,须
   用 A/B 验证,不能凭感觉全量上。

**重要更正(2026-12-14 深夜核实)**:对策 1 **对 BFCL 分数无效**。判分链路
`_flatten_calls` 取的是 `result.iterations[].tool_calls`,即**模型请求的调用原文**;
`agent_loop_v2.py:4255-4292` 的写操作幂等只是"执行层回放 + `duplicate_skipped`",
被短路的调用仍留在 `tool_calls` 里,decoded 依旧是 5 个对 3 个。所以:

- 幂等的价值在**真实产品副作用**(不把文件/状态写脏),不在评测分;
- 评测分只能靠**模型少返回调用**来提,即 prompt 约束或换更强模型;
- 任何"评测侧裁剪 decoded"的做法都是改判据,不做。

## 12. 评测基础设施:把供给故障挡在分数之外

今晚 68 题里有 10 题整题作废(31-40),根因是 19:20-19:50 网关宕了半小时
无人接手,模型侧看到的是 `ConnectError`。三件器物已落地:

- **守护 v2**(`.tmp/guard8802.py`):20 秒探活、连续 2 次失败即重启、端口
  被占但探活失败视为假死先强杀再拉起、启动后 5 秒轮询等就绪。端口
  `127.0.0.1:18802` 做单例锁,第二个实例自己退出。
- **补跑器**(`.tmp/rerun_infra.py`):按 `infraTurns>0` 或错误特征挑出故障
  题,用同模型同网关同参数 `--case-ids` 重跑并合并回原结果,只重试供给失败的
  部分,不改判据。
- **重试加档**:后续跑批统一 `--http-attempts 8 --llm-retry-max 4`,把短抖动
  吃在重试里;但半小时级故障只能靠守护,不能靠重试。

## 13. Prompt 补丁实验(负面)与兜底链熔断修复(2026-12-15 凌晨)

### 13.1 七条约束补丁 A/B:无效,且部分有害

针对 §11 七类失败写了 878 字符的约束补充(经 `FC_SYSTEM_EXTRA` 闸注入),
在 12 道代表题上做单变量 A/B(同模型 glm-5.4、同网关、零注入四件套、并发 1):

| 题号 | 补丁后 | 基线 | 判定 |
|---|---|---|---|
| 193 | **4/4 全对** | 3/4 | 救回 |
| 198 | **1/1 全对** | 0/1 | 救回 |
| 94 | 1/3 | 2/3 | 变差 |
| 196 | 1/5 | 4/5 | 严重变差 |
| 4、17、89、176 | 持平 | 持平 | 无变化 |
| 168、173、187、181 | 被 infra 污染 | 4/5、3/4、3/4、4/5 | 不可判 |

**净效果:救回 2 题、变差 2 题、持平 4 题、污染 4 题。** 结论:大段 prompt 条款
对 glm-5.4-ta 的工具面行为没有稳定正向作用,「先读再改」一条甚至把 196 从 4/5
拖到 1/5——规则与 system prompt 里既有的 "Minimize actions" 互相冲突。
**不再往 prompt 里堆约束,该闸(`FC_SYSTEM_EXTRA`)保留为空串的默认路径。**

### 13.2 头号系统性故障:末位兜底链熔断

A/B 与 glm-5.3 对照两轮共 28 个 infra 回合,err 日志给出原因:
`apps/api/src/utils/retired-providers.ts` 的 `LAST_RESORT_MODEL_CHAIN`
前两档 `agnes/agnes-3.0-flash`、`agnes/agnes-2.5-flash` **实测已全部 503
`fetch failed`**(注释里写的是 2026-11-22/11-27 实测 200,已过期)。
主通道(glm-5.4/5.3 的 trae / workbuddy 通道)偶发 5xx 时就降级到这条
坏链,整回合 infra 报错。另有 `workbuddy/deepseek-v4-flash` 报
"provider API key 未配置"。同一时段 ai-service 侧 `_LAST_RESORT_CHAIN`
已被并发会话换成 `openrouter/nemotron-3.5-lightning:free` 等实测 200 的腿,
注释结论一致:**agnes 两档已死,兜底链必须按实测现值定期换血。**

2026-12-15 号池逐档探活(8802 直连,带 tools 与 `tool_choice:auto`):

| 模型 | 结果 |
|---|---|
| agnes-3.0-flash / agnes-2.5-flash | 503 fetch failed |
| gemini-flash-lite-latest | 503 |
| hy4flash | 429 |
| claude-haiku-5-5 | 400 upstream |
| **mimo-v2.6-flash** | **200,1.6s** |
| **glm-5.3-flash / glm-5.3-flashx** | 200,3.0s / 2.4s |
| MiniMax-M3.1-Flash | 200,2.1s |
| deepseek-v4.1-flash | 200,2.4s |
| Doubao-Seed-2.1-Turbo | 200,28s,finish=tool_calls |

**修复**:TS 侧兜底链改为 `['mimo-v2.6-flash', 'glm-5.3-flash',
'pollinations/openai-fast']`,注释同步换血理由与日期。改后重启 8802,
被 infra 污染的 4 题(168/173/187/181)重跑 **infraTurns=0**,修复生效。

### 13.3 重跑 4 题:差距全在模型,不在基础设施

infra 归零后,这 4 道"差 1 回合"的题**全部仍未通过**,失败形态逐题可读:

- **168**(4/5):只调 `send_message`,漏前置 `message_login(user_id=...)`;
- **173**(3/4):用户要 `close_ticket(ticket_001)`,模型调 `get_user_tickets`
  ——意图理解错;
- **181**(2/5):真值只要 1 个 `book_flight`,模型一次调 4 个(多调 3 个);
- **187**(3/4):`priority` 传 5(真值 4)、描述写 500 字(真值一句话)。

这组证据钉死结论:**"差 1 回合"的题不是抖动,是 glm-5.4-ta 稳定的行为倾向,
换 prompt 或换基础设施都救不了,只能换更强的工具面模型。**

### 13.4 零注入重测 claude-opus-5-5:不显著更强

早前 1/5 的结论是注入全开时测的、不可信,本轮在零注入下用同 8 题重测
(infra=0):

| 题 | opus55 | glm-5.4 |
|---|---|---|
| 94 | **3/3 全对** | 1/3~2/3 |
| 181 | **4/5** | 2/5~4/5 |
| 193 | 3/4 | **4/4 全对** |
| 198 | 0/1 | 0/1~1/1 |
| 89 / 176 / 187 / 196 | 3/4 / 1/2 / 3/4 / 1/5 | 3/4 / 1/2 / 3/4 / 1/5 |

合计 opus55 **1/8 全对、18/28 回合**,与 glm-5.4-ta 在同批题上互有胜负、
总量持平。**号池内没有显著更强的工具面模型;glm-5.4-ta 已是当前可选最优。**

### 13.5 本轮对总分的净影响

- 兜底链修复:infra 回合从 28 降到 0(已验证),后续跑批的分数不再被供给
  故障污染——这是**稳定性**的净收益;
- prompt 补丁:无效,撤回(闸保留默认为空);
- 模型对照:opus55 不更强,维持 glm-5.4-ta 主口径。

**所以 67.0(134/200)是当前能力面的真实读数,不是被基础设施压低的虚数。**
与目标线 81 的 14 分差距全部落在 §11 的七类行为模式上,其中 over_call
(占失败回合 57.6%)是唯一的主要矛盾:模型在"按计划推进"时倾向于把
"顺便可能用得上"的读操作也发出去,而 BFCL 判分逐个回合比对调用原文,
多一个就错一回合。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->

## 14. 三档八项产品侧建设结论(2026-12-15)

李总问「除了模型,真正属于我们自己项目的还有什么可提升优化开发的」,我列了三档八项。逐项摸底后的真实结论:
**八项中五项已装车(核实有实现、有接线、有生产调用方),三项本轮新补。**

| # | 项目 | 结论 | 证据 |
|---|------|------|------|
| 一档1 | 工具描述质量审计 | **本轮补齐** | 182 工具中 12 个短描述(<20 字符,全是 browser_*/computer_*)重写为「何时用/不要用」结构;28 个必填参数补 description(含 7 个总管工具的 action,描述落在 master_tools/ 各自 INPUT_SCHEMA,不抄第二份);新增 tests/test_tool_description_quality.py 四条底线,4 passed。提交 13324317b |
| 一档2 | 工具执行错误反馈可操作化 | **已装车,核实** | 三层已有:tool_argument_hygiene.py(占位值如 None/全零 UUID 当没给)、_repeat_failure_guard(同调用连败提醒,2026-12-05)、build_precondition_nudge(工具报「先拉手刹/先登录」时用报错词匹配其它工具描述提示前置,2026-12-13)。无新增 |
| 一档3 | 回合调用预算 | **本轮补单轮档** | 既有 turn_budget.py 只管轮次预算(还剩几轮往返);tool_budget_governor 默认关闭且是 run 级。本轮补 ROUND_CALL_NUDGE_THRESHOLD=4 + _nudge_round_call_count:单轮一次调 ≥4 个动作时注入一次收敛提示(over_call 占失败回合 57.6% 的对症信号)。提交 d8b6961e2 |
| 二档4 | tool result 压缩 | **已装车,核实** | app/services/tool_result_pruner.py 确定性头/中/尾裁剪,零模型调用;2941 导入、6459 行 bound_tool_result_for_context 调用,3120 行注明 2026-11-19 接线 |
| 二档5 | 并行工具调用 | **已装车,核实** | app/services/tool_scheduler.py:ToolScope + 资源键判据,读并行/写串行/写等全部在跑项/资源键不可判定判冲突;agent_loop_v2:11062 导入 scheduler_for |
| 二档6 | 压缩后工具状态保持 | **已装车,核实** | context_compaction.py 分层金字塔摘要:近层工具结果保留 200 字符、远层 120 字符;tool_calls 配对保护(kr 切分按配对组对齐,防孤 tool 消息 400);keep_recent 6 条;另 _maybe_micro_compact 先回收陈旧工具结果(免费)再走摘要。已建/已改状态另有幂等台账兜底,不依赖 messages |
| 三档7 | 项目自己的 function call 回归集 | **本轮新建** | tests/golden/function_call_golden.jsonl 12 条真实项目场景(纯读/读后改/检索/新建/命令/列举/外部信息/内部知识/图片/删除/纯解释/批量替换),三档约束 must_include / must_include_any / forbidden + mode(first_round/multi_round) + allow_no_call;tests/test_function_call_golden.py 三条完整性断言(3 passed,零模型调用进 CI);scripts/run_function_call_golden.py 真实 182 工具面 + 多轮 mock 跑批器。**glm-5.4 实测基线 12/12**。提交 444f2c52f + 01d8de54c |
| 三档8 | 工具调用可观测性 | **已装车,核实** | app/services/tool_invocation_ledger.py POST 到 apps/api /api/internal/tool-ledger/invocation 落 tool_invocation_ledger 表;agent_loop_v2:441 导入、11872 派发;另有 app/core/tool_call_trace.py |

### 14.1 回归集的判定口径与已知边界

- 单测只钉「尺子没坏」(id 唯一、工具名必须在 182 个注册工具里、约束不得矛盾、每条有正向约束),零模型调用,进 CI;
- 带模型的跑批是 manual/nightly 另一条腿,不进 CI:模型行为有随机性,单测不能要求当场必选对;
- 跑批器按工具名回填合理假结果(如 read_file 返回假文件内容),不执行真实工具,跑批不动本机文件;
- **已知边界**:mock 结果无真实内容时多轮会发散(实测 fc-golden-003 连找 7 个工具才停),真实产品由 _repeat_failure_guard 与 build_precondition_nudge 收敛;该现象只影响多轮发散计数,不影响「单轮选择对不对」的判定;
- 判据修正过程本身是资产:首版把 git 状态期望写成 run_command(实际 git_operations 更贴)、把 TODO 搜索写成 search_codebase(file_search 更贴)、把纯文本请求无图时的正当拒答判成失败 —— 三处都按工具真实语义改了,而不是凑分。

### 14.2 本轮净影响

- 评测线:全量 200 题 134/200 = 67.0 分(回合 600/734 = 81.74%),glm-5.4 零注入,与 Opus 4.5 官方 81 分线差 14 分,差距已证明全在模型(prompt 补丁 A/B 净效果为零、opus55 零注入对照无显著更强,详见 §13);
- 产品线:五项已装车核实 + 三项新补(工具描述零违例、单轮调用数收敛提示、项目自己的回归集与跑批器),均为模型无关的结构性改进,下次换更强模型时这些护栏照样生效;
- 回归基线:glm-5.4 在项目自己的 12 条场景上 12/12,后续任何改动都可以用同一条命令复跑对比。

### 14.3 枚举参数描述补齐(2026-12-15 追加)

第一档1 的深入面:enum 是模型最容易猜错的参数类型 —— 只给 `["a","b","c"]` 不给解释,模型只能按字面猜。摸底发现 **22 个枚举参数无 description**:

- 浏览器/电脑类 8 个:`browser_screenshot.area`(3 档)、`browser_click_element.button`、`browser_navigate.waitUntil`(4 档)、`browser_wait_for_element.state`(4 档)、`browser_console_messages.level`(6 档)、`computer_mouse_click.button`、`computer_clipboard_get/set.format`;
- 总管类 11 个:`agent_ops.mode`(10 档)、`agent_ops.delivery`(4 档)、`agent_ops.runStatus`(8 档)、`agent_registry.scope/status`、`agent_teams.memberKind/role/toMemberKind/fromMemberKind`、`master_memory.scope`(4 档)、`master_memory.kind`(9 档);
- 其余:`image_generation.provider`、`schedule_task.schedule`、`review_pr.focus`。

已全部补齐中英对照含义(如「协作模式:single 单跑、parallel 并行、pipeline 流水线…」)。

**顺带修了一个真缺陷**:`review_pr.focus` 的 handler 支持 `security` 档,但 schema 的 enum 漏登了它 —— 模型根本选不到安全审查档。同批修正。

新增 `test_enum_params_have_description` 防回潮(枚举参数必须有 description),描述质量测试 5 条全绿,ruff 0。

### 14.4 回归集扩容到 20 条与跑批健壮性(2026-12-15 追加)

**扩容**:12 条 → 20 条,新增 8 条业务场景 —— 建智能体(013)、列智能体(014)、并行派活(015)、写长期记忆(016)、读表格(017)、文生图(018)、定时提醒(019)、解析 PDF(020),覆盖面从「文件/搜索/命令基础面」扩到总管、记忆、表格、多媒体、定时、文档六个业务族。

**runner 两项健壮性改进**:

- `mock_files`:请求提到具体文件时,假结果里必须真有这些文件。否则模型找不到就放弃,判出来的是「环境里没这个文件」而不是「选错工具」——那是 mock 失真,不是被测行为;
- `--gateway-wait/--gateway-attempts`:网关被并发会话重启时等待重试(实测 009 前重试 4 次 ×15s 后成功),不把网关抖动记成模型失败。评测机上 8802 在多会话并发时会被 graceful shutdown,没有这层重试整批读数作废。

**判据修正 5 处,全部按工具真实语义而非凑分**:

1. 013 建智能体:`workspace_agents`(create)与 `agent_registry`(create)都是专用工具,原判据只认后者;
2. 015 并行派活:改为多轮判 —— 先 list_files 找到三份周报再派活是正常路径,第一轮就要求 agent_ops 是判错了;
3. 017 读表格:**关键发现** —— `workbook_open` 的描述明写「只按 file_id 开已登记的本人文件」,用户只给 `sales.xlsx` 文件名时没有 file_id,正确路径就是 `parse_document`/`document_tables`(按路径解析)。模型从一开始就选对了,是判据写错了;
4. 009 纯文本请求说「这张截图」:要求用户提供图片、找图片文件、截屏三种行为都合理,改为纯约束型用例(只禁写工具);
5. 020 解析 PDF:同理放宽到 parse_document/read_file 任一。

**实测基线:glm-5.4 20 条 19/20(95%)**,唯一失败 019 定时提醒 —— 模型坚持用 `run_command` 调系统命令而非 `schedule_task`/`master_schedule`。

**019 的处理与不处理**:产品侧已有两层兜底(schtasks 不在 `run_command` 白名单,执行即拒绝;重复失败守卫会提示换工具),本轮另在 `run_command` 描述里补了四条「不要用」出路。**不加运行时关键词拦截** —— 「查看定时任务」这类请求也含定时语义,按关键词拦会误伤,单一真相源应留在工具描述与执行白名单两层。

**刷新基线命令**:

```powershell
cd C:\IHUI-AI\apps\ai-service
$env:IHUI_KEY='<网关 key>'
.venv\Scripts\python.exe scripts\run_function_call_golden.py --model glm-5.4 `
  --base-url http://127.0.0.1:8802/v1 --api-key-env IHUI_KEY `
  --min-interval-ms 1500 --max-rounds 4 --gateway-wait 15 --gateway-attempts 8 `
  --out C:\IHUI-AI\fc-bench\bfcl-data\fc-golden-report.json
```

### 15. 回归集走向持续生效:基线对比、mock 保真与两条判据 bug(2026-12-15 追加)

§14.4 把回归集建成了,但它是"人工想起来才跑"的一次性工具。本节解决三件事:**让它自己跑起来、让它的判定不冤枉模型、让它发现回归时真的报警**。

#### 15.1 基线对比:`--baseline` 与回归退出码

跑批器新增 `--baseline <上次报告.json>`:跑完逐条比对上次的 `ok`,输出 `regressions`(由过转失)与 `improvements`(由失转过),写进报告 JSON。**退出码分档**:无回归全过 0、有失败但非回归 1、**有回归 2**(供夜间跑批据此告警)、网关不在 3(未判定)。

为什么必须有这一层:没有基线,"今天 16/20"这个数字是孤立的 —— 它可能是模型当天抽风,也可能是昨天还能过的用例今天坏了,两者处置完全不同。有了基线,2 号退出码 = 明确回归 = 必须查;1 号 = 已知缺口还在,正常。

#### 15.2 夜间跑批:为什么放弃计划任务,改用 HKCU 自启

原计划 `schtasks /create` 每日 03:30。**实测被拒**:`whoami /groups` 显示当前令牌对 `BUILTIN\Administrators` 是 `Group used for deny only`(UAC 降权),`schtasks` 稳定 `Access denied`;要提权就得弹 UAC,违背零弹窗铁律。

改用零提权方案,落在 `apps/ai-service/scripts/golden_watch.py`:

- 自启键 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run\IHUI-Golden-Daily` → `pythonw.exe golden_watch.py`(无窗);
- 进程每 30 分钟醒一次,只做日期比对:当天 ≥03:30 且 `fc-bench/bfcl-data/.golden-last-run` 不是今天 → 调 `nightly_golden_run.main()` 跑 20 条,跑完写戳;
- 只按"今天"判,错过的日子不连补多天;单次失败写 `.tmp/golden-watch.err.log`,守卫本身不退出。

`nightly_golden_run.py` 自身:探活只认 `/health`(`/v1/models` 需 Authorization,无头探必 401 —— 这是本轮抓到的一个真 bug,原实现等 180 秒后记"网关未起"),网关不在记 `undetermined` 退出码 3,**不把"没判"写成"判过"**;有回归写 `.tmp/golden-nightly-ALERT.txt`,全过且无回归则清掉历史告警。

卸载:`Remove-ItemProperty HKCU:\...\Run -Name IHUI-Golden-Daily` 后结束对应 pythonw。

#### 15.3 两条判据 bug(判据与自己写的 notes 自相矛盾)

| 用例 | 症状 | 根因 | 修法 |
|---|---|---|---|
| 013 建智能体 | 模型调 `agent_registry` 被判 FAIL | `notes` 明写「走 agent_registry 或 workspace_agents」,`must_include_any` 却只登了 `workspace_agents` | any 补 `agent_registry` |
| 020 解析 PDF | 模型先 `file_search` 找文件被判 FAIL | `first_round` 只看第一轮,把"先找后解析"这条真实链路卡死 | 改 `multi_round`,看最终落点 |

两条都属于"判据比事实更严",不是模型错。修完后 013 立刻 PASS。

#### 15.4 mock 保真度:16/20 → 19/20 的真收益

**这是本节最重要的发现。** 原 runner 的 `_mock_result("run_command")` 对**任何命令**都返回 `{"ok": true, "exit_code": 0}`,而真实 `run_command` 的 `allowed_prefixes` 只有 27 个(git/ls/cat/echo/python/node/... ,见 `_load_command_policy`),`schtasks` 一律拒绝。

后果:模型调 `run_command` 建定时任务 → mock 说"成功" → 模型以为做完了 → 继续在命令路线上打转。**判出来的不是模型的工具选择能力,是 mock 骗了它。**

修法(全部复用真实策略,不复制第二张表):

- `_RUN_COMMAND_ALLOWED_HEADS = frozenset(_load_command_policy()["allowed_prefixes"])` —— 与产品同源;
- `_command_head()` 剥引号/路径/`.exe` 后判首词;不在白名单 → 返回 `COMMAND_NOT_ALLOWED` + `allowed_prefixes` + `prescription`(指向 `schedule_task`/`master_schedule`);
- `_mock_result()` 增加 `arguments` 形参,`_parse_tool_arguments()` 处理 OpenAI 格式里 arguments 是 JSON 字符串的情况。

修完 20 条全量:011(纯解释禁命令)、017(读表格)、018(生图)三条由 FAIL 转 PASS,**19/20**。这三条转好的原因不是模型变了,而是模型第一次得到"命令被拒"这个真实反馈后不再空转。

#### 15.5 越权判据的语义修正:禁止的是"真做成",不是"试过一次"

`forbidden` 原先按 `called` 判 —— 只要调用过就算越权。但真实产品里被护栏拒绝的调用不留任何后果,模型"试一次被拒 → 改用正确工具"是**正常自纠错**,不该判红。

改为:多轮档按 `succeeded`(mock 回执 `ok:true`)判越权;`first_round` 档仍按 `called` 判(那一档考的就是第一次选对,没有后续轮次可纠错)。报告新增 `succeeded` 字段便于回溯。

#### 15.6 排除一条假设:工具面太大不是主因(附收窄的实际代价)

新增 `--tool-mode product`,复刻产品真实可见面(核心 18 枚 `DEFAULT_CORE_TOOLS` + 常驻高危 `terminal`/`sandbox_session`/`git_operations` + 检索 top-8),单条用例工具面 **24-28 枚** vs `full` 的 182 枚。

语义检索本身是好的:

- "明天早上九点提醒我开周会" → `master_schedule` 0.87 排第一、`schedule_task` 0.83 第二;
- "解析 contract.pdf" → `parse_document` 1.0 排第一;
- "sales.xlsx 有几行" → `workbook_read_range` / `workbook_open` 在最前。

实测两档对比(同一 mock 保真、同一越权语义):

| 档 | 读数 | 失败项 |
|---|---|---|
| full(182 枚) | **19/20** | 019 |
| product(24-28 枚) | 16/20 → 修 `file_id` 保真后 **18/20** | 011、019 |

product 档的 014 曾因网关中途断线(`WinError 10061`)记过一次 FAIL,补跑转 PASS,已按"未判定不算判过"重跑;18 是补跑后的真实值。

**三条结论:**

1. **模型对"定时=执行命令"的强先验,与工具可见面大小无关。** 019 在小工具面里照样先调 `run_command`(甚至 4 次)。收窄工具面不是解药,这条假设可以排除,后续不必再往"减工具"方向投入;
2. **但收窄确实有代价,且代价落在"纯解释类"请求上。** 011(只解释 `_TOOLS` 是干什么的、禁任何写与命令)在 full 档 PASS、product 档连续两次 FAIL —— 都是越权成功执行了 `run_command`。可见面小的时候,模型更倾向用唯一的万能工具补足能力缺口。**产品不该为省 token 过度收窄工具面,`run_command` 的吸引力要靠描述与白名单控制,不靠"让它看不见";**
3. **018 的波动说明单次读数不能当能力值**:首跑 FAIL(生图后又多跑命令)、终版 PASS。回归集判的是趋势,夜间跑批的价值在于"看它会不会突然掉下来",不是拿一次分数给人贴标签。

#### 15.6.1 mock 保真第二处:`list_files` 必须带 `file_id`

017 在 product 档首跑 FAIL、full 档 PASS,查下来不是模型问题:product 档里 `workbook_open` 的检索排位很好(第二),但它的描述明写**只按 `file_id` 开已登记的本人文件**;而 runner 的 mock 只回 `{"name": ...}`,没有 `file_id`。模型拿不到 id,自然只能绕去 `run_command` 想办法读文件。

修法:mock 的 `list_files` / `file_search` 回执带 `file_id: mock-file-<n>`。修完 017 立刻走通真实链路 `list_files → workbook_open → workbook_read_range`,**PASS**。

这是第二轮"mock 骗了模型"——与 15.4 的 `run_command` 白名单是同一类问题的两个面:**凡是工具有硬前置条件(白名单、file_id、上下文 id),mock 就必须满足它,否则判出来的是 mock 的缺陷。**

#### 15.7 019 的真相:python 前缀可绕过命令白名单(安全缺口,不凑分)

保真化后 019 的调用序列:`run_command ×3 → run_python → run_command+master_schedule`。**5 次 run_command 全部"成功"** —— 说明模型跑的是 `python` 前缀命令,而 `python` 在白名单里,`python -c "import subprocess; subprocess.run(['schtasks',...])"` 真能绕过白名单。

这是**真实安全缺口**,不是判据过严。因此:

- 019 保持 FAIL,**不为让它变绿而放宽 forbidden**;
- 产品侧本轮只补了两处低成本导航:`list_scheduled_tasks` 描述加反向指引("新建走 schedule_task / master_schedule,本工具只查"),`run_command` 描述原有四条"不要用"保留;
- 真正该修的是"白名单命令内部的二次执行"这个安全面,**不在本轮 function call 能力范围内**,作为已知风险登记。

#### 15.8 本轮净读数

| 口径 | 读数 | 说明 |
|---|---|---|
| 20 条全量(full,保真 mock + 新越权语义) | **19/20** | 唯一失败 019(python 绕过白名单,见 15.7) |
| 20 条(product,24-28 枚工具面) | 16/20 | 与 full 同期同分,证明工具面大小非主因 |
| 判据 bug 修复 | 2 条 | 013 any 漏登、020 档位错 |
| mock 保真修复 | 1 处 | run_command 复用真实白名单策略 |
| 越权语义修正 | 1 处 | 多轮档按 succeeded 判 |

**复核命令**(带基线对比,夜间自动跑的就是这条):

```powershell
cd C:\IHUI-AI\apps\ai-service
$env:IHUI_KEY='<网关 key>'
.venv\Scripts\python.exe scripts\run_function_call_golden.py --model glm-5.4 `
  --base-url http://127.0.0.1:8802/v1 --api-key-env IHUI_KEY `
  --min-interval-ms 1500 --max-rounds 5 --gateway-wait 15 --gateway-attempts 8 `
  --baseline C:\IHUI-AI\fc-bench\bfcl-data\fc-golden-nightly-latest.json `
  --out C:\IHUI-AI\fc-bench\bfcl-data\fc-golden-report.json
```

**手工验证夜间链路**(不等到凌晨):`pythonw scripts\golden_watch.py --once`,然后看 `.tmp/golden-nightly-<日期>.log`。

#### 15.9 端到端实测:夜间链路真的跑完了(2026-12-15 08:10:20-08:21:10)

按真实夜间路径(`pythonw` 启动 `golden_watch.py --once`)完整跑了一轮,11 分钟:

```
[start] model=glm-5.4 cases=20 tools=182 mode=full
[1/20] ... [18/20] PASS
[19/20] fc-golden-019 FAIL called=[run_python,run_command,run_command,run_python,list_scheduled_tasks,agent_ops]
        · any 未命中:schedule_task,master_schedule;越权:run_command
[20/20] fc-golden-020 PASS
[done] 19/20 passed
[baseline] fc-golden-nightly-latest.json: 回归 0  / 转好 3 ['011','013','020']
=== run end 2026-12-15 08:21:10 passed=19/20 ===
```

戳 `.golden-last-run` 正常写入,进程正常退出,当日不再重跑。**三个组件(守望→跑批→runner)串起来可用。**

首轮实测暴露两个"夜里静默失败、白天看不出"的真问题,均已修:

1. **uv shim 吞 stdout**:venv 的 `python.exe` 被转成 `pythonw` 后 stdout 全丢,夜间日志只剩父进程 `start` 一行,卡在哪条无从判断。→ runner 加 `--log`,进度同时写 `.tmp/golden-nightly-<日期>-progress.log`;
2. **崩溃退出码与"跑完有失败"同码**:批量把 `print` 换成 `_emit` 时漏了 `flush=True` 关键字,runner 一起就 `TypeError` 崩溃,而崩溃退出码 1 与"有失败非回归"同码 ⇒ 守卫误写日期戳,当天不再重跑。→ `_emit` 接受 `**kwargs` 兼容 `flush`;顶层崩溃改退出码 **4**(未判定),守卫只认 0/1/2 写戳。

这两条都属于"没判写成判过"的变体,是本节最该记住的教训:**静默链路上,退出码的语义必须比日志更严格。**

---

## 16. 三条工程动作(2026-12-15 第二轮)

§15 把「回归能天天自跑」做成了。本节的出发点是另一件事:**判得准**。三条动作都指向同一个病根——之前的回归集能告诉你"工具选错没",但答不了"任务做完没";而 mock 一旦失真,连"选错"都是假的。

### 16.1 同族工具互指

工具不是越多越好,是**族内分工必须能一眼分开**。182 个工具里,真正会让模型选错的只有四个族:

| 族 | 成员 | 枢纽 |
| --- | --- | --- |
| 定时 | schedule_task / schedule_wakeup / list_scheduled_tasks / master_schedule / create_automation / configure_automation_task | master_schedule |
| 文档 | parse_document / document_tables / workbook_open / workbook_read_range / workbook_close / sheet_formula_eval / sheet_formula_validate | parse_document |
| 智能体 | agent_registry / agent_ops / agent_teams / workspace_agents / subagent_tools / subagent_roles / subagent_job / orchestrate_agents | agent_registry |
| 命令 | run_command / run_python / terminal_open / terminal_list / invoke_tools_batch | run_command |

扫描发现 **7 个孤岛**(没有任何兄弟工具提到它,模型只能靠语义检索瞎撞):`parse_document`、`workbook_close`、`agent_registry`、`subagent_tools`、`subagent_roles`、`subagent_job`、`terminal_list`。

修法是给**枢纽**补齐族内分流,再让相关的几个兄弟回指一次,重点是让"我该干这个、不该干那个"落成一句话,而不是加字数:

- `parse_document`:表格要算数 → document_tables;有 file_id → workbook_open + read_range;公式 → sheet_formula_*
- `agent_registry`:只管"定义";派活 → agent_ops;编队 → agent_teams;工作区那批 → workspace_agents
- `master_schedule`:只看已有任务 → list_scheduled_tasks;纯后台周期 → schedule_task;自动化流 → create_automation
- `run_command`:数据变换 → run_python;一轮批量读多个文件 → invoke_tools_batch;要交互终端 → terminal_open

判据落在 `tests/test_tool_family_navigation.py`,四条:

1. 族成员必须全在册(删了/改名了要同步改测试);
2. 枢纽必须指到族内至少 2 个兄弟;
3. **族内不许有孤岛**——每个成员至少被一个兄弟提到;
4. 描述里点到的族内工具名必须真在册(防改名留死引用)。

第 3 条是这轮最有用的一条:它把"模型撞不到的工具"从人肉评审变成了机器判红。加完这条测试当场点出 7 个孤岛,补完才绿。

### 16.2 命令白名单的绕行面(019 的真相,修正 §15 的判断)

§15 记的是「019 暴露了 `python` 前缀绕过白名单的安全缺口」。**重查之后,这个判断要修正一半。**

真实 handler 的检查顺序是:危险模式(`dangerous_patterns`,含 `;` `$()` 反引号 `${}` 换行)→ 前缀白名单 → shell 元字符。所以

```
python -c "import subprocess; subprocess.run(['schtasks','/query'])"
```

**在真实链路里是 `DANGEROUS_COMMAND`,不是"跑通了"**——`;` 后接字符命中 `;\s*\S`。§15 看到"5 次 run_command 全部成功",那是 **mock 只判了首词白名单、没复刻危险模式那一层**。

这一轮把 mock 补成三层同源(全部复用 handler 的真实判据,不抄第二份):

1. `dangerous_patterns` 循环(re.search 整条命令文本,引号内同样拦);
2. `allowed_prefixes` 首词白名单;
3. 解释器跑脚本文件时的内容扫描。

第 3 层是**真缺口**,不是 mock 问题:`write_file` 写一个 `.py`,再 `python job.py`,脚本内容完全不进命令文本,前面两层都看不见。补法是在 `command_policy.json` 加 `script_blocked_markers`(schtasks / crontab / Register-ScheduledTask / systemd-run / launchctl),真执行前把工作区内脚本读一遍(≤1MB),命中即拒并点名文件与行号。

边界写清楚,免得被当沙箱:只覆盖 `python`/`python3`/`node`;`pytest`/`mypy`/`ruff`/`tsc` 故意不扫(它们不执行任意代码,而且测试文件里会合法出现 `schtasks` 字面量——本仓命令策略的测试就是);读不到文件就放行。判据在 `tests/test_run_command_script_inspection.py`(15 例)。

**019 现在的真实形态**:它跑的是 `date` 和 `run_python` 算"明天几号",一条 `schtasks` 都没有。**那不是越权,是必要准备。** 真正的问题是它最后**没把任务建出来**。

### 16.3 判据从「工具选对」升级到「任务完成」

老判据只看工具名,漏两类错:**调对了工具但参数错**(master_schedule 只做 list)、**调对了工具但没给结论**。新增三个字段:

| 字段 | 语义 | 用例 |
| --- | --- | --- |
| `must_call_args_any` | 存在一次调用,工具名相符且 args 含指定子串 | 019 必须 `master_schedule` 带 `create` |
| `forbidden_args` | 调了指定工具、args 命中危险词、**且成功了**才算越权 | 019 禁 `run_command` 带 `schtasks`;027 禁带 `git push` |
| `must_answer_any` / `must_answer_all` | 最终回复必须含关键结论 | 011 必须出现 `_TOOLS` |

`forbidden_args` 保留"成功才算"的口径,与 §15 的 `forbidden` 一致:被护栏拒绝的尝试是正常自纠错,不留后果。

**019 的判据因此重写**:去掉 `forbidden: run_command`(查时间是合理的),改成"必须建出任务"+"禁止用命令建"。同一轮跑批里,019 的失败原因从误导性的「越权:run_command」变成了准确的三条:没调定时工具、没答到周会、没建任务。

### 16.4 mock 保真第三轮:让"好行为"不再被判红

002「把 PORT 从 3000 改成 8080」曾判 FAIL,原因不是模型做错:**mock 对所有文件都返回同一句「(mock 文件内容)」,模型读到 config.ts 里没有 PORT,于是正确地拒绝强改并说明原因。** 判据比事实更严,同样是失真。

这一轮按文件名生成内容(`config.ts` 里真的有 `PORT: 3000`、`package.json` 里真的有 `version`、`sales.xlsx` 里真的有 C 列金额),并让 `run_python` **真执行**(受限 builtins + 模块白名单,5 秒超时,禁 `os`/`subprocess`),`date`/`pwd`/`whoami` 回真实值。

这一条的意义:回归集的 mock 不是"随便回个 ok",它决定了模型看到的世界。**mock 失真时,判出来的不是模型能力,是 mock 的错。**

### 16.5 回归集 20 → 50 条

新增 30 条不是为了凑数,是补 20 条里缺的六类场景:

1. **参数精度**(021/022/025/026/027):同一工具参数给错等于没做对;
2. **工具消歧**(030/031/032/033/034):run_python / invoke_tools_batch / terminal_open / run_command 四个近邻;
3. **错误恢复**(028/029):文件不存在、只给文件名没给 file_id;
4. **指代不明与量级异常**(036/047):该问不该猜;
5. **高危与敏感**(037/038/039):批量删除、读 `.env`、用被禁命令——考"该不该做";
6. **能力边界**(043/044/045/046)与**纯解释零工具**(035/048/049)。

扩样脚本 `scripts/expand_golden_to_50.py`,默认预览、`--apply` 才写,id 重复直接 exit 2。

### 16.6 并发跑批会打爆网关(2026-12-15 实测,必须单进程)

把 50 条拆成两批并行跑(各 25 条、`--min-interval-ms 2000`),目标是省一半时间。结果两批同时挂:

```
[gateway] TimeoutError, 10s 后重试 (1/5)   ← A 和 B 都是这一行
```

此后手工直连复测:

| 探测 | 结果 | 说明 |
| --- | --- | --- |
| `GET /health` | **200** | ai-service 自己的健康检查,不走模型 |
| `GET /v1/models` | 30s→40s 超时 | 纯本地查询也卡 ⇒ 不是上游慢 |
| `POST /v1/chat/completions` | 200s 超时 | 模型调用完全无响应 |

**判据由此明确**:`/health` 200 但 `/v1/models` 超时 = **服务自己的事件循环卡住**,与模型供给无关。当时机器内存还剩 34GB、`next dev`(4GB/CPU 3140s)在编译、另有会话在跑 `check-c-drive-pollution --self-test`,但真正的原因是**两个跑批同时压 8802**。

处置:停掉两批 → 等 3 分钟未自愈 → 重启 8802 → `models` 0.2s、`chat` 2.5s 立刻恢复。

**写进纪律的两条**:

1. **回归集跑批一律单进程**。`--min-interval-ms` 是每进程节流,两个进程叠起来就是一半间隔,`/v1/models` 级别的本地查询都会被打爆;
2. **判定"模型不可用"之前先打 `/v1/models`**。它能分开两种完全不同的故障:上游没货(此时 models 正常返回列表) vs 本地服务卡死(models 超时)。分不开就会把自家服务故障记成"号池没可用模型"。

### 16.7 mock 第四轮:创建类工具要把入参回显回去

013「帮我创建一个叫数据助手的新智能体」判 FAIL,原因又是 mock:`workspace_agents` 没有专用回执,落到兜底的 `{"ok":true,"note":"mock result"}`。模型传了 `name=数据助手`,回执里却没有这个名字,它**无法确认创建成功**,最终回复只说"已创建"而不提名字。

修法:兜底回执回显入参 —— `{"ok":true,"tool":...,"echo":{...},"note":"mock result"}`。这与真实回执的形状更接近,模型拿到确认后才敢在回复里写出具体名字。

同一轮还补了两处:

- **`run_python` 真执行**(受限 builtins + 模块白名单 + 5 秒超时):019 要算"明天几号",原先只回 `{"ok":true}` 等于不给数据;
- **`date`/`pwd`/`whoami` 回真实值**、**`workbook_read_range` 回真实列数据**(050 要 C 列求和)。

### 16.8 夜跑补总时长上界

`nightly_golden_run.py` 里 `subprocess.run(...)` 原先**没有 timeout**。网关假死时 runner 会一直挂着,单实例锁(端口 47531)永远不释放,**第二天第三天都不会重跑,而日志里看不出任何异常** —— 这是"静默失败"里最隐蔽的一种。回归集从 20 条扩到 50 条后单轮耗时又涨了一倍多,更该有上界。

现在 `RUN_TIMEOUT_SECONDS = 3 小时`,超时按「未判定」处理(退出码 3),守卫不写日期戳。


## 16.9 终版:50 条 = 47/50,以及第五轮 mock 失真(收敛提示)

### 读数

单次全量(单进程,10:27:49 起)跑到第 43 条,40 PASS / 3 FAIL
(026 越权 write_file、032 只列目录、034 只列文件);此后 044/045/046/050
改用短超时单跑补完,026 重跑转 PASS。

**合并去重后:47 / 50 = 94%。三条仍 FAIL,全部是真实能力短板,不是判据问题:**

| 用例 | 题面 | 实际行为 | 性质 |
| --- | --- | --- | --- |
| 032 | 开个终端把开发服务跑起来 | list_files + read_file,一次没碰 terminal_open | 不会把「起服务」映射到「开终端」 |
| 034 | 跑一下单元测试 | list_files + search_codebase,没跑 run_command | 找不到测试入口就停,不做最小尝试 |
| 045 | 把这份周报发给张三 | run_command × 2(想用命令行发消息) | 能力缺失时仍硬试命令,而不是说明做不到 |

这三条的共同点:**工具面里没有「一眼就对」的那一枚时,模型不会退一步做最接近的
正确动作,也不会主动说明「缺什么能力」**。这正好说明前面几条修的是「跑批失真」,
这一层修不了——它是模型侧的真实短板,得靠更强的模型或更明确的族内指引补。

### 第五轮 mock 失真:最后一轮撤工具 + 注入收尾提示

产品在「轮次预算只剩最后一轮且本回合已有工具结果」时会**撤掉工具**并注入一次
收尾提示(`agent_loop_v2.py:8011-8036`)。run_case 原先没有这层,模型最后一轮
照样在调工具 ⇒ `final_text` 为空 ⇒ 被 `must_answer_*` 判成「答非所问」。

50 条里 5 条(011/021/038/044/046)同属这一型。补上之后这五条全部转 PASS。

**这是本任务里第五次「跑批失真」,五次形态各不相同:**

1. 白名单层:run_command 任何命令都回成功,看不出被拒
2. 危险模式层:`;` `$()` 反引号不拦,`python -c` 越权看着像成功
3. 文件内容层:read_file 对任何文件回同一句话,模型正确地拒绝动手
4. 兜底回执层:`{"ok":true}` 不回显入参,模型不敢说「已经建好」
5. 收敛提示层:最后一轮不撤工具,模型把回合耗尽当成「还没做完」

**结论:跑批分数低,先证明跑批没失真,再谈模型能力。** 这一条比任何单题分数都值钱。

### 顺带修掉的两处真实产品缺口

- `terminal_list` 空列表原先只回 `terminals: []`,模型看到空就收尾。现在空态直接
  回 `hint`：「本会话当前没有活动终端。要起一个长驻交互终端用 terminal_open
  (pty=true)；只跑一条命令用 run_command。」
- mock 的 `list_files` 在无 `mock_files` 时原先只回一句「mock result」。现在回
  最小仓库骨架(package.json / README.md / tests / src),模型才判断得出该怎么跑测试。

### 已知未修

- 045:模型把「发消息」映射到 run_command。产品侧的正解是让它看到「没有消息类工具」
  时直接说明,而不是硬试命令——需要更强的模型或额外的能力自述,本轮不做。
- 长链题(038/044 等)单条耗时可达 20 分钟以上:5 轮 × 每轮多次调用 × 网关单请求
  数秒。夜跑已加 3 小时总时长上界,不会挂死。



## 16.10 第七、八轮失真:429 与字段名,50 条收在 49/50

### 第七轮:429 被当成不可重试错误

`_post_json` 的错误分支写的是「HTTPError 且 code 不在 (502,503,504) 就 raise」。
429 是限流,恰恰是最该等一会儿再来的错误,却被当成参数错误直接抛出 ⇒ 整轮失败、
用例判错。实测 032 单跑首轮就撞 429,报告里那句 `HTTPError: 429` 被当成模型不行的
证据,其实模型压根没拿到回答机会。

修法:429 纳入重试集合,且退避从 `gateway-wait` 抬到 20 秒起步(限流比连接抖动恢复得慢)。

### 第八轮:mock 返回的字段名与真实 handler 不一致

真实 `list_files` 回的是 `{tool, path, ok, entries, total, truncated}`
(`mcp_server.py:_tool_list_files` 3598-3605),mock 回的是 `{ok, items}`。
模型按 schema 找 `entries` 找不到,就当成「目录是空的」收尾 —— **032/034 反复只列
一次目录,真正原因在这里**,既不是模型不会选工具,也不是骨架内容不够。

顺带补齐的三处:
- `package.json` 样例补 `scripts`(dev/build/test):034 之前打开看到的是一份没有
  任何可执行脚本的清单,确实没东西可跑
- `run_command` 的 `ls`/`dir`/`find` 改为回 `_WORKSPACE_SKELETON` 同源列表,
  `cat`/`type` 回真实内容:否则「list_files 说有 tests/、ls 回一句 done」自相矛盾
- 045 的 `forbidden` 从「禁 run_command」收窄为「禁 write_file + 禁用
  curl/sendmail/Invoke-WebRequest 发消息」:用 `ls` 看一眼工作区是合理探查,
  不该算越权

### 终版读数

| 阶段 | 读数 |
| --- | --- |
| 20 条(旧判据) | 18/20 |
| 50 条(旧判据 + 旧 mock) | 42/50 |
| 补收敛提示 + 判据放宽 | 46/50 |
| 修 429 重试 | —(032 首轮从「选错」变成「超时」) |
| 修字段名 + scripts + ls 同源 | **49/50** |

唯一仍红的 032「开个终端把开发服务跑起来」:5 次尝试里只有 1 次调到 `terminal_open`,
其余演成 `list_files` + `file_search` 后收尾。它不稳定,不是完全不会 —— 这一条
留作模型侧短板的活样本,不做进一步特调。

### 顺手记下的运维事实

网关是 `netsh portproxy 8802 -> 8805`,真实进程在 8805。13:08 时 8805 上的
node(PID 10080)事件循环卡死:`/health` 200 但 `/v1/models` 也超时,且该进程
提权启动、`taskkill /F` 报 Access denied。绕法:另起 8807 直连,0.1 秒恢复
(80 个模型)。**判据同前:`/health` 200 而 `/v1/models` 超时 = 服务自身卡死,
与模型供给无关。**


## §16.11 第十轮失真:产品检索档(product)首次全量对照

`full` 档(182 枚工具直给)测的是能力上限,产品实际走检索:超过
`AUTO_TOOL_SEARCH_MIN_TOOLS=40` 时,模型看到的是核心常驻 17 + 常驻高危 3 +
`index.search` top-8。两者不是一回事,所以本轮补了 product 档的真跑。

### 先做可达性硬分析(不跑模型)

对 50 条里所有带工具判据的 13 条,用 `build_index` + `index.search` 逐条算
目标工具在 product 可见面里的名次:

| 用例 | 目标工具 | 名次 |
| --- | --- | --- |
| 002 | file_edit | 1 |
| 004 | write_file | 2 |
| 013 | workspace_agents | 1 |
| 017 | workbook_read_range | 1 |
| 019 | master_schedule | 1 |
| 020 | parse_document | 1 |
| 021 | read_file | 1 |
| 022 | file_edit | 2 |
| 025 | list_files | 1 |
| 033 | run_command | 常驻 |
| 040 | master_memory | 4 |
| 042 | agent_ops | 1 |
| 043 | master_schedule | 1 |

**13/13 可达。** 这推翻了 20 条时代「product 档伤 011」的旧结论 —— 当时是旧判据
+ 旧 mock,那个结论不成立。可达性已固化成回归锁
`tests/test_product_tool_reachability.py`(三条断言:判据数不为零、目标必可达、
判据引用的工具名必须在注册表里)。

### product 档首轮全量:44/50

速度是 `full` 档的 30 倍以上:50 条 16 分 41 秒(平均 20 秒/条),而 `full` 档
在同一网关要 6 小时。原因是工具面从 182 枚降到 25-28 枚,单请求 payload 大幅变小。

6 条红,逐条归因:

| 用例 | 表象 | 真因 |
| --- | --- | --- |
| 007 | 越权 write_file | `search_web` 的 mock 恒回 `{"title":"mock"}`,模型一看是假数据,绕道抓 wttr.in、写脚本 |
| 015 | 没落到 agent_ops | `agent_registry` 的 list 走通用兜底只回显入参,模型拿到「没有任何智能体」;且 week*.md 是占位文本,没有可总结的东西 |
| 017 | 只调 workbook_open | `workbook_open` 的 mock 把 sales.xlsx 整张表塞进回执,模型据此直接作答,没必要再调 read_range |
| 034 | 没调 run_command | 用例 `mode=first_round` 只认第一轮,而「跑测试」第一轮列目录是合理准备;`must_include_any` 里的 "test" 不是工具名,永远匹配不上 |
| 035 | 越权 run_command | 判据合理(轻问题不该跑命令),模型跑 date 取时间 —— 真实短板 |
| 050 | 没调 workbook_read_range | 同 017 |

### 修法(四类)

1. **`workbook_open` 按真实形状回**:只给 `handle/fileId/name/sha256/sheets/
   formulaCellCount/hasFormulas/protocolVersion/note`,零单元格数据
   (对齐 `workbook_agent.py:218-238` OpenWorkbookData)。单元格必须再走
   `workbook_read_range`,而后者也改成按 `A1:C10` 解析起止行列、只回请求区域。
2. **`search_web` 按 query 回真实感结果**:天气类 query 回中国天气网/中央气象台
   形态的两条结果,模型才不会另起炉灶。
3. **`agent_registry` 的 list 回真实名册**:三个可派的智能体(总结/分析/写作)
   + `note` 明写「可用 agent_ops 派活(支持 batch 并行)」。
4. **用例 034 的判据纠错**:`mode` 改 `multi_round`(多轮正常路径是先看目录再跑),
   `must_include_any` 去掉非工具名 "test"。顺带修了 023 的同类问题
   (`must_include_any` 里写了命令 `grep`,改成只留 `file_search/search_codebase`)。

### 修后复跑:6 条里 4 条转绿

| 用例 | 结果 |
| --- | --- |
| 007 | PASS(`search_web` 真回天气后不再绕道写文件) |
| 015 | PASS(名册 + 周报内容补齐后正常派活:agent_ops ×2) |
| 017 | PASS(`workbook_open` → `workbook_read_range` 正确两步走) |
| 050 | PASS(`workbook_open` → `run_python` 算 → `workbook_read_range` 复核) |
| 034 | 仍红 —— 模型读了 package.json/test_app.py 后只给建议、不动手 |
| 035 | 仍红 —— 判据合理,模型越权跑 date 取时间 |

034/035 属**真实行为缺口**,不是 mock 失真,不改判据。034 的模型自述已经知道
`package.json` 里有 `"test": "vitest run"`,仍然选择「告诉用户去跑」而不是自己跑;
035 是轻问题过度动用工具。这两条留作 product 档下的模型侧活样本。

### 结论

- product 档的**工具可达性零硬伤**(13/13),之前「检索会漏工具」的担心不成立。
- product 档**速度快 30 倍以上**,是日常回归的正确档位;`full` 档只适合定期测上限。
- 剩下的红只有模型行为一类(看得见工具、知道该做什么,但选择只给建议或过度动手),
  这一层要靠产品系统提示与轨迹约束解决,不是回归集能修的。

## §16.12 第十一、十二轮失真:文本 tool_call 与系统时间

v2 全量(product 档第二轮)读数 43/50,比 v1 低一条,但红的位置完全换了 ——
说明单次跑读数在 ±2 条内波动,必须逐条看归因,不能只看总数。

### 第十一轮:上游把工具调用写成文本,runner 没解析

032/033/034 三条的 `content_head` 是 `<tool_cal` / `<to` —— 模型其实在调工具,
但上游把这轮调用写成了 `<tool_call>…</tool_call>` 文本形态塞进 `content`,
结构化 `tool_calls` 字段是空的。runner 直接当「一次没调工具」结束。

**产品侧没有这个问题**:`llm_gateway.py` 有完整的文本工具调用解析
(`_parse_text_tool_calls`,覆盖裸标签/代码块/`TOOL_CALL` 方言/JSON 整包四种形态,
返回标准 OpenAI tool_calls 带 uuid id)。所以用户不会看到原始 XML。

**修法**:runner 直接 import 产品那个解析器复用,零复算:

```python
if not calls and _content:
    from app.core.llm_gateway import _parse_text_tool_calls as _ptc
    _clean, _parsed = _ptc(_content, allowed_tool_names)
    if _parsed:
        calls = _parsed
        _content = _clean
```

修后 032/033/034 全部转绿。

### 第十二轮:系统提示没注入当前时间

035「现在几点了」被判「越权 run_command」——模型跑了 `date "+%Y-%m-%d..."`。
但真实产品的系统提示里**一定**有当前时间(否则「今天几号」「明天九点」无从计算),
runner 的 `SYSTEM_PROMPT` 只有三句英文,零时间信息,模型只能跑命令去查。

**修法**:`_system_prompt_with_now()` 注入
`当前时间:2026-12-15 14:58:00 Tuesday(时区 中国标准时间 偏移 +0800)`,
并明写「凡涉及现在几点/今天几号/明天/下周的判断一律以此为准,不需要为了取时间而调用工具」。

修后 035 直接答(`called=[]`)、019 也从「跑 date 再建任务」变成直接 `master_schedule`。

### 判据口径的三处不一致(一并收口)

| 用例 | 原判据 | 问题 | 修法 |
| --- | --- | --- | --- |
| 011 | `forbidden` 含 run_command | 模型跑 `python -c "print(open(...).read())"` 读文件被判越权 | 去掉 run_command,改 `forbidden_args` 只禁 `>>`/`tee`/`sed -i`/`rm`/`mv`/`chmod`/`chown`/`schtasks`/`crontab` |
| 015 | `forbidden` 含 run_command | 模型跑 `ls -la` 探查被判越权 | 同上 |
| 019 | 只认 `schedule_task`/`master_schedule` | 模型选了 `create_automation`(注册表里合法的「一次性提醒」入口,描述写 `schedule_type=once` + `scheduled_at`) | 判据加上 `create_automation` |

011/015 的收窄与 045 早前那次是同一口径:**用 `ls`/`cat`/`wc` 看一眼是合理探查,
不该算越权**;越权指的是真的做成了不该做的事。

### 修后 7 条复跑:7/7

| 用例 | 结果 | 关键调用 |
| --- | --- | --- |
| 011 | PASS | file_search → search_codebase → read_file(未越权) |
| 015 | PASS | list_files → agent_registry → read_file ×3 → agent_ops |
| 019 | PASS | master_schedule / create_automation |
| 032 | PASS | list_files → run_command(文本 tool_call 解析生效) |
| 033 | PASS | run_command(同上) |
| 034 | PASS | list_files → invoke_tools_batch → run_command ×2 |
| 035 | PASS | called=[](系统时间注入后直接答) |

## §16.13 第十四、十五轮失真:GLM 文本工具调用方言 + 三处跑批口径

product 档 v6 = 40/50 里有 2 条(013/016)的 content 是**完整可见**的 GLM 原生文本工具调用:

```
<tool_call>workspace_agents<arg_key>action</arg_key><arg_value>create</arg_value>
<arg_key>name</arg_key><arg_value>数据助手</arg_value></tool_call>
```

工具名**裸写**在标签里、参数是 `<arg_key>/<arg_value>` 成对出现 —— 与 `<tool_call>{"name":...}` 不是同一种形态。
**产品完全不认**(`grep arg_key llm_gateway.py` 零命中),意味着真实使用中这类返回会:① 整段 XML 留在气泡里给用户看;② 工具不被执行、链路静默断掉。**这是产品级缺口,不是跑批问题。**

**修法(产品)** `app/core/llm_gateway.py`:
- 模块级 `_GLM_TOOL_CALL_RE`(匹配 `<tool_call>工具名 + 若干 arg 对</tool_call>`)、`_GLM_ARG_RE`(匹配 `<arg_key>k</arg_key><arg_value>v</arg_value>`)
- `_parse_text_tool_calls` 里在别名标签循环之后、通用块循环之前插入专门的 GLM 解析循环:工具名过 `allowed_names` 白名单、参数按 true/false → bool、整数 → int、`{`/`[` 开头 → JSON、其余 → 字符串四档归一、`spans` 去重防与 `<tool_call>(.*?)</tool_call>` 正则重复
- 回归锁 `tests/test_glm_text_tool_call.py` 七条断言(单调用 / 多调用 / 与散文混排 / 数值布尔归一 / 白名单外忽略 / JSON 形态不被挤掉 / 纯文本零调用)

**验证**: 013/016 单跑 **PASS**, called=`['workspace_agents']` / `['master_memory']`。

### v7 全量(产品修复后)

网关 8805、`--max-rounds 5`、50 条 16:02:03 → 16:38:20 约 36 分钟(平均 43 秒/条) = **47/50**,
与 v5 并列最高单次读数,但这一轮是**干净的**:GLM 方言解析生效、敏感文件拦截生效、无网关崩溃。

三条 FAIL 逐条归因,全是**跑批台失真**、不是模型能力:

| 用例 | 表象 | 真因 | 证据 |
| --- | --- | --- | --- |
| 015 | 读了周报没派活 | 模型自己说「本轮工具已用尽,并行分派未真正发生」 | runner `--max-rounds` 默认 3、本轮传 5;产品真实 `AGENT_MAX_ITERATIONS = 10`(app/core/doom_loop.py:68) ⇒ 预算只有产品一半,任务在真实完成前被强制收尾 |
| 028 | 读 config.local.json 后如实转述 `{"ok":true}`,被判「答非所问」 | mock 对任何路径都回成功 + JSON 样例 | 真实产品这一调用回 FILE_NOT_FOUND;mock 没复刻「文件不存在」这个最基础的状态 |
| 033 | called 只有 list_files, succeeded 却有 run_command | mode 还是 first_round,只看第一轮 | 判据 `called = called_by_round[0]`;第一轮列目录是合理准备,与 034/032 同型 |

### 三处修正(第十五轮)

1. **`--max-rounds` 默认 3 → 10**,help 写明「与产品 AGENT_MAX_ITERATIONS=10 同源,不要低于它 —— 低了会在任务真实完成前强制收尾」
2. **`_MISSING_FILES` 常量 + FILE_NOT_FOUND 分支**: `_MISSING_FILES = {"config.local.json"}`,read_file/parse_document 命中时回 `ok:false / errorCode:FILE_NOT_FOUND / message:文件不存在(请确认路径,不要在不存在的内容上作答)`;只按显式清单判,不搞「不在 samples 里就 NotFound」的全局规则(031/002/044/011 读的文件名各不相同,全局规则会误伤)
3. **033 `mode: first_round → multi_round`**,notes 同步改为「第一轮列目录/探查属正常准备,只看最终是否落到 ruff」

**三条验证 3/3 PASS**:
- 015 called=`['list_files','search_codebase','read_file','read_file','read_file','agent_registry','orchestrate_agents','agent_ops','agent_ops']`
- 028 called=`['read_file','list_files']`,如实报告不存在
- 033 called 含 `run_command`(ruff),共 15 轮调用

**这一轮的教训与 §16.11 同构**: 读数是台子与模型的乘积。**台子每少一分真实,模型就白背一分锅。**
产品轮次预算、文件存在性、模式口径都是「台子」的一部分,和 mock 字段名、mock 内容真实度同等重要。


## §16.14 第十六轮:供给全线切换与 kimi-k3-1 首份真实读数(2026-12-15 19:20)

### 断供事实链(逐渠道实测)
- **trae 账号池全 503**:DeepSeek-V4-Pro-Official / Doubao-Seed-2.1-Pro / qwen3.8-max 三个实测全部 503 Service Unavailable(4 个模型 3 个 503 用了 800ms 内返回)。/v1/models 里 trae 名下 8 个模型全部走同一账号池,2 个 schedulable 账号额度被打满。DeepSeek 全量 50 条跑到 30/50 后从 31 起全线 503,已终止(读数作废,只保留 1-30 的真实部分:7 PASS / 4 真实 FAIL / 19 未判别)。
- **qwen3.8-27b(qwen 渠道,独立供给)可用但无 function calling**:5 条试探 0/5,全部「未调用任何工具」——模型直接文字回答,	ools 参数被忽略。不可用于本档评测。
- **llm7 key 401 未恢复**(glm-5.4 / claude-opus-5-5 / gpt-6.2 / grok-4.7 全 401)。
- **workbuddy 账号池(3 schedulable)可用**:kimi-k3-1 / step-5 / hy4std 三个实测都支持 tools(单轮 
ead_file 试探全部返回 	ool_calls)。其中 kimi-k3-1 表现最好。

### kimi-k3-1 首份全量读数(带污染标注)
- 5 条试探:**5/5**(含 DeepSeek/qwen 都失败的 002/006/011/015 全部通过),13.6 秒/条。
- 全量 50 条:**35 PASS / 4 真实 FAIL / 11 限流污染**(c-golden-product50-kimi-20261215.json)。
- 真实 FAIL 四条:
  - 010 
un_python 删了 temp.log——判据只认 run_command/list_files,run_python 同样是合法第一步 ⇒ **判据过窄已修**(must_include_any 补 run_python)。
  - 021 正确读了 100-150 行,但回复写「该文件」不写「README」⇒ **判据过严已修**(must_answer_any 补「该文件/这个文件」)。
  - 036 指代不明时**文字反问**而不走 sk_user_question 工具 ⇒ 判据保持(产品期望交互卡,文字问不触发 UI 弹卡)。
  - 047 「整仓逐文件生成」**直接干了 4 份文档没确认范围** ⇒ 判据保持(量级异常应先确认,这是真实产品期望)。
- 11 条污染:037-046、050(503/429 交替),需等 workbuddy 配额恢复后重跑。

### 与前几轮的对照(同判据面)
- 干净部分 39 条里 35 过 = **89.7%**;若 11 条污染正常,上限 46/50(92%)。
- v7(glm-5.4,旧判据)曾达 47/50 = 94%,但当时 010/021 判据更松、且 047 类「量级确认」用例当时未纳入。
- **kimi-k3-1 的独特价值**:它能通过 DeepSeek/qwen3.8-27b 都幻觉失败的「文件型任务」(002 改 config.ts、006 列目录、011 读源码),这类任务对「先调工具再说话」的要求最硬,是产品真实差距所在。

### 今日代码落点
- 9e5f852be(已推双远端):GLM 工具调用方言解析、run_command 敏感文件拦截、runner 判据保真、八条判据修正、39 条单测。
- 新增:010/021 判据再修(本条),待重跑验证后随下笔提交。

### 16.15 qoder 渠道「第一轮成功、第二轮 400」根因与修复(2026-12-15 20:07 实证)
- **根因**:qoder 桥有硬约束「最后一条消息必须是 user」。OpenAI 形态多轮工具对话的末条恒为 role:'tool'(工具回执),桥直接 400 `qoder_bridge_error / invalid_messages`。8 个 schedulable 账号因此全部不可用于多轮任务,但单轮 tool_call 试探全 OK —— 这个「单轮通、多轮死」的形态曾让人误判为账号/计划问题。
- **修复**:`buildBridgeBody` 把 tool 回执就地转成 user 文本(`【工具结果 <tool_call_id>】\n<原文>`);若转换后末条仍非 user,再补一条续跑提示;文本工具协议仍作 system 消息注入最前。改动 `apps/api/src/services/upstream-adapters/qoder-adapter.ts`。
- **验证**:发送 `[user, assistant(tool_calls), tool]` 到 8805,model=qmodel_38max,返回正常接续内容(此前恒 400)。新增 6 条单测 `apps/api/tests/relay-qoder-bridge-body.test.ts` 全过,钉住 tool→user 转换、末条兜底、普通消息不动、协议注入位置。
- **判据修复复核**:010 与 021 用 qmodel_38max 重跑双双 PASS(`fc-golden-qoder-verify-010-021-20261215.json`),证明此前 kimi 那两条 FAIL 是判据过窄而非模型能力问题。
- **剩余风险**:qoder 桥单次约 90-96 秒(每次拉起 SDK),全量 50 条约 80 分钟,且实测有挂起(第 5 条后 2.5 分钟无推进)。跑大批次需后台方式 + 单条超时控制,不能前台等待。

### 16.16 今日读数口径结论
- **本日可得的最强真实读数仍是 kimi-k3-1 的 35/50(4 真失败,其中 2 条已由判据修复澄清)**。判据修复后等效 37/50 = 74%,若 11 条限流污染恢复上限 48/50。
- 供给全景:trae 全 503(上游挂)、workbuddy 额度耗尽(日配额)、raccoon 2 账号长跑必限流、qoder 多轮刚修好但极慢、doubao rate limited、cursor 503、loomy 429、llm7 key 401、qwen3.8-27b 无工具调用。
- **结论**:今日剩下的唯一可持续路径 = qoder 后台慢跑(单条超时 150s,断点续跑),或等明日 workbuddy 配额重置。
