'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { CHART_BLUE, CHART_ORANGE, TYPE_STEPS } from '@ihui/design-tokens'
import { Button, TapTarget } from '@ihui/ui-react'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { Tooltip } from '@/components/feedback'
import {
  buildLeaderboardFrontier,
  frontierX,
  pickFrontierPriceTicks,
  type LeaderboardPriceMetric,
} from './frontier'

const VIEW_W = 800
const VIEW_H = 360
const PAD_L = 56
const PAD_R = 20
const PAD_T = 24
const PAD_B = 48
const PLOT_W = VIEW_W - PAD_L - PAD_R
const PLOT_H = VIEW_H - PAD_T - PAD_B

const METRICS: readonly LeaderboardPriceMetric[] = ['input', 'output', 'blend']

function formatPrice(value: number): string {
  if (value >= 100) return `$${Math.round(value)}`
  if (value >= 10) return `$${value.toFixed(1).replace(/\.0$/, '')}`
  return `$${value.toFixed(2).replace(/\.?0+$/, '')}`
}

interface Props {
  entries: LeaderboardEntry[]
  onSelect: (entry: LeaderboardEntry) => void
}

/**
 * 模型榜「性价比斩杀线」视图：价格越低、评分越高越好。
 * 把当前分类里同时具备评分与价格的模型摆进散点图，连线为当前价位最强模型；
 * 线下方的点都能找到更便宜（或同价）且更强的模型。
 */
export function LeaderboardFrontier({ entries, onSelect }: Props) {
  const t = useTranslations('aiNews')
  const metricLabels: Record<string, string> = {
    input: t('leaderboard.frontierMetricInput'),
    output: t('leaderboard.frontierMetricOutput'),
    blend: t('leaderboard.frontierMetricBlend'),
  }
  const [metric, setMetric] = React.useState<LeaderboardPriceMetric>('input')
  const result = React.useMemo(() => buildLeaderboardFrontier(entries, metric), [entries, metric])

  if (result.points.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center px-4 text-label text-muted-foreground">
        {t('leaderboard.frontierEmpty')}
      </div>
    )
  }

  const prices = result.points.map((point) => point.price)
  const scores = result.points.map((point) => point.score)
  const minPrice = Math.min(...prices)
  const maxPrice = Math.max(...prices)
  const rawMinScore = Math.min(...scores)
  const rawMaxScore = Math.max(...scores)
  const yStep = rawMaxScore - rawMinScore > 220 ? 50 : 25
  const yMin = Math.floor(rawMinScore / yStep) * yStep
  let yMax = Math.ceil(rawMaxScore / yStep) * yStep
  if (yMax <= yMin) yMax = yMin + yStep
  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4)
  const xTicks = pickFrontierPriceTicks(minPrice, maxPrice)
  const frontierIds = new Set(result.frontier.map((point) => point.entry.id))

  const xOf = (price: number) => frontierX(price, minPrice, maxPrice, PAD_L, PLOT_W)
  const yOf = (score: number) => PAD_T + PLOT_H - ((score - yMin) / (yMax - yMin)) * PLOT_H

  const linePath = result.frontier
    .map((point, index) => {
      const x = xOf(point.price)
      const y = yOf(point.score)
      return index === 0 ? `M ${x} ${y}` : ` H ${x} V ${y}`
    })
    .join(' ')

  return (
    <div className="space-y-3 px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-title font-semibold tracking-tight text-foreground">
            {t('leaderboard.frontierTitle')}
          </h3>
          <p className="mt-1 max-w-2xl text-caption leading-relaxed text-muted-foreground">
            {t('leaderboard.frontierDesc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-muted-soft p-0.5">
          {METRICS.map((item) => (
            <Button variant="ghost" size="auto" padX="2.5" padY="1"
              key={item}
              type="button"
              aria-pressed={metric === item}
              onClick={() => setMetric(item)}
              className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + ( metric === item ? 'rounded-md bg-cta text-caption font-medium text-cta-foreground' : 'rounded-md text-caption font-medium text-muted-foreground transition-colors hover:text-foreground' )}
            >
              {metricLabels[item] ?? item}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span>
          {t('leaderboard.frontierSummary', {
            total: result.points.length,
            onLine: result.frontier.length,
            beaten: result.dominatedBy.size,
          })}
        </span>
        {metric === 'blend' ? <span>{t('leaderboard.frontierMetricBlendHint')}</span> : null}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-md"
            style={{ backgroundColor: CHART_ORANGE }}
            aria-hidden
          />
          {t('leaderboard.frontierOnLine')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-md"
            style={{ backgroundColor: CHART_BLUE, opacity: 0.5 }}
            aria-hidden
          />
          {t('leaderboard.frontierBeaten')}
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg bg-muted-soft">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full min-w-[560px]"
          style={{ maxHeight: VIEW_H }}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={t('leaderboard.frontierTitle')}
          focusable="false"
        >
          {yTicks.map((value) => {
            const y = yOf(value)
            return (
              <g key={value}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={PAD_L + PLOT_W}
                  y2={y}
                  className="stroke-muted"
                  strokeWidth={0.5}
                  opacity={0.4}
                />
                <text
                  x={PAD_L - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-muted-foreground"
                  fontSize={TYPE_STEPS.badge.size}
                >
                  {Math.round(value)}
                </text>
              </g>
            )
          })}
          {xTicks.map((value) => {
            const x = xOf(value)
            return (
              <g key={value}>
                <line
                  x1={x}
                  y1={PAD_T}
                  x2={x}
                  y2={PAD_T + PLOT_H}
                  className="stroke-muted"
                  strokeWidth={0.5}
                  opacity={0.25}
                />
                <text
                  x={x}
                  y={PAD_T + PLOT_H + 16}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  fontSize={TYPE_STEPS.badge.size}
                >
                  {formatPrice(value)}
                </text>
              </g>
            )
          })}
          <text
            x={PAD_L + PLOT_W / 2}
            y={VIEW_H - 8}
            textAnchor="middle"
            className="fill-muted-foreground"
            fontSize={TYPE_STEPS.badge.size}
          >
            {t('leaderboard.frontierAxisPrice')}
          </text>
          <text
            x={14}
            y={PAD_T + PLOT_H / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${PAD_T + PLOT_H / 2})`}
            className="fill-muted-foreground"
            fontSize={TYPE_STEPS.badge.size}
          >
            {t('leaderboard.frontierAxisScore')}
          </text>

          <path
            d={linePath}
            fill="none"
            stroke={CHART_ORANGE}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {result.points.map((point) => {
            const isFrontier = frontierIds.has(point.entry.id)
            const dominator = result.dominatedBy.get(point.entry.id)
            const status = isFrontier
              ? t('leaderboard.frontierOnLine')
              : t('leaderboard.frontierDominatedBy', {
                  name: dominator?.entry.modelName ?? '',
                })
            const tip = t('leaderboard.frontierTooltip', {
              name: point.entry.modelName,
              price: formatPrice(point.price),
              score: point.score,
              status,
            })
            const x = xOf(point.price)
            const y = yOf(point.score)
            return (
              <Tooltip key={point.entry.id} content={tip}>
                <TapTarget asChild><circle
                  cx={x}
                  cy={y}
                  r={isFrontier ? 5 : 3.2}
                  fill={isFrontier ? CHART_ORANGE : CHART_BLUE}
                  opacity={isFrontier ? 1 : 0.38}
                  className="cursor-pointer"
                  onClick={() => onSelect(point.entry)}
                /></TapTarget>
              </Tooltip>
            )
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h4 className="text-caption font-semibold text-foreground">
          {t('leaderboard.frontierListTitle')}
        </h4>
        <span className="text-size-badge text-muted-foreground">
          {t('leaderboard.frontierClickHint')}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {result.frontier.map((point, index) => (
          <TapTarget
            key={point.entry.id}
            type="button"
            onClick={() => onSelect(point.entry)}
            className="flex items-center gap-2.5 rounded-lg bg-muted-soft px-3 py-2 text-left transition-colors hover:bg-accent"
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-card text-size-caption font-semibold tabular-nums text-muted-foreground">
              {point.entry.arenaRank ?? index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label font-medium text-foreground">
                {point.entry.modelName}
              </span>
              <span className="block truncate text-size-badge text-muted-foreground">
                {point.entry.vendor}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-label font-semibold tabular-nums text-foreground">
                {Math.round(point.score)}
              </span>
              <span className="block text-size-badge tabular-nums text-muted-foreground">
                {formatPrice(point.price)}/1M
              </span>
            </span>
          </TapTarget>
        ))}
      </div>
    </div>
  )
}
