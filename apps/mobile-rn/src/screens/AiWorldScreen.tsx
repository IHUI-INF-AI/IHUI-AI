// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AiWorldScreen AI 世界页(mobile-rn 端 wrapper)
 *
 * 2026-12-21 模型榜收口:
 * - 与 Web `/news/ai-world` 五页签对齐:工具 / 应用 / 资讯 / 论文 / 项目
 * - 模型排行统一收口到原生资讯台模型榜,入口卡在应用内直达「模型榜」视图(不再跳系统浏览器)
 * - 应用/工具补国内/海外筛选,列表按 20 条分页并可触底续拉
 * - 数据:fetchApi(/api/ai-world、/api/ai-world/{tools|apps|news|papers|projects})
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import type { AiWorldCategory } from '@ihui/types'
import {
  AiWorldScreen as SharedAiWorldScreen,
  type AiWorldEntry,
  type AiWorldTab,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { resolveAiWorldCover } from '@ihui/shared/constants'
import { useTheme } from '../context/ThemeContext'
import { WEB_BASE_URL } from '../lib/webview-portal-config'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type AiWorldRoute = RouteProp<RootStackParamList, 'AiWorld'>
type RegionKey = 'all' | 'cn' | 'global'

/** 分条目端点 GET /api/ai-world/{tools|apps|news|papers|projects} 的分页响应 */
interface PaginatedItems {
  items: AiWorldEntryDto[]
  total: number
  limit: number
  offset: number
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

/** 各条目 Tab 对应的 REST 端点 */
const KIND_ENDPOINT: Record<AiWorldTab, string> = {
  tools: '/api/ai-world/tools',
  apps: '/api/ai-world/apps',
  news: '/api/ai-world/news',
  papers: '/api/ai-world/papers',
  projects: '/api/ai-world/projects',
}

const LIST_PAGE_SIZE = 20
const SEARCH_DEBOUNCE_MS = 350

/** 旧深链可能仍带 rankings / benchmark,统一回落到工具页 */
function normalizeTab(raw: string | undefined): AiWorldTab {
  return raw === 'apps' || raw === 'news' || raw === 'papers' || raw === 'projects' ? raw : 'tools'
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
    coverImage: toAbsoluteAssetUrl(resolveAiWorldCover(e.coverImage, e.kind, e.id)),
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
  const route = useRoute<AiWorldRoute>()
  const [categories, setCategories] = useState<AiWorldCategory[]>([])
  const [tab, setTab] = useState<AiWorldTab>(() => normalizeTab(route.params?.tab))
  const [region, setRegion] = useState<RegionKey>('all')
  // —— 条目筛选/搜索(tools/apps/news/papers/projects) ——
  const [search, setSearch] = useState('')
  /** 防抖后才生效的搜索词:连续输入不逐字打请求(与原 350ms 口径一致) */
  const [appliedSearch, setAppliedSearch] = useState('')
  const [activeCategorySlug, setActiveCategorySlug] = useState<string | null>(null)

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

  /**
   * 取一页条目。后端是 **offset 型**(`limit`/`offset`,不是 page/pageSize),
   * 这里按 `offset = (page - 1) * pageSize` 换算 —— 调用方仍然只认"第几页"。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      const endpoint = KIND_ENDPOINT[tab]
      if (!endpoint) return { success: true as const, data: [] as AiWorldEntryDto[] }
      try {
        const params = new URLSearchParams({
          limit: String(q.pageSize),
          offset: String((q.page - 1) * q.pageSize),
        })
        if (appliedSearch) params.set('search', appliedSearch)
        if (activeCategorySlug) params.set('category', activeCategorySlug)
        if ((tab === 'tools' || tab === 'apps') && region !== 'all') params.set('region', region)
        const res = await fetchApi<PaginatedItems>(`${endpoint}?${params.toString()}`)
        if (!res.success) throw new Error(res.error)
        const next = res.data.items ?? []
        const rawTotal = res.data.total
        // 后端不给 total 时回数组形态(按"本页是否取满"判到底),比用本页条数冒充总数更稳
        return {
          success: true as const,
          data:
            typeof rawTotal === 'number' && Number.isFinite(rawTotal)
              ? { list: next, total: rawTotal }
              : next,
        }
      } catch {
        return { success: false as const, error: t('aiWorld.loadFailed') }
      }
    },
    [tab, appliedSearch, activeCategorySlug, region, t],
  )

  const list = usePaginatedList<AiWorldEntryDto>(fetcher, LIST_PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  // 切 Tab / 地域 / 分类 / 搜索:防抖后重置列表(搜索词先进 appliedSearch,hook 再按身份重取)
  useEffect(() => {
    const delay =
      tab === 'tools' && !search && !activeCategorySlug && region === 'all' ? 0 : SEARCH_DEBOUNCE_MS
    const timer = setTimeout(() => setAppliedSearch(search.trim()), delay)
    return () => clearTimeout(timer)
  }, [tab, region, activeCategorySlug, search])

  const onRefresh = useCallback(() => {
    list.refresh()
  }, [list.refresh])

  const switchTab = useCallback((next: AiWorldTab) => {
    setTab(next)
    setSearch('')
    setAppliedSearch('')
    setActiveCategorySlug(null)
  }, [])

  const filterActive = Boolean(search.trim() || activeCategorySlug || region !== 'all')

  const categoriesForTab = tab === 'tools' || tab === 'apps' ? categories : []

  const openModelCenter = useCallback(() => {
    navigation.navigate('Main', { screen: 'NewsMain', params: { desk: 'leaderboard' } })
  }, [navigation])

  return (
    <SharedAiWorldScreen
      t={t}
      colorScheme={resolvedTheme}
      loading={list.loading && list.items.length === 0}
      refreshing={list.refreshing}
      filterLoading={list.loading && list.items.length > 0}
      error={list.error}
      tab={tab}
      onSwitchTab={switchTab}
      onBack={() => navigation.goBack()}
      onPressFavorites={() => navigation.navigate('AiWorldFavorites')}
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
      items={list.items.map(toEntry)}
      onRefresh={onRefresh}
      onPressItem={(item) => navigation.navigate('AiWorldDetail', { id: item.id })}
      showRegion={tab === 'tools' || tab === 'apps'}
      region={region}
      onSelectRegion={setRegion}
      hasMore={list.hasMore}
      loadingMore={list.loadingMore}
      onEndReached={list.loadMore}
      onPressModelCenter={openModelCenter}
      onRetry={list.refresh}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
