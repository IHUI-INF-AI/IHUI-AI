// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 积分倍率运行时解析(2026-11-23 立,用户定案「只接后台可配置」)。
 *
 * 背景:倍率原本只由 `inferPointsMultiplier(modelId)` 按关键词推断,数据库里的
 * `ai_model_config_models.points_multiplier` 没有任何消费方,后台改了也不生效。
 * 本文件把该列接成**覆盖源**:
 *   · 有 DB 值 → 用 DB 值(0 也是合法值,表示显式免费);
 *   · 无 DB 值/坏值 → 回落关键词推断,保持现价不变。
 *
 * 读取面只认全局配置(owner_uuid IS NULL):BYOK 个人配置不应影响平台公共定价。
 * 缓存 30s,后台保存后主动失效;查询失败时回空表(继续走推断),不把定价链路拖死。
 */
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { dbRead } from '../db/index.js'
import {
  buildPointsMultiplierOverrideMap,
  buildTokenCostPer1kMap,
  lookupPointsMultiplierForProvider,
  lookupTokenCostPer1kFromMap,
  resolvePointsMultiplierWithOverride,
} from './points-multiplier.js'
import {
  applyPromotionToMultiplier,
  applyPromotionToUnitPrice,
  toPublicPointsPromotion,
  type PublicPointsPromotion,
} from './points-promotion.js'
import { getActivePointsPromotionForModel } from './points-promotion-resolver.js'
import { getLlmPointsRates } from './llm-points-pricing.js'
import { loadMediaModelPricingMap, lookupMediaModelPricing } from './media-model-pricing.js'

/** 覆盖表构造/查找的纯实现住在 points-multiplier.ts,本层只做 IO 与缓存。 */
export {
  lookupPointsMultiplierForProvider,
  lookupPointsMultiplierOverride,
} from './points-multiplier.js'

/** DB 覆盖表缓存时长;后台保存会主动失效,30s 只是兜底上限。 */
const POINTS_MULTIPLIER_CACHE_TTL_MS = 30_000

let cache: { at: number; map: Map<string, number> } | null = null
let loading: Promise<Map<string, number>> | null = null
let costCache: { at: number; map: Map<string, number> } | null = null
let costLoading: Promise<Map<string, number>> | null = null

/** 主动失效(后台保存倍率后调用),下一轮请求重新读库。 */
export function invalidatePointsMultiplierOverrides(): void {
  cache = null
  costCache = null
}

/**
 * 读全局配置模型的倍率覆盖表。查询失败/测试桩无 dbRead.select 时回空表,
 * 让调用方回落到 inferPointsMultiplier —— 定价宁可按旧口径,不可整体失灵。
 */
export async function loadPointsMultiplierOverrides(force = false): Promise<Map<string, number>> {
  if (!force && cache && Date.now() - cache.at < POINTS_MULTIPLIER_CACHE_TTL_MS) {
    return cache.map
  }
  if (loading) return loading

  loading = (async () => {
    const selectFace = (dbRead as unknown as { select?: unknown }).select
    if (typeof selectFace !== 'function') return new Map<string, number>()
    try {
      const rows = await dbRead
        .select({
          modelId: aiModelConfigModels.modelId,
          displayName: aiModelConfigModels.displayName,
          providerCode: aiModelConfig.providerCode,
          pointsMultiplier: aiModelConfigModels.pointsMultiplier,
          isRelayPublic: aiModelConfigModels.isRelayPublic,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        // 只收启用中的全局配置行：停用旧行（常见遗留 1.00x）不参与定价归一组，
        // 否则会把同逻辑模型的正常低价档 / 个人号池档抬高。非公开行的取舍在
        // buildPointsMultiplierOverrideMap 内按 isRelayPublic 单独处理。
        .where(
          and(
            isNull(aiModelConfig.ownerUuid),
            eq(aiModelConfig.enabled, true),
            eq(aiModelConfigModels.enabled, true),
          ),
        )
        .orderBy(
          desc(aiModelConfigModels.isRelayPublic),
          desc(aiModelConfigModels.updatedAt),
          asc(aiModelConfig.providerCode),
          asc(aiModelConfigModels.modelId),
        )
      return buildPointsMultiplierOverrideMap(rows)
    } catch {
      return new Map<string, number>()
    }
  })()

  try {
    const map = await loading
    cache = { at: Date.now(), map }
    return map
  } finally {
    loading = null
  }
}

/**
 * 读全局启用模型的采购成本(分/千 token),按模型键取输入/输出较高的一侧。
 * 普通倍率活动折扣的保底与媒体/分项计费同口径:折后不得低于成本×1.8。
 * 查询失败返回空表,回调退化为原折扣,不阻塞计费与目录。
 */
export async function loadTokenCostPer1kMap(force = false): Promise<Map<string, number>> {
  if (!force && costCache && Date.now() - costCache.at < POINTS_MULTIPLIER_CACHE_TTL_MS) {
    return costCache.map
  }
  if (costLoading) return costLoading

  costLoading = (async () => {
    const selectFace = (dbRead as unknown as { select?: unknown }).select
    if (typeof selectFace !== 'function') return new Map<string, number>()
    try {
      const rows = await dbRead
        .select({
          providerCode: aiModelConfig.providerCode,
          modelId: aiModelConfigModels.modelId,
          costInput: aiModelConfigModels.costInputPricePer1k,
          costOutput: aiModelConfigModels.costOutputPricePer1k,
        })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(
          and(
            isNull(aiModelConfig.ownerUuid),
            eq(aiModelConfig.enabled, true),
            eq(aiModelConfigModels.enabled, true),
          ),
        )
      return buildTokenCostPer1kMap(rows)
    } catch {
      return new Map<string, number>()
    }
  })()

  try {
    const map = await costLoading
    costCache = { at: Date.now(), map }
    return map
  } finally {
    costLoading = null
  }
}

/** 查模型用于活动保底的采购成本(分/千 token),缺失返回 null。 */
export function lookupTokenCostPer1k(
  map: ReadonlyMap<string, number>,
  modelId: string,
  displayName?: string | null,
  providerCode?: string | null,
): number | null {
  return lookupTokenCostPer1kFromMap(map, modelId, displayName, providerCode)
}

interface EffectivePointsMultiplierDetail {
  /** 日常基准倍率(成本×3,后台可编辑) */
  baseMultiplier: number
  /** 当前实际扣费倍率(活动期已应用活动折扣,展示与扣费同值) */
  multiplier: number
  /** 当前生效的限时活动;无活动为 null */
  promotion: PublicPointsPromotion | null
}

/**
 * 运行时倍率明细:日常基准(DB 覆盖优先,否则关键词推断)+ 限时活动折扣。
 * 展示与扣费都必须走本函数,保证活动价与实扣同源。
 */
export async function getEffectivePointsMultiplierDetail(
  modelId: string,
  displayName?: string | null,
  extraAliases?: ReadonlyArray<string | null | undefined>,
  providerCode?: string | null,
): Promise<EffectivePointsMultiplierDetail> {
  const [map, costMap, promo, mediaPricing] = await Promise.all([
    loadPointsMultiplierOverrides(),
    loadTokenCostPer1kMap(),
    getActivePointsPromotionForModel(modelId, displayName, extraAliases),
    loadMediaModelPricingMap().catch(() => new Map()),
  ])
  // 2026-12-25:token 模型以「渠道 × 模型」真实分项售价为真源；媒体模型仍走单位价/旧倍率逻辑。
  const splitRates = lookupMediaModelPricing(mediaPricing, modelId)
    ? null
    : await getLlmPointsRates(modelId, { providerCode }).catch(() => null)
  if (splitRates) {
    const baseMultiplier = Math.max(splitRates.inputPointsPer1k, splitRates.outputPointsPer1k)
    const inputCost = splitRates.costBasis === 'config' ? splitRates.inputCostPer1k : null
    const outputCost = splitRates.costBasis === 'config' ? splitRates.outputCostPer1k : null
    const input = applyPromotionToUnitPrice(
      splitRates.inputPointsPer1k,
      promo?.discountMultiplier,
      inputCost,
      6,
    )
    const output = applyPromotionToUnitPrice(
      splitRates.outputPointsPer1k,
      promo?.discountMultiplier,
      outputCost,
      6,
    )
    return {
      baseMultiplier,
      multiplier: Math.max(input, output),
      promotion: promo ? toPublicPointsPromotion(promo) : null,
    }
  }
  const baseMultiplier = resolvePointsMultiplierWithOverride(
    modelId,
    lookupPointsMultiplierForProvider(map, providerCode, modelId, displayName),
  )
  const costPer1k = lookupTokenCostPer1k(costMap, modelId, displayName, providerCode)
  const multiplier = applyPromotionToMultiplier(
    baseMultiplier,
    promo?.discountMultiplier,
    costPer1k,
  )
  return {
    baseMultiplier,
    multiplier,
    promotion: promo ? toPublicPointsPromotion(promo) : null,
  }
}

/** 运行时实际扣费倍率:日常基准 + 当前限时活动折扣,免费 0 保持 0。 */
export async function getPointsMultiplier(
  modelId: string,
  displayName?: string | null,
  providerCode?: string | null,
): Promise<number> {
  const detail = await getEffectivePointsMultiplierDetail(
    modelId,
    displayName,
    undefined,
    providerCode,
  )
  return detail.multiplier
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
