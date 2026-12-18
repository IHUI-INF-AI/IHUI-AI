// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { apiOrThrow } from '@/lib/api'
import type { AiWorldCategory } from '@ihui/types'
import type {
  AiWorldData,
  AiWorldNewsBrief,
  AiWorldNewsFacets,
  PaginatedItems,
  PaginatedRankings,
  LeaderboardInfo,
  LeaderboardId,
  ItemKind,
} from './types'

export async function fetchAiWorld(): Promise<AiWorldData> {
  return apiOrThrow<AiWorldData>('/api/ai-world')
}

export async function fetchAiWorldCategories(): Promise<AiWorldCategory[]> {
  return apiOrThrow<AiWorldCategory[]>('/api/ai-world/categories')
}

export interface FetchItemsParams {
  kind: ItemKind
  category?: string
  region?: 'cn' | 'global'
  limit?: number
  offset?: number
  search?: string
  order?: 'latest' | 'hot' | 'published' | 'trending'
}

export async function fetchAiWorldItems(params: FetchItemsParams): Promise<PaginatedItems> {
  const qs = new URLSearchParams()
  if (params.category) qs.set('category', params.category)
  if (params.region) qs.set('region', params.region)
  if (params.limit) qs.set('limit', String(params.limit))
  if (params.offset) qs.set('offset', String(params.offset))
  if (params.search) qs.set('search', params.search)
  if (params.order) qs.set('order', params.order)
  const suffix = qs.toString()
  // 2026-08-06 修复:后端 news 路由为单数 /news/ai-world/news,统一 `${kind}s` 会拼成
  // newss(500)。news 特判不加 s;后端已注册 newss 别名兜底。
  const resource = params.kind === 'news' ? 'news' : `${params.kind}s`
  return apiOrThrow<PaginatedItems>(`/api/ai-world/${resource}${suffix ? `?${suffix}` : ''}`)
}

export interface FetchNewsParams {
  provider?: 'aihot' | 'aihot-selected' | 'rss'
  newsCategory?: string
  source?: string
  window?: '24h' | '7d' | 'all'
  limit?: number
  offset?: number
  search?: string
  order?: 'latest' | 'hot' | 'published' | 'trending'
}

export async function fetchAiWorldNews(params: FetchNewsParams): Promise<PaginatedItems> {
  const qs = new URLSearchParams()
  if (params.provider) qs.set('provider', params.provider)
  if (params.newsCategory) qs.set('newsCategory', params.newsCategory)
  if (params.source) qs.set('source', params.source)
  if (params.window && params.window !== 'all') qs.set('window', params.window)
  if (params.limit) qs.set('limit', String(params.limit))
  if (params.offset) qs.set('offset', String(params.offset))
  if (params.search) qs.set('search', params.search)
  if (params.order) qs.set('order', params.order)
  const suffix = qs.toString()
  return apiOrThrow<PaginatedItems>(`/api/ai-world/news${suffix ? `?${suffix}` : ''}`)
}

export async function fetchAiWorldNewsBrief(): Promise<AiWorldNewsBrief> {
  return apiOrThrow<AiWorldNewsBrief>('/api/ai-world/news/brief')
}

export async function fetchAiWorldNewsFacets(): Promise<AiWorldNewsFacets> {
  return apiOrThrow<AiWorldNewsFacets>('/api/ai-world/news/facets')
}

export interface FetchRankingsParams {
  leaderboard?: LeaderboardId
  category?: string
  limit?: number
  offset?: number
}

export async function fetchAiWorldRankings(
  params: FetchRankingsParams,
): Promise<PaginatedRankings> {
  const qs = new URLSearchParams()
  if (params.leaderboard) qs.set('leaderboard', params.leaderboard)
  if (params.category) qs.set('category', params.category)
  if (params.limit) qs.set('limit', String(params.limit))
  if (params.offset) qs.set('offset', String(params.offset))
  const suffix = qs.toString()
  return apiOrThrow<PaginatedRankings>(`/api/ai-world/rankings${suffix ? `?${suffix}` : ''}`)
}

export async function fetchLeaderboards(): Promise<LeaderboardInfo[]> {
  const res = await apiOrThrow<{ leaderboards: LeaderboardInfo[]; total: number }>(
    '/api/ai-world/rankings/leaderboards',
  )
  return res.leaderboards
}

export interface FetchTrendingParams {
  kind?: ItemKind
  limit?: number
  offset?: number
}

export async function fetchTrendingItems(params: FetchTrendingParams): Promise<PaginatedItems> {
  const qs = new URLSearchParams()
  if (params.kind) qs.set('kind', params.kind)
  if (params.limit) qs.set('limit', String(params.limit))
  if (params.offset) qs.set('offset', String(params.offset))
  const suffix = qs.toString()
  return apiOrThrow<PaginatedItems>(`/api/ai-world/trending${suffix ? `?${suffix}` : ''}`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
