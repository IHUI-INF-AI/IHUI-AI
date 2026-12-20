// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * AI 世界 —— Web 原生承载器（2026-12-20 Web 原生渲染红线收口）。
 *
 * 取数、路由、tab 状态、分页与筛选保持原样；界面改为 @ihui/ui-react 与 Web 原生元素，
 * 不再经 react-native-web 转出 RN 共享屏。权威跑分表与热门应用卡继续由本层注入。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  AppWindow,
  BarChart3,
  Code,
  Eye,
  FileText,
  Newspaper,
  RefreshCw,
  Search,
  Star,
  Trophy,
  Wrench,
  X,
} from 'lucide-react'

import { Button, Card, Input } from '@ihui/ui-react'
import type { TFunction } from '@ihui/types'

import {
  fetchAiWorld,
  fetchAiWorldItems,
  fetchAiWorldRankings,
  fetchLeaderboards,
} from '../../app/(main)/news/ai-world/helpers'
import type { ItemKind, LeaderboardId } from '../../app/(main)/news/ai-world/types'
import { AuthoritativeBenchmark } from '../../app/(main)/news/ai-world/AuthoritativeBenchmark'
import { HotAppsCard } from '../../app/(main)/news/ai-world/HotAppsCard'

type AiWorldTab = 'tools' | 'apps' | 'news' | 'papers' | 'projects' | 'rankings' | 'benchmark'

interface AiWorldEntry {
  id: string
  kind: 'news' | 'paper' | 'project' | 'tool' | 'app'
  title: string
  summary: string | null
  coverImage: string | null
  source: string
  viewCount: number
  region?: 'cn' | 'global' | null
  stars?: number | null
}

interface AiWorldRankingItem {
  id: string
  rank: number
  modelName: string
  provider: string | null
  score: string | null
  votes: number | null
}

interface AiWorldCategoryOption {
  id: string
  name: string
  slug: string
}

interface AiWorldChipOption {
  key: string
  label: string
}

const TABS: readonly AiWorldTab[] = [
  'benchmark',
  'tools',
  'apps',
  'news',
  'papers',
  'projects',
  'rankings',
]

const TAB_ICON: Record<AiWorldTab, typeof Wrench> = {
  benchmark: BarChart3,
  tools: Wrench,
  apps: AppWindow,
  news: Newspaper,
  papers: FileText,
  projects: Code,
  rankings: Trophy,
}

const TAB_KIND: Partial<Record<AiWorldTab, ItemKind>> = {
  tools: 'tool',
  apps: 'app',
  news: 'news',
  papers: 'paper',
  projects: 'project',
}

const TAB_CATEGORY_SLUGS: Partial<Record<AiWorldTab, string[]>> = {
  tools: ['image', 'video', 'audio', 'code', 'framework', 'platform'],
  apps: ['chat', 'search', 'code', 'productivity', 'image', 'video', 'audio', 'platform'],
}

const HOT_APPS = [
  { id: 'ihui-ai', name: '智汇AI', href: '/chat', hot: true },
  { id: 'chatgpt', name: 'ChatGPT', href: 'https://chatgpt.com' },
  { id: 'claude', name: 'Claude', href: 'https://claude.ai' },
  { id: 'gemini', name: 'Gemini', href: 'https://gemini.google.com' },
  { id: 'deepseek', name: 'DeepSeek', href: 'https://chat.deepseek.com' },
  { id: 'kimi', name: 'Kimi', href: 'https://kimi.moonshot.cn' },
]

const PAGE_SIZE = 15
const LEADERBOARD_LABELS: Record<string, string> = {
  lmsys: 'LMSYS',
  opencompass: 'OpenCompass',
  'hf-open-llm': 'HF Open LLM',
  superclue: 'SuperCLUE',
  'artificial-analysis': 'Artificial Analysis',
}

function toEntry(item: {
  id: string
  kind: string
  title: string
  summary: string | null
  coverImage: string | null
  source: string
  viewCount: number
  metadata: Record<string, unknown> | null
}): AiWorldEntry {
  const meta = item.metadata ?? {}
  const region = meta.region === 'cn' || meta.region === 'global' ? meta.region : null
  const stars = typeof meta.stars === 'number' ? meta.stars : null
  return {
    id: item.id,
    kind: item.kind as AiWorldEntry['kind'],
    title: item.title,
    summary: item.summary,
    coverImage: item.coverImage,
    source: item.source,
    viewCount: item.viewCount,
    region,
    stars,
  }
}

function formatCompact(value: number | null | undefined): string {
  if (!value || value <= 0) return ''
  return Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-label transition ${
        active
          ? 'bg-accent text-accent-foreground'
          : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}
    >
      {children}
    </button>
  )
}

function EntryCard({
  item,
  layout,
  onOpen,
}: {
  item: AiWorldEntry
  layout: 'grid' | 'list'
  onOpen?: (item: AiWorldEntry) => void
}) {
  const [coverError, setCoverError] = useState(false)
  useEffect(() => setCoverError(false), [item.coverImage])
  const stars = formatCompact(item.stars)
  const cover =
    item.coverImage && !coverError ? (
      <div className="relative h-36 w-full overflow-hidden rounded-lg bg-muted">
        <Image
          src={item.coverImage}
          alt=""
          fill
          unoptimized
          className="object-cover"
          onError={() => setCoverError(true)}
        />
      </div>
    ) : null

  const body = (
    <Card className="h-full p-4 transition hover:bg-muted/40">
      <div className={layout === 'list' ? 'flex flex-col gap-3 min-[640px]:flex-row' : 'flex flex-col gap-3'}>
        {cover ? <div className={layout === 'list' ? 'w-full shrink-0 min-[640px]:w-56' : ''}>{cover}</div> : null}
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="line-clamp-2 text-body font-semibold">{item.title}</h3>
          {item.summary ? (
            <p className="line-clamp-2 text-label text-muted-foreground">{item.summary}</p>
          ) : null}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
            <span>{item.source}</span>
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" aria-hidden="true" />
              {item.viewCount}
            </span>
            {stars ? (
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3" aria-hidden="true" />
                {stars}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  )

  if (!onOpen) return body
  return (
    <button type="button" onClick={() => onOpen(item)} className="block h-full w-full text-left">
      {body}
    </button>
  )
}

export function SharedAiWorldPage() {
  const t = useTranslations() as unknown as TFunction
  const router = useRouter()

  const [tab, setTab] = useState<AiWorldTab>('benchmark')
  const [category, setCategory] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [region, setRegion] = useState<'all' | 'cn' | 'global'>('all')

  const [items, setItems] = useState<AiWorldEntry[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filterLoading, setFilterLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  const [boards, setBoards] = useState<AiWorldChipOption[]>([])
  const [rankBoard, setRankBoard] = useState<string>('lmsys')
  const [rankCategories, setRankCategories] = useState<AiWorldChipOption[]>([])
  const [rankCategory, setRankCategory] = useState<string>('')
  const [rankings, setRankings] = useState<AiWorldRankingItem[]>([])
  const [rankLoading, setRankLoading] = useState(false)
  const [rankError, setRankError] = useState('')
  const [rankReloadKey, setRankReloadKey] = useState(0)

  const reqSeq = useRef(0)
  const itemsRef = useRef<AiWorldEntry[]>([])
  itemsRef.current = items

  const feedQuery = useQuery({ queryKey: ['ai-world-feed'], queryFn: fetchAiWorld })
  const allCategories = useMemo(
    () => (feedQuery.data?.categories ?? []) as AiWorldCategoryOption[],
    [feedQuery.data?.categories],
  )

  const categories = useMemo(() => {
    const allowed = TAB_CATEGORY_SLUGS[tab]
    return allowed ? allCategories.filter((c) => allowed.includes(c.slug)) : allCategories
  }, [allCategories, tab])

  const kind = TAB_KIND[tab]
  const isItemTab = Boolean(kind)

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadPage = useCallback(
    async (nextOffset: number) => {
      if (!kind) return
      const seq = ++reqSeq.current
      if (nextOffset === 0) {
        setLoading(itemsRef.current.length === 0)
        setFilterLoading(itemsRef.current.length > 0)
        setError('')
      } else {
        setLoadingMore(true)
      }
      try {
        const res = await fetchAiWorldItems({
          kind,
          category: category ?? undefined,
          region: region === 'all' ? undefined : region,
          search: search || undefined,
          order: tab === 'tools' ? 'trending' : 'latest',
          limit: PAGE_SIZE,
          offset: nextOffset,
        })
        if (seq !== reqSeq.current) return
        const mapped = res.items.map(toEntry)
        setItems((prev) => (nextOffset === 0 ? mapped : [...prev, ...mapped]))
        setTotal(res.total)
      } catch (e) {
        if (seq !== reqSeq.current) return
        setError(e instanceof Error ? e.message : '加载失败')
        if (nextOffset === 0) setItems([])
      } finally {
        if (seq === reqSeq.current) {
          setLoading(false)
          setRefreshing(false)
          setFilterLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [kind, category, search, region, tab],
  )

  useEffect(() => {
    if (!isItemTab) return
    setItems([])
    setTotal(0)
    void loadPage(0)
  }, [tab, category, search, region, loadPage, isItemTab])

  useEffect(() => {
    setCategory(null)
  }, [tab])

  useEffect(() => {
    let alive = true
    if (tab !== 'rankings') return
    void (async () => {
      try {
        const infos = await fetchLeaderboards()
        if (!alive) return
        setBoards(
          infos.map((info) => ({
            key: info.leaderboard,
            label: LEADERBOARD_LABELS[info.leaderboard] ?? info.leaderboard,
          })),
        )
        const current = infos.find((i) => i.leaderboard === rankBoard) ?? infos[0]
        if (current) {
          setRankCategories(current.categories.map((c) => ({ key: c, label: c })))
        }
      } catch {
        if (!alive) return
        setBoards([])
      }
    })()
    return () => {
      alive = false
    }
  }, [tab, rankBoard])

  useEffect(() => {
    let alive = true
    if (tab !== 'rankings') return
    setRankLoading(true)
    setRankError('')
    void (async () => {
      try {
        const res = await fetchAiWorldRankings({
          leaderboard: rankBoard as LeaderboardId,
          category: rankCategory || undefined,
          limit: 100,
        })
        if (!alive) return
        setRankings(
          res.items.map((r) => ({
            id: r.id,
            rank: r.rank,
            modelName: r.modelName,
            provider: r.provider,
            score: r.score,
            votes: typeof r.scores?.votes === 'number' ? r.scores.votes : null,
          })),
        )
      } catch (e) {
        if (!alive) return
        setRankError(e instanceof Error ? e.message : '加载失败')
        setRankings([])
      } finally {
        if (alive) setRankLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [tab, rankBoard, rankCategory, rankReloadKey])

  const hasMore = isItemTab && items.length > 0 && items.length < total

  function handleSwitchTab(next: AiWorldTab) {
    setTab(next)
    setSearchInput('')
    setSearch('')
  }

  function handleHotAppNavigate(href: string) {
    if (/^https?:\/\//.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    router.push(href)
  }

  const hotApps = useMemo(() => HOT_APPS.map((a) => ({ ...a, hot: a.hot ?? false })), [])
  const filterActive = Boolean(search || category || region !== 'all')
  const layout: 'grid' | 'list' = tab === 'tools' || tab === 'apps' ? 'grid' : 'list'

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-4" data-testid="ai-world-hero">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-display font-bold tracking-tight">{t('aiWorld.title')}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => router.push('/news/ai-world/favorites')}>
          <Star className="h-4 w-4" aria-hidden="true" />
          {t('aiWorld.favorites')}
        </Button>
      </div>

      <HotAppsCard hotApps={hotApps} onNavigate={handleHotAppNavigate} />

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/50 p-1">
        {TABS.map((key) => {
          const Icon = TAB_ICON[key]
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSwitchTab(key)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-body transition ${
                active
                  ? 'bg-card font-medium text-foreground shadow-elevation-sm'
                  : 'text-muted-foreground hover:bg-card/60 hover:text-foreground'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t(`aiWorld.${key}`)}
            </button>
          )
        })}
      </div>

      {tab === 'benchmark' ? (
        <div className="space-y-4">
          <AuthoritativeBenchmark />
        </div>
      ) : null}

      {tab === 'rankings' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5" data-testid="ai-world-leaderboard-bar">
            {boards.map((board) => (
              <Chip
                key={board.key}
                active={rankBoard === board.key}
                onClick={() => {
                  setRankBoard(board.key)
                  setRankCategory('')
                }}
              >
                {board.label}
              </Chip>
            ))}
          </div>
          {rankCategories.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" data-testid="ai-world-rank-category-bar">
              <Chip active={!rankCategory} onClick={() => setRankCategory('')}>
                {t('aiWorld.categoryAll')}
              </Chip>
              {rankCategories.map((c) => (
                <Chip
                  key={c.key}
                  active={rankCategory === c.key}
                  onClick={() => setRankCategory(c.key)}
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          ) : null}
          {rankLoading ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          ) : rankError ? (
            <Card className="flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-body text-muted-foreground">{rankError}</p>
              <Button variant="outline" size="sm" onClick={() => setRankReloadKey((k) => k + 1)}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.retry')}
              </Button>
            </Card>
          ) : rankings.length === 0 ? (
            <Card className="p-8 text-center text-body text-muted-foreground">
              {t('aiWorld.rankEmpty')}
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <table className="w-full text-left text-body">
                <thead className="bg-muted/50 text-label text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">{t('aiWorld.rankings')}</th>
                    <th className="px-4 py-2.5">Provider</th>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">{t('aiWorld.votes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rankings.map((r) => (
                    <tr key={r.id} className="border-t border-line-divider">
                      <td className="px-4 py-2.5 text-muted-foreground">{r.rank}</td>
                      <td className="px-4 py-2.5 font-medium">{r.modelName}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{r.provider ?? '-'}</td>
                      <td className="px-4 py-2.5">{r.score ?? '-'}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {typeof r.votes === 'number' ? r.votes.toLocaleString() : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      ) : null}

      {isItemTab ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('aiWorld.searchPlaceholder')}
                aria-label={t('aiWorld.searchPlaceholder')}
                className="pl-10"
              />
            </div>
            {filterActive ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput('')
                  setSearch('')
                  setCategory(null)
                  setRegion('all')
                }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                {t('common.clear')}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => {
                setRefreshing(true)
                void loadPage(0)
              }}
              disabled={refreshing}
            >
              <RefreshCw className={refreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} aria-hidden="true" />
            </Button>
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" data-testid="ai-world-category-bar">
              <Chip active={!category} onClick={() => setCategory(null)}>
                {t('aiWorld.categoryAll')}
              </Chip>
              {categories.map((c) => (
                <Chip key={c.id} active={category === c.slug} onClick={() => setCategory(c.slug)}>
                  {c.name}
                </Chip>
              ))}
            </div>
          ) : null}

          {tab === 'apps' || tab === 'tools' ? (
            <div className="flex flex-wrap gap-1.5" data-testid="ai-world-region-bar">
              {(
                [
                  ['all', 'regionAll'],
                  ['cn', 'regionCn'],
                  ['global', 'regionGlobal'],
                ] as const
              ).map(([key, labelKey]) => (
                <Chip key={key} active={region === key} onClick={() => setRegion(key)}>
                  {t(`aiWorld.${labelKey}`)}
                </Chip>
              ))}
            </div>
          ) : null}

          {loading || (filterLoading && items.length === 0) ? (
            <div
              className={layout === 'grid' ? 'grid gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3' : 'space-y-3'}
              aria-busy="true"
            >
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
              ))}
            </div>
          ) : error ? (
            <Card className="flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-body text-muted-foreground">{error}</p>
              <Button variant="outline" size="sm" onClick={() => void loadPage(0)}>
                {t('common.retry')}
              </Button>
            </Card>
          ) : items.length === 0 ? (
            <Card className="flex flex-col items-center gap-1 p-10 text-center">
              <p className="text-body font-medium">{t('aiWorld.empty')}</p>
              <p className="text-label text-muted-foreground">{t('aiWorld.emptyHint')}</p>
            </Card>
          ) : (
            <>
              <div
                className={
                  layout === 'grid'
                    ? 'grid gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3'
                    : 'space-y-3'
                }
              >
                {items.map((item) => (
                  <EntryCard
                    key={item.id}
                    item={item}
                    layout={layout}
                    onOpen={(entry) => router.push(`/news/ai-world/${entry.id}`)}
                  />
                ))}
              </div>
              {hasMore ? (
                <div className="flex justify-center pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={loadingMore}
                    onClick={() => {
                      if (hasMore && !loadingMore) void loadPage(items.length)
                    }}
                  >
                    {loadingMore ? '…' : '加载更多'}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

export default SharedAiWorldPage
