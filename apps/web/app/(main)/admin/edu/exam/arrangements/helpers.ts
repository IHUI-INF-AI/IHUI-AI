// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { formatDateTimeLocalInput } from '@/lib/format'
import type { AForm, Arrangement } from './types'

export const PAGE_SIZE = 10

export const EMPTY: AForm = {
  paperId: '',
  title: '',
  startTime: '',
  endTime: '',
  location: '',
  invigilator: '',
  duration: '120',
  status: 'scheduled',
}

export const STATUS_MAP: Record<string, { labelKey: string; cls: string }> = {
  scheduled: { labelKey: 'statusScheduled', cls: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  ongoing: { labelKey: 'statusOngoing', cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500' },
  finished: { labelKey: 'statusFinished', cls: 'bg-muted text-muted-foreground' },
  cancelled: { labelKey: 'statusCancelled', cls: 'bg-red-500/10 text-red-600 dark:text-red-400' },
}

export function arrangementToForm(a: Arrangement): AForm {
  return {
    paperId: a.paperId,
    title: a.title ?? '',
    startTime: formatDateTimeLocalInput(a.startTime),
    endTime: formatDateTimeLocalInput(a.endTime),
    location: a.location ?? '',
    invigilator: a.invigilator ?? '',
    duration: String(a.duration ?? 120),
    status: a.status,
  }
}

/** 本地 datetime-local 值转为接口要求的 ISO 时间；留空或非法值返回 null。 */
export function toIsoDateOrNull(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}