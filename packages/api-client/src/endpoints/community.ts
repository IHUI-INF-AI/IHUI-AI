// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs, type PageData } from '../utils.js'

export interface Circle {
  id: string
  name: string
  coverImage: string | null
  description: string
  memberCount: number
  postCount: number
  isJoined: boolean
  owner: { id: string; nickname: string; avatar: string | null }
  createdAt: string
}

export interface CirclePost {
  id: string
  circleId: string
  title: string
  content: string
  images: string[]
  author: { id: string; nickname: string; avatar: string | null }
  likeCount: number
  commentCount: number
  isLiked: boolean
  createdAt: string
}

export interface Ask {
  id: string
  title: string
  content: string
  author: { id: string; nickname: string; avatar: string | null }
  answerCount: number
  viewCount: number
  isResolved: boolean
  tags: string[]
  createdAt: string
}

export interface Topic {
  id: string
  name: string
  description: string
  postCount: number
  followerCount: number
  isFollowed: boolean
  createdAt: string
}

export interface News {
  id: string
  title: string
  summary: string
  coverImage: string | null
  authorName: string | null
  categoryId?: string | null
  categoryName: string | null
  content: string
  viewCount: number
  likeCount: number
  isLiked: boolean
  publishedAt: string
  /** 是否置顶(列表接口实回字段,资讯页置顶徽标/置顶挑选唯一依据) */
  isPinned?: boolean
  /** 历史命名兼容(isTop 与 isPinned 同义) */
  isTop?: boolean
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
  originalTitle?: string | null
  originalPublishedAt?: string | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  topicTags?: string[] | null
}

/**
 * `GET /news/articles/:id` 的 `data.article` 真实裸行(2026-12-19 按后端表与
 * `findArticleById` 返回值对齐):表里没有 `tags/likeCount/favoriteCount/commentNum` 列,
 * 这些字段只在历史数据或后续扩展时可能出现。消费方统一经 `@ihui/shared/news` 的
 * `normalizeNewsArticleDetail` 归一,不得各自定义第二份裸行类型。
 */
export interface NewsDetailRow {
  id: string
  categoryId?: string | null
  categoryName?: string | null
  title: string
  summary?: string | null
  content?: string | null
  coverImage?: string | null
  authorName?: string | null
  isPublished?: boolean | null
  isPinned?: boolean | null
  viewCount?: number | null
  publishedAt?: string | null
  tags?: string | string[] | null
  likeCount?: number | null
  favoriteCount?: number | null
  commentCount?: number | null
  commentNum?: number | null
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
  originalTitle?: string | null
  originalPublishedAt?: string | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  topicTags?: string[] | null
}

export type CircleListQuery = {
  page?: number
  pageSize?: number
  keyword?: string
}

export type AskListQuery = {
  page?: number
  pageSize?: number
  keyword?: string
  isResolved?: string
  /** 后端 asksQuerySchema 的真实键名(旧键 keyword/isResolved 保留兼容)。 */
  search?: string
  resolved?: string
  /** 按作者过滤(web 用户主页"他的提问")。 */
  authorId?: string
}

export type NewsListQuery = {
  page?: number
  pageSize?: number
  /**
   * 分类筛选的真实键名(后端 `articlesQuerySchema` 认这个)。
   * 2026-10-28 补:此前只声明了 `category`,`buildQs` 按原样拼键 ⇒ 想按分类筛只能绕过本封装。
   */
  categoryId?: string
  /**
   * 搜索词的真实键名(后端 `articlesQuerySchema` 认这个)。
   * 2026-12-19 纠偏:旧键 `keyword` 会被 Zod 静默剥掉(RN 搜索失效的根因),已删除;
   * 资讯页参数统一由 `@ihui/shared/news` 的 `buildNewsArticlesQuery` 构造,不要端内手拼。
   */
  search?: string
  /** 只看 AI 精选 */
  selected?: '1'
  /** score=AI 评分优先 */
  sort?: 'latest' | 'score'
  /** 主题 slug（@ihui/shared/news 主题目录） */
  topic?: string
}

export async function getCircles(
  query: CircleListQuery = {},
): Promise<ApiResult<PageData<Circle>>> {
  return fetchApi<PageData<Circle>>(`/circles${buildQs(query)}`)
}

/**
 * GET /circles/:id 的回包是 **`{ circle }` 信封**,不是裸 circle,也不带 posts;
 * 帖子必须另走 GET /circles/:id/posts。
 */
export async function getCircleById(id: string): Promise<ApiResult<{ circle: Circle }>> {
  return fetchApi<{ circle: Circle }>(`/circles/${encodeURIComponent(id)}`)
}

/**
 * 发布社区帖子(2026-11-05 立,门 300 存量 A 类:RN / 小程序端内直拼
 * `/api/community/posts` 收口)。
 *
 * 后端真值:`apps/api/src/routes/community/posts.ts:124`,zod 写入体字段见
 * `CreateCommunityPostInput`;回包 201 + `{ id, title, content, tags, authorId,
 * status, publishedAt }`。
 */
export interface CreateCommunityPostInput {
  title: string
  content: string
  tags?: string[]
  cover?: string
  category?: string
  visibility?: 'public' | 'private' | 'followers'
  circleId?: string
  status?: string
}

/** POST /api/community/posts 的回包。 */
export interface CommunityPostCreated {
  id: string
  title: string
  content: string
  tags: string[]
  authorId: string
  status: string
  publishedAt: string
}

export async function createCommunityPost(
  input: CreateCommunityPostInput,
): Promise<ApiResult<CommunityPostCreated>> {
  return fetchApi<CommunityPostCreated>('/api/community/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function createCirclePost(
  circleId: string,
  input: { title: string; content: string; images?: string[] },
): Promise<ApiResult<CirclePost>> {
  return fetchApi<CirclePost>(`/circles/${encodeURIComponent(circleId)}/posts`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function getAsks(query: AskListQuery = {}): Promise<ApiResult<PageData<Ask>>> {
  return fetchApi<PageData<Ask>>(`/asks${buildQs(query)}`)
}

export async function getAskById(id: string): Promise<ApiResult<{ ask: Ask; answers: unknown[] }>> {
  return fetchApi<{ ask: Ask; answers: unknown[] }>(`/asks/${encodeURIComponent(id)}`)
}

export async function createAsk(input: {
  title: string
  content: string
  tags?: string[]
}): Promise<ApiResult<Ask>> {
  return fetchApi<Ask>('/asks', { method: 'POST', body: JSON.stringify(input) })
}

export async function updateAsk(
  id: string,
  input: { title: string; content: string; tags?: string[] },
): Promise<ApiResult<Ask>> {
  return fetchApi<Ask>(`/asks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deleteAsk(id: string): Promise<ApiResult<void>> {
  return fetchApi<void>(`/asks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export interface AskAnswer {
  id: string
  askId: string
  content: string
  author: { id: string; nickname: string; avatar: string | null }
  likeCount: number
  isLiked: boolean
  createdAt: string
}

export async function getAnswers(
  askId: string,
  query: { page?: number; pageSize?: number } = {},
): Promise<ApiResult<PageData<AskAnswer>>> {
  return fetchApi<PageData<AskAnswer>>(
    `/asks/${encodeURIComponent(askId)}/answers${buildQs(query)}`,
  )
}

export async function createAnswer(
  askId: string,
  input: { content: string },
): Promise<ApiResult<AskAnswer>> {
  return fetchApi<AskAnswer>(`/asks/${encodeURIComponent(askId)}/answers`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateAnswer(
  answerId: string,
  input: { content: string },
): Promise<ApiResult<AskAnswer>> {
  return fetchApi<AskAnswer>(`/asks/answers/${encodeURIComponent(answerId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function deleteAnswer(answerId: string): Promise<ApiResult<void>> {
  return fetchApi<void>(`/asks/answers/${encodeURIComponent(answerId)}`, { method: 'DELETE' })
}

export async function getMyAsks(
  query: { page?: number; pageSize?: number } = {},
): Promise<ApiResult<PageData<Ask>>> {
  return fetchApi<PageData<Ask>>(`/asks/my${buildQs(query)}`)
}

export async function getMyAnswers(
  query: { page?: number; pageSize?: number } = {},
): Promise<ApiResult<PageData<AskAnswer>>> {
  return fetchApi<PageData<AskAnswer>>(`/asks/my/answers${buildQs(query)}`)
}

export async function getAsksByIds(ids: string[]): Promise<ApiResult<Ask[]>> {
  return fetchApi<Ask[]>(`/asks/by-ids${buildQs({ ids: ids.join(',') })}`)
}

export async function getAnswersByIds(ids: string[]): Promise<ApiResult<AskAnswer[]>> {
  return fetchApi<AskAnswer[]>(`/asks/answers/by-ids${buildQs({ ids: ids.join(',') })}`)
}

export async function countMyQuestions(): Promise<ApiResult<number>> {
  return fetchApi<number>('/asks/my/count')
}

export async function countMyAnswers(): Promise<ApiResult<number>> {
  return fetchApi<number>('/asks/my/answers/count')
}

export async function getTopics(
  query: { page?: number; pageSize?: number } = {},
): Promise<ApiResult<PageData<Topic>>> {
  return fetchApi<PageData<Topic>>(`/topics${buildQs(query)}`)
}

export async function getNews(query: NewsListQuery = {}): Promise<ApiResult<PageData<News>>> {
  return fetchApi<PageData<News>>(`/news/articles${buildQs(query)}`)
}

/** 批量取回收藏的资讯(公开端点;ids 去重由服务端负责,最多 100 条) */
export async function getNewsFavorites(ids: readonly string[]): Promise<ApiResult<PageData<News>>> {
  return fetchApi<PageData<News>>(`/news/articles/favorites${buildQs({ ids: ids.join(',') })}`)
}

/**
 * 资讯详情唯一出口:`GET /news/articles/:id` 回 `{ article }`(apps/api/src/routes/news.ts
 * `success({ article: row })`)。2026-12-19 起返回类型收紧为真实裸行 `NewsDetailRow`;
 * Web 与 RN 详情页统一走本函数,再交给 `@ihui/shared/news` 的
 * `normalizeNewsArticleDetail` 归一,禁止页面自己拼 URL 或另定义裸行类型。
 */
export async function getNewsById(
  id: string,
): Promise<ApiResult<{ article: NewsDetailRow; story?: unknown }>> {
  return fetchApi<{ article: NewsDetailRow; story?: unknown }>(
    `/news/articles/${encodeURIComponent(id)}`,
  )
}

/** AI 情报台首屏聚合：统计 + 热点事件榜 + 三刊摘要（消费方用 normalizeNewsIntelligence 归一） */
export async function getNewsIntelligence(): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>('/news/intelligence')
}

/** 多源热点事件榜（实时兜底版，首屏聚合已含时可不必单独调用） */
export async function getNewsHotTopics(): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>('/news/hot-topics')
}

/** N 日情报趋势（每日入库、升温主题、活跃信源；消费方用 normalizeNewsTrends 归一） */
export async function getNewsTrends(days: 7 | 14 | 30 = 7): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>(`/news/trends${buildQs({ days })}`)
}

/** AI 日报/周报/月报指定或最新一期 + 往期目录（消费方用 normalizeNewsReportResponse 归一） */
export async function getNewsReport(
  kind: 'daily' | 'weekly' | 'monthly',
  period?: string,
): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>(`/news/reports${buildQs({ kind, period })}`)
}

/** 热点事件完整脉络详情（AI 综述 + 多源报道时间线 + 相关文章） */
export async function getNewsStory(id: string): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>(`/news/stories/${encodeURIComponent(id)}`)
}

/** 全量 AI 事件库（状态/主题/关键词检索 + 排序 + 分页；消费方用 normalizeNewsStoryArchiveResponse 归一） */
export async function getNewsStories(
  query: {
    page?: number
    pageSize?: number
    status?: 'all' | 'active' | 'watching' | 'settled'
    topic?: string
    q?: string
    sort?: 'latest' | 'reports' | 'sources'
  } = {},
): Promise<ApiResult<unknown>> {
  return fetchApi<unknown>(`/news/stories${buildQs(query)}`)
}

/** 批量查询资源点赞数 */
export async function getLikeCounts(
  resourceType: string,
  resourceIds: string[],
): Promise<ApiResult<LikeCountItem[]>> {
  return fetchApi<LikeCountItem[]>('/behavior/likes/counts', {
    method: 'POST',
    body: JSON.stringify({ resourceType, resourceIds }),
  })
}

export interface LikeCountItem {
  resourceId: string
  count: number
}

// =============================================================================
// 评论(对齐后端 /api/comments,资讯/文章详情评论;对齐原 /pagesA/news/comment 评论页)
// =============================================================================

export type CommentResourceType = 'project' | 'file' | 'doc' | 'post'

export interface CommentItem {
  id: string
  resourceType: string
  resourceId: string
  parentId: string | null
  content: string
  author: { id: string; nickname: string; avatar: string | null }
  likeCount: number
  isLiked: boolean
  createdAt: string
}

export type CommentListQuery = {
  resourceType: CommentResourceType
  resourceId: string
  page?: number
  pageSize?: number
}

/** 评论列表(按资源分页) */
export async function getComments(
  query: CommentListQuery,
): Promise<ApiResult<PageData<CommentItem>>> {
  return fetchApi<PageData<CommentItem>>(
    `/comments${buildQs({
      resourceType: query.resourceType,
      resourceId: query.resourceId,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    })}`,
  )
}

/** 创建评论 */
export async function createComment(input: {
  resourceType: CommentResourceType
  resourceId: string
  content: string
  parentId?: string
}): Promise<ApiResult<CommentItem>> {
  return fetchApi<CommentItem>('/comments', {
    method: 'POST',
    body: JSON.stringify({
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      content: input.content,
      parentId: input.parentId,
    }),
  })
}

// =============================================================================
// 社区名片(对齐后端 /api/business-card + /remote/business-card/upload)
// =============================================================================

export interface BusinessCardRecord {
  id: string
  imageUrl: string | null
  name: string | null
  company: string | null
  title: string | null
  phone: string | null
  email: string | null
  createdAt: string
}

/** 名片列表(我的名片,分页) */
export async function getBusinessCardList(
  query: { page?: number; pageSize?: number } = {},
): Promise<ApiResult<PageData<BusinessCardRecord>>> {
  return fetchApi<PageData<BusinessCardRecord>>(
    `/api/business-card/list${buildQs({ page: query.page ?? 1, pageSize: query.pageSize ?? 100 })}`,
  )
}

/** 上传名片(对齐原 uploadBusinessCard → POST /remote/business-card/upload;imageUrl 为已上传图片 URL) */
export async function uploadBusinessCard(input: {
  imageUrl: string
  name?: string
  company?: string
  title?: string
  phone?: string
  email?: string
}): Promise<ApiResult<BusinessCardRecord>> {
  return fetchApi<BusinessCardRecord>('/remote/business-card/upload', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
