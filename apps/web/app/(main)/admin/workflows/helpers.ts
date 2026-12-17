// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { listWorkflows } from '@ihui/api-client'
import type { TriggerType, WfStatus, WorkflowItem, WorkflowForm } from './types'

export async function fetchWorkflows(): Promise<WorkflowItem[]> {
  const r = await listWorkflows()
  if (!r.success) throw new Error(r.error)
  return r.data?.list ?? []
}

export const STATUS_BADGE: Record<WfStatus, { cls: string; dot: string }> = {
  active: {
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
    dot: 'bg-emerald-500',
  },
  draft: { cls: 'bg-muted text-muted-foreground', dot: 'bg-muted-foreground' },
  archived: { cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500', dot: 'bg-amber-500' },
}

export const TRIGGER_BADGE: Record<TriggerType, string> = {
  manual: 'bg-muted text-muted-foreground',
  schedule: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  event: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  webhook: 'bg-primary/10 text-primary',
}

export const TRIGGER_OPTIONS: TriggerType[] = ['manual', 'schedule', 'event', 'webhook']

/** i18n 静态映射表 — 用于消除 `t(`trigger_${var}`)` / `t(`status_${var}`)` 动态拼接 */
export const TRIGGER_KEY: Record<TriggerType, string> = {
  manual: 'trigger_manual',
  schedule: 'trigger_schedule',
  event: 'trigger_event',
  webhook: 'trigger_webhook',
}

export const STATUS_KEY: Record<WfStatus, string> = {
  active: 'status_active',
  draft: 'status_draft',
  archived: 'status_archived',
}

export const selectClass =
  'h-9 w-full rounded-md border border-stroke-default bg-transparent px-3 py-1 text-sm shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

export const textareaClass =
  'w-full rounded-md border border-stroke-default bg-transparent px-3 py-2 text-sm shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

export const EMPTY_FORM: WorkflowForm = {
  name: '',
  description: '',
  triggerType: 'manual',
  stepsText: '',
}

export function stepName(s: unknown): string {
  return typeof s === 'object' && s !== null && 'name' in s
    ? String((s as { name: unknown }).name)
    : JSON.stringify(s)
}

export function stepsToText(steps?: unknown[]): string {
  if (!Array.isArray(steps)) return ''
  return steps.map(stepName).join('\n')
}

export function textToSteps(text: string): { name: string }[] {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name) => ({ name }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
