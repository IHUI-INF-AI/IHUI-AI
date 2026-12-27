'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowUpRight,
  BookOpen,
  Globe,
  KeyRound,
  SlidersHorizontal,
  Trophy,
  Zap,
} from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import type { VendorPlatform } from '../ai-news/components/vendor-platforms'
import { NewsModelCopyButton } from './NewsModelCopyButton'
import { cn } from '@/lib/utils'

export function PanelHeading({
  icon,
  title,
  desc,
}: {
  icon: ReactNode
  title: string
  desc?: string
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/12 to-indigo-500/12 text-cyan-700 dark:text-cyan-300">
        {icon}
      </span>
      <div className="min-w-0">
        <h2 className="text-title-5 font-semibold">{title}</h2>
        {desc ? <p className="mt-0.5 text-size-caption text-muted-foreground">{desc}</p> : null}
      </div>
    </div>
  )
}

function capabilityAverage(capabilities: LeaderboardEntry['capabilities']): number | null {
  if (!capabilities) return null
  const values = [
    capabilities.coding,
    capabilities.math,
    capabilities.reasoning,
    capabilities.creative,
    capabilities.chinese,
  ]
    .map(Number)
    .filter((value) => Number.isFinite(value))
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** 核心参数：评测表现、价格与规格的完整数据矩阵。 */
export function ModelParamsSection({
  rows,
}: {
  rows: ReadonlyArray<{ label: string; value: string }>
}) {
  const t = useTranslations('aiNews.modelPage')

  return (
    <section className="rounded-2xl bg-card p-5 shadow-elevation-sm sm:p-6">
      <PanelHeading
        icon={<SlidersHorizontal className="h-4 w-4" aria-hidden />}
        title={t('paramsTitle')}
        desc={t('paramsDesc')}
      />
      <dl className="mt-5 grid grid-cols-2 gap-2.5 tablet:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label} className="min-w-0 rounded-xl bg-muted/45 px-3.5 py-3">
            <dt className="text-size-badge text-muted-foreground">{row.label}</dt>
            <dd className="mt-1 break-words font-mono text-body-sm font-semibold tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** 同类模型 Top 5：带名次、Arena 分数条与能力均值的可点击榜单。 */
export function ModelPeersSection({ peers }: { peers: LeaderboardEntry[] }) {
  const t = useTranslations('aiNews.modelPage')
  const scores = peers
    .map((peer) => peer.arenaScore)
    .filter((score): score is number => typeof score === 'number' && Number.isFinite(score))
  const minScore = scores.length > 0 ? Math.min(...scores) : 0
  const maxScore = scores.length > 0 ? Math.max(...scores) : 0

  const barWidth = (score: number | null): number => {
    if (score === null || !Number.isFinite(score)) return 0
    if (maxScore > minScore) {
      return 56 + ((score - minScore) / (maxScore - minScore)) * 44
    }
    return 88
  }

  return (
    <section className="rounded-2xl bg-card p-5 shadow-elevation-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PanelHeading
          icon={<Trophy className="h-4 w-4" aria-hidden />}
          title={t('peersTitle')}
          desc={t('peersDesc')}
        />
        <Link
          href="/news/leaderboard"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-size-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {t('viewAll')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {peers.length > 0 ? (
        <ol className="mt-4 space-y-2">
          {peers.map((peer, index) => {
            const avg = capabilityAverage(peer.capabilities)
            return (
              <li key={peer.id}>
                <Link
                  href={`/news/models/${encodeURIComponent(peer.modelId || peer.id)}`}
                  className="group flex items-center gap-3 rounded-xl bg-muted/35 p-3 transition-colors hover:bg-accent/70 tablet:gap-4 tablet:px-4"
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-size-caption font-semibold tabular-nums',
                      index === 0
                        ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {index + 1}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate text-body-sm font-semibold">{peer.modelName}</span>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                        {peer.vendor}
                      </span>
                    </span>
                    <span className="mt-2 flex items-center gap-2">
                      <span className="h-1 min-w-10 flex-1 overflow-hidden rounded-md bg-muted">
                        <span
                          className="block h-full rounded-md bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-500"
                          style={{ width: `${barWidth(peer.arenaScore)}%` }}
                        />
                      </span>
                      <span className="shrink-0 font-mono text-size-badge tabular-nums text-muted-foreground">
                        {avg !== null
                          ? `${t('peerAvg')} ${avg.toFixed(1)}`
                          : (peer.inputPrice ?? '-')}
                      </span>
                    </span>
                  </span>

                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-body-sm font-semibold tabular-nums">
                      {peer.arenaScore ?? '-'}
                    </span>
                    <span className="block text-size-badge text-muted-foreground">
                      {peer.inputPrice ?? '-'}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 tablet:block"
                    aria-hidden
                  />
                </Link>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="mt-4 rounded-xl bg-muted/40 p-4 text-body-sm text-muted-foreground">
          {t('peersEmpty')}
        </p>
      )}
    </section>
  )
}

/** 官方与接入：官方文档、API Key 入口、一键导入配置与页面分享。 */
export function ModelOfficialSection({
  platform,
  prefillHref,
}: {
  platform?: VendorPlatform
  prefillHref: string | null
}) {
  const t = useTranslations('aiNews.modelPage')
  const td = useTranslations('aiNews.detailDialog')

  const actionClass =
    'flex items-center justify-between gap-3 rounded-xl bg-muted/40 px-3.5 py-3 text-body-sm font-medium transition-colors hover:bg-accent'

  return (
    <section className="flex flex-col rounded-2xl bg-card p-5 shadow-elevation-sm sm:p-6">
      <PanelHeading icon={<Globe className="h-4 w-4" aria-hidden />} title={t('officialTitle')} />
      <p className="mt-3 text-body-sm leading-relaxed text-muted-foreground">
        {platform?.note ?? t('officialFallback')}
      </p>

      {platform && (platform.docsUrl || platform.officialKeyUrl) ? (
        <div className="mt-4 space-y-2">
          {platform.docsUrl ? (
            <a href={platform.docsUrl} target="_blank" rel="noreferrer" className={actionClass}>
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-cyan-600 dark:text-cyan-300" aria-hidden />
                {td('officialDocs')}
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            </a>
          ) : null}
          {platform.officialKeyUrl ? (
            <a
              href={platform.officialKeyUrl}
              target="_blank"
              rel="noreferrer"
              className={actionClass}
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600 dark:text-indigo-300" aria-hidden />
                {td('getApiKey')}
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            </a>
          ) : null}
        </div>
      ) : null}

      {prefillHref ? (
        <Link
          href={prefillHref}
          className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-foreground px-4 py-2.5 text-body-sm font-semibold text-background transition-opacity hover:opacity-90"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden />
          {t('importCta')}
        </Link>
      ) : null}

      <div className="mt-4 space-y-2.5">
        <p className="text-size-caption leading-relaxed text-muted-foreground">{t('shareHint')}</p>
        <NewsModelCopyButton
          getValue={() => window.location.href}
          label={t('copyLink')}
          copiedLabel={t('copied')}
          className="w-fit"
        />
      </div>
    </section>
  )
}
