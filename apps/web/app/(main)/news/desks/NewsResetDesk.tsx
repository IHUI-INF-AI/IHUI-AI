// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { CalendarClock } from 'lucide-react'
import { PageShell } from '@/components/common'
import { useNewsResets } from '@ihui/shared/hooks/use-news-resets'
import { normalizeNewsResetProviderId, type NewsResetProviderId } from '@ihui/shared/news'
import { NewsDeskTop } from './NewsDeskTop'
import { NewsResetProviderTabs } from '../NewsResetProviderTabs'
import { NewsResetSummary } from '../NewsResetSummary'
import { NewsResetCalendar } from '../NewsResetCalendar'
import { NewsResetEventCard } from '../NewsResetEventCard'
import { NewsResetActivityList } from '../NewsResetActivityList'
import { NewsResetCrossTimeline } from '../NewsResetCrossTimeline'
import { NewsResetRules } from '../NewsResetRules'

export const PROVIDER_DESC_KEYS: Record<NewsResetProviderId, string> = {
  codex: 'providerDescCodex',
  antigravity: 'providerDescAntigravity',
  claude: 'providerDescClaude',
  'grok-bot': 'providerDescGrok',
  minimax: 'providerDescMinimax',
}

export function NewsResetDesk({ locale }: { locale?: string }) {
  const t = useTranslations('aiNews')
  const [provider, setProvider] = useState<NewsResetProviderId>('codex')
  const { overview, detail, isLoading, error, refresh } = useNewsResets(provider)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  // 支持 /news/reset?provider=claude 直达某一家（Atom 订阅源与跨服务时间线都按这个参数跳转）
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    const id = normalizeNewsResetProviderId(sp.get('provider') ?? '')
    if (id) setProvider(id)
  }, [])

  useEffect(() => {
    setSelectedDay(null)
  }, [provider])

  const events = detail.snapshot.events
  const visibleEvents = useMemo(
    () => (selectedDay ? events.filter((event) => event.day === selectedDay) : events),
    [events, selectedDay],
  )

  return (
    <PageShell
      back={false}
      padded={false}
      className="@container mx-auto w-full max-w-[1040px] space-y-4 px-4 py-4 @md:px-6"
    >
      <NewsDeskTop
        icon={<CalendarClock className="h-4 w-4" aria-hidden />}
        iconClassName="bg-emerald-500/12 text-emerald-600 dark:text-emerald-300"
        title={t('resetMonitor.title')}
        subtitle={t('resetMonitor.subtitle')}
        onRefresh={refresh}
        isRefreshing={isLoading}
      />

      <NewsResetProviderTabs
        providers={overview.providers}
        activeId={provider}
        onChange={setProvider}
      />

      <p className="px-1 text-caption text-muted-foreground">
        {detail.provider.service} ·{' '}
        {provider === 'codex'
          ? t('resetMonitor.providerDescCodex')
          : provider === 'antigravity'
            ? t('resetMonitor.providerDescAntigravity')
            : provider === 'claude'
              ? t('resetMonitor.providerDescClaude')
              : provider === 'grok-bot'
                ? t('resetMonitor.providerDescGrok')
                : t('resetMonitor.providerDescMinimax')}
      </p>

      {error ? (
        <div className="rounded-2xl bg-orange-500/10 px-4 py-3 text-body-sm text-orange-700 dark:text-orange-300">
          {t('resetMonitor.errorRetry', { error })}
        </div>
      ) : null}

      <NewsResetSummary detail={detail} />

      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="space-y-3">
          <NewsResetCalendar
            locale={locale}
            events={events}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />
          <NewsResetActivityList activities={detail.snapshot.activities} />
        </div>

        <section className="space-y-2.5" aria-label={t('resetMonitor.eventsAria')}>
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <h2 className="text-title font-semibold tracking-tight text-foreground">
                {selectedDay
                  ? t('resetMonitor.recordsForDay', { day: selectedDay })
                  : t('resetMonitor.allRecords')}
              </h2>
              <p className="mt-0.5 text-caption text-muted-foreground">
                {t('resetMonitor.recordsSummary', { count: visibleEvents.length })}
              </p>
            </div>
            {selectedDay ? (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="rounded-md bg-muted px-2 py-1 text-caption text-muted-foreground transition-colors hover:text-foreground"
              >
                {t('resetMonitor.clearDateFilter')}
              </button>
            ) : null}
          </div>

          {isLoading && events.length === 0 ? (
            <div className="space-y-2.5" role="status" aria-label={t('resetMonitor.loadingAria')}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : visibleEvents.length === 0 ? (
            <div className="rounded-2xl bg-card px-4 py-8 text-center text-body-sm text-muted-foreground">
              {selectedDay ? t('resetMonitor.emptyDay') : t('resetMonitor.emptyAll')}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleEvents.map((event) => (
                <NewsResetEventCard key={event.id} event={event} />
              ))}
            </div>
          )}
        </section>
      </div>

      <NewsResetCrossTimeline overview={overview} onSwitchProvider={setProvider} />
      <NewsResetRules provider={detail.provider} />
    </PageShell>
  )
}
