// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯列表共享模型(跨端唯一真相源,2026-12-19 立)。
 *
 * 立因:Web `apps/web/app/(main)/news/PageClient.tsx` 与 RN `apps/mobile-rn/src/screens/NewsScreen.tsx`
 * 此前各写一份取数/搜索/分类/置顶/映射逻辑,结果 RN 把搜索词以 `keyword` 发给只认 `search` 的后端
 * (`articlesQuerySchema`,Zod 静默剥掉未知键 ⇒ RN 搜索失效),两端置顶口径与搜索触发方式也各走各的。
 *
 * 本模块是全仓资讯域**唯一**参数构造/分类归一/文章归一/置顶挑选/已读集合实现:
 * - 参数键名只认后端 `articlesQuerySchema` 认的 page / pageSize / categoryId / search;
 * - 跨端消费方:Web 资讯首页、RN NewsScreen、Web/RN 资讯分类页、浏览器扩展资讯页;
 * - 任何端内不得再手写第三份 URLSearchParams / 行映射 / 置顶挑选(回归锁见
 *   `apps/web/app/(main)/news/__tests__/news-page-shared-feed.test.tsx` 与
 *   `apps/mobile-rn/tests/news-screen-domain.test.ts`)。
 */
import type { ArticleListItem, NewsCategoryArticle } from '@ihui/types'
import { asTrimmedString } from '../utils/trim-string'
import { resolveNewsCoverUrl, resolveNewsDefaultCoverUrl } from './cover'

/** 资讯列表分页大小(Web / RN / 扩展同源唯一值) */
export const NEWS_PAGE_SIZE = 20
/** 「全部」伪分类 id:两端端内合成、请求时不带 categoryId */
export const NEWS_ALL_CATEGORY_ID = 'all'
/** 搜索防抖(毫秒):Web 与 RN 同一节奏(输入停顿 300ms 后自动搜,提交则立即生效) */
export const NEWS_SEARCH_DEBOUNCE_MS = 300
/** 已读 id 本地存储键(RN AsyncStorage / Web localStorage 同一键) */
export const NEWS_READ_IDS_STORAGE_KEY = 'news_read_ids'
/** 资讯收藏 id 本地存储键(RN AsyncStorage / Web localStorage 同一键;与已读状态互不干扰) */
export const NEWS_FAVORITE_IDS_STORAGE_KEY = 'news_favorite_ids'
/** 收藏云同步三向合并基线键:记录上次与账号云端对齐后的 id 集合 */
export const NEWS_FAVORITE_SYNC_BASE_STORAGE_KEY = 'news_favorite_sync_base'

/** 分类表裸行的最小读面(GET /api/news/categories 实回) */
export interface NewsCategorySourceRow {
  id?: string | number | null
  name?: string | null
}

/** 归一后的分类(端内消费面,id/label) */
export interface NewsNormalizedCategory {
  id: string
  name: string
}

/** 分类筛选选项(含「全部」):CategoryMenu / 分类条 / 侧栏同一形状 */
export interface NewsCategoryOption {
  id: string
  label: string
}

/** 归一后的资讯列表行(Web 列表/侧栏直接消费;RN 经 toArticleListItem 交共享屏) */
export interface NewsListArticle {
  id: string
  title: string
  summary: string | null
  coverImage: string | null
  authorName: string | null
  categoryId: string | null
  categoryName: string | null
  viewCount: number
  publishedAt: string | null
  isPinned: boolean
  /** AI 精选评分 0-100，旧数据可能为空 */
  aiScore: number | null
  /** AI 推荐理由 */
  recommendReason: string | null
  /** 原文链接（独立字段，不再让前端从正文 HTML 里抠） */
  sourceUrl: string | null
  /** 原文真实发布时间 */
  originalPublishedAt: string | null
  /** 是否入选「精选」流 */
  isSelected: boolean
  /** 同一事件聚合 ID（事件脉络） */
  storyPublicId: string | null
  /** 同一事件站内已收录报道数（列表接口按事件批量补齐；旧接口缺省为 0） */
  storyArticleCount: number
  /** 同一事件站内独立信源数（不含重复来源；缺省为 0） */
  storySourceCount: number
  /** 同一事件已有进展条数（来自事件快照 developments；缺省为 0） */
  storyDevelopmentCount: number
  /** 主题标签 slug 列表（来自共享主题目录） */
  topicTags: string[]
}

/** 资讯表裸行(列表 / 置顶 / 分类列表接口实回同形,多出的字段忽略) */
export interface NewsArticleSourceRow {
  id?: string | number | null
  title?: string | null
  summary?: string | null
  coverImage?: string | null
  authorName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  viewCount?: number | null
  publishedAt?: string | null
  isPinned?: boolean | null
  /** 兼容历史命名(部分接口/旧数据用 isTop 表达同一语义) */
  isTop?: boolean | null
  /** 兼容共享列表项命名(归一化入口也接受已归一行二次归一) */
  pinned?: boolean | null
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
  originalPublishedAt?: string | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  /** 同一事件站内已收录报道数 / 独立信源数（列表接口聚合补充） */
  storyArticleCount?: number | null
  storySourceCount?: number | null
  /** 同一事件已有进展条数（事件快照 payload.developments 长度） */
  storyDevelopmentCount?: number | null
  topicTags?: readonly unknown[] | null
}

/** GET /api/news/articles 的响应信封(分页信息为可选,缺省按 0/undefined) */
export interface NewsArticlesPage {
  list?: readonly NewsArticleSourceRow[] | null
  total?: number | null
  page?: number | null
  pageSize?: number | null
}

/**
 * 列表查询参数:键名唯一真相源。
 * 服务端 `articlesQuerySchema`(apps/api/src/routes/news.ts)只认这四枚;
 * 发任何别名(如 keyword/category)都会被 Zod 静默剥掉。
 */
export interface NewsArticlesQuery {
  page: number
  pageSize: number
  categoryId?: string
  search?: string
  /** '1' 表示只看 AI 精选；缺省为全部 */
  selected?: '1'
  /** '1' 表示只看一手来源（官方博客/公告/原始信源）；缺省为全部 */
  firstParty?: '1'
  /** latest 默认按时间；score 按 AI 评分优先 */
  sort?: 'score'
  /** 主题 slug */
  topic?: string
}

/** 归一分类表实回:过滤无效行、id/name 统一为字符串 */
export function normalizeNewsCategories(
  rows: readonly NewsCategorySourceRow[] | null | undefined,
): NewsNormalizedCategory[] {
  if (!Array.isArray(rows)) return []
  const out: NewsNormalizedCategory[] = []
  for (const row of rows) {
    if (!row) continue
    const id = row.id === undefined || row.id === null ? '' : String(row.id).trim()
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    if (!id || !name) continue
    out.push({ id, name })
  }
  return out
}

/** 生成含「全部」在最前的分类选项:两端唯一实现 */
export function buildNewsCategoryOptions(
  rows: readonly NewsCategorySourceRow[] | null | undefined,
  allLabel: string,
): NewsCategoryOption[] {
  const all: NewsCategoryOption = { id: NEWS_ALL_CATEGORY_ID, label: allLabel }
  return [all, ...normalizeNewsCategories(rows).map((c) => ({ id: c.id, label: c.name }))]
}

/** 搜索词归一:仅去首尾空白,空串表示不筛 */
export function normalizeNewsSearchText(value: string | null | undefined): string {
  return asTrimmedString(value)
}

/** 分类筛选归一:「全部」/空 ⇒ 不下传 categoryId */
export function resolveNewsCategoryFilter(
  categoryId: string | null | undefined,
): string | undefined {
  if (categoryId === null || categoryId === undefined) return undefined
  const id = String(categoryId).trim()
  if (!id || id === NEWS_ALL_CATEGORY_ID) return undefined
  return id
}

/** 构造列表请求参数(唯一入口):Web/RN/扩展都从这里拿 query,不再各自拼键 */
export function buildNewsArticlesQuery(
  input: {
    page?: number
    pageSize?: number
    categoryId?: string | null
    search?: string | null
    selected?: boolean
    firstParty?: boolean
    sort?: 'latest' | 'score'
    topic?: string | null
  } = {},
): NewsArticlesQuery {
  const rawPage = Number(input.page)
  const rawPageSize = Number(input.pageSize)
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize >= 1 ? Math.floor(rawPageSize) : NEWS_PAGE_SIZE
  const query: NewsArticlesQuery = { page, pageSize }
  const categoryId = resolveNewsCategoryFilter(input.categoryId)
  if (categoryId) query.categoryId = categoryId
  const search = normalizeNewsSearchText(input.search)
  if (search) query.search = search
  if (input.selected) query.selected = '1'
  if (input.firstParty) query.firstParty = '1'
  if (input.sort === 'score') query.sort = 'score'
  const topic = typeof input.topic === 'string' ? input.topic.trim() : ''
  if (topic) query.topic = topic
  return query
}

/** 序列化成 query string(不含前导 `?`):Web 拼 URL 与任何需要字符串的宿主共用一份 */
export function newsArticlesQueryString(query: NewsArticlesQuery): string {
  const sp = new URLSearchParams()
  sp.set('page', String(query.page))
  sp.set('pageSize', String(query.pageSize))
  if (query.categoryId) sp.set('categoryId', query.categoryId)
  // 搜索键唯一真相源:服务端只认 search;keyword / category 都会被 Zod 剥掉
  if (query.search) sp.set('search', query.search)
  if (query.selected) sp.set('selected', query.selected)
  if (query.firstParty) sp.set('firstParty', query.firstParty)
  if (query.sort) sp.set('sort', query.sort)
  if (query.topic) sp.set('topic', query.topic)
  return sp.toString()
}

/** 置顶判定:表格 isPinned 唯一口径(兼容 isTop/pinned 历史命名) */
export function isNewsPinned(item: {
  isPinned?: boolean | null
  isTop?: boolean | null
  pinned?: boolean | null
}): boolean {
  return Boolean(item.isPinned ?? item.isTop ?? item.pinned)
}

/**
 * 置顶条目挑选:只认置顶接口实回的 isPinned 行,取第一条。
 * 不再有「置顶为空就拿列表第一条顶替」的端内口径(那是 RN 单独发明的假置顶)。
 */
export function pickPinnedNewsArticle<T extends NewsArticleSourceRow>(
  items: readonly T[] | null | undefined,
): T | null {
  if (!Array.isArray(items)) return null
  for (const item of items) {
    if (!item) continue
    const id = item.id === undefined || item.id === null ? '' : String(item.id)
    if (id && isNewsPinned(item)) return item
  }
  return null
}

/** 归一单条资讯行:字段缺省统一(null / 0 / false),两端同一口径 */
export function normalizeNewsArticle(row: NewsArticleSourceRow): NewsListArticle {
  const rawViews = Number(row.viewCount)
  const rawScore = Number(row.aiScore)
  const aiScore =
    row.aiScore === null || row.aiScore === undefined || !Number.isFinite(rawScore)
      ? null
      : Math.max(0, Math.min(100, Math.round(rawScore)))
  const topicTags = Array.isArray(row.topicTags)
    ? row.topicTags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
    : []
  return {
    id: row.id === undefined || row.id === null ? '' : String(row.id),
    title: typeof row.title === 'string' ? row.title : '',
    summary: typeof row.summary === 'string' ? row.summary : null,
    coverImage: resolveNewsCoverUrl(row.coverImage),
    authorName: typeof row.authorName === 'string' && row.authorName ? row.authorName : null,
    categoryId: typeof row.categoryId === 'string' && row.categoryId ? row.categoryId : null,
    categoryName:
      typeof row.categoryName === 'string' && row.categoryName ? row.categoryName : null,
    viewCount: Number.isFinite(rawViews) ? rawViews : 0,
    publishedAt: typeof row.publishedAt === 'string' && row.publishedAt ? row.publishedAt : null,
    isPinned: isNewsPinned(row),
    aiScore,
    recommendReason:
      typeof row.recommendReason === 'string' && row.recommendReason.trim()
        ? row.recommendReason
        : null,
    sourceUrl: typeof row.sourceUrl === 'string' && row.sourceUrl ? row.sourceUrl : null,
    originalPublishedAt:
      typeof row.originalPublishedAt === 'string' && row.originalPublishedAt
        ? row.originalPublishedAt
        : null,
    isSelected: row.isSelected === true,
    storyPublicId:
      typeof row.storyPublicId === 'string' && row.storyPublicId ? row.storyPublicId : null,
    storyArticleCount: nonNegativeCount(row.storyArticleCount),
    storySourceCount: nonNegativeCount(row.storySourceCount),
    storyDevelopmentCount: nonNegativeCount(row.storyDevelopmentCount),
    topicTags,
  }
}

function nonNegativeCount(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

/** 归一资讯列表:丢弃无 id 的脏行 */
export function normalizeNewsArticleList(
  rows: readonly NewsArticleSourceRow[] | null | undefined,
): NewsListArticle[] {
  if (!Array.isArray(rows)) return []
  const out: NewsListArticle[] = []
  for (const row of rows) {
    if (!row) continue
    const article = normalizeNewsArticle(row)
    if (!article.id) continue
    out.push(article)
  }
  return out
}

/** 归一资讯行 → RN 共享文章列表项(ArticleListScreen 消费面);封面必有,缺省回落默认封面 */
export function toArticleListItem(
  article: NewsListArticle,
  opts: { anonymousAuthor: string; resolveCoverUrl?: (url: string) => string },
): ArticleListItem {
  const item: ArticleListItem = {
    id: article.id,
    title: article.title,
    author: article.authorName || opts.anonymousAuthor,
    views: article.viewCount,
    publishedAt: article.publishedAt ?? '',
    summary: article.summary ?? undefined,
    category: article.categoryName ?? undefined,
    pinned: article.isPinned,
    cover: resolveNewsCoverUrl(article.coverImage, opts.resolveCoverUrl),
    coverFallback: resolveNewsDefaultCoverUrl(opts.resolveCoverUrl),
  }
  if (article.aiScore !== null) item.aiScore = article.aiScore
  if (article.recommendReason) item.recommendReason = article.recommendReason
  if (article.isSelected) item.isSelected = true
  if (article.sourceUrl) item.sourceUrl = article.sourceUrl
  if (article.storyPublicId) item.storyPublicId = article.storyPublicId
  if (article.storyArticleCount > 0) item.storyArticleCount = article.storyArticleCount
  if (article.storySourceCount > 0) item.storySourceCount = article.storySourceCount
  if (article.storyDevelopmentCount > 0) {
    item.storyDevelopmentCount = article.storyDevelopmentCount
  }
  if (article.topicTags.length > 0) item.topicTags = [...article.topicTags]
  return item
}

/** 归一资讯行 → RN 资讯分类屏条目(共享 NewsCategoryScreen 消费面);封面必有,缺省回落默认封面 */
export function toNewsCategoryArticle(
  article: NewsListArticle,
  opts: { resolveCoverUrl?: (url: string) => string } = {},
): NewsCategoryArticle {
  return {
    id: article.id,
    title: article.title,
    summary: article.summary,
    coverImage: resolveNewsCoverUrl(article.coverImage, opts.resolveCoverUrl),
    coverFallback: resolveNewsDefaultCoverUrl(opts.resolveCoverUrl),
    authorName: article.authorName,
    viewCount: article.viewCount,
    publishedAt: article.publishedAt,
    isPinned: article.isPinned,
  }
}

/** 解析本地已读表(容错:非数组 / 脏 JSON 一律空表,并去重) */
export function parseNewsReadIds(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const arr: unknown = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    const out: string[] = []
    const seen = new Set<string>()
    for (const value of arr) {
      const id = value === undefined || value === null ? '' : String(value)
      if (!id || seen.has(id)) continue
      seen.add(id)
      out.push(id)
    }
    return out
  } catch {
    return []
  }
}

/** 已读集合追加:幂等;无需变化时返回原引用(调用方据此决定是否落盘) */
export function withNewsReadId(prev: readonly string[], id: string): string[] {
  if (!id || prev.includes(id)) return prev as string[]
  return [...prev, id]
}

/** 归一资讯 id 数组:去空白、去空串、按首次出现去重 */
function uniqueNewsIds(values: readonly unknown[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const value of values) {
    const id = value === undefined || value === null ? '' : String(value).trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

/** 解析本地收藏表(容错:非数组 / 脏 JSON 一律空表,并去重) */
export function parseNewsFavoriteIds(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const arr: unknown = JSON.parse(raw)
    if (!Array.isArray(arr)) return []
    return uniqueNewsIds(arr)
  } catch {
    return []
  }
}

/** 收藏云同步基线:记录「当前账号上次与本地对齐后的集合」,用于三向合并 */
export interface NewsFavoriteSyncBase {
  accountId: string
  ids: string[]
}

/** 解析云同步基线(缺失/损坏/无账号一律 null,按首次对齐处理) */
export function parseNewsFavoriteSyncBase(
  raw: string | null | undefined,
): NewsFavoriteSyncBase | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const record = parsed as Record<string, unknown>
    const accountId = typeof record.accountId === 'string' ? record.accountId.trim() : ''
    if (!accountId) return null
    const ids = Array.isArray(record.ids) ? uniqueNewsIds(record.ids) : []
    return { accountId, ids }
  } catch {
    return null
  }
}

/**
 * 收藏集合三向合并(基线 / 本地 / 云端):
 * - 任一端相对基线删除的 id 以删除为准(跨设备取消收藏能真正传播);
 * - 任一端相对基线新增的 id 都保留;
 * - 顺序本地在前(最近收藏在本地最前),云端新增按云端顺序追加。
 */
export function mergeNewsFavoriteIds(
  base: readonly string[],
  local: readonly string[],
  remote: readonly string[],
): string[] {
  const baseIds = uniqueNewsIds(base)
  const localIds = uniqueNewsIds(local)
  const remoteIds = uniqueNewsIds(remote)
  const localSet = new Set(localIds)
  const remoteSet = new Set(remoteIds)
  const removed = new Set<string>()
  for (const id of baseIds) {
    if (!localSet.has(id) || !remoteSet.has(id)) removed.add(id)
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of [...localIds, ...remoteIds]) {
    if (seen.has(id) || removed.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

/** 收藏集合增删:幂等;无需变化时返回原引用(调用方据此决定是否落盘) */
export function withNewsFavoriteId(
  prev: readonly string[],
  id: string,
  nextFavorited: boolean,
): string[] {
  const cleanId = id.trim()
  if (!cleanId) return prev as string[]
  const has = prev.includes(cleanId)
  if (nextFavorited === has) return prev as string[]
  return nextFavorited ? [cleanId, ...prev] : prev.filter((item) => item !== cleanId)
}

/**
 * 派生当前生效搜索词:提交值优先(仅当与当前输入一致),否则跟随防抖值。
 * 这样「输入停顿 300ms 自动搜」与「按回车立即搜」共用同一份搜索状态,
 * 不必再由各端手写 `setTimeout` / `submitted` 两套状态。
 */
export function resolveNewsSearch(
  input: string,
  debounced: string,
  submitted: string | null,
): string {
  const normalizedInput = normalizeNewsSearchText(input)
  if (submitted !== null && submitted === normalizedInput) return submitted
  return normalizeNewsSearchText(debounced)
}
