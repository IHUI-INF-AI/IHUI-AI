// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BarChart3, Layers3, Sparkles } from 'lucide-react'
import { PageShell } from '@/components/common'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { buildModelDetailHrefResolver } from '@/lib/ai-news-api/model-authority'
import { NewsDeskActions, NewsDeskNav } from '../NewsDeskNav'
import { Leaderboard } from '../ai-news/components/Leaderboard'
import { AuthoritativeBenchmark } from '../ai-world/AuthoritativeBenchmark'

type ModelCenterView = 'overall' | 'authoritative'

/**
 * 统一模型中心：站内综合榜（Arena / 价格 / 五维能力）与九源全球权威榜共用一个入口，
 * 不再在 AI 世界和信息流页面重复展示第二套排行榜。
 */
export function NewsModelCenter({
  entries,
  initialView = 'overall',
}: {
  entries: LeaderboardEntry[]
  initialView?: ModelCenterView
}) {
  const t = useTranslations('aiNews.modelCenter')
  const [view, setView] = useState<ModelCenterView>(initialView)
  const resolveDetailHref = useMemo(() => buildModelDetailHrefResolver(entries), [entries])

  function switchView(next: ModelCenterView) {
    if (next === view) return
    setView(next)
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (next === 'authoritative') url.searchParams.set('view', 'authoritative')
    else url.searchParams.delete('view')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const tabs: Array<{
    key: ModelCenterView
    label: string
    hint: string
    icon: typeof Layers3
  }> = [
    { key: 'overall', label: t('overall'), hint: t('overallHint'), icon: Layers3 },
    {
      key: 'authoritative',
      label: t('authoritative'),
      hint: t('authoritativeHint'),
      icon: BarChart3,
    },
  ]

  return (
    <PageShell
      back={false}
      padded={false}
      className="news-desk mx-auto w-full max-w-[1120px] space-y-5 px-4 py-5 sm:px-6"
    >
      <div className="flex items-center justify-end gap-2">
        <NewsDeskActions />
      </div>
      <NewsDeskNav />

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-slate-100 shadow-elevation-md sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(148,163,184,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.35) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="relative">
          <div className="flex items-center gap-2 text-size-badge font-semibold uppercase tracking-[0.18em] text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {t('eyebrow')}
          </div>
          <h1 className="mt-2 text-display font-semibold leading-tight tracking-tight text-white sm:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-2 max-w-3xl text-body-sm leading-relaxed text-slate-300">
            {t('subtitle')}
          </p>

          <div role="tablist" aria-label={t('tabAria')} className="mt-5 grid gap-2 sm:grid-cols-2">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const active = view === tab.key
              return (
                <Button
                  variant="bare"
                  size="auto"
                  key={tab.key}
                  type="button"
                  role="tab"
                  id={`model-center-tab-${tab.key}`}
                  aria-selected={active}
                  aria-controls={`model-center-panel-${tab.key}`}
                  onClick={() => switchView(tab.key)}
                  className={`flex items-center gap-3 rounded-md px-3.5 py-3 text-left transition-colors ${
                    active ? 'text-white' : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          background: 'rgba(255,255,255,0.09)',
                          // 豁免类别：选中态内描边效果光,不是层级投影
                          boxShadow: 'inset 0 0 0 1px rgba(103,232,249,0.38)',
                        }
                      : { background: 'rgba(255,255,255,0.03)' }
                  }
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      active ? 'bg-cyan-400/15 text-cyan-200' : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-label font-semibold">{tab.label}</span>
                    <span className="mt-0.5 block text-size-badge text-slate-400">{tab.hint}</span>
                  </span>
                </Button>
              )
            })}
          </div>
        </div>
      </section>

      {view === 'overall' ? (
        <div
          id="model-center-panel-overall"
          role="tabpanel"
          aria-labelledby="model-center-tab-overall"
          className="scroll-mt-4"
        >
          <Leaderboard entries={entries} />
        </div>
      ) : (
        <div
          id="model-center-panel-authoritative"
          role="tabpanel"
          aria-labelledby="model-center-tab-authoritative"
          className="scroll-mt-4"
        >
          <AuthoritativeBenchmark modelLinker={resolveDetailHref} />
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
