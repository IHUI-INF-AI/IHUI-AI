// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { Activity, AlertTriangle, CircleCheck, CircleDashed } from 'lucide-react'

import type { HealthVerdict, MasterHealthRow } from '@/hooks/use-master-health'
import { cleanRunError } from './master-run-error'

export type MasterHealthTranslator = (key: string, values?: Record<string, string | number>) => string

/**
 * 四档的读法：色、词、图标三样都要对得上，不能只靠颜色区分（色弱用户读不到色差）。
 */
export const VERDICT_META: Record<
  HealthVerdict,
  { labelKey: string; text: string; soft: string; icon: typeof CircleCheck }
> = {
  critical: {
    labelKey: 'verdictCritical',
    text: 'text-master-red',
    soft: 'bg-master-red-soft',
    icon: AlertTriangle,
  },
  watch: { labelKey: 'verdictWatch', text: 'text-master-gold', soft: 'bg-master-gold-soft', icon: Activity },
  idle: {
    labelKey: 'verdictIdle',
    text: 'text-master-ink-subtle',
    soft: 'bg-master-soft',
    icon: CircleDashed,
  },
  healthy: {
    labelKey: 'verdictHealthy',
    text: 'text-master-green',
    soft: 'bg-master-green-soft',
    icon: CircleCheck,
  },
}

/** 平均耗时给人看的形态：不到 1 秒说毫秒，1 分钟内说秒，再往上说分。 */
export function durationText(ms: number | null, t: MasterHealthTranslator): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return t('msValue', { value: Math.round(ms) })
  if (ms < 60_000) return t('secValue', { value: (ms / 1000).toFixed(ms < 10_000 ? 1 : 0) })
  return t('minValue', { value: Math.round(ms / 60_000) })
}

/** 递给总管的诊断话术：点明是哪一只、已经是什么结论，要求它去查而不是再报一遍数。 */
export function diagnosePrompt(row: MasterHealthRow, windowDays: number, t: MasterHealthTranslator): string {
  const head = t('diagHead', {
    name: row.displayName,
    days: windowDays,
    total: row.total,
    failed: row.failed,
    reason: row.reason,
  })
  // 报错原文先清洗再递：不清洗的话模型读到的是 `…：True <一串内部编号>`，
  // 它会拿这串东西当线索去猜。展示与递话用同一条清洗口径。
  const cleaned = cleanRunError(row.lastErrorMessage)
  const tail = cleaned ? t('diagTail', { error: cleaned.slice(0, 300) }) : ''
  return `${head}${tail}${t('diagAsk')}`
}