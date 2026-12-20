import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { parseNumeric } from './text-utils'

/** 斩杀线横轴价格口径：输入价 / 输出价 / 混合估算（输入 3 : 输出 1）。 */
export type LeaderboardPriceMetric = 'input' | 'output' | 'blend'

export interface LeaderboardFrontierPoint {
  entry: LeaderboardEntry
  price: number
  score: number
}

export interface LeaderboardFrontierResult {
  /** 按价格升序、同价高分在前排列的全部有效点。 */
  points: LeaderboardFrontierPoint[]
  /** 斩杀线：价格递增过程中评分不断创新高的模型。 */
  frontier: LeaderboardFrontierPoint[]
  /** 线下模型 → 压制它的斩杀线模型（更便宜/同价且分数更高）。 */
  dominatedBy: Map<string, LeaderboardFrontierPoint>
}

export function leaderboardPriceOf(
  entry: Pick<LeaderboardEntry, 'inputPrice' | 'outputPrice'>,
  metric: LeaderboardPriceMetric,
): number | null {
  const input = parseNumeric(entry.inputPrice)
  const output = parseNumeric(entry.outputPrice)
  if (metric === 'input') return input !== null && input > 0 ? input : null
  if (metric === 'output') return output !== null && output > 0 ? output : null
  if (input === null || output === null || input <= 0 || output <= 0) return null
  return Math.round((input * 0.75 + output * 0.25) * 100) / 100
}

/** 构造性价比斩杀线：价格越低越好、评分越高越好，只保留帕累托前沿上的模型。 */
export function buildLeaderboardFrontier(
  entries: readonly LeaderboardEntry[],
  metric: LeaderboardPriceMetric,
): LeaderboardFrontierResult {
  const points: LeaderboardFrontierPoint[] = []
  for (const entry of entries) {
    const price = leaderboardPriceOf(entry, metric)
    const score = entry.arenaScore
    if (price === null || score === null || !Number.isFinite(score)) continue
    points.push({ entry, price, score })
  }
  points.sort((a, b) => a.price - b.price || b.score - a.score)

  const frontier: LeaderboardFrontierPoint[] = []
  const dominatedBy = new Map<string, LeaderboardFrontierPoint>()
  let best: LeaderboardFrontierPoint | null = null
  for (const point of points) {
    if (!best || point.score > best.score) {
      frontier.push(point)
      best = point
    } else if (point.score === best.score && point.price === best.price) {
      // 同价同分的并列模型一起留在斩杀线上（两者都不被另一方压制）。
      frontier.push(point)
    } else {
      dominatedBy.set(point.entry.id, best)
    }
  }
  return { points, frontier, dominatedBy }
}

const NICE_PRICE_TICKS = [
  0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000,
] as const

/** 从对数价位里挑选可读的刻度：最多 6 个，覆盖最小到最大价位。 */
export function pickFrontierPriceTicks(minPrice: number, maxPrice: number): number[] {
  if (!(minPrice > 0) || !(maxPrice >= minPrice)) return []
  const within = NICE_PRICE_TICKS.filter(
    (value) => value >= minPrice * 0.999 && value <= maxPrice * 1.001,
  )
  if (within.length <= 6) {
    if (within.length >= 2) return [...within]
    return minPrice === maxPrice ? [minPrice] : [minPrice, maxPrice]
  }
  const picked: number[] = []
  for (let i = 0; i < 6; i += 1) {
    const value = within[Math.round((i * (within.length - 1)) / 5)]!
    if (picked[picked.length - 1] !== value) picked.push(value)
  }
  return picked
}

/** 对数价格轴：把 0.05~50 美元这类跨数量级价差压进可读的坐标范围。 */
export function frontierX(
  price: number,
  minPrice: number,
  maxPrice: number,
  left: number,
  width: number,
): number {
  if (maxPrice <= minPrice) return left + width / 2
  const lo = Math.log10(Math.max(minPrice, 0.0001))
  const hi = Math.log10(Math.max(maxPrice, Math.pow(10, lo + 0.01)))
  const ratio = (Math.log10(Math.max(price, 0.0001)) - lo) / (hi - lo)
  return left + Math.min(1, Math.max(0, ratio)) * width
}
