// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关计费核心 service(P0-5a,2026-07-29 立)。
 *
 * 职责:
 * 1. checkQuota(apiKeyId, estimatedTokens): 调用前检查 API Key 余额,返回是否允许调用
 * 2. recordCall({...}): 调用后写入 llm_call_logs + 扣减 API Key 余额 + 累计已用统计
 * 3. calculateCost(model, promptTokens, completionTokens): 按模型定价 × 网关倍率计算成本(分)
 *
 * 计费链路:
 *   上游定价(aiPricing.inputTokenPrice / outputTokenPrice,分/千 token)
 *   × 网关倍率(aiModelConfigModels.relayPriceMultiplier,1.0=原价,1.2=加价20%)
 *   = 网关成本(分)
 *
 * 余额规则(developerApiKeys.tokenBalance / costBalanceCents):
 *   -1 = 无限额度(admin 信任的 Key),0 = 余额耗尽,>0 = 可用余额
 *
 * 读写分离:写用 db,读用 dbRead。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { sleep as sleepMs } from '@ihui/shared/utils/async'
import { eq, and, sql, asc, desc, isNotNull } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { logger } from '../utils/logger.js'
import {
  captureRelayOtelCall,
  inboundTraceparentFromHeaders,
  type RelayOtelAttempt,
  type RelayOtelCostDetails,
} from './relay-otel-export-service.js'
import { isFreeProviderModel } from './free-provider-prefixes.js'
import {
  developerApiKeys,
  llmCallLogs,
  aiPricing,
  aiModelConfigModels,
  aiModelConfig,
  zhihuiValueAccounts,
  zhihuiValueTransactions,
} from '@ihui/database'
import { getCurrentTierMultiplier } from './tiered-pricing-service.js'
import { recordMagpieLocalUsage } from './relay-magpie-stats.js'
// 分时(高峰/低谷)倍率(2026-09-16 立):命中规则时作为倍率链最后一环叠加,无规则 = 1
import { resolvePeakMultiplier } from './peak-pricing-service.js'
// 限时活动折扣:与后台展示、公开目录、消费端积分扣费共用同一折扣与成本保底口径
import { getActivePointsPromotionForModel } from './points-promotion-resolver.js'
import { applySplitTokenPromotion } from './points-promotion.js'
// API 订阅窗口配额(2026-09-16 立):订阅用户除 Key 余额外,还受日/周/月窗口额度约束
import {
  checkSubscriptionWindowQuota,
  consumeSubscriptionWindowUsage,
} from './subscription-window-service.js'
// Key 级限流窗口 + IP ACL(B/C,2026-09-16 立)
import { checkKeyRateWindows, incrKeyRateWindows } from './key-rate-window-service.js'
// F-724:TPM 每分钟 token 窗口的落账(此前只在 api-key-auth 的 finish 钩子里读 request.usage,
// 而全仓无任何赋值点 ⇒ 永不记录。现改由计费链路按实际计费 token 统一写。)
import { recordTpmUsage } from './api-key-tpm-service.js'
// 余额不足邮件通知(E,2026-09-16 立)
import { checkAndNotifyLowBalance } from './mail-relay-notifier.js'
// Relay 返佣(2026-07-31 立,扣费后异步触发,失败不影响主链路)
import { recordRelayCommission } from './relay-commission-service.js'
import { getUserModelMultiplier } from './user-billing-group-service.js'
// 模型名官方归一(2026-09-13 立):计费键空间与 DB 归一后的 model_id 对齐
import { normalizeModelId } from '@ihui/shared'
// 动态成本计费(2026-11-14 立):复用「成本 ×3」与 USD→CNY 的既有唯一口径,不另拍汇率/系数
import { PROFIT_FACTOR, usdToCny } from './model-price-resolver.js'
// 个人号池平台成本口径：WorkBuddy 0.25 分/积分、Trae 2.5 分/积分，Qoder 订阅覆盖 0 成本
import {
  computePersonalPoolCostCents,
  normalizePersonalPoolProvider,
  personalPoolCreditCostCents,
} from './personal-pool-cost.js'
// Relay Webhook 通知(2026-08-01 立,扣费后异步触发 relay.call.completed/failed/balance.low 事件)
import { notifyRelayEvent } from './webhook-relay-notifier.js'
// API Key 分组(2026-08-01 立,组池余额检查/扣减)
import { getKeyGroup } from './api-key-group-service.js'
// O5 原文留存(2026-09-21):写入口侧的"按 key 关闭原文留存"判定,纯函数、无副作用。
import { buildRawTextColumns } from './audit-log-service.js'
import { apiKeyGroups } from '@ihui/database'
// D172(2026-09-29 立):trace id 的取值出口。两个 import 都不是"顺手":
//  - trace-context 是本仓 traceparent 解析的唯一实现(§"两处算同一件事必漂移"),
//    本文件**不得**再写一份 split('-') 判长;
//  - principal 的 ALS 里带着 request,这是"深层调用没有 request 参数"时唯一
//    拿得到本轮请求头的既有机制(db/background-context.ts、utils/scoped-guard.ts 同一取向),
//    所以不为此新增第三套上下文传递。
import { traceIdFromRequest } from '../utils/trace-context.js'
import { currentPrincipalScope } from '../plugins/principal.js'
import { incrementUsage } from './api-key-share-service.js'
import { stripLiteLLMPrefix } from '../utils/litellm-prefix.js'
import type { ModelCostSource } from '@ihui/shared/constants/model-cost-source'
import { isVerifiedModelCostSource } from '@ihui/shared/constants/model-cost-source'
import { effectiveRowCostSource } from './model-cost-source.js'
// 定价选行/倍率归一单一真相源：公开目录展示与计费共用同一套口径
import {
  nonNegativeNumber,
  pickPricingRowForCallType,
  resolvePublicDisplayBasePrices,
  resolveRelayPriceMultiplier,
  selectModelConfigRow,
  type PricingCallType,
} from './relay-pricing-consistency.js'
export { selectModelConfigRow } from './relay-pricing-consistency.js'

// =============================================================================
// 智汇值统一流水的来源常量与汇总口径（2026-12-18 统一账本）
// =============================================================================

/**
 * 智汇值统一流水的业务来源。金额一律有符号（入账为正、出账为负），
 * 不再用 opType 表达方向；配额类计数（原 API_QUOTA）已迁出到 api_quota_grants，不是钱。
 */
export const ZHIHUI_VALUE_SOURCE = {
  RECHARGE: 'recharge',
  CONSUME: 'wallet_consume',
  API_KEY_TOPUP: 'api_key_topup',
  EXPIRE: 'wallet_expire',
  REFUND: 'wallet_refund',
  COMMISSION: 'commission',
  ADMIN_ADJUST: 'admin_adjust',
  WITHDRAW: 'withdraw',
  ORDER_REBATE: 'order_rebate',
} as const

interface ZhihuiValueAmountRow {
  source: string
  amountCents: number
}

interface ZhihuiValueFlowSummary {
  totalRecharge: number
  totalConsume: number
  totalRefund: number
  totalCommission: number
  totalAdminAdjust: number
  netChange: number
}

/** 本笔流水对智汇值账户余额的净影响：金额本身已带符号。 */
export function zhihuiValueFlowDelta(flow: ZhihuiValueAmountRow): number {
  return flow.amountCents
}

/**
 * 统计出口：按 source 聚合，与后台资金列表 / 开发者收入看板的聚合口径一致。
 * 入账类取正数累加，出账类取金额绝对值累加（金额统一有符号，出账为负）。
 */
export function summarizeZhihuiValueFlows(
  flows: readonly ZhihuiValueAmountRow[],
): ZhihuiValueFlowSummary {
  const summary: ZhihuiValueFlowSummary = {
    totalRecharge: 0,
    totalConsume: 0,
    totalRefund: 0,
    totalCommission: 0,
    totalAdminAdjust: 0,
    netChange: 0,
  }
  for (const flow of flows) {
    const amount = flow.amountCents
    switch (flow.source) {
      case ZHIHUI_VALUE_SOURCE.RECHARGE:
        summary.totalRecharge += Math.abs(amount)
        break
      case ZHIHUI_VALUE_SOURCE.CONSUME:
      case ZHIHUI_VALUE_SOURCE.API_KEY_TOPUP:
        summary.totalConsume += Math.abs(amount)
        break
      case ZHIHUI_VALUE_SOURCE.REFUND:
        summary.totalRefund += Math.abs(amount)
        break
      case ZHIHUI_VALUE_SOURCE.COMMISSION:
        summary.totalCommission += Math.abs(amount)
        break
      case ZHIHUI_VALUE_SOURCE.ADMIN_ADJUST:
        summary.totalAdminAdjust += amount
        break
      default:
        break
    }
    summary.netChange += zhihuiValueFlowDelta(flow)
  }
  return summary
}

// =============================================================================
// 类型定义
// =============================================================================

export interface CheckQuotaResult {
  allowed: boolean
  reason?:
    | 'no_balance_token'
    | 'no_balance_cost'
    | 'key_not_found'
    | 'key_revoked'
    | 'subscription_window_exceeded'
    | 'ip_blocked'
    | 'ip_not_allowed'
    | 'key_rate_window_exceeded'
  apiKeyId: string
  userId: string
  tokenBalance: number
  costBalanceCents: number
}

export interface RecordCallInput {
  apiKeyId: string
  userId: string
  model: string
  prompt: string
  response: string | null
  promptTokens: number
  completionTokens: number
  totalTokens: number
  latencyMs: number
  /**
   * F-89(2026-11-08):流式中断但已产出 token 记 'partial',按实际 token 结算;
   * 仅 'error'(上游 4xx/5xx 或零产出)免计费。
   */
  status: 'success' | 'error' | 'partial'
  errorMessage?: string | null
  conversationId?: string | null
  /** 额外 metadata(如 upstream_model / provider_code / key_pool_id) */
  metadata?: Record<string, unknown>
  /** 计费模式:'relay'=网关(默认,平台扣全额含上游成本+加价) | 'byok'=自带密钥(平台零手续费,不碰厂商成本) */
  mode?: 'relay' | 'byok'
  /** @deprecated 自带密钥调用已永久免手续费,本字段仅为兼容旧调用保留,计费时忽略 */
  commissionRate?: number
  /** prompt cache 命中读取的 token 数(按 input price × 0.1 计费,OpenAI/Claude 标准) */
  cacheReadTokens?: number
  /** prompt cache 创建写入的 token 数(按 input price × 1.25 计费) */
  cacheCreationTokens?: number
  /** P0 网关造血能力批次(2026-08-01):8 个审计/统计字段,写入 llm_call_logs 对应列 */
  /** 调用所用 API Key id(已存在于接口,这里仅声明会写入 api_key_id 列) */
  // apiKeyId 已在上方声明(必填,用于 developerApiKeys 余额扣减)
  /** 上游 provider 代码(如 'openai'/'anthropic'/'stepfun'),未传则不写入 */
  providerCode?: string
  /** 所用模型配置 id(关联 ai_model_config.id,bigserial 主键),未传则不写入 */
  configId?: number
  /** 所用 key 池条目 id(关联 ai_relay_key_pool.id),未传则不写入 */
  keyPoolId?: string
  /** 调用方 IP(支持 IPv4/IPv6),未传则不写入 */
  clientIp?: string
  /** 本次调用总成本(分),未传则用 calculateCost 的 totalCostCents 自动填充 */
  costCents?: number
  /** 上游 HTTP 状态码(如 200/429/500),未传则不写入 */
  httpStatus?: number
  /**
   * D172(2026-09-29 立):本轮调用的 W3C trace id(32 位小写 hex),写入 `llm_call_logs.trace_id`。
   * **未传则自动从当前请求上下文取**(见 `resolveTraceId`),所以调用方通常什么都不用写;
   * 显式传 `null` 才是"这次调用确实没有关联键"的主动声明(后台任务/worker 批量补账用)。
   */
  traceId?: string | null
  /** Time To First Token 毫秒数(首 token 耗时,流式才有),未传则不写入 */
  ttftMs?: number
  /**
   * 调用类型(2026-09-13 多模态计费):chat(默认)|image|video。
   * 写入 llm_call_logs.call_type,并驱动 calculateCost 的多模态计费分支。
   */
  callType?: 'chat' | 'image' | 'video'
  /** 多模态计费单位数:image=张数(默认 1);video=次数或秒数(按定价行 videoUnit,默认 1) */
  billingUnits?: number
  /**
   * 两段式计费(2026-09-12 立):调用前 preDeductQuota 的预扣凭证。
   * 传入时:recordCall 不再全额扣减余额(预扣已发生),只累计统计并在结尾调用
   * settlePreDeduction 按实际用量「补差价 / 退差额」,保证总扣减 = 实际用量。
   */
  preDeducted?: PreDeduction | null
  /**
   * F-720(2026-11-14):上游按「积分」计费的渠道(Qoder 等)返回的真实扣减量。
   *
   * 这类上游的 usage token 字段恒 0,唯一真实计量是 credits —— 此前 credits 只被
   * 序列化进回包 usage,从未进入计费链路 ⇒ 该维度完全未计费(零成本跑量)。
   * 传入后 calculateCost 会把它换算成金额并入 totalCostCents,明细落 metadata。
   */
  upstreamCredits?: number | null
  /** 积分单位标签(审计用),默认 'qoder_credits' */
  creditsUnit?: string
  /**
   * 动态成本模式(2026-11-14):上游本次回传的真实成本(USD)。
   * 定价行 billing_mode='dynamic_cost' 时按此值 ×3 记账;缺省按最低 1 分/次兜底。
   */
  upstreamCostUsd?: number | null
}

interface RecordCallResult {
  logId: string
  costCents: number
  /** 扣减后的新余额(-1 = 无限,0 = 耗尽,>0 = 可用) */
  newTokenBalance: number
  newCostBalanceCents: number
  /** BYOK 模式:大厂上游原价(分,用户直接付给大厂,平台不碰) */
  upstreamCostCents?: number
  /** BYOK 模式:平台手续费(分,永久为 0) */
  platformFeeCents?: number
  /**
   * F-35(2026-11-11):两段式结算结果。仅在预扣对账**连续失败**时出现,
   * 用于让 await 了 recordCall 的调用方感知"预扣未结清"(fire-and-forget 调用方忽略即可,
   * 失败同时会写 llm_call_logs.metadata.billingSettlementPending 供人工对账)。
   */
  billingSettlement?: SettlePreDeductionResult
  /** 网关账本成本拆分（分→元后的 input/output/total），仅供 OTLP 导出使用，不对外返回 */
  otelCostDetails?: RelayOtelCostDetails
}

export interface CalculateCostResult {
  /** 输入 token 成本(分,不含 cache 部分) */
  inputCostCents: number
  /** 输出 token 成本(分) */
  outputCostCents: number
  /** 总成本(分,= input + cacheRead + cacheCreation + output) */
  totalCostCents: number
  /** prompt cache 命中读取成本(分,= cacheReadTokens × inputPrice × 0.1 × multiplier) */
  cacheReadCostCents: number
  /** prompt cache 创建写入成本(分,= cacheCreationTokens × inputPrice × 1.25 × multiplier) */
  cacheCreationCostCents: number
  /** 网关定价倍率(1.0 = 原价) */
  multiplier: number
  /** 基础输入单价(分/千 token,来自 aiPricing 或 aiModelConfigModels 兜底) */
  baseInputPricePer1k: number
  /** 基础输出单价(分/千 token) */
  baseOutputPricePer1k: number
  /** 定价来源:'ai_pricing' | 'model_config' | 'default' | 'unavailable'(计费熔断降级) */
  source: 'ai_pricing' | 'model_config' | 'default' | 'unavailable'
  /** 计费模式(2026-09-13):token | per_call | per_image | per_video(无定价时 'token');
   *  2026-11-14 增加 dynamic_cost:按本次上游实际成本 ×3 记账 */
  billingMode: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  /** 多模态计费单位数(张/次/秒;token 模式为 0) */
  unitsApplied: number
  /** per_call 命中档位(仅 per_call 有值) */
  callTier?: 'le256k' | 'mid' | 'gt512k'
  /**
   * 分时(高峰/低谷)倍率(2026-09-16 立):命中规则时的倍率因子,未命中为 1。
   * 注意 multiplier 字段是四段倍率连乘后的总值(网关 × 分组 × 阶梯 × 分时),
   * 本字段单独暴露分时段因子,便于日志与账单归因。
   */
  peakMultiplier?: number
  /**
   * F-720:积分维度成本(分)。仅上游按 credits 计费且传了 upstreamCredits 时 > 0,
   * 已按倍率链换算并入 totalCostCents(不是额外叠加项)。
   */
  creditsCostCents?: number
  /** F-720:本次计入的积分数量(= 上游声明的扣减量) */
  creditsApplied?: number
  /** F-720:采用的积分单价(分/积分),供审计回溯换算依据 */
  creditsUnitCents?: number
  /** 动态成本(2026-11-14):本次上游回传的真实成本(USD),未回传则不写 */
  dynamicCostUsd?: number
  /** 动态成本:本次按真实成本换算后的计费金额(分,含倍率链,不含兜底) */
  dynamicCostCents?: number
  /** 动态成本:上游未回传成本,本次按平台最低 1 分/次兜底 */
  dynamicCostFallback?: boolean
  /** 平台采购成本(分):在线落账用,仅当模型配置有成本价或上游回传真实成本时存在 */
  providerCostCents?: number
  /** 平台采购成本口径：仅带凭证的真实采购/号池套餐或上游动态实传计入 actual；估算/参考/未核验只算 reference */
  providerCostBasis?: 'actual' | 'reference'
  /** 平台采购成本来源，随调用日志留痕，历史回填与真实成本统计只认 actual */
  providerCostSource?: ModelCostSource
}

/** calculateCost 第 4 个参数:cache 折扣计费选项 + 多模态计费选项(2026-09-13) */
interface CalculateCostCacheOptions {
  /** prompt cache 命中读取的 token 数(按 input price × 0.1 计费) */
  cacheReadTokens?: number
  /** prompt cache 创建写入的 token 数(按 input price × 1.25 计费) */
  cacheCreationTokens?: number
  /**
   * 调用类型(2026-09-13 多模态计费):chat(默认)|image|video|audio。
   * 2026-11-26:audio 单列,避免音频按 chat 选中更新的 token 行而绕过 per_call 价。
   * 定价行 billingMode 与之匹配时走按次/按张/按视频分支:
   *   per_image → perUnitPrice × units(张数)
   *   per_video → perUnitPrice × units(videoUnit='second' 按秒,'call' 按次)
   *   per_call  → tieredCallPrices 按 promptTokens 分档(≤256K/≤512K/>512K),chat/audio 共用
   */
  callType?: 'chat' | 'image' | 'video' | 'audio'
  /** 多模态计费单位数:image=张数;video=次数或秒数(默认 1) */
  units?: number
  /**
   * F-720:上游积分扣减量(Qoder 类上游 token 恒 0,credits 才是真实计量)。
   * 定价行 billingMode='per_credit' 时按其 perUnitPrice(分/积分)计价;
   * 否则按 docs/credit-pricing.md 已确立的口径「1 积分 = 1 分」换算。
   */
  credits?: number | null
  /**
   * 动态成本模式(2026-11-14):上游本次回传的真实成本(USD)。
   * 定价行 billing_mode='dynamic_cost' 时按此值 × PROFIT_FACTOR × 倍率链计费;
   * 未传/非正数 ⇒ 按平台最低 1 分/次兜底(fail-closed,绝不白送)。
   */
  upstreamCostUsd?: number | null
  /**
   * 实际命中的上游平台（可选）。用于同模型跨平台时选对配置行，
   * 以及个人号池（WorkBuddy/Trae/Qoder）采购成本口径判定。
   */
  providerCode?: string | null
}

/** per_call 上下文分档阈值(与上游报价页对齐):256K=262144,512K=524288 */
const PER_CALL_TIER_LE256K = 262144
const PER_CALL_TIER_LE512K = 524288

/**
 * F-720:积分单价默认值(分/积分)。
 *
 * 依据 docs/credit-pricing.md §8「积分 = 1 分钱(¥0.01)的内部记账单位」——
 * 这是仓内已确立的口径,不在这里另拍一个新汇率。管理员若要为某模型单独定价,
 * 在 ai_pricing 里把 billingMode 设为 'per_credit' 并填 perUnitPrice(分/积分)即可覆盖。
 */
const CREDITS_UNIT_CENTS = 1

/**
 * 动态成本兜底单价(分/次)。
 * 机主 2026-11-14 裁定:无公开价、且上游不回传成本的模型,按平台最低 1 分/次计费,
 * 不白送上游额度;上游一旦开始回传真实成本,自动切换为「成本 ×3」。
 */
const DYNAMIC_COST_FALLBACK_CENTS = 1

/** 同一模型 5 分钟内只喊一次「动态成本缺失」,防刷屏(落库审计不受影响) */
const dynamicFallbackWarnedAt = new Map<string, number>()
const DYNAMIC_FALLBACK_WARN_TTL_MS = 300_000
function shouldWarnDynamicFallback(key: string): boolean {
  const now = Date.now()
  const prev = dynamicFallbackWarnedAt.get(key)
  if (prev !== undefined && now - prev < DYNAMIC_FALLBACK_WARN_TTL_MS) return false
  dynamicFallbackWarnedAt.set(key, now)
  while (dynamicFallbackWarnedAt.size > 64) {
    const oldest = dynamicFallbackWarnedAt.keys().next().value
    if (oldest === undefined) break
    dynamicFallbackWarnedAt.delete(oldest)
  }
  return true
}

/**
 * 金额(分)保留 6 位小数(2026-09-13)。
 * 根因修复:cost 类列已 integer→numeric(18,6);低价计费(按次 0.01 分/次、
 * token 0.0105 分/千 × 短对话)在 Math.round 整数取整下恒为 0,形成免费敞口。
 * 6 位小数 = 百万分之一分,远小于任何计费粒度,同时消除浮点噪声。
 */
export const roundCents = (value: number): number => Math.round(value * 1e6) / 1e6

/** per_call 三档价 jsonb 形状(分/次) */
export interface TieredCallPrices {
  le256k: number
  mid: number
  gt512k: number
}

/** 按 promptTokens 选 per_call 档位价;三档缺失时逐级回退(缺失档按最低非空档)。 */
function pickPerCallPrice(
  tiered: unknown,
  promptTokens: number,
): { price: number; tier: 'le256k' | 'mid' | 'gt512k' } | null {
  if (!tiered || typeof tiered !== 'object') return null
  const t = tiered as Partial<TieredCallPrices>
  const tier =
    promptTokens <= PER_CALL_TIER_LE256K
      ? ('le256k' as const)
      : promptTokens <= PER_CALL_TIER_LE512K
        ? ('mid' as const)
        : ('gt512k' as const)
  const order: Array<'le256k' | 'mid' | 'gt512k'> = ['le256k', 'mid', 'gt512k']
  // 首选本档;缺失时回退到最低非空档(保守少收),全空才返回 null
  for (const key of [tier, ...order]) {
    const v = t[key]
    if (typeof v === 'number' && v > 0) return { price: v, tier: key === tier ? tier : key }
  }
  return null
}

// =============================================================================
// IP ACL 匹配纯函数(C,2026-09-19 立):精确 / IPv4 前缀通配 / CIDR
// =============================================================================

/**
 * 解析 IPv4 点分十进制为 uint32;非法输入(段数不对/段>255/非数字)返回 null。
 * 仅支持 IPv4(IPv6 地址解析为 null,规则安全跳过不匹配)。
 */
export function parseIPv4(ip: string): number | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  let out = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const v = Number(part)
    if (v > 255) return null
    out = out * 256 + v
  }
  return out >>> 0
}

/**
 * 判断 IPv4 是否落在 CIDR 网段内(如 '192.168.1.0/24')。
 * prefix=0(如 0.0.0.0/0)恒真;无 '/' / 非法 IP / 非法前缀返回 false(安全跳过该规则)。
 */
export function ipInCidr(ip: string, cidr: string): boolean {
  const slash = cidr.indexOf('/')
  if (slash === -1) return false
  const base = parseIPv4(cidr.slice(0, slash))
  const ipInt = parseIPv4(ip)
  if (base === null || ipInt === null) return false
  const prefixStr = cidr.slice(slash + 1)
  if (!/^\d{1,2}$/.test(prefixStr)) return false
  const prefix = Number(prefixStr)
  if (prefix > 32) return false
  if (prefix === 0) return true
  const mask = (0xffffffff << (32 - prefix)) >>> 0
  return (ipInt & mask) === (base & mask)
}

// =============================================================================
// 1. checkQuota — 调用前检查 API Key 余额
// =============================================================================

/**
 * 调用前检查 API Key 余额是否允许调用。
 * estimatedTokens 用于预估是否够用(允许传入 0 = 不预检 token,只检查 Key 状态)。
 */
/**
 * 只读查询 Key 当前可花的「成本余额」(分),供媒体定价闸在调用上游前做余额预检。
 *
 * 媒体路径历史上是「先出图/出视频,成功后才 fire-and-forget 计费」,没有预扣。
 * 这里至少挡住“余额为 0 / 不够本次报价”的请求,避免生成完才发现扣不到钱。
 * 不做冻结:并发仍可能超支,真正的冻结要等媒体预扣凭证接入(后续项)。
 * 返回 null 表示 Key 不存在或已停用;unlimited=true 表示 -1 不限额度。
 */
export async function getSpendableCostBalance(
  apiKeyId: string,
): Promise<{ unlimited: boolean; cents: number } | null> {
  const [row] = await dbRead
    .select({
      id: developerApiKeys.id,
      status: developerApiKeys.status,
      costBalanceCents: developerApiKeys.costBalanceCents,
    })
    .from(developerApiKeys)
    .where(eq(developerApiKeys.id, apiKeyId))
    .limit(1)
  if (!row || row.status !== 'active') return null

  const groupInfo = await getKeyGroup(apiKeyId)
  if (groupInfo && groupInfo.enabled) {
    if (groupInfo.sharedCostBalanceCents === -1) return { unlimited: true, cents: 0 }
    return {
      unlimited: false,
      cents: Math.max(0, groupInfo.sharedCostBalanceCents),
    }
  }
  if (row.costBalanceCents === -1) return { unlimited: true, cents: 0 }
  return { unlimited: false, cents: Math.max(0, row.costBalanceCents) }
}

export async function checkQuota(
  apiKeyId: string,
  estimatedTokens = 0,
  options?: { clientIp?: string },
): Promise<CheckQuotaResult> {
  const [row] = await dbRead
    .select({
      id: developerApiKeys.id,
      userId: developerApiKeys.userId,
      status: developerApiKeys.status,
      tokenBalance: developerApiKeys.tokenBalance,
      costBalanceCents: developerApiKeys.costBalanceCents,
      // IP ACL + 限流窗口(B/C,2026-09-16 立)
      allowedIps: developerApiKeys.allowedIps,
      blockedIps: developerApiKeys.blockedIps,
      rateLimit5h: developerApiKeys.rateLimit5h,
      rateLimit1d: developerApiKeys.rateLimit1d,
      rateLimit7d: developerApiKeys.rateLimit7d,
    })
    .from(developerApiKeys)
    .where(eq(developerApiKeys.id, apiKeyId))
    .limit(1)

  if (!row) {
    return {
      allowed: false,
      reason: 'key_not_found',
      apiKeyId,
      userId: '',
      tokenBalance: 0,
      costBalanceCents: 0,
    }
  }
  if (row.status !== 'active') {
    return {
      allowed: false,
      reason: 'key_revoked',
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  // === IP ACL 运行时校验(C,2026-09-16 立):此前 allowedIps 只存取不校验 ===
  // 黑名单优先(命中 403);白名单存在且非空时,不在名单内即拒。
  // 匹配:精确 IP、IPv4 前缀通配('192.168.*')或 CIDR('192.168.1.0/24')(2026-09-19 补 CIDR)。
  const clientIp = options?.clientIp
  if (clientIp) {
    const ipMatches = (rule: string): boolean =>
      rule === clientIp ||
      (rule.endsWith('.*') && clientIp.startsWith(rule.slice(0, -1))) ||
      ipInCidr(clientIp, rule)
    const blockedList = Array.isArray(row.blockedIps) ? (row.blockedIps as unknown[]) : []
    if (blockedList.some((b) => typeof b === 'string' && ipMatches(b))) {
      return {
        allowed: false,
        reason: 'ip_blocked',
        apiKeyId: row.id,
        userId: row.userId,
        tokenBalance: row.tokenBalance,
        costBalanceCents: row.costBalanceCents,
      }
    }
    const allowedList = Array.isArray(row.allowedIps) ? (row.allowedIps as unknown[]) : []
    if (allowedList.length > 0 && !allowedList.some((a) => typeof a === 'string' && ipMatches(a))) {
      return {
        allowed: false,
        reason: 'ip_not_allowed',
        apiKeyId: row.id,
        userId: row.userId,
        tokenBalance: row.tokenBalance,
        costBalanceCents: row.costBalanceCents,
      }
    }
  }

  // === Key 级限流窗口(B,2026-09-16 立;F-620 改为准入原子占位) ===
  // checkKeyRateWindows 现在在单事务内对三窗口执行
  // 「INSERT ... ON CONFLICT DO UPDATE ... WHERE request_count < limit RETURNING」:
  // 判定与计数同一条语句完成,并发不超发;请求进入即计数,失败请求也计。
  // 全 NULL(存量 Key)时直接放行,零额外查询;同一请求内重复预检复用首次结果。
  const keyWindowLimits = {
    '5h': row.rateLimit5h,
    '1d': row.rateLimit1d,
    '7d': row.rateLimit7d,
  } as const
  const keyWindowCheck = await checkKeyRateWindows(row.id, keyWindowLimits)
  if (!keyWindowCheck.allowed) {
    return {
      allowed: false,
      reason: 'key_rate_window_exceeded',
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  // === 订阅窗口配额检查(2026-09-16 立)===
  // 订阅用户(存在活跃 api_subscriptions 且套餐配了日/周/月限额)除 Key 余额外,
  // 还受窗口额度约束(如"包月:每月 200 万 token,每日 20 万 token")。
  // 无活跃订阅或无窗口限额配置时直接放行 —— 存量用户与纯按量付费用户行为完全不变。
  const windowCheck = await checkSubscriptionWindowQuota(row.userId, Math.max(0, estimatedTokens))
  if (!windowCheck.allowed) {
    return {
      allowed: false,
      reason: 'subscription_window_exceeded',
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  // === 组池余额检查(2026-08-01 立,API Key 分组)===
  // 若 Key 所属组存在且 enabled,检查组池余额(sharedTokenBalance / sharedCostBalanceCents)
  // 而非 Key 个人余额。无组则走下方个人余额逻辑(向后兼容)。
  const groupInfo = await getKeyGroup(row.id)
  if (groupInfo && groupInfo.enabled) {
    if (groupInfo.sharedTokenBalance === -1 && groupInfo.sharedCostBalanceCents === -1) {
      return {
        allowed: true,
        apiKeyId: row.id,
        userId: row.userId,
        tokenBalance: groupInfo.sharedTokenBalance,
        costBalanceCents: groupInfo.sharedCostBalanceCents,
      }
    }
    if (
      groupInfo.sharedTokenBalance !== -1 &&
      estimatedTokens > 0 &&
      groupInfo.sharedTokenBalance < estimatedTokens
    ) {
      return {
        allowed: false,
        reason: 'no_balance_token',
        apiKeyId: row.id,
        userId: row.userId,
        tokenBalance: groupInfo.sharedTokenBalance,
        costBalanceCents: groupInfo.sharedCostBalanceCents,
      }
    }
    // F-718:成本余额 <= 0(0=耗尽,<0=欠费)即拒绝;-1 仍是不限哨兵,需豁免。
    if (groupInfo.sharedCostBalanceCents !== -1 && groupInfo.sharedCostBalanceCents <= 0) {
      return {
        allowed: false,
        reason: 'no_balance_cost',
        apiKeyId: row.id,
        userId: row.userId,
        tokenBalance: groupInfo.sharedTokenBalance,
        costBalanceCents: groupInfo.sharedCostBalanceCents,
      }
    }
    return {
      allowed: true,
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: groupInfo.sharedTokenBalance,
      costBalanceCents: groupInfo.sharedCostBalanceCents,
    }
  }

  // === 个人余额检查(无组,维持原逻辑,向后兼容)===
  // SDB-04(2026-11-08):-1 是"不限"哨兵(与订阅窗口 -1 同语义),必须先显式识别,
  // 否则 -1 < estimatedTokens 会把不限误判成超额,新 Key 订阅后 100% 被拒。
  // 只豁免 token 维度;cost 仍按原判据(0 = 耗尽)卡住真正的余额不足。
  const tokenUnlimited = row.tokenBalance === -1
  if (tokenUnlimited && row.costBalanceCents === -1) {
    return {
      allowed: true,
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  // token 余额检查(仅当 estimatedTokens > 0 时预检)
  if (!tokenUnlimited && estimatedTokens > 0 && row.tokenBalance < estimatedTokens) {
    return {
      allowed: false,
      reason: 'no_balance_token',
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  // cost 余额检查(<= 0 视为耗尽:F-718 起余额不足会扣成负数形成欠费,负值同样必须拒绝;
  // -1 为不限哨兵,需豁免)。>0 但无法预估单次成本时放行,由 recordCall 扣减时判定。
  if (row.costBalanceCents !== -1 && row.costBalanceCents <= 0) {
    return {
      allowed: false,
      reason: 'no_balance_cost',
      apiKeyId: row.id,
      userId: row.userId,
      tokenBalance: row.tokenBalance,
      costBalanceCents: row.costBalanceCents,
    }
  }

  return {
    allowed: true,
    apiKeyId: row.id,
    userId: row.userId,
    tokenBalance: row.tokenBalance,
    costBalanceCents: row.costBalanceCents,
  }
}

// =============================================================================
// 2. calculateCost — 按模型定价 × 网关倍率计算成本
// =============================================================================

/**
 * 去 LiteLLM 自定义前缀(stepfun/agnes),返回 DB 中存储的原始 model_id。
 * 用于 calculateCost 查 ai_model_config_models.modelId 时去前缀。
 *
 * 注意:仅去除 stepfun/agnes 两个自定义前缀,保留 openai/ 等 LiteLLM 原生前缀。
 */
/**
 * F-194(2026-11-13):计费口径单一来源。
 *
 * 模型映射(Key 级 > 用户级 > 全局)与官方名改写之后,真正发给上游的是 resolvedModel;
 * 预扣/结算/流水/缓存键必须全部用它,否则同一次调用会"按映射后价预扣、按原始模型价结算"。
 * 原始请求 model 只用于对外响应回显与 metadata 审计。
 * resolvedModel 缺失(未映射/解析失败)时回退原始 model。
 */
export function resolveBillingModel(requestedModel: string, resolvedModel?: string | null): string {
  const upstreamModel = (resolvedModel ?? '').trim()
  return upstreamModel.length > 0 ? upstreamModel : requestedModel
}

/**
 * 计算单次调用成本(分)。
 *
 * 查找顺序:
 * 1. aiPricing 表(全局定价,WHERE modelId = ? AND 当前生效)
 * 2. aiModelConfigModels 表(模型配置兜底,WHERE modelId = ? AND isRelayPublic = true)
 * 3. 默认(0 成本,免费模型)
 *
 * 网关倍率:从 aiModelConfigModels.relayPriceMultiplier 读取(默认 1.0)
 */
// ── 计费熔断(F,2026-09-16 立):定价查询缓存 + 降级标记,堵死免费敞口 ──
// 背景:此前 calculateCost 的定价查询失败(如 DB 抖动)时异常上抛,部分调用方
// catch 后降级放行;或两行查询均空 → basePrice=0 → 免费调用,形成
// "DB 一抖 = 白嫖一轮"的资金敞口。修复三层:
//   1. 查询成功写 5min 内存缓存;
//   2. 查询失败用 stale 缓存兜底(计费不中断,不产生新敞口);
//   3. 连缓存都没有 → source='unavailable',preDeductQuota 抛 BillingUnavailableError,
//      v1 网关 fail-closed 返回 503 —— 宁拒一次调用,不放一轮免费。
export class BillingUnavailableError extends Error {
  constructor(message = 'pricing_unavailable') {
    super(message)
    this.name = 'BillingUnavailableError'
  }
}

/** 模型既没有配置行也没有可匹配定价行:非无限额度 Key 一律拒绝,避免未知别名按 0 元放走。 */
export class ModelPricingMissingError extends Error {
  readonly model: string
  constructor(model: string) {
    super(`model_pricing_missing:${model}`)
    this.name = 'ModelPricingMissingError'
    this.model = model
  }
}

async function queryPricingRows(
  dbModelId: string,
  callType: PricingCallType = 'chat',
  providerHint?: string | null,
) {
  const modelRows = await dbRead
    .select({
      id: aiModelConfigModels.id,
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
      // 平台采购成本列(分/千 token):仅用于利润/毛利落账,不参与对客计费
      costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
      costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
      costSource: aiModelConfigModels.costSource,
      costEvidenceRef: aiModelConfigModels.costEvidenceRef,
      costVerifiedAt: aiModelConfigModels.costVerifiedAt,
      relayPriceMultiplier: aiModelConfigModels.relayPriceMultiplier,
      isRelayPublic: aiModelConfigModels.isRelayPublic,
      enabled: aiModelConfigModels.enabled,
      // 个人号池成本口径需要：所属 provider + 上游积分倍率（官方积分/千 token）
      providerCode: sql<string | null>`(select provider_code from ai_model_config where id = ${aiModelConfigModels.configId})`,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
    })
    .from(aiModelConfigModels)
    // 大小写不敏感查表:配置表保留官方大小写(如 Kuka-T),计费归一后为小写,旧 eq 会漏行导致丢倍率
    .where(sql`lower(${aiModelConfigModels.modelId}) = lower(${dbModelId})`)
    .orderBy(asc(aiModelConfigModels.id))
    .limit(50)
  const hint = normalizePersonalPoolProvider(providerHint)
  const providerRows = hint
    ? modelRows.filter(
        (row) => normalizePersonalPoolProvider((row as { providerCode?: string | null }).providerCode) === hint,
      )
    : []
  const modelRow = selectModelConfigRow(providerRows.length > 0 ? providerRows : modelRows)

  // 同一模型可能同时存在 per_image/per_video/per_call/token 多个 active 行:
  // 旧实现只按 effective_at 取最新一条,图片/视频可能落到 token 行(0 token ⇒ 0 元)。
  // 现在先按 callType 取兼容模式(同模式内仍按 effective_at 最新),没有再回退最新行。
  const rows = await dbRead
    .select({
      inputTokenPrice: aiPricing.inputTokenPrice,
      outputTokenPrice: aiPricing.outputTokenPrice,
      billingMode: aiPricing.billingMode,
      perUnitPrice: aiPricing.perUnitPrice,
      tieredCallPrices: aiPricing.tieredCallPrices,
      videoUnit: aiPricing.videoUnit,
      // 长上下文加价 + 推理输出倍率(G,2026-09-16)
      longContextMultiplier: aiPricing.longContextMultiplier,
      longContextThresholdTokens: aiPricing.longContextThresholdTokens,
      reasoningOutputMultiplier: aiPricing.reasoningOutputMultiplier,
    })
    .from(aiPricing)
    .where(
      and(
        // 同模型可能因上游目录大小写不同同时存在多行定价,统一大小写查表保证任何请求写法同价
        sql`lower(${aiPricing.modelId}) = lower(${dbModelId})`,
        sql`${aiPricing.effectiveAt} <= now()`,
        sql`(${aiPricing.expiresAt} IS NULL OR ${aiPricing.expiresAt} > now())`,
      ),
    )
    .orderBy(desc(aiPricing.effectiveAt), asc(aiPricing.modelId))
    .limit(20)

  const pricingRow = pickPricingRowForCallType(rows, callType)

  return { modelRow, pricingRow }
}

interface PricingCacheEntry {
  at: number
  modelRow: Awaited<ReturnType<typeof queryPricingRows>>['modelRow']
  pricingRow: Awaited<ReturnType<typeof queryPricingRows>>['pricingRow']
}
const pricingCache = new Map<string, PricingCacheEntry>()
const PRICING_CACHE_TTL_MS = 5 * 60_000

interface ProviderCostModelRow {
  inputPricePer1k?: number | string | null
  outputPricePer1k?: number | string | null
  costInputPricePer1k?: number | string | null
  costOutputPricePer1k?: number | string | null
  costSource?: string | null
  costEvidenceRef?: string | null
  costVerifiedAt?: Date | string | null
}

/** 配置成本列的分账口径：只有凭证齐全的真实采购/号池套餐才计入 actual，其余只作参考。 */
function configuredCostAccounting(modelRow: ProviderCostModelRow | null | undefined): {
  providerCostBasis: 'actual' | 'reference'
  providerCostSource: ModelCostSource
} {
  const source = effectiveRowCostSource(modelRow)
  return isVerifiedModelCostSource(source)
    ? { providerCostBasis: 'actual', providerCostSource: source }
    : { providerCostBasis: 'reference', providerCostSource: source }
}

/**
 * 在线采购成本(分):与 backfillCallCosts 同口径,但直接随调用落账,
 * 避免新调用只有收入没有成本、毛利看板覆盖率随时间衰减。
 *
 * - token 模式与 dynamic_cost 降级兜底:prompt/1000 × 采购入价 + completion/1000 × 采购出价;
 *   dynamic_cost 只是销售侧没拿到上游报价时按基础价兜底,上游仍按 token 计费,不能拿兜底实收反推成本;
 * - dynamic_cost 且上游回了真实 USD:按 USD × 汇率 × 100 记实际采购成本;
 * - 其余模式(按张/按次/按视频/积分):实收 × 模型成本/零售价比率;
 * - 模型配置无成本列且无真实 USD 时返回空,保持“成本未知”,不伪造 0。
 */
export function resolveProviderCost(args: {
  modelRow?: ProviderCostModelRow | null
  billingMode: CalculateCostResult['billingMode']
  promptTokens: number
  completionTokens: number
  totalCostCents: number
  dynamicCostUsd?: number | null
  cacheReadTokens?: number
  cacheCreationTokens?: number
  isFreeModel?: boolean
  providerCode?: string | null
  pointsMultiplier?: number | string | null
  credits?: number
}):
  | {
      providerCostCents: number
      providerCostBasis: 'actual' | 'reference'
      providerCostSource?: ModelCostSource
    }
  | Record<string, never> {
  // 个人号池优先按真实口径：Qoder 订阅覆盖 0 成本；WorkBuddy 0.25 分/积分、Trae 2.5 分/积分。
  // 有上游 credits 时优先 credits × 对应积分采购价；否则用配置分项成本列；
  // 不再拿 points_multiplier（已是售价）当积分倍率，否则会把成本高估数十倍。
  const personalProvider = normalizePersonalPoolProvider(args.providerCode)
  if (personalProvider) {
    const rate = personalPoolCreditCostCents(personalProvider) ?? 0
    const credits = Math.max(0, args.credits ?? 0)
    if (credits > 0 && rate > 0) {
      return {
        providerCostCents: roundCents(credits * rate),
        providerCostBasis: 'actual',
        providerCostSource: 'account_pool_package',
      }
    }
    const costIn = Number(args.modelRow?.costInputPricePer1k ?? 0)
    const costOut = Number(args.modelRow?.costOutputPricePer1k ?? 0)
    if (Number.isFinite(costIn) && Number.isFinite(costOut) && (costIn > 0 || costOut > 0)) {
      const costCents =
        (Math.max(0, args.promptTokens) / 1000) * Math.max(0, costIn) +
        (Math.max(0, args.completionTokens) / 1000) * Math.max(0, costOut)
      return {
        providerCostCents: roundCents(costCents),
        ...configuredCostAccounting(args.modelRow),
      }
    }
    // Qoder 由自有订阅覆盖：只有拿到真实 credits 或配置成本时才记成本，否则保持“未知”
    if (personalProvider === 'qoder') {
      return credits > 0
        ? {
            providerCostCents: 0,
            providerCostBasis: 'actual',
            providerCostSource: 'account_pool_package',
          }
        : {}
    }
  }
  const personalPoolCost = computePersonalPoolCostCents({
    provider: args.providerCode,
    promptTokens: args.promptTokens,
    completionTokens: args.completionTokens,
    upstreamCredits: args.credits,
    upstreamMultiplier: null,
  })
  if (personalPoolCost !== null) {
    return {
      providerCostCents: roundCents(personalPoolCost),
      providerCostBasis: 'actual',
      providerCostSource: 'account_pool_package',
    }
  }
  const dynamicUsd =
    typeof args.dynamicCostUsd === 'number' &&
    Number.isFinite(args.dynamicCostUsd) &&
    args.dynamicCostUsd > 0
      ? args.dynamicCostUsd
      : null
  if (args.billingMode === 'dynamic_cost' && dynamicUsd !== null) {
    return {
      providerCostCents: roundCents(dynamicUsd * usdToCny() * 100),
      providerCostBasis: 'actual',
      providerCostSource: 'dynamic_upstream',
    }
  }
  // 免费模型(:free)上游未回传 USD 成本时,真实采购成本就是 0;
  // 显式落 0 让毛利看板有成本口径,不再留下"成本未知"缺口。
  if (args.billingMode === 'dynamic_cost' && args.isFreeModel === true) {
    return {
      providerCostCents: 0,
      providerCostBasis: 'actual',
      providerCostSource: 'dynamic_upstream',
    }
  }

  const costIn = nonNegativeNumber(args.modelRow?.costInputPricePer1k)
  const costOut = nonNegativeNumber(args.modelRow?.costOutputPricePer1k)
  if (costIn === null && costOut === null) return {}

  if (args.billingMode === 'token' || args.billingMode === 'dynamic_cost') {
    // 采购成本与销售侧同口径拆分缓存读写:缓存命中按 0.1×入价、缓存写入按 1.25×入价,
    // 不再把缓存命中的全部 prompt 按原价计成本,避免毛利监控对缓存型调用虚报亏损。
    const promptTokens = Math.max(0, args.promptTokens)
    const cacheReadTokens = Math.min(Math.max(0, args.cacheReadTokens ?? 0), promptTokens)
    const cacheCreationTokens = Math.min(
      Math.max(0, args.cacheCreationTokens ?? 0),
      Math.max(0, promptTokens - cacheReadTokens),
    )
    const normalInputTokens = Math.max(0, promptTokens - cacheReadTokens - cacheCreationTokens)
    const providerCostCents = roundCents(
      (normalInputTokens / 1000) * (costIn ?? 0) +
        (cacheReadTokens / 1000) * (costIn ?? 0) * 0.1 +
        (cacheCreationTokens / 1000) * (costIn ?? 0) * 1.25 +
        (args.completionTokens / 1000) * (costOut ?? 0),
    )
    return { providerCostCents, ...configuredCostAccounting(args.modelRow) }
  }

  const inputPrice = nonNegativeNumber(args.modelRow?.inputPricePer1k) ?? 0
  const outputPrice = nonNegativeNumber(args.modelRow?.outputPricePer1k) ?? 0
  let costRatio: number | null = null
  if (inputPrice > 0 && costIn !== null) costRatio = costIn / inputPrice
  else if (outputPrice > 0 && costOut !== null) costRatio = costOut / outputPrice
  if (costRatio === null) return {}
  return {
    providerCostCents: roundCents(args.totalCostCents * costRatio),
    ...configuredCostAccounting(args.modelRow),
  }
}

export async function calculateCost(
  model: string,
  promptTokens: number,
  completionTokens: number,
  options?: CalculateCostCacheOptions,
  userId?: string,
): Promise<CalculateCostResult> {
  // P0-5 修复(2026-07-30):去 LiteLLM 前缀(stepfun/agnes)再查 DB,
  // 因为 DB ai_model_config_models.model_id 存的是不带前缀的原始 model 名。
  // 2026-09-13:追加官方名归一,客户端任意大小写都能命中(计费漏损兜底)。
  let dbModelId = normalizeModelId(stripLiteLLMPrefix(model))
  const callType = options?.callType ?? 'chat'
  // 实际命中的平台（显式 providerCode 优先，其次模型 provider/ 前缀）；
  // 同模型跨平台时用于选对配置行，并判定个人号池采购成本口径。
  const providerHint =
    (options?.providerCode?.trim() ||
      (model.includes('/') ? (model.split('/')[0] ?? '') : '') ||
      '')
      .toLowerCase() || undefined
  // 缓存必须按 callType 分键:同一个模型 image/chat 命中的定价行不同,共用一个键会互相污染。
  let pricingKey = `${dbModelId}::${callType}::${providerHint ?? ''}`

  // 1+2. 定价查询(带 5min 内存缓存,计费熔断见上方 F 注释)
  let modelRow: PricingCacheEntry['modelRow']
  let pricingRow: PricingCacheEntry['pricingRow']
  let pricingDegraded = false
  try {
    let fresh = await queryPricingRows(dbModelId, callType, providerHint)
    // /v1 路由（relay-channel-router）会按最后一个 `/` 取裸模型名选渠道，但计费此前按原始
    // 请求名精确查表：客户端只要把模型写成 `workbuddy/step-5`、`zhipu/glm-5.4` 等带供应
    // 商前缀的形态，路由能用、定价却查不到 → source=default 全 0 元免费放行。
    // 精确查不到时必须按与路由一致的剥前缀口径回退，避免同一模型两个名字两套价格。
    // 另外精确行若只有 0 价的配置占位且没有定价行，也继续回退找真正带价的那一行。
    const exactPrice =
      Math.max(0, Number(fresh.modelRow?.inputPricePer1k ?? 0)) +
      Math.max(0, Number(fresh.modelRow?.outputPricePer1k ?? 0))
    const needsAliasFallback =
      !fresh.modelRow || (!fresh.pricingRow && fresh.modelRow !== undefined && exactPrice <= 0)
    if (needsAliasFallback && dbModelId.includes('/')) {
      const parts = dbModelId.split('/').filter(Boolean)
      for (let i = 1; i < parts.length; i += 1) {
        const aliasModelId = normalizeModelId(parts.slice(i).join('/'))
        if (!aliasModelId || aliasModelId === dbModelId) continue
        const aliasFresh = await queryPricingRows(aliasModelId, callType, providerHint)
        if (aliasFresh.pricingRow || aliasFresh.modelRow) {
          dbModelId = aliasModelId
          pricingKey = `${dbModelId}::${callType}::${providerHint ?? ''}`
          fresh = aliasFresh
          break
        }
      }
    }
    modelRow = fresh.modelRow
    pricingRow = fresh.pricingRow
    pricingCache.set(pricingKey, { at: Date.now(), modelRow, pricingRow })
  } catch (e) {
    const cached = pricingCache.get(pricingKey)
    if (cached && Date.now() - cached.at < PRICING_CACHE_TTL_MS) {
      modelRow = cached.modelRow
      pricingRow = cached.pricingRow
      logger.warn('[billing] 定价查询失败,使用 5min 内缓存兜底(计费不中断)', {
        model: dbModelId,
        err: errorMessage(e),
      })
    } else {
      pricingDegraded = true
      logger.error('[billing] 定价查询失败且无缓存,本次计费标记 unavailable(v1 侧 fail-closed)', {
        model: dbModelId,
        err: errorMessage(e),
      })
    }
  }

  // 解析倍率(字符串 numeric(10,4) → number,默认 1.0;0/负数/非法值统一按 1 倍,与公开目录同源)
  let multiplier = resolveRelayPriceMultiplier(modelRow?.relayPriceMultiplier)

  // 用户计费分组倍率(2026-08-01 立):userId 传入时查分组倍率并叠加
  // 网关倍率 × 用户分组倍率 = 实际计费倍率(如 svip 组 gpt-4o = 1.0 × 0.8 = 0.8)
  if (userId) {
    // 2026-09-13 修复(回归复现):必须用归一后的 dbModelId 查询,与上方 aiPricing /
    // aiModelConfigModels 及 getCurrentTierMultiplier 同一键空间——否则客户端大小写
    // 与分组覆盖倍率配置不一致时静默取不到覆盖(少收/多收)。
    const groupMultiplier = await getUserModelMultiplier(userId, dbModelId)
    multiplier *= groupMultiplier
  }

  // 阶梯计价倍率(2026-08-01 立):userId 传入时查当月阶梯倍率并叠加
  // 网关倍率 × 用户分组倍率 × 阶梯倍率 = 实际计费倍率(如 gpt-4o 月用 200 万 = 1.0 × 1.0 × 0.9 = 0.9)
  if (userId) {
    const tier = await getCurrentTierMultiplier(userId, dbModelId)
    multiplier *= tier.multiplier
  }

  // 分时(高峰/低谷)倍率(2026-09-16 立):按 UTC+8 星期 + 时段命中规则后叠加,命中即用不叠加。
  // 作为倍率链最后一环(网关 × 分组 × 阶梯 × 分时),与对外公示的高峰倍率口径一致。
  // 无启用规则(或全部未命中)时恒为 1,既有账单金额完全不变;服务异常亦降级为 1。
  const peak = await resolvePeakMultiplier(dbModelId)
  const peakMultiplier = peak.multiplier
  multiplier *= peakMultiplier

  // 长上下文加价(G,2026-09-16):promptTokens 超过阈值时倍率链再乘 longContextMultiplier。
  // 未配置(NULL)视为不启用;阈值未配置默认 200K。作为倍率链第 5 环,与公示口径一致。
  if (
    pricingRow?.longContextMultiplier !== null &&
    pricingRow?.longContextMultiplier !== undefined &&
    Number(pricingRow.longContextMultiplier) > 1 &&
    promptTokens > Number(pricingRow.longContextThresholdTokens ?? 200_000)
  ) {
    multiplier *= Number(pricingRow.longContextMultiplier)
  }

  let baseInputPricePer1k = 0
  let baseOutputPricePer1k = 0
  let configBaseUsed = false
  // 计费熔断(F,2026-09-16):定价查询失败且无缓存时标记 unavailable,
  // preDeductQuota 据此抛 BillingUnavailableError,v1 网关返回 503 宁拒不放。
  let source: CalculateCostResult['source'] = pricingDegraded ? 'unavailable' : 'default'
  let billingMode: CalculateCostResult['billingMode'] = 'token'
  const units = Math.max(0, Math.ceil(options?.units ?? 1))

  // ── 积分维度成本(F-720,2026-11-14)──
  // Qoder 类上游 usage 的 token 字段恒 0,真实扣减量在 credits(x_qoder_credits /
  // usage.credits)。此前 credits 只进回包 usage,不进计费 ⇒ 该维度完全未计费。
  // 单价:① 定价行 billingMode='per_credit' 的 perUnitPrice(分/积分);
  //      ② 否则按 docs/credit-pricing.md 已确立的口径「1 积分 = 1 分钱」。
  // 与 token 成本并存:token 有真值时两者相加,credits 上游(token=0)时即唯一成本。
  const credits = Math.max(0, options?.credits ?? 0)
  const creditsUnitCents =
    credits > 0
      ? pricingRow?.billingMode === 'per_credit' && Number(pricingRow.perUnitPrice) > 0
        ? Number(pricingRow.perUnitPrice)
        : CREDITS_UNIT_CENTS
      : 0
  const creditsCostCents = credits > 0 ? roundCents(creditsUnitCents * credits * multiplier) : 0
  // 审计字段:仅在确有积分扣减时挂上(缺失即"本次无积分维度",与 0 区分)
  const creditsPart =
    credits > 0 ? { creditsApplied: credits, creditsUnitCents, creditsCostCents } : {}
  // per_credit 是"按积分计价"的 token 模式变体,不参与下方 per_image/per_video/per_call 分支
  const creditsPricedRow = pricingRow?.billingMode === 'per_credit'

  if (pricingRow) {
    billingMode = (pricingRow.billingMode as CalculateCostResult['billingMode']) ?? 'token'
    if (billingMode === 'token') {
      // token 计费基础价与公开目录共用同一判据：优先渠道配置售价（成本×3 真源），
      // 配置行缺价才回落 ai_pricing；避免旧全局定价行盖掉 SwiftAPI 等渠道的修正价。
      const resolvedBase = resolvePublicDisplayBasePrices({
        configInput: modelRow?.inputPricePer1k,
        configOutput: modelRow?.outputPricePer1k,
        pricingRow,
      })
      baseInputPricePer1k = resolvedBase.inputBase
      baseOutputPricePer1k = resolvedBase.outputBase
      const hasConfigPrice =
        Number(modelRow?.inputPricePer1k ?? 0) > 0 && Number(modelRow?.outputPricePer1k ?? 0) > 0
      configBaseUsed = hasConfigPrice
      source = hasConfigPrice ? 'model_config' : 'ai_pricing'
    } else {
      baseInputPricePer1k = pricingRow.inputTokenPrice
      baseOutputPricePer1k = pricingRow.outputTokenPrice
      source = 'ai_pricing'
    }
  } else if (modelRow) {
    baseInputPricePer1k = Number(modelRow.inputPricePer1k ?? 0)
    baseOutputPricePer1k = Number(modelRow.outputPricePer1k ?? 0)
    configBaseUsed = baseInputPricePer1k > 0 && baseOutputPricePer1k > 0
    source = 'model_config'
  }

  // 限时活动折扣(2026-12-26):与后台模型页、公开目录和消费端扣费同源。
  // 只有真实活动命中的 token 模型打折，折后受成本×1.8 保底；无活动时原价不变。
  if (billingMode === 'token' && (baseInputPricePer1k > 0 || baseOutputPricePer1k > 0)) {
    const promo = await getActivePointsPromotionForModel(dbModelId)
    if (promo && promo.discountMultiplier < 1) {
      const costIn = nonNegativeNumber(modelRow?.costInputPricePer1k)
      const costOut = nonNegativeNumber(modelRow?.costOutputPricePer1k)
      const hasConfigCost =
        configBaseUsed &&
        costIn !== null &&
        costOut !== null &&
        (costIn > 0 || costOut > 0)
      const promoted = applySplitTokenPromotion(
        {
          inputPointsPer1k: baseInputPricePer1k,
          outputPointsPer1k: baseOutputPricePer1k,
          inputCostPer1k: costIn ?? 0,
          outputCostPer1k: costOut ?? 0,
          costBasis: hasConfigCost ? 'config' : 'points_3x',
        },
        promo.discountMultiplier,
      )
      baseInputPricePer1k = promoted.inputPointsPer1k
      baseOutputPricePer1k = promoted.outputPointsPer1k
    }
  }

  // ── 动态成本计费(2026-11-14 立;2026-11-26 收口)──
  // 无公开报价的模型不写固定单价,按本次调用上游回传的真实成本 × PROFIT_FACTOR × 倍率链记账。
  // 上游未回传(或非正数)时,优先用该模型的正标价按 token 计费——OpenRouter 的
  // -100000 哨兵价会被 Math.max(0) 归零,因此不会把负价当成收入;标价也缺失时才落到
  // 平台最低 1 分/次兜底,避免 14 个动态模型全部按 1 分钱跑真实流量。
  if (pricingRow && billingMode === 'dynamic_cost') {
    const rawUsd = options?.upstreamCostUsd
    const usd = typeof rawUsd === 'number' && Number.isFinite(rawUsd) && rawUsd > 0 ? rawUsd : null
    const dynamicCostCents =
      usd !== null ? roundCents(usd * usdToCny() * 100 * PROFIT_FACTOR * multiplier) : 0
    // ai_pricing 的动态成本行只登记了计费模式,标价列常为 0;上游没有回传 USD 时，
    // 若配置表里有平台零售标价必须兜底使用（否则所有付费动态模型都按 1 分/次卖，
    // 长上下文一次就倒挂）。配置也为 0 的免费模型才继续落到最低 1 分/次。
    const configInputPrice = Math.max(0, Number(modelRow?.inputPricePer1k ?? 0) || 0)
    const configOutputPrice = Math.max(0, Number(modelRow?.outputPricePer1k ?? 0) || 0)
    const listInputPricePer1k =
      Math.max(0, Number(baseInputPricePer1k) || 0) || configInputPrice
    const listOutputPricePer1k =
      Math.max(0, Number(baseOutputPricePer1k) || 0) || configOutputPrice
    const listInputCostCents =
      usd === null ? roundCents(((listInputPricePer1k * promptTokens) / 1000) * multiplier) : 0
    const listOutputCostCents =
      usd === null ? roundCents(((listOutputPricePer1k * completionTokens) / 1000) * multiplier) : 0
    const listTokenCostCents = roundCents(listInputCostCents + listOutputCostCents)
    const total =
      usd !== null
        ? roundCents(dynamicCostCents + creditsCostCents)
        : listTokenCostCents > 0
          ? roundCents(listTokenCostCents + creditsCostCents)
          : roundCents(DYNAMIC_COST_FALLBACK_CENTS * multiplier + creditsCostCents)
    if (usd === null && listTokenCostCents <= 0 && shouldWarnDynamicFallback(dbModelId)) {
      logger.warn('[billing] 动态成本模型未回传上游成本且无正标价,按最低 1 分/次兜底', {
        model: dbModelId,
        promptTokens,
        completionTokens,
      })
    }
    return {
      inputCostCents: listInputCostCents,
      outputCostCents: listOutputCostCents,
      totalCostCents: total,
      cacheReadCostCents: 0,
      cacheCreationCostCents: 0,
      multiplier,
      peakMultiplier,
      baseInputPricePer1k: listInputPricePer1k,
      baseOutputPricePer1k: listOutputPricePer1k,
      source,
      billingMode: 'dynamic_cost',
      unitsApplied: 0,
      ...(usd !== null ? { dynamicCostUsd: usd, dynamicCostCents } : { dynamicCostFallback: true }),
      ...creditsPart,
      ...resolveProviderCost({
        modelRow,
        billingMode: 'dynamic_cost',
        promptTokens,
        completionTokens,
        totalCostCents: total,
        dynamicCostUsd: usd,
        isFreeModel: /:free$/i.test(dbModelId),
        providerCode: modelRow?.providerCode ?? providerHint ?? null,
        pointsMultiplier: modelRow?.pointsMultiplier ?? null,
        credits,
      }),
    }
  }

  // ── 多模态计费分支(2026-09-13):per_image / per_video / per_call ──
  // 仅当定价行声明了对应 billingMode 且请求 callType 匹配时生效;
  // 不匹配(如 image 端点打到 token 价模型)回退 token 计费,调用方应保证定价行正确。
  if (pricingRow && billingMode !== 'token' && !creditsPricedRow) {
    if (billingMode === 'per_image' && callType === 'image') {
      const unit = pricingRow.perUnitPrice ?? 0
      const total = Math.max(0, roundCents(unit * units * multiplier + creditsCostCents))
      return {
        inputCostCents: 0,
        outputCostCents: 0,
        totalCostCents: total,
        cacheReadCostCents: 0,
        cacheCreationCostCents: 0,
        multiplier,
        peakMultiplier,
        baseInputPricePer1k: 0,
        baseOutputPricePer1k: 0,
        source,
        billingMode,
        unitsApplied: units,
        ...creditsPart,
        ...resolveProviderCost({
          modelRow,
          billingMode,
          promptTokens,
          completionTokens,
          totalCostCents: total,
          providerCode: modelRow?.providerCode ?? providerHint ?? null,
          pointsMultiplier: modelRow?.pointsMultiplier ?? null,
          credits,
        }),
      }
    }

    if (billingMode === 'per_video' && callType === 'video') {
      const unit = pricingRow.perUnitPrice ?? 0
      const vUnit = pricingRow.videoUnit === 'second' ? 'second' : 'call'
      const applied = vUnit === 'second' ? units : 1
      const total = Math.max(0, roundCents(unit * applied * multiplier + creditsCostCents))
      return {
        inputCostCents: 0,
        outputCostCents: 0,
        totalCostCents: total,
        cacheReadCostCents: 0,
        cacheCreationCostCents: 0,
        multiplier,
        peakMultiplier,
        baseInputPricePer1k: 0,
        baseOutputPricePer1k: 0,
        source,
        billingMode,
        unitsApplied: applied,
        ...creditsPart,
        ...resolveProviderCost({
          modelRow,
          billingMode,
          promptTokens,
          completionTokens,
          totalCostCents: total,
          providerCode: modelRow?.providerCode ?? providerHint ?? null,
          pointsMultiplier: modelRow?.pointsMultiplier ?? null,
          credits,
        }),
      }
    }

    if (billingMode === 'per_call') {
      // 分档按请求上下文(promptTokens);image/video 端点打到 per_call 模型时
      // promptTokens 为 0 → 命中 le256k 档(即基础档价),不额外惩罚。
      // 2026-11-26:三档价缺失时回退 per_unit_price(音频/声纹等按次行只配了单价,
      // 旧实现直接落 token 分支,0 token ⇒ 0 元,公开音频端点会被定价闸判成未定价)。
      const picked =
        pickPerCallPrice(pricingRow.tieredCallPrices, promptTokens) ??
        (Number(pricingRow.perUnitPrice) > 0
          ? { price: Number(pricingRow.perUnitPrice), tier: 'le256k' as const }
          : null)
      if (picked) {
        const total = Math.max(0, roundCents(picked.price * units * multiplier + creditsCostCents))
        return {
          inputCostCents: 0,
          outputCostCents: 0,
          totalCostCents: total,
          cacheReadCostCents: 0,
          cacheCreationCostCents: 0,
          multiplier,
          peakMultiplier,
          baseInputPricePer1k: 0,
          baseOutputPricePer1k: 0,
          source,
          billingMode,
          unitsApplied: units,
          callTier: picked.tier,
          ...creditsPart,
          ...resolveProviderCost({
            modelRow,
            billingMode,
            promptTokens,
            completionTokens,
            totalCostCents: total,
          }),
        }
      }
      // 三档价未配置 → 回退 token 计费(避免免费敞口),调用方可据此告警
      billingMode = 'token'
    }
    // per_image/per_video 与 callType 不匹配 → 落到下方 token 计费兜底
  }

  // 成本 = (inputPrice × promptTokens/1000 + outputPrice × completionTokens/1000) × multiplier
  // 单位:分(2026-09-13 起保留 6 位小数,roundCents 消除浮点噪声;不再整数取整)
  //
  // prompt cache 折扣计费(2026-07-31 立,OpenAI/Claude 标准):
  //   - cacheReadTokens:按 input price × 0.1 计费(10% 折扣,命中已缓存的 prompt)
  //   - cacheCreationTokens:按 input price × 1.25 计费(25% 加价,首次写入缓存)
  //   - 普通 input tokens = promptTokens - cacheReadTokens - cacheCreationTokens(按原价)
  //
  // 边界保护:cacheReadTokens + cacheCreationTokens > promptTokens 时 clamp 到 promptTokens
  // (异常输入防止负数普通 input tokens)
  const rawCacheReadTokens = Math.max(0, options?.cacheReadTokens ?? 0)
  const rawCacheCreationTokens = Math.max(0, options?.cacheCreationTokens ?? 0)
  const cacheReadTokens = Math.min(rawCacheReadTokens, promptTokens)
  const cacheCreationTokens = Math.min(
    rawCacheCreationTokens,
    Math.max(0, promptTokens - cacheReadTokens),
  )
  const normalInputTokens = Math.max(0, promptTokens - cacheReadTokens - cacheCreationTokens)

  const rawNormalInputCost = (baseInputPricePer1k * normalInputTokens) / 1000
  const rawCacheReadCost = (baseInputPricePer1k * cacheReadTokens * 0.1) / 1000
  const rawCacheCreationCost = (baseInputPricePer1k * cacheCreationTokens * 1.25) / 1000
  const rawOutputCost = (baseOutputPricePer1k * completionTokens) / 1000
  // 推理输出倍率(G,2026-09-16):仅作用于 completionTokens 分量(推理模型输出上浮),
  // 不影响输入/缓存分量;未配置或非法值一律按 1。
  const reasoningRaw = Number(pricingRow?.reasoningOutputMultiplier ?? 1)
  const reasoningOutputMultiplier =
    Number.isFinite(reasoningRaw) && reasoningRaw > 0 ? reasoningRaw : 1
  const inputCostCents = roundCents(rawNormalInputCost * multiplier)
  const cacheReadCostCents = roundCents(rawCacheReadCost * multiplier)
  const cacheCreationCostCents = roundCents(rawCacheCreationCost * multiplier)
  const outputCostCents = roundCents(rawOutputCost * multiplier * reasoningOutputMultiplier)
  const tokenCostCents =
    inputCostCents + cacheReadCostCents + cacheCreationCostCents + outputCostCents

  // 积分维度成本已在上方按同一倍率链算好(creditsCostCents),此处只做合计。
  const totalCostCents = roundCents(tokenCostCents + creditsCostCents)

  return {
    inputCostCents,
    outputCostCents,
    totalCostCents,
    cacheReadCostCents,
    cacheCreationCostCents,
    multiplier,
    peakMultiplier,
    baseInputPricePer1k,
    baseOutputPricePer1k,
    source,
    billingMode: 'token',
    unitsApplied: 0,
    ...creditsPart,
    ...resolveProviderCost({
      modelRow,
      billingMode: 'token',
      promptTokens,
      completionTokens,
      totalCostCents,
      cacheReadTokens,
      cacheCreationTokens,
      providerCode: modelRow?.providerCode ?? providerHint ?? null,
      pointsMultiplier: modelRow?.pointsMultiplier ?? null,
      credits,
    }),
  }
}

// =============================================================================
// 2b. BYOK 自带密钥计费(2026-07-30 立;2026-12-21 起永久免手续费)
// =============================================================================
// 用户用自己的 API Key 调用大厂模型,大厂直接扣用户账户,平台不收任何手续费。
// 免费与付费 provider 的平台手续费均恒为 0,平台不赚取任何差价。
// =============================================================================

/**
 * 判断模型是否属于免费 provider(自带密钥调用同样免手续费,仅用于标记渠道属性)。
 * 前缀清单单源见 free-provider-prefixes。
 */
export function isFreeProvider(model: string): boolean {
  return isFreeProviderModel(model)
}

/**
 * 模型名 → provider_code 映射(与 ai-service 侧 llm_gateway.py 的 _model_to_provider_code 一致)。
 * 用于 BYOK 模式下查 ai_model_config 中用户私有配置,
 * 以及写入 llm_call_logs.provider_code 审计字段。
 * 只覆盖主要厂商,未命中默认 'openai'。
 */
export function modelToProviderCode(model: string): string {
  const m = model.toLowerCase()
  const prefixMap: Record<string, string> = {
    'byok/': 'byok',
    'siliconflow-byok/': 'siliconflow-byok',
    'stepfun/': 'stepfun',
    'doubao/': 'doubao',
    'agnes/': 'agnes',
    'deepseek-': 'deepseek',
    'glm-': 'zhipu',
    qwen: 'alibaba',
    'moonshot-': 'moonshot',
    'kimi-': 'moonshot',
    'doubao-': 'bytedance',
    'gpt-': 'openai',
    'o1-': 'openai',
    'o3-': 'openai',
    'o4-': 'openai',
    'claude-': 'anthropic',
    'gemini-': 'google',
    'groq/': 'groq',
    'openrouter/': 'openrouter',
  }
  for (const [prefix, code] of Object.entries(prefixMap)) {
    if (m.startsWith(prefix)) return code
  }
  return 'openai'
}

/** BYOK 成本计算结果 */
interface ByokCostResult {
  /** 大厂上游原价(分,用户直接付给大厂,平台不碰) */
  upstreamCostCents: number
  /** 平台手续费(分,永久为 0) */
  platformFeeCents: number
  /** 平台手续费率(永久为 0,仅保留字段兼容旧调用方) */
  commissionRate: number
  /** 基础输入单价(分/千 token) */
  baseInputPricePer1k: number
  /** 基础输出单价(分/千 token) */
  baseOutputPricePer1k: number
  /** 定价来源:'ai_pricing' | 'model_config' | 'default' */
  source: 'ai_pricing' | 'model_config' | 'default'
  /** 是否免费 provider */
  isFree: boolean
}

/**
 * 计算 BYOK 调用成本(分)。
 *
 * 复用 calculateCost 的定价查询逻辑(aiPricing 优先 → aiModelConfigModels 兜底 → 默认 0),
 * 但**不乘网关倍率**(BYOK 模式用户用自己的 key,平台不参与上游定价)。
 *
 * - upstreamCostCents = roundCents(baseInput × promptTokens/1000 + baseOutput × completionTokens/1000)
 * - isFree = isFreeProvider(model)
 * - platformFeeCents 恒为 0(2026-12-21 起自带密钥调用永久免手续费,不再读取历史抽成率)
 */
export async function calculateByokCost(
  model: string,
  promptTokens: number,
  completionTokens: number,
  _legacyCommissionRate?: number,
): Promise<ByokCostResult> {
  const dbModelId = normalizeModelId(stripLiteLLMPrefix(model))

  const [modelRow] = await dbRead
    .select({
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
    })
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.modelId, dbModelId))
    .limit(1)

  const [pricingRow] = await dbRead
    .select({
      inputTokenPrice: aiPricing.inputTokenPrice,
      outputTokenPrice: aiPricing.outputTokenPrice,
    })
    .from(aiPricing)
    .where(
      and(
        eq(aiPricing.modelId, dbModelId),
        sql`${aiPricing.effectiveAt} <= now()`,
        sql`(${aiPricing.expiresAt} IS NULL OR ${aiPricing.expiresAt} > now())`,
      ),
    )
    .orderBy(desc(aiPricing.effectiveAt))
    .limit(1)

  let baseInputPricePer1k = 0
  let baseOutputPricePer1k = 0
  let source: ByokCostResult['source'] = 'default'

  if (pricingRow) {
    baseInputPricePer1k = pricingRow.inputTokenPrice
    baseOutputPricePer1k = pricingRow.outputTokenPrice
    source = 'ai_pricing'
  } else if (modelRow) {
    baseInputPricePer1k = Number(modelRow.inputPricePer1k ?? 0)
    baseOutputPricePer1k = Number(modelRow.outputPricePer1k ?? 0)
    source = 'model_config'
  }

  const upstreamCostCents = roundCents(
    (baseInputPricePer1k * promptTokens) / 1000 + (baseOutputPricePer1k * completionTokens) / 1000,
  )
  const isFree = isFreeProvider(model)

  return {
    upstreamCostCents,
    platformFeeCents: 0,
    commissionRate: 0,
    baseInputPricePer1k,
    baseOutputPricePer1k,
    source,
    isFree,
  }
}

/**
 * 判断指定用户对模型是否走 BYOK 模式。
 * 查 ai_model_config WHERE owner_uuid = userId AND provider_code = modelToProviderCode(model) AND enabled = true,
 * 返回是否有用户私有配置(有 = BYOK 模式,无 = 网关模式)。
 */
export async function isByokCall(userId: string, model: string): Promise<boolean> {
  const providerCode = modelToProviderCode(model)
  const [row] = await dbRead
    .select({ id: aiModelConfig.id })
    .from(aiModelConfig)
    .where(
      and(
        eq(aiModelConfig.ownerUuid, userId),
        eq(aiModelConfig.providerCode, providerCode),
        eq(aiModelConfig.enabled, true),
      ),
    )
    .limit(1)
  return !!row
}

/**
 * 历史兼容接口:自带密钥调用已永久免手续费,无论 provider 配置如何均返回 0。
 * 保留导出仅为兼容旧脚本与历史调用方,不再读取数据库中的历史抽成配置。
 */
export async function getByokCommissionRate(_providerCode: string): Promise<number> {
  return 0
}

// =============================================================================
// 3. recordCall — 调用后写入 llm_call_logs + 扣减 API Key 余额
// =============================================================================

/**
 * 调用后记录流水 + 扣减余额 + 累计已用统计。
 *
 * 幂等性:llm_call_logs 每次 call 写一行(无去重),developerApiKeys 余额原子扣减。
 * 失败容错:写流水失败不抛错(只 log),扣减失败也不抛错(避免影响已返回给用户的响应)。
 */
/**
 * D172:落库前把"这一轮的 trace id"定下来,只有三种答案。
 *
 * 判序是刻意的:
 *  1. 调用方**显式给了**(含显式 `null`)⇒ 用它,不再猜。后台补账/批量重放这类调用方
 *     手里没有本轮请求,给它一个"自己声明没有"的出口,免得把"没传"读成"有"。
 *  2. 没给 ⇒ 从 principal ALS 里的 request 现取。`recordCall` 大多在请求生命周期内
 *     **同步**进入(`void recordCall({...})`),此刻 ALS 仍在,所以 15+ 个调用点
 *     一行都不用改就能带上编号;ALS 不在(非 HTTP 入口)自然落到第 3 档。
 *  3. 都拿不到 ⇒ NULL。**NULL 是"这条记录没有关联键"这个事实**,不写一个自造的 id 顶上
 *     —— 自造的编号会让排查时把两条无关调用读成同一条。
 */
export function resolveTraceId(explicit?: string | null): string | null {
  if (explicit !== undefined) return explicit
  const scope = currentPrincipalScope()
  return scope?.request ? traceIdFromRequest(scope.request) : null
}

export interface HandedOnAttemptRecord {
  providerCode: string
  accountRef?: string
  model: string
  httpStatus?: number
  error?: string
  latencyMs: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

function nonNegativeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0
}

/**
 * 第 290 批（对标 Magpie handed_on）：挑出被转交给下一个候选的失败尝试。
 * 最终成功/部分成功时，全部 failed 尝试都是 handed_on；最终 error 时最后一次 failed
 * 尝试就是“本次请求失败”本体（由主行记录），只把它之前的 failed 尝试另落独立行。
 * success/skipped 与非对象项不产生 handed_on 行。
 */
export function selectHandedOnAttempts(
  rawAttempts: unknown,
  finalStatus: RecordCallInput['status'],
): HandedOnAttemptRecord[] {
  if (!Array.isArray(rawAttempts)) return []
  const failed: HandedOnAttemptRecord[] = []
  for (const item of rawAttempts.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const status = rec['status']
    if (status !== 'failed' && status !== 'error') continue
    const providerCode =
      typeof rec['provider_code'] === 'string'
        ? rec['provider_code']
        : typeof rec['providerCode'] === 'string'
          ? rec['providerCode']
          : ''
    const model = typeof rec['model'] === 'string' ? rec['model'] : ''
    if (!providerCode && !model) continue
    const accountRef =
      typeof rec['account_ref'] === 'string'
        ? rec['account_ref']
        : typeof rec['accountRef'] === 'string'
          ? rec['accountRef']
          : undefined
    const httpStatus =
      typeof rec['http_status'] === 'number'
        ? rec['http_status']
        : typeof rec['httpStatus'] === 'number'
          ? rec['httpStatus']
          : undefined
    const error =
      typeof rec['error'] === 'string'
        ? rec['error']
        : typeof rec['errorMessage'] === 'string'
          ? rec['errorMessage']
          : undefined
    const latencyMs =
      typeof rec['latency_ms'] === 'number'
        ? rec['latency_ms']
        : typeof rec['latencyMs'] === 'number'
          ? rec['latencyMs']
          : 0
    const promptTokens = nonNegativeInt(rec['prompt_tokens'] ?? rec['promptTokens'])
    const completionTokens = nonNegativeInt(rec['completion_tokens'] ?? rec['completionTokens'])
    const reportedTotal = nonNegativeInt(rec['total_tokens'] ?? rec['totalTokens'])
    failed.push({
      providerCode,
      ...(accountRef ? { accountRef } : {}),
      model,
      ...(httpStatus !== undefined ? { httpStatus } : {}),
      ...(error ? { error } : {}),
      latencyMs: Math.max(0, Math.round(latencyMs)),
      promptTokens,
      completionTokens,
      totalTokens: Math.max(reportedTotal, promptTokens + completionTokens),
    })
  }
  return finalStatus === 'error' && failed.length > 0 ? failed.slice(0, -1) : failed
}

export async function recordCall(input: RecordCallInput): Promise<RecordCallResult> {
  // P0 修复(2026-08-02):顶层 try/catch 统一捕获所有错误。
  // 大量调用方使用 `void recordCall({...})` 模式(fire-and-forget),若内部 db 操作抛错
  // 会导致 unhandledRejection(Node 15+ 默认退出进程)。billing 埋点失败不应影响主链路。
  try {
    const result = await recordCallInternal(input)
    if (input.status !== 'error') {
      try {
        const meta = input.metadata && typeof input.metadata === 'object' ? input.metadata : {}
        const protocol = typeof meta['protocol'] === 'string' ? meta['protocol'] : undefined
        recordMagpieLocalUsage({
          providerCode: input.providerCode,
          model: input.model,
          route: protocol,
        })
      } catch {
        /* 本机匿名统计失败不影响计费主链路 */
      }
    }
    // F-185:share token 的真实 token 消耗按同一份 usage 回写 used_total_tokens,
    // 否则 maxTotalTokens 恒不生效。仅 share 凭据触发,普通 Key 零额外查询。
    const shareId = currentPrincipalScope()?.request?.apiKey?.shareId
    if (shareId && input.totalTokens > 0) {
      void incrementUsage(shareId, input.totalTokens).catch((err) => {
        logger.warn('[billing] share usage increment failed', {
          shareId,
          tokens: input.totalTokens,
          error: errorMessage(err),
        })
      })
    }
    try {
      const meta = input.metadata && typeof input.metadata === 'object' ? input.metadata : {}
      const metaStr = (...keys: string[]): string | undefined => {
        for (const key of keys) {
          const value = meta[key]
          if (typeof value === 'string' && value.trim()) return value.trim()
        }
        return undefined
      }
      const metaNum = (...keys: string[]): number | undefined => {
        for (const key of keys) {
          const value = meta[key]
          if (typeof value === 'number' && Number.isFinite(value)) return value
        }
        return undefined
      }
      const metaBool = (...keys: string[]): boolean => keys.some((key) => meta[key] === true)
      const requestHeaders = currentPrincipalScope()?.request?.headers as
        Record<string, unknown> | undefined
      const incomingTraceparent =
        metaStr('traceparent') ?? inboundTraceparentFromHeaders(requestHeaders)
      const rawAttempts = meta['otel_attempts'] ?? meta['otelAttempts']
      const otelAttempts: RelayOtelAttempt[] | undefined = Array.isArray(rawAttempts)
        ? rawAttempts
            .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
            .slice(0, 50)
            .map((item) => ({
              ...(typeof item['provider_code'] === 'string'
                ? { providerCode: item['provider_code'] }
                : typeof item['providerCode'] === 'string'
                  ? { providerCode: item['providerCode'] }
                  : {}),
              ...(typeof item['account_ref'] === 'string'
                ? { accountRef: item['account_ref'] }
                : typeof item['accountRef'] === 'string'
                  ? { accountRef: item['accountRef'] }
                  : {}),
              ...(typeof item['model'] === 'string' ? { model: item['model'] } : {}),
              status:
                item['status'] === 'success'
                  ? 'success'
                  : item['status'] === 'skipped'
                    ? 'skipped'
                    : 'failed',
              ...(typeof item['http_status'] === 'number'
                ? { httpStatus: item['http_status'] }
                : typeof item['httpStatus'] === 'number'
                  ? { httpStatus: item['httpStatus'] }
                  : {}),
              latencyMs:
                typeof item['latency_ms'] === 'number'
                  ? item['latency_ms']
                  : typeof item['latencyMs'] === 'number'
                    ? item['latencyMs']
                    : 0,
              ...(typeof item['wait_ms'] === 'number'
                ? { waitMs: item['wait_ms'] }
                : typeof item['waitMs'] === 'number'
                  ? { waitMs: item['waitMs'] }
                  : {}),
              ...(typeof item['error'] === 'string'
                ? { errorMessage: item['error'] }
                : typeof item['errorMessage'] === 'string'
                  ? { errorMessage: item['errorMessage'] }
                  : {}),
            }))
        : undefined
      const metaProvider = metaStr('provider_code')
      captureRelayOtelCall({
        apiKeyId: input.apiKeyId,
        userId: input.userId,
        model: input.model,
        servedModel: metaStr('served_model', 'servedModel', 'upstream_model'),
        providerCode: input.providerCode ?? metaProvider,
        agent: metaStr('agent', 'caller_agent', 'agent_id', 'agentId'),
        gatewayKeyName: metaStr('gateway_key_name', 'gatewayKeyName', 'api_key_name'),
        prompt: input.prompt,
        response: input.response ?? '',
        promptTokens: input.promptTokens,
        completionTokens: input.completionTokens,
        totalTokens: input.totalTokens,
        latencyMs: input.latencyMs,
        status: input.status,
        errorMessage: input.errorMessage ?? undefined,
        conversationId: input.conversationId ?? undefined,
        mode: input.mode ?? 'relay',
        costCents: result.costCents,
        costDetails: result.otelCostDetails,
        httpStatus: input.httpStatus,
        traceId: input.traceId ?? undefined,
        traceparent: incomingTraceparent,
        callType: input.callType,
        cacheReadTokens: input.cacheReadTokens,
        cacheCreationTokens: input.cacheCreationTokens,
        reasoningTokens: metaNum('reasoning_tokens', 'reasoningTokens'),
        ttftMs: input.ttftMs,
        firstTextMs: metaNum('first_text_ms', 'firstTextMs'),
        firstReasoningMs: metaNum('first_reasoning_ms', 'firstReasoningMs'),
        reasoningHidden: metaBool('reasoning_hidden', 'reasoningHidden'),
        routeId: metaNum('route_id', 'routeId'),
        requestedModel: metaStr('requested_model', 'requestedModel', 'origin_model'),
        requestedEffort: metaStr('reasoning_effort', 'requested_effort', 'asked_effort', 'effort'),
        ...(otelAttempts && otelAttempts.length > 0 ? { attempts: otelAttempts } : {}),
        metadata: input.metadata,
      })
    } catch (err) {
      logger.warn('[otel-export] capture failed', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
    return result
  } catch (err) {
    logger.error('[billing] recordCall failed', {
      apiKeyId: input.apiKeyId,
      userId: input.userId,
      model: input.model,
      error: errorMessage(err),
    })
    return {
      logId: '',
      costCents: 0,
      newTokenBalance: -1,
      newCostBalanceCents: -1,
    }
  }
}

async function recordCallInternal(input: RecordCallInput): Promise<RecordCallResult> {
  // 1. 计算成本(区分 mode:'relay' 网关 / 'byok' BYOK 平台模式)
  const mode = input.mode ?? 'relay'

  // P0 第二批次(2026-07-31 立):响应缓存命中时成本为 0(未调用上游,无大厂成本)
  // metadata.cacheHit === true 时跳过成本计算,只记录流水(供统计缓存节省金额)
  const isCacheHit = input.metadata?.cacheHit === true
  // F-181(2026-11-08)缓存命中计费口径(用户裁定,勿改):
  // - token 配额按 0 计:命中未调用上游,按全价扣 token 等于收没有发生过的成本;
  // - 请求次数照计:命中仍消耗平台带宽/存储/调度,次数配额继续计以防滥用;
  // - 真实 usage 不丢弃,写入 metadata.cacheSavedTokens 供统计,与真实上游调用分开。
  // 因此所有"扣 token / 累计用量 / 结算"表达式统一用 billableTokens;llm_call_logs 的
  // token 列在命中时写 0,避免与真实调用混成一个数。
  //
  // F-728(2026-11-14):失败调用(status='error',零产出)同理 —— 此前只把「金额」置 0,
  // token 仍照传 ⇒ 两段式按预估 token 结算,失败调用照样吃 token 配额(与"失败不计费"
  // 承诺矛盾)。现在 token 与金额同口径归零,原始用量写入 metadata.raw*供审计。
  // 'partial'(流中断但已产出)不受影响:已产出的 token 按实际计费。
  const failureZeroed = input.status === 'error'
  const billableTokens = isCacheHit || failureZeroed ? 0 : input.totalTokens

  // 网关模式:全额成本(上游 × 网关倍率),平台扣全额
  // BYOK 模式:平台永久免手续费(platformFeeCents 恒为 0),也不碰大厂成本 upstreamCostCents
  let costCentsToDeduct: number
  let multiplier = 1
  let pricingSource: 'ai_pricing' | 'model_config' | 'default' | 'unavailable' = 'default'
  let upstreamCostCents: number | undefined
  let platformFeeCents: number | undefined
  let commissionRate: number | undefined
  let relayCost: CalculateCostResult | undefined
  let otelCostDetails: RelayOtelCostDetails | undefined

  if (isCacheHit) {
    // 缓存命中:成本为 0,不扣减余额,只记录流水供统计
    costCentsToDeduct = 0
    pricingSource = 'default'
  } else if (mode === 'byok') {
    // BYOK:平台永久免手续费,只记录上游原价用于透明展示,不向用户扣任何费用
    const byokCost = await calculateByokCost(
      input.model,
      input.promptTokens,
      input.completionTokens,
    )
    costCentsToDeduct = 0
    pricingSource = byokCost.source
    upstreamCostCents = byokCost.upstreamCostCents
    platformFeeCents = 0
    commissionRate = 0
  } else {
    // 网关(默认)
    const cost = await calculateCost(
      input.model,
      input.promptTokens,
      input.completionTokens,
      {
        cacheReadTokens: input.cacheReadTokens,
        cacheCreationTokens: input.cacheCreationTokens,
        callType: input.callType,
        units: input.billingUnits,
        // F-720:积分维度并入同一次定价计算(totalCostCents 已含 credits 成本)
        credits: failureZeroed ? 0 : (input.upstreamCredits ?? 0),
        // 动态成本:上游回传的本单真实成本(USD),失败调用不参与计费
        upstreamCostUsd: failureZeroed ? 0 : (input.upstreamCostUsd ?? 0),
        providerCode: input.providerCode ?? null,
      },
      input.userId,
    )
    costCentsToDeduct = cost.totalCostCents
    multiplier = cost.multiplier
    pricingSource = cost.source
    relayCost = cost
    if (!failureZeroed && cost.source !== 'unavailable') {
      const fx = usdToCny()
      const toUsd = (cents: number): number => Math.round((cents / fx) * 100) / 10_000
      otelCostDetails = {
        input: toUsd(cost.inputCostCents + cost.cacheReadCostCents + cost.cacheCreationCostCents),
        output: toUsd(cost.outputCostCents),
        total: toUsd(cost.totalCostCents),
      }
    }
  }

  // 2026-09-13 修复:写库 model 统一为归一值(与定价查表键空间一致,防用量统计按大小写分裂)
  const normalizedModelId = normalizeModelId(stripLiteLLMPrefix(input.model))

  // 2. 写 llm_call_logs(prompt 截断 5000 字符防止超大字段)
  const truncatedPrompt =
    input.prompt.length > 5000 ? input.prompt.slice(0, 5000) + '...[truncated]' : input.prompt
  const truncatedResponse =
    input.response && input.response.length > 5000
      ? input.response.slice(0, 5000) + '...[truncated]'
      : (input.response ?? '')
  // O5 原文留存(2026-09-21):全局默认 30 天到期清除;按 key 关闭留存时**本行不落原文**
  // (prompt 落空串/ response 落 NULL),而不是等清除器迟到抹掉 —— 对承诺不留正文的 key,
  // 写入即不留,窗口为零。归因/计费列(token 数、成本、apiKeyId)不受影响。
  // 2026-10-03:补 userId —— 用户在「设置 - 隐私设置」里选"不落原文"时同样写入即不留
  // (此前该开关只存在于运维 env,终端用户无入口;见 raw-retention-optout.ts)。
  const rawCols = buildRawTextColumns({
    apiKeyId: input.apiKeyId ?? null,
    prompt: truncatedPrompt,
    response: truncatedResponse,
    userId: input.userId ?? null,
  })

  const metadata: Record<string, unknown> = {
    multiplier,
    pricingSource,
    ...(input.metadata ?? {}),
  }
  // 成本/利润留痕由计费链路唯一定值,不接受调用方 metadata 透传覆盖
  delete metadata.providerCostCents
  delete metadata.profitCents
  delete metadata.costBasis
  delete metadata.providerCostSource
  delete metadata.costedRevenueCents
  if (isCacheHit) {
    // F-181 台账字段(覆盖入参同名键,防止调用方漏标/错标):
    // cacheSavedTokens=被省下的真实 usage;quotaBilledTokens=本次实际计 token 配额;
    // requestCounted=请求次数是否已计入(命中恒为 true)。
    metadata.cacheSavedTokens = input.totalTokens
    metadata.quotaBilledTokens = 0
    metadata.requestCounted = true
  }
  if (input.callType && input.callType !== 'chat') {
    // 多模态计费审计(2026-09-13):记录计费模式与单位数,结算/退款依赖 task_id
    metadata.callType = input.callType
    metadata.billingUnits = input.billingUnits ?? 1
  }
  if (relayCost) {
    // 计费模式审计(2026-09-13):token/per_call/per_image/per_video + 命中档位
    metadata.billingMode = relayCost.billingMode
    if (relayCost.unitsApplied > 0) metadata.unitsApplied = relayCost.unitsApplied
    if (relayCost.callTier) metadata.callTier = relayCost.callTier
  }
  // 动态成本审计(2026-11-14):真实成本、折算金额、是否兜底 —— 每一笔都可回溯换算依据
  if (relayCost?.billingMode === 'dynamic_cost') {
    metadata.pricingMode = 'dynamic_cost'
    if (typeof relayCost.dynamicCostUsd === 'number') {
      metadata.dynamicCostUsd = relayCost.dynamicCostUsd
      metadata.dynamicCostAppliedCents = relayCost.dynamicCostCents
    }
    if (relayCost.dynamicCostFallback) {
      metadata.dynamicCostFallback = true
      metadata.dynamicCostMissing = true
    }
  }
  // F-720:积分维度审计 —— 上游声明了多少 credits、按什么单价换算成多少分。
  // 即便未计费(failureZeroed)也留底,避免"credits 有值但账单无痕"。
  if (typeof input.upstreamCredits === 'number' && input.upstreamCredits > 0) {
    metadata.upstreamCredits = input.upstreamCredits
    metadata.creditsUnit = input.creditsUnit ?? 'qoder_credits'
    if (relayCost?.creditsApplied !== undefined) {
      metadata.creditsApplied = relayCost.creditsApplied
      metadata.creditsUnitCents = relayCost.creditsUnitCents
      metadata.creditsCostCents = relayCost.creditsCostCents
    }
  }
  if (mode === 'byok') {
    metadata.byokMode = true
    metadata.upstreamCostCents = upstreamCostCents
    metadata.platformFeeCents = platformFeeCents
    metadata.commissionRate = commissionRate
  }

  // F-728:失败调用的原始用量留底(token 列按 0 落,避免与真实计费混成一个数)
  if (failureZeroed && input.totalTokens > 0) {
    metadata.rawPromptTokens = input.promptTokens
    metadata.rawCompletionTokens = input.completionTokens
    metadata.rawTotalTokens = input.totalTokens
  }

  // 失败调用不计费(2026-09-13):上游错误(4xx/5xx)时平台未获得服务。
  // per_call/per_image/per_video 与 token 数无关、失败仍有价,必须置 0,
  // 否则上游一抖动用户就被扣钱(token 模式失败调用 tokens=0 本就为 0,语义统一)。
  // 两段式计费下 settlePreDeduction 会按 0 退还预扣额。
  // F-89(2026-11-08):只对 'error'(零产出)免单;'partial'(流中断但已产出 token)
  // 按实际 token 计费,不能被误清零。
  if (input.status === 'error') {
    if (costCentsToDeduct > 0) metadata.noChargeReason = `status=${input.status}`
    costCentsToDeduct = 0
  }

  // F-727(2026-11-13):Batch 任务的 50% 折扣此前只写在 metadata.discount
  // (batch-worker.ts),recordCall 从不读取 ⇒ 实际按全价扣费。这里按凭证折扣结算
  // 并留审计字段;只认 (0,1] 区间的有限数,缺失/非法一律按原价(不改变其他调用方)。
  const rawDiscount = input.metadata?.discount
  const discount =
    typeof rawDiscount === 'number' &&
    Number.isFinite(rawDiscount) &&
    rawDiscount > 0 &&
    rawDiscount <= 1
      ? rawDiscount
      : 1
  if (discount < 1 && costCentsToDeduct > 0) {
    costCentsToDeduct = Math.round(costCentsToDeduct * discount)
    metadata.discountApplied = discount
  }

  // 实时利润口径(2026-12-22):成功调用在写入流水时同步落采购成本与毛利,
  // 与 backfillCallCosts 共用同一成本价来源,不再依赖事后人工回填。
  if (isCacheHit) {
    metadata.providerCostCents = 0
    metadata.profitCents = 0
    metadata.costBasis = 'derived'
    metadata.costedRevenueCents = 0
  } else if (mode === 'byok') {
    metadata.providerCostCents = 0
    metadata.profitCents = roundCents(platformFeeCents ?? 0)
    metadata.costBasis = 'byok'
    metadata.costedRevenueCents = costCentsToDeduct
  } else if (!failureZeroed && relayCost?.providerCostCents !== undefined) {
    const providerCostCents = roundCents(relayCost.providerCostCents)
    metadata.providerCostCents = providerCostCents
    metadata.profitCents = roundCents(costCentsToDeduct - providerCostCents)
    metadata.costBasis = relayCost.providerCostBasis ?? 'reference'
    metadata.providerCostSource = relayCost.providerCostSource ?? 'unverified'
    metadata.costedRevenueCents = costCentsToDeduct
  }

  // P0 网关造血能力批次(2026-08-01):8 个审计/统计字段写入顶层列
  // apiKeyId/costCents 从 metadata 迁移到顶层列(支持索引聚合查询)
  // costCents:未传则用 calculateCost 的 totalCostCents(costCentsToDeduct)自动填充
  const [logRow] = await db
    .insert(llmCallLogs)
    .values({
      userId: input.userId,
      model: normalizedModelId,
      prompt: rawCols.prompt,
      response: rawCols.response,
      // 原文是否仍在表内:入口侧关闭留存时为 false(本行从未写过原文)
      rawRetained: rawCols.rawRetained,
      // F-181:缓存命中时 token 列写 0,与真实上游调用分开;被省下的真实 usage
      // 已写入 metadata.cacheSavedTokens,不会丢量。
      // F-728:失败调用同口径写 0(原始用量在 metadata.raw*),否则"失败不计费"
      // 只看金额成立、token 配额仍被吃掉。
      promptTokens: isCacheHit || failureZeroed ? 0 : input.promptTokens,
      completionTokens: isCacheHit || failureZeroed ? 0 : input.completionTokens,
      totalTokens: billableTokens,
      cacheReadTokens: isCacheHit || failureZeroed ? 0 : (input.cacheReadTokens ?? 0),
      cacheCreationTokens: isCacheHit || failureZeroed ? 0 : (input.cacheCreationTokens ?? 0),
      latencyMs: input.latencyMs,
      status: input.status,
      errorMessage: input.errorMessage ?? null,
      conversationId: input.conversationId ?? null,
      metadata,
      apiKeyId: input.apiKeyId,
      providerCode: input.providerCode ?? null,
      configId: input.configId ?? null,
      keyPoolId: input.keyPoolId ?? null,
      clientIp: input.clientIp ?? null,
      // F-181:命中恒为 0,不接受调用方传值(否则台账与扣减不一致)
      costCents: isCacheHit ? 0 : (input.costCents ?? costCentsToDeduct),
      httpStatus: input.httpStatus ?? null,
      ttftMs: input.ttftMs ?? null,
      callType: input.callType ?? 'chat',
      // D172:关联键由唯一出口 resolveTraceId 定(显式 > ALS > NULL),本行不解析 traceparent。
      traceId: resolveTraceId(input.traceId),
    })
    .returning({ id: llmCallLogs.id })

  // 第 290 批（对标 Magpie handed_on）：被转交给下一候选的失败尝试各落一条独立行，
  // 保留其供应商/账号/状态/耗时与（若错误体带回的）用量，但不扣余额、不累计请求次数；
  // usage 汇总按 metadata.handed_on 排除 requests/failed，仅保留 token/cost。
  const handedOnRows = selectHandedOnAttempts(
    input.metadata?.['otel_attempts'] ?? input.metadata?.['otelAttempts'],
    input.status,
  )
  if (handedOnRows.length > 0) {
    try {
      await db.insert(llmCallLogs).values(
        handedOnRows.map((attempt) => ({
          userId: input.userId,
          model: normalizeModelId(stripLiteLLMPrefix(attempt.model || input.model)),
          prompt: '',
          response: null,
          rawRetained: false,
          promptTokens: attempt.promptTokens,
          completionTokens: attempt.completionTokens,
          totalTokens: attempt.totalTokens,
          cacheReadTokens: 0,
          cacheCreationTokens: 0,
          latencyMs: attempt.latencyMs,
          status: 'error' as const,
          errorMessage:
            attempt.error ?? (attempt.httpStatus ? `upstream ${attempt.httpStatus}` : null),
          conversationId: input.conversationId ?? null,
          metadata: {
            handed_on: true,
            handed_on_of_log_id: logRow?.id ?? null,
            asked_model: input.model,
            provider_code: attempt.providerCode || input.providerCode || null,
            ...(attempt.accountRef
              ? {
                  account_ref: attempt.accountRef,
                  keyPoolId: attempt.accountRef,
                }
              : {}),
            ...(attempt.httpStatus !== undefined ? { upstream_status: attempt.httpStatus } : {}),
            ...(typeof input.metadata?.['agent'] === 'string'
              ? { agent: input.metadata['agent'] }
              : {}),
            ...(typeof input.metadata?.['gateway_key_name'] === 'string'
              ? { gateway_key_name: input.metadata['gateway_key_name'] }
              : {}),
            handedOnCostCents: 0,
          },
          apiKeyId: input.apiKeyId,
          providerCode: attempt.providerCode || input.providerCode || null,
          configId: input.configId ?? null,
          keyPoolId: attempt.accountRef || input.keyPoolId || null,
          clientIp: input.clientIp ?? null,
          costCents: 0,
          httpStatus: attempt.httpStatus ?? null,
          ttftMs: null,
          callType: input.callType ?? 'chat',
          traceId: resolveTraceId(input.traceId),
        })),
      )
    } catch (handedOnErr) {
      logger.warn('[billing] handed_on 独立行写入失败(不影响主行)', {
        logId: logRow?.id ?? null,
        count: handedOnRows.length,
        error: errorMessage(handedOnErr),
      })
    }
  }

  // 3. 扣减余额 + 累计已用统计(原子操作)
  // 2026-08-01 立:若 Key 所属组存在且 enabled,扣组池(sharedTokenBalance / sharedCostBalanceCents)
  // 无组则扣 Key 个人余额(向后兼容)
  // tokenBalance/costBalanceCents = -1 时不扣减(无限额度),只累加统计
  // BYOK 模式:自带密钥永久免手续费,不扣成本余额(platformFeeCents 恒为 0)
  //
  // 两段式计费(2026-09-12 立):preDeducted 传入时跳过全额扣减(预扣已在 preDeductQuota 发生),
  // 只累计统计,并在结尾 settlePreDeduction 按实际用量补差价/退差额。
  const pre = input.preDeducted ?? null
  const hasPreDeduction = !!pre && (pre.tokens > 0 || pre.cents > 0)

  let newTokenBalance = -1
  let newCostBalanceCents = -1
  // F-35(2026-11-11):结算连续失败时随返回值上抛,让 await 了 recordCall 的调用方感知
  let billingSettlement: SettlePreDeductionResult | undefined

  const groupInfoForDeduct = await getKeyGroup(input.apiKeyId)
  if (hasPreDeduction && pre) {
    // === 两段式:只累计统计(余额调整由 settlePreDeduction 统一处理)===
    await db
      .update(developerApiKeys)
      .set({
        tokenUsedTotal: sql`${developerApiKeys.tokenUsedTotal} + ${billableTokens}`,
        costUsedTotalCents: sql`${developerApiKeys.costUsedTotalCents} + ${costCentsToDeduct}`,
        updatedAt: new Date(),
      })
      .where(eq(developerApiKeys.id, input.apiKeyId))
      .catch((err: unknown) => {
        logger.error('[billing] 统计累加失败(两段式)', {
          apiKeyId: input.apiKeyId,
          error: errorMessage(err),
        })
      })
    // F-181:命中的 billableTokens=0 / 成本=0,结算把预扣全额退回,订阅窗口也不按缓存用量消费
    // F-35(2026-11-11):结算失败必须可感知 —— 有界重试后仍失败时,把"待对账"信息写进
    // 本行的 llm_call_logs.metadata(既有 jsonb 列,不新建表、不改迁移),并 error 级留痕;
    // fire-and-forget 调用方虽不看返回值,对账仍可按 metadata.billingSettlementPending 捞出来。
    const settlement = await settlePreDeductionStrict(pre, billableTokens, costCentsToDeduct)
    if (!settlement.ok) {
      billingSettlement = settlement
      const pending = {
        ...settlement,
        logId: logRow?.id ?? null,
        apiKeyId: pre.apiKeyId,
        userId: pre.userId,
        preTokens: pre.tokens,
        preCents: pre.cents,
        actualTokens: billableTokens,
        actualCostCents: costCentsToDeduct,
        deltaTokens: pre.tokens - Math.max(0, billableTokens),
        deltaCents: pre.cents - Math.max(0, costCentsToDeduct),
        detectedAt: new Date().toISOString(),
      }
      logger.error('[billing] 预扣结算连续失败,已标记待人工对账', pending)
      if (logRow?.id) {
        try {
          await db
            .update(llmCallLogs)
            .set({
              metadata: sql`COALESCE(${llmCallLogs.metadata}, '{}'::jsonb) || ${JSON.stringify({
                billingSettlementPending: pending,
              })}::jsonb`,
            })
            .where(eq(llmCallLogs.id, logRow.id))
        } catch (markErr) {
          // 标记本身失败不能再抛(会让 fire-and-forget 变成 unhandledRejection),
          // 但必须留下可按 logId 检索的 error 日志
          logger.error('[billing] 待对账标记写入失败(仅日志可查)', {
            logId: logRow.id,
            apiKeyId: pre.apiKeyId,
            error: errorMessage(markErr),
          })
        }
      }
    }
    // F-724:窗口补计已收敛到本函数公共尾部(F-620 后主链路由准入原子占位计数,
    // 这里的补计只覆盖未经准入的调用方,且对同一请求幂等)。
    // 读取结算后余额供返回值/余额告警使用(组池优先)
    if (groupInfoForDeduct && groupInfoForDeduct.enabled) {
      const [g] = await dbRead
        .select({
          sharedTokenBalance: apiKeyGroups.sharedTokenBalance,
          sharedCostBalanceCents: apiKeyGroups.sharedCostBalanceCents,
        })
        .from(apiKeyGroups)
        .where(eq(apiKeyGroups.id, groupInfoForDeduct.groupId))
        .limit(1)
      newTokenBalance = g?.sharedTokenBalance ?? -1
      newCostBalanceCents = g?.sharedCostBalanceCents ?? -1
    } else {
      const [k] = await dbRead
        .select({
          tokenBalance: developerApiKeys.tokenBalance,
          costBalanceCents: developerApiKeys.costBalanceCents,
        })
        .from(developerApiKeys)
        .where(eq(developerApiKeys.id, input.apiKeyId))
        .limit(1)
      newTokenBalance = k?.tokenBalance ?? -1
      newCostBalanceCents = k?.costBalanceCents ?? -1
    }
  } else if (groupInfoForDeduct && groupInfoForDeduct.enabled) {
    // === 扣组池(2026-08-01 立;P0-8 修复 2026-08-05)===
    // P0-8 原实现:dbRead 读余额 → 应用层计算 → db UPDATE,并发 Lost Update 超用平台额度。
    // 改为原子 CASE WHEN 条件更新(与个人余额同模式),-1(无限额度)保持 -1;
    // F-718:成本余额不足时扣成负数(欠费),不再保持原值,由 checkQuota 下次按 <= 0 拦截。
    let updatedGroup: { sharedTokenBalance: number; sharedCostBalanceCents: number } | undefined
    try {
      const groupRows = await db
        .update(apiKeyGroups)
        .set({
          // F-181:命中缓存时 billableTokens=0,不占组池 token 配额
          sharedTokenBalance: sql`CASE WHEN ${apiKeyGroups.sharedTokenBalance} = -1 THEN -1 WHEN ${apiKeyGroups.sharedTokenBalance} >= ${billableTokens} THEN ${apiKeyGroups.sharedTokenBalance} - ${billableTokens} ELSE ${apiKeyGroups.sharedTokenBalance} END`,
          sharedCostBalanceCents: sql`CASE WHEN ${apiKeyGroups.sharedCostBalanceCents} = -1 THEN -1 ELSE ${apiKeyGroups.sharedCostBalanceCents} - ${costCentsToDeduct} END`,
          updatedAt: new Date(),
        })
        .where(eq(apiKeyGroups.id, groupInfoForDeduct.groupId))
        .returning({
          sharedTokenBalance: apiKeyGroups.sharedTokenBalance,
          sharedCostBalanceCents: apiKeyGroups.sharedCostBalanceCents,
        })
      updatedGroup = groupRows[0]
    } catch (err) {
      // 扣减失败记录错误日志(原静默吞掉导致平台财务损失无法排查)
      logger.error('[billing] 组池余额扣减失败', {
        groupId: groupInfoForDeduct.groupId,
        error: errorMessage(err),
      })
    }
    newTokenBalance = updatedGroup?.sharedTokenBalance ?? -1
    newCostBalanceCents = updatedGroup?.sharedCostBalanceCents ?? -1

    // 同时累加 Key 个人统计(tokenUsedTotal / costUsedTotalCents,用于组内用量排行)
    await db
      .update(developerApiKeys)
      .set({
        tokenUsedTotal: sql`${developerApiKeys.tokenUsedTotal} + ${billableTokens}`,
        costUsedTotalCents: sql`${developerApiKeys.costUsedTotalCents} + ${costCentsToDeduct}`,
        updatedAt: new Date(),
      })
      .where(eq(developerApiKeys.id, input.apiKeyId))
      .catch((err: unknown) => {
        // P1 修复:统计累加失败记录错误日志(原静默吞掉导致用量统计丢失无法排查)
        logger.error('[billing] 统计累加失败', {
          apiKeyId: input.apiKeyId,
          error: errorMessage(err),
        })
      })
  } else {
    // === 扣个人余额(无组,原子操作防竞态)===
    // P0 修复:原 SELECT+应用层计算+UPDATE 模式存在竞态,改为原子 CASE WHEN UPDATE
    let updated: { tokenBalance: number; costBalanceCents: number } | undefined
    try {
      const rows = await db
        .update(developerApiKeys)
        .set({
          // -1(无限额度)保持 -1;余额 >= 扣减量时扣减;F-718:余额不足时继续扣成负数(欠费),
          // 而不是保持原值(原 ELSE 保持原值 ⇒ 1 分余额可永久免费调用),负余额由 checkQuota 拦截。
          // F-181:命中缓存时 billableTokens=0,个人 token 配额不扣
          tokenBalance: sql`CASE WHEN ${developerApiKeys.tokenBalance} = -1 THEN -1 WHEN ${developerApiKeys.tokenBalance} >= ${billableTokens} THEN ${developerApiKeys.tokenBalance} - ${billableTokens} ELSE ${developerApiKeys.tokenBalance} END`,
          costBalanceCents: sql`CASE WHEN ${developerApiKeys.costBalanceCents} = -1 THEN -1 ELSE ${developerApiKeys.costBalanceCents} - ${costCentsToDeduct} END`,
          // 累计已用统计(总是累加,即使余额无限)
          tokenUsedTotal: sql`${developerApiKeys.tokenUsedTotal} + ${billableTokens}`,
          costUsedTotalCents: sql`${developerApiKeys.costUsedTotalCents} + ${costCentsToDeduct}`,
          updatedAt: new Date(),
        })
        .where(eq(developerApiKeys.id, input.apiKeyId))
        .returning({
          tokenBalance: developerApiKeys.tokenBalance,
          costBalanceCents: developerApiKeys.costBalanceCents,
        })
      updated = rows[0]
    } catch (err) {
      // P1 修复:扣减失败记录错误日志(原静默吞掉导致平台财务损失无法排查)
      logger.error('[billing] 余额扣减失败', {
        apiKeyId: input.apiKeyId,
        error: errorMessage(err),
        tokenCost: billableTokens,
        costCents: costCentsToDeduct,
      })
    }
    newTokenBalance = updated?.tokenBalance ?? -1
    newCostBalanceCents = updated?.costBalanceCents ?? -1
  }

  // ── F-724 / F-725:限流计数与订阅窗口的**唯一出口**(2026-11-14)──
  // 这三件事此前散落:窗口补计只在两段式预扣分支里(F-620 后主链路改由准入原子占位,
  // 补计只对"未经准入的调用方"有意义)、TPM 计数全仓无写入点、订阅窗口只在两段式累加。
  // 收敛到这里后:
  //   - 任何计费入口(含 /v1/messages、/v1/responses、多模态、batch、BYOK)都会补计窗口;
  //   - TPM 按实际计费 token 落账,checkTpmQuota 终于有数可读;
  //   - 非两段式入口也开始消耗订阅窗口额度(与两段式互斥去重)。
  // 幂等:incrKeyRateWindows 对同一请求(已由准入原子占位)直接返回,不会二次 +1。
  void incrKeyRateWindows(input.apiKeyId).catch(() => {})
  if (billableTokens > 0) {
    // TPM 按实际计费 token 计(失败调用 billableTokens=0,不占 TPM 配额)
    void recordTpmUsage(input.apiKeyId, billableTokens).catch((err) => {
      logger.warn('[billing] TPM usage record failed', {
        apiKeyId: input.apiKeyId,
        error: errorMessage(err),
      })
    })
  }
  if (!hasPreDeduction) {
    // 两段式已在 settlePreDeductionStrict 内累加窗口用量;非两段式必须在这里补,
    // 否则订阅用户只走 /v1/messages、/v1/responses 就永远不消耗订阅额度。
    void consumeSubscriptionWindowUsage(input.userId, billableTokens, costCentsToDeduct).catch(
      (err) => {
        logger.warn('[billing] 订阅窗口用量累加失败(不影响计费)', {
          userId: input.userId,
          error: errorMessage(err),
        })
      },
    )
  }

  // 4. 异步触发 relay 返佣(2026-07-31 立,被邀请人消费 → 邀请人返佣)
  // 不阻塞主链路,失败不影响已返回给用户的响应;BYOK 模式因 platformFeeCents 恒为 0 不触发返佣
  const relayLogId = logRow?.id
  if (costCentsToDeduct > 0 && relayLogId) {
    setImmediate(() => {
      recordRelayCommission({
        sourceUserId: input.userId,
        sourceCallLogId: relayLogId,
        sourceCostCents: costCentsToDeduct,
      }).catch(() => {
        // 返佣失败不影响主链路(只 log,不抛错)
      })
    })
  }

  // 5. 异步触发 relay webhook 通知(2026-08-01 立,扣费后通知订阅方)
  // 事件:relay.call.completed(success)/ relay.call.failed(error)/ relay.balance.low(余额不足)
  // 不阻塞主链路,失败只忽略;余额判断排除 -1(无限额度)避免误触发
  if (relayLogId) {
    setImmediate(() => {
      notifyRelayEvent({
        userId: input.userId,
        event: input.status === 'success' ? 'relay.call.completed' : 'relay.call.failed',
        payload: {
          callLogId: relayLogId,
          model: input.model,
          costCents: costCentsToDeduct,
          status: input.status,
          errorMessage: input.errorMessage ?? null,
        },
      }).catch(() => {
        // webhook 通知失败不影响主链路
      })
      // 余额检查:token 余额耗尽 或 cost 余额低于 1000 分(10 元)且非无限额度
      if (newTokenBalance === 0 || (newCostBalanceCents !== -1 && newCostBalanceCents < 1000)) {
        notifyRelayEvent({
          userId: input.userId,
          event: 'relay.balance.low',
          payload: {
            tokenBalance: newTokenBalance,
            costBalanceCents: newCostBalanceCents,
          },
        }).catch(() => {
          // 余额告警通知失败不影响主链路
        })
        // 余额不足邮件通知(E,2026-09-16 立):webhook 之外补邮件通道,
        // 防骚扰冷却(24h/用户)与 SMTP 缺失降级都在服务内部处理,fire-and-forget。
        void checkAndNotifyLowBalance({
          userId: input.userId,
          keyId: input.apiKeyId,
          keyName: input.model,
          tokenBalance: newTokenBalance,
          costBalanceCents: newCostBalanceCents,
        }).catch(() => {
          // 邮件通知失败不影响主链路
        })
      }
    })
  }

  return {
    logId: logRow?.id ?? '',
    costCents: costCentsToDeduct,
    newTokenBalance,
    newCostBalanceCents,
    ...(mode === 'byok' ? { upstreamCostCents, platformFeeCents } : {}),
    ...(billingSettlement ? { billingSettlement } : {}),
    ...(otelCostDetails ? { otelCostDetails } : {}),
  }
}

// =============================================================================
// 4. 辅助:更新 API Key 余额(admin 充值 / 用户充值时调用)
// =============================================================================

/**
 * 增加 API Key 余额(充值)。
 * amount > 0 增加,< 0 扣减(允许负数扣减但不低于 0,除非 -1 无限额度)。
 * 返回更新后的余额。
 */

/**
 * P0-7 修复(2026-08-05):用户自充 API Key 余额原为无成本直加(adjustBalance),
 * 普通用户可自充任意余额 = 免费无限额度。改为钱包转账:
 * 事务内行锁 user_margins → 扣 token(1 token = 1 cent,与充值汇率一致) →
 * API Key 加余额 → 写 token_flows 流水(钱包流出 = opType=CONSUME,可审计)。
 *
 * @param tokenDelta / costDeltaCents 必须为正整数(>0)
 * @throws {Error & {statusCode}} 余额不足 400 / Key 不存在 404
 *
 * F-719(2026-11-13):允许单边充值,但入账必须同时覆盖 token 与 cost 两列 ——
 * 只填一侧时按「1 token = 1 cent」把实付额度同步到另一列,否则该 Key 永远过不了
 * checkQuota 的 costBalanceCents > 0 闸,付了钱也用不了。
 */
export async function rechargeApiKeyFromWallet(
  userId: string,
  apiKeyId: string,
  tokenDelta: number,
  costDeltaCents: number,
): Promise<{ tokenBalance: number; costBalanceCents: number } | null> {
  // 2026-10-09:允许单边充值(cost-only/token-only)——只要有一边为正即可,
  // 原判据要求两边都 >0,导致 UI 只填金额(cost)时 400 "充值数量必须为正整数"。
  if (
    (tokenDelta !== 0 && (!Number.isInteger(tokenDelta) || tokenDelta < 0)) ||
    (costDeltaCents !== 0 && (!Number.isInteger(costDeltaCents) || costDeltaCents < 0)) ||
    (tokenDelta <= 0 && costDeltaCents <= 0)
  ) {
    throw Object.assign(new Error('充值数量必须为正整数'), { statusCode: 400 })
  }
  // 1 token = 1 cent:cost 额度(分)需等额 token 支付
  const totalTokensNeeded = tokenDelta + costDeltaCents
  // F-719(2026-11-13):单边充值(只填 tokenDelta 或只填 costDeltaCents)会把另一列留在 0,
  // 而准入 checkQuota 两列都要过(costBalanceCents > 0),已付费的 Key 首调即 402。
  // 按本函数既有「1 token = 1 cent」口径,把**实付一侧**同步到另一列(赠送/空转不服费不叠加);
  // 两侧都有值时各按其值,钱包仍按 totalTokensNeeded 扣。
  const creditedTokenDelta = tokenDelta > 0 ? tokenDelta : costDeltaCents
  const creditedCostDeltaCents = costDeltaCents > 0 ? costDeltaCents : tokenDelta
  return db.transaction(async (tx) => {
    // ① 行锁用户钱包
    const [margin] = await tx
      .select()
      .from(zhihuiValueAccounts)
      .where(eq(zhihuiValueAccounts.userId, userId))
      .for('update')
      .limit(1)
    if (!margin || margin.balanceCents < totalTokensNeeded) {
      throw Object.assign(new Error('钱包余额不足'), { statusCode: 400 })
    }
    const newWalletBalance = margin.balanceCents - totalTokensNeeded
    // ② 扣减钱包
    await tx
      .update(zhihuiValueAccounts)
      .set({
        balanceCents: newWalletBalance,
        totalSpentCents: sql`${zhihuiValueAccounts.totalSpentCents} + ${totalTokensNeeded}`,
        updatedAt: new Date(),
      })
      .where(eq(zhihuiValueAccounts.userId, userId))
    if (totalTokensNeeded > 0) {
      await tx.insert(zhihuiValueTransactions).values({
        userId,
        type: 'spend',
        source: ZHIHUI_VALUE_SOURCE.API_KEY_TOPUP,
        amountCents: -totalTokensNeeded,
        balanceAfterCents: newWalletBalance,
        description: `Relay API Key 充值:${apiKeyId}(token+${creditedTokenDelta}, cost+${creditedCostDeltaCents})`,
      })
    }
    // ③ API Key 加余额(行锁;tokenBalance/costBalanceCents = -1 无限额度则不动)
    const [keyRow] = await tx
      .select({
        tokenBalance: developerApiKeys.tokenBalance,
        costBalanceCents: developerApiKeys.costBalanceCents,
      })
      .from(developerApiKeys)
      .where(eq(developerApiKeys.id, apiKeyId))
      .for('update')
      .limit(1)
    if (!keyRow) throw Object.assign(new Error('API Key 不存在'), { statusCode: 404 })
    const setClause: Record<string, unknown> = { updatedAt: new Date() }
    if (keyRow.tokenBalance !== -1)
      setClause.tokenBalance = keyRow.tokenBalance + creditedTokenDelta
    if (keyRow.costBalanceCents !== -1)
      setClause.costBalanceCents = keyRow.costBalanceCents + creditedCostDeltaCents
    const [updated] = await tx
      .update(developerApiKeys)
      .set(setClause)
      .where(eq(developerApiKeys.id, apiKeyId))
      .returning({
        tokenBalance: developerApiKeys.tokenBalance,
        costBalanceCents: developerApiKeys.costBalanceCents,
      })
    if (!updated) throw Object.assign(new Error('API Key 不存在'), { statusCode: 404 })
    return {
      tokenBalance: updated.tokenBalance,
      costBalanceCents: updated.costBalanceCents,
    }
  })
}

// =============================================================================
// 5. rechargeByKey — 兑换码充值(2026-07-31 立,P0-5 刮刮卡式裂变充值配套)
// =============================================================================

/**
 * 给指定 API Key 充值 token 余额(2026-07-31 立,P0-5 兑换码充值用)。
 *
 * - apiKeyId: 用户当前活跃 Key
 * - tokenAmount: 充值 token 数(必须 > 0)
 * - 若 tokenBalance = -1(无限额度)→ 不操作,直接返回 -1
 * - 若 tokenBalance = 0 或 >0 → 增加 tokenAmount
 * - 原子操作:用 SQL CASE WHEN 在数据库层处理 -1 分支,避免读改写竞态
 *
 * 返回更新后的 tokenBalance;Key 不存在 → 返回 null。
 */

// =============================================================================
// 5.5 异步任务失败退款(2026-09-13 立,多模态计费配套)
// -----------------------------------------------------------------------------
// 生图/生视频为异步任务:提交时已按次/按张扣费(乐观计费,防漏损),
// 任务查询发现 failed 时按 costCents 全额退款,并把该流水标记 metadata.refunded=true。
// 幂等保证:refunded 标记在查询条件里,重复查询/并发退款只会退一次。
// =============================================================================

/**
 * F-34(2026-11-13 立):单次调用内的事务重试上限。
 *
 * 立因:旧实现「先 UPDATE 打 refunded=true,再改余额」,打标成功而加钱失败时该行永久不可重试
 * (账面上"已退款",钱一分没回)。现在打标与加钱同事务 —— 任一失败整笔回滚,refunded 标记不落库,
 * 后续轮询(或本函数的重试)仍能再抢一次;抢不到才写待补偿事实。
 * `REFUND_MAX_ATTEMPTS` 同时是**事务重试**上限与**累计失败转人工**的阈值(见 markRefundPending)。
 */
export const REFUND_MAX_ATTEMPTS = 3

interface RefundTaskResult {
  refunded: boolean
  /** 退款金额(分);refunded=false 时为 0 */
  refundedCents: number
  /**
   * 退款结果:
   * - ok          退款成功(refunded=true)
   * - no_log      无对应流水(未扣费/已退过/任务号为空)⇒ 无需退款
   * - error       事务重试后仍未完成 ⇒ 已把待补偿事实写进本行 metadata,等后续轮询或人工
   * - exhausted   累计失败达 REFUND_MAX_ATTEMPTS ⇒ 转人工(refund_pending_manual=true)
   * - refunded / no_api_key  历史保留档(旧实现返回过,调用方仍按"无需补偿"处理)
   */
  reason: 'refunded' | 'no_log' | 'ok' | 'no_api_key' | 'error' | 'exhausted'
  /** 失败路径:该流水**累计**失败次数(含本轮);ok/no_log 不带此字段 */
  attempts?: number
}

/**
 * 按 taskId 退款(生图/生视频任务失败时调用)。
 * 查找该任务提交时写入的计费流水(call_type in image/video + metadata.task_id),
 * 未退款过则把 costCents 原样退回组池或个人余额并打标记。
 * 失败容错:退款链路的任何异常都不外抛,主链路响应不受影响。
 *
 * F-34(2026-11-13):失败不再静默 —— 打标与加钱同事务(任一失败整笔回滚,永不留"已退款但钱没回"
 * 的不可重试行),事务级有界重试 REFUND_MAX_ATTEMPTS 次;仍失败则把待补偿事实写进本行 metadata,
 * 并如实返回 reason='error'|'exhausted'(调用方据此写退款 DLQ + 告警)。
 */
export async function refundTaskCall(taskId: string): Promise<RefundTaskResult> {
  if (!taskId) return { refunded: false, refundedCents: 0, reason: 'no_log' }
  let lastError = ''
  for (let attempt = 1; attempt <= REFUND_MAX_ATTEMPTS; attempt++) {
    try {
      const outcome = await db.transaction((tx) => refundTaskCallOnce(tx, taskId))
      if (outcome.kind === 'no_log') return { refunded: false, refundedCents: 0, reason: 'no_log' }
      return {
        refunded: true,
        refundedCents: outcome.refundedCents,
        reason: 'ok',
      }
    } catch (err) {
      lastError = errorMessage(err)
      // 事务已回滚 ⇒ refunded 标记没落库,重试(或下一轮轮询)能再抢一次
      logger.warn('[billing] 多模态退款事务失败(整笔回滚,可重试)', {
        taskId,
        attempt,
        max: REFUND_MAX_ATTEMPTS,
        error: lastError,
      })
    }
  }
  return markRefundPending(taskId, lastError)
}

/** 事务句柄类型:与 api-subscription-service 同一取法,不自己拼 drizzle 内部类型。 */
type RefundTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** 单次事务内的退款结论:no_log=没有可退的流水;ok=已退(金额可能为 0)。 */
type RefundOnceOutcome = { kind: 'no_log' } | { kind: 'ok'; refundedCents: number }

/** 单次事务:抢占退款资格 + 加钱必须同生共死(任一失败整体回滚)。 */
async function refundTaskCallOnce(tx: RefundTx, taskId: string): Promise<RefundOnceOutcome> {
  // F-721(2026-11):原子抢占退款资格 —— 用 `UPDATE ... WHERE refunded=false RETURNING`
  // 在主库一次性完成「判资格 + 打标」,避免原实现先 SELECT(走只读副本)再无条件 UPDATE、
  // 最后才 markTaskRefunded 的非原子三段式导致并发/副本滞后双退。只有抢到 refunded 行锁
  // 的那一次才真正退款,其余并发轮询命中 0 行 → 直接视作无退款,杜绝凭空增余额。
  // F-660(2026-11):退款金额(分)必须回填 **成本余额列**(sharedCostBalanceCents /
  // costBalanceCents),原实现误加到 token 余额列,导致钱没退、token 余额被虚增。
  const [claimed] = await tx
    .update(llmCallLogs)
    .set({
      refunded: true,
      metadata: sql`jsonb_set(COALESCE(${llmCallLogs.metadata},'{}'::jsonb), '{refunded}', 'true'::jsonb)`,
    })
    .where(
      and(
        sql`${llmCallLogs.metadata}->>'task_id' = ${taskId}`,
        sql`${llmCallLogs.callType} in ('image','video')`,
        eq(llmCallLogs.status, 'success'),
        eq(llmCallLogs.refunded, false),
        isNotNull(llmCallLogs.apiKeyId),
      ),
    )
    .returning({
      id: llmCallLogs.id,
      apiKeyId: llmCallLogs.apiKeyId,
      costCents: llmCallLogs.costCents,
    })

  if (!claimed) return { kind: 'no_log' }

  // isNotNull 已保证运行时非空;列定义可空,这里做一次收窄断言。
  const apiKeyId = claimed.apiKeyId as string
  const cents = Math.max(0, claimed.costCents ?? 0)
  if (cents <= 0) {
    // 0 成本流水已打标记,无需动余额
    return { kind: 'ok', refundedCents: 0 }
  }

  const groupInfo = await getKeyGroup(apiKeyId)
  // F-34(2026-11-13):余额行不存在(组/Key 被删)不得报"退款成功" —— 钱实际没到账。
  // returning 为空即视为失败,由外层回滚并计入待补偿。
  const credited =
    groupInfo && groupInfo.enabled
      ? // 组池退款:-1(无限额度)不退,否则按成本分原额加回成本余额列
        await tx
          .update(apiKeyGroups)
          .set({
            sharedCostBalanceCents: sql`CASE WHEN ${apiKeyGroups.sharedCostBalanceCents} = -1 THEN -1 ELSE ${apiKeyGroups.sharedCostBalanceCents} + ${cents} END`,
            updatedAt: new Date(),
          })
          .where(eq(apiKeyGroups.id, groupInfo.groupId))
          .returning({ id: apiKeyGroups.id })
      : // 个人余额退款:-1(无限额度)不退,否则按成本分原额加回成本余额列
        await tx
          .update(developerApiKeys)
          .set({
            costBalanceCents: sql`CASE WHEN ${developerApiKeys.costBalanceCents} = -1 THEN -1 ELSE ${developerApiKeys.costBalanceCents} + ${cents} END`,
            updatedAt: new Date(),
          })
          .where(eq(developerApiKeys.id, apiKeyId))
          .returning({ id: developerApiKeys.id })

  if (!credited || credited.length === 0) {
    throw new Error(
      groupInfo && groupInfo.enabled
        ? `退款目标组池不存在:group=${groupInfo.groupId}`
        : `退款目标余额行不存在:apiKey=${apiKeyId}`,
    )
  }

  logger.info('[billing] 多模态任务失败退款', { taskId, apiKeyId, cents })
  return { kind: 'ok', refundedCents: cents }
}

/**
 * 事务重试全部失败后的待补偿落库(F-34)。
 *
 * - 累计失败次数写 metadata.refund_attempts(下一轮读回来 +1,跨轮累计,不随事务回滚丢失);
 * - 达 REFUND_MAX_ATTEMPTS 记 refund_pending_manual=true 并返回 exhausted(转人工);
 * - 本函数自己绝不抛错:它已在"退款失败"的收尾路径上,再抛只会污染调用方响应。
 */
async function markRefundPending(taskId: string, lastError: string): Promise<RefundTaskResult> {
  let rowId = ''
  let attempts = 1
  try {
    const [row] = await db
      .select({ id: llmCallLogs.id, metadata: llmCallLogs.metadata })
      .from(llmCallLogs)
      .where(
        and(
          sql`${llmCallLogs.metadata}->>'task_id' = ${taskId}`,
          sql`${llmCallLogs.callType} in ('image','video')`,
        ),
      )
      .limit(1)
    if (row) {
      rowId = String(row.id)
      const meta = (row.metadata ?? {}) as Record<string, unknown>
      const prevRaw = Number(meta.refund_attempts ?? 0)
      const prev = Number.isFinite(prevRaw) && prevRaw > 0 ? prevRaw : 0
      attempts = prev + 1
    }
  } catch (err) {
    logger.error('[billing] 读取退款累计次数失败(按本轮 1 次计)', {
      taskId,
      error: errorMessage(err),
    })
  }

  const pendingManual = attempts >= REFUND_MAX_ATTEMPTS
  const reason: RefundTaskResult['reason'] = pendingManual ? 'exhausted' : 'error'
  if (!rowId) {
    logger.error('[billing] 退款失败且定位不到计费流水(无法写待补偿)', {
      taskId,
      lastError,
    })
    return { refunded: false, refundedCents: 0, reason, attempts }
  }
  try {
    await db
      .update(llmCallLogs)
      .set({
        metadata: sql`COALESCE(${llmCallLogs.metadata}, '{}'::jsonb) || ${JSON.stringify({
          refund_attempts: attempts,
          refund_pending_manual: pendingManual,
          refund_last_error: lastError.slice(0, 500),
        })}::jsonb`,
      })
      .where(eq(llmCallLogs.id, rowId))
  } catch (err) {
    logger.error('[billing] 写退款待补偿标记失败(退款仍会在下次轮询重试)', {
      taskId,
      attempts,
      error: errorMessage(err),
    })
  }
  logger.error('[billing] 多模态任务失败退款未完成(已记待补偿)', {
    taskId,
    reason,
    attempts,
    lastError,
  })
  return { refunded: false, refundedCents: 0, reason, attempts }
}

// =============================================================================
// 6. 两段式计费:预扣 + 结算(2026-09-12 立)
// -----------------------------------------------------------------------------
// 解决问题:原「事前 checkQuota + 事后 recordCall 扣费」只挡余额为 0 的 Key,
// 余额充足的 Key 发起长请求(如 10 万 token 生成)可透支到任意负成本敞口。
// 两段式:调用前按预估用量预扣(封顶当前余额),调用后按实际用量结算,
// 总扣减恒等于实际用量(预扣多退少补),敞口上限 = 单次预扣额。
// 预扣凭证 PreDeduction 由调用方透传回 recordCall({ preDeducted }),结算自动完成。
// =============================================================================

/** 预扣凭证:记录调用前实际预扣的 token / 成本(分),0 = 对应维度无限额度未预扣 */
export interface PreDeduction {
  apiKeyId: string
  userId: string
  tokens: number
  cents: number
  /**
   * F-723(2026-11-13):预扣时的扣款池凭证。结算严格按此凭证落库,
   * 不再以"结算时刻"的 Key 组归属重新选池(请求期间 Key 被移出/加入组,
   * 会把退款/补扣打到错误账户)。可选字段:历史调用方未带 target 时回退到
   * getKeyGroup 的现状逻辑,保证向后兼容。
   */
  target?: 'group' | 'personal'
  groupId?: string
}

/**
 * F-35(2026-11-11):结算结果。ok=false 表示有界重试后仍未完成对账,
 * 调用方必须把它当失败处理(标记待对账 / 返回计费错误),不得静默当成功。
 */
interface SettlePreDeductionResult {
  ok: boolean
  /** 实际尝试次数(0 = delta 为 0,无需动账) */
  attempts: number
  /** ok=false 时的最后一条错误信息 */
  reason?: string
}

interface PreDeductInput {
  apiKeyId: string
  model: string
  userId?: string
  /** 预估 prompt token 数(调用方按字符数/4 估算) */
  estimatedPromptTokens: number
  /** 预估 completion token 数(调用方传 max_tokens,未传建议 1024) */
  estimatedCompletionTokens: number
  /**
   * 多模态计费(2026-09-13):callType=image|video|audio 时按定价行 billingMode 预估;
   * units=image 张数 / video 次数或秒数。per_call 走 estimatedPromptTokens 分档。
   */
  callType?: 'chat' | 'image' | 'video' | 'audio'
  billingUnits?: number
  /**
   * strict 模式(2026-11-27):预扣写库失败必须向上抛,不得降级为「无预扣」放行。
   * 仅限确实把预扣额当风控前置的调用方使用;默认 false 保持既有容错语义。
   */
  strict?: boolean
}

/**
 * 调用前预扣余额(两段式第一阶段)。
 *
 * - 预估成本 = calculateCost(model, estPrompt, estCompletion)(含网关/分组/阶梯倍率)
 * - 预扣额封顶当前余额(余额不足按余额全额预扣,尽量覆盖敞口)
 * - tokenBalance 与 costBalanceCents 任一为 -1(无限额度)则该维度不预扣
 * - 两者均无需预扣(无限额度)或预扣额为 0 → 返回 null(调用方无需透传凭证)
 * - 组池 Key 扣 sharedTokenBalance / sharedCostBalanceCents,个人 Key 扣自身余额
 * - 失败容错:任何 db 错误只 log 并返回 null(降级为无预扣,主链路不受影响)
 */
export async function preDeductQuota(input: PreDeductInput): Promise<PreDeduction | null> {
  try {
    const [row] = await dbRead
      .select({
        id: developerApiKeys.id,
        userId: developerApiKeys.userId,
        status: developerApiKeys.status,
        tokenBalance: developerApiKeys.tokenBalance,
        costBalanceCents: developerApiKeys.costBalanceCents,
      })
      .from(developerApiKeys)
      .where(eq(developerApiKeys.id, input.apiKeyId))
      .limit(1)
    if (!row || row.status !== 'active') return null

    const estTokens = Math.max(
      0,
      Math.ceil(input.estimatedPromptTokens + input.estimatedCompletionTokens),
    )
    const cost = await calculateCost(
      input.model,
      Math.max(0, Math.ceil(input.estimatedPromptTokens)),
      Math.max(0, Math.ceil(input.estimatedCompletionTokens)),
      {
        callType: input.callType,
        units: input.billingUnits,
      },
      input.userId,
    )
    // 计费熔断(F,2026-09-16):定价不可用(查询失败且无缓存)时宁拒不预扣——
    // 抛出后由 v1 网关转 503 fail-closed;否则 cost=0 会静默免费放行。
    if (cost.source === 'unavailable') {
      throw new BillingUnavailableError()
    }
    // source=default 表示既没匹配到配置行也没匹配到定价行（常见于自造别名/下架模型）。
    // 除无限额度内部 Key 外一律 fail-closed，禁止路由到上游后按 0 元结算。
    if (cost.source === 'default' && !(row.tokenBalance === -1 && row.costBalanceCents === -1)) {
      throw new ModelPricingMissingError(input.model)
    }
    const estCents = Math.max(0, cost.totalCostCents)

    const tokensToDeduct = row.tokenBalance === -1 ? 0 : Math.min(estTokens, row.tokenBalance)
    const centsToDeduct = row.costBalanceCents === -1 ? 0 : Math.min(estCents, row.costBalanceCents)
    if (tokensToDeduct <= 0 && centsToDeduct <= 0) return null

    const groupInfo = await getKeyGroup(input.apiKeyId)
    const base = { apiKeyId: row.id, userId: row.userId }

    if (groupInfo && groupInfo.enabled) {
      if (groupInfo.sharedTokenBalance === -1 && groupInfo.sharedCostBalanceCents === -1)
        return null
      const t =
        groupInfo.sharedTokenBalance === -1
          ? 0
          : Math.min(estTokens, Math.max(0, groupInfo.sharedTokenBalance))
      const c =
        groupInfo.sharedCostBalanceCents === -1
          ? 0
          : Math.min(estCents, Math.max(0, groupInfo.sharedCostBalanceCents))
      if (t <= 0 && c <= 0) return null
      const [updated] = await db
        .update(apiKeyGroups)
        .set({
          sharedTokenBalance:
            t > 0
              ? sql`CASE WHEN ${apiKeyGroups.sharedTokenBalance} = -1 THEN -1 WHEN ${apiKeyGroups.sharedTokenBalance} >= ${t} THEN ${apiKeyGroups.sharedTokenBalance} - ${t} ELSE 0 END`
              : sql`${apiKeyGroups.sharedTokenBalance}`,
          sharedCostBalanceCents:
            c > 0
              ? sql`CASE WHEN ${apiKeyGroups.sharedCostBalanceCents} = -1 THEN -1 WHEN ${apiKeyGroups.sharedCostBalanceCents} >= ${c} THEN ${apiKeyGroups.sharedCostBalanceCents} - ${c} ELSE 0 END`
              : sql`${apiKeyGroups.sharedCostBalanceCents}`,
          updatedAt: new Date(),
        })
        .where(eq(apiKeyGroups.id, groupInfo.groupId))
        .returning({
          sharedTokenBalance: apiKeyGroups.sharedTokenBalance,
          sharedCostBalanceCents: apiKeyGroups.sharedCostBalanceCents,
        })
      if (!updated) return null
      // 实际扣减额按扣后余额反推(并发下可能与预估值不同,以实际为准)
      const actualTokens =
        groupInfo.sharedTokenBalance === -1
          ? 0
          : Math.max(0, groupInfo.sharedTokenBalance - (updated.sharedTokenBalance ?? 0))
      const actualCents =
        groupInfo.sharedCostBalanceCents === -1
          ? 0
          : Math.max(0, groupInfo.sharedCostBalanceCents - (updated.sharedCostBalanceCents ?? 0))
      if (actualTokens <= 0 && actualCents <= 0) return null
      // F-723:凭证记录"组池"目标 + 具体 groupId,供结算按凭证落库
      return {
        ...base,
        tokens: actualTokens,
        cents: actualCents,
        target: 'group',
        groupId: groupInfo.groupId,
      }
    }

    // 个人余额
    if (row.tokenBalance === -1 && row.costBalanceCents === -1) return null
    const [updated] = await db
      .update(developerApiKeys)
      .set({
        tokenBalance:
          tokensToDeduct > 0
            ? sql`CASE WHEN ${developerApiKeys.tokenBalance} = -1 THEN -1 WHEN ${developerApiKeys.tokenBalance} >= ${tokensToDeduct} THEN ${developerApiKeys.tokenBalance} - ${tokensToDeduct} ELSE 0 END`
            : sql`${developerApiKeys.tokenBalance}`,
        costBalanceCents:
          centsToDeduct > 0
            ? sql`CASE WHEN ${developerApiKeys.costBalanceCents} = -1 THEN -1 WHEN ${developerApiKeys.costBalanceCents} >= ${centsToDeduct} THEN ${developerApiKeys.costBalanceCents} - ${centsToDeduct} ELSE 0 END`
            : sql`${developerApiKeys.costBalanceCents}`,
        updatedAt: new Date(),
      })
      .where(eq(developerApiKeys.id, row.id))
      .returning({
        tokenBalance: developerApiKeys.tokenBalance,
        costBalanceCents: developerApiKeys.costBalanceCents,
      })
    if (!updated) return null
    const actualTokens =
      row.tokenBalance === -1 ? 0 : Math.max(0, row.tokenBalance - (updated.tokenBalance ?? 0))
    const actualCents =
      row.costBalanceCents === -1
        ? 0
        : Math.max(0, row.costBalanceCents - (updated.costBalanceCents ?? 0))
    if (actualTokens <= 0 && actualCents <= 0) return null
    // F-723:凭证记录"个人池"目标
    return {
      ...base,
      tokens: actualTokens,
      cents: actualCents,
      target: 'personal',
    }
  } catch (err) {
    // 计费熔断(F):定价不可用必须向上穿透(fail-closed),不得降级为"无预扣"放行
    if (err instanceof BillingUnavailableError) throw err
    // strict 模式(2026-11-27):预扣写库失败同样必须穿透,否则调用方以为已预扣、
    // 实际全程无预扣,余额被跑穿也无人知。
    if (input.strict) throw err
    logger.error('[billing] preDeductQuota failed(降级为无预扣)', {
      apiKeyId: input.apiKeyId,
      model: input.model,
      error: errorMessage(err),
    })
    return null
  }
}

/** F-35(2026-11-11):结算有界重试退避(首次 + 2 次重试)。只重放单条原子 UPDATE。 */
const SETTLE_RETRY_DELAYS_MS = [20, 50]

/**
 * 单次结算写库(拆出以便重试):组池 Key 结算组池余额,个人 Key 结算自身余额。
 * 只有一条原子 UPDATE,重试幂等性依赖单语句失败即未落库;若上游连接断开在 commit
 * 之后,重试可能重复应用 delta,这是有界重试的已知敞口(远优于永久不结算)。
 */
async function applySettlementDelta(
  pre: PreDeduction,
  deltaTokens: number,
  deltaCents: number,
): Promise<void> {
  const buildSet =
    (tokenCol: typeof developerApiKeys.tokenBalance | typeof apiKeyGroups.sharedTokenBalance) =>
    (
      centsCol:
        typeof developerApiKeys.costBalanceCents | typeof apiKeyGroups.sharedCostBalanceCents,
    ) => {
      const tokenExpr =
        deltaTokens === 0
          ? sql`${tokenCol}`
          : deltaTokens > 0
            ? sql`CASE WHEN ${tokenCol} = -1 THEN -1 ELSE ${tokenCol} + ${deltaTokens} END`
            : sql`CASE WHEN ${tokenCol} = -1 THEN -1 WHEN ${tokenCol} >= ${-deltaTokens} THEN ${tokenCol} - ${-deltaTokens} ELSE 0 END`
      const centsExpr =
        deltaCents === 0
          ? sql`${centsCol}`
          : deltaCents > 0
            ? sql`CASE WHEN ${centsCol} = -1 THEN -1 ELSE ${centsCol} + ${deltaCents} END`
            : sql`CASE WHEN ${centsCol} = -1 THEN -1 WHEN ${centsCol} >= ${-deltaCents} THEN ${centsCol} - ${-deltaCents} ELSE 0 END`
      return { tokenExpr, centsExpr }
    }

  // F-723(2026-11-13):结算严格按预扣凭证记录的目标池落库,不再重新解析 Key 的
  // 当前组归属(请求期间 Key 被移出/加入组会导致跨账户退款/补扣)。
  // 凭证缺失时回退到 getKeyGroup 的现状逻辑,保证向后兼容。
  let groupInfo: { groupId: string } | null
  if (pre.target) {
    groupInfo = pre.target === 'group' && pre.groupId ? { groupId: pre.groupId } : null
  } else {
    const resolved = await getKeyGroup(pre.apiKeyId)
    groupInfo = resolved && resolved.enabled ? { groupId: resolved.groupId } : null
  }
  if (groupInfo) {
    const { tokenExpr, centsExpr } = buildSet(apiKeyGroups.sharedTokenBalance)(
      apiKeyGroups.sharedCostBalanceCents,
    )
    await db
      .update(apiKeyGroups)
      .set({
        sharedTokenBalance: tokenExpr,
        sharedCostBalanceCents: centsExpr,
        updatedAt: new Date(),
      })
      .where(eq(apiKeyGroups.id, groupInfo.groupId))
  } else {
    const { tokenExpr, centsExpr } = buildSet(developerApiKeys.tokenBalance)(
      developerApiKeys.costBalanceCents,
    )
    await db
      .update(developerApiKeys)
      .set({
        tokenBalance: tokenExpr,
        costBalanceCents: centsExpr,
        updatedAt: new Date(),
      })
      .where(eq(developerApiKeys.id, pre.apiKeyId))
  }
}

/**
 * 结算预扣(两段式第二阶段):按实际用量与预扣额对账,多退少补。
 *
 * - delta = 预扣 - 实际;delta > 0 退款(余额回补),delta < 0 补扣(余额够则扣,不够扣到 0 为止)
 * - 组池 Key 结算组池余额,个人 Key 结算自身余额
 * - 总扣减恒等式:预扣 + 结算调整 = 实际用量(补扣不足时存在少量敞口,log 可审计)
 * - F-35(2026-11-11):原「失败只 log」导致预扣永久停留。改为有界重试(2 次、短退避),
 *   仍失败则返回 { ok:false, reason },由调用方决定如何告知/标记待对账。
 */
export async function settlePreDeductionStrict(
  pre: PreDeduction,
  actualTokens: number,
  actualCostCents: number,
): Promise<SettlePreDeductionResult> {
  // 订阅窗口用量累加(2026-09-16 立):按本次调用的"实际用量"累加进日/周/月窗口。
  // 必须置于下方 delta===0 提前 return 之前 —— 否则"预扣恰好等于实扣"的调用
  // (deltaTokens/deltaCents 均为 0)会跳过窗口记账,导致窗口额度被无限透支。
  // 重试只重放下面的余额调整,窗口累加**只做一次**,否则退避重试会把窗口用量放大数倍。
  try {
    await consumeSubscriptionWindowUsage(
      pre.userId,
      Math.max(0, actualTokens),
      Math.max(0, actualCostCents),
    )
  } catch (err) {
    // 窗口记账是附加约束,失败不阻断余额对账
    logger.warn('[billing] 订阅窗口用量累加失败(不影响结算)', {
      userId: pre.userId,
      error: errorMessage(err),
    })
  }

  const deltaTokens = pre.tokens - Math.max(0, actualTokens)
  const deltaCents = pre.cents - Math.max(0, actualCostCents)
  if (deltaTokens === 0 && deltaCents === 0) return { ok: true, attempts: 0 }

  let lastError: unknown = null
  const maxAttempts = SETTLE_RETRY_DELAYS_MS.length + 1
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await applySettlementDelta(pre, deltaTokens, deltaCents)
      return { ok: true, attempts: attempt }
    } catch (err) {
      lastError = err
      const delay = SETTLE_RETRY_DELAYS_MS[attempt - 1]
      if (delay !== undefined) await sleepMs(delay)
    }
  }
  return {
    ok: false,
    attempts: maxAttempts,
    reason: errorMessage(lastError),
  }
}

/**
 * 兼容出口:保留原有「失败不抛错、resolve void」契约(既有调用方/测试依赖)。
 * 生产链路(recordCall)已改用 settlePreDeductionStrict,失败会被标记为待对账。
 */
export async function settlePreDeduction(
  pre: PreDeduction,
  actualTokens: number,
  actualCostCents: number,
): Promise<void> {
  const result = await settlePreDeductionStrict(pre, actualTokens, actualCostCents)
  if (result.ok) return
  logger.error('[billing] settlePreDeduction failed(预扣对账未完成,需人工核对)', {
    apiKeyId: pre.apiKeyId,
    preTokens: pre.tokens,
    preCents: pre.cents,
    actualTokens,
    actualCostCents,
    attempts: result.attempts,
    error: result.reason,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
