// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Activity, Layers, Newspaper, RadioTower, ShieldCheck, Sparkles } from 'lucide-react'
import type { NewsEngineOverview } from '@ihui/shared/news'

import { useEngineTime } from './NewsEngineBadges'
import { StatusPill } from '@ihui/ui-react'

const CAPABILITY_KEYS = ['statsCap1', 'statsCap2', 'statsCap3', 'statsCap4', 'statsCap5'] as const

const STAT_ITEMS = [
  {
    key: 'sources',
    labelKey: 'statsSources',
    icon: RadioTower,
    tone: 'text-sky-600 dark:text-sky-300',
  },
  {
    key: 'items',
    labelKey: 'statsItems',
    icon: Newspaper,
    tone: 'text-violet-600 dark:text-violet-300',
  },
  {
    key: 'clusters',
    labelKey: 'statsClusters',
    icon: Layers,
    tone: 'text-amber-600 dark:text-amber-300',
  },
  {
    key: 'selectedItems',
    labelKey: 'statsSelected',
    icon: Sparkles,
    tone: 'text-emerald-600 dark:text-emerald-300',
  },
] as const

export function NewsEngineStats({ data }: { data: NewsEngineOverview }) {
  const t = useTranslations('aiNews')
  const time = useEngineTime()
  const { stats } = data
  const values: Record<(typeof STAT_ITEMS)[number]['key'], string> = {
    sources: `${stats.enabledSources}/${stats.sources}`,
    items: String(stats.items),
    clusters: String(stats.clusters),
    selectedItems: `${stats.selectedItems}/${stats.editorialItems}`,
  }
  const statLabel = (labelKey: string) => {
    switch (labelKey) {
      case 'statsSources':
        return t('newsEngine.statsSources')
      case 'statsItems':
        return t('newsEngine.statsItems')
      case 'statsClusters':
        return t('newsEngine.statsClusters')
      case 'statsSelected':
        return t('newsEngine.statsSelected')
      default:
        return labelKey
    }
  }

  return (
    <section
      aria-label={t('newsEngine.statsAria')}
      className="rounded-lg bg-card p-5 shadow-elevation-sm"
    >
      <div className="space-y-4">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-badge font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" aria-hidden />
              {t('newsEngine.statsOwnBadge')}
            </StatusPill>
            <span className="text-caption text-muted-foreground">
              {t('newsEngine.statsLastFetched', { time: time.time(stats.lastFetchedAt) })}
            </span>
          </div>
          <h2 className="section-title-sm tracking-tight text-foreground">
            {t('newsEngine.statsHeadline')}
          </h2>
          <p className="max-w-2xl text-caption leading-relaxed text-muted-foreground">
            {t('newsEngine.statsMethodology')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CAPABILITY_KEYS.map((item) => (
              <StatusPill
                key={item}
                className="inline-flex items-center gap-1 rounded-md bg-muted/70 px-2 py-0.5 text-badge font-medium text-muted-foreground"
              >
                <Activity className="h-2.5 w-2.5" aria-hidden />
                {item === 'statsCap1'
                  ? t('newsEngine.statsCap1')
                  : item === 'statsCap2'
                    ? t('newsEngine.statsCap2')
                    : item === 'statsCap3'
                      ? t('newsEngine.statsCap3')
                      : item === 'statsCap4'
                        ? t('newsEngine.statsCap4')
                        : t('newsEngine.statsCap5')}
              </StatusPill>
            ))}
          </div>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          {STAT_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <div key={item.key} className="rounded-xl bg-muted/50 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-caption text-muted-foreground">
                  <Icon className={`h-3.5 w-3.5 ${item.tone}`} aria-hidden />
                  {statLabel(item.labelKey)}
                </div>
                <p className="mt-1 text-title font-semibold tabular-nums tracking-tight text-foreground">
                  {values[item.key]}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
