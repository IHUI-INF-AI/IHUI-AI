// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Activity,
  BarChart3,
  Globe2,
  Layers,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import raw from '@/data/authoritative-leaderboard.json'
import { apiOrThrow } from '@/lib/api'
import { Tooltip } from '@/components/feedback'
import { formatTokens, MetricCard, ModelLinkProvider, type Data } from './benchmark-shared'
import {
  AaTable,
  BoardsTable,
  CrossTable,
  LmarenaTable,
  OpenRouterTable,
  OverallAllTable,
  SourcesFooter,
} from './benchmark-tables'

const VIEWS = [
  { key: 'overall' as const, labelKey: 'viewOverall', icon: Trophy },
  { key: 'cross' as const, labelKey: 'viewCross', icon: BarChart3 },
  { key: 'aa' as const, labelKey: 'viewAa', icon: Sparkles },
  { key: 'lmarena' as const, labelKey: 'viewLmArena', icon: Users },
  { key: 'openrouter' as const, labelKey: 'viewOpenRouter', icon: Activity },
  { key: 'boards' as const, labelKey: 'viewBoards', icon: Layers },
]

export function AuthoritativeBenchmark({
  modelLinker,
}: {
  modelLinker?: (model: string) => string | undefined
} = {}) {
  const t = useTranslations('aiNews.authority')
  const [view, setView] = React.useState<(typeof VIEWS)[number]['key']>('overall')
  const [data, setData] = React.useState<Data>(raw as Data)

  React.useEffect(() => {
    let cancelled = false
    apiOrThrow<Data>('/api/ai-world/authoritative-leaderboard')
      .then((next) => {
        if (cancelled) return
        if (next?.schemaVersion && Array.isArray(next.cross) && next.cross.length > 0) {
          setData(next)
        }
      })
      .catch(() => {
        // 接口不可用时保留构建期内置底稿，页面仍可用。
      })
    return () => {
      cancelled = true
    }
  }, [])

  const consensus = data.cross?.[0]
  const overallTop = (data.overallAll ?? [])[0]
  const aaTop = data.aa[0]
  const lmTop = data.lmarena.overall[0]
  const lmCnTop = data.lmarena.chinese[0]
  const orTop = data.openrouter[0]

  return (
    <ModelLinkProvider linker={modelLinker}>
      <Card>
        <CardContent className="space-y-3 p-3 min-[640px]:p-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-semibold">
                <Trophy className="h-4 w-4" />
                <span>{t('title')}</span>
              </h2>
              <p className="mt-0.5 text-label text-muted-foreground">{t('subtitle')}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5 text-label text-muted-foreground/70">
              <Tooltip
                content={t('scheduleTooltip', {
                  schedule: data.refresh.schedule,
                  timezone: data.refresh.timezone,
                })}
              >
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-badge font-medium ${
                    data.refresh.mode === 'auto'
                      ? data.refresh.stale
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  <RefreshCw className="h-3 w-3" />
                  {data.refresh.mode === 'auto'
                    ? data.refresh.stale
                      ? t('syncStale')
                      : t('syncAuto')
                    : t('syncSnapshot')}
                </span>
              </Tooltip>
              <span className="hidden shrink-0 min-[640px]:inline">
                {t('updated', { date: data.generatedAt.slice(0, 10) })}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 min-[1024px]:grid-cols-4">
            <MetricCard
              label={t('topOverallLabel')}
              value={overallTop?.model ?? '—'}
              detail={t('topOverallDetail', {
                percentile: overallTop ? overallTop.averagePercentile.toFixed(1) : '—',
                coverage: overallTop?.coverage ?? 0,
                crossRank: consensus?.rank ?? '—',
              })}
            />
            <MetricCard
              label={t('topAALabel')}
              value={aaTop?.model ?? '—'}
              detail={t('topAADetail', {
                score: aaTop?.score.toFixed(1) ?? '—',
                rank: aaTop?.rank ?? '—',
              })}
            />
            <MetricCard
              label={t('topLMLabel')}
              value={lmTop?.model ?? '—'}
              detail={t('topLMDetail', {
                score: lmTop?.score.toFixed(1) ?? '—',
                rank: lmCnTop?.rank ?? '—',
                model: lmCnTop?.model ?? '',
              })}
            />
            <MetricCard
              label={t('topORLabel')}
              value={orTop?.model ?? '—'}
              detail={t('topORDetail', {
                tokens: orTop ? formatTokens(orTop.tokens) : '—',
                share: orTop ? (orTop.share * 100).toFixed(1) : '—',
              })}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-card p-1">
            {VIEWS.map((v) => {
              const Icon = v.icon
              const active = view === v.key
              return (
                <Button size="auto"
                  variant="bare"
                  key={v.key}
                  type="button"
                  onClick={() => setView(v.key)}
                  className={`font-[weight:inherit] inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-label transition-colors ${
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t(v.labelKey)}</span>
                </Button>
              )
            })}
          </div>

          {view === 'overall' ? <OverallAllTable data={data} /> : null}
          {view === 'cross' ? <CrossTable data={data} /> : null}
          {view === 'aa' ? <AaTable data={data} /> : null}
          {view === 'lmarena' ? <LmarenaTable data={data} /> : null}
          {view === 'openrouter' ? <OpenRouterTable data={data} /> : null}
          {view === 'boards' ? <BoardsTable data={data} /> : null}

          <div className="flex items-start gap-1.5 rounded-md bg-muted/40 px-2.5 py-2 text-caption leading-relaxed text-muted-foreground">
            <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t('methodology')}</span>
          </div>

          <SourcesFooter data={data} />
        </CardContent>
      </Card>
    </ModelLinkProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
