'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { PageShell } from '@/components/common'
import type { LeaderboardEntry, LeaderboardCategory } from '@/lib/ai-news-api'
import type { ModelAuthorityProfile } from '@/lib/ai-news-api/model-authority'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { NewsDeskActions, NewsDeskNav } from '../NewsDeskNav'
import { encodePrefill, getVendorPlatform } from '../ai-news/components/vendor-platforms'
import { NewsModelAuthority } from './NewsModelAuthority'
import { NewsModelHero } from './NewsModelHero'
import { ModelOfficialSection, ModelParamsSection, ModelPeersSection } from './NewsModelSections'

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

/** 模型独立详情页视图：客户端 i18n 提供五语正文，数据由服务端组件注入。 */
export function NewsModelDeskView({
  entry,
  peers,
  authorityProfile,
  authorityGeneratedAt,
}: {
  entry: LeaderboardEntry | null
  peers: LeaderboardEntry[]
  authorityProfile: ModelAuthorityProfile | null
  authorityGeneratedAt: string | null
}) {
  const t = useTranslations('aiNews.modelPage')
  const td = useTranslations('aiNews.detailDialog')
  const tl = useTranslations('aiNews.leaderboard')

  const shell = (body: ReactNode) => (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-5 px-4 py-5 sm:px-6"
    >
      <div className="flex items-center justify-end gap-2">
        <NewsDeskActions />
      </div>
      <NewsDeskNav />
      {body}
    </PageShell>
  )

  if (!entry) {
    return shell(
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-8 text-center text-slate-100 shadow-elevation-md">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-2xl bg-cyan-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-2xl bg-indigo-500/25 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-md flex-col items-center">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl text-cyan-200"
            style={{
              background: 'rgba(255,255,255,0.06)',
              // 豁免类别：模型中心空态图标内描边，非层级投影
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)',
            }}
          >
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <h1 className="mt-4 text-title-2 font-semibold tracking-tight text-white">
            {t('notFoundTitle')}
          </h1>
          <p className="mt-2 text-body-sm leading-relaxed text-slate-300">{t('notFoundDesc')}</p>
          <Link
            href="/news/leaderboard"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-body-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t('back')}
          </Link>
        </div>
      </section>,
    )
  }

  const platform = getVendorPlatform(entry.vendor)
  const categoryLabel = tl(CATEGORY_LABEL_KEYS[entry.category] ?? 'categoryOverall')
  const subcategoryKey = entry.subcategory ? SUBCATEGORY_LABEL_KEYS[entry.subcategory] : undefined
  const subcategoryLabel = subcategoryKey ? tl(subcategoryKey) : undefined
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
  const paramRows = (
    [
      {
        label: td('arenaScore'),
        value: entry.arenaScore
          ? `${entry.arenaScore}${entry.scoreCi ? ` ±${entry.scoreCi}` : ''}`
          : null,
      },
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
    ] as Array<{ label: string; value: string | null }>
  ).filter((row): row is { label: string; value: string } => Boolean(row.value))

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
      <nav aria-label={t('breadcrumbAria')} className="-ml-2">
        <Link
          href="/news/leaderboard"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-body-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          {t('back')}
        </Link>
      </nav>

      <NewsModelHero
        entry={entry}
        categoryLabel={categoryLabel}
        subcategoryLabel={subcategoryLabel}
        prefillHref={prefillHref}
      />

      <div className="grid gap-4 tablet-lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <ModelParamsSection rows={paramRows} />
        <ModelOfficialSection platform={platform ?? undefined} prefillHref={prefillHref} />
      </div>

      {authorityProfile ? (
        <NewsModelAuthority
          modelName={entry.modelName}
          profile={authorityProfile}
          generatedAt={authorityGeneratedAt}
        />
      ) : null}

      <ModelPeersSection peers={peers} />
    </>,
  )
}
