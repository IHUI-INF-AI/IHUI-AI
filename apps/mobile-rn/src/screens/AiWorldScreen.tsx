// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AiWorldScreen AI 世界页(mobile-rn 端 wrapper)
 *
 * 2026-11-30 多端对齐:
 * - 与 Web `/ai-world` 的七页签对齐:工具 / 应用 / 资讯 / 论文 / 项目 / 模型排行 / 全球模型榜
 * - 应用/工具补国内/海外筛选,列表按 20 条分页并可触底续拉
 * - 卡片接入原生 AiWorldDetail;全球模型榜因指标口径复杂,交给 WebView 直渲同一份 Web
 * - 数据:fetchApi(/api/ai-world、/api/ai-world/{tools|apps|news|papers|projects}、/api/ai-world/rankings*)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import type { AiWorldCategory } from '@ihui/types'
import {
  AiWorldScreen as SharedAiWorldScreen,
  type AiWorldEntry,
  type AiWorldRankingItem,
  type AiWorldTab,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { WEB_BASE_URL } from '../lib/webview-portal-config'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type RegionKey = 'all' | 'cn' | 'global'

/** 分条目端点 GET /api/ai-world/{tools|apps|news|papers|projects} 的分页响应 */
interface PaginatedItems {
  items: AiWorldEntryDto[]
  total: number
  limit: number
  offset: number
}

/** 榜单端点 GET /api/ai-world/rankings 响应条目 */
interface AiWorldRanking {
  id: string
  leaderboard: string
  category: string
  rank: number
  modelName: string
  provider: string | null
  score: string | null
  scores: Record<string, unknown> | null
  publishedAt: string | null
  fetchedAt: string | null
}

/** GET /api/ai-world/rankings/leaderboards 响应 */
interface LeaderboardInfo {
  leaderboard: string
  categories: string[]
}

/** AI 世界条目 — 对齐后端 GET /api/ai-world/{kind} 的 DTO 字段 */
interface AiWorldEntryDto {
  id: string
  kind: AiWorldEntry['kind']
  categoryId: string | null
  title: string
  summary: string | null
  url: string | null
  coverImage: string | null
  source: string
  sourceUrl: string | null
  publishedAt: string | null
  fetchedAt: string | null
  metadata: Record<string, unknown> | null
  viewCount: number
  likeCount: number
  trendingScore: number | null
  trendingMetrics: Record<string, unknown> | null
  trendingUpdatedAt: string | null
}

/** 各条目 Tab 对应的 REST 端点(榜单/全球模型榜走独立逻辑) */
const KIND_ENDPOINT: Record<Exclude<AiWorldTab, 'rankings' | 'benchmark'>, string> = {
  tools: '/api/ai-world/tools',
  apps: '/api/ai-world/apps',
  news: '/api/ai-world/news',
  papers: '/api/ai-world/papers',
  projects: '/api/ai-world/projects',
}

const LIST_PAGE_SIZE = 20
const SEARCH_DEBOUNCE_MS = 350

/** 榜单 key → 展示名(与 Web 口径一致) */
const LEADERBOARD_LABELS: Record<string, string> = {
  lmsys: 'LMSYS 竞技场',
  opencompass: 'OpenCompass 司南',
  'hf-open-llm': 'Hugging Face 开源榜',
  superclue: 'SuperCLUE',
  'artificial-analysis': 'Artificial Analysis',
}

/** AiWorldRanking DTO → 共享层 AiWorldRankingItem(votes 提前自 scores.votes 提取) */
function toRanking(r: AiWorldRanking): AiWorldRankingItem {
  return {
    id: r.id,
    rank: r.rank,
    modelName: r.modelName,
    provider: r.provider,
    score: r.score,
    votes:
      r.scores && typeof r.scores === 'object' && 'votes' in r.scores
        ? Number((r.scores as Record<string, unknown>).votes)
        : null,
  }
}

/** 后端返回的封面/Logo 是 /brands/... 相对路径;原生 Image 必须拿到绝对 URL */
function toAbsoluteAssetUrl(raw: string | null): string | null {
  if (!raw) return null
  if (/^https?:\/\//i.test(raw)) return raw
  return `${WEB_BASE_URL.replace(/\/+$/, '')}/${raw.replace(/^\/+/, '')}`
}

/** AiWorldEntryDto → 共享层 AiWorldEntry(保留地域/Stars 供卡片展示) */
function toEntry(e: AiWorldEntryDto): AiWorldEntry {
  const metadata = e.metadata ?? {}
  const rawStars = metadata.githubStars ?? e.trendingMetrics?.stars
  const stars = typeof rawStars === 'number' && Number.isFinite(rawStars) ? rawStars : null
  return {
    id: e.id,
    kind: e.kind,
    title: e.title,
    summary: e.summary,
    coverImage: toAbsoluteAssetUrl(e.coverImage),
    source: e.source,
    viewCount: e.viewCount,
    region: metadata.region === 'cn' ? 'cn' : metadata.region === 'global' ? 'global' : null,
    stars,
  }
}

export function AiWorldScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [categories, setCategories] = useState<AiWorldCategory[]>([])
  const [tab, setTab] = useState<AiWorldTab>('tools')
  const [region, setRegion] = useState<RegionKey>('all')
  const [items, setItems] = useState<AiWorldEntryDto[]>([])
  const [total, setTotal] = useState(0)
  const [listLoading, setListLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  // —— 条目筛选/搜索(tools/apps/news/papers/projects) ——
  const [search, setSearch] = useState('')
  const [activeCategorySlug, setActiveCategorySlug] = useState<string | null>(null)
  const requestSeqRef = useRef(0)
  const pageRef = useRef(0)

  // —— 榜单 ——
  const [leaderboards, setLeaderboards] = useState<LeaderboardInfo[]>([])
  const [activeLeaderboard, setActiveLeaderboard] = useState('lmsys')
  const [activeRankCategory, setActiveRankCategory] = useState('overall')
  const [rankings, setRankings] = useState<AiWorldRanking[]>([])
  const [rankLoading, setRankLoading] = useState(false)
  const [rankError, setRankError] = useState('')

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetchApi<{ categories: AiWorldCategory[] }>('/api/ai-world')
      if (res.success) setCategories(res.data.categories ?? [])
    } catch {
      // 分类失败不阻塞列表;列表自身的错误态负责提示
    }
  }, [])

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  const loadList = useCallback(
    async (reset: boolean) => {
      if (tab === 'rankings' || tab === 'benchmark') return
      const endpoint = KIND_ENDPOINT[tab]
      if (!endpoint) return
      const seq = (requestSeqRef.current += 1)
      const nextPage = reset ? 1 : pageRef.current + 1
      if (reset) setListLoading(true)
      else setLoadingMore(true)
      setError('')
      try {
        const params = new URLSearchParams({
          limit: String(LIST_PAGE_SIZE),
          offset: String((nextPage - 1) * LIST_PAGE_SIZE),
        })
        if (search.trim()) params.set('search', search.trim())
        if (activeCategorySlug) params.set('category', activeCategorySlug)
        if ((tab === 'tools' || tab === 'apps') && region !== 'all') params.set('region', region)
        const res = await fetchApi<PaginatedItems>(`${endpoint}?${params.toString()}`)
        if (seq !== requestSeqRef.current) return
        if (!res.success) throw new Error(res.error)
        const next = res.data.items ?? []
        setItems((prev) => (reset ? next : [...prev, ...next]))
        setTotal(res.data.total ?? next.length)
        pageRef.current = nextPage
      } catch {
        if (seq !== requestSeqRef.current) return
        setError(t('aiWorld.loadFailed'))
        if (reset) {
          setItems([])
          setTotal(0)
          pageRef.current = 0
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setListLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [tab, search, activeCategorySlug, region, t],
  )

  // 切 Tab / 地域 / 分类 / 搜索:防抖后重置列表
  useEffect(() => {
    if (tab === 'rankings' || tab === 'benchmark') return
    const timer = setTimeout(
      () => {
        void loadList(true)
      },
      tab === 'tools' && !search && !activeCategorySlug && region === 'all'
        ? 0
        : SEARCH_DEBOUNCE_MS,
    )
    return () => clearTimeout(timer)
  }, [tab, region, activeCategorySlug, search, loadList])

  const loadRankings = useCallback(
    async (lb: string, cat: string) => {
      setRankLoading(true)
      setRankError('')
      try {
        const res = await fetchApi<{ items: AiWorldRanking[] }>(
          `/api/ai-world/rankings?leaderboard=${encodeURIComponent(lb)}&category=${encodeURIComponent(cat)}&limit=100`,
        )
        if (!res.success) throw new Error(res.error)
        setRankings(res.data.items ?? [])
      } catch (e) {
        setRankError(e instanceof Error ? e.message : t('aiWorld.rankLoadFailed'))
        setRankings([])
      } finally {
        setRankLoading(false)
      }
    },
    [t],
  )

  useEffect(() => {
    if (tab !== 'rankings') return
    void loadRankings(activeLeaderboard, activeRankCategory)
  }, [tab, activeLeaderboard, activeRankCategory, loadRankings])

  // 初次进入榜单 tab 时拉 leaderboards 元数据,并把 category 校正到有效值
  useEffect(() => {
    if (tab !== 'rankings' || leaderboards.length > 0) return
    let cancelled = false
    void (async () => {
      try {
        const res = await fetchApi<{ leaderboards: LeaderboardInfo[] }>(
          '/api/ai-world/rankings/leaderboards',
        )
        if (cancelled || !res.success) return
        setLeaderboards(res.data.leaderboards)
        const current = res.data.leaderboards.find((l) => l.leaderboard === activeLeaderboard)
        if (current && !current.categories.includes(activeRankCategory)) {
          setActiveRankCategory(current.categories[0] ?? 'overall')
        }
      } catch {
        // 元数据失败不阻塞:rankings 端点仍可用默认 lmsys/overall
      }
    })()
    return () => {
      cancelled = true
    }
  }, [tab, leaderboards.length, activeLeaderboard, activeRankCategory])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      if (tab === 'rankings') await loadRankings(activeLeaderboard, activeRankCategory)
      else if (tab !== 'benchmark') await loadList(true)
    } finally {
      setRefreshing(false)
    }
  }, [tab, activeLeaderboard, activeRankCategory, loadList, loadRankings])

  const switchTab = useCallback((next: AiWorldTab) => {
    setTab(next)
    setSearch('')
    setActiveCategorySlug(null)
    setItems([])
    setTotal(0)
    pageRef.current = 0
    setError('')
  }, [])

  const loadMore = useCallback(() => {
    if (listLoading || loadingMore || items.length >= total) return
    void loadList(false)
  }, [items.length, total, listLoading, loadingMore, loadList])

  const filterActive = Boolean(search.trim() || activeCategorySlug || region !== 'all')

  const categoriesForTab = tab === 'tools' || tab === 'apps' ? categories : []

  const leaderboardsForUi = (
    leaderboards.length > 0 ? leaderboards : [{ leaderboard: 'lmsys', categories: ['overall'] }]
  ).map((l) => ({
    key: l.leaderboard,
    label: LEADERBOARD_LABELS[l.leaderboard] ?? l.leaderboard,
  }))

  const rankCategoriesForUi = useMemo(
    () =>
      leaderboards
        .find((l) => l.leaderboard === activeLeaderboard)
        ?.categories.map((c) => ({
          key: c,
          label: c,
        })) ?? [],
    [leaderboards, activeLeaderboard],
  )

  return (
    <SharedAiWorldScreen
      t={t}
      colorScheme={resolvedTheme}
      loading={listLoading && items.length === 0 && tab !== 'rankings' && tab !== 'benchmark'}
      refreshing={refreshing}
      filterLoading={listLoading && items.length > 0}
      error={error}
      tab={tab}
      onSwitchTab={switchTab}
      onBack={() => navigation.goBack()}
      onPressFavorites={() => navigation.navigate('AiWorldFavorites')}
      onPressHistory={() =>
        navigation.navigate('WebView', {
          url: `${WEB_BASE_URL}/ai-world/history`,
          title: t('aiWorld.history'),
        })
      }
      search={search}
      onSearchChange={setSearch}
      filterActive={filterActive}
      onClearFilter={() => {
        setSearch('')
        setActiveCategorySlug(null)
        setRegion('all')
      }}
      categories={categoriesForTab}
      activeCategorySlug={activeCategorySlug}
      onSelectCategory={setActiveCategorySlug}
      items={items.map(toEntry)}
      onRefresh={() => void onRefresh()}
      onPressItem={(item) => navigation.navigate('AiWorldDetail', { id: item.id })}
      showRegion={tab === 'tools' || tab === 'apps'}
      region={region}
      onSelectRegion={setRegion}
      hasMore={items.length < total}
      loadingMore={loadingMore}
      onEndReached={loadMore}
      onPressBenchmark={() =>
        navigation.navigate('WebView', {
          url: `${WEB_BASE_URL}/ai-world?tab=benchmark`,
          title: t('aiWorld.benchmark'),
        })
      }
      leaderboards={leaderboardsForUi}
      activeLeaderboard={activeLeaderboard}
      onSelectLeaderboard={(key) => {
        setActiveLeaderboard(key)
        const cats = leaderboards.find((l) => l.leaderboard === key)?.categories ?? []
        if (cats.length > 0 && !cats.includes(activeRankCategory)) {
          setActiveRankCategory(cats[0] ?? 'overall')
        }
      }}
      rankCategories={rankCategoriesForUi}
      activeRankCategory={activeRankCategory}
      onSelectRankCategory={setActiveRankCategory}
      rankings={rankings.map(toRanking)}
      rankLoading={rankLoading}
      rankError={rankError}
      onRetryRankings={() => void loadRankings(activeLeaderboard, activeRankCategory)}
      onRetry={() => {
        if (tab === 'rankings') void loadRankings(activeLeaderboard, activeRankCategory)
        else if (tab !== 'benchmark') {
          setListLoading(true)
          void loadList(true)
        }
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
