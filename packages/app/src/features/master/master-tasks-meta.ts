// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」共享屏的状态色 / 时间 / 分组常量（2026-12-10 O76 第三十一刀），从屏内原样抽出。
 */
import {
  agentDisplayName,
  stripInternalIds,
  type MasterRunView,
  type MasterStatusTone,
} from '@ihui/shared'
import type { AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { resolveMasterT } from './master-i18n'

/**
 * 这条运行该署谁的名（2026-12-15）。
 *
 * 病灶：行里只读 `metadata.leadAgent`，它是英文 slug（或压根没写）时
 * `readableAgentName` 会回落到「一个已停用或已删除的智能体」—— 于是四条不同任务的
 * 署名一模一样，还撒谎说人家被删了；其实定义名 `researcher` 译出来就是「调研员」。
 * 顺序：先认 leadAgent，再认定义名（同一张共享角色表），两样都译不出才说「智能体」。
 */
export function runAgentName(run: MasterRunView, fallback: string): string {
  return (
    agentDisplayName(run.metadata?.leadAgent, '') ||
    agentDisplayName(run.definitionName, '') ||
    fallback
  )
}

export function toneColor(tk: AppThemeTokens, tone: MasterStatusTone): string {
  switch (tone) {
    case 'active':
      return tk.brandAccent.deep
    case 'success':
      return tk.success.deepText
    case 'warn':
      return tk.warning.amberText
    case 'danger':
      return tk.danger.deepText
    case 'muted':
      return tk.text.secondary
    case 'neutral':
    default:
      return tk.text.secondary
  }
}

/** 徽章底一律取中性/语义档,不再使用已退役的浅蓝档。 */
export function toneBg(tk: AppThemeTokens, tone: MasterStatusTone): string {
  switch (tone) {
    case 'active':
      return tk.surface.muted
    case 'success':
      return tk.success.light
    case 'warn':
      return tk.warning.amberLight
    case 'danger':
      return tk.danger.light
    case 'muted':
    case 'neutral':
    default:
      return tk.surface.muted
  }
}

/** 相对时间：只在有值时才显示，避免"未知"占位把卡片撑乱。 */
export function shortTime(iso: string | null | undefined, _locale: string, t?: TFunction): string {
  if (!iso) return ''
  const tr = resolveMasterT(t)
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const diffMs = Date.now() - at.getTime()
  const min = Math.floor(diffMs / 60000)
  if (min < 1) return tr('master.tasksMeta.justNow')
  if (min < 60) return tr('master.tasksMeta.minutesAgo', { count: min })
  const hour = Math.floor(min / 60)
  if (hour < 24) return tr('master.tasksMeta.hoursAgo', { count: hour })
  const day = Math.floor(hour / 24)
  if (day < 30) return tr('master.tasksMeta.daysAgo', { count: day })
  return at.toLocaleDateString()
}

export function fmtDuration(ms: number | undefined, _locale: string, t?: TFunction): string {
  if (!ms || ms < 0) return ''
  const tr = resolveMasterT(t)
  if (ms < 1000) return tr('master.tasksMeta.milliseconds', { count: ms })
  const sec = Math.round(ms / 1000)
  if (sec < 60) return tr('master.tasksMeta.seconds', { count: sec })
  const min = Math.floor(sec / 60)
  const rest = sec % 60
  return tr('master.tasksMeta.minutesSeconds', { minutes: min, seconds: rest })
}

export const RUNNING = new Set(['queued', 'running', 'paused'])
export const BLOCKED = 'blocked'
export const ENDED_OTHER = new Set(['canceled', 'timeout'])

/** 任务标题：目标首行、截到 42 字，超出用省略号；短目标原样。 */
export function taskTitle(goal: string, definitionName: string): string {
  const text = stripInternalIds(goal || definitionName || '').trim()
  const firstLine = text.split(/\r?\n/)[0] ?? ''
  if (firstLine.length <= 42) return firstLine
  return `${firstLine.slice(0, 41)}…`
}
