import { scalarText } from './scalar-text.mjs'

export const DEFAULT_DIMENSION_LIMIT = 12

/**
 * 部署维度串归一:兼容数组、逗号与历史加号分隔,去空白、去重并限制数量。
 * deploy-decision 与 deploy-outcome-intake 必须共用同一口径。
 */
export function normalizeDimensionList(value, max = DEFAULT_DIMENSION_LIMIT) {
  const rawItems = Array.isArray(value) ? value : scalarText(value).split(/[,+]/)
  const out = []
  for (const raw of rawItems) {
    const dim = scalarText(raw)
    if (!dim || out.includes(dim)) continue
    out.push(dim)
    if (out.length >= max) break
  }
  return out
}
