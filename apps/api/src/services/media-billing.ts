// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 媒体生成计费(2026-11-26 全收费/fail-closed 版)。
 *
 * 唯一报价源:
 *   `media-billing-pricing.ts` 的 `quoteMediaPoints` 读 `ai_pricing` 的
 *   `per_image` / `per_video` / `per_call` + `per_unit_price`(分)。
 *   1 积分 = 1 分钱，不再叠加模型倍率；没有定价行一律拒绝，不再回落兜底价。
 *
 * 三条硬约束:
 *   ① 未定价不卖:预检阶段直接 503，不让用户跑到上游才发现无法计价；
 *   ② 预扣冻结:开工前按本次报价冻结积分，结算按真实用量扣费并释放差额；
 *   ③ 幂等:同一 `referenceId` 只扣一次，重试/重复推送不会二次扣费。
 */
import { randomUUID } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import {
  getActivePointsHoldAmount,
  getPointsHoldPricingSnapshot,
  markPointHoldPendingSettlement,
  releasePointsHold as releasePointsHoldEntry,
  reservePointsUsage,
  settlePointsUsage,
} from './points-service.js'
import { findActivePricingForMode } from './pricing-service.js'
import { recordAiCost } from '../plugins/ai-cost.js'
import {
  quoteMediaPoints,
  requiredBillingMode,
  type MediaCategory,
  type MediaPointsQuote,
} from './media-billing-pricing.js'
import { getActivePointsPromotionForModel } from './points-promotion-resolver.js'
import { applyPromotionToUnitPrice } from './points-promotion.js'

/** 积分流水 source 标识；幂等查重与对账都按它定位。 */
const MEDIA_BILLING_SOURCE = 'ai_media'

/** 媒体任务(尤其视频)排队+生成可能超过 15 分钟;冻结期放宽到 60 分钟。 */
const MEDIA_HOLD_TTL_MS = 60 * 60 * 1000

/**
 * 单次请求的媒体冻结引用。不能用 `request.id`：Fastify 默认请求编号是进程内递增
 * 的 base36 计数器，进程重启后从 `req-1` 重来；若上一进程留下未释放的 hold，
 * 新进程的请求会撞上同名 hold 被判 409 REQUEST_IN_PROGRESS。这里用「请求号 + UUID」
 * 保证跨进程唯一，并在结算时取回同一引用。
 */
const mediaHoldRefByRequest = new WeakMap<FastifyRequest, string>()

function mediaHoldReferenceOf(request: FastifyRequest): string {
  const existing = mediaHoldRefByRequest.get(request)
  if (existing) return existing
  const created = `${request.id}:${randomUUID()}`
  mediaHoldRefByRequest.set(request, created)
  return created
}

/** 上游失败/未交付产物时，主动释放本次预检冻结的积分（已结算/待结算不在此列）。 */
export async function releaseMediaPointsHold(request: FastifyRequest): Promise<void> {
  const userId = request.userId
  const referenceId = mediaHoldRefByRequest.get(request)
  if (!userId || !referenceId) return
  try {
    await releasePointsHoldEntry({ userId, source: MEDIA_BILLING_SOURCE, referenceId })
  } catch (err) {
    request.log?.warn?.(
      { err, userId, referenceId },
      '[media-billing] 释放预扣失败，等待到期自动回收',
    )
  }
}

/**
 * 解析当前模型/类别的唯一报价。
 *
 * - `ai_pricing` 有匹配的 `per_image` / `per_video` / `per_call` 行 ⇒ 按分价报价；
 * - 没有匹配行、模式不匹配、单价 <= 0 ⇒ 返回 null（不可售）。
 */
async function resolveMediaPointsQuote(
  modelId: string,
  category: MediaCategory,
  units = 1,
): Promise<MediaPointsQuote | null> {
  const pricing = await findActivePricingForMode(modelId, requiredBillingMode(category))
  if (!pricing) return null
  // 限时活动价与模型目录同源:活动期按同一折扣下调用户单位价(costUnitPrice 保持成本原价,
  // 用于成本账审计),日常无活动时原价不变。
  const promo = await getActivePointsPromotionForModel(modelId)
  const perUnitPrice =
    pricing.perUnitPrice === null
      ? null
      : applyPromotionToUnitPrice(
          pricing.perUnitPrice,
          promo?.discountMultiplier,
          pricing.costUnitPrice,
        )
  return quoteMediaPoints({
    category,
    units,
    pricing: {
      billingMode: pricing.billingMode,
      perUnitPrice,
      videoUnit: pricing.videoUnit,
      costUnitPrice: pricing.costUnitPrice,
      costSource: pricing.costSource,
      costEvidenceRef: pricing.costEvidenceRef,
      costVerifiedAt: pricing.costVerifiedAt,
    },
  })
}

/**
 * 调用前预检 + 冻结。按本次报价金额冻结，而不是只判断 >0：
 * 视频按秒可能上千积分，余额 1 也放行的话用户会跑到上游才发现扣不动。
 *
 * 返回 false 表示已响应 402/503，调用方直接 return。
 */
export async function ensureMediaPointsBalance(
  request: FastifyRequest,
  reply: FastifyReply,
  modelId: string,
  category: MediaCategory,
  units = 1,
): Promise<boolean> {
  const quote = await resolveMediaPointsQuote(modelId, category, units)
  if (!quote) {
    reply.status(503).send({
      code: 503,
      errorCode: 'MEDIA_PRICING_MISSING',
      message: `该模型未配置${categoryLabel(category)}定价，暂不可售;请联系管理员补价后再试`,
      data: { model: modelId, category, units },
    })
    return false
  }

  const userId = request.userId
  if (!userId) return true

  try {
    const holdReferenceId = mediaHoldReferenceOf(request)
    const reservation = await reservePointsUsage({
      userId,
      amount: quote.points,
      source: MEDIA_BILLING_SOURCE,
      referenceId: holdReferenceId,
      modelId,
      ttlMs: MEDIA_HOLD_TTL_MS,
      pricingSnapshot: {
        modelId,
        category,
        units: quote.units,
        unitPricePoints: quote.unitPricePoints,
        videoUnit: quote.videoUnit ?? null,
        // 成本价必须一起冻结:结算时定价行下架/调价,成本账仍要按当时成本落。
        costUnitPrice:
          quote.costCents === null || quote.appliedUnits <= 0
            ? null
            : quote.costCents / quote.appliedUnits,
        costSource: quote.costSource,
        frozenAt: new Date().toISOString(),
      },
    })
    // 同 LLM:request.id 可被客户端伪造复用,已结算/在跑的引用不能再放上游。
    if (reservation.alreadySettled) {
      reply.status(409).send({
        code: 409,
        errorCode: 'DUPLICATE_REQUEST',
        message: '该请求已完成计费,不能重复生成;请发起新的请求',
      })
      return false
    }
    if (reservation.alreadyHeld) {
      reply.status(409).send({
        code: 409,
        errorCode: 'REQUEST_IN_PROGRESS',
        message: '该请求正在处理中,请勿重复提交',
      })
      return false
    }
    if (reservation.shortfall > 0) {
      reply.status(402).send({
        code: 402,
        errorCode: 'INSUFFICIENT_POINTS',
        message: `智汇值不足:本次${categoryLabel(category)}约需 ${quote.points} 智汇值,当前可用 ${reservation.remaining}`,
        data: {
          balance: reservation.remaining,
          required: quote.points,
          category,
          units: quote.units,
          applied_units: quote.appliedUnits,
          unit_points: quote.unitPricePoints,
          model: modelId,
        },
      })
      return false
    }
    return true
  } catch (err) {
    request.log?.error?.({ err, userId, modelId, category }, '[media-billing] 积分预检失败')
    reply.status(503).send({
      code: 503,
      errorCode: 'POINTS_SERVICE_UNAVAILABLE',
      message: '智汇值服务暂不可用,请稍后重试',
    })
    return false
  }
}

/**
 * 生成成功后扣分。返回实际扣掉的积分(0 = 已扣过/扣分失败)。
 *
 * `referenceId` 必须是稳定唯一的业务引用(任务 id / 生成记录 id)；
 * `holdReferenceId` 默认取本次预检冻结的请求级唯一引用(见 mediaHoldReferenceOf)，与 hold 对齐。
 */
/**
 * 用预扣时的单位价快照重建报价。管理员在 60 分钟冻结窗口内调价/下架,
 * 结算仍按用户预检时确认的价格,不按新价补差。
 */
function quoteFromHoldSnapshot(
  snapshot: Record<string, unknown> | null,
  category: MediaCategory,
  units: number,
  modelId?: string,
): MediaPointsQuote | null {
  if (!snapshot || snapshot.category !== category) return null
  // 预检与结算必须是同一个模型。旧代码用占位模型预检、实际模型结算，快照价会把
  // 90 分的编辑模型按 60 分占位价结算；模型不同则丢弃快照，按真实模型实时报价。
  if (
    typeof snapshot.modelId === 'string' &&
    modelId &&
    snapshot.modelId.trim().toLowerCase() !== modelId.trim().toLowerCase()
  ) {
    return null
  }
  const unit = snapshot.unitPricePoints
  if (typeof unit !== 'number' || !Number.isFinite(unit) || unit <= 0) return null
  const costUnit = snapshot.costUnitPrice
  return quoteMediaPoints({
    category,
    units,
    pricing: {
      billingMode: requiredBillingMode(category),
      perUnitPrice: unit,
      videoUnit: snapshot.videoUnit === 'second' ? 'second' : 'call',
      costUnitPrice:
        typeof costUnit === 'number' && Number.isFinite(costUnit) && costUnit >= 0
          ? costUnit
          : null,
      // 预扣快照里的来源已经由报价时按凭证解析过，结算沿用冻结口径，不被后续改价/改来源影响。
      costSource: typeof snapshot.costSource === 'string' ? snapshot.costSource : null,
      costSourceResolved: true,
    },
  })
}

export async function chargeMediaPoints(
  request: FastifyRequest,
  modelId: string,
  category: MediaCategory,
  units: number,
  referenceId: string,
  holdReferenceId = mediaHoldRefByRequest.get(request) ?? request.id,
): Promise<number> {
  const userId = request.userId
  if (!userId || !referenceId) return 0
  const snapshot = await getPointsHoldPricingSnapshot({
    userId,
    source: MEDIA_BILLING_SOURCE,
    referenceId: holdReferenceId,
  })
  const quote =
    quoteFromHoldSnapshot(snapshot, category, units, modelId) ??
    (await resolveMediaPointsQuote(modelId, category, units))
  if (!quote) {
    // 预检时已有定价、产物交付时定价行刚好过期/被下架:不能 0 元放走。
    // 按开工前冻结的金额结算(那是用户当时确认过的最高价),无 hold 才留告警。
    const holdAmount = await getActivePointsHoldAmount({
      userId,
      source: MEDIA_BILLING_SOURCE,
      referenceId: holdReferenceId,
    })
    if (holdAmount !== null && holdAmount > 0) {
      try {
        const settlement = await settlePointsUsage({
          userId,
          amount: holdAmount,
          source: MEDIA_BILLING_SOURCE,
          description:
            `媒体定价行失效,按预扣额结算(model=${modelId}, category=${category}, reference=${referenceId})`.slice(
              0,
              255,
            ),
          referenceId,
          holdReferenceId,
        })
        request.log.warn(
          {
            model: modelId,
            category,
            units,
            referenceId,
            holdAmount,
            deducted: settlement.deducted,
          },
          '[media-billing] 定价行失效,已按预扣额结算;请立即补价',
        )
        return settlement.alreadySettled ? 0 : settlement.deducted
      } catch (err) {
        // 产物已交付、上游成本已发生:不能释放 hold 变成免费,标成待结算交给周期任务。
        await markPointHoldPendingSettlement({
          userId,
          source: MEDIA_BILLING_SOURCE,
          referenceId: holdReferenceId,
          amount: holdAmount,
          settlementReferenceId: referenceId,
          description:
            `媒体定价行失效,待结算(model=${modelId}, category=${category}, reference=${referenceId})`.slice(
              0,
              255,
            ),
        }).catch(() => undefined)
        request.log.error(
          { err, model: modelId, category, units, referenceId, holdAmount },
          '[media-billing] 定价行失效且预扣额结算失败,已标记待结算(产物已交付)',
        )
        return 0
      }
    }
    request.log.warn(
      { model: modelId, category, units, referenceId },
      '[media-billing] 产物已交付但定价行缺失且无有效预扣,无法扣分;已留成本告警',
    )
    return 0
  }

  let deducted = 0
  let alreadySettled = false
  try {
    const settlement = await settlePointsUsage({
      userId,
      amount: quote.points,
      source: MEDIA_BILLING_SOURCE,
      description:
        `媒体生成扣分(${category}, model=${modelId}, units=${quote.appliedUnits}, unit=${quote.unitPricePoints}, source=${quote.source})`.slice(
          0,
          255,
        ),
      referenceId,
      holdReferenceId,
    })
    alreadySettled = settlement.alreadySettled
    deducted = alreadySettled ? 0 : settlement.deducted
    if (!alreadySettled && settlement.shortfall > 0) {
      request.log.warn(
        {
          model: modelId,
          category,
          units,
          referenceId,
          shortfall: settlement.shortfall,
          deducted: settlement.deducted,
        },
        '[media-billing] 积分不足,已部分结算',
      )
    }
  } catch (err) {
    // 结算失败不等于免费:保留冻结并标记待结算,由周期任务按本次实际报价重试;
    // 产物已交付,但平台不会因为一次 DB 抖动把这一单放走。
    await markPointHoldPendingSettlement({
      userId,
      source: MEDIA_BILLING_SOURCE,
      referenceId: holdReferenceId,
      amount: quote.points,
      settlementReferenceId: referenceId,
      description:
        `媒体生成待结算(${category}, model=${modelId}, units=${quote.appliedUnits})`.slice(0, 255),
    }).catch(() => undefined)
    request.log.warn(
      { err, model: modelId, category, units, referenceId },
      '[media-billing] 扣分失败,已标记待结算(产物已交付,不阻塞响应)',
    )
  }

  // 成本账独立于积分账:即使本次命中积分幂等(重复回调/重试),也要按幂等键补记成本。
  // 旧逻辑在 alreadySettled 时整段跳过,导致“首次结算成功、成本落账失败”的重试永远补不上成本。
  {
    const costCents = quote.costCents
    if (costCents === null) {
      request.log.warn(
        { model: modelId, category, units, referenceId },
        '[media-billing] 成本价缺失,本次不写 0 成本;请补 ai_pricing.cost_unit_price',
      )
    } else {
      try {
        await recordAiCost({
          userId,
          model: modelId,
          provider: modelId.includes('/') ? (modelId.split('/')[0] ?? 'media') : 'media',
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          cost: costCents,
          currency: 'CNY',
          requestType: `media_${category}`,
          idempotencyKey: `media_cost:${referenceId}`,
          costStatus: costCents > 0 ? 'priced' : 'zero_cost',
          metadata: JSON.stringify({
            category,
            units: quote.units,
            appliedUnits: quote.appliedUnits,
            referenceId,
            holdReferenceId,
            userPricePoints: quote.points,
            priceSource: quote.source,
            costSource: quote.costSource,
            costStatus: costCents > 0 ? 'priced' : 'zero_cost',
          }),
        })
      } catch (err) {
        request.log.warn(
          { err, model: modelId, category, units, referenceId, costCents },
          '[media-billing] 平台成本落账失败(产物已交付,不阻塞响应)',
        )
      }
    }
  }

  return deducted
}

function categoryLabel(category: MediaCategory): string {
  switch (category) {
    case 'image':
      return '出图'
    case 'video':
      return '出片'
    case 'audio':
      return '语音'
    case 'voiceprint':
      return '声纹'
    case 'video_compose':
      return '视频合成'
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
