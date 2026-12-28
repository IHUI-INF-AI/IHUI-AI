<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 模型智汇值计价方案（2026-12-21 WorkBuddy 倍率版）

> 本文只写**线上真实生效**的口径。产品原则：**不提供免费模型，所有 AI/媒体调用都必须收费；未定价的模型一律不卖（fail-closed）**。当前用户侧扣费分三种：普通 LLM 按模型倍率（WorkBuddy 口径）；TTS / `:batch` 等输出远贵于输入的模型按输入、输出分项费率；图片/视频/语音等媒体按 `ai_pricing` 单位价。

## 一、三条单位

| 单位 | 含义 | 用在哪 |
| --- | --- | --- |
| **智汇值** | 1 智汇值 = 1 分钱（¥0.01），1 元 = 100 智汇值 | 用户侧扣费、流水、余额展示（代码与接口字段沿用 points / 积分命名） |
| **分** | 人民币分 | 钱包充值/提现/兑换、平台成本账 |
| **token** | LLM 输入 + 输出 token | LLM 按 token 计费 |

智汇值与人民币固定换算：**1 元 = 100 智汇值**（即 1 智汇值 = 1 分钱）。扣费为整数，不足 1 智汇值向上取整。

---

## 二、LLM 计费

### 2.1 公式

**普通模型（WorkBuddy 倍率口径）**：

\[
\text{智汇值} = \left\lceil \frac{\text{prompt\_tokens} + \text{completion\_tokens}}{1000} \times \text{points\_multiplier} \right\rceil
\]

- `points_multiplier` 来自后台模型配置 `ai_model_config_models.points_multiplier`，是活跃计费字段，也是模型选择器展示的唯一来源（展示与扣费同源）。`1x` = 1 智汇值 / 千 token = 10 元 / 百万 token。
- **对外展示的官方价倍率是另一根轴（2026-12-26 统一）**：以厂商官方牌价（元/百万 token）= 1x；渠道官方价倍率 = 渠道实际生效售价（含网关加价、当前分时与生效活动）÷ 官方牌价。公开接口与网关计费共用同一基础价：优先取渠道配置行的输入/输出分项售价，配置缺价时才回落 `ai_pricing`。官方牌价目录唯一来源 `apps/api/src/services/pricing/official-list-price.ts`，已覆盖 Claude、OpenAI、Gemini、Grok、Kimi、GLM、Qwen、DeepSeek、MiniMax、腾讯混元、百度千帆、小米 MiMo，以及 Mistral、Cohere、Perplexity、Meta Muse、AWS Bedrock（Nova）、Upstage、Liquid AI、Thinking Machines、Morph、Reka、Agnes 等有公开厂商牌价的模型（标准档；长上下文、快速、分时与限时活动在对应条目备注中说明，不混入标准档）；美元按固定 7.2 折人民币。批量折扣按厂商官方文档精确到型号：Kimi 支持型号 6 折，GLM / Qwen / Mistral / Amazon Nova / MiMo 指定型号 5 折，OpenAI / Gemini / Claude 按官方 5 折，xAI 按 8 折；厂商未公布 Batch 折扣、非文本双向 token 计费（embedding/rerank/音视频/TTS/实时）、开源权重或聚合分销、IDE 积分模型及已停售/无官方公开牌价的模型展示“—”，不做猜测。
- 有 token 且倍率 > 0 时最低扣 1 智汇值；`0` 为后台显式设置的免费档。
- **同模型跨通道统一倍率**：`points-multiplier.ts` 按模型 id、去前缀裸名与展示名把同一逻辑模型并组，其余通道统一取公开行里的最高倍率；**WorkBuddy 行不参与就高统一**（`PROVIDER_SCOPED_MULTIPLIER_PROVIDERS`），只按自己的官方 credits 行计价，避免平台成本倍率把个人号池抬成 9.51x/28.08x。加号在归一前先转成 `plus`，`Command R+`/`Command A+` 不会与无加号型号并组。
- **号池成本口径（2026-12-24 李总确认）**：
  - **WorkBuddy / Trae 个人号池**：按真实采购价记账。采购口径为「5 元购买一个账号含 2000 积分」，即 **0.25 分/积分**（500 分 ÷ 2000 积分）。账号签到赠送积分实际采购成本为 0，但账号池无法逐笔区分消耗来源，平台成本统一按 0.25 分/积分保守上限记账（宁高估成本、不虚增利润）。成本公式为 `(prompt_tokens + completion_tokens) / 1000 × points_multiplier × 0.25` 分；上游回传 credits 时按 `credits × 0.25` 分。`cost_input/output_price_per_1k` 只是官方参照价，不用于个人号池采购成本。
  - **Qoder**：由自有订阅覆盖，平台采购成本按 **0** 记账；用户侧按上游 credits 的计费仍按 1 积分 = 1 分（智汇值记账单位）执行，不因成本为 0 而免收。
  - **运营池/共享号**：与个人号池同为平台采购账号，同样按上述 0.25 分/积分口径记账，不适用成本 0 例外。
- **非公开零价别名禁外部调用**：`is_relay_public=false` 且输入/输出价均为 0 的全局模型别名（如 `workbuddy/auto`、`qoder/auto`、`default`、`balanced-model`、`fast-model`、`deep-model` 等）仅限管理员账号与内部账号池链路使用；外部 API Key 在统一鉴权入口直接返回 `403 MODEL_NOT_PUBLIC`（覆盖 `/v1/chat/completions`、`/v1/completions`、`/v1/messages`、`/v1/responses`、Gemini、多模态等全部 API Key 入口）。公开目录中的零价免费模型（`is_relay_public=true`，如 `glm-4-flash`、`openrouter/free` 等）不受影响。
- **个人号池售价保底**：Trae / WorkBuddy 公开模型的网关输入/输出单价须不低于个人号池保守成本（`points_multiplier × 0.25` 分/千 token）的 3 倍；同步更新 `ai_model_config_models.input_price_per_1k` 与当前生效 `ai_pricing.input_token_price`，避免展示与计费仍走旧价。模型倍率分析同样按个人号池 0.25 分/积分口径计算毛利，不再用官方参照成本误判健康。迁移 `20261224250000_fix_personal_pool_price_margin` 已修复 16 个输入侧不足 3 倍的公开模型（其中 7 个低于成本），当前公开模型售价低于成本/3 倍保底的为 0。
- **经营口径排除内部管理员调用，内部算力单独成账**：经营大屏、模型倍率分析和消费端积分毛利统一排除 `users.is_system_admin=true` 的系统管理员账号与 `e2e`/`test_e2e`/`zz-e2e`/`vshot`/`rt-local-bench` 测试账号调用（覆盖 `llm_call_logs`、`ai_cost_records` 与 `zhihui_value_transactions`），并在 SQL 层实时过滤、不依赖未来写入方主动打标；同时 `spend` 中的 `%revoke%` 回收流水不计入消费端收入。迁移 `20261224260000_mark_system_admin_calls_internal_test` 已为历史 46,474 条管理员调用与 129 条媒体成本记录补齐 `internalTest=true` 标记，避免李总自用和回归测试被算成对外收入/毛利。管理员与开发测试账号自用产生的调用、网关与媒体成本不丢弃，统一汇总到经营大屏“内部自用算力成本”单列展示（`internalCompute.calls/costCents/llmCalls/gatewayCalls/mediaCalls`，网关美元分按同源汇率折算人民币分）；消费端 AI 成本记录来自同一批网关调用，不重复累加，内部算力只按上游成本计一次。内部算力与对外实收、对外毛利完全分开核算；经营转化漏斗与模型连通性同样只统计外部真实业务调用，内部自用调用单独成账、不混入对外调用量与成功率。

**输出远贵于输入的专用模型（输入/输出分项计费）**：

命中 TTS（模型名含 `tts` 段）或 `:batch` 后缀时，改用 `ai_pricing` 零售价与采购成本 ×3 的高值作为分项费率：

\[
\text{智汇值} = \max\left(1,\ \left\lceil \frac{\text{prompt\_tokens}}{1000} \times \text{input\_points\_per\_1k} + \frac{\text{completion\_tokens}}{1000} \times \text{output\_points\_per\_1k} \right\rceil\right)
\]

\[
\text{input\_points\_per\_1k} = \max(0.1,\ \text{cost\_input\_price\_per\_1k} \times 3,\ \text{ai\_pricing.input\_token\_price})
\]
\[
\text{output\_points\_per\_1k} = \max(0.1,\ \text{cost\_output\_price\_per\_1k} \times 3,\ \text{ai\_pricing.output\_token\_price})
\]

- 成本取 `ai_model_config_models.cost_input_price_per_1k` / `cost_output_price_per_1k`；同一 model_id 多渠道时取**最高成本**，避免低价渠道把用户价压穿。
- 活动折扣与普通模型共用同一套活动记录；分项费率折后同样不得低于成本×1.8（`applySplitTokenPromotion`），成本未知时只按零售价基线打折。
- 模型选择器与 `GET /api/ai-pricing` 对 TTS/`:batch` 展示真实输入/输出分项费率，不再用单一 `points_multiplier` 覆盖成同价伪价格。
- 分项费率命中失败时回落到普通模型的平铺倍率，不白送。
- 成本列为 `NULL` 且无零售价的模型：不卖，直到管理员补齐成本价。
- 零 token 返回 0。
- `llm-points-pricing.ts` 负责分项费率（同时用于平台成本估算）；`ai-points-billing.ts` 负责换算、冻结、结算；`proxy-llm.ts`、`/ai/llm/chat`、对话压缩、WS capability/provider、AI 回调 worker、Crew 子 LLM、股票分析、生涯建议、Agent workflow、移动端 Agent 聊天与流式聊天共用同一份。

### 2.2 预检与冻结

- 调用前按 **prompt 估算 + 客户端声明的 max_tokens** 冻结，而不是只查 prompt 余额。
- `max_tokens` 兼容 `max_tokens` / `max_completion_tokens` / `maxTokens` / `max_output_tokens`；未传默认 4096，硬上限 131072。
- 冻结写入 `user_points.reserved_points` 与 `point_holds`；可用余额 = `points + 当日 daily_points - reserved_points`。
- 冻结 TTL 15 分钟，到期由 `releaseExpiredPointHolds` 懒释放；每日 `pricing-guard` 任务再跑一次 `cleanupPointHolds`，把长期不活跃用户的过期 hold 批量置 `expired` 并回退 `reserved_points`，同时删除 90 天前的历史行。
- 冻结时把当次费率写入 `point_holds.pricing_snapshot`（输入/输出积分每千 token、`pricing_model_id`、冻结时间）；结算优先按快照算，管理员在 15 分钟窗口内调价不会改变在途请求的扣费。
- 运维观测：`GET /admin/ai-pricing/point-holds` 返回当前 held 笔数/积分、最老冻结时长、过期未回收、近 24h 结算/释放/过期、按 source 分布、`reserved_points` 与 held 汇总的账面偏差；`POST /admin/ai-pricing/point-holds/cleanup` 可手动触发同一套回收逻辑。
- 预检结果：
  - TTS/`:batch` 分项模型既无可用成本/零售费率又无倍率兜底 → `503 MODEL_PRICING_MISSING`，不发起上游；
  - 定价异常 → `503 MODEL_PRICING_INVALID`；
  - 余额不足 → `402 INSUFFICIENT_POINTS`，带 `required / balance / maxCompletionTokens / 费率`；
  - 同一 `referenceId` 已结算 → `409 DUPLICATE_REQUEST`；正在跑 → `409 REQUEST_IN_PROGRESS`。
- `referenceId` 由服务端生成（`request.id` 或业务 UUID）；客户端伪造 `request-id` 头不能重放免费调用。

### 2.3 结算

- 上游成功后按**真实 usage** 结算：先释放 hold 的 `reserved`，再按实际积分扣当日赠送、再扣永久积分；多冻结部分自动退回。
- 结算费率优先取 `point_holds.pricing_snapshot`；快照缺失（老数据/无 hold 的异步回调）才读当前费率。快照存在时不再查实时价，避免“预检一个价、结算另一个价”。
- 余额不足时部分结算：扣到 0，`shortfall` 返回日志/任务 metadata，不产生负余额。
- 上游成功但没有 usage：
  - 同步代理按 `total_tokens`；没有总量则按字符数估算；
  - 异步回调按 `prompt_tokens + completion_tokens`，再不行至少按 1 token 结算，不再“无 usage 就跳过”。
- 上游失败/超时：释放 hold，不扣分。

### 2.4 已迁到积分账的入口

| 入口 | 结算 source | 平台成本 |
| --- | --- | --- |
| 普通 LLM 代理（含 LangChain Agent） | `llm_chat` | `ai_cost_records` |
| `/ai/llm/chat`（设计页 HTML 生成等无会话代理） | `llm_chat` | `ai_cost_records` |
| `/conversations/:id/compress` 对话压缩 | `llm_chat` | `ai_cost_records` |
| WS `/v1/ai/capabilities/ws/stream` 与 provider WS | `llm_chat` | `ai_cost_records` |
| AI 回调 worker | `llm_chat` | `ai_cost_records` |
| Crew 子 LLM | `crew_llm` | `ai_cost_records` |
| 股票分析 | `stock_analysis` | `ai_cost_records` |
| 生涯建议 | `ai_career_advice` | `ai_cost_records` |
| Agent workflow | `agent_workflow_chat` | `ai_cost_records` |

以上入口只扣 `user_points`，不再调用 `token-balance-service` 扣钱包。钱包只保留充值、提现、Relay/API Key 等现金场景。

---

## 三、媒体计费（图片 / 视频 / 语音 / 声纹 / 视频合成）

### 3.1 单一真源，无兜底价

唯一线上价来自 `ai_pricing`：

- `per_image` → `per_unit_price` 为 **分/张**；
- `per_video` → `per_unit_price` 为 **分/次或分/秒**，由 `video_unit` 决定；
- `per_call` → 覆盖语音、声纹、视频合成；
- `cost_unit_price` 是平台上游成本（分/单位），只用于成本账，不参与用户扣分；
- 1 智汇值 = 1 分钱，`per_unit_price` 1:1 转智汇值（底层字段仍沿用 points/积分命名），不再乘模型倍率。
- 模型选择器展示真实单位价（如「43.2 智汇值/张」）：`chat-model-catalog.ts` 从 `ai_pricing` 读取生效的图片/视频/按次单位价下发给前端 (`billing_mode` / `per_unit_price` / `video_unit`)，前端 `ModelTierTags` 优先显示单位价，缺失时才回落倍率；平台图片模型不再出现「假 1x」。

**没有兜底价**：无匹配定价行、`billing_mode` 不匹配、单价 `<=0` 一律返回 `null`，预检 `503 MEDIA_PRICING_MISSING`，不发起上游。旧文档里的 20/20/2/2/30 兜底价和“免费模型 0 积分”已全部删除。

单价缺失但 `cost_unit_price > 0` 时，按 `成本 × 3` 生成零售价；成本也未知则不可卖。

实现：`media-billing.ts` 读当前生效行，`media-billing-pricing.ts` 纯函数报价。

### 3.2 按次 vs 按秒

- `video_unit='call'`：一次生成只算 1 次，扣 `per_unit_price`。
- `video_unit='second'`：`units` 必须是真实秒数，扣 `ceil(per_unit_price × 秒数)`。
- 图片 `units` = 张数；语音/声纹/视频合成按次，`units=1`。
- 结果一律 `ceil` 到整数积分，不出现小数或负数。
- 已知边界：部分上游不收客户端 `duration`、按默认时长生成；这些链路已在调用点固定计费秒数（如 Agnes v2.5 固定 5 秒），不能信客户端传 1 秒。

### 3.3 预检、冻结与结算

- 预检按本次报价冻结，TTL **60 分钟**（视频排队+生成可能超过 15 分钟）；冻结时把 `category / unit_price_points / video_unit / units` 写入 `pricing_snapshot`，结算按快照单价重算，窗口内调价/下架不影响在途任务。
- 预检余额不足 402；无价 503；同 `request.id` 重复提交 409。
- 产物成功后按 `taskId`（或业务引用）幂等结算；`holdReferenceId` 默认 `request.id`，与预扣对齐。
- 产物已交付但定价行在结算时失效：按**预扣额**结算，不允许 0 元放走；只有连预扣都没有时才留成本告警。
- 同一 `user_id + source + reference_id` 只允许一条 `spend` 流水；重复回调返回 `alreadySettled`，不重复扣。
- 平台成本：`cost_unit_price` 已配置时写 `ai_cost_records`（`requestType=media_*`），状态 `priced`/`zero_cost`；未配置则标 `unknown`、不伪造 0 成本。

### 3.4 当前已补价的内置媒体链路

迁移 `20261126070000_points_hold_and_media_price_guard.sql` 为 14 个固定动作补了显式零售价（分/单位）；其中 `speaker-recognition` 与 `voice-clone` 已分别由 `20261224150000` / `20261224160000` 下线删除，现存 12 项：

| 模型 | 模式 | 零售价 |
| --- | --- | --- |
| `cosyvoice-v2` / `paraformer-v2` | per_call | 2 / 次 |
| `video-compose` / `hunyuan3d` | per_call | 30 / 次 |
| `gpt-4o-mini-tts` / `whisper-1` | per_call | 5 / 次 |
| `image-edit` / `jimeng4` / `jimeng_t2i_v40` / `jimeng_t2i_v31` / `watermark-image` | per_image | 20 / 张 |
| `watermark-video` | per_video（call） | 100 / 次 |

上述媒体链路的成本价由 `media-cost-pricing-seed.ts` 回填 `cost_unit_price`；未配置成本的行走 `unknown`，不会伪装成 0。其余动态媒体模型（Kling、Runway、Luma、Vidu、PixVerse、Flux、Recraft、Bria、Stability 等）**必须在 `ai_pricing` 有对应行才能卖**；没有就 503，这是有意的“未定价不卖”，不是故障。

### 3.5 后台定价护栏（2026-11-26 加固）

- `POST /admin/ai-pricing/upsert`：`token` 模式必须同时给 `inputTokenPrice > 0`、`outputTokenPrice > 0`；`per_image` / `per_video` 的 `perUnitPrice` 与 `per_call` 的三档价也必须全大于 0。零价不再能通过接口写入。
- 媒体写入时若带 `costUnitPrice > 0`，任何一档零售价都必须 `>= 成本 × 3`；低于成本加成线直接 400，避免后台把在架媒体改成负毛利。
- `PATCH /admin/ai-pricing/models/:id`（人工调价）：输入/输出两个方向都必须大于 0，服务层 `updateModelPrice` 同一判据再兜一层，绕过路由也写不进零价。
- `assertPricedForPublish` 继续拦截上架零价/1分2分占位价；`getUnpricedAlerts` 每日巡检在架零价与近 7 天零价调用。
- `GET /admin/ai-pricing/missing-costs?days=30&limit=500`：列出 `cost_input/output_price_per_1k` 任一为 `NULL` 的启用模型，按近 N 天调用量排序。这些模型会被 LLM 计费 fail-closed（503），运营按榜单补成本价即可恢复售卖。
- `POST /admin/ai-pricing/missing-costs/quarantine`：按模型类型隔离缺成本模型，默认 `dryRun=true`。非聊天模型（embedding/rerank/图像/视频/音频/翻译/审核）与 `-free` 变体直接 `enabled=false`；合作方别名、数字 ID、测试别名仅 `is_relay_public=false`；真实聊天模型先取消公开等待补价。隔离后公开面不再出现缺价 503。
- 同步腿（`apps/api` 的 `relay-models-sync` / `trae-models-sync` 与 `apps/ai-service` 的 `model_sync`）一律不再自动上架：新行按 `enabled=false` / `is_relay_public=false` 写入，并由数据库准入触发器直接拒绝未定价登记行（连行都不落库）；已存在行不覆盖启用态，也不自动复活。补价后由管理员显式上架。
- 上架接口（`POST /admin/relay/models`、`PUT /admin/relay/models/:id`、`POST /admin/relay/models/:id/toggle`、手动登记后的上架）统一过 `assertPricedForPublish`；零价、缺价与 1分/2分占位价直接 400。`:free` 与 `official-free` 的零价豁免已移除。
- 2026-11-26 补价迁移 `20261126120000_seed_verified_llm_costs.sql`：按 LiteLLM 公开价表补 7 个可精确命中的聊天模型（DeepSeek V4 Flash/Pro、Kimi K3.1 Pro、Claude Opus 4.1、GLM-5、腾讯 Hy4/Hy4 Flash），成本按 USD/token × 720000 换成分/千，零售价 = 成本 × 3；`ai_pricing` 的 token 单价写对客零售价并覆盖历史 1/2 分、1/7 分占位行，采购成本只留在 `cost_*` 列。只补价、不自动上架。其余无同名/同族可核实条目的候选继续停售，不硬编。
- 2026-11-26 清理与上架迁移：`20261126133000_purge_unpriced_chat_models.sql` 删除剩余 32 个缺价聊天候选（含清理前被回填成零价/低价的 4 个）；`20261126134000_model_ingest_price_gate.sql` 新增数据库触发器，未定价的 `enabled=false`/`is_relay_public=false` 新行直接拒绝入库；`20261126135000_publish_verified_llm_models.sql` 上架上述 7 个已补价模型，并把公开但成本缺失/为 0 的历史行强制取消公开；动态成本模型与已有正单位价的媒体模型按真实成本/单位价收费，不按 token 成本缺失误下架。`20261126140000_ensure_official_deepseek_model.sql` 在生产 Trae 账号池补齐缺失的 `DeepSeek-V4-Pro-Official` 行，保证 7 个模型全部可售。
- `GET /admin/ai-pricing/models?onlyProblems=true` 仍可查人工调价问题行；成本回填用 `backfillCostPrices`：先按 `metadata.priceSource.profitFactor` 反推，再用 `ai_pricing` 同模型 token 公示价 / 3 兜底，仍无公示价的模型保持 `null` 并继续 fail-closed。

### 3.6 MAGI-2

- 别名：`magi-2` / `magi-2-preview` / `magi-2-preview-latest`。
- `per_video`、`video_unit='second'`、`per_unit_price=150 分/秒`；30 秒约 4,500 积分（¥45.00）。
- 成本 50 分/秒（Sand.ai 1080P 0.5 元/秒）；日常价 = 成本×3，毛利 66.7%。2026-12-22 前为 74 分/秒（旧 30% 毛利口径），叠加 0.60 活动折后 44.4 分/秒低于成本，已通过迁移 `20261222210000_pricing_integrity_fixes.sql` 回调到 150 分/秒；活动折后 90 分/秒，仍为成本×1.8。
- 迁移：`20261125150000_magi2_video_pricing.sql`、`20261222210000_pricing_integrity_fixes.sql`。
- 同步修正：`openmoss-team/moss-image` 现行 `per_image` 45 分/张低于成本×3，回调到 90 分/张（成本 30，折后 54 = 成本×1.8）；`official-price-catalog.ts` 的 MOSS-Image 官方价 15 改为 30 分/张（硅基流动 0.30 元/张）。
- 活动折扣护栏：`applyPromotionToUnitPrice(base, discount, cost)` 有成本时折后不得低于成本×1.8（`MIN_PROMOTION_COST_MARKUP`），低于成本×3 的历史行最多退回日常价；`media-billing.ts` 实扣已接入。

---

## 四、三本账边界

| 账本 | 表/字段 | 作用 | 不做什么 |
| --- | --- | --- | --- |
| 用户积分账 | `user_points.points` + `daily_points` + `reserved_points` | 用户可用/冻结积分 | 不记录人民币充值 |
| 钱包账 | `user_margins.token_quantity` | 人民币余额（分），充值/提现/Relay | 不直接当 AI 积分扣 |
| 成本账 | `ai_cost_records` + `ai_pricing.cost_unit_price` | 平台上游成本、毛利、对账 | 不决定用户扣多少积分 |

关键约束：

1. **用户积分与平台成本分离**：LLM 用户价按成本×3 生成，成本账按真实成本记，两边不再要求相等。
2. **成本可信度显式化**：`ai_cost_records.cost_status` = `priced` / `unknown` / `zero_cost`；无价不再静默写 0 当真实成本。
3. **部分结算**：上游已发生、余额不足时扣到 0，差额审计，不产生负余额。
4. **钱包→积分桥**：`POST /api/wallet/convert-to-points`，1 分 = 1 积分，事务内扣钱包、加积分、写双向流水。
5. **余额口径统一**：所有“够不够付”都走 `getSpendableBalance`（永久 + 当日赠送 - 冻结）。

### 4.1 钱包兑换 API

- 路由：`apps/api/src/routes/wallet.ts` 的 `POST /convert-to-points`，需登录。
- 请求体 `{ "amount": 100, "idempotencyKey": "..." }`；`amount` 整数 100–1,000,000。
- 兑换率 1 分 = 1 积分，只允许 wallet → points。
- 事务：锁 `user_margins` 行 → 扣 `token_quantity`（带 `>= amount`）→ 加 `user_points.points`（不碰 `total_earned`/`experience`）→ 写 `point_transactions(type='transfer')` → 写 `token_flows(op_type=7)`。
- 部分唯一索引 `ux_point_transactions_wallet_exchange_user_ref` 保证同一幂等键只兑换一次。

### 4.2 永久积分来源

- 订单消费返还：`floor(order.amount / 100)`（1 元 = 1 积分）。
- 签到、任务、邀请、活动奖励。
- 管理员手动调整。
- 钱包兑换（`type='transfer'`，不计入“消费”统计）。

注册不送 1000 积分；`vip_subscriptions.granted_points` 不存在，会员只发 AI 预算/配额。

---

## 五、失败与并发

| 场景 | 行为 |
| --- | --- |
| LLM 无成本定价 | 503 `MODEL_PRICING_MISSING`，不发起上游；后台 `missing-costs` 出补价清单 |
| 后台写零价/负价 | 400 拒绝；`updateModelPrice` 服务层再次拒绝，绕过路由也写不进 |
| LLM 余额不足 | 402 `INSUFFICIENT_POINTS`，不发起上游 |
| 同 `referenceId` 已结算/在跑 | 409 `DUPLICATE_REQUEST` / `REQUEST_IN_PROGRESS`，不放上游 |
| LLM 上游 5xx/超时/4xx | 释放 hold，不扣分 |
| LLM 成功但无 usage | 按 total/字符估算；异步回调至少 1 token，不再跳过 |
| 上游已产生成本但余额不足 | 部分结算，扣到 0，`shortfall` 审计 |
| 媒体无定价行 | 503 `MEDIA_PRICING_MISSING`，不发起上游 |
| 媒体余额不足 | 402，带 `required / units / applied_units / unit_points` |
| 媒体成功后余额被并发花掉 | 部分结算，不产生负余额 |
| 媒体重复回调 | `ai_media` + `referenceId` 幂等，返回 `alreadySettled` |
| 媒体定价行结算时失效 | 按预扣额结算；无预扣才留成本告警 |
| 媒体成本价未配置 | `cost_status=unknown`，不伪造 0 |
| 扣分事务失败 | 已交付产物不回收；释放 hold + 日志，由对账处理 |
| 钱包兑换并发同 key | 行锁 + 部分唯一索引，只成功一次 |
| 钱包兑换余额不足 | `INSUFFICIENT_WALLET_BALANCE`，不产生半截账 |

---

## 六、管理端与排查

- 普通模型倍率以 `ai_model_config_models.points_multiplier` 为准（后台模型列表可改，展示与扣费同源）；同模型跨通道统一倍率由 `points-multiplier.ts` 处理；`1.00x` 为标准价，`1 元 = 100 智汇值`。
- TTS / `:batch` 模型按输入输出分项费率（`ai_pricing` 零售价与 `cost_*_price_per_1k × 3` 取高）；新增这类模型至少要补成本价或零售价。
- 图片/视频/语音媒体按 `ai_pricing` 的 `billing_mode + per_unit_price` 扣费，模型列表显示真实单位价，不叠加 `points_multiplier`。
- 积分流水：`/admin/points/records`。
- LLM 调用日志：`/admin/llm/call-logs`。
- 媒体定价：`ai_pricing` 表；新模型必须先补 `billing_mode + per_unit_price (+ cost_unit_price)`，否则 503。
- 成本可信度：查 `ai_cost_records.cost_status`，`unknown` 的行需要补成本价，不能直接算毛利。
- 钱包流水：`token_flows.op_type=7` 表示“兑换 AI 积分”。

---

## 七、变更日志

| 日期 | 变更 |
| --- | --- |
| 2026-07-31 | 初版立稿（LLM 倍率计费） |
| 2026-11-25 | 媒体计价收口到 `ai_pricing`；新增按秒计费与 MAGI-2 定价；新增钱包→积分兑换桥 |
| 2026-11-26 | 全收费改造：LLM 改输入/输出分离的成本×3 计价，取消 0 倍率与免费档；预检按 prompt+max_tokens 冻结，新增 `point_holds` / `reserved_points`；无 usage 不再跳过；媒体删除全部兜底价，未定价 503；新增 `ai_cost_records.cost_status`；补 14 个内置媒体/语音零售价 |
| 2026-11-26 | 计费观测与成本回填：新增 `GET /admin/ai-pricing/point-holds` 健康接口与管控台卡片、手动回收按钮；`backfillCostPrices` 增加 `ai_pricing` 公示价 / 3 兜底，仍无价模型继续 fail-closed |
| 2026-11-26 | 移动端 Agent 聊天（普通与 SSE 流式）接入预扣/结算；流式按 `usage` 帧结算，无 usage 时按正文估算，接管/仅重放分支释放 hold，不再免费调用上游 |
| 2026-11-26 | 缺成本模型按类型隔离：新增 `model-kind-classifier` 与 `POST /admin/ai-pricing/missing-costs/quarantine`；非聊天/free 下架，别名仅取消公开；本机执行后公开面缺价 503 从 13 降到 0，剩余待补价聊天模型 39 个 |
| 2026-11-26 | 堵住同步腿自动上架：所有同步新行 `enabled=false` / `is_relay_public=false`，不再自动复活；上架入口统一价格闸门；新增补价迁移 7 个可核实聊天模型（成本×3，只补价不上架） |
| 2026-11-26 | 清理与准入：删除 32 个缺价聊天候选；数据库触发器拒绝未定价登记行入库；上架 7 个已补价模型；公开面零成本/缺成本行全部下架（本机 41 行） |
| 2026-11-26 | 生产落地：`ai_pricing` 零售价修正、动态成本/媒体例外、补齐 `DeepSeek-V4-Pro-Official`；生产库已应用 478-484，32 个模型清零、7 个全部公开、触发器生效 |
| 2026-12-03 | 号池聊天接入平台积分：本人号池 0 积分，运营池/共享号按平台同一套成本定价结算；续接/续答使用独立计费引用，避免同 messageId 重复结算 409；无容量统一 HTTP 503 `POOL_NO_CAPACITY` |
| 2026-12-21 | 恢复 WorkBuddy 风格倍率计费：普通 LLM 按 `ceil((prompt+completion)/1000 × points_multiplier)`；智汇值统一为 1 元 = 100 智汇值（1 智汇值 = 1 分钱）；同模型跨平台/个人号池统一倍率（WorkBuddy 行为基准） |
| 2026-12-21 | 输出远贵于输入的 TTS 与 `:batch` 模型改为输入/输出分项费率（`ai_pricing` 与成本×3 取高），普通模型仍沿用倍率；图片等媒体模型在选择器展示真实单位价（如 43.2 智汇值/张），不再显示假 1x；平台渠道目标模型倍率写入 `platform-points-multiplier-seed.ts` 固化 |
| 2026-12-22 | 定价完整性修复：MAGI-2 三别名日常价 74→150 分/秒、MOSS-Image 45→90 分/张（成本×3，活动 6 折后仍成本×1.8），活动媒体价加成本保底护栏；修 `Command R+`/`Command A+` 被归一成无加号型号而误并组抬价（`+`→`plus`）；`gpt-6.3-astra` 补齐成本 1.44/7.2；清理 17 条未锁定历史脏倍率（如 `sao10k/l3-lunaris-8b` 30→0.11、`gpt-5-nano` 30→0.96、`qwen3.8-max-0902` 33→10.7） |
| 2026-12-22 | 定价二轮收口：媒体活动展示补成本保底；TTS/`:batch` 分项扣费与媒体共用成本×1.8 活动保底；模型选择器与 `/api/ai-pricing` 对分项模型按真实输入/输出费率展示（不再出现 1x/43.2x 伪倍率） |
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
