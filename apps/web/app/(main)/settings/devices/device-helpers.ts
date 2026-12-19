// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 设备管理页共享类型与格式化助手(2026-12-19 页面治理：自 page.tsx 拆出)
import type { DeviceDiffFileStatus } from '@ihui/types'
import type {
  DeviceRow,
  DeviceTaskRow,
} from '@ihui/api-client'

export interface ConversationRow {
  id: string
  title: string
}

/** 任务状态六档(与 RN 侧 DevicesScreen 的状态徽标同源同序;值面由 TASK_STATUS_CLASS 的
 *  Record 键穷举锁住,此数组只作类型源 ⇒ 直接写类型,不留"只用作类型"的值面) */
export type TaskStatus = 'queued' | 'claimed' | 'running' | 'completed' | 'failed' | 'expired'

/** 任务状态 → 徽标配色(queued/expired 灰、claimed 蓝、running 琥珀、completed 绿、failed 红) */
export const TASK_STATUS_CLASS: Record<TaskStatus, string> = {
  queued: 'bg-muted text-muted-foreground',
  claimed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  running: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  expired: 'bg-muted text-muted-foreground',
}

/** 任务状态 → i18n 字面量键(禁模板拼接 `t(\`devices.taskStatus_${status}\`)`) */
export const TASK_STATUS_KEY: Record<TaskStatus, string> = {
  queued: 'devices.taskStatus_queued',
  claimed: 'devices.taskStatus_claimed',
  running: 'devices.taskStatus_running',
  completed: 'devices.taskStatus_completed',
  failed: 'devices.taskStatus_failed',
  expired: 'devices.taskStatus_expired',
}

/** diff 文件状态 → i18n 字面量键(与 RN/小程序同三档,禁模板拼接) */
export const DIFF_STATUS_KEY: Record<DeviceDiffFileStatus, string> = {
  modified: 'devices.diffStatus_modified',
  added: 'devices.diffStatus_added',
  deleted: 'devices.diffStatus_deleted',
}

/**
 * 任务执行进度单行文案(G2)。执行端写的 `lastEvent` 是自然语言(如"读取 src/app.ts"),
 * 比裸阶段枚举对人有意义,故优先;没写时退回 `阶段 · 百分比 · 轮次`。
 */
export function describeTaskProgress(row: DeviceTaskRow): string {
  const p = row.progress
  if (!p) return '—'
  const last = p.lastEvent?.trim()
  if (last) return last
  const parts: string[] = [p.stage]
  if (typeof p.percent === 'number') parts.push(`${Math.round(p.percent)}%`)
  if (typeof p.iteration === 'number' && p.iteration > 0) parts.push(`#${p.iteration}`)
  return parts.join(' · ')
}

/** lastSeenAt → 相对时间文案(与 foldable-section 同阈值,词键收在本页 devices 命名空间) */
export function formatLastSeen(
  iso: string,
  t: (key: string, values?: Record<string, string | number>) => string,
): string {
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return '—'
  const diff = Date.now() - ms
  if (diff < 10_000) return t('devices.lastSeenJustNow')
  if (diff < 60_000) return t('devices.lastSeenSecondsAgo', { n: Math.floor(diff / 1000) })
  if (diff < 3_600_000) return t('devices.lastSeenMinutesAgo', { n: Math.floor(diff / 60_000) })
  if (diff < 86_400_000) return t('devices.lastSeenHoursAgo', { n: Math.floor(diff / 3_600_000) })
  return t('devices.lastSeenDaysAgo', { n: Math.floor(diff / 86_400_000) })
}

/** 能力描述(自由 jsonb)→ 摘要文本:优先 roles 数组,否则键名列表 */
export function formatCapabilities(caps: DeviceRow['capabilities']): string {
  if (!caps || typeof caps !== 'object') return ''
  const roles = (caps as Record<string, unknown>).roles
  if (Array.isArray(roles) && roles.length > 0) return roles.map(String).join(', ')
  const keys = Object.keys(caps)
  return keys.length > 0 ? keys.join(', ') : ''
}

/** 剩余秒数 → m:ss 倒计时文本 */
export function formatCountdown(secondsLeft: number): string {
  const s = Math.max(0, secondsLeft)
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
