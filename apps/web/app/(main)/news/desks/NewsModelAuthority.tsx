// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { buttonVariants } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useLocale, useTranslations } from 'next-intl'
import { BarChart3, Radar } from 'lucide-react'
import type { AiWorldLeaderboardSourceId } from '@ihui/types'
import {
  hasModelAuthority,
  type ModelAuthorityProfile,
  type ModelAuthoritySourceRank,
} from '@/lib/ai-news-api/model-authority'
import {
  SOURCE_LABEL,
  SOURCE_ORDER,
  formatContext,
  formatPrice,
  formatTokens,
  formatVotes,
} from '../ai-world/benchmark-shared'
import { PanelHeading } from './NewsModelSections'

function Tile({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`rounded-xl bg-muted-soft p-3.5 ${className}`}>
      <p className="text-size-badge font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}

function RankHead({
  rank,
  total,
  trailing,
}: {
  rank: number
  total: number
  trailing?: ReactNode
}) {
  return (
    <div className="mt-1 flex items-baseline gap-1.5">
      <span className="text-display font-semibold tabular-nums">#{rank}</span>
      <span className="text-size-caption tabular-nums text-muted-foreground">/ {total}</span>
      {trailing ? (
        <span className="ml-auto text-label font-semibold tabular-nums">{trailing}</span>
      ) : null}
    </div>
  )
}

function MatchedAs({ model, original }: { model: string; original: string }) {
  const t = useTranslations('aiNews.modelCenter')
  if (model === original) return null
  return (
    <p
      className="mt-2 truncate text-size-badge text-muted-foreground/80"
      data-tooltip={t('authorityMatchedAs', { model })}
    >
      {t('authorityMatchedAs', { model })}
    </p>
  )
}

function sourceEntries(
  sources: Partial<Record<AiWorldLeaderboardSourceId, ModelAuthoritySourceRank>> | undefined,
): Array<[AiWorldLeaderboardSourceId, ModelAuthoritySourceRank]> {
  const entries: Array<[AiWorldLeaderboardSourceId, ModelAuthoritySourceRank]> = []
  for (const id of SOURCE_ORDER) {
    const rank = sources?.[id]
    if (rank) entries.push([id, rank])
  }
  return entries
}

/**
 * 模型详情页的九源权威榜坐标：同一模型在官方榜上的位次与站内 Arena 分数并列展示，
 * 明确声明两者口径不同，不改写任何官方分数。
 */
export function NewsModelAuthority({
  modelName,
  profile,
  generatedAt,
}: {
  modelName: string
  profile: ModelAuthorityProfile
  generatedAt: string | null
}) {
  const t = useTranslations('aiNews.modelCenter')
  const locale = useLocale()
  const hasAny = hasModelAuthority(profile)
  const sourceRanks = sourceEntries(profile.overall?.sources)

  return (
    <section
      aria-labelledby="model-authority-title"
      className="rounded-2xl bg-card p-5 shadow-elevation-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div id="model-authority-title">
          <PanelHeading
            icon={<BarChart3 className="h-4 w-4" aria-hidden />}
            title={t('authorityTitle')}
            desc={t('authorityDesc')}
          />
        </div>
        <Link
          href="/news/leaderboard?view=authoritative"
          className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1 rounded-lg text-body-sm font-medium text-primary hover:bg-accent hover:text-primary')}
        >
          {t('authorityCta')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      {!hasAny ? (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-xl bg-muted-soft px-4 py-[calc(var(--spacing-2xl)_+_var(--spacing-xs))] text-center">
          <Radar className="h-5 w-5 text-muted-foreground" aria-hidden />
          <p className="max-w-xl text-body-sm text-muted-foreground">{t('authorityEmpty')}</p>
        </div>
      ) : (
        <div className="mt-4 grid gap-2.5 tablet:grid-cols-2 tablet-lg:grid-cols-3">
          {profile.overall ? (
            <Tile label={t('authorityOverall')} className="tablet:col-span-2 tablet-lg:col-span-1">
              <RankHead rank={profile.overall.rank} total={profile.overall.total} />
              <p className="mt-1 text-size-caption tabular-nums text-muted-foreground">
                {t('authorityPercentile', {
                  value: profile.overall.averagePercentile.toFixed(1),
                })}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-size-badge">
                <span
                  className={`rounded-md px-1.5 py-0.5 font-medium ${
                    profile.overall.tier === 'main'
                      ? 'bg-info-tint text-cyan-700 dark:text-cyan-300'
                      : 'bg-warning-tint text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {profile.overall.tier === 'main' ? t('mainTier') : t('longtailTier')}
                </span>
                <span className="text-muted-foreground">
                  {t('coverage', { count: profile.overall.coverage })}
                </span>
              </div>
              {sourceRanks.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {sourceRanks.map(([id, rank]) => (
                    <span
                      key={id}
                      className="rounded-md bg-muted-soft px-1.5 py-0.5 text-size-badge tabular-nums text-muted-foreground"
                    >
                      {SOURCE_LABEL[id]} #{rank.rank}
                    </span>
                  ))}
                </div>
              ) : null}
              <MatchedAs model={profile.overall.model} original={modelName} />
            </Tile>
          ) : null}

          {profile.cross ? (
            <Tile label={t('authorityCross')}>
              <RankHead rank={profile.cross.rank} total={profile.cross.total} />
              <p className="mt-1 text-size-badge text-muted-foreground">
                {t('authorityCrossHint')}
              </p>
              <div className="mt-2 space-y-1 text-size-caption tabular-nums">
                {profile.cross.aa ? (
                  <p>
                    AA #{profile.cross.aa.rank}
                    {profile.cross.aa.score !== null
                      ? ` · ${profile.cross.aa.score.toFixed(1)}`
                      : ''}
                  </p>
                ) : null}
                {profile.cross.lm ? (
                  <p>
                    LMArena #{profile.cross.lm.rank}
                    {profile.cross.lm.score !== null
                      ? ` · ${profile.cross.lm.score.toFixed(1)} Elo`
                      : ''}
                  </p>
                ) : null}
                {profile.cross.or ? (
                  <p>
                    OpenRouter #{profile.cross.or.rank}
                    {profile.cross.or.tokens !== null
                      ? ` · ${formatTokens(profile.cross.or.tokens)}`
                      : ''}
                  </p>
                ) : null}
              </div>
              <MatchedAs model={profile.cross.model} original={modelName} />
            </Tile>
          ) : null}

          {profile.aa ? (
            <Tile label={t('authorityAa')}>
              <RankHead
                rank={profile.aa.rank}
                total={profile.aa.total}
                trailing={profile.aa.score.toFixed(1)}
              />
              {profile.aa.contextWindow !== null || profile.aa.inputPrice !== null ? (
                <p className="mt-1 text-size-badge tabular-nums text-muted-foreground">
                  {t('authorityContextPrice', {
                    context: formatContext(profile.aa.contextWindow) ?? '—',
                    price: `${formatPrice(profile.aa.inputPrice) ?? '—'} / ${formatPrice(profile.aa.outputPrice) ?? '—'}`,
                  })}
                </p>
              ) : null}
              <MatchedAs model={profile.aa.model} original={modelName} />
            </Tile>
          ) : null}

          {profile.lmarena ? (
            <Tile label={t('authorityLmarena')}>
              {profile.lmarena.overall ? (
                <>
                  <RankHead
                    rank={profile.lmarena.overall.rank}
                    total={profile.lmarena.overall.total}
                    trailing={profile.lmarena.overall.score.toFixed(1)}
                  />
                  <p className="mt-1 text-size-badge text-muted-foreground">
                    {t('authorityOverallShort')}
                    {profile.lmarena.overall.votes !== null
                      ? ` · ${t('authorityVotes', { votes: formatVotes(profile.lmarena.overall.votes, locale) })}`
                      : ''}
                  </p>
                </>
              ) : null}
              {profile.lmarena.chinese ? (
                <p className="mt-2 text-size-caption tabular-nums text-muted-foreground">
                  {t('authorityChinese')} #{profile.lmarena.chinese.rank} ·{' '}
                  {profile.lmarena.chinese.score.toFixed(1)}
                  {profile.lmarena.chinese.votes !== null
                    ? ` · ${t('authorityVotes', { votes: formatVotes(profile.lmarena.chinese.votes, locale) })}`
                    : ''}
                </p>
              ) : null}
              <MatchedAs
                model={profile.lmarena.overall?.model ?? profile.lmarena.chinese?.model ?? ''}
                original={modelName}
              />
            </Tile>
          ) : null}

          {profile.openrouter ? (
            <Tile label={t('authorityOpenrouter')}>
              <RankHead rank={profile.openrouter.rank} total={profile.openrouter.total} />
              <p className="mt-1 text-size-caption tabular-nums text-muted-foreground">
                {formatTokens(profile.openrouter.tokens)} tokens ·{' '}
                {(profile.openrouter.share * 100).toFixed(1)}%
              </p>
              <MatchedAs model={profile.openrouter.model} original={modelName} />
            </Tile>
          ) : null}
        </div>
      )}

      {generatedAt && hasAny ? (
        <p className="mt-3 text-right text-size-badge text-muted-foreground">
          {t('authoritySnapshot', { date: generatedAt.slice(0, 10) })}
        </p>
      ) : null}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
