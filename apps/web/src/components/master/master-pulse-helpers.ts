// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏的纯展示辅助（2026-12-18 从 MasterPulseRail.tsx 拆出）。
 */

import { ACTIVE_RUN_STATUSES, agentDisplayName } from '@ihui/shared'
import { formatMonthDayTime } from '@/lib/format'

type PulseT = (key: string, values?: Record<string, string | number>) => string

export const ACTIVE: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

/** 运行账本「24 小时内失败」的唯一判据：状态条、动态栏与活动明细共用（Y1-Q2-03）。 */
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000

export function isActiveRunStatus(status: string): boolean {
  return ACTIVE.has(status)
}

export function isRecentFailedRun(
  run: { status: string; createdAt?: string | null },
  now = Date.now(),
): boolean {
  if (run.status !== 'failed') return false
  const at = run.createdAt ? new Date(run.createdAt).getTime() : now
  return Number.isNaN(at) || at >= now - FAILED_WINDOW_MS
}

/** 复盘入口递给总管的那句话：明确要数字、要归因、要可执行建议，不许编。 */
export const DIGEST_PROMPT =
  '复盘一下最近七天的运行：用 run_summary 取真实数字，先说成功率与一共几件，再把失败的活逐件讲清楚错在哪、原因归成哪几类，最后给最多三条能当场执行的建议。数字取不到就直说取不到，不要编。'

export const timeText = formatMonthDayTime

/**
 * 「已经跑了多久」（2026-12-13 补）。
 *
 * 在跑条要给的是进行时的手感：秒级不说废话，超过一分钟按分钟，
 * 超过一小时带分钟，跨天只说天 —— 不摆一串 00:03:27 让人自己做减法。
 * 时刻解析不出来就返回空串，宁可少一段也不显示 NaN。
 */
export function elapsedText(from: string | null | undefined, t: PulseT): string {
  if (!from) return ''
  const start = new Date(from).getTime()
  if (Number.isNaN(start)) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000))
  if (seconds < 60) return t('elapsedSec', { seconds })
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('elapsedMin', { minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('elapsedHour', { hours, minutes: minutes % 60 })
  return t('elapsedDay', { days: Math.floor(hours / 24) })
}

export function statusText(status: string, t: PulseT): string {
  if (ACTIVE.has(status)) return t('statusRunning')
  if (status === 'succeeded') return t('statusSucceeded')
  if (status === 'failed') return t('statusFailed')
  if (status === 'canceled') return t('statusCanceled')
  if (status === 'paused') return t('statusPaused')
  return status
}

/**
 * 运行卡上的执行者名（2026-12-13）。
 * 老 run 的 definitionName 是 `meeting-minutes-assistant` 这类机器名，直接渲染会让
 * 中文界面冒英文；服务端已按 definition_id 补了 definitionDisplayName，优先用它。
 * 取不到中文名时交给 agentLabel：它宁可显示「执行者」也不把机器名丢给用户。
 */
export function runAgentLabel(
  run: {
    definitionName: string
    definitionDisplayName: string | null
  },
  t: PulseT,
): string {
  const shown = run.definitionDisplayName?.trim() ?? ''
  if (shown) return (shown.split(/[:：]/)[0] ?? shown).trim() || shown
  return agentDisplayName(run.definitionName, t('executor'))
}