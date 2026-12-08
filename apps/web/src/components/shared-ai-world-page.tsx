// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 世界 —— Web 侧共享承载器(2026-12-09 立)。
 *
 * 立因:此前 `apps/web/app/(main)/ai-world/` 整块自实现(NewsFeed 580 / RankingTable 277 /
 * ItemList 222 / ItemCard 234 / CategorySidebar 87 / TrendingBadge 74 ≈ 1474 行),而与移动端
 * 已有的共享屏 `packages/app/src/features/ai-world/AiWorldScreen.tsx`(862 行)完全重复。
 *
 * 本文件是该共享屏唯一的 Web 承载层:取数、路由、tab 状态、分页与筛选全在这里,屏本身零取数。
 * 两处平台注入:
 * - renderBenchmark:权威跑分表(AuthoritativeBenchmark,1144 行)是 Web 专属深水区,
 *   共享屏只留入口,由本层整块注入;
 * - renderHeaderExtra:热门应用导航卡(HotAppsCard)同为 Web 增强,RN 端不传则不占位。
 *
 * 平台边界:本文件可 import next-intl / Web 请求壳;屏不许。
 */
'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'

import {
  AiWorldScreen,
  type AiWorldCategoryOption,
  type AiWorldChipOption,
  type AiWorldEntry,
  type AiWorldRankingItem,
  type AiWorldTab,
} from '@ihui/rn-app/features/ai-world/AiWorldScreen'
import type { TFunction } from '@ihui/types'
import { useTheme } from '@/hooks/use-theme'

import {
  fetchAiWorld,
  fetchAiWorldItems,
  fetchAiWorldRankings,
  fetchLeaderboards,
} from '../../app/(main)/ai-world/helpers'
import type { ItemKind, LeaderboardId } from '../../app/(main)/ai-world/types'
import { AuthoritativeBenchmark } from '../../app/(main)/ai-world/AuthoritativeBenchmark'
import { HotAppsCard } from '../../app/(main)/ai-world/HotAppsCard'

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

export function SharedAiWorldPage() {
  const t = useTranslations() as unknown as TFunction
  const { resolvedTheme } = useTheme()
  const colorScheme = resolvedTheme === 'dark' ? 'dark' : 'light'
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
  const allCategories = (feedQuery.data?.categories ?? []) as AiWorldCategoryOption[]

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, category, search, region, tab],
  )

  useEffect(() => {
    if (!isItemTab) return
    setItems([])
    setTotal(0)
    void loadPage(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, category, search, region])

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

  return (
    <AiWorldScreen
      t={t}
      colorScheme={colorScheme}
      loading={loading && isItemTab}
      refreshing={refreshing}
      filterLoading={filterLoading}
      error={error}
      tab={tab}
      onSwitchTab={handleSwitchTab}
      onBack={() => router.back()}
      onPressFavorites={() => router.push('/ai-world/favorites')}
      onPressHistory={() => router.push('/ai-world/history')}
      search={searchInput}
      onSearchChange={setSearchInput}
      filterActive={Boolean(search || category || region !== 'all')}
      onClearFilter={() => {
        setSearchInput('')
        setSearch('')
        setCategory(null)
        setRegion('all')
      }}
      categories={categories}
      activeCategorySlug={category}
      onSelectCategory={setCategory}
      items={items}
      onRefresh={() => {
        setRefreshing(true)
        void loadPage(0)
      }}
      onPressItem={(item) => router.push(`/ai-world/${item.id}`)}
      showRegion={tab === 'apps' || tab === 'tools'}
      region={region}
      onSelectRegion={setRegion}
      hasMore={hasMore}
      loadingMore={loadingMore}
      onEndReached={() => {
        if (hasMore && !loadingMore) void loadPage(items.length)
      }}
      onPressBenchmark={() => setTab('benchmark')}
      renderBenchmark={() => <AuthoritativeBenchmark />}
      renderHeaderExtra={() => <HotAppsCard hotApps={hotApps} onNavigate={handleHotAppNavigate} />}
      leaderboards={boards}
      activeLeaderboard={rankBoard}
      onSelectLeaderboard={(key) => {
        setRankBoard(key)
        setRankCategory('')
      }}
      rankCategories={rankCategories}
      activeRankCategory={rankCategory}
      onSelectRankCategory={setRankCategory}
      rankings={rankings}
      rankLoading={rankLoading}
      rankError={rankError}
      onRetryRankings={() => setRankReloadKey((k) => k + 1)}
      onRetry={() => void loadPage(0)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
