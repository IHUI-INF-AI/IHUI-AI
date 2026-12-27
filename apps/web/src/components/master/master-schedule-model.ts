// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管待办弹窗的数据形态与文案翻译（2026-12-18 从 MasterScheduleDialog.tsx 拆出）。
 */

import { formatMonthDayTime } from '@/lib/format'
import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'

export interface ScheduleItem {
  taskId: string
  kind: 'remind' | 'dispatch'
  mode?: string | null
  target: string | null
  title: string | null
  text: string
  triggerType: string
  triggerConfig: Record<string, unknown>
  nextRunAt: string | null
  createdAt: string
  enabled: boolean
  /** 最近一次执行（2026-12-11）：null 表示从没跑过。 */
  lastRunAt?: string | null
  lastStatus?: 'ok' | 'error' | null
  lastError?: string | null
  /** 上次干了什么(人读摘要,2026-12-11):只有成/没成不够,要能点开看输出 */
  lastResult?: string | null
}

export const timeText = formatMonthDayTime

/** 词条取值签名（与 useTranslations 返回值兼容）。 */
type ScheduleT = (key: string, values?: Record<string, string | number>) => string

/** 7×24 常驻值班：自动派活 + 后端最小间隔 5 分钟（2026-12-17 归一为常驻，不再写成冷冰冰的「每 5 分钟」）。 */
export function isAlwaysOnTask(item: ScheduleItem): boolean {
  return (
    item.kind === 'dispatch' &&
    item.triggerType === 'interval' &&
    Number(item.triggerConfig?.minutes ?? 0) === ALWAYS_ON_INTERVAL_MINUTES
  )
}

/** 把调度器的 trigger 翻成人话；认不出的原始形态不硬编。 */
export function triggerText(item: ScheduleItem, t: ScheduleT): string {
  const config = item.triggerConfig ?? {}
  if (isAlwaysOnTask(item)) return t('triggerAlways', { minutes: ALWAYS_ON_INTERVAL_MINUTES })
  if (item.triggerType === 'cron') {
    const hour = String(config.hour ?? '*')
    const minute = String(config.minute ?? '0').padStart(2, '0')
    const dayOfWeek = config.day_of_week
    if (dayOfWeek !== undefined && dayOfWeek !== '*') {
      const index = Number(dayOfWeek)
      const day = Number.isInteger(index) && index >= 0 && index <= 6 ? t(`wd${index}`) : String(dayOfWeek)
      return t('weeklyAt', { day, hour, minute })
    }
    return t('dailyAt', { hour, minute })
  }
  if (item.triggerType === 'interval') {
    const minutes = Number(config.minutes ?? 0)
    if (minutes >= 60 && minutes % 60 === 0) {
      return t('everyHours', { hours: minutes / 60 })
    }
    return minutes > 0 ? t('everyMinutes', { minutes }) : t('fixedInterval')
  }
  if (item.triggerType === 'date') {
    return t('onceAt', { time: timeText(String(config.run_date ?? '')) || t('pendingTime') })
  }
  return item.triggerType || t('unknown')
}
