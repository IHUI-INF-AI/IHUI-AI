// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { AlertTriangle, CheckCircle2, Rss, Send } from 'lucide-react'
import type { NewsEngineSource, NewsEngineSourceTier } from '@ihui/shared/news'

import { EngineTierBadge, useEngineTime } from './NewsEngineBadges'
import { cn } from '@/lib/utils'

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function EngineSourceCard({ source }: { source: NewsEngineSource }) {
  const t = useTranslations('aiNews')
  const time = useEngineTime()
  const ok = source.status === 'active' && source.lastFetchStatus !== 'error'
  const isCrawlable =
    source.kind === 'rss' || source.kind === 'web_list' || source.kind === 'json_list'
  const sourceKindLabels: Record<string, string> = {
    rss: t('newsEngine.sourceTypes.rss.label'),
    web_list: t('newsEngine.sourceTypes.web_list.label'),
    json_list: t('newsEngine.sourceTypes.json_list.label'),
    x_search: t('newsEngine.sourceTypes.x_search.label'),
    mp_account: t('newsEngine.sourceTypes.mp_account.label'),
    external: t('newsEngine.sourceTypes.external.label'),
  }
  const KindIcon = isCrawlable ? Rss : Send
  return (
    <article className="flex flex-col gap-2 rounded-lg bg-card p-4 shadow-elevation-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
                ok
                  ? 'bg-success-tint text-emerald-600 dark:text-emerald-300'
                  : 'bg-danger-tint text-rose-600 dark:text-rose-300',
              )}
            >
              {ok ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              )}
            </span>
            <h3 className="truncate text-body-sm font-semibold tracking-tight text-foreground">
              {source.name}
            </h3>
          </div>
          <p className="mt-1 truncate text-caption text-muted-foreground" data-tooltip={source.url}>
            {hostOf(source.url)}
          </p>
        </div>
        <EngineTierBadge tier={source.tier as NewsEngineSourceTier} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-caption">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted-soft px-1.5 py-0.5 text-badge font-medium text-muted-foreground">
          <KindIcon className="h-2.5 w-2.5" aria-hidden />
          {sourceKindLabels[source.kind] ?? source.kind}
        </span>
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-badge font-medium',
            source.participationMode === 'editorial'
              ? 'bg-info-tint text-sky-700 dark:text-sky-300'
              : 'bg-warning-tint text-amber-700 dark:text-amber-300',
          )}
        >
          {source.participationMode === 'editorial'
            ? t('newsEngine.sourceModeEditorial')
            : source.participationMode === 'hot_signal'
              ? t('newsEngine.sourceModeHotSignal')
              : t('newsEngine.sourceModeIsolated')}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-caption">
        <div className="rounded-lg bg-muted-soft px-2 py-1.5">
          <dt className="text-muted-foreground">{t('newsEngine.sourceIngested')}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
            {t('newsEngine.sourceItemsCount', { count: source.itemCount })}
          </dd>
        </div>
        <div className="rounded-lg bg-muted-soft px-2 py-1.5">
          <dt className="text-muted-foreground">{t('newsEngine.sourceLastFetch')}</dt>
          <dd className="mt-0.5 font-medium text-foreground">{time.time(source.lastFetchAt)}</dd>
        </div>
      </dl>

      <p className="text-caption text-muted-foreground">
        {t('newsEngine.sourceLastFetchGot', { count: source.lastFetchCount })}
        {source.lastError ? (
          <span
            className="mt-1 block line-clamp-2 text-rose-600 dark:text-rose-300"
            data-tooltip={source.lastError}
          >
            {t('newsEngine.sourceFailure', { error: source.lastError })}
          </span>
        ) : null}
      </p>
    </article>
  )
}

export function NewsEngineSources({ sources }: { sources: NewsEngineSource[] }) {
  const t = useTranslations('aiNews')
  const enabled = sources.filter((source) => source.enabled).length
  return (
    <section aria-label={t('newsEngine.sourcesAria')} className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="section-title-sm tracking-tight text-foreground">
            {t('newsEngine.sourcesTitle')}
          </h2>
          <p className="text-caption text-muted-foreground">{t('newsEngine.sourcesDesc')}</p>
        </div>
        <span className="text-caption tabular-nums text-muted-foreground">
          {t('newsEngine.sourcesEnabled', { enabled, total: sources.length })}
        </span>
      </div>
      {sources.length === 0 ? (
        <div className="rounded-lg bg-card px-5 py-10 text-center text-caption text-muted-foreground shadow-elevation-sm">
          {t('newsEngine.sourcesEmpty')}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-2.5">
          {sources.map((source) => (
            <EngineSourceCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
