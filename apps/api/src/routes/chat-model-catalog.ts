// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 聊天模型统一目录(2026-12-02 立)。
 *
 * 背景:此前选择器并行拉两条腿 —— 平台目录走 ai-service `/llm/models`,个人号池走
 * `/api/account-pool/models`,前端用 sessionStorage 记「哪些 id 属于号池」再分流发送。
 * 同一份模型清单被拆成两个接口、两套健康判定和一套客户端路由记忆,任何一端漏登记就会
 * 把号池模型误送平台腿。
 *
 * 本端点把两腿在服务端合并成一份清单:每条模型带 `channel`(platform|pool),
 * 选择器只认这一个接口;发送时 `/api/ai/chat/stream` 按同一个 channel 在服务端分流。
 * 号池行 = 本人池 ∪ 运营池 ∪ 他人共享到运营池(与转发器选号面一致)。
 * 平台行优先,号池独有的才追加 —— 与旧前端合并顺序一致,避免同名模型被号池覆盖。
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { checkAuth } from '../plugins/auth.js'
import { isSystemAdminUser } from '../db/queries.js'
import { success, error } from '../utils/response.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import {
  listUserPoolModels,
  type UserPoolModelItem,
} from '../services/relay-account-pool-service.js'
import { attachPoolReasoningEfforts } from '../services/pool-reasoning-efforts.js'
import { rememberPoolChatModels } from '../services/pool-model-routing-server.js'
import { poolModelIdentity, type PoolScope } from '../services/pool-model-identity.js'
import { attributeError } from '@ihui/shared/utils/error-attribution'
import { publicModelLabel } from '@ihui/shared/model-vendor'
import {
  getExactModelContextCapacity,
  normalizeContextLength,
} from '@ihui/api-client/model-context-capacity'
import { loadModelContextIndex } from '../services/model-context-index.js'
import { attachPointsMultiplier, isRestrictedModel } from './llm-models.js'
import {
  loadPointsMultiplierOverrides,
  loadTokenCostPer1kMap,
  lookupPointsMultiplierForProvider,
  lookupTokenCostPer1k,
} from '../services/points-multiplier-resolver.js'
import { getActivePointsPromotions } from '../services/points-promotion-resolver.js'
import {
  applyPromotionToMultiplier,
  applyPromotionToUnitPrice,
  selectActivePointsPromotion,
  toPublicPointsPromotion,
  type ActivePointsPromotion,
  type PublicPointsPromotion,
} from '../services/points-promotion.js'
import {
  loadMediaModelPricingMap,
  lookupMediaModelPricing,
  type MediaBillingMode,
  type MediaModelPricing,
} from '../services/media-model-pricing.js'
import { getLlmPointsRates, type LlmPointsRates } from '../services/llm-points-pricing.js'

type ChatModelChannel = 'platform' | 'pool'
type ChatModelPoolScope = 'personal' | 'ops'

/** 一条接入通道(平台 id / 某平台号池 id),聚合行内部展开用 */
interface ChatModelRoute {
  id: string
  channel: ChatModelChannel
  provider: string
  name?: string
  pool_scope?: ChatModelPoolScope
  bare_model?: string
  account_count?: number
  source?: 'preset' | 'upstream'
  /** 当前实际扣费倍率(活动期=活动价,无活动=日常基准) */
  points_multiplier?: number
  /** 日常基准倍率(成本×3);仅活动生效时下发,用于界面展示“日常价” */
  base_points_multiplier?: number
  /** 当前生效的限时活动元数据 */
  promotion?: PublicPointsPromotion
  context_length?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  /** 媒体模型按单位计费(图片/视频/音频);token 模型缺省 */
  billing_mode?: MediaBillingMode | 'token'
  /** 单位价(智汇值=分/单位):按张、按次或按秒;仅非 token 计费行下发。活动期=实扣活动价 */
  per_unit_price?: number
  /** 日常单位价;仅活动生效时下发,用于界面展示“日常价” */
  base_per_unit_price?: number
  video_unit?: 'call' | 'second' | null
  /** 该通道自己的健康结论:平台通道可能额度耗尽,同行的号池通道仍可用 */
  health_status?: string
  health_error?: string
  health_reason?: string
  verified?: boolean
}

export interface ChatModelCatalogItem {
  id: string
  name: string
  provider: string
  channel: ChatModelChannel
  context_length: number
  input_price: number
  points_multiplier?: number
  base_points_multiplier?: number
  promotion?: PublicPointsPromotion
  category?: string
  model_tier?: string
  capabilities?: Record<string, unknown>
  caps_verified?: unknown
  health_status?: string
  health_error?: string
  health_reason?: string
  verified?: boolean
  verifiedAt?: number
  reasoning_efforts?: string[]
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billing_mode?: MediaBillingMode | 'token'
  per_unit_price?: number
  base_per_unit_price?: number
  video_unit?: 'call' | 'second' | null
  /** 号池行才有:可调度账号数(平台行不带) */
  account_count?: number
  /** 号池行来源:preset=登记行,upstream=上游清单现拉 */
  source?: 'preset' | 'upstream'
  /**
   * 2026-12-03 立:模型身份键(裸名+区)。选择器按它把同名多渠道聚成一行;
   * 不同接入端口(trae/workbuddy/…)不再是不同模型。
   */
  model_key?: string
  /** 裸上游名(已剥平台前缀与区段) */
  bare_model?: string
  /** 号池归属档;聚合行跨档时缺省(展开 routes 各自带) */
  pool_scope?: ChatModelPoolScope
  /** 该模型可用的全部接入通道(平台 + 各号池平台),顺序:平台 > 本人号池 > 运营池 */
  routes?: ChatModelRoute[]
  /** 接入通道数 */
  route_count?: number
  /** 2026-12-14:普通用户展示的真实模型名(ai-service 由 relay_display_name 透出) */
  public_name?: string
  /** 普通用户统一智汇AI品牌行:前端据此隐藏上游图标,只显示平台标识 */
  public_brand?: boolean
  [key: string]: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/**
 * 单条通道的上下文 = max(它自己明确上报的值, 官方精确表兜底)。
 *
 * 不能反过来「精确表优先」:精确表只覆盖了一部分模型,而且部分条目是保守下限;
 * 上游明确上报了更大的窗口时,应当以上游为准。32000 占位值由
 * `normalizeContextLength` 收敛成未知,不会进 max。
 */
function resolveRouteContextLength(id: string, reported: unknown): number {
  const fromReport = normalizeContextLength(asNumber(reported)) ?? 0
  const fromOfficial = getExactModelContextCapacity(id) ?? 0
  return Math.max(fromReport, fromOfficial)
}

function mapPlatformModel(
  raw: Record<string, unknown>,
  knownVendorCodes?: ReadonlySet<string>,
): ChatModelCatalogItem | null {
  const id = asString(raw.id) ?? asString(raw.model) ?? asString(raw.name)
  if (!id) return null
  const provider = asString(raw.provider) ?? 'unknown'
  const identity = poolModelIdentity(provider, id, knownVendorCodes)
  return {
    ...raw,
    id,
    name: publicModelLabel(asString(raw.name) ?? id),
    provider,
    channel: 'platform',
    context_length: resolveRouteContextLength(id, raw.context_length),
    input_price: asNumber(raw.input_price) ?? 0,
    model_key: identity.key,
    bare_model: identity.bareModel,
  }
}

function mapPoolModel(
  item: UserPoolModelItem & { reasoning_efforts?: string[] },
  knownVendorCodes?: ReadonlySet<string>,
): ChatModelCatalogItem {
  const identity = poolModelIdentity(item.provider, item.id, knownVendorCodes)
  const publicName = asString((item as unknown as Record<string, unknown>).public_name)
  return {
    id: item.id,
    name: publicModelLabel(item.name),
    provider: item.provider,
    channel: 'pool',
    pool_scope: item.poolScope,
    model_key: identity.key,
    bare_model: identity.bareModel,
    ...(publicName ? { public_name: publicModelLabel(publicName) } : {}),
    // 2026-12-15:数据库里 32000 是抓取占位值,精确官方容量(如 GLM-5.4 的 1M)
    // 与上游明确上报值取较高者;32000 由 resolveRouteContextLength 收敛为未知。
    context_length: resolveRouteContextLength(item.id, item.contextLength),
    input_price: 0,
    ...(item.inputPricePerMillion !== undefined
      ? { inputPricePerMillion: item.inputPricePerMillion }
      : {}),
    ...(item.outputPricePerMillion !== undefined
      ? { outputPricePerMillion: item.outputPricePerMillion }
      : {}),
    ...(item.pointsMultiplier !== undefined ? { points_multiplier: item.pointsMultiplier } : {}),
    ...(item.category ? { category: item.category } : {}),
    ...(item.modelTier ? { model_tier: item.modelTier } : {}),
    ...(item.reasoning_efforts?.length ? { reasoning_efforts: item.reasoning_efforts } : {}),
    // 号池清单本身已按「上游清单现拉成功且在册」fail-closed,能出现的行即已验证。
    health_status: 'healthy',
    health_reason: '',
    verified: item.verified === true,
    verifiedAt: item.verifiedAt,
    account_count: item.accountCount,
    source: item.source,
  }
}

/** 单条 route 只留选择器需要的传输/定价字段,避免把整行元数据递归进 routes */
function toRoute(item: ChatModelCatalogItem): ChatModelRoute {
  return {
    id: item.id,
    channel: item.channel,
    provider: item.provider,
    name: item.name,
    ...(item.pool_scope ? { pool_scope: item.pool_scope } : {}),
    ...(item.bare_model ? { bare_model: item.bare_model } : {}),
    ...(item.account_count !== undefined ? { account_count: item.account_count } : {}),
    ...(item.source ? { source: item.source } : {}),
    ...(item.points_multiplier !== undefined ? { points_multiplier: item.points_multiplier } : {}),
    ...(item.base_points_multiplier !== undefined
      ? { base_points_multiplier: item.base_points_multiplier }
      : {}),
    ...(item.promotion ? { promotion: item.promotion } : {}),
    ...(item.context_length ? { context_length: item.context_length } : {}),
    ...(item.inputPricePerMillion !== undefined
      ? { inputPricePerMillion: item.inputPricePerMillion }
      : {}),
    ...(item.outputPricePerMillion !== undefined
      ? { outputPricePerMillion: item.outputPricePerMillion }
      : {}),
    ...(item.billing_mode ? { billing_mode: item.billing_mode } : {}),
    ...(item.per_unit_price !== undefined ? { per_unit_price: item.per_unit_price } : {}),
    ...(item.base_per_unit_price !== undefined
      ? { base_per_unit_price: item.base_per_unit_price }
      : {}),
    ...(item.video_unit !== undefined ? { video_unit: item.video_unit } : {}),
    ...(item.health_status ? { health_status: item.health_status } : {}),
    ...(item.health_error ? { health_error: item.health_error } : {}),
    ...(item.health_reason ? { health_reason: item.health_reason } : {}),
    ...(item.verified !== undefined ? { verified: item.verified } : {}),
  }
}

function routeRank(route: ChatModelRoute): number {
  if (route.channel === 'platform') return 0
  return route.pool_scope === 'personal' ? 1 : 2
}

/**
 * 2026-12-03 立:一个模型键聚一行。
 * 旧行为是「同 id 平台行优先,号池行丢掉」,结果同名模型在不同端口各出一条;
 * 现在平台与号池通道都挂到同一行,发送端按 routes 选通道。
 * 顶层 id 仍取一条真实句柄(优先平台,其次本人号池,再运营池),旧客户端零破坏。
 * 平台通道已在判死清单里时,由 preferLiveAccountPool 把顶层改到有账号的号池通道。
 */
/**
 * 倍率 → 展示单价(人民币元/百万 token)。
 * 口径:实际扣费 1x = 1 智汇值/千 token = 1000 智汇值/百万 = 10 元/百万(1 元 = 100 智汇值)。
 * 入参必须是实际扣费倍率(活动期即活动后倍率),展示与实际扣费同源。
 */
function pricePerMillionFromMultiplier(multiplier: number | undefined): number | undefined {
  if (typeof multiplier !== 'number' || !Number.isFinite(multiplier) || multiplier < 0)
    return undefined
  return Number((multiplier * 10).toFixed(4))
}

function withMultiplierPricing(item: ChatModelCatalogItem): ChatModelCatalogItem {
  // 按张/按次/按秒计费的媒体模型不用 points_multiplier 扣费;再派生「元/百万 token」
  // 只会造出一个不参与扣费的假单价,所以这里不派生,只透传真实单位价。
  if (item.billing_mode && item.billing_mode !== 'token') return item
  // 已有输入/输出分项单价时原样保留，不用单一倍率覆盖成同价。
  if (item.inputPricePerMillion !== undefined && item.outputPricePerMillion !== undefined) {
    return item
  }
  const actual = item.points_multiplier
  const derived = pricePerMillionFromMultiplier(actual)
  if (derived === undefined) return item
  return {
    ...item,
    inputPricePerMillion: derived,
    outputPricePerMillion: derived,
  }
}

function splitRateKey(provider: string | undefined | null, modelId: string): string {
  return `${(provider ?? '').trim().toLowerCase()}|${modelId.trim().toLowerCase()}`
}

function lookupSplitTokenRates(
  map: ReadonlyMap<string, LlmPointsRates> | undefined,
  provider: string | undefined | null,
  modelId: string | undefined | null,
): LlmPointsRates | undefined {
  if (!map || !modelId) return undefined
  const key = modelId.trim().toLowerCase()
  if (!key) return undefined
  return (
    map.get(splitRateKey(provider, key)) ??
    map.get(splitRateKey(provider, key.split('/').pop() ?? '')) ??
    map.get(key) ??
    map.get(key.split('/').pop() ?? '')
  )
}

/**
 * 对同一逻辑模型组的全部路由统一应用活动价:优先按组内所有通道的模型键匹配活动,
 * 避免平台行命中活动、号池行却没命中导致同模型多渠道不同价。
 */
export function applyPromotionToCatalogGroup(
  sorted: ChatModelCatalogItem[],
  promotions: readonly ActivePointsPromotion[],
  mediaPricing?: ReadonlyMap<string, MediaModelPricing>,
  splitRates?: ReadonlyMap<string, LlmPointsRates>,
  tokenCostPer1k?: ReadonlyMap<string, number>,
): ChatModelCatalogItem[] {
  if (sorted.length === 0) return sorted
  const preferred = sorted.find((row) => row.channel === 'platform') ?? sorted[0]!
  const aliases = sorted.flatMap((row) => [row.id, row.name, row.bare_model])
  const promo =
    promotions.length > 0
      ? selectActivePointsPromotion(
          promotions,
          preferred.id,
          preferred.name ?? preferred.bare_model,
          aliases,
        )
      : null
  const publicPromo = promo ? toPublicPointsPromotion(promo) : undefined
  return sorted.map((row) => {
    const next: ChatModelCatalogItem = { ...row }
    let discounted = false
    const isTokenModel = !row.billing_mode || row.billing_mode === 'token'
    // 2026-12-25：所有 token 模型都按配置行的输入/输出分项售价展示与扣费。
    const split = isTokenModel
      ? (lookupSplitTokenRates(splitRates, row.provider, row.id) ??
        lookupSplitTokenRates(splitRates, row.provider, row.bare_model))
      : undefined
    if (split && (split.inputPointsPer1k > 0 || split.outputPointsPer1k > 0)) {
      const baseInput = split.inputPointsPer1k
      const baseOutput = split.outputPointsPer1k
      const discount = promo?.discountMultiplier
      const effectiveInput = applyPromotionToUnitPrice(
        baseInput,
        discount,
        split.costBasis === 'config' ? split.inputCostPer1k : null,
        6,
      )
      const effectiveOutput = applyPromotionToUnitPrice(
        baseOutput,
        discount,
        split.costBasis === 'config' ? split.outputCostPer1k : null,
        6,
      )
      next.points_multiplier = Number(Math.max(effectiveInput, effectiveOutput).toFixed(6))
      next.inputPricePerMillion = Number((effectiveInput * 10).toFixed(6))
      next.outputPricePerMillion = Number((effectiveOutput * 10).toFixed(6))
      if (promo && (effectiveInput !== baseInput || effectiveOutput !== baseOutput)) {
        next.base_points_multiplier = Number(Math.max(baseInput, baseOutput).toFixed(6))
        discounted = true
      }
    } else if (isTokenModel && typeof row.points_multiplier === 'number') {
      const base = row.points_multiplier
      const costPer1k = tokenCostPer1k
        ? (lookupTokenCostPer1k(tokenCostPer1k, row.id, row.name ?? row.bare_model, row.provider) ??
          lookupTokenCostPer1k(tokenCostPer1k, row.bare_model ?? row.id, undefined, row.provider))
        : null
      const effective = applyPromotionToMultiplier(base, promo?.discountMultiplier, costPer1k)
      if (effective !== base) {
        next.base_points_multiplier = base
        next.points_multiplier = effective
        discounted = true
      }
    }
    if (
      row.billing_mode &&
      row.billing_mode !== 'token' &&
      typeof row.per_unit_price === 'number'
    ) {
      const baseUnit = row.per_unit_price
      const mediaCost =
        lookupMediaModelPricing(mediaPricing, row.id, row.billing_mode)?.costUnitPrice ??
        lookupMediaModelPricing(mediaPricing, row.bare_model, row.billing_mode)?.costUnitPrice ??
        null
      const effectiveUnit = applyPromotionToUnitPrice(
        baseUnit,
        promo?.discountMultiplier,
        mediaCost,
      )
      if (effectiveUnit !== baseUnit) {
        next.base_per_unit_price = baseUnit
        next.per_unit_price = effectiveUnit
        discounted = true
      }
    }
    if (discounted && publicPromo) next.promotion = publicPromo
    return next
  })
}

function aggregateCatalog(
  routes: ChatModelCatalogItem[],
  maxContextByKey: ReadonlyMap<string, number> = new Map(),
  promotions: readonly ActivePointsPromotion[] = [],
  mediaPricing?: ReadonlyMap<string, MediaModelPricing>,
  splitRates?: ReadonlyMap<string, LlmPointsRates>,
  tokenCostPer1k?: ReadonlyMap<string, number>,
): ChatModelCatalogItem[] {
  const groups = new Map<string, ChatModelCatalogItem[]>()
  for (const route of routes) {
    const key = route.model_key ?? `${route.channel}|${route.id.toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push(route)
    groups.set(key, list)
  }

  const out: ChatModelCatalogItem[] = []
  for (const [key, list] of groups) {
    const sortedBase = [...list].sort((a, b) => routeRank(toRoute(a)) - routeRank(toRoute(b)))
    // 活动价必须先于 withMultiplierPricing 应用:单价按活动后倍率派生,展示与扣费同源。
    const sorted = applyPromotionToCatalogGroup(
      sortedBase,
      promotions,
      mediaPricing,
      splitRates,
      tokenCostPer1k,
    ).map(withMultiplierPricing)
    const platform = sorted.find((row) => row.channel === 'platform')
    const preferred = platform ?? sorted[0]!
    const poolRoutes = sorted.filter((row) => row.channel === 'pool')
    const scopes = new Set(poolRoutes.map((row) => row.pool_scope).filter(Boolean))
    const accountCount = poolRoutes.reduce((sum, row) => sum + (row.account_count ?? 0), 0)
    // 2026-12-15:顶层上下文取「所有通道 + 全库明确上报值」的最大值。
    // 旧行为取第一条正值,平台行 200K 会盖住 OpenRouter/官方直连行的 1M;
    // 32000 占位值已在各通道映射和索引里收敛为未知,不参与 max。
    const routeContext = sorted.reduce((max, row) => Math.max(max, row.context_length ?? 0), 0)
    const contextLength = Math.max(routeContext, maxContextByKey.get(key) ?? 0)
    out.push({
      ...preferred,
      id: preferred.id,
      model_key: key,
      bare_model: preferred.bare_model,
      ...(contextLength ? { context_length: contextLength } : { context_length: 0 }),
      pool_scope:
        poolRoutes.length > 0 && scopes.size === 1
          ? (poolRoutes[0]!.pool_scope as ChatModelPoolScope)
          : undefined,
      account_count: poolRoutes.length > 0 ? accountCount : undefined,
      routes: sorted.map(toRoute),
      route_count: sorted.length,
    })
  }

  // 平台行保持原顺序,号池独有行追加在后(与旧合并顺序一致)
  out.sort((a, b) => {
    const ap = a.channel === 'platform' ? 0 : 1
    const bp = b.channel === 'platform' ? 0 : 1
    return ap - bp
  })
  return out
}

/**
 * 平台通道已被判死(quota/auth 等)且同一行还有可调度账号时,顶层发送值改走号池。
 * 健康的平台通道保持原样。routes 顺序不变,选择器仍能看到两条通道。
 */
function preferLiveAccountPool(
  models: ChatModelCatalogItem[],
  unavailableIds: ReadonlySet<string>,
): ChatModelCatalogItem[] {
  return models.map((model) => {
    const routes = model.routes ?? []
    const platform = routes.find((route) => route.channel === 'platform')
    if (!platform || !unavailableIds.has(platform.id)) return model
    const pool = routes.find((route) => route.channel === 'pool' && (route.account_count ?? 0) > 0)
    if (!pool) return model
    return {
      ...model,
      id: pool.id,
      channel: 'pool',
      pool_scope: pool.pool_scope,
      bare_model: pool.bare_model ?? model.bare_model,
      ...(model.public_brand ? {} : { provider: pool.provider }),
    }
  })
}

/**
 * 选择器目录的硬预算(2026-12-13 立)。
 *
 * 背景:2026-12-13 01:04–01:40 生产 `/api/chat/models` 反复被 WEB-ROUTER 在 8s 处判超时,
 * 同时 API 请求日志只有 incoming、没有 completion。根因是平台腿(20s)与号池腿串行等待,
 * 而号池腿的 qoder 上游探测单号可等 60s;选择器每打开一次就再起一轮探测,越积越多,
 * 最终把请求生命周期拖到路由超时之后。
 *
 * 这里给两腿各自加硬预算并并行启动:平台 4s、号池 3.5s,总耗时不超过 5.5s,稳在路由 8s 以内。
 * 任一条腿超时只降级该腿(平台超时→只返回号池;号池超时→只返回平台),绝不让整个目录挂死。
 * 号池超时后再开 60s 冷却,期间直接跳过号池腿,避免每个请求都重新点燃 60s 探测。
 */
const CHAT_CATALOG_PLATFORM_BUDGET_MS = 4_000
// 2026-12-13:号池目录冷启动实测 3.6s,3.5s 预算会把整份号池行切掉(只剩 7 条平台行),
// 选择器随后 409「不在号池清单」。6s 仍低于路由 8s 上限,给冷探测留出余量;
// 热缓存下通常 <200ms,不会把每轮请求都拖到 6s。
const CHAT_CATALOG_POOL_BUDGET_MS = 6_000
const CHAT_CATALOG_POOL_COOLDOWN_MS = 60_000
let chatCatalogPoolCooldownUntil = 0

// 平台目录最近一次成功快照(2026-12-15 立)。
// ai-service 一重启/重载,平台腿就会短暂 fetch failed;此时若只返回号池行,
// 选择器会突然丢掉 caps_verified/capabilities,同一模型的能力徽章时有时无。
// 保留最近一次成功目录 10 分钟,平台腿失败时用它兜底,宁可短暂显示上次实测结果,
// 也不让用户看到"能力凭空消失"。
// 2026-12-21(R62):升级为 stale-while-revalidate —— 快照 15s 内直接命中,
// 过期后立刻回旧快照并后台单飞刷新,不再让每个打开选择器的用户都同步等
// ai-service 平台腿(冷/抖动时实测 4~5s)。这样热态 `/api/chat/models` 恒定毫秒级,
// 平台腿异常也不会再拖慢整个目录。
const CHAT_CATALOG_PLATFORM_CACHE_MS = 10 * 60_000
const CHAT_CATALOG_PLATFORM_FRESH_MS = 15_000
let chatCatalogPlatformPayloadCache: Record<string, unknown> | null = null
let chatCatalogPlatformCacheAt = 0
let chatCatalogPlatformRefreshPromise: Promise<void> | null = null
// 每次平台目录抓取递增:旧请求晚于新请求返回时不得用旧结果覆盖新快照。
let chatCatalogPlatformFetchSeq = 0

/** 测试隔离用:清掉进程级平台目录快照,避免上一个用例的成功结果被下一个失败用例复用。 */
export function resetChatModelCatalogPlatformCacheForTest(): void {
  chatCatalogPlatformPayloadCache = null
  chatCatalogPlatformCacheAt = 0
  chatCatalogPlatformRefreshPromise = null
  chatCatalogPlatformFetchSeq = 0
}

async function withDeadline<T>(task: Promise<T>, budgetMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}超时(${budgetMs}ms)`)), budgetMs)
        timer.unref?.()
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

interface PlatformCatalogResult {
  ok: boolean
  status: number
  payload: Record<string, unknown>
}

function rememberPlatformCatalog(payload: Record<string, unknown>, requestSeq?: number): void {
  if (requestSeq !== undefined && requestSeq !== chatCatalogPlatformFetchSeq) return
  // 成功响应(包括 models 为空数组)一律覆盖快照与时间戳:清空旧模型不能借"最近成功快照"
  // 在后续 10 分钟里复活;只有请求失败(ok=false)才允许走快照兜底。
  chatCatalogPlatformPayloadCache = payload
  chatCatalogPlatformCacheAt = Date.now()
}

async function fetchPlatformCatalogPayload(
  authHeader?: string,
  forceFresh = false,
): Promise<PlatformCatalogResult> {
  const requestSeq = ++chatCatalogPlatformFetchSeq
  const upstream = await aiServiceFetch(null, forceFresh ? '/api/llm/models?fresh=1' : '/api/llm/models', {
    method: 'GET',
    headers: authHeader ? { Authorization: authHeader } : {},
    timeoutMs: CHAT_CATALOG_PLATFORM_BUDGET_MS,
  })
  if (!upstream.ok) return { ok: false, status: upstream.status, payload: {} }
  const payload = (await upstream.json()) as Record<string, unknown>
  rememberPlatformCatalog(payload, requestSeq)
  return { ok: true, status: upstream.status, payload }
}

function triggerPlatformCatalogRefresh(authHeader?: string): void {
  if (chatCatalogPlatformRefreshPromise) return
  chatCatalogPlatformRefreshPromise = fetchPlatformCatalogPayload(authHeader)
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      chatCatalogPlatformRefreshPromise = null
    })
}

export const chatModelCatalogRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', checkAuth)

  server.get('/models', async (request: FastifyRequest, reply) => {
    if (!request.userId) {
      return reply.status(401).send(error(401, '请先登录', 'UNAUTHORIZED'))
    }
    const userId = request.userId
    const auth = request.headers.authorization
    const forceRefresh =
      (request.query as { force?: unknown } | undefined)?.force === '1' ||
      (request.query as { force?: unknown } | undefined)?.force === 'true'
    let payload: Record<string, unknown> = {}
    let platformOk = true

    // R62:平台目录缓存优先(stale-while-revalidate)。
    // 冷启动/无快照时才同步等平台腿;命中快照直接毫秒返回,过期只在后台单飞刷新,
    // 用户请求不再被 ai-service 的 4s 预算拖住。
    // 手动刷新(force=1)必须绕过快照与 15s fresh 窗,同步向 AI 服务要最新目录
    // (并带 fresh=1 跳过 AI 侧响应/快照缓存),否则刷新完仍看到旧模型。
    const cacheAgeMs = Date.now() - chatCatalogPlatformCacheAt
    const platformSnapshot = chatCatalogPlatformPayloadCache
    const snapshotFresh = platformSnapshot !== null && cacheAgeMs < CHAT_CATALOG_PLATFORM_FRESH_MS
    const snapshotUsable = platformSnapshot !== null && cacheAgeMs < CHAT_CATALOG_PLATFORM_CACHE_MS
    let platformTask: Promise<PlatformCatalogResult> | null = null
    if (forceRefresh) {
      platformTask = fetchPlatformCatalogPayload(auth, true)
    } else if (snapshotFresh) {
      payload = platformSnapshot!
    } else if (snapshotUsable) {
      payload = platformSnapshot!
      triggerPlatformCatalogRefresh(auth)
    } else {
      platformTask = fetchPlatformCatalogPayload(auth)
    }

    // 管理员判定与号池目录并行启动,不和平台腿串行。
    const adminTask = isSystemAdminUser(userId).catch(() => false)
    const poolTask =
      Date.now() >= chatCatalogPoolCooldownUntil
        ? listUserPoolModels(userId, {
            includeOpsPool: true,
            splitScopes: true,
            // 目录先读预置行:冷启动 12 个上游并发探测会越过 6s 预算,整份号池行被切掉,
            // 选择器随后 409。fast 只影响“看见”,发送端 isPoolChatModel 仍做完整复核。
            fast: true,
            // 号池行先带日常基准,聚合阶段再按逻辑模型组统一应用一次活动折扣。
            applyPromotion: false,
          })
        : null

    if (platformTask) {
      try {
        const platform = await withDeadline(
          platformTask,
          CHAT_CATALOG_PLATFORM_BUDGET_MS,
          '平台模型目录',
        )
        if (!platform.ok) {
          platformOk = false
          request.log.warn(
            { status: platform.status },
            '[chat-model-catalog] 平台模型目录返回非 2xx,本次只返回号池行',
          )
        } else {
          payload = platform.payload
        }
      } catch (e) {
        platformOk = false
        request.log.warn(e, '[chat-model-catalog] 拉取平台模型目录失败,本次只返回号池行')
      }
    }

    let admin = false
    try {
      admin = await withDeadline(adminTask, 2_000, '管理员判定')
    } catch {
      admin = false
    }
    const cachedPlatformSnapshot = chatCatalogPlatformPayloadCache
    const cachedPlatformFresh =
      cachedPlatformSnapshot !== null &&
      Date.now() - chatCatalogPlatformCacheAt < CHAT_CATALOG_PLATFORM_CACHE_MS
    let platformModels: unknown[] = []
    if (platformOk) {
      // 平台腿成功:完全信任本次 payload(即使 models 为空数组也不回退旧快照),
      // 避免 AI 服务把所有模型判死/隐藏后,旧快照把已下线的模型重新复活。
      platformModels = Array.isArray(payload.models) ? (payload.models as unknown[]) : []
    } else if (cachedPlatformFresh) {
      // 只有平台腿失败(非 2xx / 超时 / 网络异常)才允许用最近成功快照兜底。
      platformOk = true
      payload = cachedPlatformSnapshot!
      platformModels = Array.isArray(cachedPlatformSnapshot!.models)
        ? (cachedPlatformSnapshot!.models as unknown[])
        : []
      request.log.warn(
        '[chat-model-catalog] 平台模型目录不可用,回退最近一次成功快照(仍带实测能力字段)',
      )
    }
    const rawModels = platformModels
    // 积分倍率补全要查库,同样给 1.5s 硬预算;失败就按原目录返回,不能把目录拖到路由超时。
    let withPoints: unknown = rawModels
    try {
      withPoints = await withDeadline(
        // 平台行先带日常基准,活动折扣由聚合阶段统一应用一次,避免重复打折。
        attachPointsMultiplier(rawModels, { applyPromotion: false }),
        1_500,
        '积分倍率补全',
      )
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 积分倍率补全超时,本次按原目录返回')
    }
    const platformRows = Array.isArray(withPoints) ? withPoints : []
    // 厂商 code 集合来自平台目录:号池 id 形如 `<端口>/<厂商>/<模型>` 时,
    // 只剥这层已知厂商前缀,才能与平台腿的 `<厂商>/<模型>` 对齐成同一个模型键。
    const knownVendorCodes = new Set<string>()
    for (const row of platformRows) {
      const provider = asString(asRecord(row)?.provider)
      if (provider) knownVendorCodes.add(provider.toLowerCase())
    }
    // 2026-12-15:全库最大明确窗口索引与号池清单并行跑;索引只贡献上下文数字,
    // 失败/超时都不能把目录拖垮。先挂 catch,避免池腿等待期间出现未处理拒绝。
    const contextIndexTask = loadModelContextIndex(knownVendorCodes)
      .then((map) => ({ ok: true as const, map }))
      .catch((error: unknown) => ({ ok: false as const, error }))

    const rawRoutes: ChatModelCatalogItem[] = []
    const routeSeen = new Set<string>()
    for (const row of platformRows) {
      const obj = asRecord(row)
      if (!obj) continue
      const id = asString(obj.id) ?? asString(obj.model) ?? asString(obj.name)
      if (!id) continue
      if (!admin && isRestrictedModel(id)) continue
      const mapped = mapPlatformModel(obj, knownVendorCodes)
      if (!mapped) continue
      // 2026-12-03:通道句柄必须带 provider —— 同一 model_id 可能由多个反代平台
      // (codearts/zcode/loomy…)各自公开,只按 id 去重会把其余端口静默丢掉,
      // 后台就只剩一条候选,无法在平台之间自动切换。
      const key = `${mapped.channel}|${mapped.provider}|${mapped.id}`
      if (routeSeen.has(key)) continue
      routeSeen.add(key)
      rawRoutes.push(mapped)
    }

    try {
      // 2026-12-03:目录可见面 = 执行面。转发器对任何登录用户都开放运营池/共享池,
      // 不能只给管理员开;否则普通用户看得到平台行、看不到自己实际能用的号池行。
      // 管理员差异只在平台受限模型过滤,不在号池归属。
      // splitScopes=true:同一模型在个人池与运营池都有号时各出一条带 poolScope 的路线,
      // 目录聚合成一行,选择器的切换键才有真实的两档可选面。
      if (!poolTask) throw new Error('号池模型目录处于超时冷却期')
      const poolRows = await withDeadline(poolTask, CHAT_CATALOG_POOL_BUDGET_MS, '号池模型目录')
      const enriched = attachPoolReasoningEfforts(poolRows)
      for (const item of enriched) {
        if (!item?.id) continue
        const mapped = mapPoolModel(item, knownVendorCodes)
        // 同上:同一裸模型名可同时挂在 trae/workbuddy/qoder… 多个端口,
        // provider 是句柄的一部分,不能只按 id 去重。
        const key = `${mapped.channel}|${mapped.pool_scope ?? ''}|${mapped.provider}|${mapped.id}`
        if (routeSeen.has(key)) continue
        routeSeen.add(key)
        rawRoutes.push(mapped)
      }
    } catch (e) {
      // 号池清单失败不拖垮平台目录:选择器至少还能用平台模型;错误只记日志。
      // 超时则进入 60s 冷却,后续请求直接走平台腿,避免反复点燃长探测。
      if (attributeError(e).failureReason === 'timeout') {
        chatCatalogPoolCooldownUntil = Date.now() + CHAT_CATALOG_POOL_COOLDOWN_MS
      }
      request.log.warn(e, '[chat-model-catalog] 拉取号池模型失败,本次只返回平台模型')
    }

    // 2026-12-21:同一个逻辑模型跨平台通道、号池通道与不同上游端口必须展示并扣除同一倍率;
    // 以全局模型配置组算出的唯一基准覆盖每条 route,平台行/号池行同源,不再各取适配器原值。
    try {
      const multiplierOverrides = await withDeadline(
        loadPointsMultiplierOverrides(),
        1_500,
        '统一模型倍率',
      )
      for (const route of rawRoutes) {
        const canonical = lookupPointsMultiplierForProvider(
          multiplierOverrides,
          route.provider,
          route.id,
          route.name ?? route.bare_model,
        )
        if (canonical !== undefined) route.points_multiplier = canonical
      }
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 统一模型倍率读取超时,本次保留各通道原倍率')
    }

    // 2026-12-24:普通倍率活动折后同样不得低于成本×1.8;全局采购成本一次载入,
    // 与运行时扣费共用同一保底口径,避免目录显示 6 折、实际扣费却已亏损。
    let tokenCostPer1k: Map<string, number> = new Map()
    try {
      tokenCostPer1k = await withDeadline(
        loadTokenCostPer1kMap(),
        800,
        '模型成本保底',
      )
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 模型成本保底读取超时,本次按原折扣展示')
    }

    // 2026-12-21:媒体模型按张/按次/按秒计费,不用倍率扣费。把 ai_pricing 的真实单位价
    // 挂到所有通道上(同一媒体模型不论来自平台还是号池,展示与扣除口径一致)。
    let mediaPricing: Map<string, MediaModelPricing> = new Map()
    try {
      mediaPricing = await withDeadline(loadMediaModelPricingMap(), 800, '媒体模型单价')
      for (const route of rawRoutes) {
        const pricing =
          lookupMediaModelPricing(mediaPricing, route.id) ??
          lookupMediaModelPricing(mediaPricing, route.bare_model)
        if (!pricing) continue
        route.billing_mode = pricing.billingMode
        route.per_unit_price = pricing.perUnitPrice
        route.video_unit = pricing.videoUnit
      }
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 媒体模型单价读取超时,本次按倍率展示')
    }

    // 2026-12-25：所有 token 路由都按「渠道 × 模型」读取真实分项售价（单价列），
    // 目录展示与实际扣费同源；媒体行不使用 token 分项费率。
    const splitRates = new Map<string, LlmPointsRates>()
    try {
      const splitKeys = new Map<string, { provider: string; id: string }>()
      for (const route of rawRoutes) {
        if (route.billing_mode && route.billing_mode !== 'token') continue
        const ids = new Set<string>()
        for (const id of [route.id, route.bare_model]) {
          if (id) ids.add(id.trim().toLowerCase())
        }
        for (const id of ids) {
          const key = splitRateKey(route.provider, id)
          if (!splitKeys.has(key)) splitKeys.set(key, { provider: route.provider, id })
        }
      }
      if (splitKeys.size > 0) {
        const entries = await withDeadline(
          Promise.all(
            [...splitKeys.entries()].map(async ([key, item]) => {
              const rates = await getLlmPointsRates(item.id, {
                providerCode: item.provider,
              }).catch(() => null)
              return [key, rates] as const
            }),
          ),
          1_500,
          '模型分项费率',
        )
        for (const [key, rates] of entries) {
          if (rates) splitRates.set(key, rates)
        }
      }
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 分项模型费率读取超时,本次保留原倍率展示')
    }

    // 2026-12-21:限时活动价是真实可扣费的活动价(不是展示刻度):目录展示与实际扣费
    // 共用同一活动记录与同一折扣下限;无活动/活动过期自动恢复日常基准价。
    let activePromotions: ActivePointsPromotion[] = []
    try {
      activePromotions = await withDeadline(getActivePointsPromotions(), 800, '限时活动价')
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 限时活动读取超时,本次按日常价展示')
    }

    let maxContextByKey = new Map<string, number>()
    try {
      const contextIndex = await withDeadline(contextIndexTask, 1_000, '模型上下文索引')
      if (contextIndex.ok) {
        maxContextByKey = contextIndex.map
      } else {
        request.log.warn(
          contextIndex.error,
          '[chat-model-catalog] 上下文窗口索引失败,本次只用通道上报值',
        )
      }
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 上下文窗口索引超时,本次只用通道上报值')
    }

    const models = aggregateCatalog(
      rawRoutes,
      maxContextByKey,
      activePromotions,
      mediaPricing,
      splitRates,
      tokenCostPer1k,
    )
    // 2026-12-14:普通用户看到的模型名原样返回,不再改写、也不再删档;
    // 只把供应商字段白标为 zhihui 并隐藏上游图标。模型叫什么就是什么,
    // 用户才能一眼认出 GLM-5.4、Claude Sonnet 5、GPT-Image 2.5。
    // 管理员保留真实 display_name/provider 用于运维核对;个人号池是用户自己的
    // BYOK 资产,保留原名。
    const visibleModels = admin
      ? models
      : models.map((model) => {
          if (model.channel === 'pool' && model.poolScope === 'personal') return model
          return {
            ...model,
            provider: 'zhihui',
            public_brand: true,
          }
        })
    try {
      // 目录响应与发送判定共用这份通道快照:用户选中后立刻发送时不必再跑一遍号池清单。
      // 记全部号池路线(含被平台行聚合进去的),发送端才能按 poolScope 跨端口选号。
      const poolRoutes = rawRoutes.filter((route) => route.channel === 'pool')
      rememberPoolChatModels(
        userId,
        poolRoutes.map((route) => ({
          id: route.id,
          provider: route.provider,
          bareModel: route.bare_model ?? route.id,
          poolScope: (route.pool_scope ?? 'ops') as PoolScope,
        })),
      )
    } catch (e) {
      request.log.warn(e, '[chat-model-catalog] 记录号池通道快照失败(不影响本轮目录)')
    }

    if (!platformOk && models.length === 0) {
      return reply.status(502).send(error(502, '模型目录暂时不可用'))
    }

    // 平台判死清单只约束「平台通道」:同 id 的号池通道走的是用户自己的 key,
    // 平台的 quota/auth 结论不能跨通道把号池行也标死。
    // 但平台腿自己的判死要保留 —— 选择器据此把该通道降级,首选可用的号池腿。
    const platformRouteIds = new Set<string>()
    const poolRouteIds = new Set<string>()
    for (const model of models) {
      for (const route of model.routes ?? []) {
        if (route.channel === 'platform') platformRouteIds.add(route.id)
        else poolRouteIds.add(route.id)
      }
    }
    const rawUnavailable = Array.isArray(payload.unavailable) ? payload.unavailable : []
    const unavailable = rawUnavailable.filter((row) => {
      const obj = asRecord(row)
      const id = obj ? asString(obj.id) : undefined
      // 只属于号池的 id:平台判死清单里的同名条目是上游平台的结论,不适用。
      return !(id && poolRouteIds.has(id) && !platformRouteIds.has(id))
    })
    const unavailableIds = new Set(
      unavailable.flatMap((row) => {
        const obj = asRecord(row)
        const id = obj ? asString(obj.id) : undefined
        return id ? [id] : []
      }),
    )
    const routedModels = preferLiveAccountPool(visibleModels, unavailableIds)

    // 平台目录失败时 default 不能继续指向 'auto'(auto 仍要平台路由),否则降级态
    // 选中的默认项一点发送就失败;有号池行就落到第一条号池模型,没有才退回 auto。
    const platformDefault = asString(payload.default)
    const poolDefault = models.find((m) => m.channel === 'pool')?.id
    const defaultModel = platformOk ? (platformDefault ?? 'auto') : (poolDefault ?? 'auto')

    return reply.send(
      success({
        models: routedModels,
        unavailable,
        default: defaultModel,
        stub_mode: payload.stub_mode === true,
      }),
    )
  })
}

export default chatModelCatalogRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
