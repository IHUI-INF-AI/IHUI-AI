// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 聊天模型选择器内核(跨端共享,2026-12-23 收口)
 *
 * 之前 Web `model-tier-utils.ts` / `model-route-groups.ts` 与 RN 首页、ChatScreen、
 * AgentCreateScreen 各写一套分组/命名/过滤逻辑:同一个模型目录在 Web 是
 * 「对话推理 / 视觉理解 / 图像生成 …」按用途一级分类,RN 首页却把 chat+vision 合成
 * 「对话」、名字未整理大小写、渠道/价格字段也被丢掉。本模块只做纯计算,
 * 不依赖 React / i18n / 图标库 —— Web 与 RN 必须同源调用。
 */

import type {
  ModelCapabilities,
  ModelCapabilityKey,
  ModelTier,
  ModelUsageCategory,
} from '@ihui/types'
import {
  MODEL_CATEGORY_META,
  MODEL_TIER_ORDER,
  isSelectableChatModel,
  normalizeCategory,
  normalizeTier,
} from '../constants/model-catalog'
import { inferPointsMultiplierFromRules } from '../constants/points-multiplier-rules'
import {
  VENDOR_LABEL,
  inferVendor,
  internalCodenameLabelOf,
  modelRowLabelOf,
  publicModelLabel,
  resolveVendorLabel,
  routeModeLabelOf,
  stripProviderCodePrefix,
} from '../model-vendor'

export type ModelChannel = 'platform' | 'pool'
export type ModelPoolScope = 'personal' | 'ops'
export type ModelBillingMode = 'token' | 'per_image' | 'per_video' | 'per_call'
export type ModelVideoUnit = 'call' | 'second'

/** 限时活动元数据(与 api-client `PointsPromotionInfo` 同形,供跨端展示活动条/活动价) */
export interface ModelPickerPromotion {
  id: string
  name: string
  discountMultiplier: number
  discountLabel: string
  startsAt: string
  endsAt: string
}

/** 选择器展示名需要的最小字段集合(Web ModelOption 与 RN ModelPickerItem 均满足) */
export interface PickerModelLabelCandidate {
  value: string
  id?: string
  label: string
  category?: ModelUsageCategory
  tier?: ModelTier
  classifyReason?: string
  capabilities?: ModelCapabilities
  pointsMultiplier?: number
  verified?: boolean
}

const MODEL_BRAND_TOKENS: Record<string, string> = {
  gpt: 'GPT',
  glm: 'GLM',
  qwen: 'Qwen',
  deepseek: 'DeepSeek',
  claude: 'Claude',
  gemini: 'Gemini',
  llama: 'Llama',
  mistral: 'Mistral',
  grok: 'Grok',
  kimi: 'Kimi',
  mimo: 'MiMo',
  minimax: 'MiniMax',
  whisper: 'Whisper',
  flux: 'FLUX',
  sdxl: 'SDXL',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  nvidia: 'NVIDIA',
  xai: 'xAI',
  hunyuan: 'Hunyuan',
  ernie: 'ERNIE',
  doubao: 'Doubao',
  tts: 'TTS',
  asr: 'ASR',
  ocr: 'OCR',
  vl: 'VL',
  vlm: 'VLM',
  oss: 'OSS',
  flashx: 'FlashX',
}

const RAW_MODEL_CODE_RE = /^[A-Za-z0-9@][A-Za-z0-9@._:/+-]*$/

function isRawModelCode(value: string): boolean {
  if (!value || !RAW_MODEL_CODE_RE.test(value)) return false
  if (/[\u4e00-\u9fa5]/.test(value)) return false
  return /[-_/]/.test(value) || /[a-z]/.test(value)
}

const TRAILING_DATE_STAMP_RE = /[-_](?:\d{8}|\d{6}|(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))$/

export function prettifyModelCode(code: string): string {
  const raw = code.trim().replace(TRAILING_DATE_STAMP_RE, '')
  const body = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : raw
  const parts = body
    .split(/[/\-_:\s]+/)
    .filter(Boolean)
    .map((token) => {
      const lower = token.toLowerCase()
      const brand = MODEL_BRAND_TOKENS[lower]
      if (brand) return brand
      if (/^v?\d+([.]\d+)*$/.test(lower)) return token.replace(/^v/i, 'V')
      if (/^\d+[a-z]$/.test(lower)) return token.slice(0, -1) + token.slice(-1).toUpperCase()
      return token.charAt(0).toUpperCase() + token.slice(1)
    })
  const merged: string[] = []
  for (const part of parts) {
    const prev = merged[merged.length - 1]
    const versionTail =
      !!prev &&
      /^\d{1,2}$/.test(part) &&
      (/^\d{1,2}$/.test(prev) || /^[A-Za-z]+\d{1,4}$/.test(prev)) &&
      !/^(19|20)\d{2}$/.test(prev)
    if (versionTail) merged[merged.length - 1] = `${prev}.${part}`
    else merged.push(part)
  }
  return merged.join(' ')
}

/**
 * 选择器展示名(2026-11-21 立,治「模型名有的还没区分好大小写字母」)。
 * Web 与 RN 共用;规则与 Web 原实现逐字一致。
 */
export function formatModelDisplayLabel(
  name: string | undefined,
  id: string,
  provider?: string,
): string {
  const special =
    !!internalCodenameLabelOf(id) || !!routeModeLabelOf(id) || stripProviderCodePrefix(id) !== id
  if (special) {
    const scoped = modelRowLabelOf({ id, name, provider })
    const sep = scoped.indexOf(' · ')
    const body = sep > 0 ? scoped.slice(sep + 3) : scoped
    const prettyBody = isRawModelCode(body) ? prettifyModelCode(body) : body
    return sep > 0 ? `${scoped.slice(0, sep)} · ${prettyBody}` : prettyBody
  }
  const shown = publicModelLabel((name ?? '').trim())
  if (shown && !isRawModelCode(shown)) return shown
  const pretty = prettifyModelCode(shown || (id ?? '').trim())
  return publicModelLabel(pretty) || shown || (id ?? '')
}

/** 同一个模型 id 的全部"可命中写法" */
export function idProbeKeys(id: string): string[] {
  const raw = (id || '').trim().toLowerCase()
  if (!raw) return []
  const noAt = raw.replace(/@/g, '')
  const stripFirst = (s: string) => (s.includes('/') ? s.slice(s.indexOf('/') + 1) : s)
  const keys = new Set([raw, noAt, stripFirst(raw), stripFirst(noAt)])
  const parts = noAt.split('/')
  if (parts.length > 2 && parts[0] === parts[1]) keys.add(parts.slice(1).join('/'))
  return [...keys]
}

export function sameModelId(a: string, b: string): boolean {
  const keys = new Set(idProbeKeys(a))
  return idProbeKeys(b).some((key) => keys.has(key))
}

export function filterByCapabilities<T extends PickerModelLabelCandidate>(
  options: T[],
  required: ModelCapabilityKey[],
): T[] {
  if (required.length === 0) return options
  return options.filter((opt) => {
    if (!opt.capabilities) return true
    return required.every((key) => opt.capabilities?.[key] === true)
  })
}

const OLD_GEN_LABEL_RE = /上一代|旧代|老版/i

/** 选择器可选项:legacy / 中间件 / 无真实生成通道的媒体档一律不展示 */
export function splitByTier<T extends PickerModelLabelCandidate>(
  options: T[],
): {
  primary: T[]
  archived: T[]
} {
  const primary: T[] = []
  for (const opt of options) {
    if (opt.classifyReason?.startsWith('minor-behind')) continue
    if (OLD_GEN_LABEL_RE.test(opt.label)) continue
    const category = normalizeCategory(opt.category)
    const tier = normalizeTier(opt.tier)
    if (isSelectableChatModel(category, tier, opt.id ?? opt.value)) primary.push(opt)
  }
  return { primary, archived: [] }
}

/** 按用途分类分组:组间按 MODEL_CATEGORY_META.order,组内代次 + 名称 */
export function groupByCategory<T extends PickerModelLabelCandidate>(
  options: T[],
): Array<[ModelUsageCategory, T[]]> {
  const map = new Map<ModelUsageCategory, T[]>()
  for (const opt of options) {
    const cat = normalizeCategory(opt.category)
    if (!map.has(cat)) map.set(cat, [])
    map.get(cat)!.push(opt)
  }
  const groups = Array.from(map.entries()).sort(
    (a, b) => MODEL_CATEGORY_META[a[0]].order - MODEL_CATEGORY_META[b[0]].order,
  )
  for (const [, items] of groups) {
    items.sort((a, b) => {
      const ta = MODEL_TIER_ORDER[normalizeTier(a.tier)]
      const tb = MODEL_TIER_ORDER[normalizeTier(b.tier)]
      if (ta !== tb) return ta - tb
      const byName = a.label.localeCompare(b.label, 'zh-Hans-CN', {
        sensitivity: 'base',
        numeric: true,
      })
      return byName !== 0 ? byName : a.label.localeCompare(b.label)
    })
  }
  return groups
}

export function sortByCategoryOrder<T extends PickerModelLabelCandidate>(options: T[]): T[] {
  return groupByCategory(options).flatMap(([, items]) => items)
}

export interface ModelPickerPlatformGroup<T> {
  /** 归并后的展示键 / 分组键（vendorGroupKey） */
  label: string
  /** 组内首个原始 vendor/provider code（图标/健康点按它取） */
  vendor: string
  items: T[]
}

/**
 * 管理员平台二级分组的折叠键(Web / RN 共用单一真相源)。
 * 与一级用途分类的 key 分命名空间,避免平台名与分类 key 撞车。
 */
export function platformPickerCollapseKey(label: string): string {
  return `platform:${label}`
}

/**
 * 管理员视图：分类内部按接入平台分组（Web `groupByVendor` 与 RN 平台小标题同源）。
 * 同一品牌的多套接入 code 收成一组；组内按用途分类顺序排，组间按 VENDOR_LABEL 顺序排。
 */
export function groupModelPickerOptionsByPlatform<
  T extends PickerModelLabelCandidate & { provider?: string; vendor?: string },
>(options: T[]): Array<ModelPickerPlatformGroup<T>> {
  const map = new Map<string, ModelPickerPlatformGroup<T>>()
  for (const opt of options) {
    const vendor = opt.provider || opt.vendor || inferVendor(opt.id ?? opt.value) || 'other'
    const { key, fallback } = resolveVendorLabel(vendor)
    const label = key ?? fallback
    const group = map.get(label)
    if (group) group.items.push(opt)
    else map.set(label, { label, vendor, items: [opt] })
  }
  const order = Object.keys(VENDOR_LABEL)
  return Array.from(map.values())
    .map((group) => ({ ...group, items: sortByCategoryOrder(group.items) }))
    .sort((a, b) => {
      const ia = order.indexOf(a.vendor)
      const ib = order.indexOf(b.vendor)
      if (ia === -1 && ib === -1) return a.label.localeCompare(b.label)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
}

// ── 统一目录(/chat/models)→ 选择器条目(跨端共用) ──────────────────────────

export interface ModelPickerRouteInput {
  id: string
  channel?: ModelChannel
  provider?: string
  pool_scope?: ModelPoolScope
  bare_model?: string
  account_count?: number
  health_status?: string
  health_reason?: string
  health_error?: string
  points_multiplier?: number
  /** 日常基准倍率(仅活动生效时下发;用于划线日常价) */
  base_points_multiplier?: number
  /** 当前生效的限时活动 */
  promotion?: ModelPickerPromotion
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billing_mode?: ModelBillingMode
  /** 媒体类模型按张/秒/次计费单价(与 Web ModelTierTags 同源) */
  per_unit_price?: number
  /** 活动前的媒体日常单价(仅活动生效时下发,用于划线日常价) */
  base_per_unit_price?: number
  video_unit?: ModelVideoUnit | null
  context_length?: number
  source?: string
}

export interface ModelPickerCatalogModel {
  id: string
  name?: string
  provider?: string
  channel?: ModelChannel
  pool_scope?: ModelPoolScope
  model_key?: string
  bare_model?: string
  routes?: ModelPickerRouteInput[]
  route_count?: number
  account_count?: number
  points_multiplier?: number
  base_points_multiplier?: number
  promotion?: ModelPickerPromotion
  input_price?: number
  category?: string
  model_tier?: string
  family?: string
  classify_reason?: string
  capabilities?: ModelCapabilities
  caps_verified?: ModelCapabilities
  health_status?: string
  health_reason?: string
  health_error?: string
  verified?: boolean
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billing_mode?: ModelBillingMode
  per_unit_price?: number
  base_per_unit_price?: number
  video_unit?: ModelVideoUnit | null
  context_length?: number
  public_brand?: boolean
  verifiedAt?: number
  source?: string
}

export interface ModelPickerOption extends PickerModelLabelCandidate {
  id: string
  label: string
  provider: string
  channel: ModelChannel
  poolScope?: ModelPoolScope
  modelKey?: string
  bareModel?: string
  category: ModelUsageCategory
  tier: ModelTier
  family?: string
  pointsMultiplier?: number
  basePointsMultiplier?: number
  promotion?: ModelPickerPromotion
  billingMode?: ModelBillingMode
  perUnitPrice?: number
  basePerUnitPrice?: number
  videoUnit?: ModelVideoUnit | null
  capsVerified?: ModelCapabilities
  /** 所有能命中该聚合行的句柄(各路由 id / bareModel),供当前选中态按别名匹配 */
  matchIds?: string[]
  locked?: boolean
  verified?: boolean
  healthReason?: string
  healthError?: string
  contextLength?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  accountCount?: number
  routeCount?: number
  publicBrand?: boolean
  source?: string
  verifiedAt?: number
}

const BLOCKING_HEALTH_REASONS = new Set(['quota', 'auth', 'model_missing'])

function reasonOf(value: string | undefined): string {
  return (value ?? '').trim()
}

function isUsableRoute(opt: ModelPickerOption): boolean {
  const reason = reasonOf(opt.healthReason)
  return !reason || !BLOCKING_HEALTH_REASONS.has(reason)
}

function selectionRank(
  opt: ModelPickerOption,
  scope: ModelPoolScope,
  includeAllRoutes = false,
): number {
  if (opt.channel === 'platform') {
    if (scope !== 'ops' && !includeAllRoutes) return 10
    return isUsableRoute(opt) ? 0 : 4
  }
  return opt.poolScope === 'personal' ? 1 : 2
}

function routeRank(
  opt: ModelPickerOption,
  scope: ModelPoolScope,
  includeAllRoutes = false,
): number {
  if (opt.channel === 'platform') return scope === 'ops' || includeAllRoutes ? 0 : 10
  return opt.poolScope === 'personal' ? 1 : 2
}

/**
 * 统一模型目录 → 当前归属档下、与 Web 选择器同口径的一行一条目。
 *
 * 管道:展开 routes → 按归属档过滤 → 计算展示名 → 去掉占位/判死通道 →
 * 同名路线按 modelKey 聚合 → 同名展示名去重 → 只留可选模型 → 按用途分组排序。
 */
export function buildModelPickerOptions(
  models: ReadonlyArray<ModelPickerCatalogModel>,
  scope: ModelPoolScope,
  includeAllRoutes = false,
): ModelPickerOption[] {
  const expanded: ModelPickerOption[] = []
  const routeSeen = new Set<string>()

  for (const m of models) {
    const routes: ModelPickerRouteInput[] =
      m.routes && m.routes.length > 0
        ? m.routes
        : [
            {
              id: m.id,
              channel: m.channel ?? 'platform',
              provider: m.provider,
              pool_scope: m.pool_scope,
              bare_model: m.bare_model,
              account_count: m.account_count,
              health_status: m.health_status,
              health_reason: m.health_reason,
              health_error: m.health_error,
              points_multiplier: m.points_multiplier,
              base_points_multiplier: m.base_points_multiplier,
              promotion: m.promotion,
              inputPricePerMillion: m.inputPricePerMillion,
              outputPricePerMillion: m.outputPricePerMillion,
              billing_mode: m.billing_mode,
              per_unit_price: m.per_unit_price,
              base_per_unit_price: m.base_per_unit_price,
              video_unit: m.video_unit,
              context_length: m.context_length,
              source: m.source,
            },
          ]
    for (const route of routes) {
      const channel = route.channel ?? m.channel ?? 'platform'
      const poolScope = channel === 'pool' ? (route.pool_scope ?? m.pool_scope) : undefined
      if (!includeAllRoutes) {
        if (channel === 'platform' && scope !== 'ops') continue
        if (channel === 'pool' && poolScope !== scope) continue
      }
      const healthStatus = route.health_status ?? m.health_status
      // 与 Web 选择器同一口径:只放行探活实测 healthy 的通道,down/pending/unknown 不露出。
      if (healthStatus !== 'healthy') continue
      const provider = route.provider ?? m.provider ?? ''
      const label = formatModelDisplayLabel(m.name, route.id, provider || undefined)
      if (/^\d{1,3}$/.test(label.trim())) continue
      const dedupeKey = `${channel}|${poolScope ?? ''}|${provider}|${route.id}`
      if (routeSeen.has(dedupeKey)) continue
      routeSeen.add(dedupeKey)

      const pointsMultiplier =
        typeof route.points_multiplier === 'number'
          ? route.points_multiplier
          : typeof m.points_multiplier === 'number'
            ? m.points_multiplier
            : inferPointsMultiplierFromRules(route.id)
      const basePointsMultiplier = route.base_points_multiplier ?? m.base_points_multiplier
      const promotion = route.promotion ?? m.promotion
      const billingMode = route.billing_mode ?? m.billing_mode
      const perUnitPrice = route.per_unit_price ?? m.per_unit_price
      const basePerUnitPrice = route.base_per_unit_price ?? m.base_per_unit_price
      const videoUnit = route.video_unit ?? m.video_unit
      const healthReason = route.health_reason ?? m.health_reason
      const healthError = route.health_error ?? m.health_error
      const category = normalizeCategory(m.category)
      const tier = normalizeTier(m.model_tier)
      const aliasIds = [m.id, route.id, route.bare_model, m.bare_model].filter((id): id is string =>
        Boolean(id && id.trim()),
      )
      expanded.push({
        value: route.id,
        id: route.id,
        matchIds: aliasIds,
        label,
        provider,
        channel,
        ...(poolScope ? { poolScope } : {}),
        modelKey: m.model_key ?? `${m.channel ?? channel}|${m.id.toLowerCase()}`,
        bareModel: route.bare_model ?? m.bare_model,
        category,
        tier,
        family: m.family,
        classifyReason: m.classify_reason,
        capabilities: m.capabilities,
        capsVerified: m.caps_verified,
        pointsMultiplier,
        ...(typeof basePointsMultiplier === 'number' ? { basePointsMultiplier } : {}),
        ...(promotion ? { promotion } : {}),
        ...(billingMode ? { billingMode } : {}),
        ...(perUnitPrice !== undefined ? { perUnitPrice } : {}),
        ...(basePerUnitPrice !== undefined && promotion ? { basePerUnitPrice } : {}),
        ...(videoUnit !== undefined ? { videoUnit } : {}),
        locked: pointsMultiplier > 30,
        verified: healthStatus === 'healthy',
        ...(healthReason ? { healthReason } : {}),
        ...(reasonOf(healthReason) &&
        BLOCKING_HEALTH_REASONS.has(reasonOf(healthReason)) &&
        healthError
          ? { healthError }
          : {}),
        contextLength: route.context_length ?? m.context_length,
        ...((route.inputPricePerMillion ?? m.inputPricePerMillion) !== undefined
          ? { inputPricePerMillion: route.inputPricePerMillion ?? m.inputPricePerMillion }
          : {}),
        ...((route.outputPricePerMillion ?? m.outputPricePerMillion) !== undefined
          ? { outputPricePerMillion: route.outputPricePerMillion ?? m.outputPricePerMillion }
          : {}),
        accountCount: route.account_count ?? m.account_count,
        publicBrand: m.public_brand === true,
        source: route.source ?? m.source,
        verifiedAt: m.verifiedAt,
      })
    }
  }

  // 同名路线聚合:按 modelKey 收成一行(平台/个人号池/运营池走同一模型只显示一次)
  const groups = new Map<string, ModelPickerOption[]>()
  for (const opt of expanded) {
    const key = opt.modelKey ?? `${opt.channel}|${opt.value.toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push(opt)
    groups.set(key, list)
  }
  const aggregated: ModelPickerOption[] = []
  for (const [key, list] of groups) {
    const preferred = [...list].sort(
      (a, b) =>
        selectionRank(a, scope, includeAllRoutes) - selectionRank(b, scope, includeAllRoutes),
    )[0]!
    const orderedRoutes = [...list].sort(
      (a, b) => routeRank(a, scope, includeAllRoutes) - routeRank(b, scope, includeAllRoutes),
    )
    const poolRoutes = list.filter((opt) => opt.channel === 'pool')
    const bareModels = new Map<string, string>()
    for (const opt of poolRoutes) {
      if (!opt.bareModel) continue
      const bareKey = opt.bareModel.trim().toLowerCase()
      if (!bareKey || bareModels.has(bareKey)) continue
      bareModels.set(bareKey, opt.bareModel)
    }
    const sharedBare = bareModels.size === 1 ? [...bareModels.values()][0] : undefined
    const multiPoolPort =
      preferred.channel === 'pool' && poolRoutes.length > 1 && Boolean(sharedBare)
    const accountCount = poolRoutes.reduce((sum, opt) => sum + (opt.accountCount ?? 0), 0)
    const matchIds = Array.from(
      new Set(
        list
          .flatMap((opt) => [opt.id, opt.value, opt.bareModel, ...(opt.matchIds ?? [])])
          .filter((id): id is string => Boolean(id && id.trim())),
      ),
    )
    aggregated.push({
      ...preferred,
      value: multiPoolPort ? sharedBare! : preferred.value,
      id: multiPoolPort ? sharedBare! : preferred.value,
      modelKey: key,
      channel: preferred.channel,
      poolScope: preferred.channel === 'pool' ? (preferred.poolScope ?? scope) : undefined,
      accountCount: poolRoutes.length > 0 ? accountCount : undefined,
      routeCount: orderedRoutes.length,
      matchIds,
    })
  }

  // 同名展示名去重:优先已探活通过,其次倍率更低(与 Web 同口径)
  const byLabel = new Map<string, ModelPickerOption>()
  for (const opt of aggregated) {
    const key = opt.label.trim().toLowerCase()
    const prev = byLabel.get(key)
    if (!prev) {
      byLabel.set(key, opt)
      continue
    }
    const better =
      (opt.verified && !prev.verified) ||
      (opt.verified === prev.verified &&
        (opt.pointsMultiplier ?? 99) < (prev.pointsMultiplier ?? 99))
    if (better) byLabel.set(key, opt)
  }

  // 只保留 Web 选择器会摆出来的模型(legacy / 中间件 / 无通道媒体档不进列表)
  return splitByTier(Array.from(byLabel.values())).primary
}

export interface MasterTierModelChoiceOption {
  /** 写给总管服务端的可执行模型句柄：号池模型必须带 `<provider>/<id>`。 */
  value: string
  label: string
  provider: string
}

/**
 * 号池行在普通聊天里带 channel='pool' 由 API 用当前用户凭证调度；总管档位只
 * 存一个模型字符串，AI 服务按 `<provider>/<id>` / 官方族前缀改写进账号池，
 * 裸 id（如 `person-deepseek-...`、`gfmodel`、`composer-2.5`）会查无配置。
 */
export function masterTierModelValue(option: {
  id?: string
  provider?: string
  channel?: ModelChannel
}): string {
  const id = (option.id ?? '').trim()
  if (!id || option.channel !== 'pool') return id
  const provider = (option.provider ?? '').trim()
  if (!provider) return id
  if (id.toLowerCase().startsWith(`${provider.toLowerCase()}/`)) return id
  return `${provider}/${id}`
}

/**
 * 总管档位可选模型（Web/RN 唯一口径，2026-12-28 收口）。
 *
 * 只保留总管服务端真能调度的通道：
 * - 平台腿：模型目录里的可用对话/视觉模型；
 * - 运营/共享号池腿：AI 服务用内部服务票只能选运营号池，个人号池模型
 *   （光标/个人 workbuddy 等）在总管里无论怎么点都调不通，必须剔除；
 * - 值统一转成 `<provider>/<id>` 模型句柄，与部署默认 `doubao/person-...`
 *   和 `workbuddy/hy4flash-free` 同一形态，AI 服务才能按账号池改写。
 */
export function buildMasterTierModelOptions(
  models: ReadonlyArray<ModelPickerCatalogModel>,
): MasterTierModelChoiceOption[] {
  const out: MasterTierModelChoiceOption[] = []
  const seen = new Set<string>()
  for (const opt of buildModelPickerOptions(models, 'ops')) {
    if (opt.locked || !isUsableRoute(opt)) continue
    const category = normalizeCategory(opt.category)
    if (category !== 'chat' && category !== 'vision') continue
    const value = masterTierModelValue(opt)
    if (!value || seen.has(value)) continue
    seen.add(value)
    out.push({ value, label: opt.label, provider: opt.provider })
  }
  // 与 Web/RN 现有模型目录顺序一致：先按用途(chat/vision)再按代次与名称。
  return out.sort((a, b) =>
    a.label.localeCompare(b.label, 'zh-Hans-CN', {
      sensitivity: 'base',
      numeric: true,
    }),
  )
}

/** 按用途分类组装(组名走各端 i18n:传入 category → label),组内已按代次+名称排序 */
export function groupModelPickerOptions<T extends PickerModelLabelCandidate>(
  options: T[],
  labelOf: (category: ModelUsageCategory) => string,
): Array<{ category: ModelUsageCategory; title: string; models: T[] }> {
  return groupByCategory(options).map(([category, models]) => ({
    category,
    title: labelOf(category),
    models,
  }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
