// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertTriangle, CheckCircle2, Rss, Send } from 'lucide-react'
import {
  newsEngineSourceTypeLabel,
  type NewsEngineSource,
  type NewsEngineSourceTier,
} from '@ihui/shared/news'

import { EngineTierBadge, formatEngineTime } from './NewsEngineBadges'
import { cn } from '@/lib/utils'

const MODE_LABEL: Record<NewsEngineSource['participationMode'], string> = {
  editorial: '进入精选',
  hot_signal: '热度信号',
  isolated: '隔离不公开',
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function EngineSourceCard({ source }: { source: NewsEngineSource }) {
  const ok = source.status === 'active' && source.lastFetchStatus !== 'error'
  const isCrawlable =
    source.kind === 'rss' || source.kind === 'web_list' || source.kind === 'json_list'
  const KindIcon = isCrawlable ? Rss : Send
  return (
    <article className="flex flex-col gap-2 rounded-2xl bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
                ok
                  ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                  : 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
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
          <p className="mt-1 truncate text-caption text-muted-foreground" title={source.url}>
            {hostOf(source.url)}
          </p>
        </div>
        <EngineTierBadge tier={source.tier as NewsEngineSourceTier} />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-caption">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-1.5 py-0.5 text-badge font-medium text-muted-foreground">
          <KindIcon className="h-2.5 w-2.5" aria-hidden />
          {newsEngineSourceTypeLabel(source.kind)}
        </span>
        <span
          className={cn(
            'rounded-md px-1.5 py-0.5 text-badge font-medium',
            source.participationMode === 'editorial'
              ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
              : 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
          )}
        >
          {MODE_LABEL[source.participationMode]}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-caption">
        <div className="rounded-lg bg-muted/50 px-2 py-1.5">
          <dt className="text-muted-foreground">已入库</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
            {source.itemCount} 条
          </dd>
        </div>
        <div className="rounded-lg bg-muted/50 px-2 py-1.5">
          <dt className="text-muted-foreground">最近抓取</dt>
          <dd className="mt-0.5 font-medium text-foreground">
            {formatEngineTime(source.lastFetchAt)}
          </dd>
        </div>
      </dl>

      <p className="text-caption text-muted-foreground">
        上轮抓到{' '}
        <span className="font-semibold tabular-nums text-foreground">{source.lastFetchCount}</span>{' '}
        条
        {source.lastError ? (
          <span
            className="mt-1 block line-clamp-2 text-rose-600 dark:text-rose-300"
            title={source.lastError}
          >
            失败原因：{source.lastError}
          </span>
        ) : null}
      </p>
    </article>
  )
}

export function NewsEngineSources({ sources }: { sources: NewsEngineSource[] }) {
  const enabled = sources.filter((source) => source.enabled).length
  return (
    <section aria-label="信源状态" className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">信源状态</h2>
          <p className="text-caption text-muted-foreground">
            主动抓取源与推送源统一管理；失败原因直接显示，下一轮调度自动重试
          </p>
        </div>
        <span className="text-caption tabular-nums text-muted-foreground">
          已启用 {enabled}/{sources.length}
        </span>
      </div>
      {sources.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 py-10 text-center text-caption text-muted-foreground shadow-sm">
          还没有配置信源。下一次后台采集会自动写入默认公开信源。
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
          {sources.map((source) => (
            <EngineSourceCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
