// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的状态摘要、默认欢迎语与时间格式（2026-12-10 O76 第三十二刀）。
 */
import { judgeMasterPulse, type MasterPulseCounts } from '@ihui/shared'
import type { MasterPulseMeta } from './use-master-pulse'
import { createDateFormatter } from '@ihui/shared/utils/date-format'
import type { TFunction } from '../../types'
import { resolveMasterT } from './master-i18n'

// color-literal-exempt: 删除类操作的专用红(比 danger 档更深更沉,三端历史一致);换 token 会与危险提示红糊在一起
export const AGENT_DELETE_COLOR = '#d9534f'

/**
 * 总管三态摘要（与 Web 侧栏、悬浮窗同一判据，说人话不甩数字堆）。
 *
 * 2026-12-17：状态文字不再放进页头右侧动作槽（会把居中标题挤偏），改由品牌主卡副标题承载。
 */
export function masterPulseSummary(pulse: MasterPulseCounts, t?: TFunction): string {
  const tr = resolveMasterT(t)
  const state = judgeMasterPulse(pulse)
  if (state === 'unknown') return tr('master.chrome.unsynced')
  if (state === 'quiet') return tr('master.chrome.idle')
  const parts: string[] = []
  if (pulse.active) parts.push(tr('master.chrome.active', { count: pulse.active }))
  if (pulse.pending) parts.push(tr('master.chrome.pending', { count: pulse.pending }))
  if (pulse.failed) parts.push(tr('master.chrome.failed', { count: pulse.failed }))
  return parts.join(' · ')
}

export type MasterPulseStatusTone = 'muted' | 'info' | 'success' | 'warning' | 'danger'

interface MasterPulseStatusView {
  text: string
  tone: MasterPulseStatusTone
}

function shortStatusReason(raw?: string | null): string {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim()
  return text.length > 36 ? `${text.slice(0, 36)}…` : text
}

/**
 * 总管状态行的唯一文案与色调口径（2026-12-17 立）：
 * 加载中、刷新中、全部成功、部分失败、全部失败分别说人话；失败时带原因并提示可点按重试。
 */
export function describeMasterPulseStatus(
  pulse: MasterPulseCounts & Partial<MasterPulseMeta>,
  t?: TFunction,
): MasterPulseStatusView {
  const tr = resolveMasterT(t)
  const phase = pulse.phase ?? 'ready'
  if (phase === 'loading') return { text: tr('master.chrome.loading'), tone: 'info' }
  if (pulse.refreshing) return { text: tr('master.chrome.refreshing'), tone: 'info' }
  if (phase === 'error') {
    const reason = shortStatusReason(pulse.errorText)
    return {
      text: reason
        ? tr('master.chrome.errorWithReason', { reason })
        : tr('master.chrome.errorUnavailable'),
      tone: 'danger',
    }
  }
  if (phase === 'partial') {
    const missingText =
      pulse.missing === 'runs'
        ? tr('master.chrome.missingRuns')
        : pulse.missing === 'pending'
          ? tr('master.chrome.missingPending')
          : tr('master.chrome.missingPartial')
    return { text: tr('master.chrome.partial', { missing: missingText }), tone: 'warning' }
  }
  const summary = masterPulseSummary(pulse, tr)
  if (summary === tr('master.chrome.unsynced')) {
    return { text: tr('master.chrome.unsyncedRetry'), tone: 'danger' }
  }
  const tone: MasterPulseStatusTone =
    (pulse.failed ?? 0) > 0
      ? 'danger'
      : (pulse.pending ?? 0) > 0
        ? 'warning'
        : (pulse.active ?? 0) > 0
          ? 'success'
          : 'muted'
  return { text: tr('master.chrome.statusPrefix', { summary }), tone }
}

const WELCOME_KEYS = [
  'master.chrome.welcome1',
  'master.chrome.welcome2',
  'master.chrome.welcome3',
] as const

export function defaultWelcomeLines(t?: TFunction): string[] {
  const tr = resolveMasterT(t)
  return WELCOME_KEYS.map((key) => tr(key))
}

/**
 * 会话时间:当天只给时:分,跨天给月/日。Intl 在小程序 iOS 上可能被裁,
 * 取不到就返回空串 —— 少一个时间戳不该让整行渲染失败。
 */
export function formatSessionTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const now = new Date()
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    return createDateFormatter('zh-CN', sameDay ? 'hourMinute24' : 'monthDay').format(date)
  } catch {
    return ''
  }
}