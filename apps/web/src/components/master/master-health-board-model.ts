// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { Activity, AlertTriangle, CircleCheck, CircleDashed } from 'lucide-react'

import type { HealthVerdict, MasterHealthRow } from '@/hooks/use-master-health'
import { cleanRunError } from './master-run-error'

/**
 * 四档的读法：色、词、图标三样都要对得上，不能只靠颜色区分（色弱用户读不到色差）。
 */
export const VERDICT_META: Record<
  HealthVerdict,
  { label: string; text: string; soft: string; icon: typeof CircleCheck }
> = {
  critical: {
    label: '需处置',
    text: 'text-master-red',
    soft: 'bg-master-red-soft',
    icon: AlertTriangle,
  },
  watch: { label: '留意', text: 'text-master-gold', soft: 'bg-master-gold-soft', icon: Activity },
  idle: {
    label: '未参战',
    text: 'text-master-ink-subtle',
    soft: 'bg-master-soft',
    icon: CircleDashed,
  },
  healthy: {
    label: '正常',
    text: 'text-master-green',
    soft: 'bg-master-green-soft',
    icon: CircleCheck,
  },
}

/** 平均耗时给人看的形态：不到 1 秒说毫秒，1 分钟内说秒，再往上说分。 */
export function durationText(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return `${Math.round(ms)} 毫秒`
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} 秒`
  return `${Math.round(ms / 60_000)} 分钟`
}

/** 递给总管的诊断话术：点明是哪一只、已经是什么结论，要求它去查而不是再报一遍数。 */
export function diagnosePrompt(row: MasterHealthRow, windowDays: number): string {
  const head = `「${row.displayName}」这个智能体最近 ${windowDays} 天跑了 ${row.total} 次，失败 ${row.failed} 次，当前结论是「${row.reason}」。`
  // 报错原文先清洗再递：不清洗的话模型读到的是 `…：True <一串内部编号>`，
  // 它会拿这串东西当线索去猜。展示与递话用同一条清洗口径。
  const cleaned = cleanRunError(row.lastErrorMessage)
  const tail = cleaned ? `它最近一次失败报的是：${cleaned.slice(0, 300)}。` : ''
  return `${head}${tail}请查清它为什么失败：用 run_summary 与它的运行记录核实数字，把失败原因归类，最后给最多两条能当场动手的改法。取不到数据就直说取不到，不要编。`
}
