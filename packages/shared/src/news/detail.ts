// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 资讯详情共享模型(跨端唯一真相源,2026-12-19 立)。
 *
 * Web `/news/[id]` 与 RN `NewsArticleScreen` 此前各自定义裸行类型、各自拆 `tags`、
 * 各自取数(Web 绕 api-client 直连,RN 用 fetchApi 绕过声明过时的 getNewsById)。
 * 本模块收口详情裸行归一:两端共用同一份字段裁剪/空值兜底/标签拆分/计数保留规则,
 * 宿主只负责取数(api-client getNewsById)与视图编排。
 */
import { resolveNewsCoverUrl, resolveNewsDefaultCoverUrl } from './cover'

export interface NewsArticleDetailSource {
  id?: string | number | null
  title?: string | null
  summary?: string | null
  content?: string | null
  coverImage?: string | null
  authorName?: string | null
  categoryId?: string | null
  categoryName?: string | null
  viewCount?: number | null
  publishedAt?: string | null
  isPinned?: boolean | null
  /** 后端表无 tags 列;兼容逗号串与数组两种既有读法 */
  tags?: string | readonly unknown[] | null
  /** 详情接口目前不回交互计数;只有真拿到有效数字才保留,不拿 0 冒充 */
  likeCount?: number | null
  favoriteCount?: number | null
  commentCount?: number | null
  /** 历史命名:部分接口/旧字段用 commentNum 表达同一语义 */
  commentNum?: number | null
  /** 情报层字段（2026-12-19）：AI 评分、推荐理由、原文链接、原文时间、事件脉络 */
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
  originalTitle?: string | null
  originalPublishedAt?: string | null
  isSelected?: boolean | null
  storyPublicId?: string | null
  topicTags?: readonly unknown[] | null
  externalId?: string | null
  ingestSource?: string | null
}

/** 归一后的资讯详情(Web/RN 同一消费形状,兼容 @ihui/types NewsArticleItem) */
export interface NewsArticleDetail {
  id: string
  title: string
  summary: string | null
  content: string
  coverImage: string | null
  /** 默认封面地址(封面加载失败时二次回落,跨端解析器统一填充) */
  coverFallback?: string
  authorName: string | null
  categoryId: string | null
  categoryName: string | null
  viewCount: number
  publishedAt: string | null
  isPinned: boolean
  tags: string[]
  likeCount?: number
  favoriteCount?: number
  commentCount?: number
  aiScore: number | null
  recommendReason: string | null
  sourceUrl: string | null
  originalTitle: string | null
  originalPublishedAt: string | null
  isSelected: boolean
  storyPublicId: string | null
  topicTags: string[]
}

function normalizeNullableText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return value.trim() ? value : null
}

function normalizeOptionalCount(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return undefined
  return Math.trunc(value)
}

/** 标签归一:支持 `"a,b"` 与数组两种形态,去空白、丢空值、保序去重 */
export function normalizeNewsTags(raw: NewsArticleDetailSource['tags']): string[] {
  const list: readonly unknown[] = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : []
  const seen = new Set<string>()
  const tags: string[] = []
  for (const item of list) {
    if (typeof item !== 'string') continue
    const tag = item.trim()
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    tags.push(tag)
  }
  return tags
}

/**
 * 把 `GET /api/news/articles/:id` 的 `{ article }` 裸行归一为跨端详情模型。
 * 缺文章或 id 为空返回 null(宿主据此落「资讯不存在」);其余可选字段按统一缺省值补齐。
 * 封面缺省回落站内默认封面(资讯一定要有配图),底座解析由宿主经 `resolveCoverUrl` 注入。
 */
export function normalizeNewsArticleDetail(
  raw: NewsArticleDetailSource | null | undefined,
  opts: { resolveCoverUrl?: (url: string) => string } = {},
): NewsArticleDetail | null {
  if (!raw || typeof raw !== 'object') return null
  const id = raw.id == null ? '' : String(raw.id).trim()
  if (!id) return null

  const likeCount = normalizeOptionalCount(raw.likeCount)
  const favoriteCount = normalizeOptionalCount(raw.favoriteCount)
  const commentCount =
    normalizeOptionalCount(raw.commentCount) ?? normalizeOptionalCount(raw.commentNum)
  const rawScore = Number(raw.aiScore)
  const aiScore =
    raw.aiScore == null || !Number.isFinite(rawScore)
      ? null
      : Math.max(0, Math.min(100, Math.round(rawScore)))
  const topicTags = Array.isArray(raw.topicTags)
    ? raw.topicTags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
    : []

  return {
    id,
    title: typeof raw.title === 'string' ? raw.title : '',
    summary: normalizeNullableText(raw.summary),
    content: typeof raw.content === 'string' ? raw.content : '',
    coverImage: resolveNewsCoverUrl(raw.coverImage, opts.resolveCoverUrl),
    coverFallback: resolveNewsDefaultCoverUrl(opts.resolveCoverUrl),
    authorName: normalizeNullableText(raw.authorName),
    categoryId: normalizeNullableText(raw.categoryId),
    categoryName: normalizeNullableText(raw.categoryName),
    viewCount: normalizeOptionalCount(raw.viewCount) ?? 0,
    publishedAt: normalizeNullableText(raw.publishedAt),
    isPinned: raw.isPinned === true,
    tags: normalizeNewsTags(raw.tags),
    ...(likeCount !== undefined ? { likeCount } : {}),
    ...(favoriteCount !== undefined ? { favoriteCount } : {}),
    ...(commentCount !== undefined ? { commentCount } : {}),
    aiScore,
    recommendReason: normalizeNullableText(raw.recommendReason),
    sourceUrl: normalizeNullableText(raw.sourceUrl),
    originalTitle: normalizeNullableText(raw.originalTitle),
    originalPublishedAt: normalizeNullableText(raw.originalPublishedAt),
    isSelected: raw.isSelected === true,
    storyPublicId: normalizeNullableText(raw.storyPublicId),
    topicTags,
  }
}
