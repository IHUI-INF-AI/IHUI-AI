

export interface MonitorItem {
  key: string
  name: string
  percent: number
  detail: string
}

export interface DocListItem {
  id: string
  title: string
  category: string
  path: string
  createdAt: string
  createdBy: string
  markdown?: string
  fileUrl?: string
  fileType?: string
}

// ═══════════════════════════════════════════════════════════
// 6. API Group 模块
// ═══════════════════════════════════════════════════════════

export interface ApiGroup {
  id: string
  name: string
  description?: string
  appIds?: string[]
  status: 'active' | 'disabled'
  createdAt: string
  updatedAt: string
}

// ═══════════════════════════════════════════════════════════
// 7. Home 模块
// ═══════════════════════════════════════════════════════════

export interface HomeBanner {
  id: string
  title: string
  imageUrl: string
  linkUrl?: string
  sort: number
  status: number
}

// ═══════════════════════════════════════════════════════════
// 8. Models 模块
// ═══════════════════════════════════════════════════════════

export type ModelType =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'agent'
  | 'dashscope'
  | 'baidu'
  | 'alibaba'
  | 'tencent'
  | 'doubao'
  | 'zhipu'
  | 'moonshot'
  | 'custom'

// ═══════════════════════════════════════════════════════════
// 11. Packages 模块
// ═══════════════════════════════════════════════════════════

export interface PackageInfo {
  id: string
  name: string
  description?: string
  price: number
  quota: number
  usedQuota: number
  remainingQuota: number
  status: 'active' | 'expired' | 'suspended'
  startDate: string
  endDate: string
  createdAt: string
  updatedAt: string
  appIds?: string[]
  apps?: Array<{ id: string; name: string }>
}

// ═══════════════════════════════════════════════════════════
// 12. SDK 模块
// ═══════════════════════════════════════════════════════════

type SdkLanguage =
  | 'typescript'
  | 'javascript'
  | 'python'
  | 'java'
  | 'go'
  | 'rust'
  | 'php'
  | 'ruby'
  | 'csharp'
  | 'swift'

export interface SdkConfig {
  language: SdkLanguage
  version: string
  baseUrl: string
  apiKey?: string
  timeout?: number
  retryConfig?: {
    maxRetries: number
    retryDelay: number
  }
}

// ═══════════════════════════════════════════════════════════
// 19. Tools 模块
// ═══════════════════════════════════════════════════════════

export interface Tool {
  id: string
  name: string
  description: string
  icon?: string
  category: string
  type: 'api' | 'plugin' | 'widget' | 'service'
  rating: number
  ratingCount: number
  usageCount: number
  price?: number
  isFree: boolean
  isFavorite?: boolean
  tags?: string[]
  createTime: string
  updateTime?: string
  documentation?: string
  creatorName?: string
}

export interface ToolCategory {
  id: string
  name: string
  description?: string
  icon?: string
  count?: number
}

// ═══════════════════════════════════════════════════════════
// 20. Workflows 模块
// ═══════════════════════════════════════════════════════════

interface WorkflowNode {
  id: string
  type: 'agent' | 'condition' | 'loop' | 'parallel' | 'action' | 'input' | 'output'
  name: string
  config: Record<string, unknown>
  position: { x: number; y: number }
}

interface WorkflowEdge {
  id: string
  source: string
  target: string
  condition?: string
  label?: string
}

interface WorkflowVariable {
  name: string
  type: 'string' | 'number' | 'boolean' | 'object' | 'array'
  defaultValue?: unknown
  description?: string
}

interface WorkflowTrigger {
  type: 'api' | 'webhook' | 'schedule' | 'event'
  config: Record<string, unknown>
}

export interface Workflow {
  id: string
  name: string
  description?: string
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  variables?: WorkflowVariable[]
  triggers?: WorkflowTrigger[]
  status: 'draft' | 'published' | 'archived'
  version: string
  createTime?: string
  updateTime?: string
}

// ═══════════════════════════════════════════════════════════
// 28. FastAPI 类型 (P3)
// ═══════════════════════════════════════════════════════════

export interface ChatCompletionRequest {
  model: string
  messages: Array<{ role: string; content: string }>
  temperature?: number
  maxTokens?: number
  stream?: boolean
  tools?: Array<Record<string, unknown>>
}

// ═══════════════════════════════════════════════════════════
// 30. Article 模块 — 文章(对应旧架构 article.ts)
// ═══════════════════════════════════════════════════════════

/** 文章 */
export interface Article {
  id: string
  title: string
  content?: string
  summary?: string
  coverImage?: string
  categoryId?: string
  categoryName?: string
  authorId?: string
  authorName?: string
  viewCount?: number
  likeCount?: number
  commentCount?: number
  isPinned?: boolean
  isPublished?: boolean
  publishTime?: string
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

// ═══════════════════════════════════════════════════════════
// 31. News 模块 — 资讯(对应旧架构 news.ts)
// ═══════════════════════════════════════════════════════════

/** 资讯 */
export interface News {
  id: string
  title: string
  content?: string
  summary?: string
  coverImage?: string
  source?: string
  categoryId?: string
  categoryName?: string
  viewCount?: number
  likeCount?: number
  isTop?: boolean
  isPinned?: boolean
  isPublished?: boolean
  publishTime?: string
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

// ═══════════════════════════════════════════════════════════
// 32. Private Letter 模块 — 私信(对应旧架构 message/letter.ts)
// ═══════════════════════════════════════════════════════════

/** 私信会员(会话联系人) */
export interface LetterMember {
  memberId: string
  nickname: string
  avatar?: string
  lastMessage?: string
  lastMessageTime?: string
  unreadCount?: number
  [key: string]: unknown
}

/** 私信消息 */
export interface PrivateLetter {
  id: string
  fromUserId: string
  toUserId: string
  content: string
  type?: 'text' | 'image' | 'file'
  isRead?: boolean
  readTime?: string
  createdAt: string
  [key: string]: unknown
}

/** 系统通知 */
export interface Notice {
  id: string
  userId: string
  type: 'system' | 'announcement' | 'reply' | 'like' | 'follow'
  title: string
  content: string
  isRead?: boolean
  readTime?: string
  createdAt: string
  [key: string]: unknown
}

/** 积分记录 */
export interface PointRecord {
  id: string
  userId: string
  type: 'earn' | 'spend' | 'freeze' | 'unfreeze' | 'expire'
  amount: number
  balance?: number
  reason: string
  relatedId?: string
  createdAt: string
  [key: string]: unknown
}

// ═══════════════════════════════════════════════════════════
// 34. Search 模块 — 搜索(对应旧架构 search/index.ts)
// ═══════════════════════════════════════════════════════════

/** 搜索类型 */
export interface SearchType {
  type: string
  label: string
  icon?: string
  [key: string]: unknown
}

/** 热词 */
export interface HotWord {
  keyword: string
  rank: number
  searchCount?: number
  trend?: 'up' | 'down' | 'stable'
  [key: string]: unknown
}

/** 搜索结果项(多类型联合) */
export interface SearchContentItem {
  id: string
  type: 'lesson' | 'live' | 'article' | 'news' | 'ask' | 'resource' | 'exam'
  title: string
  summary?: string
  coverImage?: string
  url?: string
  highlight?: string
  score?: number
  [key: string]: unknown
}

// ═══════════════════════════════════════════════════════════
// 35. Agreement 模块 — 协议(对应旧架构 agreement.ts)
// ═══════════════════════════════════════════════════════════

/** 用户协议 */
export interface Agreement {
  id: string
  type: 'user' | 'privacy' | 'member' | 'payment' | 'service'
  title: string
  content: string
  version: string
  effectiveTime?: string
  isCurrent?: boolean
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}

// ═══════════════════════════════════════════════════════════
// 36. Carousel 模块 — 轮播图(对应旧架构 carousel.ts)
// ═══════════════════════════════════════════════════════════

/** 轮播图 */
export interface Carousel {
  id: string
  title: string
  imageUrl: string
  linkUrl?: string
  linkType?: 'internal' | 'external' | 'none'
  sort?: number
  isActive?: boolean
  startTime?: string
  endTime?: string
  createdAt: string
  updatedAt?: string
  [key: string]: unknown
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠