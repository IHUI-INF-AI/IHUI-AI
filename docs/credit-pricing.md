<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 模型智汇值计价方案（2026-11-26 全收费·成本加成版）

> 本文只写**线上真实生效**的口径。产品原则：**不提供免费模型，所有 AI/媒体调用都必须收费；未定价的模型一律不卖（fail-closed）**。

## 一、三条单位

| 单位 | 含义 | 用在哪 |
| --- | --- | --- |
| **智汇值** | 1 元 = 1 智汇值（对外两位小数） | 用户侧余额、扣费、流水展示 |
| **分** | 账内最小整数单位，1 智汇值 = 100 分 | `zhihui_value_*` 账本存储、充值/提现、平台成本账 |
| **token** | LLM 输入 + 输出 token | LLM 按 token 计费 |

智汇值与人民币固定 1:1（旧「积分」已统一为智汇值），不存在“倍率乘总 token”的旧换算。

---

## 二、LLM 计费

### 2.1 公式

\[
\text{扣分} = \left\lceil \frac{\text{prompt\_tokens}}{1000} \times \text{input\_points\_per\_1k} + \frac{\text{completion\_tokens}}{1000} \times \text{output\_points\_per\_1k} \right\rceil
\]

- 输入、输出**分开计价**，输出贵不会被输入价稀释。
- 费率来自**采购成本**，不是 `ai_pricing.input_token_price`（那是对客零售价）：

\[
\text{input\_points\_per\_1k} = \max(0.1,\ \text{cost\_input\_price\_per\_1k} \times 3)
\]
\[
\text{output\_points\_per\_1k} = \max(0.1,\ \text{cost\_output\_price\_per\_1k} \times 3)
\]

- 成本取 `ai_model_config_models.cost_input_price_per_1k` / `cost_output_price_per_1k`；同一 model_id 多渠道时取**最高成本**，避免低价渠道把用户价压穿。
- `3×` 是最低毛利线；`0.1 智汇值/千 token`（¥1/百万 token）是收费地板，成本为 0 的模型也不能免费。
- 成本列为 `NULL`（未知）的模型：**预检直接 503，不卖**，直到管理员补齐成本价。
- 有 token 至少扣 1 智汇值；零 token 才返回 0。
- `points_multiplier` 已退出计费链路，仅作为历史字段保留；迁移已把所有 `<=0` 的倍率清零/回填。

实现：`apps/api/src/services/llm-points-pricing.ts` 负责成本→费率，`ai-points-billing.ts` 负责换算、冻结、结算；`proxy-llm.ts`、`/ai/llm/chat`、对话压缩、WS capability/provider、AI 回调 worker、Crew 子 LLM、股票分析、生涯建议、Agent workflow、移动端 Agent 聊天与流式聊天共用同一份。

### 2.2 预检与冻结

- 调用前按 **prompt 估算 + 客户端声明的 max_tokens** 冻结，而不是只查 prompt 余额。
- `max_tokens` 兼容 `max_tokens` / `max_completion_tokens` / `maxTokens` / `max_output_tokens`；未传默认 4096，硬上限 131072。
- 冻结写入 `zhihui_value_accounts.reserved_cents` 与 `zhihui_value_holds`；可用余额 = `balance_cents + 当日 daily_cents - reserved_cents`（单位：分）。
- 冻结 TTL 15 分钟，到期由 `releaseExpiredPointHolds` 懒释放；每日 `pricing-guard` 任务再跑一次 `cleanupPointHolds`，把长期不活跃用户的过期 hold 批量置 `expired` 并回退 `reserved_cents`，同时删除 90 天前的历史行。
- 冻结时把当次费率写入 `zhihui_value_holds.pricing_snapshot`（输入/输出智汇值每千 token、`pricing_model_id`、冻结时间）；结算优先按快照算，管理员在 15 分钟窗口内调价不会改变在途请求的扣费。
- 运维观测：`GET /admin/ai-pricing/point-holds` 返回当前 held 笔数/智汇值、最老冻结时长、过期未回收、近 24h 结算/释放/过期、按 source 分布、`reserved_cents` 与 held 汇总的账面偏差；`POST /admin/ai-pricing/point-holds/cleanup` 可手动触发同一套回收逻辑。
- 预检结果：
  - 无成本价 → `503 MODEL_PRICING_MISSING`，不发起上游；
  - 定价异常 → `503 MODEL_PRICING_INVALID`；
  - 余额不足 → `402 INSUFFICIENT_POINTS`，带 `required / balance / maxCompletionTokens / 费率`；
  - 同一 `referenceId` 已结算 → `409 DUPLICATE_REQUEST`；正在跑 → `409 REQUEST_IN_PROGRESS`。
- `referenceId` 由服务端生成（`request.id` 或业务 UUID）；客户端伪造 `request-id` 头不能重放免费调用。

### 2.3 结算

- 上游成功后按**真实 usage** 结算：先释放 hold 的 `reserved`，再按实际智汇值扣当日赠送、再扣永久智汇值；多冻结部分自动退回。
- 结算费率优先取 `zhihui_value_holds.pricing_snapshot`；快照缺失（老数据/无 hold 的异步回调）才读当前费率。快照存在时不再查实时价，避免“预检一个价、结算另一个价”。
- 余额不足时部分结算：扣到 0，`shortfall` 返回日志/任务 metadata，不产生负余额。
- 上游成功但没有 usage：
  - 同步代理按 `total_tokens`；没有总量则按字符数估算；
  - 异步回调按 `prompt_tokens + completion_tokens`，再不行至少按 1 token 结算，不再“无 usage 就跳过”。
- 上游失败/超时：释放 hold，不扣分。

### 2.4 已迁到智汇值账的入口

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

以上入口统一扣 `zhihui_value_accounts` 单一账本（1 元 = 1 智汇值，账内以整数「分」存储）。充值、提现、Relay/API Key 与 AI/媒体消费共用同一套余额与流水，不再存在积分/钱包两套账。

---

## 三、媒体计费（图片 / 视频 / 语音 / 声纹 / 视频合成）

### 3.1 单一真源，无兜底价

唯一线上价来自 `ai_pricing`：

- `per_image` → `per_unit_price` 为 **分/张**；
- `per_video` → `per_unit_price` 为 **分/次或分/秒**，由 `video_unit` 决定；
- `per_call` → 覆盖语音、声纹、视频合成；
- `cost_unit_price` 是平台上游成本（分/单位），只用于成本账，不参与用户扣分；
- 1 智汇值 = 1 分钱，`per_unit_price` 1:1 转智汇值，不再乘模型倍率。

**没有兜底价**：无匹配定价行、`billing_mode` 不匹配、单价 `<=0` 一律返回 `null`，预检 `503 MEDIA_PRICING_MISSING`，不发起上游。旧文档里的 20/20/2/2/30 兜底价和“免费模型 0 智汇值”已全部删除。

单价缺失但 `cost_unit_price > 0` 时，按 `成本 × 3` 生成零售价；成本也未知则不可卖。

实现：`media-billing.ts` 读当前生效行，`media-billing-pricing.ts` 纯函数报价。

### 3.2 按次 vs 按秒

- `video_unit='call'`：一次生成只算 1 次，扣 `per_unit_price`。
- `video_unit='second'`：`units` 必须是真实秒数，扣 `ceil(per_unit_price × 秒数)`。
- 图片 `units` = 张数；语音/声纹/视频合成按次，`units=1`。
- 结果一律 `ceil` 到整数智汇值，不出现小数或负数。
- 已知边界：部分上游不收客户端 `duration`、按默认时长生成；这些链路已在调用点固定计费秒数（如 Agnes v2.5 固定 5 秒），不能信客户端传 1 秒。

### 3.3 预检、冻结与结算

- 预检按本次报价冻结，TTL **60 分钟**（视频排队+生成可能超过 15 分钟）；冻结时把 `category / unit_price_points / video_unit / units` 写入 `pricing_snapshot`，结算按快照单价重算，窗口内调价/下架不影响在途任务。
- 预检余额不足 402；无价 503；同 `request.id` 重复提交 409。
- 产物成功后按 `taskId`（或业务引用）幂等结算；`holdReferenceId` 默认 `request.id`，与预扣对齐。
- 产物已交付但定价行在结算时失效：按**预扣额**结算，不允许 0 元放走；只有连预扣都没有时才留成本告警。
- 同一 `user_id + source + reference_id` 只允许一条 `spend` 流水；重复回调返回 `alreadySettled`，不重复扣。
- 平台成本：`cost_unit_price` 已配置时写 `ai_cost_records`（`requestType=media_*`），状态 `priced`/`zero_cost`；未配置则标 `unknown`、不伪造 0 成本。

### 3.4 当前已补价的内置媒体链路

迁移 `20261126070000_points_hold_and_media_price_guard.sql` 为 14 个固定动作补了显式零售价（分/单位）：

| 模型 | 模式 | 零售价 |
| --- | --- | --- |
| `cosyvoice-v2` / `paraformer-v2` / `speaker-recognition` / `voice-clone` | per_call | 2 / 次 |
| `video-compose` / `hunyuan3d` | per_call | 30 / 次 |
| `gpt-4o-mini-tts` / `whisper-1` | per_call | 5 / 次 |
| `image-edit` / `jimeng4` / `jimeng_t2i_v40` / `jimeng_t2i_v31` / `watermark-image` | per_image | 20 / 张 |
| `watermark-video` | per_video（call） | 100 / 次 |

这些行的 `cost_unit_price` 暂为 `NULL`：成本账会标 `unknown`，不会伪装成 0。其余动态媒体模型（Kling、Runway、Luma、Vidu、PixVerse、Flux、Recraft、Bria、Stability 等）**必须在 `ai_pricing` 有对应行才能卖**；没有就 503，这是有意的“未定价不卖”，不是故障。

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
- `per_video`、`video_unit='second'`、`per_unit_price=74 分/秒`；30 秒约 2,220 智汇值（¥22.20）。
- 成本 50 分/秒（Sand.ai 1080P 0.5 元/秒），毛利约 32.4%。
- 迁移：`20261125150000_magi2_video_pricing.sql`。

---

## 四、统一智汇值账本

| 账本 | 表/字段 | 作用 | 不做什么 |
| --- | --- | --- | --- |
| 用户智汇值账 | `zhihui_value_accounts.balance_cents / daily_cents / reserved_cents / frozen_cents` | 唯一余额口径：充值、奖励、AI/媒体扣费、提现冻结都在这一张账户表 | 不再区分「积分余额」与「钱包余额」 |
| 智汇值流水 | `zhihui_value_transactions` | 统一记录每一笔资金/奖励变动（type + source + amount_cents + balance_after_cents） | 不再写 token_flows / point_transactions |
| 预扣台账 | `zhihui_value_holds` | AI/媒体调用前冻结，结算/释放/过期回收 | 不再写 point_holds |
| 平台成本账 | `ai_cost_records` + `ai_pricing.cost_unit_price` | 平台上游成本、毛利、对账 | 不决定用户扣多少智汇值 |
| API 配额台账 | `api_quota_grants` | 开发者 API 订阅调用次数发放/回收（不是钱） | 不进入智汇值流水 |

关键约束：

1. **唯一口径**：1 元 = 1 智汇值 = 100 分；对外展示两位小数，账内全部整数「分」存储。
2. **单一接口面**：所有账户/流水/充值/提现/签到/等级/排行榜/任务/商城统一走 `/api/zhihui-value/*` 与 `/api/admin/zhihui-value/*`；旧 `/api/wallet/*`、`/api/points/*`、`/api/sign-in/*`、`/api/credits/*` 已全部删除，不留兼容重定向。
3. **仅佣金可提现**：可提现余额 = 活跃佣金 − 在途/已完成提现（按毛额占用）。
4. **迁移**：`20261218200000_zhihui_value_unified_ledger.sql` 一次性合并旧 `user_points`、`user_margins` 余额、回填两套历史流水与预扣记录、逐用户对账不一致直接中止，并在末尾删除六张旧表。
5. **余额口径**：可用 = 永久余额 + 当日赠送 − 预扣冻结（提现冻结已从可用余额扣除并单列）。
6. **教育积分独立**：教育域 `edu_points` 不并入智汇值，统一改称「学习积分」。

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

- 模型倍率字段已不参与计费；新模型上线只需补 `cost_input_price_per_1k` / `cost_output_price_per_1k`。
- 全量智汇值流水与管理员调整：`GET /api/admin/zhihui-value/flows`、`POST /api/admin/zhihui-value/adjust`。
- LLM 调用日志：`/admin/llm/call-logs`。
- 媒体定价：`ai_pricing` 表；新模型必须先补 `billing_mode + per_unit_price (+ cost_unit_price)`，否则 503。
- 成本可信度：查 `ai_cost_records.cost_status`，`unknown` 的行需要补成本价，不能直接算毛利。
- 用户侧账户与流水：`GET /api/zhihui-value/account`、`GET /api/zhihui-value/transactions`（所有来源见 `source` 字段）。

---

## 七、变更日志

| 日期 | 变更 |
| --- | --- |
| 2026-07-31 | 初版立稿（LLM 倍率计费） |
| 2026-11-25 | 媒体计价收口到 `ai_pricing`；新增按秒计费与 MAGI-2 定价；新增钱包→智汇值兑换桥 |
| 2026-11-26 | 全收费改造：LLM 改输入/输出分离的成本×3 计价，取消 0 倍率与免费档；预检按 prompt+max_tokens 冻结，新增 `zhihui_value_holds` / `reserved_points`；无 usage 不再跳过；媒体删除全部兜底价，未定价 503；新增 `ai_cost_records.cost_status`；补 14 个内置媒体/语音零售价 |
| 2026-11-26 | 计费观测与成本回填：新增 `GET /admin/ai-pricing/point-holds` 健康接口与管控台卡片、手动回收按钮；`backfillCostPrices` 增加 `ai_pricing` 公示价 / 3 兜底，仍无价模型继续 fail-closed |
| 2026-11-26 | 移动端 Agent 聊天（普通与 SSE 流式）接入预扣/结算；流式按 `usage` 帧结算，无 usage 时按正文估算，接管/仅重放分支释放 hold，不再免费调用上游 |
| 2026-11-26 | 缺成本模型按类型隔离：新增 `model-kind-classifier` 与 `POST /admin/ai-pricing/missing-costs/quarantine`；非聊天/free 下架，别名仅取消公开；本机执行后公开面缺价 503 从 13 降到 0，剩余待补价聊天模型 39 个 |
| 2026-11-26 | 堵住同步腿自动上架：所有同步新行 `enabled=false` / `is_relay_public=false`，不再自动复活；上架入口统一价格闸门；新增补价迁移 7 个可核实聊天模型（成本×3，只补价不上架） |
| 2026-11-26 | 清理与准入：删除 32 个缺价聊天候选；数据库触发器拒绝未定价登记行入库；上架 7 个已补价模型；公开面零成本/缺成本行全部下架（本机 41 行） |
| 2026-11-26 | 生产落地：`ai_pricing` 零售价修正、动态成本/媒体例外、补齐 `DeepSeek-V4-Pro-Official`；生产库已应用 478-484，32 个模型清零、7 个全部公开、触发器生效 |
| 2026-12-03 | 号池聊天接入平台智汇值：本人号池 0 智汇值，运营池/共享号按平台同一套成本定价结算；续接/续答使用独立计费引用，避免同 messageId 重复结算 409；无容量统一 HTTP 503 `POOL_NO_CAPACITY` |
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
