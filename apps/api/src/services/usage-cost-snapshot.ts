// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 消息级人民币成本快照(2026-12-05 立)。
 *
 * 为什么必须落快照:历史徽章原先把 `ai_pricing` 的**当前行**当历史价 —— 一旦调价,
 * 同一条老消息刷新后的费用会跟着变,看起来像账单被篡改。这里在消息落库那一刻用
 * `calculateCost` 命中的生效行算一次 CNY,写进 `usageDetail.costCny`,读侧优先用它;
 * 价目后续怎么改,老消息的费用都不再漂移。
 *
 * 边界:
 * - 只做展示快照,不改 `ai_cost_records` / 积分结算的两本账;
 * - 无有效价目、非 CNY、查询异常 ⇒ 原样返回,读侧继续走旧“当前价目”回退,
 *   绝不把“没查到价”写成 0 元账单;
 * - 已带 `costCny` 的旧消息不重算(BullMQ 重试/回放幂等)。
 */
import { calculateCost } from './pricing-service.js'

export interface UsageCostSnapshotFields {
  /** 人民币元,已按定价行算好;仅展示,不是平台采购成本 */
  costCny: number
  /** 命中的 ai_pricing.effectiveAt(ISO);用于审计这条消息按哪一版价目算的 */
  pricingEffectiveAt: string
  /** 快照来源标记,避免读侧把它误认成上游回传的美元成本 */
  costSource: 'ai_pricing'
}

const round6 = (v: number): number => Math.round(v * 1e6) / 1e6

/** 读 token 数:缺失/非法 → null(可与显式 0 区分),非负整数原样返回。 */
const readToken = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null
}

/**
 * 给 usageDetail 附加 CNY 快照。入参是 loose 对象,原样保留所有既有键。
 * 失败一律降级为“没有快照”,不阻塞消息落库。
 */
export async function attachUsageCostSnapshot<T extends object>(
  usage: T | undefined,
  fallbackModel?: string | null,
  at?: Date,
): Promise<(T & UsageCostSnapshotFields) | T | undefined> {
  if (!usage) return usage
  const raw = usage as Record<string, unknown>
  // 已有快照:重试/回放不重算,避免同一消息两次落库出现两个价。
  if (typeof raw.costCny === 'number' && Number.isFinite(raw.costCny)) return usage

  const model =
    (typeof raw.model === 'string' && raw.model.trim()) ||
    (typeof fallbackModel === 'string' && fallbackModel.trim()) ||
    ''
  const promptRaw = readToken(raw.promptTokens)
  const completionRaw = readToken(raw.completionTokens)
  const totalTokens = readToken(raw.totalTokens) ?? 0
  let promptTokens = promptRaw ?? 0
  let completionTokens = completionRaw ?? 0
  // 上游只回 total + 单边分项时,用 total 反推缺失的一边,避免输入/输出成本被少算。
  if (promptRaw === null && completionTokens > 0 && totalTokens > completionTokens) {
    promptTokens = totalTokens - completionTokens
  }
  if (completionRaw === null && promptTokens > 0 && totalTokens > promptTokens) {
    completionTokens = totalTokens - promptTokens
  }
  if (!model || (promptTokens === 0 && completionTokens === 0)) return usage

  try {
    const cost = await calculateCost({
      modelId: model,
      inputTokens: promptTokens,
      outputTokens: completionTokens,
      at,
    })
    // 无有效价目:calculateCost 的 0 元是“未定价”,不是“免费”,不得落快照。
    if (!cost.pricingEffectiveAt || cost.currency !== 'CNY') return usage
    const costCny = round6(cost.totalCost / 100)
    if (!Number.isFinite(costCny) || costCny < 0) return usage
    return Object.assign({}, usage, {
      costCny,
      pricingEffectiveAt: cost.pricingEffectiveAt.toISOString(),
      costSource: 'ai_pricing',
    }) as T & UsageCostSnapshotFields
  } catch {
    return usage
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
