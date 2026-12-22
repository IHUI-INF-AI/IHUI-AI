// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯频道目录（Web / RN / API 共用的唯一口径）。
 *
 * 对标 AIHOT 首页频道条：精选 / 全部 / 一手 / 模型 / 产品 / 行业 / 论文 / 教程 / 观点。
 * 每个频道只描述「筛选语义」，不各自拼请求：页面用 buildNewsArticlesQuery 统一构造参数，
 * 后端只用同一份一手来源名单判定 firstParty，防止两端各写一套口径漂移。
 */
import {
  buildNewsArticlesQuery,
  resolveNewsCategoryFilter,
  type NewsArticlesQuery,
  type NewsCategorySourceRow,
} from './feed'

export type NewsChannelId =
  | 'selected'
  | 'all'
  | 'first-party'
  | 'model-release'
  | 'product'
  | 'industry'
  | 'paper'
  | 'tutorial'
  | 'opinion'

export interface NewsChannelSpec {
  id: NewsChannelId
  label: string
  /** 频道说明：频道条下方一行小字，帮助用户理解这个频道在看什么 */
  caption: string
  /** 只看 AI 精选（is_selected = true） */
  selected?: boolean
  /** 只看一手来源（官方博客 / 公告 / 原始信源） */
  firstParty?: boolean
  /** 复用主题目录 slug（@ihui/shared/news topics.ts） */
  topic?: string
  /** 复用分类名称（动态分类 id 由页面按名称解析） */
  categoryName?: string
}

export const NEWS_CHANNELS: readonly NewsChannelSpec[] = [
  {
    id: 'selected',
    label: '精选',
    caption: 'AI 替你看完全部信源，只留值得花时间的要闻与深度。',
    selected: true,
  },
  {
    id: 'all',
    label: '全部',
    caption: '按时间倒序的全部资讯，含快讯与社区讨论。',
  },
  {
    id: 'first-party',
    label: '一手',
    caption: '官方博客、公告与原始信源，直接听当事方怎么说。',
    firstParty: true,
  },
  {
    id: 'model-release',
    label: '模型',
    caption: '新模型发布、能力更新与基准成绩。',
    topic: 'model-release',
  },
  {
    id: 'product',
    label: '产品',
    caption: 'AI 产品上新、功能更新与体验评测。',
    topic: 'product',
  },
  {
    id: 'industry',
    label: '行业',
    caption: '融资、公司、政策与产业动向。',
    categoryName: 'AI 产业动态',
  },
  {
    id: 'paper',
    label: '论文',
    caption: '论文解读、研究进展与技术报告。',
    topic: 'paper',
  },
  {
    id: 'tutorial',
    label: '教程',
    caption: '实战教程、开源项目与工具用法。',
    topic: 'tutorial',
  },
  {
    id: 'opinion',
    label: '观点',
    caption: '行业观察、访谈与争议讨论。',
    topic: 'opinion',
  },
]

export const NEWS_DEFAULT_CHANNEL_ID: NewsChannelId = 'selected'

/** 把 URL / 外部输入解析成合法频道 id；未识别时回落到默认「精选」。 */
export function normalizeNewsChannelId(raw: unknown): NewsChannelId {
  const id = typeof raw === 'string' ? raw.trim() : ''
  return findNewsChannel(id)?.id ?? NEWS_DEFAULT_CHANNEL_ID
}

export function findNewsChannel(raw: unknown): NewsChannelSpec | undefined {
  const id = typeof raw === 'string' ? raw.trim() : ''
  if (!id) return undefined
  return NEWS_CHANNELS.find((channel) => channel.id === id)
}

export function getNewsChannel(id: NewsChannelId): NewsChannelSpec {
  return findNewsChannel(id) ?? NEWS_CHANNELS[0]!
}

/** 频道可分享地址：默认「精选」用干净地址 /news，其余带 channel 参数。 */
export function buildNewsChannelHref(id: NewsChannelId): string {
  const normalized = normalizeNewsChannelId(id)
  return normalized === NEWS_DEFAULT_CHANNEL_ID ? '/news' : `/news?channel=${normalized}`
}

/** 频道文案的 i18n 键（namespace 相对键，唯一真相源；两端各自在 `newsChannels` 命名空间里查文案）。 */
interface NewsChannelI18nKeys {
  label: string
  caption: string
}

export const NEWS_CHANNEL_I18N_KEYS: Record<NewsChannelId, NewsChannelI18nKeys> = {
  selected: { label: 'labelSelected', caption: 'captionSelected' },
  all: { label: 'labelAll', caption: 'captionAll' },
  'first-party': { label: 'labelFirstParty', caption: 'captionFirstParty' },
  'model-release': { label: 'labelModelRelease', caption: 'captionModelRelease' },
  product: { label: 'labelProduct', caption: 'captionProduct' },
  industry: { label: 'labelIndustry', caption: 'captionIndustry' },
  paper: { label: 'labelPaper', caption: 'captionPaper' },
  tutorial: { label: 'labelTutorial', caption: 'captionTutorial' },
  opinion: { label: 'labelOpinion', caption: 'captionOpinion' },
}

/**
 * 「行业」频道按分类名解析动态分类 id（分类接口返回顺序/ID 不写死，Web/RN 同一份解析）。
 * 解析不到时返回 undefined，让列表回落为不带 categoryId。
 */
function resolveNewsChannelCategoryId(
  channel: NewsChannelSpec,
  categories: readonly NewsCategorySourceRow[] | null | undefined,
): string | undefined {
  if (!channel.categoryName || !Array.isArray(categories)) return undefined
  const hit = categories.find(
    (item) => item && typeof item.name === 'string' && item.name.trim() === channel.categoryName,
  )
  if (!hit || hit.id === undefined || hit.id === null) return undefined
  const id = String(hit.id).trim()
  return id || undefined
}

/** 频道 + 页内筛选 → 列表查询参数（Web / RN 唯一组合入口，禁止端内再拼第二套频道筛选语义）。 */
interface NewsChannelArticlesQueryInput {
  /** 频道 id（原样接受 URL/深链/存储值，未识别回落默认「精选」） */
  channel?: unknown
  /** 分类表实回行（仅「行业」频道按 categoryName 动态解析分类 id 时需要） */
  categories?: readonly NewsCategorySourceRow[] | null
  page?: number
  pageSize?: number
  /** 用户手选分类 id（优先级高于频道内建分类解析） */
  categoryId?: string | null
  search?: string | null
  sort?: 'latest' | 'score'
  /** 用户手选主题 slug（优先级高于频道内建主题） */
  topic?: string | null
}

/**
 * 频道 + 页内筛选 → 列表查询参数。
 * 语义与 AIHOT 频道对齐：精选→selected、一手→firstParty、模型/产品/论文/教程/观点→topic、
 * 行业→动态分类 id；其余（搜索/排序/用户手选分类或主题）原样透传。
 */
export function buildNewsChannelArticlesQuery(
  input: NewsChannelArticlesQueryInput = {},
): NewsArticlesQuery {
  const spec = getNewsChannel(normalizeNewsChannelId(input.channel))
  const industryCategoryId = resolveNewsChannelCategoryId(spec, input.categories)
  const manualTopic = typeof input.topic === 'string' ? input.topic.trim() : ''
  return buildNewsArticlesQuery({
    page: input.page,
    pageSize: input.pageSize,
    categoryId: resolveNewsCategoryFilter(input.categoryId) ?? industryCategoryId,
    search: input.search,
    selected: spec.selected === true,
    firstParty: spec.firstParty === true,
    sort: input.sort,
    topic: manualTopic || spec.topic || '',
  })
}

/** 一手来源域名（sourceUrl 命中即视为官方/原始信源，不区分是否带 www）。 */
export const NEWS_FIRST_PARTY_HOSTS: readonly string[] = [
  'openai.com',
  'anthropic.com',
  'claude.com',
  'deepmind.google',
  'deepmind.com',
  'blog.google',
  'ai.google',
  'research.google',
  'googleblog.com',
  'ai.meta.com',
  'about.fb.com',
  'blogs.microsoft.com',
  'azure.microsoft.com',
  'news.microsoft.com',
  'blogs.nvidia.com',
  'developer.nvidia.com',
  'huggingface.co',
  'deepseek.com',
  'qwen.ai',
  'alibabacloud.com',
  'aliyun.com',
  'moonshot.cn',
  'minimaxi.com',
  'zhipuai.cn',
  'z.ai',
  'x.ai',
  'mistral.ai',
  'cohere.com',
  'stability.ai',
  'runwayml.com',
  'midjourney.com',
  'perplexity.ai',
  'together.ai',
  'groq.com',
  'cerebras.ai',
  'sambanova.ai',
  'github.blog',
  'machinelearning.apple.com',
]

/**
 * 一手来源名称特征（仅在无法从域名判定时兜底，如聚合源标注「Anthropic：Newsroom（网页）」）。
 * 只收明确的官方口径词，避免把「X：某员工」之类的转述也算成一手。
 */
export const NEWS_FIRST_PARTY_NAME_PATTERNS: readonly string[] = [
  'Newsroom',
  '官方博客',
  '官方公告',
  '官方发布',
  '：Blog',
  '：News',
  '：Research',
]

/**
 * 判断一条资讯是否来自一手来源（官网域名或官方口径来源名）。
 * Web / RN 日报统计与「一手」徽标共用此判定，避免端内各写一套。
 */
export function isNewsFirstPartySource(input: {
  sourceName?: string | null
  sourceUrl?: string | null
}): boolean {
  const rawUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : ''
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '')
      if (
        host &&
        NEWS_FIRST_PARTY_HOSTS.some((official) => host === official || host.endsWith(`.${official}`))
      ) {
        return true
      }
    } catch {
      // 非合法 URL 时继续按来源名兜底判定
    }
  }
  const name = typeof input.sourceName === 'string' ? input.sourceName.trim() : ''
  if (!name) return false
  return NEWS_FIRST_PARTY_NAME_PATTERNS.some((pattern) => name.includes(pattern))
}