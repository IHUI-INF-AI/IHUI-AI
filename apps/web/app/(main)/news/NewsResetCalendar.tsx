// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  buildNewsResetCalendar,
  buildNewsResetDayMap,
  newsResetDayKey,
  type NewsResetEvent,
} from '@ihui/shared/news'
import { Button } from '@ihui/ui-react'

const WEEKDAY_DATES = Array.from({ length: 7 }, (_, i) => Date.UTC(2024, 0, 1 + i))

interface Props {
  events: NewsResetEvent[]
  selectedDay: string | null
  onSelectDay: (day: string | null) => void
  /** 服务端传入 cookie 语言，避免 SSR 固定 zh-CN 导致英文页首帧日历文案串语言 */
  locale?: string
}

export function NewsResetCalendar({ events, selectedDay, onSelectDay, locale: localeProp }: Props) {
  const t = useTranslations('aiNews')
  const detectedLocale = useLocale()
  const locale = localeProp ?? detectedLocale
  const weekdays = useMemo(
    () =>
      WEEKDAY_DATES.map((ts) =>
        new Date(ts).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }),
      ),
    [locale],
  )
  const monthLabel = (year: number, month: number) =>
    new Date(Date.UTC(year, month, 1)).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    })
  const todayKey = useMemo(() => newsResetDayKey(new Date().toISOString()), [])
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })

  const dayMap = useMemo(() => buildNewsResetDayMap(events), [events])
  const weeks = useMemo(
    () => buildNewsResetCalendar(cursor.year, cursor.month, todayKey),
    [cursor.year, cursor.month, todayKey],
  )

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  return (
    <section className="rounded-2xl bg-card px-4 py-3" aria-label={t('resetMonitor.calendarAria')}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="section-title-sm text-foreground">{t('resetMonitor.calendarTitle')}</h3>
          <p className="text-caption text-muted-foreground">{t('resetMonitor.calendarHint')}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="bare"
            type="button"
            aria-label={t('resetMonitor.prevMonth')}
            onClick={() => shiftMonth(-1)}
            className="flex items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Button>
          <span className="min-w-[6.5rem] text-center text-body-sm font-medium tabular-nums text-foreground">
            {monthLabel(cursor.year, cursor.month)}
          </span>
          <Button
            size="icon-sm"
            variant="bare"
            type="button"
            aria-label={t('resetMonitor.nextMonth')}
            onClick={() => shiftMonth(1)}
            className="flex items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-caption text-muted-foreground">
        {weekdays.map((day) => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>
      <div className="mt-0.5 space-y-1">
        {weeks.map((week) => (
          <div key={week[0]?.date} className="grid grid-cols-7 gap-1">
            {week.map((cell) => {
              const items = dayMap.get(cell.date) ?? []
              const hasReset = items.some((item) => item.kind === 'reset' && !item.pending)
              const hasCredit = items.some((item) => item.kind === 'credit')
              const hasPending = items.some((item) => item.pending)
              const selected = selectedDay === cell.date
              const clickable = items.length > 0
              return (
                <Button
                  size="2xl"
                  variant="bare"
                  key={cell.date}
                  type="button"
                  disabled={!clickable}
                  onClick={() => onSelectDay(selected ? null : cell.date)}
                  aria-pressed={selected}
                  aria-label={
                    items.length > 0
                      ? t('resetMonitor.dayAriaWithCount', {
                          date: cell.date,
                          count: items.length,
                        })
                      : cell.date
                  }
                  className={cn(
                    'relative flex flex-col items-center justify-center rounded-md text-body-sm tabular-nums transition-colors',
                    cell.inMonth ? 'text-foreground' : 'text-muted-foreground/45',
                    clickable ? 'bg-muted/60 hover:bg-muted' : 'bg-transparent',
                    cell.isToday ? 'ring-2 ring-line-focus' : '',
                    selected ? 'bg-foreground text-background hover:bg-foreground' : '',
                  )}
                >
                  <span>{cell.day}</span>
                  {items.length > 0 ? (
                    <span className="mt-0.5 flex items-center gap-0.5">
                      {hasReset ? <span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> : null}
                      {hasCredit ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      ) : null}
                      {hasPending ? (
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full border',
                            selected ? 'border-line-inverse' : 'border-line-container',
                          )}
                        />
                      ) : null}
                    </span>
                  ) : null}
                </Button>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
