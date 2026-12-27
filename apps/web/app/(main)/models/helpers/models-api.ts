// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi } from '@/lib/api'
import { listLlmModels } from '@ihui/api-client'
import { normalizeCategory, normalizeTier } from '@ihui/shared'
import type { Model, Provider } from '../types'
import type { ModelTier, ModelUsageCategory } from '@ihui/shared'
import type { OfficialPriceStatus } from '@ihui/shared/constants/official-price-status'
import type { OfficialSpecializedPrice } from '@ihui/shared/constants/official-specialized-price'
import { HIGHLIGHT_MODEL_IDS, MODEL_DESCRIPTIONS } from './model-meta'

function enrichModel(m: Model): Model {
  const highlight = HIGHLIGHT_MODEL_IDS.has(m.id)
  return {
    ...m,
    highlight,
    popularity: highlight ? 88 : 50,
  }
}

function enrichModels(list: Model[]): Model[] {
  return list.map(enrichModel)
}

/** 网关公开目录条目(2026-09-16 扩充价格对比字段;与 relay-public.ts 输出对齐) */
interface RelayPublicItem {
  modelId: string
  relayPriceMultiplier: number
  relayDisplayName?: string | null
  /** 计费模式:token / per_call / per_image / per_video / dynamic_cost */
  billingMode?: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  /** 官方牌价是否已核对(true=厂商官方牌价;false=配置参考价) */
  officialPriceVerified?: boolean
  /** 官方牌价状态分型(未核实官方价时给出准确原因) */
  officialPriceStatus?: OfficialPriceStatus
  /** 专用计费模型的官方价口径 */
  officialSpecializedPrice?: OfficialSpecializedPrice
  /** 厂商官方牌价输入价(分/千 token) */
  officialInputPricePer1k?: number
  officialOutputPricePer1k?: number
  /** 实付价 ÷ 厂商官方牌价(官方价 = 1x);未收录官方价时为 null */
  officialInputMultiplier?: number | null
  officialOutputMultiplier?: number | null
  /** 网关实付价(分/千 token) */
  relayInputPricePer1k?: number
  relayOutputPricePer1k?: number
  /** 缓存读/写实付价(分/千 token) */
  relayCacheReadPricePer1k?: number
  relayCacheWritePricePer1k?: number
  /** 媒体单位售价(分):per_image=分/张,per_video=分/次或分/秒 */
  relayPerUnitPriceCents?: number
  /** per_video 计价单位 */
  videoUnit?: 'call' | 'second' | null
  /** per_call 三档售价(分/次,已乘倍率) */
  relayTieredCallPricesCents?: { le256k: number; mid: number; gt512k: number } | null
  /** 当前生效的分时倍率(1 = 无高峰加价) */
  peakMultiplier?: number
  /** 含分时倍率的实付价 */
  effectiveInputPricePer1k?: number
  effectiveOutputPricePer1k?: number
  /** 包含本模型的订阅套餐名 */
  subscriptionPlans?: string[]
}

/** 网关元数据(供 Model 卡片展示价格对比) */
interface RelayMeta {
  multiplier: number
  displayName?: string | null
  billingMode: 'token' | 'per_call' | 'per_image' | 'per_video' | 'dynamic_cost'
  perUnitPriceCents: number
  videoUnit: 'call' | 'second' | null
  tieredCallPricesCents: { le256k: number; mid: number; gt512k: number } | null
  officialInputPricePer1k: number
  officialOutputPricePer1k: number
  officialPriceVerified: boolean
  officialPriceStatus?: OfficialPriceStatus
  officialSpecializedPrice?: OfficialSpecializedPrice
  officialInputMultiplier: number | null
  officialOutputMultiplier: number | null
  relayInputPricePer1k: number
  relayOutputPricePer1k: number
  relayCacheReadPricePer1k: number
  relayCacheWritePricePer1k: number
  peakMultiplier: number
  effectiveInputPricePer1k: number
  effectiveOutputPricePer1k: number
  subscriptionPlans: string[]
}

/**
 * 目录模型 id 与网关 id 的厂商前缀不一致(如 `agnes/agnes-3.0-flash` / `pollinations/openai-fast`
 * / `openrouter/gemini-2.5-flash-image`)。按最长后缀逐级回退匹配,避免已付费模型因 id 不匹配而
 * 显示成「免费」或「—」。精确命中永远优先。
 */
function relayLookupCandidates(modelId: string): string[] {
  const segments = modelId.trim().toLowerCase().split('/').filter(Boolean)
  return segments.map((_, index) => segments.slice(index).join('/'))
}

function findRelayMeta(map: Map<string, RelayMeta>, modelId: string): RelayMeta | undefined {
  for (const key of relayLookupCandidates(modelId)) {
    const hit = map.get(key)
    if (hit) return hit
  }
  return undefined
}

export async function fetchModels(): Promise<Model[]> {
  try {
    // fetchApi 自动解包 { code, message, data } 信封并返回 data 字段;
    // 原 `next: { revalidate: 300 }` 是 SSR 遗留(此函数已改为客户端 useQuery 调用),客户端忽略。
    const [r, relayR] = await Promise.all([
      listLlmModels<{
        models: Array<{
          id: string
          name: string
          provider: Provider
          context_length: number
          /** 可空:上游聚合的部分模型(本地/聚合渠道等)不带定价,前端按「—」展示 */
          input_price: number | null
          /** 2026-08-29 立:后端 model_catalog 分类字段(老后端无此字段) */
          category?: ModelUsageCategory
          model_tier?: ModelTier
        }>
      }>(),
      // P0-5g 并发拉取网关已上架模型清单(失败时降级空清单,不阻塞主流程)
      fetchApi<{ items: RelayPublicItem[] }>('/api/relay/models/public').catch(() => null),
    ])
    if (!r.success) throw new Error(r.error)

    // 网关已上架模型 id → relay 元数据映射(P0-5g;2026-09-16 扩充价格对比字段)
    const relayMap = new Map<string, RelayMeta>()
    if (relayR?.success && Array.isArray(relayR.data?.items)) {
      for (const it of relayR.data.items) {
        const multiplier = it.relayPriceMultiplier ?? 1
        const officialIn = it.officialInputPricePer1k ?? 0
        const officialOut = it.officialOutputPricePer1k ?? 0
        const peak = it.peakMultiplier ?? 1
        relayMap.set(it.modelId.trim().toLowerCase(), {
          multiplier,
          displayName: it.relayDisplayName ?? null,
          billingMode: it.billingMode ?? 'token',
          perUnitPriceCents: it.relayPerUnitPriceCents ?? 0,
          videoUnit: it.videoUnit ?? null,
          tieredCallPricesCents: it.relayTieredCallPricesCents ?? null,
          officialInputPricePer1k: officialIn,
          officialOutputPricePer1k: officialOut,
          officialPriceVerified: it.officialPriceVerified === true,
          officialPriceStatus: it.officialPriceStatus,
          officialSpecializedPrice: it.officialSpecializedPrice,
          officialInputMultiplier: it.officialInputMultiplier ?? null,
          officialOutputMultiplier: it.officialOutputMultiplier ?? null,
          // 老后端未返回实付价时按"基础价 × 倍率"就地折算,保证展示不退化为 0
          relayInputPricePer1k: it.relayInputPricePer1k ?? officialIn * multiplier,
          relayOutputPricePer1k: it.relayOutputPricePer1k ?? officialOut * multiplier,
          relayCacheReadPricePer1k: it.relayCacheReadPricePer1k ?? officialIn * 0.1 * multiplier,
          relayCacheWritePricePer1k: it.relayCacheWritePricePer1k ?? officialIn * 1.25 * multiplier,
          peakMultiplier: peak,
          effectiveInputPricePer1k: it.effectiveInputPricePer1k ?? officialIn * multiplier * peak,
          effectiveOutputPricePer1k:
            it.effectiveOutputPricePer1k ?? officialOut * multiplier * peak,
          subscriptionPlans: Array.isArray(it.subscriptionPlans) ? it.subscriptionPlans : [],
        })
      }
    }

    const list: Model[] = r.data.models.map((m) => {
      const desc = MODEL_DESCRIPTIONS[m.id] ?? { description: '', features: [] }
      const relay = findRelayMeta(relayMap, m.id)
      return {
        id: m.id,
        name: m.name,
        provider: m.provider,
        description: desc.description,
        // 上游聚合渠道（Cloudflare Workers AI / Pollinations 等）普遍不返回 context_length，
        // 直接透传会让卡片渲染出「上下文长度 undefined」。归一成 0，展示层据此显示「—」。
        contextLength:
          typeof m.context_length === 'number' &&
          Number.isFinite(m.context_length) &&
          m.context_length > 0
            ? m.context_length
            : 0,
        inputPrice: m.input_price ?? undefined,
        features: desc.features,
        // P0-5g 网关字段(若模型已上架到网关,relayMap 命中)
        relayPublic: !!relay,
        relayPriceMultiplier: relay?.multiplier ?? 1,
        relayDisplayName: relay?.displayName ?? undefined,
        relayBillingMode: relay?.billingMode ?? 'token',
        relayPerUnitPriceCents: relay?.perUnitPriceCents ?? 0,
        relayVideoUnit: relay?.videoUnit ?? null,
        relayTieredCallPricesCents: relay?.tieredCallPricesCents ?? null,
        // 2026-09-16 价格对比字段(仅在 relayPublic 为真时有意义)
        relayOfficialInputPricePer1k: relay?.officialInputPricePer1k,
        relayOfficialOutputPricePer1k: relay?.officialOutputPricePer1k,
        relayOfficialPriceVerified: relay?.officialPriceVerified ?? false,
        relayOfficialPriceStatus: relay?.officialPriceStatus,
        relayOfficialSpecializedPrice: relay?.officialSpecializedPrice,
        relayOfficialInputMultiplier: relay?.officialInputMultiplier ?? null,
        relayOfficialOutputMultiplier: relay?.officialOutputMultiplier ?? null,
        relayInputPricePer1k: relay?.relayInputPricePer1k,
        relayOutputPricePer1k: relay?.relayOutputPricePer1k,
        relayCacheReadPricePer1k: relay?.relayCacheReadPricePer1k,
        relayCacheWritePricePer1k: relay?.relayCacheWritePricePer1k,
        relayPeakMultiplier: relay?.peakMultiplier,
        relayEffectiveInputPricePer1k: relay?.effectiveInputPricePer1k,
        relayEffectiveOutputPricePer1k: relay?.effectiveOutputPricePer1k,
        relaySubscriptionPlans: relay?.subscriptionPlans ?? [],
        // 2026-08-29 立:用途分类 + 代次档位(缺失时归一化为 chat/latest)
        category: normalizeCategory(m.category),
        modelTier: normalizeTier(m.model_tier),
      }
    })
    return enrichModels(list)
  } catch (e) {
    // 2026-12-15 修（实测事故）：原先 `catch { return [] }` 把「未登录 401」「上游超时」
    // 「网关 5xx」一律伪装成「模型市场里一个模型都没有」——页面照样渲染「共 0 / 0 个模型」
    // 「未找到匹配的模型」，用户完全看不出是没登录还是真没模型，`isError` 也因此永不触发。
    // 取不到数据必须显式失败（AGENTS §3 没判≠判过），由调用方区分登录态与真实故障。
    throw e instanceof Error ? e : new Error(String(e))
  }
}

/** 分时(高峰/低谷)定价规则(与 relay-public.ts 的 peakWindows 对齐,2026-09-16 立) */
export interface RelayPeakWindow {
  ruleName: string
  modelId: string | null
  daysOfWeek: number[]
  startMinute: number
  endMinute: number
  multiplier: number
}

/**
 * 拉取分时定价规则(公开数据)。
 * 独立于 fetchModels:规则是全站级配置,失败降级空数组(不展示规则条),
 * 不阻塞模型列表主流程,也不与其共用 queryKey(变更频率不同)。
 */
export async function fetchRelayPeakWindows(): Promise<RelayPeakWindow[]> {
  try {
    const r = await fetchApi<{ items: RelayPublicItem[]; peakWindows: RelayPeakWindow[] }>(
      '/api/relay/models/public',
    )
    if (!r.success) return []
    return Array.isArray(r.data?.peakWindows) ? r.data.peakWindows : []
  } catch {
    return []
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
