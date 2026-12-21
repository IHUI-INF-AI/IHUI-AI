// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import {
  ArrowRight,
  ExternalLink,
  Flame,
  Globe2,
  Newspaper,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react'
import {
  applyLeaderboardSlice,
  leaderboardEntryTraits,
  summarizeLeaderboardInsights,
  type LeaderboardInsightEntry,
  type NewsResetOverview,
} from '@ihui/shared/news'
import { fetchAiFeedItems, fetchAllLeaderboardEntries } from '@/lib/ai-news-api'
import { safeApi } from '@/lib/ai-news-api/http'

export const metadata: Metadata = {
  title: 'AI News, Model Leaderboard & Quota Reset Radar | IHUI AI',
  description:
    'English gateway to IHUI AI News: multi-source AI headlines, an arena-style model leaderboard with open-weight, China and best-value slices, and a five-provider quota reset radar.',
  alternates: {
    canonical: '/en/news',
    languages: {
      'x-default': '/en/news',
      en: '/en/news',
      'zh-CN': '/news/ai-news',
    },
  },
  openGraph: {
    title: 'AI News, Model Leaderboard & Quota Reset Radar | IHUI AI',
    description:
      'Multi-source AI headlines, model leaderboard slices and quota reset monitoring — with Markdown and JSON endpoints for agents.',
    url: 'https://www.aizhs.top/en/news',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/og-image-en.jpg',
        width: 1200,
        height: 630,
        alt: 'IHUI AI News — Model Leaderboard & Quota Reset Radar',
        type: 'image/jpeg',
      },
    ],
  },
}

function byScore<T extends LeaderboardInsightEntry>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (b.arenaScore ?? -Infinity) - (a.arenaScore ?? -Infinity))
}

function uniqueByModel<T extends LeaderboardInsightEntry>(list: readonly T[]): T[] {
  return Array.from(new Map(list.map((entry) => [entry.modelId || entry.id, entry])).values())
}

function pickDiverseHeadlines<T extends { sourceCode: string; titleEn: string | null }>(
  items: readonly T[],
  limit = 12,
): T[] {
  const sorted = [...items]
    .filter((item) => item.sourceCode !== 'github-trending')
    .sort((a, b) => Number(Boolean(b.titleEn)) - Number(Boolean(a.titleEn)))
  // 按来源分组后轮流取头条，避免英文页前 12 条被单一来源刷屏
  const bySource = new Map<string, T[]>()
  for (const item of sorted) {
    const group = bySource.get(item.sourceCode)
    if (group) group.push(item)
    else bySource.set(item.sourceCode, [item])
  }
  const groups = Array.from(bySource.values())
  const picked: T[] = []
  for (let round = 0; picked.length < limit; round += 1) {
    let added = false
    for (const group of groups) {
      const item = group[round]
      if (!item) continue
      picked.push(item)
      added = true
      if (picked.length >= limit) break
    }
    if (!added) break
  }
  return picked
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export default async function EnNewsPage() {
  const [leaderboardRes, feedRes, resetsRes] = await Promise.allSettled([
    fetchAllLeaderboardEntries(),
    fetchAiFeedItems(100),
    safeApi<NewsResetOverview>('/api/news/resets'),
  ])
  const entries = leaderboardRes.status === 'fulfilled' ? leaderboardRes.value : []
  const feed = feedRes.status === 'fulfilled' ? feedRes.value : { items: [], total: 0, page: 1, pageSize: 18 }
  const resets = resetsRes.status === 'fulfilled' ? resetsRes.value : null

  const summary = summarizeLeaderboardInsights(entries)
  const categoryEntries = uniqueByModel(entries.filter((entry) => !entry.isOverall))
  const overall = entries
    .filter((entry) => entry.isOverall)
    .sort((a, b) => (a.arenaRank ?? Infinity) - (b.arenaRank ?? Infinity))
    .slice(0, 6)
  const openWeights = byScore(applyLeaderboardSlice(categoryEntries, 'open-source')).slice(0, 6)
  const domestic = byScore(applyLeaderboardSlice(categoryEntries, 'domestic')).slice(0, 6)
  const bestValue = applyLeaderboardSlice(categoryEntries, 'value')
    .map((entry) => ({ entry, traits: leaderboardEntryTraits(entry) }))
    .sort((a, b) => (b.traits.valueScore ?? 0) - (a.traits.valueScore ?? 0))
    .slice(0, 6)
  // 英文头条优先展示已带英文标题的条目、排除 GitHub 热榜仓库项，并限制单一来源最多 2 条
  const headlines = pickDiverseHeadlines(feed.items, 12)
  const providers = resets?.providers ?? []

  return (
    <main className="h-[calc(100vh-58px)] overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-16 px-6 py-12 md:py-16">
        <section className="flex flex-col items-center text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-lg bg-card px-3 py-1 text-label font-medium text-muted-foreground">
            <Newspaper className="h-3.5 w-3.5 text-primary" />
            IHUI AI News · English Gateway
          </div>
          <h1 className="max-w-4xl text-4xl font-bold tracking-tight text-foreground md:text-5xl">
            AI News, Model Leaderboard & Quota Reset Radar
          </h1>
          <p className="mt-6 max-w-3xl text-lg text-muted-foreground md:text-heading md:font-normal">
            Multi-source AI headlines, arena-style model rankings with open-weight, China and
            best-value slices, plus a live five-provider quota reset monitor — all exposed as
            Markdown and JSON for agents.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="default" size="lg">
              <Link href="/news/ai-news">
                Open Full Intelligence Desk
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/news/leaderboard.md">Read Markdown Edition</Link>
            </Button>
          </div>
          <div className="mt-8 grid w-full max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: 'Models tracked', value: summary.total },
              { label: 'Vendors', value: summary.vendors },
              { label: 'Open-weight models', value: summary.openWeights },
              { label: 'Reset providers', value: providers.length || 5 },
            ].map((stat) => (
              <Card key={stat.label} className="text-left">
                <CardContent className="pt-4">
                  <div className="text-2xl font-bold tabular-nums text-foreground">{stat.value}</div>
                  <div className="mt-1 text-caption text-muted-foreground">{stat.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="page-title flex items-center gap-2 text-foreground md:text-3xl">
                <Flame className="h-5 w-5 text-orange-500" />
                Latest AI Headlines
              </h2>
              <p className="mt-2 text-muted-foreground">
                Bilingual feed — English headlines where available, original source links preserved.
              </p>
            </div>
            <Link href="/news/ai-news" className="text-label font-medium text-primary hover:underline">
              Chinese full desk →
            </Link>
          </div>
          {headlines.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                Headlines are temporarily unavailable. The full Chinese feed is live at /news/ai-news.
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {headlines.map((item) => (
                <Card key={item.id} className="transition-colors hover:bg-accent/40">
                  <CardContent className="space-y-2 py-4">
                    <div className="flex flex-wrap items-center gap-2 text-size-badge text-muted-foreground">
                      <span className="rounded-md bg-muted/50 px-2 py-0.5">{item.sourceCode}</span>
                      {item.llmCategory ? <span>{item.llmCategory}</span> : null}
                      {fmtDate(item.publishTime ?? item.lastSeenAt) ? (
                        <span>{fmtDate(item.publishTime ?? item.lastSeenAt)}</span>
                      ) : null}
                    </div>
                    <a
                      href={item.url ?? `/news/ai-world/${item.id}`}
                      target={item.url ? '_blank' : undefined}
                      rel={item.url ? 'noreferrer' : undefined}
                      className="block text-body font-semibold leading-snug text-foreground hover:text-primary"
                    >
                      {item.titleEn || item.title}
                      {item.url ? <ExternalLink className="ml-1 inline h-3 w-3 opacity-60" /> : null}
                    </a>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-6">
            <h2 className="page-title flex items-center gap-2 text-foreground md:text-3xl">
              <Trophy className="h-5 w-5 text-primary" />
              Model Leaderboard Slices
            </h2>
            <p className="mt-2 text-muted-foreground">
              Same data as the interactive leaderboard: arena score, open-weight license flags,
              vendor ownership, low-cost tier and value-for-money score.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-body">Overall Top 6</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {overall.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 text-label">
                    <span className="truncate">
                      <span className="mr-2 inline-block w-5 text-muted-foreground tabular-nums">
                        {entry.arenaRank ?? '-'}
                      </span>
                      {entry.modelName}
                      <span className="ml-2 text-size-badge text-muted-foreground">{entry.vendor}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{entry.arenaScore ?? '-'}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-body">Open-Weight Models</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {openWeights.length === 0 ? (
                  <p className="text-label text-muted-foreground">No open-weight entries in this window.</p>
                ) : (
                  openWeights.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 text-label">
                      <span className="truncate">
                        {entry.modelName}
                        <span className="ml-2 text-size-badge text-muted-foreground">{entry.vendor}</span>
                      </span>
                      <span className="font-semibold tabular-nums">{entry.arenaScore ?? '-'}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-body">China-Based Model Families</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {domestic.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 text-label">
                    <span className="truncate">
                      {entry.modelName}
                      <span className="ml-2 text-size-badge text-muted-foreground">{entry.vendor}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{entry.arenaScore ?? '-'}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-body">Best Value (score ÷ price)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {bestValue.length === 0 ? (
                  <p className="text-label text-muted-foreground">No priced entries in this window.</p>
                ) : (
                  bestValue.map(({ entry, traits }) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 text-label">
                      <span className="truncate">
                        {entry.modelName}
                        <span className="ml-2 text-size-badge text-muted-foreground">
                          {entry.inputPrice}
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">{traits.valueScore}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/news/leaderboard">Interactive leaderboard</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/news/leaderboard.md">Leaderboard .md</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/api/model-leaderboard/insights">Slices & vendors JSON</Link>
            </Button>
          </div>
        </section>

        <section>
          <div className="mb-6">
            <h2 className="page-title flex items-center gap-2 text-foreground md:text-3xl">
              <RotateCcw className="h-5 w-5 text-emerald-500" />
              Quota Reset Radar
            </h2>
            <p className="mt-2 text-muted-foreground">
              90-day confirmed reset history, credit-card events and evidence-based next-window
              estimates for five AI coding services.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            {providers.map((provider) => (
              <Card key={provider.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-body">
                    <Sparkles className="h-4 w-4 text-primary" />
                    {provider.label}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-caption text-muted-foreground">
                  <div>
                    Confirmed resets (90d):{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {provider.stats?.resetCount ?? 0}
                    </span>
                  </div>
                  <div>
                    Median interval:{' '}
                    <span className="font-semibold text-foreground tabular-nums">
                      {provider.stats?.medianIntervalDays ?? '—'}
                    </span>{' '}
                    days
                  </div>
                  <div>
                    Next window:{' '}
                    <span className="font-medium text-foreground">
                      {provider.prediction
                        ? `${provider.prediction.windowStartDay} → ${provider.prediction.windowEndDay}`
                        : 'insufficient samples'}
                    </span>
                  </div>
                  <div>Events tracked: {provider.eventCount ?? 0}</div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/news/reset">Reset monitor</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/news/reset.md">Reset .md</Link>
            </Button>
          </div>
        </section>

        <section className="rounded-lg bg-card p-6">
          <h2 className="flex items-center gap-2 text-body font-semibold text-foreground">
            <Globe2 className="h-4 w-4 text-primary" />
            Open formats for agents & scripts
          </h2>
          <p className="mt-2 text-label text-muted-foreground">
            Every edition has a stable machine-readable endpoint with ETag support — no scraping
            required.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2 text-label md:grid-cols-2">
            <a className="rounded-md bg-muted/40 px-3 py-2 hover:bg-accent" href="/news/leaderboard.md">
              /news/leaderboard.md — model leaderboard Markdown
            </a>
            <a className="rounded-md bg-muted/40 px-3 py-2 hover:bg-accent" href="/news/reset.md">
              /news/reset.md — quota reset radar Markdown
            </a>
            <a className="rounded-md bg-muted/40 px-3 py-2 hover:bg-accent" href="/api/model-leaderboard/insights">
              /api/model-leaderboard/insights — slices & vendor index JSON
            </a>
            <a className="rounded-md bg-muted/40 px-3 py-2 hover:bg-accent" href="/news/subscriptions">
              /news/subscriptions — Atom, RSS, JSON Feed & OPML 2.0
            </a>
          </div>
        </section>
      </div>
    </main>
  )
}
