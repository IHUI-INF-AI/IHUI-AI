// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 个人号池平台成本口径（2026-12-24 李总确认）：
 * - WorkBuddy / Trae：按真实采购价记账 —— 5 元购买一个账号含 2000 积分，
 *   即 0.25 分/积分（500 分 / 2000 积分）；签到赠送积分实际采购成本为 0，
 *   但账号池无法逐笔区分消耗来源，统一按 0.25 分/积分保守上限记账，不虚增利润。
 * - Qoder：由自有订阅覆盖，按 0 成本记账；用户侧 credits 收费口径不变。
 *
 * 上游 WorkBuddy/Trae 的 points_multiplier 即每千 token 消耗的官方积分，
 * 个人号池成本 = token 数 / 1000 × points_multiplier × 0.25 分/积分。
 */
import { and, eq, sql } from 'drizzle-orm'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { dbRead } from '../db/index.js'
import { candidateModelIds } from './llm-points-pricing.js'

/** 5 元 / 2000 积分 = 0.25 分/积分。 */
export const PERSONAL_POOL_CREDIT_COST_CENTS = 0.25

export type PersonalPoolProvider = 'workbuddy' | 'trae' | 'qoder'

const MULTIPLIER_CACHE_TTL_MS = 60_000
const multiplierCache = new Map<string, { value: number | null; expiresAt: number }>()

export function clearPersonalPoolCostCache(): void {
  multiplierCache.clear()
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** 把 provider / 模型前缀归一为个人号池平台；非个人号池返回 null。 */
export function normalizePersonalPoolProvider(
  provider?: string | null,
): PersonalPoolProvider | null {
  const raw = (provider ?? '').trim().toLowerCase()
  if (!raw) return null
  const head = (raw.split('/')[0] ?? '').replace(/_relay$/, '')
  if (head === 'workbuddy' || head.startsWith('workbuddy_')) return 'workbuddy'
  if (head === 'trae' || head.startsWith('trae_')) return 'trae'
  if (head === 'qoder' || head.startsWith('qoder_')) return 'qoder'
  return null
}

/** 从 model 的 provider/ 前缀推断个人号池平台。 */
export function inferPersonalPoolProviderFromModel(
  model?: string | null,
): PersonalPoolProvider | null {
  const raw = (model ?? '').trim().toLowerCase()
  if (!raw.includes('/')) return null
  return normalizePersonalPoolProvider(raw.split('/')[0])
}

/** providerCode 优先，缺失时回退模型前缀。 */
export function resolvePersonalPoolProvider(
  provider?: string | null,
  model?: string | null,
): PersonalPoolProvider | null {
  return normalizePersonalPoolProvider(provider) ?? inferPersonalPoolProviderFromModel(model)
}

/**
 * 计算个人号池平台成本（分）。
 * - Qoder 恒为 0；
 * - WorkBuddy/Trae：上游返回 credits 时按 credits × 0.25；否则按 token × 上游积分倍率 / 1000 × 0.25；
 * - 上游积分倍率缺失时返回 null（成本未知，不伪造 0）。
 */
export function computePersonalPoolCostCents(args: {
  provider?: string | null
  promptTokens?: number
  completionTokens?: number
  upstreamCredits?: number
  upstreamMultiplier?: number | null
}): number | null {
  const provider = normalizePersonalPoolProvider(args.provider)
  if (!provider) return null
  if (provider === 'qoder') return 0
  const credits = Math.max(0, args.upstreamCredits ?? 0)
  if (credits > 0) return round6(credits * PERSONAL_POOL_CREDIT_COST_CENTS)
  if (args.upstreamMultiplier === null || args.upstreamMultiplier === undefined) return null
  const multiplier = Number(args.upstreamMultiplier)
  if (!Number.isFinite(multiplier) || multiplier < 0) return null
  const tokens = Math.max(0, args.promptTokens ?? 0) + Math.max(0, args.completionTokens ?? 0)
  return round6((tokens / 1000) * multiplier * PERSONAL_POOL_CREDIT_COST_CENTS)
}

/**
 * 个人号池每千 token 的保守采购成本（分/千 token，不区分输入/输出）。
 * WorkBuddy/Trae = points_multiplier × 0.25 分/积分；Qoder 订阅覆盖 = 0。
 * 非个人号池返回 null；倍率缺失返回 null（成本未知，不伪造成本 0）。
 */
export function personalPoolCostPer1kTokensCents(
  provider?: string | null,
  pointsMultiplier?: number | string | null,
): number | null {
  const normalized = normalizePersonalPoolProvider(provider)
  if (!normalized) return null
  if (normalized === 'qoder') return 0
  if (pointsMultiplier === null || pointsMultiplier === undefined) return null
  const n = Number(pointsMultiplier)
  if (!Number.isFinite(n) || n < 0) return null
  return round6(n * PERSONAL_POOL_CREDIT_COST_CENTS)
}

/** 读取指定平台模型的上游积分倍率（points_multiplier，官方积分/千 token）。 */
export async function getPersonalPoolUpstreamMultiplier(
  modelId: string,
  provider: PersonalPoolProvider,
): Promise<number | null> {
  const cacheKey = `${provider}:${modelId.trim().toLowerCase()}`
  const cached = multiplierCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  let value: number | null = null
  for (const candidate of candidateModelIds(modelId)) {
    try {
      const [row] = await dbRead
        .select({ pointsMultiplier: aiModelConfigModels.pointsMultiplier })
        .from(aiModelConfigModels)
        .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(
          and(
            eq(aiModelConfig.providerCode, provider),
            eq(aiModelConfigModels.enabled, true),
            sql`lower(${aiModelConfigModels.modelId}) = ${candidate.toLowerCase()}`,
          ),
        )
        .limit(1)
      if (row) {
        const n = Number(row.pointsMultiplier)
        value = Number.isFinite(n) && n >= 0 ? n : null
        break
      }
    } catch {
      // 查询失败按未知处理，不伪造成本 0。
      value = null
      break
    }
  }
  multiplierCache.set(cacheKey, {
    value,
    expiresAt: Date.now() + (value === null ? 30_000 : MULTIPLIER_CACHE_TTL_MS),
  })
  return value
}

/** 一步解析个人号池成本（供积分结算、AI 成本落账复用同一口径）。 */
export async function resolvePersonalPoolCost(args: {
  provider?: string | null
  modelId: string
  promptTokens: number
  completionTokens: number
  upstreamCredits?: number
}): Promise<{ provider: PersonalPoolProvider; costCents: number | null } | null> {
  const provider = resolvePersonalPoolProvider(args.provider, args.modelId)
  if (!provider) return null
  if (provider === 'qoder') return { provider, costCents: 0 }
  const multiplier = await getPersonalPoolUpstreamMultiplier(args.modelId, provider)
  return {
    provider,
    costCents: computePersonalPoolCostCents({
      provider,
      promptTokens: args.promptTokens,
      completionTokens: args.completionTokens,
      upstreamCredits: args.upstreamCredits,
      upstreamMultiplier: multiplier,
    }),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
