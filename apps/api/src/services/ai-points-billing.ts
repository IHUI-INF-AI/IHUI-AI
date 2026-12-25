// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 用量智汇值结算(WorkBuddy 倍率口径, 2026-12-21 恢复)。
 *
 * 边界:
 * - 用户扣减只看智汇值账户, 1 元 = 100 智汇值, 账内按整数存储(1 单位 = 1 智汇值);
 * - 普通对话模型沿用统一倍率公式: points = ceil((prompt + completion) / 1000 × points_multiplier),
 *   points_multiplier 取后台模型倍率(0 = 显式免费); 有 token 且倍率 > 0 时最低 1 智汇值;
 * - 输出远贵于输入的专用模型(TTS、:batch 批处理)改按输入/输出分项费率计费:
 *   费率取 `ai_pricing` 零售价与采购成本 ×3 的高值(见 llm-points-pricing),
 *   避免用单一高倍率同时压高输入价、又或单一低倍率导致输出亏本(2026-12-21 立);
 * - 平台成本仍由 `ai_cost_records` 单独记录, 和用户扣费是两本账(成本估算见 llm-points-pricing);
 * - 开工前按 prompt + max_tokens 冻结智汇值, 结算按真实 usage 多退少补。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { LLM_COST_MARKUP, getLlmPointsRates, type LlmPointsRates } from './llm-points-pricing.js'
import { resolvePersonalPoolCost } from './personal-pool-cost.js'
import { getPointsMultiplier } from './points-multiplier-resolver.js'
import { getActivePointsPromotionForModel } from './points-promotion-resolver.js'
import { applyPromotionToUnitPrice } from './points-promotion.js'
import { recordAiCost } from '../plugins/ai-cost.js'
import { logger } from '../utils/logger.js'
import {
  getPointsHoldPricingSnapshot,
  reservePointsUsage,
  settlePointsUsage,
  type ReservePointsUsageResult,
  type SettlePointsUsageResult,
} from './points-service.js'

/** 预检默认输出上限:请求未显式传 max_tokens 时,按 4K 输出冻结,避免无上限白跑。 */
export const DEFAULT_MAX_COMPLETION_TOKENS = 4096
/** 硬上限,防止客户端塞一个超大 max_tokens 把余额冻结成负数。 */
export const MAX_COMPLETION_TOKENS = 131_072

type LlmPricingSource = 'points_multiplier' | 'ai_pricing' | 'unknown_default'

interface LlmPointsQuote {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  /** 实际应扣智汇值(整数) */
  points: number
  inputPointsPer1k: number
  outputPointsPer1k: number
  /** 展示用倍率:输入/输出同价,等于后台 points_multiplier */
  multiplier: number
  /** 命中的模型标识;用于预扣快照与审计 */
  pricingModelId: string | null
  pricingSource: LlmPricingSource
}

export interface LlmPointsSettlement extends SettlePointsUsageResult {
  quote: LlmPointsQuote
}

/** 纯换算:输入/输出分开计价,不足 1 积分按 1 积分;零 token 返回 0。 */
export function computeLlmPoints(input: {
  promptTokens: number
  completionTokens: number
  inputPointsPer1k: number
  outputPointsPer1k: number
}): number {
  const promptTokens = Math.max(0, Math.floor(input.promptTokens))
  const completionTokens = Math.max(0, Math.floor(input.completionTokens))
  const inputRate = Number.isFinite(input.inputPointsPer1k)
    ? Math.max(0, input.inputPointsPer1k)
    : 0
  const outputRate = Number.isFinite(input.outputPointsPer1k)
    ? Math.max(0, input.outputPointsPer1k)
    : 0
  if (promptTokens + completionTokens <= 0) return 0
  const raw = (promptTokens / 1000) * inputRate + (completionTokens / 1000) * outputRate
  if (raw <= 0) return 0
  return Math.max(1, Math.ceil(raw))
}

/** 从请求体读取客户端声明的最大输出 token;未声明时用 4K,硬上限 128K。 */
export function readMaxCompletionTokens(
  body: unknown,
  fallback = DEFAULT_MAX_COMPLETION_TOKENS,
): number {
  const obj = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const raw =
    obj.max_tokens ??
    obj.max_completion_tokens ??
    obj.maxTokens ??
    obj.max_output_tokens ??
    fallback
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.min(MAX_COMPLETION_TOKENS, Math.max(1, Math.floor(n)))
}

/** 预扣快照里的费率(结算按它算,避免调价影响在途请求)。 */
interface LlmRatesOverride {
  inputPointsPer1k: number
  outputPointsPer1k: number
  pricingModelId?: string | null
  pricingSource?: string
}

function normalizePricingSource(value: string | undefined): LlmPricingSource {
  if (value === 'ai_pricing' || value === 'unknown_default') return value
  return 'points_multiplier'
}

/**
 * 输出远贵于输入的专用模型(TTS / :batch)走输入输出分项计价。
 * 普通对话模型继续用 WorkBuddy 风格单一倍率,不因本函数改变既有倍率口径。
 */
export function isSplitTokenBillingModel(modelId: string): boolean {
  const raw = (modelId || '').trim().toLowerCase()
  if (!raw) return false
  if (/(?:^|[\/\-_.:])tts(?:$|[\/\-_.:])/.test(raw)) return true
  return /:batch$/.test(raw)
}

/**
 * 分项计费模型(TTS / :batch)的活动折后费率。
 *
 * 2026-12-22 加固:与媒体单位价使用同一条成本保底(折后不低于成本×1.8)。
 * 只有 costBasis='config'(真实后台采购成本)才作为保底;无成本时按零售价基线
 * 正常打折,不把零售价当成本二次放大。
 */
export function applySplitTokenPromotion(
  rates: Pick<
    LlmPointsRates,
    'inputPointsPer1k' | 'outputPointsPer1k' | 'inputCostPer1k' | 'outputCostPer1k' | 'costBasis'
  >,
  discountMultiplier?: number | null,
): { inputPointsPer1k: number; outputPointsPer1k: number } {
  const inputCost = rates.costBasis === 'config' ? rates.inputCostPer1k : null
  const outputCost = rates.costBasis === 'config' ? rates.outputCostPer1k : null
  return {
    inputPointsPer1k: applyPromotionToUnitPrice(
      rates.inputPointsPer1k,
      discountMultiplier,
      inputCost,
      6,
    ),
    outputPointsPer1k: applyPromotionToUnitPrice(
      rates.outputPointsPer1k,
      discountMultiplier,
      outputCost,
      6,
    ),
  }
}

/** 读取模型当前倍率并算出应扣智汇值;免倍率模型(0x)返回 0。 */
export async function quoteLlmPoints(input: {
  modelId: string
  promptTokens: number
  completionTokens: number
  /** 号池实际命中的上游平台;按上游 credits 独立计价的平台据此取自己的倍率 */
  providerCode?: string | null
  /** 结算时传预扣快照;缺省才读当前倍率 */
  ratesOverride?: LlmRatesOverride | null
}): Promise<LlmPointsQuote> {
  const effective = input.ratesOverride
    ? {
        inputPointsPer1k: input.ratesOverride.inputPointsPer1k,
        outputPointsPer1k: input.ratesOverride.outputPointsPer1k,
        pricingModelId: input.ratesOverride.pricingModelId ?? null,
        pricingSource: normalizePricingSource(input.ratesOverride.pricingSource),
      }
    : await (async () => {
        // 2026-12-25 统一口径：所有 token 模型都先读「渠道 × 模型」的真实分项费率
        // （售价列 input/output_price_per_1k），输入与输出分开计价；只有配置行没有可用
        // 费率时才回落到旧单倍率。
        const splitRates = await getLlmPointsRates(input.modelId, {
          providerCode: input.providerCode ?? null,
        })
        if (splitRates) {
          const promo = await getActivePointsPromotionForModel(input.modelId)
          const effective = applySplitTokenPromotion(splitRates, promo?.discountMultiplier)
          return {
            inputPointsPer1k: effective.inputPointsPer1k,
            outputPointsPer1k: effective.outputPointsPer1k,
            pricingModelId: splitRates.pricingModelId || input.modelId,
            pricingSource: 'ai_pricing' as const,
          }
        }
        const multiplier = await getPointsMultiplier(input.modelId, null, input.providerCode)
        return {
          inputPointsPer1k: multiplier,
          outputPointsPer1k: multiplier,
          pricingModelId: input.modelId,
          pricingSource: 'points_multiplier' as const,
        }
      })()
  const promptTokens = Math.max(0, Math.floor(input.promptTokens))
  const completionTokens = Math.max(0, Math.floor(input.completionTokens))
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    points: computeLlmPoints({
      promptTokens,
      completionTokens,
      inputPointsPer1k: effective.inputPointsPer1k,
      outputPointsPer1k: effective.outputPointsPer1k,
    }),
    inputPointsPer1k: effective.inputPointsPer1k,
    outputPointsPer1k: effective.outputPointsPer1k,
    multiplier: Math.max(effective.inputPointsPer1k, effective.outputPointsPer1k),
    pricingModelId: effective.pricingModelId,
    pricingSource: effective.pricingSource,
  }
}

/** 预检失败的结构化结果:HTTP/WS 共用同一套错误码与文案,避免两条通道漂移。 */
interface LlmReservationFailure {
  ok: false
  status: number
  errorCode: string
  message: string
  data?: Record<string, unknown>
}

interface LlmReservationSuccess {
  ok: true
  userId: string
  referenceId: string
  source: string
  quote: LlmPointsQuote
  reservation: ReservePointsUsageResult
}

type LlmReservationResult = LlmReservationSuccess | LlmReservationFailure

/**
 * 预检 + 冻结的结构化入口(不直接写 HTTP 响应)。
 *
 * WS 通道无法用 FastifyReply,所以把“报价 → 未定价/异常拦截 → 冻结 → 重放/并发拦截
 * → 余额不足拦截”收在这里;HTTP 的 `ensureLlmPointsBalance` 只是它的一层 reply 适配。
 */
export async function reserveLlmPoints(input: {
  userId: string
  modelId: string
  promptTokens: number
  maxCompletionTokens?: number
  source?: string
  referenceId: string
  providerCode?: string | null
}): Promise<LlmReservationResult> {
  const maxCompletionTokens = input.maxCompletionTokens ?? DEFAULT_MAX_COMPLETION_TOKENS
  const quote = await quoteLlmPoints({
    modelId: input.modelId,
    promptTokens: input.promptTokens,
    completionTokens: maxCompletionTokens,
    providerCode: input.providerCode,
  })
  // 0 倍率是后台显式免费档:quote.points = 0 直接放行,reservePointsUsage 会返回零冻结。
  const source = input.source ?? 'llm_chat'
  const reservation = await reservePointsUsage({
    userId: input.userId,
    amount: quote.points,
    source,
    referenceId: input.referenceId,
    modelId: input.modelId,
    pricingSnapshot: {
      inputPointsPer1k: quote.inputPointsPer1k,
      outputPointsPer1k: quote.outputPointsPer1k,
      pricingModelId: quote.pricingModelId,
      pricingSource: quote.pricingSource,
      frozenAt: new Date().toISOString(),
    },
  })
  if (reservation.alreadySettled) {
    return {
      ok: false,
      status: 409,
      errorCode: 'DUPLICATE_REQUEST',
      message: '该请求已完成计费,不能重复调用;请发起新的请求',
    }
  }
  if (reservation.alreadyHeld) {
    return {
      ok: false,
      status: 409,
      errorCode: 'REQUEST_IN_PROGRESS',
      message: '该请求正在处理中,请勿重复提交',
    }
  }
  if (reservation.shortfall > 0) {
    return {
      ok: false,
      status: 402,
      errorCode: 'INSUFFICIENT_POINTS',
      message:
        '智汇值不足,请充值、兑换智汇值或升级会员(会员每日 100 智汇值起,每月再送 2,000 智汇值)后重试',
      data: {
        balance: reservation.remaining,
        required: quote.points,
        model: input.modelId,
        maxCompletionTokens,
        inputPointsPer1k: quote.inputPointsPer1k,
        outputPointsPer1k: quote.outputPointsPer1k,
        pricingModelId: quote.pricingModelId,
      },
    }
  }
  return {
    ok: true,
    userId: input.userId,
    referenceId: input.referenceId,
    source,
    quote,
    reservation,
  }
}

/**
 * 调用前预检 + 冻结(HTTP 适配层)。
 *
 * - 0 倍率免费模型允许零冻结直接调用;
 * - 按 prompt + 本次声明的 max_tokens 冻结,并发请求不能重复使用同一笔余额;
 * - 返回 false 表示已响应,调用方直接 return。
 */
export async function ensureLlmPointsBalance(
  request: FastifyRequest,
  reply: FastifyReply,
  modelId: string,
  estimatedPromptTokens: number,
  maxCompletionTokens = DEFAULT_MAX_COMPLETION_TOKENS,
  options: { source?: string; referenceId?: string; providerCode?: string | null } = {},
): Promise<boolean> {
  const userId = request.userId
  if (!userId) return true
  try {
    const result = await reserveLlmPoints({
      userId,
      modelId,
      promptTokens: estimatedPromptTokens,
      maxCompletionTokens,
      source: options.source ?? 'llm_chat',
      referenceId: options.referenceId ?? request.id,
      providerCode: options.providerCode,
    })
    if (!result.ok) {
      reply.status(result.status).send({
        code: result.status,
        errorCode: result.errorCode,
        message: result.message,
        ...(result.data ? { data: result.data } : {}),
      })
      return false
    }
    return true
  } catch (err) {
    request.log?.error?.({ err, userId, modelId }, '[ai-points-billing] 积分预检失败')
    reply.status(503).send({
      code: 503,
      errorCode: 'POINTS_SERVICE_UNAVAILABLE',
      message: '智汇值服务暂不可用,请稍后重试',
    })
    return false
  }
}

/**
 * 上游成功后结算 LLM 积分。
 * 有 hold 时先释放 hold,再按真实 usage 扣费:多冻结的部分自动退回。
 */
export async function settleLlmPointsUsage(input: {
  userId: string
  modelId: string
  promptTokens: number
  completionTokens: number
  source: string
  description?: string
  referenceId?: string
  holdReferenceId?: string
  holdSource?: string
  /** 实际命中的上游平台;无预扣快照时据此取 WorkBuddy 等平台自己的倍率 */
  providerCode?: string | null
  /** 调用方已单独写平台成本账时置 true,跳过本函数内的 llm_chat 成本自动落账,避免双记。 */
  costRecordedByCaller?: boolean
}): Promise<LlmPointsSettlement> {
  const holdSource = input.holdSource ?? input.source
  const holdReferenceId = input.holdReferenceId ?? input.referenceId
  let ratesOverride: LlmRatesOverride | null = null
  if (holdReferenceId) {
    const snap = await getPointsHoldPricingSnapshot({
      userId: input.userId,
      source: holdSource,
      referenceId: holdReferenceId,
    })
    if (
      snap &&
      typeof snap.inputPointsPer1k === 'number' &&
      Number.isFinite(snap.inputPointsPer1k) &&
      typeof snap.outputPointsPer1k === 'number' &&
      Number.isFinite(snap.outputPointsPer1k)
    ) {
      ratesOverride = {
        inputPointsPer1k: snap.inputPointsPer1k,
        outputPointsPer1k: snap.outputPointsPer1k,
        pricingModelId: typeof snap.pricingModelId === 'string' ? snap.pricingModelId : undefined,
        pricingSource: typeof snap.pricingSource === 'string' ? snap.pricingSource : undefined,
      }
    }
  }
  const quote = await quoteLlmPoints({ ...input, ratesOverride })
  const settlement = await settlePointsUsage({
    userId: input.userId,
    amount: quote.points,
    source: input.source,
    description: input.description ?? `${input.modelId} 用量 ${quote.totalTokens} tokens`,
    referenceId: input.referenceId,
    holdReferenceId,
    holdSource,
  })

  // 2026-11-26:llm_chat 的用户积分与平台成本是两本账。此前 chat/stream、移动端、
  // ai-frontend、exam 只扣积分、不写 ai_cost_records,利润表看不到上游成本。
  // crew/stock 已在自己的适配器里 recordAiCost,这里只补 source='llm_chat',避免双记。
  if (
    !settlement.alreadySettled &&
    input.source === 'llm_chat' &&
    quote.totalTokens > 0 &&
    !input.costRecordedByCaller
  ) {
    try {
      let costBasis: 'config' | 'retail' | 'points_3x' | 'personal_pool' | 'subscription' =
        'points_3x'
      let costCents = 0
      let costStatus: 'priced' | 'unknown' | 'zero_cost' = 'unknown'
      const personalPool = await resolvePersonalPoolCost({
        provider: input.providerCode,
        modelId: input.modelId,
        promptTokens: quote.promptTokens,
        completionTokens: quote.completionTokens,
      })
      if (personalPool && personalPool.costCents !== null) {
        costCents = personalPool.costCents
        costBasis = personalPool.provider === 'qoder' ? 'subscription' : 'personal_pool'
        costStatus = personalPool.provider === 'qoder' ? 'zero_cost' : 'priced'
      } else {
        const rates = await getLlmPointsRates(input.modelId, {
          providerCode: input.providerCode ?? null,
        })
        if (rates) {
          costBasis = rates.costBasis
          if (rates.costBasis === 'config') {
            costCents =
              (quote.promptTokens / 1000) * rates.inputCostPer1k +
              (quote.completionTokens / 1000) * rates.outputCostPer1k
          }
        }
        if (costBasis === 'config') {
          costStatus = 'priced'
        } else {
          // 真实成本未知时按已收积分的 1/3 估算上游成本,并标 unknown;
          // 不把 ai_pricing 零售价直接当成本,避免把毛利算没。
          costBasis = 'points_3x'
          costCents = quote.points / LLM_COST_MARKUP
          costStatus = 'unknown'
        }
      }
      await recordAiCost({
        userId: input.userId,
        model: input.modelId,
        provider: 'ihui_points',
        promptTokens: quote.promptTokens,
        completionTokens: quote.completionTokens,
        totalTokens: quote.totalTokens,
        requestType: input.source,
        callType: 'chat',
        // 与流式/回调路径同一计费引用共用幂等键,同一次调用只许留一条成本。
        idempotencyKey: input.referenceId ? `llm_cost:${input.referenceId}` : undefined,
        // 与采购成本列的 6 位小数精度对齐，避免小额调用的 0.25 分/积分成本被 2 位取整抹成 0。
        cost: Math.max(0, Math.round(costCents * 1e6) / 1e6),
        currency: 'CNY',
        costStatus,
        metadata: JSON.stringify({
          billingReferenceId: input.referenceId ?? null,
          holdReferenceId: holdReferenceId ?? null,
          pricingModelId: quote.pricingModelId,
          pricingSource: quote.pricingSource,
          providerCode: input.providerCode ?? null,
          costBasis,
          points: quote.points,
          deducted: settlement.deducted,
          shortfall: settlement.shortfall,
        }),
      })
    } catch (err) {
      // 成本账失败不能影响用户结算;留痕待补。
      logger.warn('[ai-points-billing] llm_chat 成本记账失败(不影响积分结算)', {
        userId: input.userId,
        model: input.modelId,
        err: errorMessage(err),
      })
    }
  }

  return { ...settlement, quote }
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
