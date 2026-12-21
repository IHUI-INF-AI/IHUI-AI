'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ArrowUpRight, BookOpen, ExternalLink, KeyRound, Minus, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import { PageShell } from '@/components/common'
import type { LeaderboardEntry, LeaderboardCategory } from '@/lib/ai-news-api'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { NewsDeskNav } from '../NewsDeskNav'
import { CapabilityRadar } from '../ai-news/components/CapabilityRadar'
import { encodePrefill, getVendorPlatform } from '../ai-news/components/vendor-platforms'

const CATEGORY_LABEL_KEYS: Record<LeaderboardCategory, string> = {
  overall: 'categoryOverall',
  llm: 'categoryLlm',
  image: 'categoryImage',
  video: 'categoryVideo',
  multimodal: 'categoryMultimodal',
  audio: 'categoryAudio',
  embedding: 'categoryEmbedding',
  agent: 'categoryAgent',
}

const SUBCATEGORY_LABEL_KEYS: Record<string, string> = {
  general: 'subcatGeneral',
  coding: 'subcatCoding',
  reasoning: 'subcatReasoning',
}

/** 模型独立详情页视图：由客户端 i18n 提供五语正文，数据由服务端组件注入。 */
export function NewsModelDeskView({
  entry,
  peers,
}: {
  entry: LeaderboardEntry | null
  peers: LeaderboardEntry[]
}) {
  const t = useTranslations('aiNews.modelPage')
  const td = useTranslations('aiNews.detailDialog')
  const tl = useTranslations('aiNews.leaderboard')

  const shell = (body: ReactNode) => (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-4 px-4 py-4 sm:px-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-300">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        <NewsDeskNav />
      </div>
      {body}
    </PageShell>
  )

  if (!entry) {
    return shell(
      <section className="rounded-2xl bg-card p-8 text-center shadow-elevation-sm">
        <h1 className="text-title-3 font-semibold">{t('notFoundTitle')}</h1>
        <p className="mx-auto mt-2 max-w-md text-body-sm text-muted-foreground">{t('notFoundDesc')}</p>
        <Link
          href="/news/leaderboard"
          className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-foreground px-4 py-2 text-body-sm font-medium text-background transition-opacity hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('back')}
        </Link>
      </section>,
    )
  }

  const platform = getVendorPlatform(entry.vendor)
  const categoryLabel = tl(CATEGORY_LABEL_KEYS[entry.category] ?? 'categoryOverall')
  const subcategoryKey = entry.subcategory ? SUBCATEGORY_LABEL_KEYS[entry.subcategory] : undefined
  const prefillHref =
    platform && platform.defaultBaseUrl
      ? `/settings/llm?prefill=${encodePrefill({
          providerCode: platform.providerCode,
          name: `${entry.vendor} ${entry.modelName}`,
          baseUrlOverride: platform.defaultBaseUrl,
          apiFormat: platform.apiFormat,
          modelName: entry.modelName,
          vendor: entry.vendor,
        })}`
      : null

  const rankDelta = entry.rankDelta
  const paramRows = [
    { label: td('arenaScore'), value: entry.arenaScore ? `${entry.arenaScore}${entry.scoreCi ? ` ±${entry.scoreCi}` : ''}` : null },
    { label: td('rank'), value: entry.arenaRank ? `#${entry.arenaRank}` : null },
    {
      label: td('rankDelta'),
      value:
        rankDelta !== null
          ? rankDelta > 0
            ? `↑${rankDelta}`
            : rankDelta < 0
              ? `↓${Math.abs(rankDelta)}`
              : td('stable')
          : null,
    },
    { label: td('winRate'), value: entry.winRate ? `${entry.winRate.toFixed(1)}%` : null },
    { label: td('voteCount'), value: entry.voteCount ? entry.voteCount.toLocaleString() : null },
    { label: td('contextWindow'), value: entry.contextWindow },
    { label: td('maxOutput'), value: entry.maxOutput },
    { label: td('inputPrice'), value: entry.inputPrice },
    { label: td('outputPrice'), value: entry.outputPrice },
    { label: td('releaseDate'), value: entry.releaseDate },
    { label: td('license'), value: entry.license },
  ].filter((row) => row.value)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: entry.modelName,
    applicationCategory: 'AI Model',
    operatingSystem: 'Web',
    description: entry.highlight ?? t('heroDesc'),
    author: { '@type': 'Organization', name: entry.vendor },
    ...(entry.arenaScore
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: entry.arenaScore,
            bestRating: 1600,
            ratingCount: entry.voteCount ?? 1,
          },
        }
      : {}),
  }

  return shell(
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <nav aria-label={t('breadcrumbAria')}>
        <Link
          href="/news/leaderboard"
          className="inline-flex items-center gap-1 text-body-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          {t('back')}
        </Link>
      </nav>

      <header className="rounded-2xl bg-card p-5 shadow-elevation-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-foreground px-2 py-0.5 text-badge font-semibold tracking-wider text-background">
                {t('eyebrow')}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-badge font-medium text-muted-foreground">
                {entry.vendor}
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-badge font-medium text-muted-foreground">
                {categoryLabel}
              </span>
              {subcategoryKey ? (
                <span className="rounded-md bg-muted px-2 py-0.5 text-badge font-medium text-muted-foreground">
                  {tl(subcategoryKey)}
                </span>
              ) : null}
            </div>
            <div className="space-y-1">
              <h1 className="text-title-2 font-semibold tracking-tight">{entry.modelName}</h1>
              <p className="font-mono text-size-caption text-muted-foreground">{entry.modelId}</p>
            </div>
            <p className="max-w-3xl text-body-sm text-muted-foreground">{entry.highlight || t('heroDesc')}</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {prefillHref ? (
              <Link
                href={prefillHref}
                className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-3.5 py-2 text-body-sm font-medium text-background transition-opacity hover:opacity-90"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden />
                {t('importCta')}
              </Link>
            ) : null}
            <Link
              href="/news/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3.5 py-2 text-body-sm font-medium transition-colors hover:bg-accent"
            >
              {t('viewAll')}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-muted/60 p-3">
            <dt className="text-size-caption text-muted-foreground">{td('arenaScore')}</dt>
            <dd className="mt-1 flex items-baseline gap-1 text-title-3 font-semibold tabular-nums">
              {entry.arenaScore ?? '-'}
              {entry.scoreCi ? <span className="text-size-badge font-normal text-muted-foreground">±{entry.scoreCi}</span> : null}
            </dd>
          </div>
          <div className="rounded-xl bg-muted/60 p-3">
            <dt className="text-size-caption text-muted-foreground">{td('rank')}</dt>
            <dd className="mt-1 flex items-center gap-1.5 text-title-3 font-semibold tabular-nums">
              {entry.arenaRank ? `#${entry.arenaRank}` : '-'}
              {rankDelta !== null && rankDelta > 0 ? (
                <span className="inline-flex items-center text-size-badge font-medium text-emerald-600">
                  <TrendingUp className="h-3 w-3" aria-hidden />
                  {rankDelta}
                </span>
              ) : rankDelta !== null && rankDelta < 0 ? (
                <span className="inline-flex items-center text-size-badge font-medium text-rose-600">
                  <TrendingDown className="h-3 w-3" aria-hidden />
                  {Math.abs(rankDelta)}
                </span>
              ) : rankDelta === 0 ? (
                <Minus className="h-3 w-3 text-muted-foreground" aria-hidden />
              ) : null}
            </dd>
          </div>
          <div className="rounded-xl bg-muted/60 p-3">
            <dt className="text-size-caption text-muted-foreground">{td('inputPrice')} / {td('outputPrice')}</dt>
            <dd className="mt-1 text-body-sm font-semibold tabular-nums">
              {entry.inputPrice ?? '-'} <span className="text-muted-foreground">/</span> {entry.outputPrice ?? '-'}
            </dd>
          </div>
          <div className="rounded-xl bg-muted/60 p-3">
            <dt className="text-size-caption text-muted-foreground">{td('contextWindow')}</dt>
            <dd className="mt-1 text-body-sm font-semibold tabular-nums">{entry.contextWindow ?? '-'}</dd>
          </div>
        </dl>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <h2 className="text-title-5 font-semibold">{t('paramsTitle')}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {paramRows.map((row) => (
              <div key={row.label} className="min-w-0">
                <dt className="text-size-caption text-muted-foreground">{row.label}</dt>
                <dd className="mt-0.5 break-words text-body-sm font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <h2 className="text-title-5 font-semibold">{t('capabilityTitle')}</h2>
          <p className="mt-1 text-size-caption text-muted-foreground">{t('capabilityDesc')}</p>
          {entry.capabilities ? (
            <div className="mt-2 flex justify-center">
              <CapabilityRadar capabilities={entry.capabilities} size={220} />
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-muted/60 p-4 text-center text-body-sm text-muted-foreground">
              {td('noCapabilityData')}
            </p>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <h2 className="text-title-5 font-semibold">{t('peersTitle')}</h2>
          <p className="mt-1 text-size-caption text-muted-foreground">{t('peersDesc')}</p>
          {peers.length > 0 ? (
            <ol className="mt-3 divide-y divide-line-divider">
              {peers.map((peer, index) => (
                <li key={peer.id}>
                  <Link
                    href={`/news/models/${encodeURIComponent(peer.modelId || peer.id)}`}
                    className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-accent/60"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted text-size-caption font-bold tabular-nums">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-sm font-medium">{peer.modelName}</span>
                      <span className="block truncate text-size-caption text-muted-foreground">{peer.vendor}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-body-sm font-semibold tabular-nums">{peer.arenaScore ?? '-'}</span>
                      <span className="block text-size-badge text-muted-foreground">{peer.inputPrice ?? '-'}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 rounded-xl bg-muted/60 p-4 text-body-sm text-muted-foreground">{t('peersEmpty')}</p>
          )}
        </section>

        <section className="rounded-2xl bg-card p-5 shadow-elevation-sm">
          <h2 className="text-title-5 font-semibold">{t('officialTitle')}</h2>
          <p className="mt-1 text-body-sm text-muted-foreground">{platform?.note ?? t('officialFallback')}</p>
          {platform && (platform.docsUrl || platform.officialKeyUrl) ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {platform.docsUrl ? (
                <a
                  href={platform.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-body-sm font-medium transition-colors hover:bg-accent"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden />
                  {td('officialDocs')}
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              ) : null}
              {platform.officialKeyUrl ? (
                <a
                  href={platform.officialKeyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-body-sm font-medium transition-colors hover:bg-accent"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden />
                  {td('getApiKey')}
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              ) : null}
            </div>
          ) : null}
          <p className="mt-4 text-size-caption text-muted-foreground">{t('shareHint')}</p>
        </section>
      </div>
    </>,
  )
}