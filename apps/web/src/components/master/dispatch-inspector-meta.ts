// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 派单实况的状态文案与标题工具（2026-12-10 O76 第十六刀），从抽屉原样抽出。 */
'use client'

import type { SubagentDispatch } from '@ihui/shared/subagents'
import { formatDateTimeFields } from '@/lib/format'

type DispatchT = (key: string, values?: Record<string, string | number>) => string

const STATUS_LABEL_KEYS: Record<string, string> = {
  pending: 'statusPending',
  running: 'statusRunning',
  completed: 'statusCompleted',
  failed: 'statusFailed',
  cancelled: 'statusCancelled',
  paused: 'statusPaused',
  queued: 'statusQueued',
  interrupted: 'statusInterrupted',
  preempted: 'statusPreempted',
  quota_exceeded: 'statusQuotaExceeded',
}

export const STATUS_STYLES: Record<string, string> = {
  running: 'bg-master-green-soft text-master-green',
  completed: 'bg-master-green-soft text-master-green',
  failed: 'bg-master-red-soft text-master-red',
  quota_exceeded: 'bg-master-red-soft text-master-red',
  paused: 'bg-master-orange-soft text-master-orange',
  preempted: 'bg-master-orange-soft text-master-orange',
}

export const STATUS_FALLBACK = 'bg-master-soft text-master-ink-muted'

export function timeText(iso?: string, locale = 'zh-CN'): string {
  return formatDateTimeFields(
    iso,
    { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' },
    { locale, empty: '' },
  )
}

export function dispatchTitle(dispatch: SubagentDispatch, t: DispatchT): string {
  const goal = dispatch.goal?.trim()
  return goal || t('dispatchFallbackTitle', { id: dispatch.id.slice(0, 8) })
}

export function dispatchStatusLabel(status: string, t: DispatchT): string {
  const key = STATUS_LABEL_KEYS[status]
  return key ? t(key) : status
}

export {
  STATUS_FALLBACK,
  STATUS_LABEL_KEYS,
  STATUS_STYLES,
  dispatchStatusLabel,
  dispatchTitle,
  timeText,
}