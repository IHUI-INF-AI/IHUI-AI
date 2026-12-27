// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 媒体模型按单位计价目录(2026-12-21 立)。
 *
 * 背景:图片/视频/音频等媒体模型走 `ai_pricing.billing_mode` 的 per_image/per_video/
 * per_call 按单位扣费,`points_multiplier` 对它们完全不参与扣费。模型选择器只拿到倍率
 * 就会把 GPT Image 显示成无意义的「1x」,用户看不出真实扣费是 43.2 智汇值/张。
 *
 * 这里从同一张 `ai_pricing` 表读取当前生效的非 token 定价行,随统一模型目录透传给
 * 选择器;展示与扣费同源,不在前端写死任何价格。读取失败回空表,不影响模型目录可用。
 */
import { desc, sql } from 'drizzle-orm'
import { aiPricing } from '@ihui/database'
import { dbRead } from '../db/index.js'

export type MediaBillingMode = 'per_image' | 'per_video' | 'per_call'

export interface MediaModelPricing {
  /** ai_pricing 行 id，后台成本来源登记时定位媒体计价行 */
  id?: string
  billingMode: MediaBillingMode
  /** 单位价(智汇值=分/单位):按张、按次或按秒 */
  perUnitPrice: number
  videoUnit: 'call' | 'second' | null
  /** 平台上游成本价(分/单位);null=未配置。仅服务端活动折后保底计算使用,不对外输出。 */
  costUnitPrice: number | null
  /** 媒体成本来源（2026-12-27）：未核验/售价倒推/官方参考不得冒充真实采购成本 */
  costSource?: string
  costEvidenceRef?: string | null
  costVerifiedAt?: Date | null
}

const CACHE_TTL_MS = 30_000
let cache: { at: number; map: Map<string, MediaModelPricing> } | null = null
let loading: Promise<Map<string, MediaModelPricing>> | null = null

/** 测试/后台改价后主动失效。 */
export function clearMediaModelPricingCache(): void {
  cache = null
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * 读取当前生效的媒体计价表。键:原始 model_id 小写 + 最后一段(兼容 `provider/model` 写法)。
 * 查询失败/测试桩无 dbRead.select 时返回空表,让目录继续可用。
 */
export async function loadMediaModelPricingMap(
  force = false,
): Promise<Map<string, MediaModelPricing>> {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.map
  if (loading) return loading

  loading = (async () => {
    const selectFace = (dbRead as unknown as { select?: unknown }).select
    if (typeof selectFace !== 'function') return new Map<string, MediaModelPricing>()
    try {
      const rows = await dbRead
        .select({
          id: aiPricing.id,
          modelId: aiPricing.modelId,
          billingMode: aiPricing.billingMode,
          perUnitPrice: aiPricing.perUnitPrice,
          costUnitPrice: aiPricing.costUnitPrice,
          costSource: aiPricing.costSource,
          costEvidenceRef: aiPricing.costEvidenceRef,
          costVerifiedAt: aiPricing.costVerifiedAt,
          videoUnit: aiPricing.videoUnit,
        })
        .from(aiPricing)
        .where(
          sql`${aiPricing.billingMode} IN ('per_image', 'per_video', 'per_call')
            AND ${aiPricing.effectiveAt} <= now()
            AND (${aiPricing.expiresAt} IS NULL OR ${aiPricing.expiresAt} > now())
            AND ${aiPricing.perUnitPrice} > 0`,
        )
        .orderBy(desc(aiPricing.effectiveAt))
      const map = new Map<string, MediaModelPricing>()
      for (const row of rows) {
        const mode = row.billingMode
        if (mode !== 'per_image' && mode !== 'per_video' && mode !== 'per_call') continue
        const price = Number(row.perUnitPrice)
        if (!Number.isFinite(price) || price <= 0) continue
        const key = normalizeKey(row.modelId)
        if (!key) continue
        const cost = row.costUnitPrice === null ? null : Number(row.costUnitPrice)
        const pricing: MediaModelPricing = {
          id: row.id,
          billingMode: mode,
          perUnitPrice: price,
          videoUnit: mode === 'per_video' ? (row.videoUnit === 'second' ? 'second' : 'call') : null,
          costUnitPrice:
            typeof cost === 'number' && Number.isFinite(cost) && cost > 0 ? cost : null,
          costSource: row.costSource ?? 'unverified',
          costEvidenceRef: row.costEvidenceRef ?? null,
          costVerifiedAt: row.costVerifiedAt ?? null,
        }
        // 同名模型可同时存在多种计费模式(如可灵 v3 图片按张 + 视频按秒):
        // 复合键保留每种模式的真实单价/成本,普通键继续给只按模型展示的调用方兜底。
        const compound = `${key}|${mode}`
        if (!map.has(compound)) map.set(compound, pricing)
        if (!map.has(key)) map.set(key, pricing)
      }
      return map
    } catch {
      return new Map<string, MediaModelPricing>()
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
 * 按模型 id 命中媒体计价行;依次试完整 id 与最后一段裸名。
 * 传入 billingMode 时只认同模式的行,避免同名模型不同计费模式拿错成本/单价。
 */
export function lookupMediaModelPricing(
  map: ReadonlyMap<string, MediaModelPricing> | undefined,
  modelId: string | undefined | null,
  billingMode?: MediaBillingMode | null,
): MediaModelPricing | undefined {
  if (!map || !modelId) return undefined
  const normalized = normalizeKey(modelId)
  if (!normalized) return undefined
  const lastSegment = normalized.split('/').pop()
  const exactKeys = [normalized, ...(lastSegment ? [lastSegment] : [])]
  if (billingMode) {
    for (const base of exactKeys) {
      const hit = map.get(`${base}|${billingMode}`)
      if (hit) return hit
    }
    // 兼容直接按模型 id 构造的旧映射:仅当模式一致才采用,绝不拿错模式的价格。
    for (const base of exactKeys) {
      const hit = map.get(base)
      if (hit && hit.billingMode === billingMode) return hit
    }
    return undefined
  }
  for (const key of exactKeys) {
    const hit = map.get(key)
    if (hit) return hit
  }
  return undefined
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
