// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { Layers } from 'lucide-react'
import type { NewsResetOverview, NewsResetProviderId } from '@ihui/shared/news'
import { Button } from '@ihui/ui-react'

function dayLabel(day: string | null, locale: string, fallback: string): string {
  if (!day) return fallback
  const [y, m, d] = day.split('-').map((part) => Number(part))
  return new Date(Date.UTC(y ?? 1970, (m || 1) - 1, d || 1)).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

interface Props {
  overview: NewsResetOverview
  onSwitchProvider: (id: NewsResetProviderId) => void
}

/** 跨服务时间线：一眼看到五家最近确认的重置/重置卡，点条目切到对应服务。 */
export function NewsResetCrossTimeline({ overview, onSwitchProvider }: Props) {
  const t = useTranslations('aiNews')
  const locale = useLocale()
  if (overview.timeline.length === 0) return null
  return (
    <section className="rounded-2xl bg-card px-4 py-3" aria-label={t('resetMonitor.timelineAria')}>
      <h3 className="flex items-center gap-1.5 section-title-sm text-foreground">
        <Layers className="h-4 w-4 text-sky-600" aria-hidden />
        {t('resetMonitor.timelineTitle')}
      </h3>
      <p className="mt-0.5 text-caption text-muted-foreground">{t('resetMonitor.timelineDesc')}</p>
      <ul className="mt-2 space-y-1.5">
        {overview.timeline.slice(0, 12).map((item) => (
          <li key={`${item.provider}-${item.eventId}`}>
            <Button
              variant="bare"
              type="button"
              onClick={() => onSwitchProvider(item.provider)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted"
            >
              <span className="w-16 shrink-0 text-caption tabular-nums text-muted-foreground">
                {dayLabel(item.day, locale, t('resetMonitor.timeTbd'))}
              </span>
              <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-caption font-medium text-foreground">
                {item.label}
              </span>
              <span className="truncate text-body-sm text-foreground">{item.title}</span>
              <span className="ml-auto shrink-0 text-caption text-muted-foreground">
                {t(item.kind === 'credit' ? 'resetMonitor.kindCredit' : 'resetMonitor.kindReset')}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
