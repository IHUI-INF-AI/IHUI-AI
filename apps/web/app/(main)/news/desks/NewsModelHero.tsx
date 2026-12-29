// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Minus, Sparkles, TrendingDown, TrendingUp, Zap } from 'lucide-react'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { CapabilityRadar } from '../ai-news/components/CapabilityRadar'
import { NewsModelCopyButton } from './NewsModelCopyButton'
import { StatusPill } from '@ihui/ui-react'

const CORNER_COLOR = '1px solid rgba(103,232,249,0.38)'
const TILE_STYLE = {
  background: 'rgba(255,255,255,0.045)',
  // 豁免类别：卡片内描边效果光,不是层级投影
  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
} as const

function vendorInitials(vendor: string): string {
  const cleaned = vendor.replace(/[^A-Za-z0-9\u4e00-\u9fff]/g, '').trim()
  return cleaned ? cleaned.slice(0, 2).toUpperCase() : 'AI'
}

function MetricTile({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: ReactNode
}) {
  return (
    <div className="min-w-0 rounded-xl px-3 py-2.5" style={TILE_STYLE}>
      <dt className="truncate text-size-badge text-slate-400">{label}</dt>
      <dd className="mt-1 font-mono text-title-3 font-semibold tracking-tight tabular-nums text-white">
        {children}
      </dd>
      {hint ? <div className="mt-0.5 truncate text-size-badge text-slate-500">{hint}</div> : null}
    </div>
  )
}

/** 模型详情页头图：深空 HUD 指挥舱，整合模型身份、关键指标、一键接入与五维能力矩阵。 */
export function NewsModelHero({
  entry,
  categoryLabel,
  subcategoryLabel,
  prefillHref,
}: {
  entry: LeaderboardEntry
  categoryLabel: string
  subcategoryLabel?: string
  prefillHref: string | null
}) {
  const t = useTranslations('aiNews.modelPage')
  const td = useTranslations('aiNews.detailDialog')
  const rankDelta = entry.rankDelta

  return (
    <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 shadow-elevation-md">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: [
            'linear-gradient(rgba(125,211,252,0.4) 1px, transparent 1px)',
            'linear-gradient(90deg, rgba(125,211,252,0.4) 1px, transparent 1px)',
          ].join(','),
          backgroundSize: '36px 36px',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-2xl bg-cyan-500/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 -right-20 h-80 w-80 rounded-2xl bg-indigo-500/25 blur-3xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute left-3 top-3 h-3.5 w-3.5"
        style={{ borderLeft: CORNER_COLOR, borderTop: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-3 h-3.5 w-3.5"
        style={{ borderRight: CORNER_COLOR, borderTop: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-3 left-3 h-3.5 w-3.5"
        style={{ borderBottom: CORNER_COLOR, borderLeft: CORNER_COLOR }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-3 right-3 h-3.5 w-3.5"
        style={{ borderBottom: CORNER_COLOR, borderRight: CORNER_COLOR }}
      />

      <div className="relative grid gap-6 p-5 sm:p-6 tablet-lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] tablet-lg:gap-8 tablet-lg:p-7">
        <div className="min-w-0">
          <div className="flex items-start gap-4">
            <div
              className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-lg font-bold tracking-tight text-cyan-100"
              style={{
                background:
                  'linear-gradient(145deg, rgba(34,211,238,0.22), rgba(99,102,241,0.2) 55%, rgba(15,23,42,0.6))',
                // 豁免类别：模型徽标光晕效果光,不是层级投影
                boxShadow:
                  'inset 0 0 0 1px rgba(103,232,249,0.28), 0 0 28px -8px rgba(34,211,238,0.65)',
              }}
              aria-hidden
            >
              <span>{vendorInitials(entry.vendor)}</span>
              {/* 豁免类别：状态点发光效果光 */}
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-xs bg-cyan-300 shadow-[0_0_8px_2px_rgba(34,211,238,0.7)]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPill toneClassName="gap-1.5 bg-cyan-400/10 text-size-badge font-semibold tracking-wide text-cyan-200 whitespace-normal">
                  <span className="relative flex h-1.5 w-1.5" aria-hidden>
                    <span className="absolute h-1.5 w-1.5 rounded-full bg-cyan-300/60 motion-safe:animate-ping" />
                    <span className="relative h-1.5 w-1.5 rounded-full bg-cyan-200" />
                  </span>
                  {t('eyebrow')}
                </StatusPill>
                <StatusPill toneClassName="bg-white/[0.08] text-size-badge text-slate-200 whitespace-normal">
                  {entry.vendor}
                </StatusPill>
                <StatusPill toneClassName="bg-white/[0.05] text-size-badge text-slate-300 font-normal whitespace-normal">
                  {categoryLabel}
                </StatusPill>
                {subcategoryLabel ? (
                  <StatusPill toneClassName="bg-white/[0.05] text-size-badge text-slate-300 font-normal whitespace-normal">
                    {subcategoryLabel}
                  </StatusPill>
                ) : null}
              </div>

              <h1 className="mt-2.5 break-words text-display font-semibold leading-tight tracking-tight text-white sm:text-3xl tablet-lg:text-size-hero-sm">
                {entry.modelName}
              </h1>
              <div className="mt-1.5 flex min-w-0 items-center gap-2">
                <code className="truncate font-mono text-size-caption text-slate-400">
                  {entry.modelId}
                </code>
                <NewsModelCopyButton
                  value={entry.modelId}
                  label={t('copyModelId')}
                  copiedLabel={t('copied')}
                  tone="dark"
                  compact
                />
              </div>
            </div>
          </div>

          <p className="mt-4 max-w-2xl text-body-sm leading-relaxed text-slate-300 sm:text-body">
            {entry.highlight || t('heroDesc')}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {/* 豁免类别：主按钮边缘发光效果光 */}
            {prefillHref ? (
              <Link
                href={prefillHref}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-body-sm font-semibold text-slate-950 shadow-[0_0_26px_-8px_rgba(34,211,238,0.75)] transition-colors hover:bg-cyan-50"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden />
                {t('importCta')}
              </Link>
            ) : null}
            {/* 豁免类别：次按钮内描边效果光 */}
            <Link
              href="/news/leaderboard"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.06] px-4 py-2.5 text-body-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
              style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.1)' }}
            >
              {t('viewAll')}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-2.5 tablet:grid-cols-4">
            <MetricTile label={td('arenaScore')}>
              {entry.arenaScore ?? '-'}
              {entry.scoreCi ? (
                <span className="ml-1 font-sans text-size-badge font-normal text-slate-400">
                  ±{entry.scoreCi}
                </span>
              ) : null}
            </MetricTile>
            <MetricTile label={td('rank')}>
              <span className="inline-flex items-baseline gap-1">
                {entry.arenaRank ? `#${entry.arenaRank}` : '-'}
                {rankDelta !== null && rankDelta > 0 ? (
                  <span className="inline-flex items-center gap-0.5 font-sans text-size-badge font-medium text-emerald-300">
                    <TrendingUp className="h-3 w-3" aria-hidden />
                    {rankDelta}
                  </span>
                ) : rankDelta !== null && rankDelta < 0 ? (
                  <span className="inline-flex items-center gap-0.5 font-sans text-size-badge font-medium text-rose-300">
                    <TrendingDown className="h-3 w-3" aria-hidden />
                    {Math.abs(rankDelta)}
                  </span>
                ) : rankDelta === 0 ? (
                  <Minus className="h-3 w-3 text-slate-400" aria-hidden />
                ) : null}
              </span>
            </MetricTile>
            <MetricTile label={t('priceLabel')}>
              <span className="text-size-title-lg">
                {entry.inputPrice ?? '-'}
                <span className="mx-1 text-slate-500">/</span>
                {entry.outputPrice ?? '-'}
              </span>
            </MetricTile>
            <MetricTile
              label={td('contextWindow')}
              hint={entry.maxOutput ? `${td('maxOutput')} ${entry.maxOutput}` : undefined}
            >
              {entry.contextWindow ?? '-'}
            </MetricTile>
          </dl>
        </div>

        <div className="min-w-0">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-title-5 font-semibold text-white">{t('capabilityTitle')}</h2>
              <p className="mt-0.5 text-size-badge text-slate-400">{t('capabilityDesc')}</p>
            </div>
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/80" aria-hidden />
          </div>
          {entry.capabilities ? (
            <CapabilityRadar capabilities={entry.capabilities} size={640} />
          ) : (
            <div
              className="rounded-xl px-4 py-8 text-center text-body-sm text-slate-400"
              style={TILE_STYLE}
            >
              {td('noCapabilityData')}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
