// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型成本来源判定单一真相源（2026-12-27 立）。
 *
 * 红线：
 * 1. 官方指导价不是采购成本；只有带凭证的「真实采购账单 / 号池套餐折算」计入真实成本。
 * 2. 售价倒推、官方参考、历史未核验都只是参考，不进入真实毛利。
 * 3. 同模型多条启用配置行共同参与成本汇总时取最低可信口径，任何一行不可信则整体不算真实成本。
 */
import type { ModelCostSource } from '@ihui/shared/constants/model-cost-source'
import {
  isVerifiedModelCostSource,
  normalizeModelCostSource,
} from '@ihui/shared/constants/model-cost-source'

export interface ModelCostEvidenceRow {
  costSource?: string | null
  costEvidenceRef?: string | null
  costVerifiedAt?: Date | string | null
}

export interface ModelConfigCostSourceRow extends ModelCostEvidenceRow {
  enabled?: boolean | null
  costInputPricePer1k?: number | string | null
  costOutputPricePer1k?: number | string | null
}

export interface MediaCostSourceRow extends ModelCostEvidenceRow {
  costUnitPrice?: number | string | null
}

function finiteNonNegative(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** 成本证据最长有效期：超过即自动降级为未核验，禁止长期拿旧证据冒充当前真实成本。 */
export const COST_EVIDENCE_TTL_DAYS = 30

/** 核验时间是否在有效期内（缺失/非法/过期都返回 false）。 */
export function isCostEvidenceFresh(
  verifiedAt: Date | string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (verifiedAt === null || verifiedAt === undefined) return false
  const verifiedMs = new Date(verifiedAt).getTime()
  return Number.isFinite(verifiedMs) && nowMs - verifiedMs <= COST_EVIDENCE_TTL_DAYS * 86_400_000
}

/** 已登记的来源还必须具备凭证与有效期内核验时间，缺一或过期一律退回历史未核验。 */
export function effectiveRowCostSource(
  row: ModelCostEvidenceRow | null | undefined,
  nowMs: number = Date.now(),
): ModelCostSource {
  const source = normalizeModelCostSource(row?.costSource)
  if (!isVerifiedModelCostSource(source)) return source
  const hasEvidence =
    typeof row?.costEvidenceRef === 'string' && row.costEvidenceRef.trim().length > 0
  if (!hasEvidence || !isCostEvidenceFresh(row?.costVerifiedAt, nowMs)) return 'unverified'
  return source
}

/** 媒体计价行成本来源（按张/按次/按视频）。 */
export function resolveMediaCostSource(
  hit: MediaCostSourceRow | null | undefined,
): ModelCostSource {
  const cost = finiteNonNegative(hit?.costUnitPrice)
  if (cost === null) return 'missing'
  const source = effectiveRowCostSource(hit)
  // 已核验的免费额度/订阅覆盖媒体模型允许零成本；未核验零价仍按缺价处理。
  if (cost <= 0 && !isVerifiedModelCostSource(source)) return 'missing'
  return source
}

/** 同模型配置组的聚合成本来源：与 selectModelConfigRow 的成本汇总范围保持一致（启用行优先）。 */
export function resolveConfigGroupCostSource(
  rows: ReadonlyArray<ModelConfigCostSourceRow>,
): ModelCostSource {
  if (rows.length === 0) return 'missing'
  const eligible = rows.filter((row) => row.enabled !== false)
  const pool = eligible.length > 0 ? eligible : [...rows]
  const contributing = pool.filter((row) => {
    const input = finiteNonNegative(row.costInputPricePer1k)
    const output = finiteNonNegative(row.costOutputPricePer1k)
    if (input === null || output === null) return false
    if (input > 0 || output > 0) return true
    // 明确零成本的已核验来源（免费额度/订阅覆盖）同样参与汇总，否则会被误判为未配置成本
    return isVerifiedModelCostSource(effectiveRowCostSource(row))
  })
  if (contributing.length === 0) return 'missing'
  const sources = [...new Set(contributing.map((row) => effectiveRowCostSource(row)))]
  if (sources.length === 1) return sources[0]!
  const allVerified = sources.every((source) => isVerifiedModelCostSource(source))
  if (allVerified) {
    if (sources.every((source) => source === 'free_quota')) return 'free_quota'
    if (sources.includes('verified_purchase')) return 'verified_purchase'
    if (sources.includes('account_pool_package')) return 'account_pool_package'
    return sources[0]!
  }
  // 只要有一行不可信且混入其他来源，整体按未核验处理，绝不让真实成本被估算值污染。
  return 'unverified'
}

/** 数值是否恰好等于「售价 ÷ 3」——只用于提示疑似倒推，不能据此直接认定来源。 */
export function looksLikeSaleDerivedCost(args: {
  costInput?: number | string | null
  costOutput?: number | string | null
  priceInput?: number | string | null
  priceOutput?: number | string | null
}): boolean {
  const cIn = finiteNonNegative(args.costInput)
  const cOut = finiteNonNegative(args.costOutput)
  const pIn = finiteNonNegative(args.priceInput)
  const pOut = finiteNonNegative(args.priceOutput)
  if (cIn === null || cOut === null || pIn === null || pOut === null) return false
  if (cIn + cOut <= 0) return false
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 0.005)
  return near(cIn, pIn / 3) && near(cOut, pOut / 3)
}

/**
 * 存量成本没有来源凭证且数值恰好等于售价÷3时，仅作为「疑似倒推」提示；
 * 若已登记为真实来源（且凭证齐全），以登记为准。
 */
export function describeCostSourceHint(args: {
  source: ModelCostSource
  costInput?: number | string | null
  costOutput?: number | string | null
  priceInput?: number | string | null
  priceOutput?: number | string | null
}): string | null {
  if (args.source === 'unverified' && looksLikeSaleDerivedCost(args)) {
    return '历史数值等于售价÷3，疑似按售价倒推，待凭证核验'
  }
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
