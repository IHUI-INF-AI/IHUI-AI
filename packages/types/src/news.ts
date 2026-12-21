// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯详情屏的形状单源(web `/news/[id]` ↔ RN `NewsArticle`)。
 *
 * 2026-10-28 立;2026-12-19 起 Web `/news/[id]` 与 RN `NewsArticle` 统一走
 * `api-client getNewsById` + `@ihui/shared/news` 的 `normalizeNewsArticleDetail`,
 * 两端详情消费同一份归一结果,本类型是共享 RN 屏的受控渲染契约。
 *
 * ⚠️ 端点实回(`GET /api/news/articles/:id` → `success({ article })`):
 * `article` 是 `news_articles` 表行 left join `news_categories.name` 的扁平对象,
 * 表里**没有** `tags` 列,详情目前也不回 `likeCount/favoriteCount/commentCount`;
 * 这些字段只在真拿到有效值时才保留,缺失时两端都不渲染,不再拿 0 或估算值冒充。
 *
 * 所以:除 `id` / `title` / `content` 外全部可选,后端没给就传 null/undefined,
 * 屏上跳过的就是真没有的;交互计数只在真拿到数字时才渲染。
 */
import type { TFunction } from './app-shared.js'

/** 资讯详情正文条目 */
export interface NewsArticleItem {
  id: string
  title: string
  /** 摘要(web 在标题下与引用块各渲染一次) */
  summary?: string | null
  /** 正文。后端列是 text,web 走 SafeHtml 当 HTML 渲染;RN 无等价物,按段落纯文本落地 */
  content: string
  /** 封面图 URL */
  coverImage?: string | null
  /** 封面加载失败时的默认封面 URL */
  coverFallback?: string | null
  /** 作者署名(后端是自由文本列,不是 user 关联读法) */
  authorName?: string | null
  /** 分类名(后端 left join `news_categories.name` 得来,未命中为 null) */
  categoryName?: string | null
  /** 浏览量(响应里是自增前的值) */
  viewCount?: number | null
  /** 发布时间 ISO 串 */
  publishedAt?: string | null
  /** 标签(后端无此列,通常为空数组;逗号串/数组拆分统一由 @ihui/shared/news 归一) */
  tags?: string[]
  /** 点赞数(后端详情不回,缺失则不渲染) */
  likeCount?: number | null
  /** 收藏数(同上) */
  favoriteCount?: number | null
  /** 评论数(同上) */
  commentCount?: number | null
  /** 情报层(2026-12-19) */
  aiScore?: number | null
  recommendReason?: string | null
  sourceUrl?: string | null
  originalTitle?: string | null
  originalPublishedAt?: string | null
  isSelected?: boolean
  storyPublicId?: string | null
  topicTags?: string[]
}

/** 事件脉络展示契约(与 @ihui/shared/news NewsStoryContext 结构一致,仅作屏 props) */
export interface NewsStoryContextView {
  publicId: string
  hot: {
    rank: number
    sourceCount: number
    signalCount: number
    participantCount: number
    sourceNames: string[]
    latestAt: string | null
  } | null
  coverage: {
    id: string
    title: string
    sourceName: string | null
    sourceUrl: string | null
    aiScore: number | null
    publishedAt: string | null
  }[]
}

/**
 * NewsArticleScreen 受控 props 契约。
 * 平台无关:取数、登录态、导航全部由 wrapper 注入;颜色走 colorScheme 语义 token。
 */
export interface NewsArticleScreenProps {
  t: TFunction
  /** 正文;`null` + 非 loading 且无 error ⇒ 渲染「资讯不存在」 */
  article: NewsArticleItem | null
  /** 首屏加载中(整屏骨架) */
  loading: boolean
  /** 加载失败文案(非空渲染错误态 + 重试) */
  error: string
  /** 顶部返回 */
  onBack: () => void
  /** 错误态重试 / 不存在时重新拉取 */
  onRetry: () => void
  colorScheme?: 'light' | 'dark'
  /** 事件脉络(同一事件的多源报道聚合);没有则整块不渲染 */
  story?: NewsStoryContextView | null
  /** 点击事件脉络里的其他报道,由宿主注入跳转 */
  onOpenArticle?: (id: string) => void
  /** 当前用户是否已收藏该文章(本地收藏,与 Web 同一份 useNewsFavorites 口径) */
  favorite?: boolean
  /** 切换收藏;缺省不渲染收藏按钮 */
  onToggleFavorite?: () => void
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
