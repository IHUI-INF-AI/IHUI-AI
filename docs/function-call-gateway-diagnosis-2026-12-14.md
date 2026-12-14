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

## 4. 尚未定位的一条:AgentLoopV2 包装后稳定空返回

已逐项排除,均**不是**原因:

- `role: "developer"` 角色(手动带 developer 消息,200 + calls=1);
- `tool_choice: "required"`(手动 required / auto 均 calls=1);
- `temperature: 0 / 0.7 / 1`(三者均 calls=1);
- 工具数量与体量(18 / 32 工具手动均正常);
- 四族注入(全部关掉后仍空)。

**观测事实**:`AgentLoopV2` 调用 LLM 时传 `on_chunk` / `_finish_reason_sink`(流式语义),
而 `OpenAICompatLLM.__call__` 是 `stream: False` 的整包实现,只 `return dict`。
`self.last_error` 被写成 `openai_compat_empty_message`(200 但正文与调用都空)。
⇒ **下一步应查 AgentLoopV2 的流式聚合分支**:它是否在"没有 on_chunk 事件"时把整包响应丢弃。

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
3. **修 AgentLoopV2 的流式聚合空返回**:当 `on_chunk` 从未触发而底层已返回整包时,必须把整包当作一次完整响应消费,不能丢。
4. **把 key_pool 接进模型发现**:15 个平台 key 现在只能手工解密直连,接进 `ai_relay_discovery` 后网关才能统一调度、统一限流、统一观测。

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
| 目标线(Opus 4.5,Multi Turn Base) | 81(162/200) | Gorilla 榜 2026-04-12 |