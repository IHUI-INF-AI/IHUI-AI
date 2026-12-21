// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 信源自适应抓取频率 2.0（对标 AIHOT 按近 7 天产出调频）。
 *
 * 口径：
 * - 普通编辑信源：近 7 天产出越多抓得越勤，常规最短 15 分钟、最长 60 分钟；
 *   网页列表抓取成本更高，最短 30 分钟；没有产出也保持 60 分钟检查，不降到 180 分钟。
 * - 仅作热度信号的信源（hot_signal）：最短 60 分钟、最长 180 分钟，避免高频空抓。
 * - 抓取失败：固定 60 分钟后重试，失败标记由采集服务保留。
 * - 缺少 7 日统计时回退单轮新增量（旧调用方兼容）。
 */

import type { NewsEngineParticipationMode, NewsEngineSourceKind } from './engine'

export const NEWS_ADAPTIVE_WINDOW_DAYS = 7
export const NEWS_ADAPTIVE_HIGH_PRODUCTION = 14
export const NEWS_ADAPTIVE_STEADY_PRODUCTION = 4

export type NewsAdaptiveFetchBucket = 'failed' | 'high' | 'steady' | 'low' | 'quiet' | 'hot'

export interface NewsAdaptiveFetchInput {
  kind?: NewsEngineSourceKind
  participationMode?: NewsEngineParticipationMode
  fetchFailed?: boolean
  inserted?: number
  articles7d?: number
  activeDays7d?: number
}

export interface NewsAdaptiveFetchDecision {
  intervalMinutes: number
  bucket: NewsAdaptiveFetchBucket
  reason: string
  windowDays: number
  minMinutes: number
  maxMinutes: number
}

function nonNegativeInt(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

/** 计算单个信源的建议抓取间隔与可解释原因，供调度器与来源视图共用。 */
export function computeNewsAdaptiveFetchDecision(
  input: NewsAdaptiveFetchInput,
): NewsAdaptiveFetchDecision {
  const kind = input.kind ?? 'rss'
  const participationMode =
    input.participationMode ?? (kind === 'x_search' ? 'hot_signal' : 'editorial')
  const windowDays = NEWS_ADAPTIVE_WINDOW_DAYS

  if (input.fetchFailed) {
    return {
      intervalMinutes: 60,
      bucket: 'failed',
      reason: '最近一次抓取失败，按 60 分钟重试并保留失败标记',
      windowDays,
      minMinutes: 60,
      maxMinutes: 60,
    }
  }

  if (participationMode === 'hot_signal') {
    const count = input.articles7d !== undefined ? nonNegativeInt(input.articles7d) : nonNegativeInt(input.inserted)
    const intervalMinutes = count >= 4 ? 60 : count >= 1 ? 120 : 180
    const reason =
      count >= 4
        ? `近 7 天产出 ${count} 条热度信号，按 60 分钟抓取`
        : count >= 1
          ? `近 7 天产出 ${count} 条热度信号，按 120 分钟抓取`
          : '近 7 天没有热度信号产出，保持 180 分钟低频检查'
    return { intervalMinutes, bucket: 'hot', reason, windowDays, minMinutes: 60, maxMinutes: 180 }
  }

  const minMinutes = kind === 'web_list' ? 30 : 15
  const maxMinutes = 60

  if (input.articles7d !== undefined) {
    const count = nonNegativeInt(input.articles7d)
    const activeDays = Math.min(windowDays, nonNegativeInt(input.activeDays7d))
    if (count >= NEWS_ADAPTIVE_HIGH_PRODUCTION || (count >= 10 && activeDays >= 5)) {
      return {
        intervalMinutes: minMinutes,
        bucket: 'high',
        reason: `近 7 天产出 ${count} 篇、覆盖 ${activeDays} 个产出日，属于高频信源，抓取间隔缩短到 ${minMinutes} 分钟`,
        windowDays,
        minMinutes,
        maxMinutes,
      }
    }
    if (count >= NEWS_ADAPTIVE_STEADY_PRODUCTION) {
      return {
        intervalMinutes: 30,
        bucket: 'steady',
        reason: `近 7 天产出 ${count} 篇、覆盖 ${activeDays} 个产出日，按稳定节奏每 30 分钟抓取`,
        windowDays,
        minMinutes,
        maxMinutes,
      }
    }
    return {
      intervalMinutes: 60,
      bucket: count === 0 ? 'quiet' : 'low',
      reason:
        count === 0
          ? '近 7 天没有新增产出，保持 60 分钟检查一次'
          : `近 7 天仅产出 ${count} 篇、覆盖 ${activeDays} 个产出日，保持 60 分钟检查一次`,
      windowDays,
      minMinutes,
      maxMinutes,
    }
  }

  const inserted = nonNegativeInt(input.inserted)
  const intervalMinutes = inserted >= 5 ? minMinutes : inserted >= 2 ? 30 : 60
  return {
    intervalMinutes,
    bucket: inserted >= 5 ? 'high' : inserted >= 2 ? 'steady' : inserted === 0 ? 'quiet' : 'low',
    reason: `本轮新增 ${inserted} 篇，按 ${intervalMinutes} 分钟抓取`,
    windowDays,
    minMinutes,
    maxMinutes,
  }
}

/** 兼容旧调用：只需要间隔分钟数时使用。 */
export function computeAdaptiveFetchIntervalMinutes(input: NewsAdaptiveFetchInput): number {
  return computeNewsAdaptiveFetchDecision(input).intervalMinutes
}
