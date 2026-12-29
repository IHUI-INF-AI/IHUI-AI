// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型经营动态分析(2026-12-22 立,成本利润实时监控扩展):
 * 1. 模型倍率分析 —— 复用计费同源的倍率解析(网关倍率、分时倍率、限时活动、积分倍率),
 *    结合公开配置成本与挂牌价估算挂牌毛利率并给出调价建议;活动按当前真实计费口径
 *    同时作用于消费端积分与网关 token 计费(成本×1.8 保底),挂牌毛利按折后价估算。
 * 2. 动态诊断 —— 汇总利润环比、成本覆盖、倍率异常、连通性劣化等结论,每条都带真实
 *    数字证据与可跳转的处理入口,不做无依据的情绪化提示。
 */
import { and, eq, gt, isNull, lte, or } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels, aiPricing } from '@ihui/database'
import {
  isVerifiedModelCostSource,
  MODEL_COST_SOURCE_VALUES,
  modelCostSourceLabel,
  modelCostSourceDescription,
  type ModelCostSource,
} from '@ihui/shared/constants/model-cost-source'
import { describeCostSourceHint, resolveConfigGroupCostSource, resolveMediaCostSource } from './model-cost-source.js'
import { loadMediaModelPricingMap, lookupMediaModelPricing, type MediaModelPricing } from './media-model-pricing.js'
import { dbRead } from '../db/index.js'
import { logger } from '../utils/logger.js'
import {
  nonNegativeNumber,
  pickModelConfigRow,
  pricingLookupKey,
  resolveRelayPriceMultiplier,
  selectModelConfigRow,
} from './relay-pricing-consistency.js'
import { listPeakPricingRules, resolvePeakMultiplier } from './peak-pricing-service.js'
import { getEffectivePointsMultiplierDetail } from './points-multiplier-resolver.js'
import { getActivePointsPromotions } from './points-promotion-resolver.js'
import {
  normalizePersonalPoolProvider,
  personalPoolCostPer1kTokensCents,
} from './personal-pool-cost.js'
import {
  applySplitTokenPromotion,
  selectActivePointsPromotion,
  toPublicPointsPromotion,
} from './points-promotion.js'
import type { PublicPointsPromotion } from './points-promotion.js'
import type { getLiveProfitReport, LiveProfitRange } from './model-pricing-admin.js'

type LiveProfitReport = Awaited<ReturnType<typeof getLiveProfitReport>>
type LiveProfitModelRow = LiveProfitReport['rows'][number]
import type { LiveConnectivityReport } from './ai-model-telemetry-v2.js'

const TARGET_MARGIN_PCT = 30
const TARGET_MARGIN = TARGET_MARGIN_PCT / 100

export type LiveMultiplierStatus =
  | 'healthy'
  | 'high_margin'
  | 'low_margin'
  | 'loss'
  | 'unknown_cost'
  | 'unpriced'
  | 'unverified_cost'
  | 'free'
  | 'internal'
  | 'unconfigured'

export interface LiveMultiplierRow {
  model: string
  displayName: string | null
  providerCode: string | null
  isPublic: boolean
  calls: number
  revenueCents: number
  actualMargin: number | null
  configuredMultiplier: number | null
  peakMultiplier: number
  peakRuleName: string | null
  /** 当前有效倍率：配置 × 分时 × 活动折后价折算，已计入限时活动折扣 */
  effectiveRelayMultiplier: number | null
  /** 活动前有效倍率：配置 × 分时，仅用于和调用日志记录的倍率链对比 */
  effectiveRelayMultiplierBeforePromotion: number | null
  observedMultiplier: number | null
  multiplierCalls: number
  multiplierMismatch: boolean
  inputPricePer1k: number | null
  outputPricePer1k: number | null
  costInputPricePer1k: number | null
  costOutputPricePer1k: number | null
  /** 成本来源（2026-12-27 分账）：官方价/售价倒推/历史未核验不得冒充真实采购成本 */
  costSource: ModelCostSource
  costSourceLabel: string
  costSourceDescription: string
  costSourceHint: string | null
  realCost: boolean
  costEvidenceRef: string | null
  costVerifiedAt: string | null
  estimatedMargin: number | null
  pointsBaseMultiplier: number | null
  pointsMultiplier: number | null
  pointsPromotion: PublicPointsPromotion | null
  status: LiveMultiplierStatus
  suggestedMultiplier: number | null
  suggestionAction: 'hold' | 'raise' | 'lower' | 'review'
  suggestionText: string
}

export interface LiveMultiplierAnalysis {
  generatedAt: string
  window: LiveProfitRange['window']
  publicModels: number
  analyzedModels: number
  averageConfiguredMultiplier: number | null
  averageEffectiveMultiplier: number | null
  peakRuleCount: number
  activePeakRuleCount: number
  activePromotions: PublicPointsPromotion[]
  summary: {
    healthyModels: number
    highMarginModels: number
    lowMarginModels: number
    lossModels: number
    missingCostModels: number
    unverifiedCostModels: number
    freeModels: number
    unpricedModels: number
    internalModels: number
    unconfiguredModels: number
    mismatchModels: number
    observedCalls: number
    /** 公开模型成本来源分布（2026-12-27 分账） */
    publicCostModels: number
    verifiedCostModels: number
    realCostCoverage: number
    costSourceCounts: Record<ModelCostSource, number>
  }
  rows: LiveMultiplierRow[]
}

export interface LiveMonitorInsight {
  id: string
  level: 'good' | 'info' | 'warn' | 'bad'
  category: 'profit' | 'pricing' | 'connectivity'
  title: string
  detail: string
  suggestion: string
  link?: string
  /** 关联模型：点击诊断后页面自动定位并打开经营详情 */
  model?: string
  /** 点击诊断后页面执行的动作类型 */
  target?: 'profit' | 'pricing' | 'connectivity'
  actionLabel?: string
}

interface ConfigRow {
  id: number
  configId: number
  providerCode: string
  modelId: string
  displayName: string | null
  inputPricePer1k: number | string | null
  outputPricePer1k: number | string | null
  costInputPricePer1k: number | string | null
  costOutputPricePer1k: number | string | null
  relayPriceMultiplier: number | string | null
  pointsMultiplier: number | string | null
  isRelayPublic: boolean | null
  enabled: boolean | null
  costSource?: string | null
  costEvidenceRef?: string | null
  costVerifiedAt?: Date | string | null
}

type PeakInfo = { multiplier: number; ruleName: string | null }

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function ceil2(value: number): number {
  return Math.ceil(value * 100) / 100
}

function configKeysOf(modelId: string, providerCode?: string | null): string[] {
  const raw = String(modelId ?? '').trim()
  if (!raw) return []
  const keys = new Set<string>()
  keys.add(raw.toLowerCase())
  keys.add(pricingLookupKey(raw))
  if (providerCode) {
    keys.add(`${providerCode.toLowerCase()}/${raw.toLowerCase()}`)
    keys.add(pricingLookupKey(`${providerCode}/${raw}`))
  }
  const slash = raw.indexOf('/')
  if (slash >= 0) {
    const tail = raw.slice(slash + 1)
    keys.add(tail.toLowerCase())
    keys.add(pricingLookupKey(tail))
  }
  return [...keys].filter(Boolean)
}

function findConfigGroup(
  model: string,
  configByKey: Map<string, ConfigRow[]>,
): ConfigRow[] | undefined {
  for (const key of configKeysOf(model)) {
    const rows = configByKey.get(key)
    if (rows && rows.length > 0) return rows
  }
  return undefined
}

export interface MultiplierVerdictInput {
  model: string
  config?: {
    modelId?: string | null
    inputPricePer1k?: number | string | null
    outputPricePer1k?: number | string | null
    costInputPricePer1k?: number | string | null
    costOutputPricePer1k?: number | string | null
    relayPriceMultiplier?: number | string | null
    providerCode?: string | null
    pointsMultiplier?: number | string | null
  } | null
  peakMultiplier?: number
  peakRuleName?: string | null
  /** 网关 token 计费当前命中的限时活动折扣(0.60 = 6 折)；无活动或原价传 null */
  promotionDiscountMultiplier?: number | null
  observedMultiplier?: number | null
  multiplierCalls?: number
  /** 只有产生实收的调用才校验实测倍率偏差,零收入内部/免费调用不算偏差 */
  revenueCents?: number
  /** 成本是否已核验为真实采购/号池套餐；缺省 true 仅兼容旧纯函数单测 */
  costVerified?: boolean
}

export interface MultiplierVerdict {
  configuredMultiplier: number | null
  effectiveRelayMultiplier: number | null
  effectiveRelayMultiplierBeforePromotion: number | null
  estimatedMargin: number | null
  status: LiveMultiplierStatus
  suggestedMultiplier: number | null
  suggestionAction: LiveMultiplierRow['suggestionAction']
  suggestionText: string
  multiplierMismatch: boolean
}

/**
 * 倍率判定的纯函数(无 IO,单测直接覆盖):
 * 挂牌毛利率 = 1 - 成本单价合计 / (折后挂牌单价合计 × 配置倍率 × 分时倍率)。
 * 有效倍率 = 配置倍率 × 分时倍率 × 活动折后价折算比;缺成本必须判为 unknown_cost,
 * 绝不能当 0 成本虚增毛利。活动折后价与网关 token 计费同源(成本×1.8 保底)。
 */
export function evaluateMultiplierVerdict(input: MultiplierVerdictInput): MultiplierVerdict {
  const peak =
    Number.isFinite(input.peakMultiplier) && (input.peakMultiplier ?? 0) > 0
      ? Number(input.peakMultiplier)
      : 1
  const peakName = input.peakRuleName ?? null
  const configured = input.config
    ? resolveRelayPriceMultiplier(input.config.relayPriceMultiplier)
    : null
  const effectiveBeforePromotion = configured === null ? null : configured * peak
  const priceIn = Math.max(0, nonNegativeNumber(input.config?.inputPricePer1k) ?? 0)
  const priceOut = Math.max(0, nonNegativeNumber(input.config?.outputPricePer1k) ?? 0)
  const priceSum = priceIn + priceOut
  const poolProvider = normalizePersonalPoolProvider(input.config?.providerCode)
  const isTokenPool = poolProvider === 'trae' || poolProvider === 'workbuddy'
  const configuredCostIn = nonNegativeNumber(input.config?.costInputPricePer1k)
  const configuredCostOut = nonNegativeNumber(input.config?.costOutputPricePer1k)
  const configuredCostUsable =
    configuredCostIn !== null &&
    configuredCostOut !== null &&
    (configuredCostIn > 0 || configuredCostOut > 0)
  const poolCostPer1k =
    isTokenPool && !configuredCostUsable
      ? personalPoolCostPer1kTokensCents(input.config?.providerCode, input.config?.pointsMultiplier)
      : null
  const costIn = isTokenPool
    ? configuredCostUsable
      ? configuredCostIn
      : poolCostPer1k
    : configuredCostIn
  const costOut = isTokenPool
    ? configuredCostUsable
      ? configuredCostOut
      : poolCostPer1k
    : configuredCostOut
  const costKnown = costIn !== null && costOut !== null && (costIn > 0 || costOut > 0)
  const costSum = (costIn ?? 0) + (costOut ?? 0)
  const rawPromoDiscount = input.promotionDiscountMultiplier
  const promoDiscount =
    typeof rawPromoDiscount === 'number' &&
    Number.isFinite(rawPromoDiscount) &&
    rawPromoDiscount > 0 &&
    rawPromoDiscount < 1
      ? rawPromoDiscount
      : null
  let effectivePriceIn = priceIn
  let effectivePriceOut = priceOut
  if (promoDiscount !== null && priceSum > 0) {
    // 与网关 calculateCost 同源：仅配置售价与配置成本同时可用时才走成本×1.8 保底。
    const hasConfigPrice = priceIn > 0 && priceOut > 0
    const hasConfigCost = hasConfigPrice && configuredCostUsable
    const promoted = applySplitTokenPromotion(
      {
        inputPointsPer1k: priceIn,
        outputPointsPer1k: priceOut,
        inputCostPer1k: hasConfigCost ? (configuredCostIn ?? 0) : 0,
        outputCostPer1k: hasConfigCost ? (configuredCostOut ?? 0) : 0,
        costBasis: hasConfigCost ? 'config' : 'points_3x',
      },
      promoDiscount,
    )
    effectivePriceIn = promoted.inputPointsPer1k
    effectivePriceOut = promoted.outputPointsPer1k
  }
  const effectivePriceSum = effectivePriceIn + effectivePriceOut
  const promoPriceRatio = priceSum > 0 ? effectivePriceSum / priceSum : 1
  const effective =
    effectiveBeforePromotion === null ? null : effectiveBeforePromotion * promoPriceRatio
  const observed = input.observedMultiplier ?? null
  const observedCalls = input.multiplierCalls ?? 0
  // 调用日志记录的 multiplier 是倍率链(配置×分时×分组/阶梯)，不含活动折价，
  // 因此偏差校验按活动前有效倍率比较，避免活动期把正常折后价误报成倍率偏差。
  const multiplierMismatch =
    observed !== null &&
    observedCalls >= 3 &&
    effectiveBeforePromotion !== null &&
    (input.revenueCents === undefined || input.revenueCents > 0) &&
    Math.abs(observed - effectiveBeforePromotion) > 0.1

  if (configured === null || effective === null) {
    return {
      configuredMultiplier: null,
      effectiveRelayMultiplier: null,
      effectiveRelayMultiplierBeforePromotion: null,
      estimatedMargin: null,
      status: 'unconfigured',
      suggestedMultiplier: null,
      suggestionAction: 'review',
      suggestionText: '公开配置中未找到该模型，请核对模型目录与计费配置',
      multiplierMismatch,
    }
  }

  if (priceSum <= 0) {
    if ((input.revenueCents ?? 0) > 0) {
      return {
        configuredMultiplier: configured,
        effectiveRelayMultiplier: effective,
        effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
        estimatedMargin: null,
        status: 'unpriced',
        suggestedMultiplier: null,
        suggestionAction: 'review',
        suggestionText:
          '配置的输入/输出单价均为 0，但窗口内已有实收，无法按挂牌单价核算毛利；请核对最低计费/按次计费规则并补齐售价配置',
        multiplierMismatch,
      }
    }
    if (costKnown && costSum > 0) {
      return {
        configuredMultiplier: configured,
        effectiveRelayMultiplier: effective,
        effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
        estimatedMargin: null,
        status: 'loss',
        suggestedMultiplier: configured,
        suggestionAction: 'raise',
        suggestionText: '挂牌价为零但存在采购成本，当前无收入；需补充售价或下线',
        multiplierMismatch,
      }
    }
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin: 1,
      status: 'free',
      suggestedMultiplier: configured,
      suggestionAction: 'hold',
      suggestionText: '免费模型，保持零价与当前倍率即可',
      multiplierMismatch,
    }
  }

  if (!costKnown) {
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin: null,
      status: 'unknown_cost',
      suggestedMultiplier: null,
      suggestionAction: 'review',
      suggestionText: '配置缺少采购成本价，无法判断倍率是否保本；请先补齐成本价',
      multiplierMismatch,
    }
  }

  const weightedMargin =
    effectiveBeforePromotion === null
      ? 0
      : 1 - costSum / (effectivePriceSum * effectiveBeforePromotion)
  const sideMargins: number[] = []
  let requiredEffective = costSum / (effectivePriceSum * (1 - TARGET_MARGIN))
  if (costIn !== null && costIn > 0) {
    if (effectivePriceIn > 0 && effectiveBeforePromotion !== null) {
      sideMargins.push(1 - costIn / (effectivePriceIn * effectiveBeforePromotion))
      requiredEffective = Math.max(
        requiredEffective,
        costIn / (effectivePriceIn * (1 - TARGET_MARGIN)),
      )
    } else {
      sideMargins.push(-1)
    }
  }
  if (costOut !== null && costOut > 0) {
    if (effectivePriceOut > 0 && effectiveBeforePromotion !== null) {
      sideMargins.push(1 - costOut / (effectivePriceOut * effectiveBeforePromotion))
      requiredEffective = Math.max(
        requiredEffective,
        costOut / (effectivePriceOut * (1 - TARGET_MARGIN)),
      )
    } else {
      sideMargins.push(-1)
    }
  }
  // 输入/输出分别核对成本保底，避免输出高价掩盖输入侧亏本（或反之）。
  const estimatedMargin =
    sideMargins.length > 0 ? Math.min(weightedMargin, ...sideMargins) : weightedMargin
  const requiredConfigured = peak > 0 ? requiredEffective / peak : requiredEffective
  const peakNote =
    peak !== 1 ? `（分时${peakName ? `「${peakName}」` : ''} ×${peak.toFixed(2)}）` : ''

  // 成本来源分账：非真实采购口径（官方参考/售价倒推/历史未核验）只输出参考毛利率，
  // 绝不据此给出调价建议，也不进入真实毛利统计。
  if (input.costVerified === false) {
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin,
      status: 'unverified_cost',
      suggestedMultiplier: null,
      suggestionAction: 'review',
      suggestionText: `当前成本未核验为真实采购成本，参考毛利率 ${(estimatedMargin * 100).toFixed(1)}%${peakNote}；未核验前不计真实毛利、不自动调价，请登记采购凭证核验`,
      multiplierMismatch,
    }
  }

  if (estimatedMargin < -0.001) {
    const suggested = ceil2(Math.max(configured + 0.2, requiredConfigured))
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin,
      status: 'loss',
      suggestedMultiplier: suggested,
      suggestionAction: 'raise',
      suggestionText: `按当前倍率每 100 元挂牌收入亏 ${Math.abs(estimatedMargin * 100).toFixed(1)} 元；建议提高到 ×${suggested.toFixed(2)}${peakNote}，保住 ${TARGET_MARGIN_PCT}% 毛利`,
      multiplierMismatch,
    }
  }

  if (estimatedMargin < 0.1) {
    const suggested = ceil2(Math.max(configured + 0.2, requiredConfigured))
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin,
      status: 'low_margin',
      suggestedMultiplier: suggested,
      suggestionAction: 'raise',
      suggestionText: `挂牌毛利率仅 ${(estimatedMargin * 100).toFixed(1)}%，低于 10% 安全线；建议提高到 ×${suggested.toFixed(2)}${peakNote}，保住 ${TARGET_MARGIN_PCT}% 毛利`,
      multiplierMismatch,
    }
  }

  if (estimatedMargin > 0.5) {
    const candidate = round2(Math.max(requiredConfigured, configured - 0.1))
    if (candidate < configured - 0.01) {
      return {
        configuredMultiplier: configured,
        effectiveRelayMultiplier: effective,
        effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
        estimatedMargin,
        status: 'high_margin',
        suggestedMultiplier: candidate,
        suggestionAction: 'lower',
        suggestionText: `挂牌毛利率 ${(estimatedMargin * 100).toFixed(1)}%，空间充足；可评估下调到 ×${candidate.toFixed(2)}${peakNote}，仍保留约 ${TARGET_MARGIN_PCT}% 以上毛利`,
        multiplierMismatch,
      }
    }
    return {
      configuredMultiplier: configured,
      effectiveRelayMultiplier: effective,
      effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
      estimatedMargin,
      status: 'high_margin',
      suggestedMultiplier: configured,
      suggestionAction: 'hold',
      suggestionText: `挂牌毛利率 ${(estimatedMargin * 100).toFixed(1)}%，已接近 ${TARGET_MARGIN_PCT}% 保底线，维持当前倍率`,
      multiplierMismatch,
    }
  }

  return {
    configuredMultiplier: configured,
    effectiveRelayMultiplier: effective,
    effectiveRelayMultiplierBeforePromotion: effectiveBeforePromotion,
    estimatedMargin,
    status: 'healthy',
    suggestedMultiplier: configured,
    suggestionAction: 'hold',
    suggestionText: `挂牌毛利率 ${(estimatedMargin * 100).toFixed(1)}%，处于健康区间，维持当前倍率`,
    multiplierMismatch,
  }
}

async function loadPublicConfigGroups(): Promise<{
  configByKey: Map<string, ConfigRow[]>
  groups: ConfigRow[][]
}> {
  const rows = (await dbRead
    .select({
      id: aiModelConfigModels.id,
      configId: aiModelConfigModels.configId,
      providerCode: aiModelConfig.providerCode,
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
      costInputPricePer1k: aiModelConfigModels.costInputPricePer1k,
      costOutputPricePer1k: aiModelConfigModels.costOutputPricePer1k,
      relayPriceMultiplier: aiModelConfigModels.relayPriceMultiplier,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
      isRelayPublic: aiModelConfigModels.isRelayPublic,
      enabled: aiModelConfigModels.enabled,
      costSource: aiModelConfigModels.costSource,
      costEvidenceRef: aiModelConfigModels.costEvidenceRef,
      costVerifiedAt: aiModelConfigModels.costVerifiedAt,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(
      and(
        isNull(aiModelConfig.ownerUuid),
        eq(aiModelConfig.enabled, true),
        eq(aiModelConfigModels.enabled, true),
      ),
    )) as ConfigRow[]

  const configByKey = new Map<string, ConfigRow[]>()
  const groupMap = new Map<string, ConfigRow[]>()
  for (const row of rows) {
    const groupKey = pricingLookupKey(row.modelId) || row.modelId.trim().toLowerCase()
    if (!groupKey) continue
    const list = groupMap.get(groupKey) ?? []
    list.push(row)
    groupMap.set(groupKey, list)
    for (const key of configKeysOf(row.modelId, row.providerCode)) {
      const bucket = configByKey.get(key) ?? []
      if (!bucket.includes(row)) bucket.push(row)
      configByKey.set(key, bucket)
    }
  }
  return { configByKey, groups: [...groupMap.values()] }
}

function emptyCostSourceCounts(): Record<ModelCostSource, number> {
  const counts = {} as Record<ModelCostSource, number>
  for (const source of MODEL_COST_SOURCE_VALUES) counts[source] = 0
  return counts
}

/**
 * 动态成本定价行只按完整模型名（含厂商前缀）建立查表键，不能剥离前缀取尾段：
 * 否则 openrouter/auto 会把 qoder/auto 误认成动态成本模型。
 */
export function dynamicCostLookupKeys(modelId: string): string[] {
  const raw = String(modelId ?? '').trim()
  if (!raw) return []
  return [...new Set([raw.toLowerCase(), pricingLookupKey(raw)].filter(Boolean))]
}

async function loadDynamicCostKeys(): Promise<Set<string>> {
  const keys = new Set<string>()
  try {
    const now = new Date()
    const rows = await dbRead
      .select({ modelId: aiPricing.modelId })
      .from(aiPricing)
      .where(
        and(
          eq(aiPricing.billingMode, 'dynamic_cost'),
          lte(aiPricing.effectiveAt, now),
          or(isNull(aiPricing.expiresAt), gt(aiPricing.expiresAt, now)),
        ),
      )
    for (const row of rows) {
      for (const key of dynamicCostLookupKeys(row.modelId)) keys.add(key)
    }
  } catch {
    // 读不到动态计费表时按无动态模型处理，不影响其余口径
  }
  return keys
}

function groupCostSource(
  group: ConfigRow[],
  mediaMap: ReadonlyMap<string, MediaModelPricing>,
  dynamicKeys: ReadonlySet<string>,
): ModelCostSource {
  for (const row of group) {
    const hit = lookupMediaModelPricing(mediaMap, row.modelId)
    if (hit) return resolveMediaCostSource(hit)
  }
  for (const row of group) {
    if (configKeysOf(row.modelId, row.providerCode).some((key) => dynamicKeys.has(key))) {
      return 'dynamic_upstream'
    }
  }
  return resolveConfigGroupCostSource(group)
}

async function summarizePublicCostSources(groups: ConfigRow[][]): Promise<{
  publicModels: number
  verifiedCostModels: number
  realCostCoverage: number
  costSourceCounts: Record<ModelCostSource, number>
}> {
  const [mediaMap, dynamicKeys] = await Promise.all([
    loadMediaModelPricingMap().catch(() => new Map<string, MediaModelPricing>()),
    loadDynamicCostKeys(),
  ])
  const counts = emptyCostSourceCounts()
  let publicModels = 0
  let verifiedCostModels = 0
  for (const group of groups) {
    if (!group.some((row) => row.isRelayPublic === true)) continue
    publicModels += 1
    const source = groupCostSource(group, mediaMap, dynamicKeys)
    counts[source] += 1
    if (isVerifiedModelCostSource(source)) verifiedCostModels += 1
  }
  return {
    publicModels,
    verifiedCostModels,
    realCostCoverage: publicModels > 0 ? verifiedCostModels / publicModels : 0,
    costSourceCounts: counts,
  }
}

export type ModelCostSourceMap = Map<string, ModelCostSource>

/**
 * 构建模型别名 → 成本来源映射，供经营利润表按行判定是否计入真实毛利。
 * 媒体模型使用 `media:` 前缀区分（同一模型可能既有 token 配置又有按张媒体计价）。
 */
export async function loadModelCostSourceMap(): Promise<ModelCostSourceMap> {
  const { groups } = await loadPublicConfigGroups()
  const [mediaMap, dynamicKeys] = await Promise.all([
    loadMediaModelPricingMap().catch(() => new Map<string, MediaModelPricing>()),
    loadDynamicCostKeys(),
  ])
  const map: ModelCostSourceMap = new Map()
  for (const group of groups) {
    const source = resolveConfigGroupCostSource(group)
    for (const row of group) {
      for (const key of configKeysOf(row.modelId, row.providerCode)) map.set(key, source)
    }
  }
  for (const key of dynamicKeys) {
    if (!map.has(key) || map.get(key) === 'missing') map.set(key, 'dynamic_upstream')
  }
  for (const [key, pricing] of mediaMap) {
    const base = key.split('|')[0] ?? key
    const source = resolveMediaCostSource(pricing)
    map.set(`media:${base}`, source)
  }
  return map
}

export function lookupModelCostSource(
  map: ReadonlyMap<string, ModelCostSource> | undefined,
  modelId: string | null | undefined,
  source?: 'relay' | 'gateway' | 'media',
): ModelCostSource | undefined {
  if (!map || !modelId) return undefined
  const keys = configKeysOf(modelId)
  if (source === 'media') {
    for (const key of keys) {
      const hit = map.get(`media:${key}`)
      if (hit) return hit
    }
  }
  for (const key of keys) {
    const hit = map.get(key)
    if (hit) return hit
  }
  return undefined
}

function statusRank(status: LiveMultiplierStatus): number {
  switch (status) {
    case 'loss':
      return 0
    case 'low_margin':
      return 1
    case 'unverified_cost':
      return 2
    case 'unknown_cost':
      return 3
    case 'unpriced':
      return 4
    case 'unconfigured':
      return 5
    case 'internal':
      return 6
    case 'high_margin':
      return 7
    case 'healthy':
      return 8
    case 'free':
    default:
      return 9
  }
}

function sortGroupRank(row: LiveMultiplierRow): number {
  if (row.status === 'unconfigured') return 3
  if (!row.isPublic) return 2
  return row.revenueCents > 0 ? 0 : 1
}

export async function collectModelMultiplierAnalysis(args: {
  range: LiveProfitRange
  rows: LiveProfitModelRow[]
}): Promise<LiveMultiplierAnalysis> {
  const { range, rows } = args
  const relayRows = rows.filter((r) => r.source === 'relay' && r.calls > 0)
  const { configByKey, groups } = await loadPublicConfigGroups()

  let peakRules: Array<{ enabled: boolean }> = []
  try {
    peakRules = await listPeakPricingRules()
  } catch {
    logger.warn('[model-live-analysis] 读取分时倍率规则失败，按无规则处理')
  }
  const activePeakRuleCount = peakRules.filter((r) => r.enabled).length

  let activePromotionRows: Awaited<ReturnType<typeof getActivePointsPromotions>> = []
  let activePromotions: PublicPointsPromotion[] = []
  try {
    activePromotionRows = await getActivePointsPromotions()
    activePromotions = activePromotionRows.map((p) => toPublicPointsPromotion(p))
  } catch {
    logger.warn('[model-live-analysis] 读取限时活动失败')
  }

  const peakCache = new Map<string, PeakInfo>()
  const resultRows: LiveMultiplierRow[] = []
  for (const row of relayRows) {
    const group = findConfigGroup(row.model, configByKey)
    const selected = group ? pickModelConfigRow(group) : undefined
    const selectedCost = group ? selectModelConfigRow(group) : undefined
    const isPublic = selected?.isRelayPublic === true
    const providerCode = selected?.providerCode ?? null
    const configModelId = selected?.modelId ?? row.model
    const displayName = selected?.displayName ?? null

    let peak: PeakInfo = peakCache.get(configModelId) ?? { multiplier: 1, ruleName: null }
    try {
      const resolved = await resolvePeakMultiplier(configModelId, range.until)
      peak = { multiplier: resolved.multiplier, ruleName: resolved.ruleName }
      peakCache.set(configModelId, peak)
    } catch {
      peak = { multiplier: 1, ruleName: null }
    }

    let pointsBase: number | null = null
    let pointsEffective: number | null = null
    let pointsPromotion: PublicPointsPromotion | null = null
    try {
      const detail = await getEffectivePointsMultiplierDetail(
        configModelId,
        displayName,
        undefined,
        providerCode || null,
      )
      pointsBase = detail.baseMultiplier
      pointsEffective = detail.multiplier
      pointsPromotion = detail.promotion
    } catch {
      // 积分倍率缺失不影响中转倍率判断,保持 null 展示为待补
    }

    // 网关 calculateCost 按归一后的模型 ID 匹配活动，这里保持同一匹配方式。
    const gatewayPromo = selected
      ? selectActivePointsPromotion(activePromotionRows, configModelId)
      : null

    const resultPoolProvider = normalizePersonalPoolProvider(providerCode)
    const resultCostIn = nonNegativeNumber(selectedCost?.costInputPricePer1k)
    const resultCostOut = nonNegativeNumber(selectedCost?.costOutputPricePer1k)
    const resultCostUsable =
      resultCostIn !== null && resultCostOut !== null && (resultCostIn > 0 || resultCostOut > 0)
    const resultPoolCost =
      (resultPoolProvider === 'trae' || resultPoolProvider === 'workbuddy') && !resultCostUsable
        ? personalPoolCostPer1kTokensCents(
            providerCode,
            selectedCost?.pointsMultiplier ?? selected?.pointsMultiplier,
          )
        : null
    let costSource: ModelCostSource = group ? resolveConfigGroupCostSource(group) : 'missing'
    if (
      (resultPoolProvider === 'trae' || resultPoolProvider === 'workbuddy') &&
      !resultCostUsable &&
      resultPoolCost !== null
    ) {
      // 号池兜底成本是按积分/套餐公式折算，没有采购凭证时只能算历史未核验/参考口径。
      costSource = isVerifiedModelCostSource(costSource) ? costSource : 'unverified'
    }

    const verdict = evaluateMultiplierVerdict({
      model: row.model,
      config: selected
        ? {
            modelId: selected.modelId,
            inputPricePer1k: selected.inputPricePer1k,
            outputPricePer1k: selected.outputPricePer1k,
            costInputPricePer1k: selectedCost?.costInputPricePer1k ?? null,
            costOutputPricePer1k: selectedCost?.costOutputPricePer1k ?? null,
            relayPriceMultiplier: selected.relayPriceMultiplier,
            providerCode,
            pointsMultiplier: selectedCost?.pointsMultiplier ?? selected.pointsMultiplier ?? null,
          }
        : null,
      peakMultiplier: peak.multiplier,
      peakRuleName: peak.ruleName,
      promotionDiscountMultiplier: gatewayPromo?.discountMultiplier ?? null,
      observedMultiplier: row.observedMultiplier,
      multiplierCalls: row.multiplierCalls,
      revenueCents: row.revenueCents,
      costVerified: isVerifiedModelCostSource(costSource),
    })

    const hasConfig = Boolean(selected)
    const status: LiveMultiplierStatus = hasConfig && !isPublic ? 'internal' : verdict.status
    const suggestionAction: LiveMultiplierRow['suggestionAction'] =
      status === 'internal' ? 'review' : verdict.suggestionAction
    const suggestionText =
      status === 'internal'
        ? row.revenueCents > 0
          ? '该模型未在公开目录上架但已产生实收，请立即核对目录上架状态与计费配置'
          : '该模型未公开上架且当前无实收，倍率仅作内部渠道核算参考'
        : verdict.suggestionText

    const displayCostInputPer1k =
      resultPoolProvider === 'trae' || resultPoolProvider === 'workbuddy'
        ? resultCostUsable
          ? resultCostIn
          : resultPoolCost
        : resultCostIn
    const displayCostOutputPer1k =
      resultPoolProvider === 'trae' || resultPoolProvider === 'workbuddy'
        ? resultCostUsable
          ? resultCostOut
          : resultPoolCost
        : resultCostOut
    if (costSource === 'missing' && status === 'unverified_cost') costSource = 'unverified'
    const costSourceHint = describeCostSourceHint({
      source: costSource,
      costInput: displayCostInputPer1k,
      costOutput: displayCostOutputPer1k,
      priceInput: selected?.inputPricePer1k,
      priceOutput: selected?.outputPricePer1k,
    })

    resultRows.push({
      model: row.model,
      displayName,
      providerCode,
      isPublic,
      calls: row.calls,
      revenueCents: row.revenueCents,
      actualMargin: row.margin,
      configuredMultiplier: verdict.configuredMultiplier,
      peakMultiplier: peak.multiplier,
      peakRuleName: peak.ruleName,
      effectiveRelayMultiplier: verdict.effectiveRelayMultiplier,
      effectiveRelayMultiplierBeforePromotion: verdict.effectiveRelayMultiplierBeforePromotion,
      observedMultiplier: row.observedMultiplier,
      multiplierCalls: row.multiplierCalls,
      multiplierMismatch: status === 'internal' ? false : verdict.multiplierMismatch,
      inputPricePer1k: nonNegativeNumber(selected?.inputPricePer1k),
      outputPricePer1k: nonNegativeNumber(selected?.outputPricePer1k),
      costInputPricePer1k: displayCostInputPer1k,
      costOutputPricePer1k: displayCostOutputPer1k,
      costSource,
      costSourceLabel: modelCostSourceLabel(costSource),
      costSourceDescription: modelCostSourceDescription(costSource),
      costSourceHint,
      realCost: isVerifiedModelCostSource(costSource),
      costEvidenceRef: selectedCost?.costEvidenceRef ?? null,
      costVerifiedAt: selectedCost?.costVerifiedAt
        ? new Date(selectedCost.costVerifiedAt).toISOString()
        : null,
      estimatedMargin: verdict.estimatedMargin,
      pointsBaseMultiplier: pointsBase,
      pointsMultiplier: pointsEffective,
      pointsPromotion,
      status,
      suggestedMultiplier: status === 'internal' ? null : verdict.suggestedMultiplier,
      suggestionAction,
      suggestionText,
    })
  }

  resultRows.sort((a, b) => {
    const groupRank = sortGroupRank(a) - sortGroupRank(b)
    if (groupRank !== 0) return groupRank
    const rank = statusRank(a.status) - statusRank(b.status)
    if (rank !== 0) return rank
    if (a.multiplierMismatch !== b.multiplierMismatch) return a.multiplierMismatch ? -1 : 1
    if (b.calls !== a.calls) return b.calls - a.calls
    return b.revenueCents - a.revenueCents
  })

  const configuredList = resultRows
    .map((r) => r.configuredMultiplier)
    .filter((v): v is number => v !== null)
  const effectiveList = resultRows
    .map((r) => r.effectiveRelayMultiplier)
    .filter((v): v is number => v !== null)
  const avg = (list: number[]): number | null =>
    list.length > 0 ? round2(list.reduce((sum, v) => sum + v, 0) / list.length) : null

  const countStatus = (status: LiveMultiplierStatus) =>
    resultRows.filter((r) => r.status === status).length
  const publicGroups = groups.filter((rows) => rows.some((r) => r.isRelayPublic === true)).length
  const publicCost = await summarizePublicCostSources(groups)

  return {
    generatedAt: range.untilIso,
    window: range.window,
    publicModels: publicGroups,
    analyzedModels: resultRows.length,
    averageConfiguredMultiplier: avg(configuredList),
    averageEffectiveMultiplier: avg(effectiveList),
    peakRuleCount: peakRules.length,
    activePeakRuleCount,
    activePromotions,
    summary: {
      healthyModels: countStatus('healthy'),
      highMarginModels: countStatus('high_margin'),
      lowMarginModels: countStatus('low_margin'),
      lossModels: countStatus('loss'),
      missingCostModels: countStatus('unknown_cost'),
      unverifiedCostModels: countStatus('unverified_cost'),
      freeModels: countStatus('free'),
      unpricedModels: countStatus('unpriced'),
      internalModels: countStatus('internal'),
      unconfiguredModels: countStatus('unconfigured'),
      mismatchModels: resultRows.filter((r) => r.multiplierMismatch).length,
      observedCalls: resultRows.reduce((sum, r) => sum + r.multiplierCalls, 0),
      publicCostModels: publicCost.publicModels,
      verifiedCostModels: publicCost.verifiedCostModels,
      realCostCoverage: publicCost.realCostCoverage,
      costSourceCounts: publicCost.costSourceCounts,
    },
    rows: resultRows,
  }
}

function fmtYuanCents(cents: number): string {
  const yuan = cents / 100
  if (Math.abs(yuan) < 1) {
    const text = yuan
      .toFixed(6)
      .replace(/(\.\d*?[1-9])0+$/, '$1')
      .replace(/\.0+$/, '')
    return `¥${text}`
  }
  return `¥${yuan.toFixed(2)}`
}

function fmtPctValue(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return '—'
  return `${(ratio * 100).toFixed(1)}%`
}

function fmtSignedPct(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return '上期无可比基数'
  const pct = ratio * 100
  const abs = Math.abs(pct)
  const digits = abs >= 99.9 && abs < 100 ? 2 : 1
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(digits)}%`
}

/**
 * 把三块实时数据合成经营者能直接读的动态诊断:
 * 只陈述真实数字、点名具体模型与处理入口,不输出无依据的判断。
 */
export function buildMonitorInsights(input: {
  profit: LiveProfitReport
  multiplier: LiveMultiplierAnalysis
  connectivity: LiveConnectivityReport
}): LiveMonitorInsight[] {
  const { profit, multiplier, connectivity } = input
  const s = profit.summary
  const c = profit.comparison
  const m = multiplier.summary
  const conn = connectivity.summary
  const insights: LiveMonitorInsight[] = []

  if (c.revenueDeltaPct !== null || c.profitDeltaCents !== 0 || c.revenueCents > 0) {
    const up = c.profitDeltaCents >= 0
    insights.push({
      id: 'profit-comparison',
      level: s.profitCents < 0 ? 'bad' : up ? 'good' : 'warn',
      category: 'profit',
      title: `实收${c.revenueDeltaPct === null ? '上期无可比基数' : `较上期 ${fmtSignedPct(c.revenueDeltaPct)}`}，毛利 ${c.profitDeltaCents >= 0 ? '增加' : '减少'} ${fmtYuanCents(Math.abs(c.profitDeltaCents))}`,
      detail: `本期实收 ${fmtYuanCents(s.revenueCents)}（${s.revenueCalls} 次计费调用），上期 ${fmtYuanCents(c.revenueCents)}；本期已留痕参考成本 ${fmtYuanCents(s.costCents)}（较上期 ${c.costDeltaCents >= 0 ? '+' : '-'}${fmtYuanCents(Math.abs(c.costDeltaCents))}）；留痕参考毛利率 ${fmtPctValue(s.margin)}，上期 ${fmtPctValue(c.margin)}；真实成本覆盖 ${fmtPctValue(s.realCostCoverage)}，真实毛利 ${fmtYuanCents(s.realProfitCents)}。`,
      suggestion: '结合下方趋势图与模型明细定位实收/成本变化来源。',
    })
  } else if (s.revenueCents > 0) {
    insights.push({
      id: 'profit-start',
      level: 'info',
      category: 'profit',
      title: `本周期实收 ${fmtYuanCents(s.revenueCents)}，上期暂无经营实收`,
      detail: `本期 ${s.revenueCalls} 次计费调用，已留痕参考成本 ${fmtYuanCents(s.costCents)}，留痕参考毛利 ${fmtYuanCents(s.profitCents)}（参考毛利率 ${fmtPctValue(s.margin)}）；真实成本覆盖 ${fmtPctValue(s.realCostCoverage)}，真实毛利 ${fmtYuanCents(s.realProfitCents)}。`,
      suggestion: '继续观察下一周期环比变化。',
    })
  }

  if (s.calls > 0 && s.costCoverage < 0.9) {
    const unknownCalls = Math.max(0, s.calls - s.costedCalls)
    insights.push({
      id: 'full-cost-coverage',
      level: s.costCoverage < 0.5 ? 'bad' : 'warn',
      category: 'profit',
      title: `调用成本留痕率 ${fmtPctValue(s.costCoverage)}，${unknownCalls} 次成功调用没有成本留痕`,
      detail: `窗口内成功调用 ${s.calls} 次，仅有 ${s.costedCalls} 次带成本留痕；当前留痕参考毛利率 ${fmtPctValue(s.margin)} 只反映有成本留痕的调用，不代表全部成功调用的真实利润（其中已核验真实成本覆盖 ${fmtPctValue(s.realCostCoverage)}）。有收入调用成本覆盖率为 ${fmtPctValue(s.revenueCostCoverage)}（${s.revenueCostedCalls}/${s.revenueCalls}）。`,
      suggestion:
        '逐项核对零实收/免费/平台网关模型是否确实零成本；有采购成本的模型到模型管理登记采购凭证核验，未核验前不计真实毛利。',
      link: '/admin/relay/models',
      target: 'profit',
      actionLabel: '去核对成本价',
    })
  }

  if (s.refundedCalls > 0) {
    insights.push({
      id: 'refunded-calls',
      level: 'info',
      category: 'profit',
      title: `已剔除 ${s.refundedCalls} 笔已退款调用（原实收 ${fmtYuanCents(s.refundedRevenueCents)}，成本 ${fmtYuanCents(s.refundedCostCents)}）`,
      detail:
        '已退款异步任务的调用记录不再计入实收、留痕参考成本与毛利，避免失败退款任务把经营数据抬高；原始退款流水可在调用日志按退款筛选核对。',
      suggestion: '如退款笔数持续升高，核对失败任务原因与上游成本承担规则。',
      link: '/admin/relay/logs',
    })
  }

  if (s.revenueCents > 0 && s.revenueCostCoverage < 0.95) {
    insights.push({
      id: 'cost-coverage',
      level: s.revenueCostCoverage < 0.7 ? 'bad' : 'warn',
      category: 'profit',
      title: `收入成本覆盖率 ${fmtPctValue(s.revenueCostCoverage)}，${fmtYuanCents(s.gapRevenueCents)} 实收缺成本留痕`,
      detail: `缺口收入对应的 ${Math.max(0, s.revenueCalls - s.revenueCostedCalls)} 次计费调用没有成本价，按口径只计收入、不计毛利；留痕参考毛利未包含这部分成本，真实成本覆盖率仅 ${fmtPctValue(s.realCostCoverage)}。`,
      suggestion: '先登记缺成本模型的真实采购凭证，再判断真实毛利。',
      link: '/admin/relay/models',
    })
  }

  if (s.negativeModels > 0) {
    const isRealNegative = (r: (typeof profit.rows)[number]): boolean =>
      r.source !== 'gateway' &&
      r.realCostCalls > 0 &&
      r.realCostedRevenueCents - r.realCostCents < 0
    const negativeLoss = profit.rows
      .filter(isRealNegative)
      .reduce((sum, r) => sum + (r.realCostedRevenueCents - r.realCostCents), 0)
    insights.push({
      id: 'negative-models',
      level: 'bad',
      category: 'profit',
      title: `${s.negativeModels} 个模型出现真实口径负毛利，合计 ${fmtYuanCents(negativeLoss)}`,
      detail: `负毛利只统计真实采购/号池套餐/上游动态实传成本高于实收的调用，不含官方参考、售价倒推与历史未核验参考成本；单个模型明细见下方“模型成本与利润明细”表。`,
      suggestion: '优先核对负毛利模型的挂牌价、倍率与采购成本，必要时调整倍率或下线渠道。',
      link: '/admin/relay/models',
      model: profit.rows.find(isRealNegative)?.model,
      target: 'profit',
      actionLabel: '查看负毛利模型',
    })
  }

  if (m.lossModels > 0 || m.lowMarginModels > 0) {
    const worst = multiplier.rows.find((r) => r.status === 'loss' || r.status === 'low_margin')
    insights.push({
      id: 'multiplier-low-margin',
      level: m.lossModels > 0 ? 'bad' : 'warn',
      category: 'pricing',
      title: `${m.lossModels} 个模型倍率低于成本线，${m.lowMarginModels} 个模型挂牌毛利率低于 10%`,
      detail: worst
        ? `以 ${worst.model} 为例：挂牌毛利率 ${fmtPctValue(worst.estimatedMargin)}，${worst.suggestionText}。`
        : '当前有模型按挂牌价与配置倍率估算毛利偏低。',
      suggestion: '在模型倍率分析表按“亏损/偏低”排序处理，调整后观察窗口实测毛利是否同步改善。',
      link: '/admin/relay/models',
    })
  }

  if (m.publicCostModels > 0) {
    const counts = m.costSourceCounts
    const sourceText = MODEL_COST_SOURCE_VALUES.filter((source) => (counts?.[source] ?? 0) > 0)
      .map((source) => `${modelCostSourceLabel(source)} ${counts?.[source] ?? 0}`)
      .join('、')
    insights.push({
      id: 'real-cost-coverage',
      level: m.verifiedCostModels >= m.publicCostModels ? 'good' : 'warn',
      category: 'pricing',
      title: `公开模型真实成本覆盖 ${fmtPctValue(m.realCostCoverage)}（${m.verifiedCostModels}/${m.publicCostModels}）`,
      detail: `公开模型成本来源分布：${sourceText || '暂无'}；官方指导价参考、售价倒推估算、历史未核验只作参考，不计入真实毛利；上游动态实传按调用实际费用单独入账。`,
      suggestion: '在模型管理逐项登记采购账单/号池套餐凭证并核验，真实成本覆盖率会随核验提升。',
      link: '/admin/relay/models',
      target: 'pricing',
      actionLabel: '去登记采购成本',
    })
  }

  if (m.missingCostModels > 0) {
    insights.push({
      id: 'multiplier-missing-cost',
      level: 'warn',
      category: 'pricing',
      title: `${m.missingCostModels} 个计费模型缺采购成本价，倍率无法判断保本线`,
      detail:
        '这些模型有挂牌售价但配置成本为空或为 0，无法计算参考毛利率，也不会被当成零成本模型。',
      suggestion: '登记真实采购成本凭证后，倍率分析与真实毛利会自动纳入计算。',
      link: '/admin/relay/models',
    })
  }

  if (m.unverifiedCostModels > 0) {
    insights.push({
      id: 'multiplier-unverified-cost',
      level: 'warn',
      category: 'pricing',
      title: `${m.unverifiedCostModels} 个模型成本未核验为真实采购成本`,
      detail:
        '这些模型当前成本来自官方指导价参考、售价倒推估算、历史未核验或号池公式折算，只展示参考毛利率，不进入真实毛利，也不会据此自动给出调价建议。',
      suggestion: '在模型管理按模型登记采购凭证（账单号、发票或合同依据），核验后才计入真实成本。',
      link: '/admin/relay/models',
    })
  }

  if (m.mismatchModels > 0) {
    const example = multiplier.rows.find((r) => r.multiplierMismatch)
    insights.push({
      id: 'multiplier-mismatch',
      level: 'warn',
      category: 'pricing',
      title: `${m.mismatchModels} 个模型窗口实测倍率与当前配置偏差超过 0.1`,
      detail: example
        ? `例如 ${example.model}：配置有效倍率${example.pointsPromotion ? '（活动前）' : ''} ×${(example.effectiveRelayMultiplierBeforePromotion ?? example.effectiveRelayMultiplier ?? 0).toFixed(2)}，窗口 ${example.multiplierCalls} 次调用实测均值 ×${(example.observedMultiplier ?? 0).toFixed(2)}；可能来自用户分组、阶梯、长上下文或历史调价。`
        : '窗口内调用日志记录的平均倍率与当前配置不一致。',
      suggestion: '核对该模型用户分组/阶梯倍率与近期调价记录，确认偏差是否符合预期。',
      link: '/admin/relay/logs',
    })
  }

  if (multiplier.activePromotions.length > 0) {
    const fmtPromoEnd = (iso: string) =>
      new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(iso))
    // 同一活动可能拆成多条排期，按「名称+折扣+结束时间」合并后再展示和计数。
    const grouped = new Map<string, { promo: PublicPointsPromotion; ids: Set<string> }>()
    for (const promo of multiplier.activePromotions) {
      const key = `${promo.name}\u0000${promo.discountLabel}\u0000${promo.endsAt}`
      const existing = grouped.get(key)
      if (existing) {
        existing.ids.add(promo.id)
      } else {
        grouped.set(key, { promo, ids: new Set([promo.id]) })
      }
    }
    const cards = [...grouped.values()].map(({ promo, ids }) => ({
      promo,
      ends: fmtPromoEnd(promo.endsAt),
      models: multiplier.rows.filter(
        (r) => r.pointsPromotion !== null && ids.has(r.pointsPromotion.id),
      ).length,
    }))
    const policy =
      '活动按折后价作用于消费端积分与网关 token 计费（网关媒体与按次计费不参与折扣），折后价受成本×1.8 保底。'
    if (cards.length === 1) {
      const { promo, ends, models } = cards[0]!
      insights.push({
        id: 'points-promotion',
        level: 'info',
        category: 'pricing',
        title: `限时活动「${promo.name}」生效中（${promo.discountLabel}，至 ${ends}）`,
        detail: `${policy}当前有 ${models} 个活跃计费模型命中活动${models > 0 ? '，折后价已计入有效倍率与挂牌毛利率估算' : ''}。`,
        suggestion: '核对活动期折后毛利率，活动结束后倍率会自动恢复日常基准。',
        link: '/admin/relay/models',
      })
    } else {
      insights.push({
        id: 'points-promotion',
        level: 'info',
        category: 'pricing',
        title: `${cards.length} 项限时活动生效中`,
        detail: `${cards
          .map(
            ({ promo, ends, models }) =>
              `「${promo.name}」${promo.discountLabel}（至 ${ends}）命中 ${models} 个活跃计费模型`,
          )
          .join('；')}。${policy}`,
        suggestion: '核对各项活动期折后毛利率，活动结束后倍率会自动恢复日常基准。',
        link: '/admin/relay/models',
      })
    }
  } else if (multiplier.activePeakRuleCount === 0) {
    insights.push({
      id: 'peak-pricing-empty',
      level: 'info',
      category: 'pricing',
      title: '当前没有生效的分时倍率规则',
      detail: `公开模型基础倍率均值 ${multiplier.averageConfiguredMultiplier === null ? '—' : `×${multiplier.averageConfiguredMultiplier.toFixed(2)}`}，所有模型暂按基础倍率计费。`,
      suggestion: '如需高峰/低谷差异化定价，可在分时倍率页配置后实时生效。',
      link: '/admin/relay/peak-pricing',
    })
  }

  if (m.unpricedModels > 0) {
    const unpricedRows = multiplier.rows.filter((r) => r.status === 'unpriced')
    const totalRevenue = unpricedRows.reduce((sum, r) => sum + r.revenueCents, 0)
    insights.push({
      id: 'multiplier-unpriced',
      level: 'warn',
      category: 'pricing',
      title: `${unpricedRows.length} 个零单价模型窗口内有实收 ${fmtYuanCents(totalRevenue)}，无法按挂牌单价核算毛利`,
      detail: `涉及模型：${unpricedRows
        .slice(0, 3)
        .map((r) => r.model)
        .join(
          '、',
        )}${unpricedRows.length > 3 ? ' 等' : ''}；这些模型配置的输入/输出单价均为 0，但已产生真实计费收入，按单价估算的毛利率不可用。`,
      suggestion: '核对最低计费/按次计费规则并补齐售价配置，避免倍率分析把这些模型误当纯免费。',
      link: '/admin/relay/models',
      model: unpricedRows[0]?.model,
      target: 'pricing',
      actionLabel: '去补单价',
    })
  }

  if (m.internalModels > 0) {
    const internalRows = multiplier.rows.filter((r) => r.status === 'internal')
    const withRevenue = internalRows.filter((r) => r.revenueCents > 0)
    const totalRevenue = withRevenue.reduce((sum, r) => sum + r.revenueCents, 0)
    if (withRevenue.length > 0) {
      insights.push({
        id: 'multiplier-internal-revenue',
        level: 'bad',
        category: 'pricing',
        title: `${withRevenue.length} 个未公开上架模型产生实收，合计 ${fmtYuanCents(totalRevenue)}`,
        detail: `涉及模型：${withRevenue
          .slice(0, 3)
          .map((r) => r.model)
          .join(
            '、',
          )}${withRevenue.length > 3 ? ' 等' : ''}；这些模型未在公开目录上架，但窗口内已对外计费，需核对目录状态与计费口径。`,
        suggestion: '核对模型上架状态与用户可见目录，确认是内部渠道调用还是漏上架。',
        link: '/admin/relay/models',
      })
    } else {
      insights.push({
        id: 'multiplier-internal-only',
        level: 'info',
        category: 'pricing',
        title: `${internalRows.length} 个未公开上架模型有内部调用，当前无实收`,
        detail: `调用集中在 ${internalRows
          .slice(0, 3)
          .map((r) => r.model)
          .join(
            '、',
          )}${internalRows.length > 3 ? ' 等' : ''}；倍率仅按内部渠道核算，不计入公开模型挂牌毛利统计。`,
        suggestion: '如这些模型需要对外售卖，请先在模型目录上架并复核倍率。',
      })
    }
  }

  // 只有最近 1 小时仍有调用的模型才计为“当前活跃异常”；7 天窗口里的历史失败
// 仍在连通性明细里保留并如实展示，但账号已恢复且数小时无新调用的模型不再
// 持续以“当前异常”顶在洞察区，避免旧失败记录造成长期误报。
  const degradedRecentCutoff = Date.now() - 3600_000
  const activeDegraded = connectivity.rows.filter(
    (r) =>
      r.degraded &&
      r.lastCallAt &&
      Number.isFinite(Date.parse(r.lastCallAt)) &&
      Date.parse(r.lastCallAt) >= degradedRecentCutoff,
  )
  if (activeDegraded.length > 0) {
    const degraded = activeDegraded[0]
    insights.push({
      id: 'connectivity-degraded',
      level: 'bad',
      category: 'connectivity',
      title: `${activeDegraded.length} 个模型连通性异常（错误率超过 20%）`,
      detail: degraded
        ? `最需关注 ${degraded.model}（${degraded.source === 'gateway' ? '平台网关' : '网关计费'}）：${degraded.calls} 次调用中失败 ${degraded.errors} 次，错误率 ${fmtPctValue(degraded.errorRate)}${degraded.lastError ? `；最近错误：${degraded.lastError.slice(0, 80)}` : ''}。`
        : '有模型在窗口内错误率偏高。',
      suggestion: '按连通性明细核对错误分类与最近错误，优先处理限流、鉴权、服务端 5xx 或超时问题。',
      link: '/admin/relay/channels',
      model: degraded?.model,
      target: 'connectivity',
      actionLabel: '定位异常模型',
    })
  }

  if (
    conn.last1h.calls >= 3 &&
    conn.last1h.errorRate !== null &&
    conn.errorRateDelta !== null &&
    conn.errorRateDelta >= 0.1
  ) {
    insights.push({
      id: 'connectivity-recent-spike',
      level: conn.last1h.errorRate >= 0.3 ? 'bad' : 'warn',
      category: 'connectivity',
      title: `最近 1 小时错误率 ${fmtPctValue(conn.last1h.errorRate)}，较前 1 小时上升 ${(conn.errorRateDelta * 100).toFixed(1)} 个百分点`,
      detail: `最近 1 小时 ${conn.last1h.calls} 次调用中失败 ${conn.last1h.errors} 次；前 1 小时 ${conn.previous1h.calls} 次调用失败 ${conn.previous1h.errors} 次；最近 5 分钟 ${conn.realtime5m.calls} 次调用失败 ${conn.realtime5m.errors} 次。`,
      suggestion: '查看模型连通性明细中的最近错误与上游通道状态，必要时临时切换可用渠道。',
      link: '/admin/relay/logs',
    })
  }

  if (
    conn.testSummary.totalModels > 0 &&
    (conn.testSummary.fail > 0 || conn.testSummary.never > 0 || conn.testSummary.stale > 0)
  ) {
    const staleText =
      conn.testSummary.stale > 0 ? `，${conn.testSummary.stale} 个结果已过期` : ''
    insights.push({
      id: 'connectivity-probe-status',
      level: conn.testSummary.fail > 0 ? 'warn' : 'info',
      category: 'connectivity',
      title: `公开模型探测：${conn.testSummary.pass} 个通过，${conn.testSummary.fail} 个失败，${conn.testSummary.never} 个未测${staleText}`,
      detail:
        '探测状态来自模型配置最近一次连通性测试结果；未测模型没有历史探测记录；结果过期模型曾有历史探测，但已超过有效期，不能代表当前状态。调用日志里的实时成功率见下方连通性明细。',
      suggestion: '优先复测失败模型，确认上游通道与凭证有效后再放量；过期结果需要重新探测。',
      link: '/admin/ai-models',
      target: 'connectivity',
      actionLabel: '去复测模型',
    })
    if (conn.testSummary.lastTestedAt) {
      const ageHours = (Date.now() - new Date(conn.testSummary.lastTestedAt).getTime()) / 3600_000
      if (Number.isFinite(ageHours) && ageHours >= 24) {
        insights.push({
          id: 'connectivity-probe-stale',
          level: 'warn',
          category: 'connectivity',
          title: `公开模型探测最近一次更新已是 ${Math.floor(ageHours)} 小时前`,
          detail: `当前 ${conn.testSummary.pass} 个通过、${conn.testSummary.fail} 个失败、${conn.testSummary.never} 个从未探测；探测结果存在过期风险，不能代表此刻连通性。`,
          suggestion:
            '到模型配置页抽查失败模型并重新探测，页面会以“窗口评级”和“近 1 小时实时样本”区分历史与当前状态。',
          link: '/admin/ai-models',
          target: 'connectivity',
          actionLabel: '去重新探测',
        })
      }
    }
  }

  if (connectivity.summary.calls > 0 && conn.last1h.calls === 0) {
    insights.push({
      id: 'connectivity-silent',
      level: 'info',
      category: 'connectivity',
      title: '对外业务处于静默期：近 1 小时没有对外调用',
      detail: conn.lastCallAt
        ? `对外窗口内仍有 ${conn.calls} 次调用；最近一次对外调用发生在 ${new Date(conn.lastCallAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false })}。实时吞吐为 0 表示低流量静默，不代表服务故障。`
        : `对外窗口内累计 ${conn.calls} 次调用，但近 1 小时没有对外调用。`,
      suggestion: '保持页面开启即可每 5 秒自动更新；有真实流量时实时吞吐和实时吞吐曲线会自动恢复。',
      link: '/admin/relay/logs',
    })
  }

  if (connectivity.summary.calls === 0) {
    insights.push({
      id: 'connectivity-empty',
      level: 'info',
      category: 'connectivity',
      title: '当前窗口暂无模型调用遥测',
      detail: '切换时间窗口或等待新调用产生后，连通性面板会自动刷新成功率与延迟。',
      suggestion: '保持页面开启即可每 5 秒自动更新。',
    })
  }

  const rank = { bad: 0, warn: 1, good: 2, info: 3 } as const
  return insights.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 12)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
