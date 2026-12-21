// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check, Clock3, Copy, ExternalLink, Layers, Sparkles } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@ihui/ui-react'
import {
  buildNewsEngineEventBrief,
  buildNewsEngineEventMarkdown,
  formatNewsEngineEventClock,
  formatNewsEngineEventSpan,
  sortNewsEngineEventItems,
  type NewsEngineCluster,
  type NewsEngineEventOrder,
  type NewsEngineSourceTier,
} from '@ihui/shared/news'

import { EngineHeatBadge, EngineTierBadge, formatEngineTime } from './NewsEngineBadges'
import { cn } from '@/lib/utils'

const ORDER_OPTIONS: ReadonlyArray<{ value: NewsEngineEventOrder; label: string }> = [
  { value: 'latest', label: '最新在前' },
  { value: 'earliest', label: '最早在前' },
]

const TIER_BAR: Record<NewsEngineSourceTier, string> = {
  T1: 'bg-emerald-500',
  T1_5: 'bg-sky-500',
  T2: 'bg-slate-400 dark:bg-slate-500',
}

export function NewsEngineEventDialog({
  cluster,
  onOpenChange,
}: {
  cluster: NewsEngineCluster | null
  onOpenChange: (open: boolean) => void
}) {
  const [order, setOrder] = React.useState<NewsEngineEventOrder>('latest')
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'error'>('idle')
  const clusterId = cluster?.id ?? ''

  React.useEffect(() => {
    setOrder('latest')
    setCopyState('idle')
  }, [clusterId])

  const brief = React.useMemo(
    () => (cluster ? buildNewsEngineEventBrief(cluster) : null),
    [cluster],
  )
  const timeline = React.useMemo(
    () => (cluster ? sortNewsEngineEventItems(cluster.items, order) : []),
    [cluster, order],
  )

  if (!cluster || !brief) return null

  async function handleCopy() {
    if (!cluster) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(buildNewsEngineEventMarkdown(cluster))
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  const maxSources = Math.max(1, brief.sourceCount)

  return (
    <Dialog open={Boolean(cluster)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-4xl grid-cols-1 overflow-x-hidden overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            事件情报室
          </DialogTitle>
          <DialogDescription>
            多源覆盖透视、信源视角对照、双时间线报道与可复制事件简报，全部由同一聚簇数据确定性生成
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-3 rounded-2xl bg-muted/40 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <EngineHeatBadge label={brief.heatLabel} hotness={brief.hotness} />
            <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
              <Layers className="h-3 w-3" aria-hidden />
              {brief.multiSource ? '多信源交叉印证' : '单一信源首发'}
            </span>
            {brief.firstSeenAt ? (
              <span className="text-caption text-muted-foreground">
                首报 {formatEngineTime(brief.firstSeenAt)}
              </span>
            ) : null}
            {brief.latestAt ? (
              <span className="text-caption text-muted-foreground">
                最新 {formatEngineTime(brief.latestAt)}
              </span>
            ) : null}
          </div>
          <h2 className="text-title-sm font-semibold leading-snug tracking-tight text-foreground">
            {brief.title}
          </h2>
          {brief.summary ? (
            <p className="text-body-sm leading-relaxed text-muted-foreground">{brief.summary}</p>
          ) : null}
          <p className="rounded-xl bg-background px-3 py-2.5 text-caption leading-relaxed text-foreground">
            {brief.digest}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              label: '事件热度',
              value: String(brief.hotness),
              tone: 'text-rose-600 dark:text-rose-300',
            },
            {
              label: '独立信源',
              value: `${brief.sourceCount} 家`,
              tone: 'text-emerald-600 dark:text-emerald-300',
            },
            {
              label: '收录报道',
              value: `${brief.itemCount} 篇`,
              tone: 'text-sky-600 dark:text-sky-300',
            },
            {
              label: '时间跨度',
              value: formatNewsEngineEventSpan(brief.durationMs),
              tone: 'text-amber-600 dark:text-amber-300',
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-card px-3 py-2 shadow-sm">
              <p className="text-badge text-muted-foreground">{item.label}</p>
              <p className={cn('mt-0.5 text-title-sm font-semibold tabular-nums', item.tone)}>
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <section aria-label="多源覆盖" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-body-sm font-semibold tracking-tight text-foreground">多源覆盖</h3>
            <span className="text-caption text-muted-foreground">
              按信源档位统计独立信源与报道篇数
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {brief.coverage.map((item) => (
              <div key={item.tier} className="rounded-xl bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <EngineTierBadge tier={item.tier} />
                  <span className="text-caption tabular-nums text-muted-foreground">
                    {item.sources} 家 · {item.items} 篇
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                  <div
                    className={cn('h-full rounded-full', TIER_BAR[item.tier])}
                    style={{ width: `${Math.round((item.sources / maxSources) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="信源视角" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-body-sm font-semibold tracking-tight text-foreground">信源视角</h3>
            <span className="text-caption text-muted-foreground">
              每家信源保留最高分报道，展示各自报道侧重
            </span>
          </div>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {brief.sources.map((source) => (
              <li key={source.sourceId} className="rounded-xl bg-muted/40 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-caption">
                  <EngineTierBadge tier={source.tier} />
                  <span className="font-semibold text-foreground">{source.sourceName}</span>
                  <span className="ml-auto tabular-nums text-muted-foreground">
                    {source.itemCount} 篇 · 最高 {source.bestScore} 分
                  </span>
                </div>
                <a
                  href={source.bestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 block text-body-sm font-medium leading-snug text-foreground hover:underline"
                >
                  {source.bestTitle}
                </a>
                {source.bestSummary ? (
                  <p className="mt-1 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
                    {source.bestSummary}
                  </p>
                ) : null}
                {source.focusKeywords.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {source.focusKeywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-md bg-background px-1.5 py-0.5 text-badge text-muted-foreground"
                      >
                        #{keyword}
                      </span>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="报道时间线" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-body-sm font-semibold tracking-tight text-foreground">
              <Clock3 className="h-3.5 w-3.5 text-primary" aria-hidden />
              报道时间线
            </h3>
            <div
              role="group"
              aria-label="报道时间线排序"
              className="flex rounded-lg bg-muted/60 p-0.5"
            >
              {ORDER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={order === option.value}
                  onClick={() => setOrder(option.value)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-caption font-medium transition-colors',
                    order === option.value
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <ol aria-label="报道时间线列表" className="space-y-2">
            {timeline.map((item) => (
              <li key={item.id} className="rounded-xl bg-muted/40 p-3">
                <div className="flex flex-wrap items-center gap-1.5 text-badge text-muted-foreground">
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatNewsEngineEventClock(item.publishedAt || item.fetchedAt)}
                  </span>
                  <EngineTierBadge tier={item.sourceTier} />
                  <span>{item.sourceName}</span>
                  {item.participationMode === 'hot_signal' ? (
                    <span className="rounded bg-amber-500/12 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                      讨论信号
                    </span>
                  ) : (
                    <span className="rounded bg-background px-1.5 py-0.5 tabular-nums">
                      {item.selected ? '精选' : '动态池'} · {item.score} 分
                    </span>
                  )}
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 flex items-start gap-1 text-body-sm font-medium leading-snug text-foreground hover:underline"
                >
                  <span>{item.title}</span>
                  <ExternalLink
                    className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </a>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-divider pt-3">
          <p role="status" className="text-caption text-muted-foreground">
            {copyState === 'copied'
              ? '已复制事件简报 Markdown'
              : copyState === 'error'
                ? '复制失败，请检查浏览器剪贴板权限'
                : '简报包含事件综述、覆盖统计、信源视角与完整时间线'}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-caption font-medium text-background transition-opacity hover:opacity-90"
          >
            {copyState === 'copied' ? (
              <Check className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            复制事件简报
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
