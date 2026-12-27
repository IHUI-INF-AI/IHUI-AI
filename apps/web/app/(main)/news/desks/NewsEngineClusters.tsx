// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, GitMerge, Sparkles } from 'lucide-react'
import { ChevronUp, ExternalLink, Flame } from '@/components/icons/lucide-safe'
import type { NewsEngineCluster } from '@ihui/shared/news'

import { EngineHeatBadge, EngineTierBadge, useEngineTime } from './NewsEngineBadges'
import { NewsEngineEventDialog } from './NewsEngineEventDialog'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

function ClusterCard({
  cluster,
  rank,
  onOpenEvent,
}: {
  cluster: NewsEngineCluster
  rank: number
  onOpenEvent: (cluster: NewsEngineCluster) => void
}) {
  const t = useTranslations('aiNews')
  const time = useEngineTime()
  const [expanded, setExpanded] = React.useState(false)
  return (
    <article className="rounded-2xl bg-card p-4 shadow-elevation-sm">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-caption font-semibold tabular-nums',
            rank <= 3 ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground',
          )}
        >
          {rank}
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <EngineHeatBadge label={cluster.heatLabel} hotness={cluster.hotness} />
            {cluster.isNew ? (
              <span className="rounded-md bg-sky-500/12 px-1.5 py-0.5 text-badge font-medium text-sky-700 dark:text-sky-300">
                {t('newsEngine.clusterNew')}
              </span>
            ) : null}
            {typeof cluster.growthRate === 'number' && cluster.growthRate > 0 ? (
              <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-badge font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                {t('newsEngine.clusterGrowth', { rate: cluster.growthRate })}
              </span>
            ) : null}
            {cluster.locked ? (
              <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                {t('newsEngine.clusterLocked')}
              </span>
            ) : null}
            {typeof cluster.confidence === 'number' && cluster.itemCount > 1 ? (
              <span
                className="text-caption tabular-nums text-muted-foreground"
                data-tooltip={t('newsEngine.clusterConfidenceTitle')}
              >
                {t('newsEngine.clusterConfidence', { confidence: cluster.confidence })}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
              <GitMerge className="h-3 w-3" aria-hidden />
              {t('newsEngine.clusterIndependentSources', {
                sources: cluster.sourceCount,
                items: cluster.itemCount,
              })}
            </span>
            <span className="text-caption text-muted-foreground">
              {time.date(cluster.latestAt)}
            </span>
          </div>
          <h3 className="text-body-sm font-semibold leading-snug tracking-tight text-foreground">
            {cluster.representativeUrl ? (
              <a
                href={cluster.representativeUrl}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                {cluster.title}
              </a>
            ) : (
              cluster.title
            )}
          </h3>
          {cluster.summary ? (
            <p className="line-clamp-2 text-caption leading-relaxed text-muted-foreground">
              {cluster.summary}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-1.5">
            <EngineTierBadge tier={cluster.representativeTier} />
            <span className="text-caption text-muted-foreground">
              {t('newsEngine.clusterRepSource', { source: cluster.representativeSource })}
            </span>
            {cluster.keywords.slice(0, 4).map((keyword) => (
              <span
                key={keyword}
                className="rounded-md bg-muted/70 px-1.5 py-0.5 text-badge text-muted-foreground"
              >
                #{keyword}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button
              size="xs"
              variant="bare"
              type="button"
              onClick={() => onOpenEvent(cluster)}
              aria-label={t('newsEngine.clusterOpenAria', { title: cluster.title })}
              className="inline-flex items-center gap-1 rounded-md bg-foreground px-2.5 text-caption font-medium text-background transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {t('newsEngine.clusterOpenRoom')}
            </Button>
            <Button
              size="xs"
              variant="bare"
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-2 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              )}
              {expanded
                ? t('newsEngine.clusterCollapseReports')
                : t('newsEngine.clusterExpandReports', { count: cluster.itemCount })}
            </Button>
            {cluster.representativeUrl ? (
              <a
                href={cluster.representativeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-caption font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {t('newsEngine.clusterReadRep')}
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {expanded ? (
        <ul className="mt-3 space-y-2 pt-3">
          {cluster.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start gap-2 text-caption">
              <EngineTierBadge tier={item.sourceTier} />
              <span className="shrink-0 font-medium text-foreground">{item.sourceName}</span>
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 flex-1 text-muted-foreground transition-colors hover:text-foreground hover:underline"
              >
                {item.title}
              </a>
              {item.participationMode === 'hot_signal' ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                  <Flame className="h-2.5 w-2.5" aria-hidden />
                  {t('newsEngine.clusterDiscussion')}
                </span>
              ) : (
                <span className="tabular-nums text-muted-foreground/80">
                  {t('newsEngine.clusterScore', { score: item.score })}
                </span>
              )}
              <span className="shrink-0 text-muted-foreground/80">
                {time.date(item.publishedAt || item.fetchedAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  )
}

export function NewsEngineClusters({
  clusters,
  totalClusters,
}: {
  clusters: NewsEngineCluster[]
  totalClusters?: number
}) {
  const t = useTranslations('aiNews')
  const [showAll, setShowAll] = React.useState(false)
  const [activeCluster, setActiveCluster] = React.useState<NewsEngineCluster | null>(null)
  const visible = showAll ? clusters : clusters.slice(0, 4)

  return (
    <section aria-label={t('newsEngine.clusterSectionAria')} className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="section-title-sm tracking-tight text-foreground">
            {t('newsEngine.clusterSectionTitle')}
          </h2>
          <p className="text-caption text-muted-foreground">{t('newsEngine.clusterSectionDesc')}</p>
        </div>
        <span className="text-caption tabular-nums text-muted-foreground">
          {t('newsEngine.clusterSectionCount', {
            total: totalClusters ?? clusters.length,
            shown: clusters.length,
          })}
        </span>
      </div>

      {clusters.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 py-10 text-center text-caption text-muted-foreground shadow-elevation-sm">
          {t('newsEngine.clusterEmpty')}
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {visible.map((cluster, index) => (
              <ClusterCard
                key={cluster.id}
                cluster={cluster}
                rank={index + 1}
                onOpenEvent={setActiveCluster}
              />
            ))}
          </div>
          {clusters.length > 4 ? (
            <Button
              size="sm"
              variant="bare"
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md bg-muted px-3 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              {showAll
                ? t('newsEngine.clusterCollapseBoard')
                : t('newsEngine.clusterViewAll', { count: clusters.length })}
            </Button>
          ) : null}
        </>
      )}
      <NewsEngineEventDialog
        cluster={activeCluster}
        onOpenChange={(open) => {
          if (!open) setActiveCluster(null)
        }}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
