/**
 * 官方价别名归一匹配巡检（2026-12-27 立）。
 *
 * 单一职责：把模型清单逐条跑既有官方牌价/专用计费目录的归一匹配，输出状态分布与
 * 「待核实」清单（附官方目录候选型号供人工确认归类），不修改任何计费公式或目录。
 * 新上架同步任务与人工巡检脚本共用本模块，避免各写一套匹配口径。
 */
import {
  OFFICIAL_PRICE_STATUSES,
  type OfficialPriceStatus,
} from '@ihui/shared/constants/official-price-status'
import {
  listOfficialListPriceModelIds,
  lookupOfficialListPrice,
  officialListLookupKey,
} from './official-list-price.js'
import {
  listOfficialSpecializedPriceModelIds,
  lookupOfficialSpecializedPrice,
} from './official-specialized-price.js'
import { resolveOfficialPriceStatus } from './official-price-status.js'

export interface OfficialPriceAuditInput {
  modelId: string
  providerCode?: string | null
  billingMode?: string | null
}

export interface OfficialPriceAuditPendingItem {
  modelId: string
  providerCode: string | null
  billingMode: string | null
  normalizedKey: string
  suggestedOfficialModels: string[]
}

export interface OfficialPriceAuditResult {
  total: number
  matchedList: number
  matchedSpecialized: number
  matchedByNormalization: number
  pendingCount: number
  statusCounts: Record<OfficialPriceStatus, number>
  pending: OfficialPriceAuditPendingItem[]
}

function normalizeForSimilarity(value: string): string {
  return officialListLookupKey(value).replace(/[^a-z0-9]+/g, '')
}

function bigrams(value: string): Set<string> {
  if (value.length < 2) return new Set(value ? [value] : [])
  const out = new Set<string>()
  for (let i = 0; i < value.length - 1; i++) out.add(value.slice(i, i + 2))
  return out
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0
  if (a === b) return 1
  const left = bigrams(a)
  const right = bigrams(b)
  if (left.size === 0 || right.size === 0) return 0
  let overlap = 0
  for (const item of left) if (right.has(item)) overlap += 1
  return (overlap * 2) / (left.size + right.size)
}

const OFFICIAL_CANDIDATE_KEYS = [
  ...new Set([...listOfficialListPriceModelIds(), ...listOfficialSpecializedPriceModelIds()]),
].map((id) => ({ id, normalized: normalizeForSimilarity(id) }))

const SIMILARITY_THRESHOLD = 0.45

function suggestOfficialModels(modelId: string): string[] {
  const target = normalizeForSimilarity(modelId)
  if (!target) return []
  const scored = OFFICIAL_CANDIDATE_KEYS.map((candidate) => ({
    id: candidate.id,
    score: similarity(target, candidate.normalized),
  }))
    .filter((item) => item.score >= SIMILARITY_THRESHOLD)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  return scored.slice(0, 3).map((item) => item.id)
}

/** 巡检模型清单的官方价匹配覆盖情况；未命中且无明确排除原因的归入待核实。 */
export function auditOfficialPriceMatches(
  models: OfficialPriceAuditInput[],
): OfficialPriceAuditResult {
  const statusCounts = Object.fromEntries(
    OFFICIAL_PRICE_STATUSES.map((status) => [status, 0]),
  ) as Record<OfficialPriceStatus, number>
  let matchedList = 0
  let matchedSpecialized = 0
  let matchedByNormalization = 0
  const pending: OfficialPriceAuditPendingItem[] = []

  for (const model of models) {
    const modelId = (model.modelId ?? '').trim()
    if (!modelId) continue
    const providerCode = model.providerCode ?? null
    const billingMode = model.billingMode ?? null
    const listQuote = lookupOfficialListPrice(modelId)
    const specializedQuote = lookupOfficialSpecializedPrice(modelId)
    if (listQuote) matchedList += 1
    if (specializedQuote) matchedSpecialized += 1
    const normalizedKey = officialListLookupKey(modelId)
    if ((listQuote || specializedQuote) && normalizedKey !== modelId.toLowerCase()) {
      matchedByNormalization += 1
    }
    let status = resolveOfficialPriceStatus({
      modelId,
      providerCode,
      billingMode,
      verified: listQuote !== null,
    })
    if (status === 'pending_verification' && specializedQuote) status = 'specialized_capability'
    statusCounts[status] += 1
    if (status === 'pending_verification' && !listQuote && !specializedQuote) {
      pending.push({
        modelId,
        providerCode,
        billingMode,
        normalizedKey,
        suggestedOfficialModels: suggestOfficialModels(modelId),
      })
    }
  }

  pending.sort((a, b) => a.modelId.localeCompare(b.modelId))
  return {
    total: models.length,
    matchedList,
    matchedSpecialized,
    matchedByNormalization,
    pendingCount: pending.length,
    statusCounts,
    pending,
  }
}

/** 生成可读巡检摘要（命令行与日志共用）。 */
export function formatOfficialPriceAuditSummary(result: OfficialPriceAuditResult): string {
  const statusLine = OFFICIAL_PRICE_STATUSES.map(
    (status) => `${status}=${result.statusCounts[status]}`,
  ).join(' ')
  return [
    `官方价匹配巡检：共 ${result.total} 个模型`,
    `文本官方牌价命中 ${result.matchedList} 个，专用计费官方价命中 ${result.matchedSpecialized} 个，经别名归一行 ${result.matchedByNormalization} 个`,
    `状态分布：${statusLine}`,
    `待核实 ${result.pendingCount} 个`,
  ].join('\n')
}
