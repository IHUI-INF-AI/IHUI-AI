// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯分类页端点(Wave3 补 RN 承载,2026-10-26 后端契约现读):
 *  - GET /api/news/categories → data { list } (apps/api/src/routes/news.ts:136;后端仅下发启用分类)
 *  - GET /api/news/articles   → data { list,total,page,pageSize } (apps/api/src/routes/news.ts:167;categoryId 须为 uuid)
 */
import type { ApiResult } from '@ihui/types'
import { fetchApi } from '../client.js'
import { buildQs, type PageData } from '../utils.js'

// ===================== 资讯(news) =====================

/** 资讯分类行(GET /api/news/categories;后端仅下发启用分类) */
export interface NewsCategoryRow {
  id: string
  name: string
  sort: number
  status: number
}

/** 资讯文章行(与 @ihui/shared/news 的 NewsArticleSourceRow 对齐,由 normalizeNewsArticle 统一归一) */
export interface NewsArticleRow {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  authorName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  viewCount: number
  publishedAt?: string | null
  isPinned?: boolean
  /** 历史命名兼容(isTop 与 isPinned 同义) */
  isTop?: boolean
}

export async function getNewsCategories(): Promise<ApiResult<{ list: NewsCategoryRow[] }>> {
  return fetchApi<{ list: NewsCategoryRow[] }>('/api/news/categories')
}

export async function getNewsArticles(query: {
  page: number
  pageSize: number
  categoryId?: string
  search?: string
}): Promise<ApiResult<PageData<NewsArticleRow>>> {
  return fetchApi<PageData<NewsArticleRow>>(`/api/news/articles${buildQs(query)}`)
}

/**
 * 置顶资讯(GET /api/news/articles/pinned → data { list })。
 * 2026-12-19 补:此前只有 Web 侧栏用 raw fetch 直连,RN 因此自造「置顶为空拿首条顶替」的假置顶。
 * 两端统一走本端点 + `@ihui/shared/news` 的 `pickPinnedNewsArticle`。
 */
export async function getPinnedNewsArticles(): Promise<ApiResult<{ list: NewsArticleRow[] }>> {
  return fetchApi<{ list: NewsArticleRow[] }>('/api/news/articles/pinned')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
