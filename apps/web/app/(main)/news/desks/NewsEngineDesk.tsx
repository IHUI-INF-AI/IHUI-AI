// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CalendarRange, Cpu, Database, GitMerge, Radar, RefreshCw } from 'lucide-react'
import { useNewsEngine } from '@ihui/shared/hooks/use-news-engine'
import { PageShell } from '@/components/common'
import { NewsDeskNav } from '../NewsDeskNav'
import { cn } from '@/lib/utils'
import { NewsEngineCapabilities } from './NewsEngineCapabilities'
import { NewsEngineClusters } from './NewsEngineClusters'
import { NewsEngineClusterDialog } from './NewsEngineClusterDialog'
import { NewsEngineIssueDialog } from './NewsEngineIssueDialog'
import { NewsEngineLatest } from './NewsEngineLatest'
import { NewsEnginePipelineDialog } from './NewsEnginePipelineDialog'
import { NewsEngineSources } from './NewsEngineSources'
import { NewsSourceOpsDialog } from './NewsSourceOpsDialog'
import { NewsEngineStats } from './NewsEngineStats'

/** 自有信源雷达：公开信源直连采集、透明评分、事件聚簇与独立来源热度。 */
export function NewsEngineDesk() {
  const t = useTranslations('aiNews')
  const { data, isLoading, error, refresh } = useNewsEngine()
  const [pipelineOpen, setPipelineOpen] = React.useState(false)
  const [clusterOpen, setClusterOpen] = React.useState(false)
  const [issueOpen, setIssueOpen] = React.useState(false)
  const [opsOpen, setOpsOpen] = React.useState(false)

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
            <Radar className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">{t('newsEngine.title')}</h1>
            <p className="text-caption text-muted-foreground">{t('newsEngine.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPipelineOpen(true)}
            aria-label={t('newsEngine.pipelineAria')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500/12 px-2.5 text-caption font-medium text-emerald-700 transition-colors hover:bg-emerald-500/18 dark:text-emerald-300"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden />
            {t('newsEngine.pipeline')}
          </button>
          <button
            type="button"
            onClick={() => setClusterOpen(true)}
            aria-label={t('newsEngine.clusterGovAria')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-500/12 px-2.5 text-caption font-medium text-sky-700 transition-colors hover:bg-sky-500/18 dark:text-sky-300"
          >
            <GitMerge className="h-3.5 w-3.5" aria-hidden />
            {t('newsEngine.clusterGov')}
          </button>
          <button
            type="button"
            onClick={() => setIssueOpen(true)}
            aria-label={t('newsEngine.issueAria')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-500/12 px-2.5 text-caption font-medium text-amber-700 transition-colors hover:bg-amber-500/18 dark:text-amber-300"
          >
            <CalendarRange className="h-3.5 w-3.5" aria-hidden />
            {t('newsEngine.issue')}
          </button>
          <button
            type="button"
            onClick={() => setOpsOpen(true)}
            aria-label={t('newsEngine.opsAria')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-500/12 px-2.5 text-caption font-medium text-violet-700 transition-colors hover:bg-violet-500/18 dark:text-violet-300"
          >
            <Database className="h-3.5 w-3.5" aria-hidden />
            {t('newsEngine.ops')}
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={isLoading}
            aria-label={t('newsEngine.refreshAria')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-2.5 text-caption font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} aria-hidden />
            {t('newsEngine.refresh')}
          </button>
          <NewsDeskNav />
        </div>
      </div>

      {isLoading && !data ? (
        <div className="space-y-3" role="status" aria-label={t('newsEngine.loadingAria')}>
          <div className="h-44 animate-pulse rounded-2xl bg-muted" />
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-28 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        </div>
      ) : error && !data ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-5 py-12 text-center shadow-sm">
          <p className="text-body-sm text-muted-foreground">{error}</p>
          <button
            type="button"
            onClick={refresh}
            className="rounded-md bg-foreground px-3 py-1.5 text-caption font-medium text-background"
          >
            {t('newsEngine.reload')}
          </button>
        </div>
      ) : data ? (
        <>
          <NewsEngineStats data={data} />
          <NewsEngineClusters clusters={data.clusters} totalClusters={data.stats.clusters} />
          <NewsEngineLatest items={data.latest} sources={data.sources} />
          <NewsEngineSources sources={data.sources} />
          <NewsEngineCapabilities sourceTypes={data.sourceTypes} />
        </>
      ) : null}
      <NewsEnginePipelineDialog
        open={pipelineOpen}
        onOpenChange={setPipelineOpen}
        onDone={refresh}
      />
      <NewsEngineClusterDialog
        open={clusterOpen}
        onOpenChange={setClusterOpen}
        onDone={refresh}
      />
      <NewsEngineIssueDialog open={issueOpen} onOpenChange={setIssueOpen} />
      <NewsSourceOpsDialog open={opsOpen} onOpenChange={setOpsOpen} />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
