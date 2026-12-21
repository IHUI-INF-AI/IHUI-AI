// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { ChevronDown, ChevronUp, ExternalLink, Flame, GitMerge, Sparkles } from 'lucide-react'
import type { NewsEngineCluster } from '@ihui/shared/news'

import { EngineHeatBadge, EngineTierBadge, formatEngineDate } from './NewsEngineBadges'
import { NewsEngineEventDialog } from './NewsEngineEventDialog'
import { cn } from '@/lib/utils'

function ClusterCard({
  cluster,
  rank,
  onOpenEvent,
}: {
  cluster: NewsEngineCluster
  rank: number
  onOpenEvent: (cluster: NewsEngineCluster) => void
}) {
  const [expanded, setExpanded] = React.useState(false)
  return (
    <article className="rounded-2xl bg-card p-4 shadow-sm">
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
                新事件
              </span>
            ) : null}
            {typeof cluster.growthRate === 'number' && cluster.growthRate > 0 ? (
              <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-badge font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                6 小时 +{cluster.growthRate}%
              </span>
            ) : null}
            {cluster.locked ? (
              <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-badge font-medium text-amber-700 dark:text-amber-300">
                人工锁定
              </span>
            ) : null}
            {typeof cluster.confidence === 'number' && cluster.itemCount > 1 ? (
              <span
                className="text-caption tabular-nums text-muted-foreground"
                title="标题相似度、共同实义词与人工锁定合成的聚簇置信度"
              >
                置信度 {cluster.confidence}%
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 text-caption text-muted-foreground">
              <GitMerge className="h-3 w-3" aria-hidden />
              <span className="font-semibold tabular-nums text-foreground">
                {cluster.sourceCount}
              </span>
              家独立信源 · {cluster.itemCount} 篇报道
            </span>
            <span className="text-caption text-muted-foreground">
              {formatEngineDate(cluster.latestAt)}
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
              代表信源 {cluster.representativeSource}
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
            <button
              type="button"
              onClick={() => onOpenEvent(cluster)}
              aria-label={`打开情报室：${cluster.title}`}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-foreground px-2.5 text-caption font-medium text-background transition-opacity hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              打开情报室
            </button>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-muted px-2 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden />
              )}
              {expanded ? '收起报道' : `展开 ${cluster.itemCount} 篇报道`}
            </button>
            {cluster.representativeUrl ? (
              <a
                href={cluster.representativeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-caption font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                阅读代表报道
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {expanded ? (
        <ul className="mt-3 space-y-2 border-t border-line-divider pt-3">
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
                  讨论信号
                </span>
              ) : (
                <span className="tabular-nums text-muted-foreground/80">{item.score} 分</span>
              )}
              <span className="shrink-0 text-muted-foreground/80">
                {formatEngineDate(item.publishedAt || item.fetchedAt)}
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
  const [showAll, setShowAll] = React.useState(false)
  const [activeCluster, setActiveCluster] = React.useState<NewsEngineCluster | null>(null)
  const visible = showAll ? clusters : clusters.slice(0, 4)

  return (
    <section aria-label="热门事件聚簇" className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">热门事件聚簇</h2>
          <p className="text-caption text-muted-foreground">
            同一事件合并多家独立信源，热度按来源级别与 48 小时时间衰减实时计算
          </p>
        </div>
        <span className="text-caption tabular-nums text-muted-foreground">
          近 7 天 {totalClusters ?? clusters.length} 个事件 · 展示热度前 {clusters.length}
        </span>
      </div>

      {clusters.length === 0 ? (
        <div className="rounded-2xl bg-card px-5 py-10 text-center text-caption text-muted-foreground shadow-sm">
          还没有聚簇事件。等待下一轮采集，或从下方推送接口写入条目后刷新。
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
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-muted px-3 text-caption font-medium text-foreground transition-colors hover:bg-accent"
            >
              {showAll ? '收起事件榜' : `查看全部 ${clusters.length} 个事件`}
            </button>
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
