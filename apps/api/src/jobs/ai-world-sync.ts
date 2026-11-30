// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI World 数据同步任务(深度打磨版 2026-07-22)
 *
 * 数据源(只用原始源,严禁抓 ai-bot.cn):
 * 1. AI 资讯官方 blog RSS(12 站:OpenAI / Anthropic / DeepMind / Meta / MS / HF / Stability / Mistral / Cohere / NVIDIA / Google Research / Apple ML)
 * 2. 国外科技媒体 RSS(8 站:TechCrunch / The Verge / VentureBeat / MIT Tech Review / Wired / Ars Technica / The Information / Stratechery)
 * 3. 国内 AI 媒体 RSS(10 站,走 RSSHUB_URL:量子位 / 机器之心 / 新智元 / AI 科技评论 / PaperWeekly / AI 前线 / InfoQ AI / 36氪 AI / 雷锋网 AI / 澎湃 AI)
 * 4. AI 论文(arXiv cs.AI+CL+LG+CV+NE+stat.ML + Hugging Face Daily Papers)
 * 5. GitHub Trending(12 topics:ai/llm/ml/dl/transformer/chatbot/langchain/agent/diffusion/gpt/rag/neural-network)
 * 6. AI APP 元数据(35+ 国内外应用官网 cheerio 抓取)
 * 7. AI 工具元数据(35+ 国内外工具官网 cheerio 抓取)
 *
 * 调度:node-cron `0 0,12 * * *`(每日 0 点 + 12 点各跑一次,12 小时间隔)
 * 失败重试:单源 3 次重试,3 次失败写 aiWorldSyncLog 表 + 跳过,不阻塞其他源
 * LLM 改写:用项目内 AI_SERVICE_URL/llm/complete,批处理 + 失败降级用原始摘要
 * 反对齐:UI/字体/icon 用本项目 token,分类 slug 全自定义,文案用原始源原文
 */

import cron, { type ScheduledTask } from 'node-cron'
import RSSParser from 'rss-parser'
import * as cheerio from 'cheerio'
import net from 'node:net'
import { parquetReadObjects } from 'hyparquet'
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import {
  aiWorldCategories,
  aiWorldItems,
  aiWorldRankings,
  aiWorldSyncLog,
  type NewAiWorldItem,
  type NewAiWorldRanking,
} from '@ihui/database'

import { db } from '../db/index.js'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
import { logger } from '../utils/logger.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { getSystemAccessToken } from '../utils/system-access-token.js'
import {
  AI_APPS,
  AI_REPOS_GITHUB,
  AI_TOOLS,
  AI_WORLD_CN_SOURCES,
  type AiWorldCatalogEntry,
} from './ai-world-catalog.js'
import { AI_WORLD_EXTRA_CONTENT } from './ai-world-content-extra.js'
import {
  fetchWithinDeadline,
  mergedSignal,
  type FetchDeadlineImpl,
} from '../utils/fetch-deadline.js'

// ===== 类型定义 =====

/**
 * 单次同步最多自动退役 20 条目录条目。
 *
 * 2026-11-30 事故护栏:生产曾因部署的目录数组落后于 DB,一次 prune 把
 * 30 个国内应用 + 24 个国内工具全部 status=0,公网 90/86 回退成 60/62。
 * 正常「同 source 换 URL」的清理远小于 20;超过阈值说明目录与 DB 漂移,
 * 必须人工确认,不能静默下线。
 */
const MAX_AUTO_RETIRE_PER_RUN = 20

export type ItemKind = 'news' | 'paper' | 'project' | 'tool' | 'app'

export interface FetchedItem {
  kind: ItemKind
  source: string
  sourceUrl: string
  title: string
  summary?: string
  content?: string
  url?: string
  coverImage?: string
  publishedAt?: Date
  metadata?: Record<string, unknown>
  /** 候选分类 slug,用于自动关联 categoryId(可选) */
  categorySlug?: string
}

export interface SyncSourceResult {
  source: string
  kind: ItemKind | 'ranking' | 'trending'
  status: 'success' | 'failed' | 'partial'
  itemCount: number
  error?: string
  startedAt: Date
  finishedAt?: Date
}

// ===== 模型排行榜类型定义(2026-07-22 新增,5 大权威榜单) =====

export type LeaderboardId =
  'lmsys' | 'opencompass' | 'hf-open-llm' | 'superclue' | 'artificial-analysis'

export interface LeaderboardEntry {
  leaderboard: LeaderboardId
  category: string // 'overall' | 'coding' | 'math' | 'reasoning' | 'chinese' | 'english' | 'multiturn' | 'hard-prompts'
  rank: number
  modelName: string
  provider?: string
  score?: string
  scores?: Record<string, unknown> // {elo, ci_lower, ci_upper, votes, organization, license}
  publishedAt?: Date
}

// ===== 数据源配置 =====

/** RSSHub base URL(默认公共实例,生产建议自部署) */
function rsshub(path: string): string {
  const base = process.env.RSSHUB_URL?.replace(/\/$/, '') || 'https://rsshub.app'
  return `${base}${path}`
}

/** 国外官方 blog RSS(12 站) */
const RSS_FEEDS_OFFICIAL: Array<{
  source: string
  url: string
  kind: ItemKind
  categorySlug?: string
}> = [
  { source: 'openai', url: 'https://openai.com/blog/rss.xml', kind: 'news', categorySlug: 'chat' },
  // 2026-09-05 复核:以下官方源已死,剔除并替换(实测记录见行尾)
  // - anthropic:/news/rss.xml 404(官方停供)
  // - meta-ai:ai.meta.com/blog/rss/ 400
  // - microsoft-ai:blogs.microsoft.com 000(反爬阻断)
  // - stability-ai:返回 Squarespace HTML 壳,非 RSS
  // - cohere:返回 Next.js HTML 壳,非 RSS
  // 替代:google-ai / meta-engineering / aws-ml / qwen-blog(下)
  {
    source: 'deepmind',
    url: 'https://deepmind.google/blog/rss.xml',
    kind: 'news',
    categorySlug: 'multimodal',
  },
  {
    source: 'google-ai',
    url: 'https://blog.google/technology/ai/rss/',
    kind: 'news',
    categorySlug: 'platform',
  },
  {
    source: 'meta-engineering',
    url: 'https://engineering.fb.com/feed/',
    kind: 'news',
    categorySlug: 'platform',
  },
  {
    source: 'aws-ml',
    url: 'https://aws.amazon.com/blogs/machine-learning/feed/',
    kind: 'news',
    categorySlug: 'platform',
  },
  {
    source: 'qwen-blog',
    url: 'https://qwenlm.github.io/blog/index.xml',
    kind: 'news',
    categorySlug: 'chat',
  },
  {
    source: 'huggingface-blog',
    url: 'https://huggingface.co/blog/feed.xml',
    kind: 'news',
    categorySlug: 'platform',
  },
  { source: 'mistral-ai', url: 'https://mistral.ai/rss.xml', kind: 'news', categorySlug: 'chat' }, // 2026-09-05 复核:RSS 有效(20 条),此前误判死亡,保留
  {
    source: 'nvidia-ai',
    url: 'https://blogs.nvidia.com/blog/category/deep-learning/feed/',
    kind: 'news',
    categorySlug: 'platform',
  },
  {
    source: 'google-research',
    url: 'https://research.google/blog/rss/',
    kind: 'news',
    categorySlug: 'multimodal',
  },
  {
    source: 'apple-ml',
    url: 'https://machinelearning.apple.com/rss.xml',
    kind: 'news',
    categorySlug: 'multimodal',
  },
]

/** 国外科技媒体 RSS(8 站) */
const RSS_FEEDS_MEDIA: Array<{ source: string; url: string; kind: ItemKind }> = [
  {
    source: 'techcrunch-ai',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    kind: 'news',
  },
  {
    source: 'the-verge-ai',
    url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    kind: 'news',
  },
  // 2026-09-05 复核剔除:venturebeat 429 限流、the-information 403 付费墙
  // 替代:marktechpost / kdnuggets / unite-ai(AI 专媒,实测 10-25 条/源)
  { source: 'mit-tech-review', url: 'https://www.technologyreview.com/feed/', kind: 'news' },
  { source: 'wired-ai', url: 'https://www.wired.com/feed/tag/ai/latest/rss', kind: 'news' },
  {
    source: 'ars-technica',
    url: 'https://feeds.arstechnica.com/arstechnica/features',
    kind: 'news',
  },
  { source: 'stratechery', url: 'https://stratechery.com/feed/', kind: 'news' },
  { source: 'marktechpost', url: 'https://www.marktechpost.com/feed/', kind: 'news' },
  { source: 'kdnuggets', url: 'https://www.kdnuggets.com/feed', kind: 'news' },
  { source: 'unite-ai', url: 'https://www.unite.ai/feed/', kind: 'news' },
]

/** 国内 AI 媒体 RSS(走自建 RSSHub,2026-09-05 深度根治后的存活清单) */
const RSS_FEEDS_CHINA: Array<{ source: string; url: string; kind: ItemKind }> = [
  { source: 'qbitai', url: rsshub('/qbitai/category/%E8%B5%84%E8%AE%AF'), kind: 'news' }, // 旧 /qbitai/articles 路由已被 RSSHub 移除,改用分类路由(资讯)
  { source: '36kr-ai', url: rsshub('/36kr/information/AI'), kind: 'news' }, // 旧 motif/452080 上游 404,information/AI 为 36氪 AI 频道(实测有文章)
  { source: 'leiphone-ai', url: rsshub('/leiphone/category/ai'), kind: 'news' }, // 旧 /leiphone/ai 改为 /category/ai
  { source: 'thepaper-ai', url: rsshub('/thepaper/channel/119908'), kind: 'news' }, // 259 非法频道 id;119908=科技;上游路由 ofetch 返回值 bug 已在本地 RSSHub 修复
  // 虎嗅为综合科技/商业源,2026-11-29 移出:实测混入关税、青旅、商学院等非 AI 新闻。
  // 以下源已确认无法恢复,不再配置(2026-09-05 审计):
  // - jiqizhixin:站点为反爬壳页,官方 /rss 302 至数据服务页,/graphql 与 /api/* 全部 404
  // - infoq:/topic/:id 的 alias 参数已被上游 API 移除(-2005 ID不能为空),无可用数字 id
  // - xinzhiyuan / aitechtalk / paperweekly:域名死亡(000)
  // - aiqianxun:域名已被无关站点抢注,严禁抓取
]

const RSS_FEEDS = [...RSS_FEEDS_OFFICIAL, ...RSS_FEEDS_MEDIA, ...RSS_FEEDS_CHINA]

/**
 * 综合媒体源的 AI 相关性过滤名单(2026-11-29)。
 * 官方博客和垂类 AI 媒体不进此名单;综合科技/商业源必须命中 AI 关键词才入库,
 * 否则会像虎嗅一样把关税、青旅、商学院等非 AI 内容带进资讯流。
 */
const AI_ONLY_RSS_SOURCES = new Set([
  'mit-tech-review',
  'ars-technica',
  'stratechery',
  'qbitai',
  '36kr-ai',
  'leiphone-ai',
  'thepaper-ai',
  'huxiu',
])

const AI_RELEVANCE_RE =
  /(?:\bAI\b|\bAIGC\b|\bLLMs?\b|大模型|人工智能|生成式|智能体|机器学习|深度学习|多模态|具身智能|算力|提示工程|微调|模型训练|推理模型|OpenAI|Anthropic|Claude|ChatGPT|GPT-\d|Gemini|DeepSeek|Kimi|Qwen|通义|文心|豆包|混元|智谱|Moonshot|Mistral|Llama|Hugging\s*Face|英伟达|NVIDIA|\bGPUs?\b|\bAGI\b|\bRAGs?\b|\bMCP\b|Agentic)/i

function isAiRelated(text: string): boolean {
  return AI_RELEVANCE_RE.test(text)
}

/** arXiv 分类(cs.AI+CL+LG+CV+NE+stat.ML) */
const ARXIV_CATEGORIES = ['cs.AI', 'cs.CL', 'cs.LG', 'cs.CV', 'cs.NE', 'stat.ML']
const ARXIV_MAX_RESULTS = 60

/** Hugging Face Daily Papers */
const HF_PAPERS_URL = 'https://huggingface.co/papers'

/** GitHub Trending topics(12 个) */
const GITHUB_TOPICS = [
  'ai',
  'llm',
  'machine-learning',
  'deep-learning',
  'transformer',
  'chatbot',
  'langchain',
  'agent',
  'stable-diffusion',
  'gpt',
  'rag',
  'neural-network',
]
const GITHUB_MAX_RESULTS = 60

// AI World 自定义分类(借鉴 ai-bot.cn 结构但重命名,不抄 slug)
export const AI_WORLD_CATEGORIES: Array<{
  slug: string
  name: string
  description: string
  icon: string
  sort: number
}> = [
  { slug: 'chat', name: '对话助手', description: '通用 AI 对话与聊天助手', icon: 'Bot', sort: 1 },
  {
    slug: 'image',
    name: '图像生成',
    description: 'AI 绘画、图像编辑与视觉创作',
    icon: 'Image',
    sort: 2,
  },
  {
    slug: 'video',
    name: '视频生成',
    description: 'AI 视频创作、剪辑与合成',
    icon: 'Video',
    sort: 3,
  },
  {
    slug: 'audio',
    name: '音频语音',
    description: 'AI 音乐、语音合成与音频处理',
    icon: 'Music',
    sort: 4,
  },
  {
    slug: 'code',
    name: '编程开发',
    description: 'AI 编程、代码生成与开发辅助',
    icon: 'Code',
    sort: 5,
  },
  {
    slug: 'productivity',
    name: '办公效率',
    description: 'AI 文档、表格、演示与办公协作',
    icon: 'Briefcase',
    sort: 6,
  },
  {
    slug: 'search',
    name: '搜索问答',
    description: 'AI 搜索引擎与知识问答',
    icon: 'Search',
    sort: 7,
  },
  {
    slug: 'platform',
    name: '开发平台',
    description: 'AI 模型托管、训练与部署平台',
    icon: 'Cloud',
    sort: 8,
  },
  {
    slug: 'framework',
    name: '框架库',
    description: 'AI 应用开发框架与工具链',
    icon: 'Boxes',
    sort: 9,
  },
  {
    slug: 'multimodal',
    name: '多模态',
    description: '融合文本、图像、音频的多模态 AI',
    icon: 'Layers',
    sort: 10,
  },
  {
    slug: 'news',
    name: 'AI 资讯',
    description: 'AI 行业动态、官方博客与新闻',
    icon: 'Newspaper',
    sort: 11,
  },
  {
    slug: 'paper',
    name: 'AI 论文',
    description: 'arXiv 与 Hugging Face 每日论文',
    icon: 'FileText',
    sort: 12,
  },
  {
    slug: 'project',
    name: '开源项目',
    description: 'GitHub 趋势 AI 开源项目',
    icon: 'Github',
    sort: 13,
  },
]

// ===== 抓取器 =====

const rssParser = new RSSParser({
  timeout: 20000,
  headers: { 'User-Agent': 'IHUI-AI/1.0 AI-World-Sync' },
})

const PROXY_PORTS = [7897, 7900, 7890, 7891, 7892, 7893, 7894, 7895, 7896, 7898, 7899]

/** 只做 TCP 探活:Clash 的 mixed-port 会随重启在 7897/7900 之间变化,不能写死。 */
function canConnectProxy(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    let done = false
    const finish = (ok: boolean) => {
      if (done) return
      done = true
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(300)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

let syncProxyCache: { url: string | null; at: number } = { url: null, at: 0 }

/** 优先用配置端口;配置端口挂了就自动扫描本机 Clash 常见端口,避免同步整批失败。 */
async function resolveSyncProxyUrl(): Promise<string | null> {
  const now = Date.now()
  if (now - syncProxyCache.at < 30_000) return syncProxyCache.url
  const configured = process.env.SYNC_PROXY_URL?.trim()
  const candidates: string[] = []
  if (configured) candidates.push(configured)
  for (const port of PROXY_PORTS) candidates.push(`http://127.0.0.1:${port}`)

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate)
      const port = Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80))
      if (await canConnectProxy(port, parsed.hostname)) {
        if (candidate !== configured) {
          logger.warn('[ai-world-sync] SYNC_PROXY_URL 不可用,自动切换到可用代理:', {
            configured,
            actual: candidate,
          })
        }
        syncProxyCache = { url: candidate, at: now }
        return candidate
      }
    } catch {
      // 配置不是合法 URL,继续尝试常见端口
    }
  }
  logger.warn('[ai-world-sync] 没有可用代理,本次请求走直连')
  syncProxyCache = { url: null, at: now }
  return null
}

const fetchWithTimeout = async (
  url: string,
  opts: RequestInit = {},
  timeoutMs = 20000,
): Promise<Response> => {
  // 2026-09-04:本机网络阻断大量国外数据源(huggingface/lmarena/suno/mistral 等 50+ 站)。
  // 配置 SYNC_PROXY_URL 后,同步抓取走出站代理;localhost/内网地址永不走代理。
  // 2026-11-29:Clash 重启后端口会在 7897/7900 之间变化,改成自动探活 + 失败重试。
  const label = `ai-world-sync 抓取 ${url}`
  const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/i.test(url)

  const run = async (proxyUrl: string | null): Promise<Response> => {
    if (proxyUrl && !isLocal) {
      const dispatcher = getSyncProxyAgent(proxyUrl)
      if (dispatcher) {
        // Node 22.22 的全局 fetch 已移除 RequestInit.dispatcher 支持,
        // 代理分支必须用 undici 自带 fetch 显式传 dispatcher。
        const proxiedInit: RequestInit & { dispatcher?: unknown } = { ...opts, dispatcher }
        return fetchWithinDeadline(url, proxiedInit, {
          timeoutMs,
          label,
          fetchImpl: undiciFetch as unknown as FetchDeadlineImpl,
        })
      }
    }
    return fetchWithinDeadline(url, opts, { timeoutMs, label })
  }

  if (isLocal) return run(null)
  const proxyUrl = await resolveSyncProxyUrl()
  try {
    return await run(proxyUrl)
  } catch (err) {
    const message = err instanceof Error ? `${err.message} ${String(err.cause ?? '')}` : String(err)
    const connectError = /ECONNREFUSED|UND_ERR_CONNECT_TIMEOUT|ENOTFOUND|socket hang up/i.test(
      message,
    )
    if (!proxyUrl || !connectError) throw err
    // 代理刚换端口:清缓存,重新探活后只重试一次。
    syncProxyCache = { url: null, at: 0 }
    const retryProxy = await resolveSyncProxyUrl()
    if (retryProxy && retryProxy !== proxyUrl) return run(retryProxy)
    throw err
  }
}

/** ProxyAgent 按 URL 缓存;端口切换后不会复用旧连接池。 */
const syncProxyAgents = new Map<string, ProxyAgent | null>()
function getSyncProxyAgent(proxyUrl: string): ProxyAgent | null {
  if (!syncProxyAgents.has(proxyUrl)) {
    try {
      syncProxyAgents.set(proxyUrl, new ProxyAgent(proxyUrl))
    } catch (err) {
      logger.warn('[ai-world-sync] 代理地址无效,忽略代理:', {
        proxyUrl,
        error: err instanceof Error ? err.message : err,
      })
      syncProxyAgents.set(proxyUrl, null)
    }
  }
  return syncProxyAgents.get(proxyUrl) ?? null
}

/** 清洗 HTML 标签 + 截断 */
function cleanText(html: string | undefined, maxLen = 1000): string | undefined {
  if (!html) return undefined
  const text = html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return text ? text.slice(0, maxLen) : undefined
}

/** 抓 RSS feed(资讯类) */
async function fetchRssFeed(feed: {
  source: string
  url: string
  kind: ItemKind
  categorySlug?: string
}): Promise<FetchedItem[]> {
  const res = await fetchWithTimeout(feed.url)
  if (!res.ok) throw new Error(`RSS ${feed.source} HTTP ${res.status}`)
  const xml = await res.text()
  const parsed = await rssParser.parseString(xml)
  const items = (parsed.items ?? []).slice(0, 30).map((item) => ({
    kind: feed.kind,
    source: feed.source,
    sourceUrl: item.link ?? item.guid ?? feed.url,
    title: (item.title ?? 'Untitled').trim().slice(0, 500),
    summary: cleanText(item.contentSnippet ?? item.content, 1000),
    content: cleanText(item.content, 5000),
    url: item.link ?? undefined,
    coverImage: item.enclosure?.url ?? undefined,
    publishedAt: item.isoDate ? new Date(item.isoDate) : undefined,
    metadata: { author: item.creator, categories: item.categories },
    categorySlug: feed.categorySlug,
  }))
  if (!AI_ONLY_RSS_SOURCES.has(feed.source)) return items
  // 综合源只看标题:LLM 改写后的摘要常把任何科技新闻都往 AI 上靠,用摘要判断会漏放。
  return items.filter((item) => isAiRelated(item.title))
}

/** 抓 arXiv 论文(多分类合并) */
async function fetchArxivPapers(): Promise<FetchedItem[]> {
  const searchQuery = ARXIV_CATEGORIES.map((c) => `cat:${c}`).join('+OR+')
  const url = `http://export.arxiv.org/api/query?search_query=${searchQuery}&sortBy=submittedDate&sortOrder=descending&max_results=${ARXIV_MAX_RESULTS}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`arXiv HTTP ${res.status}`)
  const xml = await res.text()
  const parsed = await rssParser.parseString(xml)
  return (parsed.items ?? []).map((item) => ({
    kind: 'paper' as const,
    source: 'arxiv',
    sourceUrl: item.link ?? item.guid ?? '',
    title: (item.title ?? 'Untitled').trim().slice(0, 500),
    // 2026-09-04 修复:arXiv 为 Atom 源,摘要位于 item.summary(rss-parser 的
    // contentSnippet/content 均为空),此前论文条目 summary/content 全部落空,前端无摘要展示。
    summary: cleanText(
      item.contentSnippet ?? (item as { summary?: string }).summary ?? item.content,
      1000,
    ),
    content: cleanText(item.content, 5000),
    url: item.link ?? undefined,
    publishedAt: item.isoDate ? new Date(item.isoDate) : undefined,
    metadata: { authors: item.creator, categories: item.categories },
    categorySlug: 'paper',
  }))
}

/** 抓 Hugging Face Daily Papers(HTML 解析) */
async function fetchHuggingfacePapers(): Promise<FetchedItem[]> {
  const res = await fetchWithTimeout(HF_PAPERS_URL, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; IHUI-AI/1.0 AI-World-Sync)' },
  })
  if (!res.ok) throw new Error(`HF Papers HTTP ${res.status}`)
  const html = await res.text()
  const $ = cheerio.load(html)
  const items: FetchedItem[] = []
  $('article')
    .slice(0, 30)
    .each((_, el) => {
      const $el = $(el)
      const title = $el.find('h3 a, h3, a[href*="/papers/"]').first().text().trim()
      const href = $el.find('a[href*="/papers/"]').first().attr('href')
      const summary = $el.find('p, .summary, [class*="summary"]').first().text().trim()
      if (!title || !href) return
      const url = href.startsWith('http') ? href : `https://huggingface.co${href}`
      items.push({
        kind: 'paper',
        source: 'huggingface-papers',
        sourceUrl: url,
        title: title.slice(0, 500),
        summary: summary.slice(0, 1000) || undefined,
        url,
        publishedAt: new Date(),
        metadata: { dailyFeatured: true },
        categorySlug: 'paper',
      })
    })
  return items
}

/** 抓 GitHub Trending(用 search/repositories API,串行避免 rate limit) */
async function fetchGithubTrending(): Promise<FetchedItem[]> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const perPage = Math.ceil(GITHUB_MAX_RESULTS / GITHUB_TOPICS.length)
  const items: FetchedItem[] = []
  // 串行避免 GitHub API rate limit(未授权 60 次/小时)
  for (const topic of GITHUB_TOPICS) {
    try {
      const url = `https://api.github.com/search/repositories?q=topic:${topic}+pushed:>${since}&sort=stars&order=desc&per_page=${perPage}`
      const res = await fetchWithTimeout(
        url,
        {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'IHUI-AI/1.0 AI-World-Sync',
          },
        },
        15000,
      )
      if (!res.ok) {
        // rate limit 或其他错误,跳过此 topic 继续下一个
        logger.warn(`[ai-world-sync] github topic=${topic} HTTP ${res.status}, skip`)
        continue
      }
      const data = (await res.json()) as { items?: Array<Record<string, unknown>> }
      for (const repo of data.items ?? []) {
        const htmlUrl = String(repo.html_url ?? '')
        if (!htmlUrl) continue
        const description = repo.description ? String(repo.description) : undefined
        items.push({
          kind: 'project',
          source: 'github',
          sourceUrl: htmlUrl,
          title: String(repo.full_name ?? repo.name ?? 'Untitled'),
          summary: description?.slice(0, 1000),
          url: htmlUrl,
          coverImage:
            repo.owner && typeof repo.owner === 'object' && 'avatar_url' in repo.owner
              ? String((repo.owner as Record<string, unknown>).avatar_url)
              : undefined,
          publishedAt: repo.pushed_at ? new Date(String(repo.pushed_at)) : undefined,
          metadata: {
            stars: repo.stargazers_count,
            language: repo.language,
            topics: repo.topics,
            forks: repo.forks_count,
          },
          categorySlug: 'project',
        })
      }
    } catch (err) {
      logger.warn(`[ai-world-sync] github topic=${topic} error:`, {
        error: err instanceof Error ? err.message : err,
      })
    }
  }
  // 去重(同 sourceUrl)
  const seen = new Set<string>()
  return items
    .filter((it) => {
      if (seen.has(it.sourceUrl)) return false
      seen.add(it.sourceUrl)
      return true
    })
    .slice(0, GITHUB_MAX_RESULTS)
}

/** Cloudflare 挑战类域名:直接 fetch 必 403,失败时走 ai-service Playwright 渲染兜底(2026-09-05 新增) */
const BROWSER_FALLBACK_HOST_RE =
  /(?:^|\.)(?:openai\.com|claude\.ai|midjourney\.com|leonardo\.ai|ideogram\.ai|sora\.com|perplexity\.ai|theinformation\.com|01\.ai|codeium\.com|console\.mistral\.ai)$/i

/** 应用/工具在目录中的固定位次:应用集首页按它排序,避免平台类应用把旗舰应用挤下去 */
function catalogOrderOf(entry: AiWorldCatalogEntry, kind: ItemKind): number | undefined {
  const list = kind === 'app' ? AI_APPS : kind === 'tool' ? AI_TOOLS : []
  const index = list.findIndex((item) => item.source === entry.source)
  return index >= 0 ? index + 1 : undefined
}

/** 目录补充详情:优先用详情文案表,其次用目录正文,最后用单行简介。 */
function catalogContentOf(entry: AiWorldCatalogEntry): string | undefined {
  return AI_WORLD_EXTRA_CONTENT[entry.source] ?? entry.content ?? entry.description
}

/** 国内/海外标记;只用于筛选,不参与工具 Star 榜排序。 */
function regionOf(entry: AiWorldCatalogEntry): 'cn' | 'global' {
  return entry.region ?? (AI_WORLD_CN_SOURCES.has(entry.source) ? 'cn' : 'global')
}

/** 解析官网 HTML 元数据(title + meta description + og:image),fetchSiteMeta 与浏览器兜底共用 */
function parseSiteMetaHtml(html: string, entry: AiWorldCatalogEntry, kind: ItemKind): FetchedItem {
  const $ = cheerio.load(html)
  const title = $('title').first().text().trim() || entry.name
  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    ''
  const ogImage = $('meta[property="og:image"]').attr('content') ?? undefined
  return {
    kind,
    source: entry.source,
    sourceUrl: entry.url,
    title: entry.name,
    summary:
      entry.description?.slice(0, 1000) || description.slice(0, 1000) || `${entry.name} 官方产品`,
    content: catalogContentOf(entry) || description || undefined,
    url: entry.url,
    // 应用/工具统一使用本地官方图标:catalog 里声明 logo 后不再依赖第三方 og:image
    coverImage: entry.logo ?? ogImage,
    metadata: {
      category: entry.category,
      siteTitle: title,
      logo: entry.logo,
      pinned: entry.pinned ? 1 : 0,
      catalogOrder: catalogOrderOf(entry, kind),
      region: regionOf(entry),
      language: entry.language,
      license: entry.license,
      topics: entry.topics,
      homepage: entry.homepage,
      githubStars: entry.stars,
    },
    categorySlug: entry.category,
  }
}

/** 浏览器渲染兜底:调 ai-service /api/browser/render(Playwright),失败返回 null 由调用方降级 */
async function fetchSiteMetaViaBrowser(
  entry: AiWorldCatalogEntry,
  kind: ItemKind,
  signal?: AbortSignal,
): Promise<FetchedItem | null> {
  try {
    const systemToken = await getSystemAccessToken()
    const res = await aiServiceFetch(null, '/api/browser/render', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${systemToken}`,
      },
      body: JSON.stringify({ url: entry.url, timeoutMs: 30000 }),
      // b75-3#1(2026-09-30):外部取消 + 90s 超时合成单 signal —— 裸 AbortSignal.timeout
      // 无法被 cancelAiWorldSync 打断,90s 渲染卡死时整轮 sync 只能干等。
      signal: mergedSignal(signal, 90000),
    })
    if (!res.ok) {
      logger.warn(`[ai-world-sync] browser render ${entry.source} HTTP ${res.status}, skip`)
      return null
    }
    const json = (await res.json()) as {
      code: number
      message: string
      data?: { html?: string; title?: string } | null
    }
    if (json.code !== 0 || !json.data?.html) {
      logger.warn(`[ai-world-sync] browser render ${entry.source} failed: ${json.message}`)
      return null
    }
    return parseSiteMetaHtml(json.data.html, entry, kind)
  } catch (err) {
    logger.warn(`[ai-world-sync] browser render ${entry.source} error:`, {
      error: err instanceof Error ? err.message : err,
    })
    return null
  }
}

/** 抓 AI APP / Tool 官网元数据(只取 title + meta description,不抓 ai-bot.cn)
 * 2026-09-05:Cloudflare 挑战类域名(chatgpt/claude/midjourney/leonardo/ideogram/sora/perplexity 等)
 * 直接 fetch 必 403 → 失败时自动走 ai-service Playwright 渲染兜底。
 */
function catalogFallbackItem(entry: AiWorldCatalogEntry, kind: ItemKind): FetchedItem {
  return {
    kind,
    source: entry.source,
    sourceUrl: entry.url,
    title: entry.name,
    summary: entry.description?.slice(0, 1000) || `${entry.name} 官方产品`,
    content: catalogContentOf(entry),
    url: entry.url,
    coverImage: entry.logo,
    metadata: {
      category: entry.category,
      logo: entry.logo,
      pinned: entry.pinned ? 1 : 0,
      catalogFallback: true,
      catalogOrder: catalogOrderOf(entry, kind),
      region: regionOf(entry),
      language: entry.language,
      license: entry.license,
      topics: entry.topics,
      homepage: entry.homepage,
      githubStars: entry.stars,
    },
    categorySlug: entry.category,
  }
}

async function fetchSiteMeta(
  entry: AiWorldCatalogEntry,
  kind: ItemKind,
  signal?: AbortSignal,
): Promise<FetchedItem> {
  let wantsBrowser = false
  try {
    wantsBrowser = BROWSER_FALLBACK_HOST_RE.test(new URL(entry.url).hostname)
  } catch {
    // 非法 URL 保持 false,直接 fetch 让它走原有报错路径
  }
  try {
    const res = await fetchWithTimeout(
      entry.url,
      {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; IHUI-AI/1.0 AI-World-Sync)' },
        signal,
      },
      15000,
    )
    if (!res.ok) {
      if (res.status === 403 || wantsBrowser) {
        const viaBrowser = await fetchSiteMetaViaBrowser(entry, kind, signal)
        if (viaBrowser) return viaBrowser
      }
      throw new Error(`${entry.name} HTTP ${res.status}`)
    }
    const html = await res.text()
    return parseSiteMetaHtml(html, entry, kind)
  } catch (err) {
    if (wantsBrowser) {
      const viaBrowser = await fetchSiteMetaViaBrowser(entry, kind, signal)
      if (viaBrowser) return viaBrowser
    }
    throw err
  }
}

// ===== LLM 改写(用项目内 AI_SERVICE_URL,失败降级) =====

/** LLM 异常静默标志(首次失败打印,后续静默避免日志污染) */
let llmErrorLogged = false

/** 每轮 sync 开始时重置 LLM 日志标志 */
function resetLlmErrorFlag(): void {
  llmErrorLogged = false
}

/**
 * 调用项目内 ai-service 的 /llm/complete 接口
 * 与 ai-feed-service.ts callLlm 保持一致
 */
async function callLlm(prompt: string, content: string, timeoutMs = 90000): Promise<string | null> {
  const baseUrl = process.env.AI_SERVICE_URL
  if (!baseUrl) return null
  try {
    // 2026-09-04 修复:三处问题导致 LLM 摘要改写自 jwt_auth 上线起静默失效——
    // ① 路径 '/llm/complete' 缺 /api 前缀(ai-service 实际路由为 /api/llm/complete);
    // ② aiServiceFetch(null) 不带 Authorization → ai-service JWT 中间件 401;
    // ③ 请求体 {prompt,content} 不符 LLMCompleteRequest schema(要求 messages 数组)→ 422。
    // 现对齐 ai-feed-service.ts callLlm 的可用实现(messages + 系统 token + 90s 超时)。
    const systemToken = await getSystemAccessToken()
    const res = await aiServiceFetch(null, '/api/llm/complete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${systemToken}`,
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) {
      if (!llmErrorLogged) {
        logger.warn(`[ai-world-sync] LLM 调用失败 status=${res.status}(后续静默)`)
        llmErrorLogged = true
      }
      return null
    }
    // /llm/complete 返回 {content, model, usage, stub, error?, error_message?}
    const json = (await res.json()) as {
      content?: string
      error?: boolean
      error_message?: string
      stub?: boolean
    }
    if (json.error) {
      if (!llmErrorLogged) {
        logger.warn(`[ai-world-sync] LLM 返回错误: ${json.error_message ?? 'unknown'}(后续静默)`)
        llmErrorLogged = true
      }
      return null
    }
    if (json.stub) {
      if (!llmErrorLogged) {
        logger.warn('[ai-world-sync] LLM stub 模式返回(无真实 API key),跳过(后续静默)')
        llmErrorLogged = true
      }
      return null
    }
    return (json.content ?? '').trim() || null
  } catch (err) {
    if (!llmErrorLogged) {
      logger.warn(`[ai-world-sync] LLM 调用异常(后续静默):`, {
        error: err instanceof Error ? err.message : err,
      })
      llmErrorLogged = true
    }
    return null
  }
}

/** 用 LLM 改写摘要(失败降级用原始摘要) */
async function rewriteSummaryWithLLM(item: FetchedItem): Promise<string | undefined> {
  if (!item.summary) return item.summary
  // 仅对资讯/论文改写,APP/Tool/Project 用原始 description
  if (item.kind !== 'news' && item.kind !== 'paper') return item.summary
  const prompt = `你是一名 AI 行业编辑。请将以下${item.kind === 'paper' ? '论文' : '资讯'}摘要改写为简洁的中文摘要(150字以内),保留关键信息,去除营销话术,不要添加评论:`
  const rewritten = await callLlm(prompt, item.summary)
  return rewritten ?? item.summary
}

// ===== 数据库操作 =====

/** 缓存 categoryId(避免每次 upsert 都查) */
const categoryIdCache = new Map<string, string | null>()

/** 确保分类存在(首次同步时初始化) */
export async function ensureCategories(): Promise<void> {
  for (const cat of AI_WORLD_CATEGORIES) {
    const existing = await db
      .select({ id: aiWorldCategories.id })
      .from(aiWorldCategories)
      .where(eq(aiWorldCategories.slug, cat.slug))
      .limit(1)
    if (existing.length === 0) {
      await db
        .insert(aiWorldCategories)
        .values({
          slug: cat.slug,
          name: cat.name,
          description: cat.description,
          icon: cat.icon,
          sort: cat.sort,
          status: 1,
        })
        .onConflictDoNothing()
    }
  }
  // 预热缓存(limit 100 保证覆盖所有分类)
  const allCats = await db
    .select({ id: aiWorldCategories.id, slug: aiWorldCategories.slug })
    .from(aiWorldCategories)
    .limit(100)
  for (const c of allCats) categoryIdCache.set(c.slug, c.id)
}

/** 通过 slug 查分类 ID(走缓存) */
async function getCategoryIdBySlug(slug: string): Promise<string | null> {
  if (categoryIdCache.has(slug)) return categoryIdCache.get(slug) ?? null
  const rows = await db
    .select({ id: aiWorldCategories.id })
    .from(aiWorldCategories)
    .where(eq(aiWorldCategories.slug, slug))
    .limit(1)
  const id = rows[0]?.id ?? null
  categoryIdCache.set(slug, id)
  return id
}

// 保留导出供未来扩展使用(如按分类聚合 items)
export { getCategoryIdBySlug }

/**
 * 标题归一化去重键。
 * 跨源转载常因全/半角、空格/标点/零宽字符差异被误判为不同标题,这里归一化后收敛;
 * 键按 kind 命名空间隔离,避免不同栏目(title 恰巧相同)被误判为重复。
 */
export function dedupKeyOf(kind: string, title: string): string {
  const norm = title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u200c\u200b\u2060\ufeff]/g, '') // 去零宽连接符/零宽空格/BOM
    .replace(/[^\p{L}\p{N}]+/gu, '') // 去标点符号,仅保留字母与数字(含中文)
    .slice(0, 120)
  return `${kind}::${norm}`
}

/**
 * 跨源去重缓存(以 `kind::归一化标题` 为键,同键本轮只入库一次)。
 * 每轮开始时用数据库近 N 天已入库条目标题预填充,实现跨轮、跨源转载收敛去重。
 */
const seenTitlesInRound = new Set<string>()

/** 去重回看窗口:近 10 天内已入库的条目标题参与跨轮去重 */
const DEDUP_LOOKBACK_DAYS = 10

/** 预填充去重缓存:读取近 N 天已入库条目标题,加固跨轮跨源去重 */
async function seedSeenTitlesFromDb(): Promise<void> {
  const since = new Date(Date.now() - DEDUP_LOOKBACK_DAYS * 24 * 3600 * 1000)
  const rows = await db
    .select({ kind: aiWorldItems.kind, title: aiWorldItems.title })
    .from(aiWorldItems)
    .where(gte(aiWorldItems.publishedAt, since))
  let added = 0
  for (const r of rows) {
    const k = dedupKeyOf(r.kind, r.title)
    if (k && !seenTitlesInRound.has(k)) {
      seenTitlesInRound.add(k)
      added++
    }
  }
  logger.info(`[ai-world-sync] seeded ${added} dedup keys from last ${DEDUP_LOOKBACK_DAYS}d items`)
}

/** upsert 结果:区分新增/更新/去重跳过/错误,便于日志准确统计 */
type UpsertResult = 'inserted' | 'updated' | 'skipped' | 'error'

/** upsert 单个 item(kind + sourceUrl 唯一) */
async function upsertItem(item: FetchedItem): Promise<UpsertResult> {
  if (!item.sourceUrl) return 'error'

  const dedupKey = dedupKeyOf(item.kind, item.title)

  // 应用/工具以 source 为目录身份(旧库同 source 可能绑定过官网 URL,改绑 GitHub 后
  // 不能因为 sourceUrl 变化再插一条);资讯/论文/项目仍按 kind + sourceUrl 去重。
  const identity =
    item.kind === 'app' || item.kind === 'tool'
      ? and(eq(aiWorldItems.kind, item.kind), eq(aiWorldItems.source, item.source))
      : and(eq(aiWorldItems.kind, item.kind), eq(aiWorldItems.sourceUrl, item.sourceUrl))
  const existing =
    item.kind === 'app' || item.kind === 'tool'
      ? await db
          .select({
            id: aiWorldItems.id,
            summary: aiWorldItems.summary,
            content: aiWorldItems.content,
          })
          .from(aiWorldItems)
          .where(identity)
          .orderBy(desc(aiWorldItems.fetchedAt))
          .limit(1)
      : await db
          .select({
            id: aiWorldItems.id,
            summary: aiWorldItems.summary,
            content: aiWorldItems.content,
          })
          .from(aiWorldItems)
          .where(identity)
          .limit(1)

  if (dedupKey && seenTitlesInRound.has(dedupKey) && existing.length === 0) return 'skipped'
  if (dedupKey) seenTitlesInRound.add(dedupKey)

  // 应用/工具使用目录内置中文简介，不再让 LLM 改写(避免“官方产品”或英文站点描述覆盖)；
  // 资讯/论文/项目仍复用已有摘要，仅新条目调用 LLM。
  const [summary, categoryId] = await Promise.all([
    item.kind === 'app' || item.kind === 'tool'
      ? Promise.resolve(
          item.summary && !item.summary.endsWith('官方产品')
            ? item.summary
            : existing[0]?.summary && !existing[0].summary.endsWith('官方产品')
              ? existing[0].summary
              : (item.summary ?? existing[0]?.summary ?? null),
        )
      : existing.length > 0 && existing[0]!.summary
        ? Promise.resolve(existing[0]!.summary)
        : rewriteSummaryWithLLM(item),
    item.categorySlug ? getCategoryIdBySlug(item.categorySlug) : Promise.resolve(null),
  ])
  const payload: NewAiWorldItem = {
    kind: item.kind,
    categoryId,
    slug: null,
    title: item.title.slice(0, 500),
    summary: summary?.slice(0, 1000),
    content:
      (item.kind === 'app' || item.kind === 'tool') &&
      (!item.content || item.content.trim().length < 80) &&
      existing[0]?.content &&
      existing[0].content.trim().length > 80
        ? existing[0].content
        : item.content,
    url: item.url,
    coverImage: item.coverImage,
    source: item.source,
    sourceUrl: item.sourceUrl,
    publishedAt: item.publishedAt,
    fetchedAt: new Date(),
    metadata: item.metadata ?? {},
    status: 1,
  }
  if (existing.length > 0) {
    const existingId = existing[0]!.id
    await db
      .update(aiWorldItems)
      .set({
        title: payload.title,
        summary: payload.summary,
        content: payload.content,
        url: payload.url,
        source: payload.source,
        sourceUrl: payload.sourceUrl,
        coverImage: payload.coverImage,
        categoryId: payload.categoryId,
        publishedAt: payload.publishedAt,
        fetchedAt: payload.fetchedAt,
        metadata: payload.metadata,
        status: payload.status,
        updatedAt: new Date(),
      })
      .where(eq(aiWorldItems.id, existingId))
    return 'updated'
  }
  await db.insert(aiWorldItems).values(payload).onConflictDoNothing()
  return 'inserted'
}

/**
 * 快速落目录(不发外部请求):把 catalog 里的 48 个应用 + 31 个工具直接 upsert 入库,
 * 用于部署后立即让公网看到新应用集/工具榜;随后全量 sync 再补简介和 stars。
 */
export async function seedAiWorldCatalog(): Promise<{
  apps: number
  tools: number
  pruned: { retiredApps: number; retiredTools: number; hiddenNews: number }
}> {
  await ensureCategories()
  for (const entry of AI_APPS) {
    await upsertItem(catalogFallbackItem(entry, 'app'))
  }
  for (const entry of AI_TOOLS) {
    await upsertItem(catalogFallbackItem(entry, 'tool'))
  }
  const pruned = await pruneAiWorldStaleData()
  return { apps: AI_APPS.length, tools: AI_TOOLS.length, pruned }
}

/** 写同步日志 */
async function writeSyncLog(result: SyncSourceResult): Promise<void> {
  await db.insert(aiWorldSyncLog).values({
    source: result.source,
    kind: result.kind,
    status: result.status,
    startedAt: result.startedAt,
    finishedAt: result.finishedAt ?? new Date(),
    itemCount: result.itemCount,
    error: result.error,
  })
}

// ===== 同步主流程 =====

const MAX_RETRY = 3

async function syncOneSourceWithRetry(
  source: string,
  kind: ItemKind,
  fetcher: () => Promise<FetchedItem[]>,
): Promise<SyncSourceResult> {
  const startedAt = new Date()
  let lastError: string | undefined
  for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
    try {
      const items = await fetcher()
      let successCount = 0
      let skippedCount = 0
      let failCount = 0
      for (const item of items) {
        try {
          const result = await upsertItem(item)
          if (result === 'inserted' || result === 'updated') successCount++
          else if (result === 'skipped') skippedCount++
          else failCount++
        } catch {
          failCount++
        }
      }
      // status:全失败且 items>0 → failed;有失败 → partial;全部 skipped(dedup)或空 → success
      // (2026-09-04 修复:全部 dedup 跳过说明条目已入库,此前误记为 failed 造成日志噪音)
      const status: SyncSourceResult['status'] =
        successCount === 0 && failCount > 0 && items.length > 0
          ? 'failed'
          : failCount > 0
            ? 'partial'
            : 'success'
      const errorParts: string[] = []
      if (failCount > 0) errorParts.push(`${failCount} failed`)
      if (skippedCount > 0) errorParts.push(`${skippedCount} skipped(dedup)`)
      const result: SyncSourceResult = {
        source,
        kind,
        status,
        itemCount: successCount,
        startedAt,
        finishedAt: new Date(),
        error: errorParts.length > 0 ? errorParts.join(', ') : undefined,
      }
      await writeSyncLog(result)
      return result
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
      if (attempt < MAX_RETRY) {
        await new Promise((r) => setTimeout(r, 1000 * attempt))
      }
    }
  }
  const failed: SyncSourceResult = {
    source,
    kind,
    status: 'failed',
    itemCount: 0,
    startedAt,
    finishedAt: new Date(),
    error: lastError,
  }
  await writeSyncLog(failed)
  return failed
}

/**
 * 进行中 sync 的独立 AbortController(b75-3#5 纪律 + b75-3#1,2026-09-30)。
 * 后台任务与父请求取消解耦:cron/admin 触发后本轮 sync 自持取消权,**不接任何请求级
 * signal**,HTTP 调用方断开不连坐已受理的同步;需要主动停掉一轮时走 cancelAiWorldSync()。
 */
let activeSyncAbort: AbortController | null = null

/** 外部取消当前进行中的一轮 ai-world-sync(没有进行中的轮次返回 false)。 */
export function cancelAiWorldSync(reason = 'ai-world-sync 被外部取消'): boolean {
  if (!activeSyncAbort) return false
  activeSyncAbort.abort(new Error(reason))
  return true
}

/** 同步所有源(分阶段并行 + 串行混合,GitHub 串行避免 rate limit) */
export async function syncAllSources(): Promise<SyncSourceResult[]> {
  // b75-3#1:本轮自持独立 AbortController;抓取调用点经 mergedSignal(signal, timeoutMs)
  // 把「外部取消 + 各自超时」合成单 signal,调用方无需手写 race/清理。
  const abort = new AbortController()
  activeSyncAbort = abort
  try {
    return await runSyncAllSources(abort.signal)
  } finally {
    if (activeSyncAbort === abort) activeSyncAbort = null
  }
}

async function runSyncAllSources(signal: AbortSignal): Promise<SyncSourceResult[]> {
  // 每轮开始清空去重缓存 + 重置 LLM 日志标志,并以近 10 天已入库条目标题预填充,
  // 使跨轮、跨源转载也能收敛去重。
  seenTitlesInRound.clear()
  resetLlmErrorFlag()
  await seedSeenTitlesFromDb()
  // 预热分类缓存
  await ensureCategories()

  const results: SyncSourceResult[] = []

  // 1. RSS 资讯(30 源,分批并行避免连接数爆炸,每批 10 个)
  const RSS_BATCH = 10
  for (let i = 0; i < RSS_FEEDS.length; i += RSS_BATCH) {
    const batch = RSS_FEEDS.slice(i, i + RSS_BATCH)
    const batchResults = await Promise.all(
      batch.map((feed) => syncOneSourceWithRetry(feed.source, feed.kind, () => fetchRssFeed(feed))),
    )
    results.push(...batchResults)
  }

  // 2. arXiv 论文(6 分类合并查询)
  results.push(await syncOneSourceWithRetry('arxiv', 'paper', fetchArxivPapers))

  // 3. Hugging Face Daily Papers
  results.push(await syncOneSourceWithRetry('huggingface-papers', 'paper', fetchHuggingfacePapers))

  // 4. GitHub Trending(内部串行,避免 rate limit)
  results.push(await syncOneSourceWithRetry('github', 'project', fetchGithubTrending))

  // 5. AI APP 元数据(35+,分批并行)
  const APP_BATCH = 8
  for (let i = 0; i < AI_APPS.length; i += APP_BATCH) {
    const batch = AI_APPS.slice(i, i + APP_BATCH)
    const batchResults = await Promise.all(
      batch.map((entry) =>
        syncOneSourceWithRetry(entry.source, 'app', async () => [
          await fetchSiteMeta(entry, 'app', signal).catch(() => catalogFallbackItem(entry, 'app')),
        ]),
      ),
    )
    results.push(...batchResults)
  }

  // 6. AI 工具元数据(31 个开源工具,分批并行)
  const TOOL_BATCH = 8
  for (let i = 0; i < AI_TOOLS.length; i += TOOL_BATCH) {
    const batch = AI_TOOLS.slice(i, i + TOOL_BATCH)
    const batchResults = await Promise.all(
      batch.map((entry) =>
        syncOneSourceWithRetry(entry.source, 'tool', async () => [
          await fetchSiteMeta(entry, 'tool', signal).catch(() =>
            catalogFallbackItem(entry, 'tool'),
          ),
        ]),
      ),
    )
    results.push(...batchResults)
  }

  // 7. 模型排行榜(5 大权威榜单,2026-07-22 新增)
  results.push(...(await syncRankings()))
  // 8. 热度更新(GitHub stars/forks + LLM 综合分,2026-07-22 新增)
  results.push(...(await syncTrendingMetrics()))
  // 9. 退役不在当前目录的旧应用/工具，并隐藏综合媒体里的非 AI 存量资讯
  await pruneAiWorldStaleData()

  return results
}

/**
 * 存量治理(2026-11-29):
 * - 应用集/工具榜已换成新目录，旧 source 的条目置 status=0，避免 Codeium/Windsurf 等僵尸条目继续露出；
 * - 综合媒体源里已入库的非 AI 新闻置 status=0，避免虎嗅关税/青旅类内容继续占首屏。
 * 只隐藏不物理删除，保留历史与收藏关联。
 */
export async function pruneAiWorldStaleData(): Promise<{
  retiredApps: number
  retiredTools: number
  hiddenNews: number
}> {
  const now = new Date()
  const normalizeUrl = (value: string): string => value.trim().replace(/\/+$/, '').toLowerCase()

  // 目录身份是 source:同 source 的旧官网行与新 GitHub 行不能同时在线。
  // 只按 source 是否在目录里清理,会漏掉「source 相同、URL 已换代」的重复行。
  async function retireStaleCatalogRows(
    kind: 'app' | 'tool',
    entries: readonly AiWorldCatalogEntry[],
  ): Promise<number> {
    const canonical = new Map(entries.map((entry) => [entry.source, normalizeUrl(entry.url)]))
    const rows = await db
      .select({
        id: aiWorldItems.id,
        source: aiWorldItems.source,
        sourceUrl: aiWorldItems.sourceUrl,
      })
      .from(aiWorldItems)
      .where(and(eq(aiWorldItems.kind, kind), eq(aiWorldItems.status, 1)))

    const staleIds = rows
      .filter((row) => {
        const expected = canonical.get(row.source)
        return Boolean(expected) && normalizeUrl(row.sourceUrl ?? '') !== expected
      })
      .map((row) => row.id)

    // 目录里没有的 source 一律不自动退役:这通常不是「过期」,而是部署的目录
    // 数组落后于生产 DB(本轮 30 应用 + 24 工具事故就是这个形态)。
    // 保留在线,等人工补齐目录后再走正常 prune,避免静默丢数据。
    const unknownSourceRows = rows.filter((row) => !canonical.has(row.source))
    if (unknownSourceRows.length > 0) {
      logger.error('[ai-world-sync] prune guard: catalog missing sources, skip auto-retire', {
        kind,
        count: unknownSourceRows.length,
        samples: unknownSourceRows.slice(0, 10).map((row) => row.source),
      })
    }

    if (staleIds.length > MAX_AUTO_RETIRE_PER_RUN) {
      logger.error('[ai-world-sync] prune guard: retire count exceeds safe limit, skip', {
        kind,
        count: staleIds.length,
        limit: MAX_AUTO_RETIRE_PER_RUN,
      })
      return 0
    }

    if (staleIds.length > 0) {
      await db
        .update(aiWorldItems)
        .set({ status: 0, updatedAt: now })
        .where(inArray(aiWorldItems.id, staleIds))
    }
    return staleIds.length
  }

  const retiredApps = await retireStaleCatalogRows('app', AI_APPS)
  const retiredTools = await retireStaleCatalogRows('tool', AI_TOOLS)

  const newsRows = await db
    .select({
      id: aiWorldItems.id,
      title: aiWorldItems.title,
      summary: aiWorldItems.summary,
    })
    .from(aiWorldItems)
    .where(
      and(
        eq(aiWorldItems.kind, 'news'),
        eq(aiWorldItems.status, 1),
        inArray(aiWorldItems.source, Array.from(AI_ONLY_RSS_SOURCES)),
      ),
    )

  const offTopicIds = newsRows.filter((row) => !isAiRelated(row.title)).map((row) => row.id)

  if (offTopicIds.length > 0) {
    await db
      .update(aiWorldItems)
      .set({ status: 0, updatedAt: now })
      .where(inArray(aiWorldItems.id, offTopicIds))
  }

  const summary = {
    retiredApps,
    retiredTools,
    hiddenNews: offTopicIds.length,
  }
  if (retiredApps || retiredTools || offTopicIds.length) {
    logger.info('[ai-world-sync] prune stale catalog/news:', summary)
  }
  return summary
}

/** 统计信源数量(供 /sync/logs 接口展示,2026-07-22 扩充 rankings + trending) */
export function getSourceStats(): {
  rss: number
  arxiv: number
  github: number
  apps: number
  tools: number
  rankings: number
  trending: number
  total: number
} {
  // rankings:5 大权威榜单(lmsys / opencompass / hf-open-llm / superclue / artificial-analysis)
  const rankingsCount = 5
  // trending:有 GitHub 仓库的 AI 工具/APP 数量
  const trendingCount = AI_REPOS_GITHUB.length
  return {
    rss: RSS_FEEDS.length,
    arxiv: ARXIV_CATEGORIES.length,
    github: GITHUB_TOPICS.length,
    apps: AI_APPS.length,
    tools: AI_TOOLS.length,
    rankings: rankingsCount,
    trending: trendingCount,
    total:
      RSS_FEEDS.length +
      1 +
      1 +
      GITHUB_TOPICS.length +
      AI_APPS.length +
      AI_TOOLS.length +
      rankingsCount +
      trendingCount,
  }
}

// ===== 调度器 =====

let scheduledTask: ScheduledTask | null = null

/** 启动定时任务(在 server.ts 注册) */
export function startAiWorldSyncScheduler(): void {
  if (scheduledTask) return
  // 每日 0 点 + 12 点(对应 12 小时间隔)
  scheduledTask = cron.schedule(
    '0 0,12 * * *',
    async () => {
      try {
        const results = await syncAllSources()
        const ok = results.filter((r) => r.status === 'success').length
        const partial = results.filter((r) => r.status === 'partial').length
        const fail = results.filter((r) => r.status === 'failed').length
        const totalItems = results.reduce((sum, r) => sum + r.itemCount, 0)
        logger.info(
          `[ai-world-sync] done: ${ok} success, ${partial} partial, ${fail} failed, ${totalItems} items`,
        )
      } catch (err) {
        logger.error('[ai-world-sync] fatal:', { error: err })
      }
    },
    {
      timezone: 'Asia/Shanghai',
    },
  )
  logger.info('[ai-world-sync] scheduler started (cron: 0 0,12 * * * Asia/Shanghai)')
  // 工具榜 Stars 每 4 小时刷新一次；避开 0/12 点全量同步，减少重复请求。
  startTrendingScheduler()
}

/** 停止定时任务 */
export function stopAiWorldSyncScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop()
    scheduledTask = null
  }
  stopTrendingScheduler()
}

// ===== 模型排行榜抓取器(2026-07-22 新增,5 大权威榜单) =====
//
// 5 大权威模型排行榜抓取器(2026-07-22 生产可用版)
// 数据源调研结果:
//   LMSYS/LMArena: https://lmarena.ai/leaderboard — HTML 表格,672 模型,8 子分类 ✅
//   HF Open LLM: HuggingFace datasets-server API — 模型评测结果 JSON ✅
//   Artificial Analysis: https://artificialanalysis.ai/models — Next.js RSC 数据 ⚠️
//   OpenCompass: 网站 JS 渲染无公开 API → 降级空 ❌
//   SuperCLUE: 网站 JS 渲染无公开 API → 降级空 ❌
// 设计原则:每个抓取器独立失败不阻塞,返回空数组 + logger.warn

const LEADERBOARD_USER_AGENT = 'Mozilla/5.0 (compatible; IHUI-AI/1.0 AI-World-Sync)'

/**
 * 抓 LMArena(原 LMSYS Chatbot Arena)排行榜
 * 数据源(2026-09-04 变更):LMArena 官方 HuggingFace 数据集 lmarena-ai/leaderboard-dataset
 *   config=text(文本竞技场) + split=latest(最近一期发布,官方随榜单更新)
 *   列:model_name/organization/license/rating/rating_lower/rating_upper/vote_count/rank/category/leaderboard_publish_date
 * 变更原因:lmarena.ai/leaderboard 为 JS 渲染 SPA 且主站在本部署网络不可达(HTTP 000),
 *   旧 HTML 抓取自 2026-09 起稳定失败("no table rows")。
 * 下载走 hf-mirror.com(HF 国内镜像,与 huggingface.co 数据一致),失败回退主站。
 * 解析用 hyparquet(纯 JS,零原生依赖)。
 */
/** LMArena 数据集行结构(仅声明用到的列) */
interface LmArenaDatasetRow {
  model_name?: string
  organization?: string | null
  license?: string | null
  rating?: number | null
  rating_lower?: number | null
  rating_upper?: number | null
  vote_count?: number | null
  rank?: number | null
  category?: string | null
  leaderboard_publish_date?: string | null
}

/**
 * LMArena 数据集 category → 本项目 lmsys 榜单 category 白名单。
 * 数据集含 40+ 分类(行业榜/小语种/exclude_ties 等),全部入库会把前端分类栏撑爆;
 * 仅保留产品有意义且前端 RankingTable KNOWN_CATS 认识的类别,未匹配的一律丢弃。
 */
const LMARENA_CATEGORY_MAP: Record<string, string> = {
  overall: 'overall',
  coding: 'coding',
  math: 'math',
  creative_writing: 'creative',
  'creative writing': 'creative',
  creative: 'creative',
  instruction_following: 'instruction',
  'instruction following': 'instruction',
  instruction: 'instruction',
  longer_query: 'longer-query',
  'longer query': 'longer-query',
  'longer-query': 'longer-query',
  hard_prompts: 'hard-prompts',
  'hard prompts': 'hard-prompts',
  'hard-prompts': 'hard-prompts',
  expert: 'expert',
  chinese: 'chinese',
  english: 'english',
  multi_turn: 'multiturn',
  'multi turn': 'multiturn',
  multiturn: 'multiturn',
}

/** 下载并解析 LMArena 最新榜单 parquet(镜像优先,主站回退) */
async function downloadLmArenaDataset(): Promise<LmArenaDatasetRow[]> {
  const sources = [
    'https://hf-mirror.com/api/datasets/lmarena-ai/leaderboard-dataset/parquet/text/latest/0.parquet',
    'https://huggingface.co/api/datasets/lmarena-ai/leaderboard-dataset/parquet/text/latest/0.parquet',
  ]
  for (const url of sources) {
    const host = new URL(url).host
    try {
      const res = await fetchWithTimeout(
        url,
        { headers: { 'User-Agent': LEADERBOARD_USER_AGENT, Accept: 'application/octet-stream' } },
        60000,
      )
      if (!res.ok) {
        logger.warn(`[ai-world-sync] LMArena dataset HTTP ${res.status} from ${host}, try next`)
        continue
      }
      const buf = await res.arrayBuffer()
      if (buf.byteLength === 0) {
        logger.warn(`[ai-world-sync] LMArena dataset empty body from ${host}, try next`)
        continue
      }
      return (await parquetReadObjects({ file: buf })) as LmArenaDatasetRow[]
    } catch (err) {
      logger.warn(`[ai-world-sync] LMArena dataset fetch/parse failed from ${host}:`, {
        error: err instanceof Error ? err.message : err,
      })
    }
  }
  return []
}

async function fetchLMSYSArena(): Promise<LeaderboardEntry[]> {
  try {
    const rows = await downloadLmArenaDataset()
    if (rows.length === 0) {
      logger.warn('[ai-world-sync] LMArena leaderboard no dataset rows, skip')
      return []
    }
    const entries: LeaderboardEntry[] = []
    const publishDates = new Set<string>()
    for (const row of rows) {
      const rawCat = (row.category ?? '').toLowerCase().trim()
      // 白名单映射:未匹配的分类(行业榜/小语种等)直接丢弃,避免前端分类栏爆炸
      const category = LMARENA_CATEGORY_MAP[rawCat]
      if (!category) continue
      const rank =
        typeof row.rank === 'number' ? row.rank : Number.parseInt(String(row.rank ?? ''), 10)
      if (!Number.isFinite(rank) || rank <= 0) continue
      const modelName = (row.model_name ?? '').trim()
      if (!modelName) continue
      // 只取 overall top 50 + 其他子分类 top 20(与旧 HTML 抓取口径一致,避免数据量过大)
      const maxRank = category === 'overall' ? 50 : 20
      if (rank > maxRank) continue
      let publishedAt = new Date()
      if (row.leaderboard_publish_date) {
        const parsed = new Date(row.leaderboard_publish_date)
        if (!Number.isNaN(parsed.getTime())) {
          publishedAt = parsed
          publishDates.add(row.leaderboard_publish_date)
        }
      }
      entries.push({
        leaderboard: 'lmsys',
        category,
        rank,
        modelName: modelName.slice(0, 200),
        provider: row.organization ?? undefined,
        score: typeof row.rating === 'number' ? row.rating.toFixed(4) : undefined,
        scores: {
          rating: row.rating,
          rating_lower: row.rating_lower,
          rating_upper: row.rating_upper,
          votes: row.vote_count,
          license: row.license,
          source: 'lmarena-leaderboard-dataset',
        },
        publishedAt,
      })
    }
    logger.info(
      `[ai-world-sync] LMArena fetched ${entries.length} entries from ${rows.length} dataset rows (publish date: ${[...publishDates].join(',') || 'unknown'})`,
    )
    return entries
  } catch (err) {
    logger.warn('[ai-world-sync] LMArena leaderboard error:', {
      error: err instanceof Error ? err.message : err,
    })
    return []
  }
}

/**
 * 抓 OpenCompass 司南(中文榜单)
 * 数据源:https://rank.opencompass.org.cn/leaderboard/llm — Vue SPA,JS 渲染
 * 后端 API 受 nginx WAF 保护返回 405,无法直接 HTTP 抓取
 * 方案:调用 ai-service 的 /api/opencompass/scrape 端点(Playwright headless 渲染)
 * 失败降级:返回空数组,不阻塞其他榜单
 * 2026-07-22 立:从降级空改为 Playwright 渲染抓取 + 多分类拆分(7 类),生产可用
 */
const OPENCOMPASS_SUBSCORE_MAP: Record<string, string> = {
  语言: 'chinese',
  chinese: 'chinese',
  Chinese: 'chinese',
  英文: 'english',
  english: 'english',
  English: 'english',
  知识: 'knowledge',
  knowledge: 'knowledge',
  Knowledge: 'knowledge',
  推理: 'reasoning',
  reasoning: 'reasoning',
  Reasoning: 'reasoning',
  数学: 'math',
  math: 'math',
  Math: 'math',
  代码: 'coding',
  coding: 'coding',
  Coding: 'coding',
  智能体: 'agent',
  agent: 'agent',
  Agent: 'agent',
}
async function fetchOpenCompass(): Promise<LeaderboardEntry[]> {
  const baseUrl = process.env.AI_SERVICE_URL
  if (!baseUrl) {
    logger.warn('[ai-world-sync] AI_SERVICE_URL 未配置,OpenCompass 跳过')
    return []
  }
  try {
    // 2026-09-04 修复:后台任务无用户上下文,aiServiceFetch(null) 不带 Authorization →
    // ai-service JWT 中间件 401("Authentication required"),OpenCompass 榜单自 jwt_auth 上线起静默失效。
    const systemToken = await getSystemAccessToken()
    const res = await aiServiceFetch(null, '/api/opencompass/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${systemToken}`,
      },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(180000), // Playwright 渲染 OpenCompass 司南 SPA 较慢,180s 超时
    })
    if (!res.ok) {
      logger.warn(`[ai-world-sync] OpenCompass scrape HTTP ${res.status}, skip`)
      return []
    }
    const json = (await res.json()) as {
      code: number
      message: string
      data?: {
        entries?: Array<{
          leaderboard: string
          category: string
          rank: number
          modelName: string
          provider?: string | null
          score?: string | null
          scores?: Record<string, unknown> | null
          publishedAt?: string | null
        }>
        captured_at?: number
        url?: string
        headers?: string[]
      }
    }
    if (json.code !== 0 || !json.data?.entries) {
      logger.warn(`[ai-world-sync] OpenCompass scrape failed: ${json.message}`)
      return []
    }
    const fallbackDate = json.data.captured_at ? new Date(json.data.captured_at) : new Date()
    const rawEntries = json.data.entries.map((e) => {
      let publishedAt = fallbackDate
      if (e.publishedAt) {
        const parsed = new Date(e.publishedAt)
        if (!Number.isNaN(parsed.getTime())) publishedAt = parsed
      }
      return {
        leaderboard: 'opencompass' as const,
        category: e.category || 'overall',
        rank: e.rank,
        modelName: e.modelName,
        provider: e.provider ?? undefined,
        score: e.score ?? undefined,
        scores: e.scores ?? undefined,
        publishedAt,
      }
    })
    // 多分类拆分:每条 entry 的 scores 中匹配 OPENCOMPASS_SUBSCORE_MAP 的子分数 → 拆出独立条目
    const byCat: Record<
      string,
      Array<{
        modelName: string
        provider?: string
        subScore: number
        scores: Record<string, unknown>
        publishedAt: Date
      }>
    > = {}
    for (const entry of rawEntries) {
      if (!entry.scores) continue
      for (const [k, v] of Object.entries(entry.scores)) {
        if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) continue
        const cat = OPENCOMPASS_SUBSCORE_MAP[k]
        if (!cat) continue
        if (!byCat[cat]) byCat[cat] = []
        byCat[cat].push({
          modelName: entry.modelName,
          provider: entry.provider,
          subScore: v,
          scores: { ...entry.scores, source: 'opencompass' },
          publishedAt: entry.publishedAt ?? fallbackDate,
        })
      }
    }
    const entries: LeaderboardEntry[] = [...rawEntries]
    for (const [cat, items] of Object.entries(byCat)) {
      items.sort((a, b) => b.subScore - a.subScore)
      const top = items.slice(0, 30)
      for (let i = 0; i < top.length; i++) {
        const it = top[i]!
        entries.push({
          leaderboard: 'opencompass',
          category: cat,
          rank: i + 1,
          modelName: it.modelName.slice(0, 200),
          provider: it.provider,
          score: it.subScore.toFixed(2),
          scores: it.scores,
          publishedAt: it.publishedAt,
        })
      }
    }
    const catCount: Record<string, number> = {}
    for (const e of entries) catCount[e.category] = (catCount[e.category] ?? 0) + 1
    logger.info(
      `[ai-world-sync] OpenCompass fetched ${entries.length} entries across ${Object.keys(catCount).length} categories: ${JSON.stringify(catCount)}`,
    )
    return entries
  } catch (err) {
    logger.warn('[ai-world-sync] OpenCompass scrape error:', {
      error: err instanceof Error ? err.message : err,
    })
    return []
  }
}

/**
 * 抓 HuggingFace 热门开源模型榜(原 Open LLM Leaderboard)
 * 数据源(2026-07-22 变更):HF Hub models API,按 downloads 降序取 top 100
 * 原因:open-llm-leaderboard/results 的 datasets-server rows API 因 schema cast 失败返回 500
 * 新源稳定可靠:https://huggingface.co/api/models?sort=downloads&direction=-1&limit=100&filter=text-generation
 * 多分类(2026-07-22 立):基于 tags + 模型名特征拆 6 类(overall/chat/coding/instruction/reasoning/open-source)
 */
async function fetchHFOpenLLM(): Promise<LeaderboardEntry[]> {
  // 2026-09-04:huggingface.co 在本部署网络常不可达(HTTP 000,直连超时),新增 hf-mirror.com
  // (HF 国内镜像,数据与主站一致)作回退;主站可达时仍优先主站。
  const hfUrls = [
    'https://huggingface.co/api/models?sort=downloads&direction=-1&limit=100&full=true&filter=text-generation',
    'https://hf-mirror.com/api/models?sort=downloads&direction=-1&limit=100&full=true&filter=text-generation',
  ]
  try {
    let data:
      | Array<{
          id: string
          downloads: number
          likes: number
          pipeline_tag?: string
          lastModified?: string
          tags?: string[]
        }>
      | undefined
    for (const url of hfUrls) {
      const host = new URL(url).host
      try {
        const res = await fetchWithTimeout(
          url,
          { headers: { 'User-Agent': LEADERBOARD_USER_AGENT, Accept: 'application/json' } },
          30000,
        )
        if (res.ok) {
          data = (await res.json()) as NonNullable<typeof data>
          break
        }
        logger.warn(`[ai-world-sync] HF Hub models API HTTP ${res.status} from ${host}, try next`)
      } catch (err) {
        logger.warn(`[ai-world-sync] HF Hub models API fetch failed from ${host}:`, {
          error: err instanceof Error ? err.message : err,
        })
      }
    }
    if (!data) {
      logger.warn('[ai-world-sync] HF Hub models API all sources failed, skip')
      return []
    }
    const now = new Date()
    const filtered = data.filter((m) => m.id && typeof m.downloads === 'number')
    const baseEntry = (
      m: (typeof filtered)[number],
      rank: number,
      category: string,
      score: number,
    ) => ({
      leaderboard: 'hf-open-llm' as const,
      category,
      rank,
      modelName: m.id.slice(0, 200),
      provider: m.id.split('/')[0],
      score: String(score),
      scores: {
        downloads: m.downloads,
        likes: m.likes,
        pipeline: m.pipeline_tag,
        source: 'huggingface-hub-models',
      },
      publishedAt: m.lastModified ? new Date(m.lastModified) : now,
    })
    const entries: LeaderboardEntry[] = []
    // overall:全部 top 50(按 downloads 降序)
    const overallTop = filtered.slice(0, 50)
    overallTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'overall', m.downloads)))
    // 分类判定 helper
    const hasTag = (m: (typeof filtered)[number], keys: string[]) => {
      const tags = (m.tags ?? []).map((t) => t.toLowerCase())
      const id = m.id.toLowerCase()
      return keys.some((k) => tags.includes(k) || id.includes(k))
    }
    // chat:tags 含 conversational/chat
    const chatTop = filtered
      .filter((m) => hasTag(m, ['conversational', 'chat', 'rlhf', 'dpo']))
      .slice(0, 30)
    chatTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'chat', m.downloads)))
    // coding:tags 含 code/coder
    const codingTop = filtered
      .filter((m) => hasTag(m, ['code', 'coder', 'codestral', 'starcoder', 'deepseek-coder']))
      .slice(0, 30)
    codingTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'coding', m.downloads)))
    // instruction:tags 含 instruct
    const instTop = filtered
      .filter((m) => hasTag(m, ['instruct', 'instruction', 'it']))
      .slice(0, 30)
    instTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'instruction', m.downloads)))
    // reasoning:tags 含 reasoning 或模型名含 r1/o1
    const reasonTop = filtered
      .filter((m) => hasTag(m, ['reasoning', 'reason', 'r1', 'o1', 'qwq']))
      .slice(0, 30)
    reasonTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'reasoning', m.downloads)))
    // open-source:license 在 OSI 列表(简化判定:tags 含 'license:' 开源协议)
    const OSI_LICENSES = [
      'mit',
      'apache-2.0',
      'apache 2.0',
      'gpl',
      'lgpl',
      'bsd',
      'mpl',
      'unlicense',
      'cc-by-sa-4.0',
      'cc0',
    ]
    const openTop = filtered
      .filter((m) => {
        const tags = (m.tags ?? []).map((t) => t.toLowerCase())
        return tags.some(
          (t) => t.startsWith('license:') && OSI_LICENSES.some((lic) => t.includes(lic)),
        )
      })
      .slice(0, 30)
    openTop.forEach((m, i) => entries.push(baseEntry(m, i + 1, 'open-source', m.downloads)))
    const catCount: Record<string, number> = {}
    for (const e of entries) catCount[e.category] = (catCount[e.category] ?? 0) + 1
    logger.info(
      `[ai-world-sync] HF Hub models fetched ${entries.length} entries across ${Object.keys(catCount).length} categories: ${JSON.stringify(catCount)}`,
    )
    return entries
  } catch (err) {
    logger.warn('[ai-world-sync] HF Hub models API error:', {
      error: err instanceof Error ? err.message : err,
    })
    return []
  }
}

/**
 * 抓 SuperCLUE(中文综合榜)
 * 数据源:https://www.superclueai.com/leaderboard — Gradio 3.39.0 SSG 应用
 * 数据嵌入在 window.gradio_config = {...} 内联 script 中(700KB JSON)
 * 结构:config.components[].props.value = { headers: [...], data: [[row1], [row2], ...] }
 * 第一个 dataframe(id=13)是总排行榜,13 列:排名/模型名称/机构/开源闭源/总分/数学推理/科学推理/代码生成/智能体Agent/精确指令遵循/幻觉控制/使用方式/发布日期
 * 多分类(2026-07-22 立):基于子分数列拆 6 类(overall/reasoning/coding/agent/instruction/safety)
 */
const SUPERCLUE_SUBSCORE_MAP: Record<string, string> = {
  数学推理: 'reasoning',
  科学推理: 'reasoning',
  代码生成: 'coding',
  智能体Agent: 'agent',
  精确指令遵循: 'instruction',
  幻觉控制: 'safety',
}
async function fetchSuperCLUE(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetchWithTimeout(
      'https://www.superclueai.com/leaderboard',
      { headers: { 'User-Agent': LEADERBOARD_USER_AGENT, Accept: 'text/html' } },
      30000,
    )
    if (!res.ok) {
      logger.warn(`[ai-world-sync] SuperCLUE HTTP ${res.status}, skip`)
      return []
    }
    const html = await res.text()
    const configMatch = html.match(/window\.gradio_config\s*=\s*(\{[\s\S]*?\});\s*<\/script>/)
    if (!configMatch || !configMatch[1]) {
      logger.warn('[ai-world-sync] SuperCLUE gradio_config not found in HTML, skip')
      return []
    }
    const config = JSON.parse(configMatch[1]) as {
      components?: Array<{
        id: number
        type: string
        props?: {
          value?: {
            headers?: string[]
            data?: Array<Array<string | number>>
          }
        }
      }>
    }
    const firstDf = config.components?.find(
      (c) => c.type === 'dataframe' && c.props?.value?.data?.length,
    )
    if (!firstDf || !firstDf.props?.value?.data) {
      logger.warn('[ai-world-sync] SuperCLUE no dataframe with data found, skip')
      return []
    }
    const dfValue = firstDf.props.value
    const headers = dfValue.headers ?? []
    const rows = dfValue.data ?? []
    const now = new Date()
    // 提取原始行数据(含 modelName / provider / 总分 / 各子分数)
    const rawRows: Array<{
      modelName: string
      provider?: string
      totalScore: number
      subScores: Record<string, number>
    }> = []
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      if (!row || row.length < 5) continue
      const modelName = String(row[1] ?? '').trim()
      if (!modelName || modelName === '-') continue
      const provider = String(row[2] ?? '').trim() || undefined
      const totalScore = row[4]
      const scoreNum =
        typeof totalScore === 'number' ? totalScore : parseFloat(String(totalScore ?? ''))
      if (!Number.isFinite(scoreNum)) continue
      const subScores: Record<string, number> = {}
      for (let j = 5; j < Math.min(headers.length, row.length); j++) {
        const headerName = headers[j]
        if (!headerName) continue
        const subScore = row[j]
        if (typeof subScore === 'number' && Number.isFinite(subScore)) {
          subScores[headerName] = subScore
        }
      }
      rawRows.push({ modelName, provider, totalScore: scoreNum, subScores })
    }
    // overall:按总分降序 top 50
    const overallSorted = [...rawRows].sort((a, b) => b.totalScore - a.totalScore).slice(0, 50)
    const entries: LeaderboardEntry[] = overallSorted.map((r, i) => ({
      leaderboard: 'superclue',
      category: 'overall',
      rank: i + 1,
      modelName: r.modelName.slice(0, 200),
      provider: r.provider,
      score: r.totalScore.toFixed(2),
      scores: { total: r.totalScore, ...r.subScores, source: 'superclue' },
      publishedAt: now,
    }))
    // 子分类:按 SUPERCLUE_SUBSCORE_MAP 拆分,每个子分类 top 30
    const byCat: Record<
      string,
      Array<{
        modelName: string
        provider?: string
        subScore: number
        subScores: Record<string, number>
      }>
    > = {}
    for (const r of rawRows) {
      for (const [header, subScore] of Object.entries(r.subScores)) {
        const cat = SUPERCLUE_SUBSCORE_MAP[header]
        if (!cat) continue
        if (!byCat[cat]) byCat[cat] = []
        byCat[cat].push({
          modelName: r.modelName,
          provider: r.provider,
          subScore,
          subScores: r.subScores,
        })
      }
    }
    for (const [cat, items] of Object.entries(byCat)) {
      items.sort((a, b) => b.subScore - a.subScore)
      const top = items.slice(0, 30)
      for (let i = 0; i < top.length; i++) {
        const it = top[i]!
        entries.push({
          leaderboard: 'superclue',
          category: cat,
          rank: i + 1,
          modelName: it.modelName.slice(0, 200),
          provider: it.provider,
          score: it.subScore.toFixed(2),
          scores: { ...it.subScores, source: 'superclue' },
          publishedAt: now,
        })
      }
    }
    const catCount: Record<string, number> = {}
    for (const e of entries) catCount[e.category] = (catCount[e.category] ?? 0) + 1
    logger.info(
      `[ai-world-sync] SuperCLUE fetched ${entries.length} entries across ${Object.keys(catCount).length} categories: ${JSON.stringify(catCount)}`,
    )
    return entries
  } catch (err) {
    logger.warn('[ai-world-sync] SuperCLUE leaderboard error:', {
      error: err instanceof Error ? err.message : err,
    })
    return []
  }
}

/**
 * 抓 Artificial Analysis(综合性能榜)
 * 数据源:https://artificialanalysis.ai/models — Next.js RSC 应用,1.3MB HTML
 * 数据嵌入在 self.__next_f.push([1,"..."]) 格式的 RSC chunks 中
 * 多分类(2026-07-22 立):基于 briefcaseBreakdown + 顶层分数 + 评测通过率拆 9 类
 *   - 3 elo 子分类:overall/analytical/presentation(来自 briefcaseBreakdown)
 *   - 3 index 子分类:intelligence/coding/agentic(来自顶层 intelligenceIndex/codingIndex/agenticIndex)
 *   - 3 rate 子分类:knowledge/reasoning/instruction(来自 gpqa/hle/ifbench 通过率,0-1 转 0-100)
 */
async function fetchArtificialAnalysis(): Promise<LeaderboardEntry[]> {
  try {
    const res = await fetchWithTimeout(
      'https://artificialanalysis.ai/models',
      { headers: { 'User-Agent': LEADERBOARD_USER_AGENT, Accept: 'text/html' } },
      30000,
    )
    if (!res.ok) {
      logger.warn(`[ai-world-sync] Artificial Analysis HTTP ${res.status}, skip`)
      return []
    }
    const html = await res.text()
    const now = new Date()

    // 提取 RSC chunks 并合并
    const rscChunks = html.match(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g) || []
    let combinedData = ''
    for (const chunk of rscChunks) {
      const content = chunk.match(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/)?.[1] || ''
      try {
        const unescaped = content
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\')
        combinedData += unescaped
      } catch {
        combinedData += content
      }
    }

    // 9 分类数据收集:每类按分数排序后填 rank
    const byCat: Record<
      string,
      Array<{
        modelName: string
        provider?: string
        score: number
        scores: Record<string, unknown>
      }>
    > = {}
    const uiWords = new Set([
      'Intelligence',
      'Speed',
      'Quality',
      'Cost',
      'Artificial Analysis',
      'next-size-adjust',
      'Cost per Task',
    ])
    const seenModel = new Set<string>()

    const addEntry = (
      cat: string,
      modelName: string,
      score: number,
      scores: Record<string, unknown>,
    ) => {
      if (!modelName || uiWords.has(modelName) || score <= 0) return
      if (!byCat[cat]) byCat[cat] = []
      byCat[cat].push({
        modelName,
        provider: modelName.split(/[\s-]/)[0] ?? modelName,
        score,
        scores,
      })
    }

    // 平衡括号扫描每个 briefcaseBreakdown 块
    const bbRegex = /"briefcaseBreakdown":\{/g
    let bbMatch: RegExpExecArray | null
    while ((bbMatch = bbRegex.exec(combinedData)) !== null) {
      const bbStart = bbMatch.index + '"briefcaseBreakdown":'.length
      let depth = 0
      let end = -1
      for (let i = bbStart; i < combinedData.length; i++) {
        const c = combinedData[i]
        if (c === '{') depth++
        else if (c === '}') {
          depth--
          if (depth === 0) {
            end = i + 1
            break
          }
        }
      }
      if (end < 0) continue
      const bbContent = combinedData.slice(bbStart, end)

      // 提取 3 个 elo 子分类
      const overallElo = bbContent.match(/"overall":\{"elo":(\d+(?:\.\d+)?)/)?.[1]
      const analyticalElo = bbContent.match(/"analyticalQuality":\{"elo":(\d+(?:\.\d+)?)/)?.[1]
      const presentationElo = bbContent.match(/"presentation":\{"elo":(\d+(?:\.\d+)?)/)?.[1]

      // evaluations 边界定位(过滤 evaluation slug 污染,找模型真正的 slug/name)
      const windowStart = Math.max(0, bbMatch.index - 15000)
      const window = combinedData.slice(windowStart, bbMatch.index)
      const evalIdx = window.lastIndexOf('"evaluations":[')
      const cutoff = evalIdx >= 0 ? evalIdx : window.length
      const beforeEvals = window.slice(0, cutoff)
      const slugMatches = [...beforeEvals.matchAll(/"slug":"([^"]{2,100})"/g)]
      const nameMatches = [...beforeEvals.matchAll(/"name":"([^"]{2,100})"/g)]
      const lastSlug = slugMatches[slugMatches.length - 1]?.[1]
      const lastName = nameMatches[nameMatches.length - 1]?.[1]
      const modelName = (lastName ?? lastSlug ?? '').trim()
      if (!modelName || seenModel.has(modelName)) continue
      seenModel.add(modelName)

      // 从 BB 往前 5000 字符找顶层分数(intelligenceIndex/codingIndex/agenticIndex/gpqa/hle/ifbench)
      const scoreWindow = combinedData.slice(Math.max(0, bbMatch.index - 5000), bbMatch.index)
      const intelM = scoreWindow.match(/"intelligenceIndex":(\d+(?:\.\d+)?)/)
      const codingM = scoreWindow.match(/"codingIndex":(\d+(?:\.\d+)?)/)
      const agenticM = scoreWindow.match(/"agenticIndex":(\d+(?:\.\d+)?)/)
      const gpqaM = scoreWindow.match(/"gpqa":(\d+(?:\.\d+)?)/)
      const hleM = scoreWindow.match(/"hle":(\d+(?:\.\d+)?)/)
      const ifbenchM = scoreWindow.match(/"ifbench":(\d+(?:\.\d+)?)/)

      // 添加 elo 子分类
      if (overallElo) {
        const elo = parseFloat(overallElo)
        if (Number.isFinite(elo) && elo > 0)
          addEntry('overall', modelName, elo, { elo, source: 'briefcase-overall' })
      }
      if (analyticalElo) {
        const elo = parseFloat(analyticalElo)
        if (Number.isFinite(elo) && elo > 0)
          addEntry('analytical', modelName, elo, { elo, source: 'briefcase-analytical' })
      }
      if (presentationElo) {
        const elo = parseFloat(presentationElo)
        if (Number.isFinite(elo) && elo > 0)
          addEntry('presentation', modelName, elo, { elo, source: 'briefcase-presentation' })
      }
      // 添加 index 子分类(0-100 分)
      if (intelM && intelM[1]) {
        const v = parseFloat(intelM[1])
        if (Number.isFinite(v) && v > 0)
          addEntry('intelligence', modelName, v, {
            intelligenceIndex: v,
            source: 'intelligence-index',
          })
      }
      if (codingM && codingM[1]) {
        const v = parseFloat(codingM[1])
        if (Number.isFinite(v) && v > 0)
          addEntry('coding', modelName, v, { codingIndex: v, source: 'coding-index' })
      }
      if (agenticM && agenticM[1]) {
        const v = parseFloat(agenticM[1])
        if (Number.isFinite(v) && v > 0)
          addEntry('agentic', modelName, v, { agenticIndex: v, source: 'agentic-index' })
      }
      // 添加 rate 子分类(0-1 通过率转 0-100 分)
      if (gpqaM && gpqaM[1]) {
        const v = parseFloat(gpqaM[1])
        if (Number.isFinite(v) && v > 0) {
          const score = v <= 1 ? v * 100 : v
          addEntry('knowledge', modelName, score, { gpqa: v, source: 'gpqa-diamond' })
        }
      }
      if (hleM && hleM[1]) {
        const v = parseFloat(hleM[1])
        if (Number.isFinite(v) && v > 0) {
          const score = v <= 1 ? v * 100 : v
          addEntry('reasoning', modelName, score, { hle: v, source: 'humanitys-last-exam' })
        }
      }
      if (ifbenchM && ifbenchM[1]) {
        const v = parseFloat(ifbenchM[1])
        if (Number.isFinite(v) && v > 0) {
          const score = v <= 1 ? v * 100 : v
          addEntry('instruction', modelName, score, { ifbench: v, source: 'ifbench' })
        }
      }
    }

    // 每类按分数降序排序,top 30,填 rank
    const entries: LeaderboardEntry[] = []
    for (const [cat, items] of Object.entries(byCat)) {
      items.sort((a, b) => b.score - a.score)
      const top = items.slice(0, 30)
      for (let i = 0; i < top.length; i++) {
        const it = top[i]!
        entries.push({
          leaderboard: 'artificial-analysis',
          category: cat,
          rank: i + 1,
          modelName: it.modelName.slice(0, 200),
          provider: it.provider,
          score: it.score.toFixed(2),
          scores: it.scores,
          publishedAt: now,
        })
      }
    }
    const catCount: Record<string, number> = {}
    for (const e of entries) catCount[e.category] = (catCount[e.category] ?? 0) + 1
    logger.info(
      `[ai-world-sync] Artificial Analysis fetched ${entries.length} entries across ${Object.keys(catCount).length} categories: ${JSON.stringify(catCount)}`,
    )
    return entries
  } catch (err) {
    logger.warn('[ai-world-sync] Artificial Analysis error:', {
      error: err instanceof Error ? err.message : err,
    })
    return []
  }
}

/** 排行榜抓取器注册表(dry-run + syncRankings 共用) */
const RANKING_FETCHERS: Array<{ source: string; fn: () => Promise<LeaderboardEntry[]> }> = [
  { source: 'lmsys', fn: fetchLMSYSArena },
  { source: 'opencompass', fn: fetchOpenCompass },
  { source: 'hf-open-llm', fn: fetchHFOpenLLM },
  { source: 'superclue', fn: fetchSuperCLUE },
  { source: 'artificial-analysis', fn: fetchArtificialAnalysis },
]

/** upsert 单个排行榜条目(leaderboard+category+modelName 唯一) */
async function upsertRanking(entry: LeaderboardEntry): Promise<'inserted' | 'updated' | 'error'> {
  try {
    const existing = await db
      .select({ id: aiWorldRankings.id })
      .from(aiWorldRankings)
      .where(
        and(
          eq(aiWorldRankings.leaderboard, entry.leaderboard),
          eq(aiWorldRankings.category, entry.category),
          eq(aiWorldRankings.modelName, entry.modelName),
        ),
      )
      .limit(1)
    const now = new Date()
    if (existing.length > 0) {
      await db
        .update(aiWorldRankings)
        .set({
          rank: entry.rank,
          provider: entry.provider,
          score: entry.score,
          scores: entry.scores,
          publishedAt: entry.publishedAt,
          fetchedAt: now,
          updatedAt: now,
        })
        .where(eq(aiWorldRankings.id, existing[0]!.id))
      return 'updated'
    }
    const payload: NewAiWorldRanking = {
      leaderboard: entry.leaderboard,
      category: entry.category,
      rank: entry.rank,
      modelName: entry.modelName.slice(0, 200),
      provider: entry.provider,
      score: entry.score,
      scores: entry.scores,
      metadata: {},
      publishedAt: entry.publishedAt,
      fetchedAt: now,
    }
    await db.insert(aiWorldRankings).values(payload).onConflictDoNothing()
    return 'inserted'
  } catch (err) {
    logger.warn(`[ai-world-sync] upsertRanking ${entry.leaderboard}/${entry.modelName} error:`, {
      error: err instanceof Error ? err.message : err,
    })
    return 'error'
  }
}

/** 同步所有模型排行榜(5 大权威榜单),返回 SyncSourceResult[],写 aiWorldSyncLog(kind='ranking') */
export async function syncRankings(): Promise<SyncSourceResult[]> {
  const results: SyncSourceResult[] = []
  for (const { source, fn } of RANKING_FETCHERS) {
    const startedAt = new Date()
    try {
      const entries = await fn()
      let successCount = 0
      for (const entry of entries) {
        const r = await upsertRanking(entry)
        if (r === 'inserted' || r === 'updated') successCount++
      }
      // 空数据视为 success(页面 JS 渲染拿不到表格,不算失败,只记录提示)
      const status: SyncSourceResult['status'] =
        entries.length === 0 || successCount > 0 ? 'success' : 'failed'
      const result: SyncSourceResult = {
        source,
        kind: 'ranking',
        status,
        itemCount: successCount,
        startedAt,
        finishedAt: new Date(),
        error: entries.length === 0 ? 'no table rows (page may be JS-rendered)' : undefined,
      }
      await writeSyncLog(result)
      results.push(result)
    } catch (err) {
      const result: SyncSourceResult = {
        source,
        kind: 'ranking',
        status: 'failed',
        itemCount: 0,
        startedAt,
        finishedAt: new Date(),
        error: err instanceof Error ? err.message : String(err),
      }
      await writeSyncLog(result)
      results.push(result)
    }
  }
  return results
}

// ===== GitHub 仓库热度指标抓取(2026-07-22 新增) =====

/** 抓单个 GitHub 仓库的 stars/forks/watchers/subscribers/openIssues,失败返回 null
 * 支持 GITHUB_TOKEN 环境变量(限额从 60/h 提升到 5000/h)
 */
async function fetchGithubRepoMetrics(
  owner: string,
  repo: string,
): Promise<{
  stars: number
  forks: number
  watchers: number
  subscribers: number
  openIssues: number
  language: string | null
  license: string | null
  topics: string[]
  homepage: string | null
  description: string | null
} | null> {
  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'IHUI-AI/1.0 AI-World-Sync',
    }
    // 如果配置了 GITHUB_TOKEN,加 Authorization header(限额从 60/h → 5000/h)
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
    }
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${owner}/${repo}`,
      { headers },
      15000,
    )
    if (!res.ok) {
      // 403 + X-RateLimit-Remaining: 0 → rate limit
      if (res.status === 403) {
        const remaining = res.headers.get('X-RateLimit-Remaining')
        if (remaining === '0') {
          logger.warn(
            `[ai-world-sync] GitHub API rate limit exceeded (配置 GITHUB_TOKEN 环境变量可提升到 5000/h)`,
          )
        } else {
          logger.warn(`[ai-world-sync] github repo ${owner}/${repo} HTTP 403, skip`)
        }
      } else {
        logger.warn(`[ai-world-sync] github repo ${owner}/${repo} HTTP ${res.status}, skip`)
      }
      return fetchUnghRepoMetrics(owner, repo)
    }
    const data = (await res.json()) as {
      stargazers_count?: number
      forks_count?: number
      watchers_count?: number
      subscribers_count?: number
      open_issues_count?: number
      language?: string | null
      license?: { spdx_id?: string | null } | null
      topics?: string[]
      homepage?: string | null
      description?: string | null
    }
    return {
      stars: data.stargazers_count ?? 0,
      forks: data.forks_count ?? 0,
      watchers: data.watchers_count ?? 0,
      subscribers: data.subscribers_count ?? 0,
      openIssues: data.open_issues_count ?? 0,
      language: data.language ?? null,
      license:
        data.license?.spdx_id && data.license.spdx_id !== 'NOASSERTION'
          ? data.license.spdx_id
          : null,
      topics: Array.isArray(data.topics) ? data.topics.slice(0, 10) : [],
      homepage: data.homepage || null,
      description: data.description || null,
    }
  } catch (err) {
    logger.warn(`[ai-world-sync] github repo ${owner}/${repo} error:`, {
      error: err instanceof Error ? err.message : err,
    })
    return fetchUnghRepoMetrics(owner, repo)
  }
}

/** GitHub API 限额耗尽时的公开镜像回退，只取 stars/forks/watchers，不依赖 token */
async function fetchUnghRepoMetrics(
  owner: string,
  repo: string,
): Promise<{
  stars: number
  forks: number
  watchers: number
  subscribers: number
  openIssues: number
  language: string | null
  license: string | null
  topics: string[]
  homepage: string | null
  description: string | null
} | null> {
  try {
    const res = await fetchWithTimeout(`https://ungh.cc/repos/${owner}/${repo}`, {}, 15000)
    if (!res.ok) return null
    const data = (await res.json()) as {
      repo?: {
        stars?: number
        forks?: number
        watchers?: number
        description?: string | null
      }
    }
    const r = data.repo
    if (!r) return null
    return {
      stars: r.stars ?? 0,
      forks: r.forks ?? 0,
      watchers: r.watchers ?? 0,
      subscribers: 0,
      openIssues: 0,
      language: null,
      license: null,
      topics: [],
      homepage: null,
      description: r.description || null,
    }
  } catch {
    return null
  }
}

/** 纯计算降级热度分(stars + forks → 0-100),LLM 不可用时用 */
function computeTrendingScoreFallback(stars: number, forks: number): number {
  const score = Math.log10(stars + 1) * 10 + Math.log10(forks + 1) * 5
  return clampPercent(Math.round(score))
}

/**
 * 同步所有 AI 仓库的热度数据(GitHub stars/forks + LLM 综合分 0-100)
 * 流程:遍历 AI_REPOS_GITHUB → fetchGithubRepoMetrics → 更新 aiWorldItems 的
 * trendingScore/trendingMetrics/trendingUpdatedAt → 写 aiWorldSyncLog(kind='trending')
 * 小批量并行(每批 5 个)避免 GitHub rate limit
 */
export async function syncTrendingMetrics(): Promise<SyncSourceResult[]> {
  const results: SyncSourceResult[] = []
  const BATCH_SIZE = 5
  for (let i = 0; i < AI_REPOS_GITHUB.length; i += BATCH_SIZE) {
    const batch = AI_REPOS_GITHUB.slice(i, i + BATCH_SIZE)
    const batchResults = await Promise.all(
      batch.map(async (repoInfo) => {
        const startedAt = new Date()
        const metrics = await fetchGithubRepoMetrics(repoInfo.owner, repoInfo.repo)
        if (!metrics) {
          const result: SyncSourceResult = {
            source: repoInfo.source,
            kind: 'trending',
            status: 'failed',
            itemCount: 0,
            startedAt,
            finishedAt: new Date(),
            error: `github ${repoInfo.owner}/${repoInfo.repo} fetch failed`,
          }
          await writeSyncLog(result)
          return result
        }
        try {
          // 通过 source + kind 匹配 aiWorldItems,拿 viewCount 用于 LLM 综合分
          const existing = await db
            .select({
              id: aiWorldItems.id,
              viewCount: aiWorldItems.viewCount,
              metadata: aiWorldItems.metadata,
              content: aiWorldItems.content,
            })
            .from(aiWorldItems)
            .where(
              and(eq(aiWorldItems.source, repoInfo.source), eq(aiWorldItems.kind, repoInfo.kind)),
            )
            .limit(1)
          if (existing.length === 0) {
            const result: SyncSourceResult = {
              source: repoInfo.source,
              kind: 'trending',
              status: 'success',
              itemCount: 0,
              startedAt,
              finishedAt: new Date(),
              error: 'no matching aiWorldItems row (item not synced yet)',
            }
            await writeSyncLog(result)
            return result
          }
          const itemId = existing[0]!.id
          const viewCount = existing[0]!.viewCount ?? 0

          // LLM 综合分(失败降级用纯计算公式)
          const llmScore = await callLlm(
            '根据以下数据综合给出该 AI 工具的热度分(0-100 整数,只返回数字):',
            `stars=${metrics.stars}, forks=${metrics.forks}, viewCount=${viewCount}`,
            10000,
          )
          let trendingScore: number
          if (llmScore) {
            const parsed = parseInt(llmScore.replace(/\D/g, ''), 10)
            trendingScore =
              Number.isFinite(parsed) && parsed >= 0 && parsed <= 100
                ? parsed
                : computeTrendingScoreFallback(metrics.stars, metrics.forks)
          } else {
            trendingScore = computeTrendingScoreFallback(metrics.stars, metrics.forks)
          }

          const now = new Date()
          await db
            .update(aiWorldItems)
            .set({
              trendingScore,
              content: existing[0]!.content ?? metrics.description ?? undefined,
              metadata: {
                ...(existing[0]!.metadata ?? {}),
                language: metrics.language ?? undefined,
                license: metrics.license ?? undefined,
                topics: metrics.topics.length > 0 ? metrics.topics : undefined,
                homepage: metrics.homepage ?? undefined,
                description: metrics.description ?? undefined,
                githubStars: metrics.stars,
                githubForks: metrics.forks,
              },
              trendingMetrics: {
                githubStars: metrics.stars,
                githubForks: metrics.forks,
                githubWatchers: metrics.watchers,
                githubSubscribers: metrics.subscribers,
                githubOpenIssues: metrics.openIssues,
                language: metrics.language ?? undefined,
                license: metrics.license ?? undefined,
                topics: metrics.topics.length > 0 ? metrics.topics : undefined,
                homepage: metrics.homepage ?? undefined,
              },
              trendingUpdatedAt: now,
              updatedAt: now,
            })
            .where(eq(aiWorldItems.id, itemId))

          const result: SyncSourceResult = {
            source: repoInfo.source,
            kind: 'trending',
            status: 'success',
            itemCount: 1,
            startedAt,
            finishedAt: new Date(),
          }
          await writeSyncLog(result)
          return result
        } catch (err) {
          const result: SyncSourceResult = {
            source: repoInfo.source,
            kind: 'trending',
            status: 'failed',
            itemCount: 0,
            startedAt,
            finishedAt: new Date(),
            error: err instanceof Error ? err.message : String(err),
          }
          await writeSyncLog(result)
          return result
        }
      }),
    )
    results.push(...batchResults)
  }
  return results
}

// ===== 独立调度器(排行 + 热度,2026-07-22 新增) =====

let rankingScheduledTask: ScheduledTask | null = null
let trendingScheduledTask: ScheduledTask | null = null

/** 启动模型排行榜定时任务(6/18 点,与 0/12 点全量同步合并后每 6 小时一轮) */
export function startRankingScheduler(): void {
  if (rankingScheduledTask) return
  rankingScheduledTask = cron.schedule(
    '0 6,18 * * *',
    async () => {
      try {
        const results = await syncRankings()
        const ok = results.filter((r) => r.status === 'success').length
        const fail = results.filter((r) => r.status === 'failed').length
        const items = results.reduce((sum, r) => sum + r.itemCount, 0)
        logger.info(`[ai-world-sync] ranking done: ${ok} success, ${fail} failed, ${items} items`)
      } catch (err) {
        logger.error('[ai-world-sync] ranking fatal:', { error: err })
      }
    },
    {
      timezone: 'Asia/Shanghai',
    },
  )
  logger.info('[ai-world-sync] ranking scheduler started (cron: 0 6,18 * * * Asia/Shanghai)')
}

/** 停止模型排行榜定时任务 */
export function stopRankingScheduler(): void {
  if (rankingScheduledTask) {
    rankingScheduledTask.stop()
    rankingScheduledTask = null
  }
}

/** 启动热度更新定时任务(避开 0/12 点全量同步，每 4 小时刷新 GitHub Stars) */
export function startTrendingScheduler(): void {
  if (trendingScheduledTask) return
  trendingScheduledTask = cron.schedule(
    '0 4,8,16,20 * * *',
    async () => {
      try {
        const results = await syncTrendingMetrics()
        const ok = results.filter((r) => r.status === 'success').length
        const fail = results.filter((r) => r.status === 'failed').length
        const items = results.reduce((sum, r) => sum + r.itemCount, 0)
        logger.info(`[ai-world-sync] trending done: ${ok} success, ${fail} failed, ${items} items`)
      } catch (err) {
        logger.error('[ai-world-sync] trending fatal:', { error: err })
      }
    },
    {
      timezone: 'Asia/Shanghai',
    },
  )
  logger.info('[ai-world-sync] trending scheduler started (cron: 0 4,8,16,20 * * * Asia/Shanghai)')
}

/** 停止热度更新定时任务 */
export function stopTrendingScheduler(): void {
  if (trendingScheduledTask) {
    trendingScheduledTask.stop()
    trendingScheduledTask = null
  }
}

// ===== Dry-run 模式(只调 fetcher 不写库,2026-07-22 新增) =====

/**
 * 跑所有 fetcher,只统计预计条目数,不写库(不调 upsertItem / upsertRanking / db.update)
 * 用于上线前验证抓取链路连通性 + 各源数据量预估
 */
export async function runDryRun(): Promise<
  Array<{ source: string; kind: string; estimatedItems: number; error?: string }>
> {
  const results: Array<{ source: string; kind: string; estimatedItems: number; error?: string }> =
    []

  // RSS(30 源)
  for (const feed of RSS_FEEDS) {
    try {
      const items = await fetchRssFeed(feed)
      results.push({ source: feed.source, kind: 'rss', estimatedItems: items.length })
    } catch (err) {
      results.push({
        source: feed.source,
        kind: 'rss',
        estimatedItems: 0,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  // arXiv
  try {
    const items = await fetchArxivPapers()
    results.push({ source: 'arxiv', kind: 'paper', estimatedItems: items.length })
  } catch (err) {
    results.push({
      source: 'arxiv',
      kind: 'paper',
      estimatedItems: 0,
      error: err instanceof Error ? err.message : String(err),
    })
  }
  // HF Papers
  try {
    const items = await fetchHuggingfacePapers()
    results.push({ source: 'huggingface-papers', kind: 'paper', estimatedItems: items.length })
  } catch (err) {
    results.push({
      source: 'huggingface-papers',
      kind: 'paper',
      estimatedItems: 0,
      error: err instanceof Error ? err.message : String(err),
    })
  }
  // GitHub Trending
  try {
    const items = await fetchGithubTrending()
    results.push({ source: 'github', kind: 'project', estimatedItems: items.length })
  } catch (err) {
    results.push({
      source: 'github',
      kind: 'project',
      estimatedItems: 0,
      error: err instanceof Error ? err.message : String(err),
    })
  }
  // AI Apps(35+)
  for (const entry of AI_APPS) {
    try {
      const item = await fetchSiteMeta(entry, 'app')
      results.push({ source: entry.source, kind: 'app', estimatedItems: item ? 1 : 0 })
    } catch (err) {
      results.push({
        source: entry.source,
        kind: 'app',
        estimatedItems: 0,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  // AI Tools(35+)
  for (const entry of AI_TOOLS) {
    try {
      const item = await fetchSiteMeta(entry, 'tool')
      results.push({ source: entry.source, kind: 'tool', estimatedItems: item ? 1 : 0 })
    } catch (err) {
      results.push({
        source: entry.source,
        kind: 'tool',
        estimatedItems: 0,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  // 5 大排行榜
  for (const { source, fn } of RANKING_FETCHERS) {
    try {
      const entries = await fn()
      results.push({ source, kind: 'ranking', estimatedItems: entries.length })
    } catch (err) {
      results.push({
        source,
        kind: 'ranking',
        estimatedItems: 0,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  // GitHub 仓库热度
  for (const repoInfo of AI_REPOS_GITHUB) {
    try {
      const metrics = await fetchGithubRepoMetrics(repoInfo.owner, repoInfo.repo)
      results.push({ source: repoInfo.source, kind: 'trending', estimatedItems: metrics ? 1 : 0 })
    } catch (err) {
      results.push({
        source: repoInfo.source,
        kind: 'trending',
        estimatedItems: 0,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }
  return results
}

// ===== CLI 入口(--run-once 手动触发 / --dry-run 预估条目数不写库 / --rankings-only 只测 5 大榜单) =====

// 检测 CLI 调用:tsx apps/api/src/jobs/ai-world-sync.ts --run-once | --dry-run | --rankings-only
const isCli =
  process.argv[1]?.endsWith('ai-world-sync.ts') || process.argv[1]?.endsWith('ai-world-sync.js')
if (isCli && process.argv.includes('--rankings-only')) {
  ;(async () => {
    try {
      logger.info(
        '[ai-world-sync] rankings-only start (5 leaderboards + GitHub trending, no DB writes)',
      )
      const startTime = Date.now()
      // 5 大排行榜
      for (const { source, fn } of RANKING_FETCHERS) {
        const t0 = Date.now()
        try {
          const entries = await fn()
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
          logger.info(`  ✓ ${source}: ${entries.length} entries (${elapsed}s)`)
          // 打印前 3 条样本
          for (const e of entries.slice(0, 3)) {
            logger.info(
              `      - rank=${e.rank} ${e.provider ? `[${e.provider}] ` : ''}${e.modelName} score=${e.score ?? '-'} cat=${e.category}`,
            )
          }
        } catch (err) {
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
          logger.info(
            `  ✗ ${source}: error (${elapsed}s) ${err instanceof Error ? err.message : err}`,
          )
        }
      }
      // GitHub 仓库热度(前 5 个样本)
      logger.info('[ai-world-sync] GitHub repo metrics (first 5):')
      for (const repoInfo of AI_REPOS_GITHUB.slice(0, 5)) {
        const t0 = Date.now()
        try {
          const m = await fetchGithubRepoMetrics(repoInfo.owner, repoInfo.repo)
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
          if (m) {
            logger.info(`  ✓ ${repoInfo.source}: stars=${m.stars} forks=${m.forks} (${elapsed}s)`)
          } else {
            logger.info(`  - ${repoInfo.source}: no metrics (${elapsed}s)`)
          }
        } catch (err) {
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
          logger.info(
            `  ✗ ${repoInfo.source}: error (${elapsed}s) ${err instanceof Error ? err.message : err}`,
          )
        }
      }
      logger.info(
        `[ai-world-sync] rankings-only done in ${((Date.now() - startTime) / 1000).toFixed(1)}s`,
      )
      process.exit(0)
    } catch (err) {
      logger.error('[ai-world-sync] rankings-only fatal:', { error: err })
      process.exit(1)
    }
  })()
} else if (isCli && process.argv.includes('--sync-rankings')) {
  ;(async () => {
    try {
      logger.info('[ai-world-sync] sync-rankings start (DELETE old + fetch + upsert + verify)')
      const startTime = Date.now()
      // 1. 删除旧的 5 大榜单数据
      const delRes = await db.execute(
        sql`DELETE FROM ai_world_rankings WHERE leaderboard IN ('lmsys','opencompass','hf-open-llm','superclue','artificial-analysis')`,
      )
      const delCount = Array.isArray(delRes) ? delRes.length : 0
      logger.info(`[ai-world-sync] deleted ${delCount} old ranking rows`)
      // 2. 调用 syncRankings 抓取 + upsert 新数据
      const results = await syncRankings()
      for (const r of results) {
        logger.info(
          `  - ${r.source}: ${r.status} items=${r.itemCount}${r.error ? ` err=${r.error}` : ''}`,
        )
      }
      // 3. 验证:GROUP BY 统计每个榜单的分类分布
      const verifyRows = await db.execute(sql`
        SELECT leaderboard, category, COUNT(*) AS n
        FROM ai_world_rankings
        WHERE leaderboard IN ('lmsys','opencompass','hf-open-llm','superclue','artificial-analysis')
        GROUP BY leaderboard, category
        ORDER BY leaderboard, category
      `)
      const rows =
        (verifyRows as unknown as Array<{
          leaderboard: string
          category: string
          n: number | string
        }>) ?? []
      const byLeaderboard: Record<string, Array<{ category: string; n: number }>> = {}
      let totalEntries = 0
      for (const row of rows) {
        const lb = row.leaderboard
        const cat = row.category
        const n = typeof row.n === 'string' ? parseInt(row.n, 10) : row.n
        if (!byLeaderboard[lb]) byLeaderboard[lb] = []
        byLeaderboard[lb].push({ category: cat, n: Number.isFinite(n) ? n : 0 })
        totalEntries += Number.isFinite(n) ? n : 0
      }
      logger.info('[ai-world-sync] verify after sync:')
      for (const lb of Object.keys(byLeaderboard).sort()) {
        const cats = byLeaderboard[lb] ?? []
        const catSummary = cats.map((c) => `${c.category}=${c.n}`).join(', ')
        logger.info(`  ${lb} (${cats.length} cats): ${catSummary}`)
      }
      logger.info(
        `[ai-world-sync] TOTAL: ${totalEntries} entries across ${Object.keys(byLeaderboard).length} leaderboards`,
      )
      logger.info(
        `[ai-world-sync] sync-rankings done in ${((Date.now() - startTime) / 1000).toFixed(1)}s`,
      )
      process.exit(0)
    } catch (err) {
      logger.error('[ai-world-sync] sync-rankings fatal:', { error: err })
      process.exit(1)
    }
  })()
} else if (isCli && process.argv.includes('--dry-run')) {
  ;(async () => {
    try {
      logger.info('[ai-world-sync] dry-run start (no DB writes)')
      const stats = getSourceStats()
      logger.info(
        `[ai-world-sync] sources: rss=${stats.rss} arxiv=${stats.arxiv} github=${stats.github} apps=${stats.apps} tools=${stats.tools} rankings=${stats.rankings} trending=${stats.trending} total=${stats.total}`,
      )
      const results = await runDryRun()
      const totalEstimated = results.reduce((sum, r) => sum + r.estimatedItems, 0)
      const failed = results.filter((r) => r.error).length
      logger.info(
        `[ai-world-sync] dry-run done: ${results.length} sources, ${totalEstimated} estimated items, ${failed} errors`,
      )
      for (const r of results) {
        logger.info(
          `  - ${r.source} (${r.kind}): ${r.estimatedItems} items${r.error ? ` err=${r.error}` : ''}`,
        )
      }
      process.exit(0)
    } catch (err) {
      logger.error('[ai-world-sync] dry-run fatal:', { error: err })
      process.exit(1)
    }
  })()
} else if (isCli && process.argv.includes('--run-once')) {
  ;(async () => {
    try {
      logger.info('[ai-world-sync] run-once start')
      const stats = getSourceStats()
      logger.info(
        `[ai-world-sync] sources: rss=${stats.rss} arxiv=${stats.arxiv} github=${stats.github} apps=${stats.apps} tools=${stats.tools} rankings=${stats.rankings} trending=${stats.trending} total=${stats.total}`,
      )
      const results = await syncAllSources()
      const ok = results.filter((r) => r.status === 'success').length
      const partial = results.filter((r) => r.status === 'partial').length
      const fail = results.filter((r) => r.status === 'failed').length
      const totalItems = results.reduce((sum, r) => sum + r.itemCount, 0)
      logger.info(
        `[ai-world-sync] run-once done: ${ok} success, ${partial} partial, ${fail} failed, ${totalItems} items`,
      )
      for (const r of results) {
        logger.info(
          `  - ${r.source} (${r.kind}): ${r.status} items=${r.itemCount}${r.error ? ` err=${r.error}` : ''}`,
        )
      }
      process.exit(0)
    } catch (err) {
      logger.error('[ai-world-sync] run-once fatal:', { error: err })
      process.exit(1)
    }
  })()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
