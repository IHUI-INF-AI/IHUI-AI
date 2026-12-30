// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 资讯聚合服务层。
 *
 * 对应旧架构 server/app/services/ai_feed_service.py，迁移为 TypeScript 函数式实现：
 * - 数据源管理：listSources / getSourceStats
 * - 资讯条目查询：listFeedItems / getFeedItem / getTrendChart
 * - 采集触发：collectAllSources（并发采集所有 enabled 源，更新 lastFetchAt/Count）
 * - LLM 分类摘要：processLlmBatch（批处理 llmCategory 缺失的条目）、summarizeFeedItems（补 llmSummary）
 * - 标题翻译：translateTitles（批处理 titleEn 缺失的条目）
 *
 * 设计原则：
 * - 函数式（与项目现有 service 风格一致），同步函数返回 Promise
 * - 读路径直接走 db 查询；写路径（collect/summarize/translate）更新 DB 状态
 * - 外部 HTTP 抓取依赖 DAILYHOT_API_URL / RSSHUB_URL 环境变量配置
 * - LLM 调用依赖 AI_SERVICE_URL 环境变量配置，未配置时回退到关键词规则
 * - 所有函数对调用方暴露明确返回类型，便于路由层直接序列化
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { decodeHtmlEntities } from '@ihui/shared/utils/html-entities'
import { sleep } from '@ihui/shared/utils/async'
import { env } from 'node:process'
import { eq, and, desc, asc, ilike, sql, isNull, gte } from 'drizzle-orm'
import Parser from 'rss-parser'
import { z } from 'zod'
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import { db } from '../db/index.js'
import { logger } from '../utils/logger.js'
import { buildInternalCallHeaders } from '../utils/internal-call-headers.js'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { fetchPublicAsset, formatPublicAssetFailure } from '../utils/public-asset-fetch.js'
import { getSystemAccessToken } from '../utils/system-access-token.js'
import { isRetiredModel, resolveDefaultChatModel } from '../utils/retired-providers.js'
import { fetchWithinDeadline, type FetchDeadlineImpl } from '../utils/fetch-deadline.js'
import {
  aiFeedSource,
  aiFeedHotItem,
  aiFeedSnapshot,
  aiFeedTrendSignal,
  aiWorldItems,
  type AiFeedSource,
  type AiFeedHotItem,
} from '@ihui/database'

/** rss-parser 单例(避免每次请求重建实例,解析 RSS/Atom XML) */
const rssParser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'IHUI-AI-Feed/1.0 (+https://aizhs.top)' },
})

// =============================================================================
// 类型定义
// =============================================================================

interface FeedItemListOpts {
  source?: string
  category?: string
  trend?: string
  keyword?: string
  page: number
  pageSize: number
}

interface FeedItemListResult {
  list: AiFeedHotItem[]
  total: number
  page: number
  pageSize: number
}

export interface TrendChartPoint {
  snapshotDate: string
  rank: number | null
  hotValue: number | null
}

interface TrendChartResult {
  itemId: string
  title: string
  windowDays: number
  points: TrendChartPoint[]
  signals: Array<{
    windowDays: number
    trendTag: string
    growthPct: number | null
    rankDelta: number | null
  }>
}

export interface SourceStatsItem {
  source: AiFeedSource
  itemCount: number
  snapshotCount: number
}

/**
 * b76-12d 票2:CollectResult 的协议入口 schema(.strict() + .superRefine)。
 *
 * 计数是条目的派生值:totalItems 必须等于 details[].count 之和,不符就在协议入口拒收,
 * 而不在 service 里"算的时候顺便对一下"——两处各自维护必然漂移。
 */
export const collectResultSchema = z
  .object({
    fetchedSources: z.number().int().nonnegative(),
    totalItems: z.number().int().nonnegative(),
    details: z.array(
      z
        .object({
          sourceCode: z.string(),
          status: z.string(),
          count: z.number().int().nonnegative(),
          error: z.string().optional(),
        })
        .strict(),
    ),
    // 本轮因「跨源同名(规范化标题)」被拦截跳过的 repost 条数(2026-09-06 起)
    repostBlocked: z.number().int().nonnegative().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const sum = value.details.reduce((s, d) => s + d.count, 0)
    if (value.totalItems !== sum) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['totalItems'],
        message: `totalItems(${value.totalItems}) must match the sum of details[].count(${sum})`,
      })
    }
  })

type CollectResult = z.infer<typeof collectResultSchema>

interface LlmBatchResult {
  processedItems: number
  /** 本批 LLM 真正失败的条数(翻译失败 / 分类回退关键词),供运维统计与 drain 识别异常态 */
  failed: number
  details: string
}

interface FetchedFeedItem {
  sourceCode: string
  platformItemId: string
  title: string
  summary?: string | null
  url?: string | null
  coverUrl?: string | null
  author?: string | null
  currentRank?: number | null
  currentHot?: number | null
  publishTime?: Date | null
}

// =============================================================================
// 内部工具：HTTP 抓取 + LLM 调用
// =============================================================================

// 20s:兼容 github.com 等路由抖动导致的原生 RSS/HTML 偶发超时(10s 会产生空档)。
// LLM 调用不走此超时,独立用 90s。
const FETCH_TIMEOUT_MS = 20_000

// 抓取重试间隔(指数退避)。2026-09-06 实测:github.com 间歇性连接抖动可
// 持续 20-60s(首采 mistral/huggingface-blog 连败 2 次,数分钟后同 URL 即通),
// 单次重试(共 2 次尝试)不足以消除空档,故扩为 3 次重试(共 4 次尝试)。
// 仅抓取失败/超时时产生额外延迟,正常源一次成功零开销。
const FETCH_RETRY_DELAYS_MS = [800, 2_000, 4_000]

/** 通用浏览器 UA(国内门户接口/SSR 页防反爬需要伪装) */
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

/** SYNC_PROXY_URL 对应的 ProxyAgent 单例(懒加载,进程内复用连接池) */
let feedProxyAgent: ProxyAgent | null | undefined
function getFeedProxyAgent(proxyUrl: string): ProxyAgent | null {
  if (feedProxyAgent === undefined) {
    try {
      feedProxyAgent = new ProxyAgent(proxyUrl)
    } catch (err) {
      logger.warn('[ai-feed] SYNC_PROXY_URL 无效,忽略代理:', {
        error: err instanceof Error ? err.message : err,
      })
      feedProxyAgent = null
    }
  }
  return feedProxyAgent
}

/**
 * localhost / 内网地址永不走代理(ai-service 本地调用不受影响)。
 * 判据与 ai-world-sync.ts 的 `isLocal` 逐字同形,两份各写一遍必然漂移。
 */
export function isLoopbackUrl(url: string): boolean {
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/i.test(url)
}

/**
 * 纯判据(2026-10-04,提成导出函数以便独立钉死):
 * 这一次的请求该不该走出站代理。
 *
 * 提成函数而不是埋在 fetch 里:判据只有「配了代理 且 不是回环」这一行,但它就是本轮根因的全部
 * ——采集器漏了它,于是每轮固定 4 个境外源 `fetch failed`,再由 scheduler-worker 每天发一封告警邮件。
 * 埋在 fetchWithTimeout 里就只能靠"真跑一次采集"验证,那需要外网+代理+数据库,回归窗口根本跑不起来。
 *
 * `proxyUrl` 传参而非读 env:让测试能直接喂各种组合,不必改进程环境变量去争全局状态。
 */
export function shouldUseSyncProxy(url: string, proxyUrl: string | undefined): boolean {
  return Boolean(proxyUrl) && !isLoopbackUrl(url)
}

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs: number = FETCH_TIMEOUT_MS,
): Promise<Response> {
  // 对间歇性连接抖动做 3 次指数退避重试(github.com 等路由抖动时首连失败、
  // 稍后即通;一次重试不足以覆盖持续 20-60s 的抖动窗口)。
  //
  // 2026-10-04 补代理(根因修复,此前是每轮固定 4 个境外源 fetch failed → 每天一封告警邮件):
  // 本机直连被阻断的境外源(google-deepmind / meta-ai / mistral-ai / venturebeat-ai /
  // microsoft-research 等)全部 `fetch failed`,而同一份 SYNC_PROXY_URL 只有 ai-world-sync 用了
  // ——采集器这条腿漏了。实测经 127.0.0.1:7897 五个源全部 200 且能取到 items。
  // 判据与实现刻意与 ai-world-sync.ts:557-601 同形(含 undici 自带 fetch 显式传 dispatcher:
  // Node 22.22+ 的全局 fetch 已移除 RequestInit.dispatcher 支持,实测 UND_ERR_INVALID_ARG)。
  // deadline 同时改走 utils/fetch-deadline.ts 那一份(headers 一到就 clearTimeout 的旧写法会让
  // 源站在响应头之后停滞时永久占住这条逐源串行的采集队列)。
  const proxyUrl = process.env.SYNC_PROXY_URL
  const dispatcher = shouldUseSyncProxy(url, proxyUrl) ? getFeedProxyAgent(proxyUrl!) : null
  const label = `ai-feed 抓取 ${url}`

  let lastErr: unknown
  const attempts = FETCH_RETRY_DELAYS_MS.length + 1
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      if (dispatcher) {
        return await fetchWithinDeadline(
          url,
          { ...init, dispatcher } as RequestInit & { dispatcher?: unknown },
          {
            timeoutMs,
            label,
            fetchImpl: undiciFetch as unknown as FetchDeadlineImpl,
          },
        )
      }
      return await fetchWithinDeadline(url, init ?? {}, { timeoutMs, label })
    } catch (err) {
      lastErr = err
    }
    if (attempt < attempts) {
      await new Promise((r) => setTimeout(r, FETCH_RETRY_DELAYS_MS[attempt - 1]!))
    }
  }
  throw lastErr
}

function parseHotValue(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') return raw
  const str = String(raw).trim()
  if (!str) return null
  const match = str.match(/^([\d.]+)\s*(亿|万|千)?/)
  if (!match || !match[1]) return null
  let num = parseFloat(match[1] ?? '0')
  if (Number.isNaN(num)) return null
  const unit = match[2]
  if (unit === '亿') num *= 100_000_000
  else if (unit === '万') num *= 10_000
  else if (unit === '千') num *= 1_000
  return Math.round(num)
}

async function fetchDailyHotApi(url: string, sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`DailyHotApi ${url} 返回 ${res.status}`)
  const json = (await res.json()) as {
    code?: number
    data?: Array<Record<string, unknown>>
    items?: Array<Record<string, unknown>>
  }
  const list = json.data ?? json.items ?? []
  return list.map((raw, idx) => ({
    sourceCode,
    platformItemId: String(raw.id ?? raw._id ?? idx),
    title: String(raw.title ?? '').slice(0, 500),
    summary: raw.desc ? String(raw.desc).slice(0, 2000) : null,
    url: raw.url ? String(raw.url) : raw.mobileUrl ? String(raw.mobileUrl) : null,
    coverUrl: raw.cover ? String(raw.cover) : raw.thumbnail ? String(raw.thumbnail) : null,
    author: raw.author
      ? String(raw.author).slice(0, 200)
      : raw.source
        ? String(raw.source).slice(0, 200)
        : null,
    currentRank: idx + 1,
    currentHot: parseHotValue(raw.hot),
    publishTime: raw.pubDate ? new Date(String(raw.pubDate)) : null,
  }))
}

/**
 * 安全转 string:处理 rss-parser 返回的 object 类型 guid/link(Atom feed 非标准格式)。
 * Atom feed 的 guid 可能是 { isPermaLink: false, value: "xxx" } 这样的对象,
 * 直接 String() 会报 "Cannot convert object to primitive value"。
 */
function toSafeStr(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (typeof v === 'object') {
    const obj = v as Record<string, unknown>
    if (typeof obj.value === 'string') return obj.value
    if (typeof obj._ === 'string') return obj._
    try {
      return JSON.stringify(v)
    } catch {
      return ''
    }
  }
  try {
    return String(v)
  } catch {
    return ''
  }
}

/**
 * 原生 RSS/Atom XML 解析(用于厂商博客/媒体原生 RSS feed,不依赖 RSSHub)。
 *
 * 与 fetchRssHub 的区别:
 * - fetchRssHub 拉 RSSHub 的 JSON 接口(相对路径,拼接 rsshubUrl)
 * - fetchRssXml 直接拉取原生 RSS/Atom XML(完整 URL,如 https://export.arxiv.org/rss/cs.AI)
 *
 * 用 rss-parser 解析,支持 RSS 2.0 / Atom 1.0 / RDF 等格式。
 */

/**
 * GitHub 官方 API 兜底(releases.atom / commits/{branch}.atom 抓取失败时降级)。
 *
 * 背景(2026-09-06):mistral / huggingface-blog 因官方域不可达,改用 GitHub org 仓库的
 * atom feed(github.com)作为权威替代;而 github.com 在国内存在间歇性连接抖动(20-60s),
 * 即使增强重试仍可能全败。api.github.com 的官方 JSON 接口相对稳定,作为同源兜底通道,
 * 权威性一致(同为 GitHub 官方),平时不触发、无额外请求。
 */
const GITHUB_RELEASES_ATOM_RE = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\.atom$/
const GITHUB_COMMITS_ATOM_RE = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/commits\/([^/]+)\.atom$/

interface GitHubApiItem {
  id?: number | string
  sha?: string
  name?: string | null
  tag_name?: string | null
  html_url?: string
  body?: string | null
  published_at?: string | null
  author?: { login?: string; name?: string } | null
  commit?: {
    message?: string
    author?: { name?: string; date?: string }
  }
}

async function fetchGitHubApiFallback(
  url: string,
  sourceCode: string,
): Promise<FetchedFeedItem[] | null> {
  const releasesMatch = url.match(GITHUB_RELEASES_ATOM_RE)
  const commitsMatch = url.match(GITHUB_COMMITS_ATOM_RE)
  let apiUrl: string | null = null
  if (releasesMatch) {
    apiUrl = `https://api.github.com/repos/${releasesMatch[1]}/${releasesMatch[2]}/releases?per_page=20`
  } else if (commitsMatch) {
    apiUrl = `https://api.github.com/repos/${commitsMatch[1]}/${commitsMatch[2]}/commits?sha=${commitsMatch[3]}&per_page=20`
  }
  if (!apiUrl) return null

  const res = await fetchWithTimeout(apiUrl, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'IHUI-AI-Feed/1.0 (+https://aizhs.top)',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  })
  if (!res.ok) throw new Error(`GitHub API ${apiUrl} 返回 ${res.status}`)
  const list = (await res.json()) as GitHubApiItem[]
  if (!Array.isArray(list)) return []

  return list.map((raw, idx) => {
    if (releasesMatch) {
      return {
        sourceCode,
        platformItemId: String(raw.id ?? raw.tag_name ?? idx).slice(0, 128),
        title: String(raw.name ?? raw.tag_name ?? '').slice(0, 500),
        summary: raw.body ? String(raw.body).slice(0, 2000) : null,
        url: raw.html_url ?? null,
        coverUrl: null,
        author: raw.author?.login ?? null,
        currentRank: idx + 1,
        currentHot: null,
        publishTime: raw.published_at ? new Date(raw.published_at) : null,
      }
    }
    return {
      sourceCode,
      platformItemId: String(raw.sha ?? idx).slice(0, 128),
      title: String(raw.commit?.message ?? '')
        .split('\n')[0]!
        .slice(0, 500),
      summary: String(raw.commit?.message ?? '').slice(0, 2000) || null,
      url: raw.html_url ?? null,
      coverUrl: null,
      author: raw.commit?.author?.name ?? raw.author?.login ?? null,
      currentRank: idx + 1,
      currentHot: null,
      publishTime: raw.commit?.author?.date ? new Date(raw.commit.author.date) : null,
    }
  })
}

interface HackerNewsItem {
  id?: number
  by?: string
  time?: number
  title?: string
  url?: string
  score?: number
  descendants?: number
  type?: string
  deleted?: boolean
  dead?: boolean
}

const HACKER_NEWS_RSS_HOST_RE = /^https?:\/\/(?:www\.)?hnrss\.org\//i

/**
 * Hacker News 官方 Firebase API 兜底(2026-12-30 立):
 * 第三方 hnrss.org 偶发连接超时,导致整源 `fetch failed`;官方接口稳定且快,
 * RSS 抓取失败时按热度榜前 30 条重建同构条目(guid 与 hnrss 保持一致,避免重复入库)。
 */
async function fetchHackerNewsApiFallback(
  url: string,
  sourceCode: string,
): Promise<FetchedFeedItem[] | null> {
  if (!HACKER_NEWS_RSS_HOST_RE.test(url)) return null
  const topRes = await fetchWithTimeout(
    'https://hacker-news.firebaseio.com/v0/topstories.json',
    { headers: { 'User-Agent': RSS_BOT_UA } },
    15_000,
  )
  if (!topRes.ok) throw new Error(`Hacker News API topstories 返回 ${topRes.status}`)
  const ids = (await topRes.json()) as unknown
  if (!Array.isArray(ids)) return []
  const topIds = ids.filter((id): id is number => typeof id === 'number').slice(0, 30)
  const rawItems = await Promise.all(
    topIds.map(async (id) => {
      try {
        const res = await fetchWithTimeout(
          `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
          { headers: { 'User-Agent': RSS_BOT_UA } },
          15_000,
        )
        if (!res.ok) return null
        return (await res.json()) as HackerNewsItem | null
      } catch {
        return null
      }
    }),
  )
  const items: FetchedFeedItem[] = []
  for (const raw of rawItems) {
    if (!raw || raw.deleted || raw.dead || raw.type !== 'story' || !raw.id || !raw.title) continue
    const hnLink = `https://news.ycombinator.com/item?id=${raw.id}`
    const score = typeof raw.score === 'number' ? raw.score : 0
    const comments = typeof raw.descendants === 'number' ? raw.descendants : 0
    items.push({
      sourceCode,
      platformItemId: hnLink.slice(0, 128),
      title: toSafeStr(raw.title).slice(0, 500),
      summary: `Points: ${score} | # Comments: ${comments}`.slice(0, 2000),
      url: toSafeStr(raw.url) || hnLink,
      coverUrl: null,
      author: toSafeStr(raw.by).slice(0, 200) || null,
      currentRank: items.length + 1,
      currentHot: null,
      publishTime: typeof raw.time === 'number' ? new Date(raw.time * 1000) : null,
    })
  }
  return items
}

// RSS 源响应体往往较大且上游限速/流式慢(实测 leiphone 711KB,机器人 UA 下要 10s+),
// 20s 默认超时会在响应体消费阶段被打断;RSS 单独给 45s。
const RSS_FETCH_TIMEOUT_MS = 45_000

// 两类 UA 各有适用面(2026-12-30 实测):
// - 脚本 UA:大部分官方博客/站点正常,Facebook(Research)/Microsoft 官方博客只认它;
// - 浏览器 UA:leiphone 等国内媒体对脚本 UA 限速/403,换浏览器 UA 快 3 倍且稳定 200。
// 故先脚本 UA,遇 4xx 拒绝或解析失败再换浏览器 UA 重试,不把任一侧钉死。
const RSS_BOT_UA = 'IHUI-AI-Feed/1.0 (+https://aizhs.top)'
const RSS_BLOCKED_STATUS = new Set(['400', '401', '403', '406', '429'])

async function fetchRssXmlOnce(
  url: string,
  sourceCode: string,
  userAgent: string,
): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout(
    url,
    {
      headers: {
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
        'User-Agent': userAgent,
      },
    },
    RSS_FETCH_TIMEOUT_MS,
  )
  if (!res.ok) throw new Error(`RSS XML ${url} 返回 ${res.status}`)
  const xml = await res.text()
  const feed = await rssParser.parseString(xml)
  return (feed.items ?? []).map((item, idx) => ({
    sourceCode,
    platformItemId: toSafeStr(item.guid ?? item.link ?? idx).slice(0, 128),
    title: toSafeStr(item.title).slice(0, 500),
    summary: toSafeStr(item.contentSnippet ?? item.content).slice(0, 2000) || null,
    url: toSafeStr(item.link) || null,
    coverUrl: item.enclosure?.url ? toSafeStr(item.enclosure.url) : null,
    author: toSafeStr(item.creator ?? item.author).slice(0, 200) || null,
    currentRank: idx + 1,
    currentHot: null,
    publishTime: item.isoDate
      ? new Date(item.isoDate)
      : item.pubDate
        ? new Date(item.pubDate)
        : null,
  }))
}

async function fetchRssXml(url: string, sourceCode: string): Promise<FetchedFeedItem[]> {
  let lastErr: unknown
  const agents = [RSS_BOT_UA, UA]
  for (let ai = 0; ai < agents.length; ai++) {
    const userAgent = agents[ai]!
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await fetchRssXmlOnce(url, sourceCode, userAgent)
      } catch (e) {
        lastErr = e
        const msg = errorMessage(e)
        const status = msg.match(/返回 (\d+)/)?.[1]
        // 4xx 拒绝类(UA 被拦)⇒ 换另一类 UA;截断导致的 XML 解析失败 ⇒ 同 UA 重抓一次。
        if (status !== undefined) {
          if (RSS_BLOCKED_STATUS.has(status)) break
          break
        }
        const parseLike = !/未完成|超时|fetch failed|aborted|timeout/i.test(msg)
        if (parseLike && attempt < 2) {
          await sleep(500)
          continue
        }
        break
      }
    }
  }
  // 官方接口兜底:GitHub 源走 GitHub API,Hacker News 源走官方 Firebase API(其余返回 null)
  const finalMsg = errorMessage(lastErr)
  let fallback: FetchedFeedItem[] | null
  try {
    fallback = await fetchGitHubApiFallback(url, sourceCode)
    if (!fallback) fallback = await fetchHackerNewsApiFallback(url, sourceCode)
  } catch (fbErr) {
    throw new Error(
      `RSS XML ${url} 失败(${finalMsg});` + `官方 API 兜底亦失败(${(fbErr as Error).message})`,
    )
  }
  if (fallback) return fallback
  throw lastErr
}

/**
 * 魔搭社区(community.modelscope.cn)SSR 页面解析适配器。
 *
 * 背景:魔搭官方主站(模型榜单/资讯)为 Cookie 网关绑定的 SPA,无稳定免鉴权 RSS/JSON
 * 接口可直连;但其社区首页(模型速递 / 社区头条)为服务端渲染,文章块直接内嵌在 HTML 中,
 * 权威、可达、稳定。这里解析 org-card-content 文章块(标题 / 链接 / 作者 / 日期)转 feed 条目,
 * 并按链接去重(同文在页面中会以大图 + 小卡两种形态出现)。
 */
async function fetchModelScopeCommunity(
  url: string,
  sourceCode: string,
): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    },
  })
  if (!res.ok) throw new Error(`ModelScope Community ${url} 返回 ${res.status}`)
  const html = await res.text()

  // 文章块:org-card-title> 标题链接(至 </h3>) ... org-card-time> 日期 </span>
  // 捕获组:1=链接,2=标题,3=日期(YYYY-MM-DD)
  const itemRe =
    /org-card-title[^>]*>\s*<a href="([^"]+)"[^>]*>([^<]+)<\/a><\/h3>[\s\S]*?org-card-time[^>]*>([^<]+)<\/span>/gi
  const seen = new Set<string>()
  const items: FetchedFeedItem[] = []
  let match: RegExpExecArray | null
  while ((match = itemRe.exec(html)) !== null) {
    const title = decodeHtmlEntities(match[2]!).trim()
    const fullUrl = new URL(match[1]!.trim(), url).toString()
    if (!title || !fullUrl.includes('.html') || seen.has(fullUrl)) continue
    seen.add(fullUrl)

    let publishTime: Date | null = null
    const dateStr = match[3]!.trim()
    if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
      const parsed = new Date(dateStr)
      if (!Number.isNaN(parsed.getTime())) publishTime = parsed
    }

    items.push({
      sourceCode,
      platformItemId: fullUrl.slice(0, 128),
      title: title.slice(0, 500),
      summary: null,
      url: fullUrl,
      coverUrl: null,
      author: '魔搭ModelScope社区',
      currentRank: items.length + 1,
      currentHot: null,
      publishTime,
    })
  }
  return items
}

/**
 * 今日头条官方热榜接口适配器(源 sourceType='api')。
 *
 * 头条官方热榜接口返回:
 *   { unique_id, update_time, count, data: [ { ClusterId, ClusterIdStr, Title, Url, HotValue, Label, ... }, ... ] }
 * 其中 data 是卡片数组(每卡一条热搜),字段为首字母大写。与 DailyHotApi 的
 * { data:[{title,url,hot,...}] } 形状不同,故独立适配:
 *  - platformItemId 用 ClusterIdStr(url 唯一)→ 幂等去重
 *  - title=Title / url=Url / currentHot=HotValue
 */
async function fetchToutiaoHotBoard(
  endpoint: string,
  sourceCode: string,
): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout(endpoint, {
    headers: { Accept: 'application/json', 'User-Agent': UA },
  })
  if (!res.ok) throw new Error(`Toutiao HotBoard ${endpoint} 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: Array<{
      ClusterIdStr?: string
      Title?: string
      Url?: string
      HotValue?: number
    }>
  }
  const list = Array.isArray(json.data) ? json.data : []
  return list.map((raw, idx) => ({
    sourceCode,
    platformItemId: String(raw.ClusterIdStr ?? raw.Url ?? idx).slice(0, 128),
    title: String(raw.Title ?? '').slice(0, 500),
    summary: null,
    url: raw.Url ? String(raw.Url) : null,
    coverUrl: null,
    author: '今日头条',
    currentRank: idx + 1,
    // 2026-11-18 实测:头条热榜接口的 HotValue 是**字符串**("39019941"),不是 number。
    // 原来判 `typeof raw.HotValue === 'number'` 恒 false ⇒ 头条 6815 条热度全丢、
    // trendTag 只能退化成排名口径。改走 parseHotValue(它本就兼容 number/string/万亿单位)。
    currentHot: parseHotValue(raw.HotValue),
    publishTime: new Date(),
  }))
}

/**
 * 国内热榜直连适配器(源 sourceType='hotlist', 2026-12-30 根治 skipped)。
 *
 * 背景:生产从未配置 DAILYHOT_API_URL,6 个国内热榜源整轮 skipped(管理端显示"跳过");
 * 公共 DailyHotApi 实例早已失效,本地也没有部署。这里改为采集器直接抓各平台公开榜单
 * 接口(均实测免鉴权可达),数据落到与 DailyHotApi 同形的 FetchedFeedItem,不依赖外部服务。
 * 返回 null 表示该 sourceCode 暂无直连适配 ⇒ 回落到原 DAILYHOT_API_URL / skipped 逻辑。
 */
export async function fetchDirectHotlist(sourceCode: string): Promise<FetchedFeedItem[] | null> {
  switch (sourceCode) {
    case 'weibo':
      return fetchWeiboHot(sourceCode)
    case 'zhihu':
      return fetchZhihuHot(sourceCode)
    case '36kr':
      return fetch36KrHot(sourceCode)
    case 'juejin':
      return fetchJuejinHot(sourceCode)
    case 'v2ex':
      return fetchV2exHot(sourceCode)
    case 'bilibili':
      return fetchBilibiliHot(sourceCode)
    default:
      return null
  }
}

async function fetchWeiboHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout('https://weibo.com/ajax/side/hotSearch', {
    headers: { Accept: 'application/json', 'User-Agent': UA, Referer: 'https://weibo.com/' },
  })
  if (!res.ok) throw new Error(`Weibo HotSearch 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: { realtime?: Array<{ word?: string; num?: number; is_ad?: number }> }
  }
  const list = json.data?.realtime ?? []
  return list
    .filter((raw) => Boolean(raw.word) && !raw.is_ad)
    .map((raw, idx) => {
      const word = String(raw.word).trim()
      return {
        sourceCode,
        platformItemId: word.slice(0, 128),
        title: word.slice(0, 500),
        summary: null,
        url: `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${word}#`)}`,
        coverUrl: null,
        author: '微博',
        currentRank: idx + 1,
        currentHot: parseHotValue(raw.num),
        publishTime: new Date(),
      }
    })
}

async function fetchZhihuHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout('https://api.zhihu.com/topstory/hot-lists/total?limit=50', {
    headers: { Accept: 'application/json', 'User-Agent': UA, Referer: 'https://www.zhihu.com/hot' },
  })
  if (!res.ok) throw new Error(`Zhihu HotList 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: Array<{
      card_id?: string
      target?: { id?: string | number; title?: string; url?: string; excerpt?: string }
    }>
  }
  const list = json.data ?? []
  return list
    .filter((row) => Boolean(row.target?.title))
    .map((row, idx) => {
      const target = row.target ?? {}
      const rawUrl = target.url ? String(target.url) : ''
      // API 域名链接转成站内可点地址(zhihu.com/question/{id},注意是单数 question)
      const webUrl = rawUrl
        .replace(/^https?:\/\/api\.zhihu\.com\/questions\//, 'https://www.zhihu.com/question/')
        .replace(/^https?:\/\/api\.zhihu\.com\//, 'https://www.zhihu.com/')
      const qid = rawUrl.match(/\/questions\/(\d+)/)?.[1]
      return {
        sourceCode,
        // JSON 大整数 id 会丢精度,优先用 card_id / URL 里的原始数字串
        platformItemId: String(row.card_id ?? qid ?? idx).slice(0, 128),
        title: String(target.title ?? '').slice(0, 500),
        summary: target.excerpt ? String(target.excerpt).slice(0, 2000) : null,
        url: webUrl || null,
        coverUrl: null,
        author: '知乎',
        currentRank: idx + 1,
        currentHot: null,
        publishTime: new Date(),
      }
    })
}

async function fetch36KrHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout('https://gateway.36kr.com/api/mis/nav/home/nav/rank/hot', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': UA,
      Referer: 'https://www.36kr.com/',
    },
    body: JSON.stringify({
      partner_id: 'wap',
      param: { siteId: 1, platformId: 2 },
      timestamp: Date.now(),
    }),
  })
  if (!res.ok) throw new Error(`36Kr HotRank 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: {
      hotRankList?: Array<{
        itemId?: string | number
        templateMaterial?: {
          widgetTitle?: string
          widgetImage?: string
          authorName?: string
          statRead?: number
          publishTime?: number
        }
      }>
    }
  }
  const list = json.data?.hotRankList ?? []
  return list
    .filter((row) => Boolean(row.templateMaterial?.widgetTitle))
    .map((row, idx) => {
      const m = row.templateMaterial ?? {}
      return {
        sourceCode,
        platformItemId: String(row.itemId ?? idx).slice(0, 128),
        title: String(m.widgetTitle ?? '').slice(0, 500),
        summary: null,
        url: row.itemId ? `https://www.36kr.com/p/${row.itemId}` : null,
        coverUrl: m.widgetImage ? String(m.widgetImage) : null,
        author: m.authorName ? String(m.authorName).slice(0, 200) : '36氪',
        currentRank: idx + 1,
        currentHot: parseHotValue(m.statRead),
        publishTime: m.publishTime ? new Date(m.publishTime) : null,
      }
    })
}

async function fetchJuejinHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout(
    'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=1&type=hot&aid=2608&uuid=7000000000000000000',
    { headers: { Accept: 'application/json', 'User-Agent': UA, Referer: 'https://juejin.cn/' } },
  )
  if (!res.ok) throw new Error(`Juejin HotRank 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: Array<{
      content?: { content_id?: string; title?: string; brief?: string }
      content_counter?: { view?: number; hot_rank?: number }
      author?: { name?: string }
    }>
  }
  const list = json.data ?? []
  return list
    .filter((row) => Boolean(row.content?.title))
    .map((row, idx) => {
      const content = row.content ?? {}
      const id = content.content_id ?? ''
      return {
        sourceCode,
        platformItemId: String(id || idx).slice(0, 128),
        title: String(content.title ?? '').slice(0, 500),
        summary: content.brief ? String(content.brief).slice(0, 2000) : null,
        url: id ? `https://juejin.cn/post/${id}` : null,
        coverUrl: null,
        author: row.author?.name ? String(row.author.name).slice(0, 200) : '掘金',
        currentRank: idx + 1,
        currentHot: parseHotValue(row.content_counter?.hot_rank ?? row.content_counter?.view),
        publishTime: new Date(),
      }
    })
}

async function fetchV2exHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout('https://www.v2ex.com/api/topics/hot.json', {
    headers: { Accept: 'application/json', 'User-Agent': UA },
  })
  if (!res.ok) throw new Error(`V2EX HotTopics 返回 ${res.status}`)
  const list = (await res.json()) as Array<{
    id?: number
    title?: string
    url?: string
    content?: string
    replies?: number
    member?: { username?: string }
    created?: number
  }>
  if (!Array.isArray(list)) return []
  return list
    .filter((raw) => Boolean(raw.title))
    .map((raw, idx) => ({
      sourceCode,
      platformItemId: String(raw.id ?? idx).slice(0, 128),
      title: String(raw.title ?? '').slice(0, 500),
      summary: raw.content ? String(raw.content).slice(0, 2000) : null,
      url: raw.url ? String(raw.url) : null,
      coverUrl: null,
      author: raw.member?.username ? String(raw.member.username).slice(0, 200) : 'V2EX',
      currentRank: idx + 1,
      currentHot: parseHotValue(raw.replies),
      publishTime: raw.created ? new Date(raw.created * 1000) : null,
    }))
}

async function fetchBilibiliHot(sourceCode: string): Promise<FetchedFeedItem[]> {
  const res = await fetchWithTimeout('https://api.bilibili.com/x/web-interface/popular?ps=20&pn=1', {
    headers: { Accept: 'application/json', 'User-Agent': UA, Referer: 'https://www.bilibili.com/' },
  })
  if (!res.ok) throw new Error(`Bilibili Popular 返回 ${res.status}`)
  const json = (await res.json()) as {
    data?: {
      list?: Array<{
        aid?: number
        bvid?: string
        title?: string
        pic?: string
        desc?: string
        owner?: { name?: string }
        stat?: { view?: number }
        pubdate?: number
      }>
    }
  }
  const list = json.data?.list ?? []
  return list
    .filter((raw) => Boolean(raw.title))
    .map((raw, idx) => ({
      sourceCode,
      platformItemId: String(raw.bvid ?? raw.aid ?? idx).slice(0, 128),
      title: String(raw.title ?? '').slice(0, 500),
      summary: raw.desc ? String(raw.desc).slice(0, 2000) : null,
      url: raw.bvid ? `https://www.bilibili.com/video/${raw.bvid}` : null,
      coverUrl: raw.pic ? String(raw.pic).replace(/^http:/, 'https:') : null,
      author: raw.owner?.name ? String(raw.owner.name).slice(0, 200) : '哔哩哔哩',
      currentRank: idx + 1,
      currentHot: parseHotValue(raw.stat?.view),
      publishTime: raw.pubdate ? new Date(raw.pubdate * 1000) : null,
    }))
}

async function callLlm(
  prompt: string,
  content: string,
  options: { maxTokens?: number; temperature?: number } = {},
): Promise<string | null> {
  const baseUrl = env.AI_SERVICE_URL
  if (!baseUrl) return null
  const models = feedModels()
  // 2026-09-06 加速:候选模型按序 fallback。前一个模型并发限流/失败时
  // 自动切下一个(默认档由 utils/retired-providers.ts 解析给出),避免批量翻译整批 502 空转。
  for (const model of models) {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 90_000)
      try {
        const body: Record<string, unknown> = {
          messages: [
            { role: 'system', content: prompt },
            { role: 'user', content },
          ],
          // 显式锁定模型:不传 model 时 ai-service 走自动程级升级(auto 路由),
          // feed 短任务常被判 expert 升级到无余额的 gpt-4o-mini → 502。
          model,
        }
        // max_tokens 限制输出长度(分类任务只需 ~20 token,防止 LLM 生成 HTML/长文)
        if (options.maxTokens !== undefined) body.max_tokens = options.maxTokens
        // temperature=0 确定性输出(分类任务不需要创造性)
        if (options.temperature !== undefined) body.temperature = options.temperature
        // 后台任务无用户上下文,aiServiceFetch(null) 不带 Authorization →
        // ai-service JWT 中间件 401,LLM 分类/摘要/翻译全部静默失效。签发系统 access token。
        const systemToken = await getSystemAccessToken()
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${systemToken}`,
        }
        // 携带内部票据(2026-11-06 票据化),让 ai-service 的输入净化中间件跳过
        // Prompt-Injection 内容扫描:本管道正文是已审核来源的原始标题,走关键词扫描会把
        // 含 "jailbreak"/"system prompt" 等主题词的合法 AI 安全研究误判为注入
        // (实测 400 拦截,导致资讯漏翻译/漏分类)。票据仅服务端持有,用户侧无此头。
        // 签不出票就干脆不带凭据(本次照常被扫描),绝不退化成"只带常驻旧密钥"。
        if (env.AI_CALLBACK_SECRET) {
          const internalHeaders = await buildInternalCallHeaders({
            scope: 'prompt-scan-bypass',
            legacySecret: env.AI_CALLBACK_SECRET,
          })
          if (internalHeaders) Object.assign(headers, internalHeaders)
          else logger.warn('内部票据签发失败,本次请求不携带免扫描凭据')
        }
        const res = await aiServiceFetch(null, '/api/llm/complete', {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        })
        // 非 2xx:记日志后尝试下一个候选模型
        if (!res.ok) {
          logger.warn(`LLM 调用失败 status=${res.status} model=${model}`, {
            url: `${baseUrl}/api/llm/complete`,
          })
          continue
        }
        // ai-service /llm/complete 返回 {content, model, usage, stub, error?, error_message?}
        const json = (await res.json()) as {
          content?: string
          error?: boolean
          error_message?: string
          stub?: boolean
        }
        if (json.error) {
          logger.warn(`LLM 调用返回错误 model=${model}: ${json.error_message ?? 'unknown'}`)
          continue
        }
        if (json.stub) {
          // stub 模式 = 该 provider key 未配置真实额度,换下一个候选
          logger.warn(`LLM stub 模式返回(无真实 API key) model=${model},切换候选`)
          continue
        }
        const text = json.content ?? ''
        return text.trim() || null
      } finally {
        clearTimeout(timer)
      }
    } catch (e) {
      logger.warn(`LLM 调用异常 model=${model}: ${(e as Error).message},切换候选`)
    }
  }
  // 所有候选都失败
  return null
}

// =============================================================================
// 1. 数据源管理
// =============================================================================

/** 列出数据源（前端动态 Tab 渲染用）。enabledOnly=true 时仅返回启用的源。 */
export async function listSources(enabledOnly = true): Promise<AiFeedSource[]> {
  const conds = []
  if (enabledOnly) conds.push(eq(aiFeedSource.enabled, true))
  const where = conds.length ? and(...conds) : undefined
  return db
    .select()
    .from(aiFeedSource)
    .where(where)
    .orderBy(asc(aiFeedSource.sortOrder), desc(aiFeedSource.createdAt))
}

/** 各数据源采集状态与条目数统计（管理/调试用）。 */
export async function getSourceStats(): Promise<SourceStatsItem[]> {
  const sources = await db.select().from(aiFeedSource).orderBy(asc(aiFeedSource.sortOrder))

  // 一次性聚合各源的条目数与快照数，避免 N+1
  const [itemCounts, snapshotCounts] = await Promise.all([
    db
      .select({
        sourceCode: aiFeedHotItem.sourceCode,
        count: sql<number>`count(*)::int`,
      })
      .from(aiFeedHotItem)
      .groupBy(aiFeedHotItem.sourceCode),
    db
      .select({
        sourceCode: aiFeedSnapshot.sourceCode,
        count: sql<number>`count(*)::int`,
      })
      .from(aiFeedSnapshot)
      .groupBy(aiFeedSnapshot.sourceCode),
  ])

  const itemMap = new Map(itemCounts.map((r) => [r.sourceCode, r.count]))
  const snapMap = new Map(snapshotCounts.map((r) => [r.sourceCode, r.count]))

  return sources.map((source) => ({
    source,
    itemCount: itemMap.get(source.sourceCode) ?? 0,
    snapshotCount: snapMap.get(source.sourceCode) ?? 0,
  }))
}

// =============================================================================
// 2. 资讯条目查询
// =============================================================================

/** 分页查询资讯条目，支持 source/category/trend/keyword 多维度筛选。 */
export async function listFeedItems(opts: FeedItemListOpts): Promise<FeedItemListResult> {
  const conds = []
  if (opts.source) conds.push(eq(aiFeedHotItem.sourceCode, opts.source))
  if (opts.category) conds.push(eq(aiFeedHotItem.llmCategory, opts.category))
  if (opts.trend) conds.push(eq(aiFeedHotItem.trendTag, opts.trend))
  if (opts.keyword) conds.push(ilike(aiFeedHotItem.title, `%${opts.keyword}%`))
  const where = conds.length ? and(...conds) : undefined
  const offset = (opts.page - 1) * opts.pageSize

  const [list, totalRows] = await Promise.all([
    db
      .select()
      .from(aiFeedHotItem)
      .where(where)
      // 补 id 作为稳定 tie-breaker：批量 upsert 的 lastSeenAt 常为同毫秒，缺它翻页会重复/漏条
      .orderBy(
        desc(aiFeedHotItem.lastSeenAt),
        desc(aiFeedHotItem.currentHot),
        desc(aiFeedHotItem.id),
      )
      .limit(opts.pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(aiFeedHotItem)
      .where(where),
  ])

  // 2026-08-05 修复:ai_feed_hot_item 生产为 0 条(ai_feed_source 源配置未初始化)导致
  // /ai-news 时间线/热度榜空白。无任何筛选条件且空结果时,fallback 到 AI World 每日
  // 同步数据(kind='news',每日 0/12 点更新,278+ 条真实资讯),映射为 AiFeedHotItem 形状。
  const hasFilter = Boolean(opts.source || opts.category || opts.trend || opts.keyword)
  if (!hasFilter && (totalRows[0]?.count ?? 0) === 0) {
    try {
      const worldWhere = and(eq(aiWorldItems.kind, 'news'), eq(aiWorldItems.status, 1))
      const [world, worldTotalRows] = await Promise.all([
        db
          .select({
            id: aiWorldItems.id,
            title: aiWorldItems.title,
            summary: aiWorldItems.summary,
            url: aiWorldItems.url,
            coverUrl: aiWorldItems.coverImage,
            source: aiWorldItems.source,
            publishTime: aiWorldItems.publishedAt,
            lastSeenAt: aiWorldItems.fetchedAt,
            trendingScore: aiWorldItems.trendingScore,
            kind: aiWorldItems.kind,
          })
          .from(aiWorldItems)
          .where(worldWhere)
          .orderBy(desc(aiWorldItems.publishedAt), desc(aiWorldItems.fetchedAt))
          .limit(opts.pageSize)
          .offset(offset),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(aiWorldItems)
          .where(worldWhere),
      ])
      const fallbackTotal = worldTotalRows[0]?.count ?? 0
      if (fallbackTotal > 0) {
        const fallback: AiFeedHotItem[] = world.map((w) => ({
          id: w.id,
          sourceCode: w.source,
          platformItemId: `aiw-${w.id}`,
          title: w.title,
          summary: w.summary ?? null,
          url: w.url ?? null,
          coverUrl: w.coverUrl ?? null,
          author: w.source ?? null,
          currentRank: null,
          currentHot: w.trendingScore ?? null,
          publishTime: w.publishTime ?? null,
          firstSeenAt: w.lastSeenAt ?? new Date(),
          lastSeenAt: w.lastSeenAt ?? new Date(),
          llmCategory: w.kind === 'paper' ? 'paper' : 'industry',
          llmTags: null,
          llmSummary: null,
          llmProcessedAt: null,
          trendTag: null,
          trendGrowthPct: null,
          titleEn: null,
          titleJa: null,
          titleKo: null,
          createdAt: w.lastSeenAt ?? new Date(),
          updatedAt: w.lastSeenAt ?? new Date(),
        }))
        return {
          list: fallback,
          total: fallbackTotal,
          page: opts.page,
          pageSize: opts.pageSize,
        }
      }
    } catch (e) {
      logger.warn('[ai-feed] ai_world fallback failed', {
        error: e instanceof Error ? e.message : e,
      })
    }
  }

  return {
    list,
    total: totalRows[0]?.count ?? 0,
    page: opts.page,
    pageSize: opts.pageSize,
  }
}

/** 获取单条资讯详情。 */
export async function getFeedItem(itemId: string): Promise<AiFeedHotItem | undefined> {
  const rows = await db.select().from(aiFeedHotItem).where(eq(aiFeedHotItem.id, itemId)).limit(1)
  return rows[0]
}

// =============================================================================
// 3. 趋势图表
// =============================================================================

/** 获取某条目的趋势图表数据（排名/热度曲线 + 7/14 天趋势信号）。 */
export async function getTrendChart(
  itemId: string,
  windowDays: number,
): Promise<TrendChartResult | undefined> {
  const item = await getFeedItem(itemId)
  if (!item) return undefined

  // 取最近 windowDays 天的快照曲线
  const since = new Date()
  since.setDate(since.getDate() - windowDays)

  const snapshots = await db
    .select({
      snapshotDate: aiFeedSnapshot.snapshotDate,
      rank: aiFeedSnapshot.rank,
      hotValue: aiFeedSnapshot.hotValue,
    })
    .from(aiFeedSnapshot)
    .where(
      and(
        eq(aiFeedSnapshot.itemId, itemId),
        gte(aiFeedSnapshot.snapshotDate, since.toISOString().slice(0, 10)),
      ),
    )
    .orderBy(asc(aiFeedSnapshot.snapshotDate))

  // 取该条目的趋势信号（7/14 天窗口）
  const signals = await db
    .select({
      windowDays: aiFeedTrendSignal.windowDays,
      trendTag: aiFeedTrendSignal.trendTag,
      growthPct: aiFeedTrendSignal.growthPct,
      rankDelta: aiFeedTrendSignal.rankDelta,
    })
    .from(aiFeedTrendSignal)
    .where(eq(aiFeedTrendSignal.itemId, itemId))

  return {
    itemId,
    title: item.title,
    windowDays,
    points: snapshots.map((s) => ({
      snapshotDate: s.snapshotDate,
      rank: s.rank,
      hotValue: s.hotValue,
    })),
    signals: signals.map((s) => ({
      windowDays: s.windowDays,
      trendTag: s.trendTag,
      growthPct: s.growthPct,
      rankDelta: s.rankDelta,
    })),
  }
}

// =============================================================================
// 4. 采集触发（手动）
// =============================================================================

// 单源单轮 fetch 条目上限(防单轮回灌上千条撑表)。2026-09-06 实测 openai-blog
// 单轮 fetch 1170 条,远超市面 RSS 源的常态 10~100 条量级,疑似分页/聚合端点异常
// 一次灌入大量 → 仅保留前 max 条并记 warn。历史正常轮询 >100 条的源不受影响
// (超过阈值仅提醒,低于上限不截断)。env FETCH_MAX_ITEMS_PER_SOURCE 可覆盖(默认 500)。
function fetchMaxItemsPerSource(): number {
  return readPositiveIntEnv('FETCH_MAX_ITEMS_PER_SOURCE', 500)
}

// 超过此条数(但未超上限)记 warn,提醒疑似异常 / 需核查端点。默认 100。
function fetchWarnItemsThreshold(): number {
  return readPositiveIntEnv('FETCH_WARN_ITEMS_THRESHOLD', 100)
}

/**
 * 规范化标题(用于跨源同名去重):NFKC 归一全角/兼容字形 + 小写 + 折叠空白。
 * 与标题翻译/分类无耦合;仅作去重键,不落库。
 */
function normalizeTitleForDedup(title: string): string {
  return title.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
}

/**
 * 跨源同名(规范化标题)去重兜底。
 *
 * collectAllSources 在源入库前对每条 fetched item 用规范化标题查存在表索引：
 * 若同标题已存在于**其它 source** 条目,则视为 repost 跳过,不重复入库,避免
 * 跨源同题刷屏(如 arxiv-cs-ai / apple-ml / leiphone / qbitai 间重复,近30天出现
 * 同一标题×4)。与既有的 (source_code, platform_item_id) 唯一约束 + 幂等 upsert
 * 并存、不破坏历史数据；同源同名(如单源内分页重复)不拦截,仍走 upsert 幂等。
 *
 * 介质权衡:**应用先查**(而非 DB 唯一索引)——
 * - DB 唯一索引需为规范化标题新增持久列 + 迁移,且会与既有跨源历史重复数据冲突
 *   (已有重复行会让建约束失败,必须先行清重),侵入性高、风险大;
 * - 应用先查把"规范化"留在应用层(NFKC 无法在 PG 原生 SQL 简易表达),本轮懒加载
 *   一次全表索引共享复用,无 N+1,天然跳过已入库历史重复,只拦"未来新入库"的重复。
 * 代价:全表(约 1.2 万行)规范化在首轮最慢,仅采集中引起,收集每 6h 一轮可接受。
 */

/**
 * 手动触发一次全量采集。
 *
 * 遍历所有 enabled 数据源，根据 sourceType 调用对应抓取器：
 * - hotlist: DAILYHOT_API_URL（默认路径 /news）
 * - rss: RSSHUB_URL（默认路径 /热门订阅）
 * - api: 使用 source.endpoint 直接抓取
 * 数据源 endpoint 字段优先于默认路径。
 * 未配置对应环境变量时刷新采集状态并返回各源 skipped 结果，不阻塞调用方。
 */
export async function collectAllSources(): Promise<CollectResult> {
  const sources = await db
    .select()
    .from(aiFeedSource)
    .where(eq(aiFeedSource.enabled, true))
    .orderBy(asc(aiFeedSource.sortOrder))

  const dailyHotUrl = env.DAILYHOT_API_URL

  const details: CollectResult['details'] = []
  let totalItems = 0
  let repostBlockedTotal = 0

  // 2026-08-05 修复:删除"DAILYHOT/RSSHUB 都未配置 → 全部 skipped"的前置降级。
  // 它会把 sourceType='rss' 的原生 RSS 源(完整 URL 且非 rsshub.app,不依赖任何 env)
  // 也误拦掉,导致生产 ai_feed_source 配了 9 个原生 RSS 源仍采集 0 条。
  // 各源是否可抓在下方循环内按 sourceType + env 自行判断,未配置的源自然 skip。

  // 跨源同名去重:一次性懒加载当前全表 (source_code, title),建「规范化标题 → 已含 source」
  // 映射,本轮所有源共享复用(无 N+1)。仅做未来新入库的跨源拦截,已入库历史重复保留不动。
  const titleIndex = new Map<string, Set<string>>()
  {
    const rows = await db
      .select({ sourceCode: aiFeedHotItem.sourceCode, title: aiFeedHotItem.title })
      .from(aiFeedHotItem)
    for (const r of rows) {
      if (!r.title) continue
      const norm = normalizeTitleForDedup(r.title)
      let set = titleIndex.get(norm)
      if (!set) {
        set = new Set()
        titleIndex.set(norm, set)
      }
      set.add(r.sourceCode)
    }
  }

  for (const src of sources) {
    let items: FetchedFeedItem[] = []
    let status = 'success'

    try {
      if (src.sourceType === 'hotlist') {
        // 2026-12-30:优先走内置直连适配(不依赖 DAILYHOT_API_URL);无适配时再回落 DailyHotApi
        const direct = await fetchDirectHotlist(src.sourceCode)
        if (direct) {
          items = direct
        } else if (dailyHotUrl) {
          // endpoint 智能拼接:
          // - 完整 URL(http(s)://开头)直接用
          // - 相对路径(如 /news/weibo)拼接到 dailyHotUrl
          // - null/undefined 走默认 ${dailyHotUrl}/news
          const url = src.endpoint
            ? src.endpoint.startsWith('http')
              ? src.endpoint
              : new URL(src.endpoint, dailyHotUrl).toString()
            : `${dailyHotUrl}/news`
          items = await fetchDailyHotApi(url, src.sourceCode)
        } else {
          details.push({ sourceCode: src.sourceCode, status: 'skipped', count: 0 })
          await db
            .update(aiFeedSource)
            .set({
              lastFetchAt: new Date(),
              lastFetchStatus: 'skipped',
              lastFetchCount: 0,
              updatedAt: new Date(),
            })
            .where(eq(aiFeedSource.id, src.id))
          continue
        }
      } else if (src.sourceType === 'rss') {
        // RSS 分支只抓原生 RSS/Atom feed，不再依赖 RSSHub 转码。
        if (
          src.endpoint &&
          src.endpoint.startsWith('http') &&
          !src.endpoint.includes('rsshub.app')
        ) {
          items = await fetchRssXml(src.endpoint, src.sourceCode)
        } else {
          details.push({ sourceCode: src.sourceCode, status: 'skipped', count: 0 })
          await db
            .update(aiFeedSource)
            .set({
              lastFetchAt: new Date(),
              lastFetchStatus: 'skipped',
              lastFetchCount: 0,
              updatedAt: new Date(),
            })
            .where(eq(aiFeedSource.id, src.id))
          continue
        }
      } else if (src.sourceType === 'html' && src.endpoint) {
        // html 类型:SSR 页面文章块解析(如魔搭社区 community.modelscope.cn)
        items = await fetchModelScopeCommunity(src.endpoint, src.sourceCode)
      } else if (src.sourceType === 'api' && src.endpoint) {
        // 今日头条官方热榜:JSON 形状与 DailyHotApi 不同,独立适配;其余 api 源走 DailyHotApi 格式
        if (src.sourceCode === 'toutiao-hot') {
          items = await fetchToutiaoHotBoard(src.endpoint, src.sourceCode)
        } else {
          items = await fetchDailyHotApi(src.endpoint, src.sourceCode)
        }
      } else {
        // sourceType 与已配置环境变量不匹配，跳过
        details.push({ sourceCode: src.sourceCode, status: 'skipped', count: 0 })
        await db
          .update(aiFeedSource)
          .set({
            lastFetchAt: new Date(),
            lastFetchStatus: 'skipped',
            lastFetchCount: 0,
            updatedAt: new Date(),
          })
          .where(eq(aiFeedSource.id, src.id))
        continue
      }
    } catch (e) {
      // 采集失败:记录完整错误详情(含 URL/HTTP 状态),写入采集统计与源状态,
      // 便于线上定位;不再继续走下方 upsert 成功路径。
      status = 'error'
      const errMsg = errorMessage(e)
      logger.warn(`collectAllSources: 采集 ${src.sourceCode} 失败: ${errMsg}`)
      details.push({ sourceCode: src.sourceCode, status, count: 0, error: errMsg })
      await db
        .update(aiFeedSource)
        .set({
          lastFetchAt: new Date(),
          lastFetchStatus: 'error',
          lastFetchCount: 0,
          updatedAt: new Date(),
        })
        .where(eq(aiFeedSource.id, src.id))
      continue
    }

    // ---- 单源单轮上限:截断异常大潮,避免单轮灌上千条撑表(openai-blog 曾 1170 条) ----
    const maxItems = fetchMaxItemsPerSource()
    if (items.length > maxItems) {
      logger.warn(
        `collectAllSources: 源 ${src.sourceCode} 单轮抓取 ${items.length} 条,超出单轮上限 ${maxItems},已截断为前 ${maxItems} 条(疑似分页/聚合端点异常)`,
        { sourceCode: src.sourceCode, fetched: items.length, truncated: maxItems },
      )
      items = items.slice(0, maxItems)
    } else if (items.length > fetchWarnItemsThreshold()) {
      // 未超上限但明显高于常态(10~100):仅记 warn 提醒核查,不影响数据
      logger.warn(
        `collectAllSources: 源 ${src.sourceCode} 单轮抓取 ${items.length} 条,明显高于常态(10~100),请核查端点`,
        { sourceCode: src.sourceCode, count: items.length },
      )
    }

    // ---- 跨源同名(规范化标题)去重兜底:同标题已存在于其它 source 的条目 → 视为 repost 跳过 ----
    let deduped = 0
    const toInsert: FetchedFeedItem[] = []
    for (const item of items) {
      const norm = normalizeTitleForDedup(item.title)
      const existing = titleIndex.get(norm)
      // 仅拦截"它源已有同标题";同源同名(本批内重复/分页重复)不拦截,交 upsert 幂等
      if (existing && !existing.has(item.sourceCode)) {
        deduped++
        repostBlockedTotal++
        continue
      }
      toInsert.push(item)
      // 把本批标题记入索引,使后续源(或后续批次)命中跨源拦截
      let set = titleIndex.get(norm)
      if (!set) {
        set = new Set()
        titleIndex.set(norm, set)
      }
      set.add(item.sourceCode)
    }
    if (deduped > 0) {
      logger.info(
        `collectAllSources: 源 ${src.sourceCode} 拦截跨源同题 repost ${deduped} 条(规范化标题去重,不入库)`,
        { sourceCode: src.sourceCode, blocked: deduped },
      )
    }
    items = toInsert

    // 幂等 upsert：已存在的 (sourceCode, platformItemId) 更新 lastSeenAt/currentHot/currentRank
    // P2 修复(2026-08-06):原逐条 insert 循环,单源几十条 hot 条目会产生几十次往返查询。
    // 改为一次性批量 upsert(insert().values([...]) + onConflictDoUpdate 引用 excluded),
    // 每源 1 次 SQL 提交,与 id-mapping-queries.ts 的 bulkCreateMappings 同款模式。
    if (items.length > 0) {
      await db
        .insert(aiFeedHotItem)
        .values(
          items.map((item) => ({
            sourceCode: item.sourceCode,
            platformItemId: item.platformItemId,
            title: item.title,
            summary: item.summary ?? null,
            url: item.url ?? null,
            coverUrl: item.coverUrl ?? null,
            author: item.author ?? null,
            currentRank: item.currentRank ?? null,
            currentHot: item.currentHot ?? null,
            publishTime: item.publishTime ?? null,
            lastSeenAt: new Date(),
          })),
        )
        .onConflictDoUpdate({
          target: [aiFeedHotItem.sourceCode, aiFeedHotItem.platformItemId],
          set: {
            title: sql`excluded.title`,
            summary: sql`excluded.summary`,
            url: sql`excluded.url`,
            coverUrl: sql`excluded.cover_url`,
            author: sql`excluded.author`,
            currentRank: sql`excluded.current_rank`,
            currentHot: sql`excluded.current_hot`,
            publishTime: sql`excluded.publish_time`,
            lastSeenAt: new Date(),
            updatedAt: new Date(),
          },
        })
    }

    totalItems += items.length
    details.push({ sourceCode: src.sourceCode, status, count: items.length })

    await db
      .update(aiFeedSource)
      .set({
        lastFetchAt: new Date(),
        lastFetchStatus: status,
        lastFetchCount: items.length,
        updatedAt: new Date(),
      })
      .where(eq(aiFeedSource.id, src.id))
  }

  return validateCollectResult({
    fetchedSources: sources.length,
    totalItems,
    details,
    repostBlocked: repostBlockedTotal,
  } satisfies CollectResult)
}

/**
 * collectAllSources 的出口对返回值过一遍 collectResultSchema(b76-12d 票2):
 * totalItems 与 details[].count 不自洽就在协议入口拒收,不把漂移载荷发给调用方。
 */
function validateCollectResult(result: CollectResult): CollectResult {
  const parsed = collectResultSchema.safeParse(result)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new Error(
      `CollectResult 自洽校验失败:${issue?.path.join('.') ?? '<root>'} ${issue?.message ?? 'unknown'}`,
    )
  }
  return parsed.data
}

// =============================================================================
// 5. LLM 分类摘要（手动触发 / 定时错峰）
// =============================================================================

/**
 * LLM 批量处理的错峰加速配置（环境变量，均带默认值，缺省即可用）。
 *
 * - LLM_BATCH_ENABLED：全局开关，false/off/0 停止一切 LLM 批处理（存量抽干亦停）。
 * - LLM_CATEGORY_BATCH_SIZE：每轮分类(processLlmBatch)批大小（默认 200，原 100）。
 * - LLM_TRANSLATE_BATCH_SIZE：每轮翻译(translateTitles)批大小（默认 100，原 50）。
 * - LLM_DRAIN_MAX_ITERATIONS：存量抽干单次最多轮数（避免一次跑太久卡住 worker）。
 * - LLM_DRAIN_STAGGER_MS：存量抽干轮间错峰睡眠（毫秒），防止连续打爆 LLM 并发/配额。
 */
function readPositiveIntEnv(name: string, def: number): number {
  const raw = env[name]
  if (raw === undefined || raw.trim() === '') return def
  const n = Number.parseInt(raw, 10)
  return Number.isInteger(n) && n > 0 ? n : def
}

function readBoolEnv(name: string, def: boolean): boolean {
  const raw = env[name]
  if (raw === undefined || raw.trim() === '') return def
  return !/^(false|0|off|no|disable|disabled)$/i.test(raw.trim())
}

/**
 * 判断标题是否为「非拉丁文」（含中日韩文字/假名/谚文/全角符号等）。
 * 用于 translateTitles：已是非拉丁系语言(如中文源)时才需要 LLM 翻译成英文；
 * 纯拉丁文(英文/数字/符号)标题直接回填原文，避免为英文标题白耗 LLM 配额并把
 * litellm 并发(limit 8)打爆成 502(实测大量 arxiv/openai 原文标题都在缺 title_en 队列)。
 */
function isLatinTitle(title: string): boolean {
  // 命中任一 CJK 区段/假名/谚文/全角即视为非拉丁文
  return !/[\u3000-\u9fff\uff00-\uffef\u3040-\u30ff\uac00-\ud7af\u3130-\u318f]/.test(title)
}

const llmBatchEnabled = () => readBoolEnv('LLM_BATCH_ENABLED', true)
const llmCategoryBatchSize = () => readPositiveIntEnv('LLM_CATEGORY_BATCH_SIZE', 200)
const llmTranslateBatchSize = () => readPositiveIntEnv('LLM_TRANSLATE_BATCH_SIZE', 100)
// 摘要抽干批大小:ai-feed-drain 每轮补摘要(llm_summary 缺失)的单批上限。
// 2026-09-06 修复:历史 1426 行 llm_summary IS NULL(llm_processed_at 已置而
// 摘要未生成),原抽干只覆盖缺 title_en / 缺分类方向,摘要从未进抽干批次。
const llmSummaryBatchSize = () => readPositiveIntEnv('LLM_SUMMARY_BATCH_SIZE', 100)
const llmDrainStaggerMs = () => readPositiveIntEnv('LLM_DRAIN_STAGGER_MS', 3000)
const llmDrainMaxIterations = () => readPositiveIntEnv('LLM_DRAIN_MAX_ITERATIONS', 5)
// AI 资讯批处理锁定的候选模型(逗号分隔,按序 fallback)。
// 默认档不再写死任何 provider:经 utils/retired-providers.ts 的唯一解析入口取
// (调用方显式 → .env LITELLM_MODEL → 非退役的末位兜底链),退役 provider 恒被守卫跳过。
// 2026-10-26:stepfun 订阅失效(余额 -0.09 CNY)后已被机主永久除名,旧注释里
// 「当前已验证有余额的仅 stepfun」随之失真,不再作为候选依据,故整段重写。
// 并发上限:litellm 并发常在 8 左右,被实时用户请求抢占时批量翻译会 502,
// 故保留多候选可扩展;deepseek/siliconflow/bailian 经实测无余额或 4xx,不引入避免白耗一次请求。
// 环境变量 LLM_FEED_MODEL 可覆盖(逗号分隔,留空用默认)。
const feedModels = (): string[] => {
  const raw = env.LLM_FEED_MODEL
  if (raw && raw.trim() !== '') {
    const picked = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      // 2026-10-26:退役档(stepfun)恒被剔除 —— 运维把 LLM_FEED_MODEL 写成退役档时,
      // 也不能让批量翻译去调一个必然 400 的 provider。
      .filter((m) => !isRetiredModel(m))
    // 全被过滤掉(只填了退役档)⇒ 回落统一解析入口,不许出现"零候选"的空转。
    if (picked.length) return picked
  }
  return [resolveDefaultChatModel()]
}

/**
 * 受控并发执行器：将 items 以固定 concurrency 并行处理，避免一次性把
 * ai-service / litellm 的并发上限(默认 8)打爆导致 502 风暴。
 * - 顺序保证:数组顺序被打乱的 items 会按输入顺序逐条凭据更新,不影响聚合统计。
 * - 任何一个 task 抛错都不中止整体,由调用方决定计为 failed。
 * 默认并发取 LLM_CONCURRENCY 环境变量(<=20),否则 4(低于 litellm 8,留余量)。
 */
async function mapLimit<T>(
  items: T[],
  concurrency: number,
  task: (item: T, index: number) => Promise<void>,
): Promise<void> {
  const c = Math.max(1, Math.min(20, concurrency))
  let cursor = 0
  const workers: Promise<void>[] = []
  for (let w = 0; w < c; w++) {
    workers.push(
      (async () => {
        while (true) {
          const i = cursor++
          if (i >= items.length) break
          const item = items[i]
          if (item === undefined || item === null) continue
          try {
            await task(item, i)
          } catch {
            // 交给调用方判断 failed,这里不抛出以免整批中断
          }
        }
      })(),
    )
  }
  await Promise.all(workers)
}

/** LLM 单 worker 受控并发(每批同时发起的 LLM 请求数)。默认 4,低于 litellm 8 上限。 */
function llmConcurrency(): number {
  const r = readPositiveIntEnv('LLM_CONCURRENCY', 4)
  return Math.min(20, r)
}

const CATEGORY_PROMPT = `你是 AI 资讯分类器。只返回一个类别名,不要任何其他内容(不要解释、不要 HTML、不要 markdown、不要标点)。

类别:
- ai-models:AI 模型发布/升级/评测(GPT/Claude/Gemini/Llama/Qwen 等模型本身)
- ai-products:AI 产品/应用/工具/GitHub 项目/Agent 平台
- industry:行业动态/融资/收购/政策/市场/非 AI 科技新闻
- paper:学术论文/arXiv/研究
- tip:技巧/教程/how-to/最佳实践

规则:
1. 信源 arxiv* → paper
2. 信源 github-trending → ai-products(除非仓库名含 model/llm → ai-models)
3. 非 AI 主题 → industry
4. 模糊 → industry

示例:
信源: arxiv-cs-ai
标题: Attention Is All You Need
paper

信源: github-trending
标题: microsoft/Ontology-Playground
ai-products

信源: hackernews
标题: OpenAI 发布 GPT-5
ai-models

信源: techcrunch-ai
标题: Anthropic 完成 10 亿美元融资
industry

只返回一个类别名。`

/**
 * 手动触发 LLM 分类与摘要批处理。
 *
 * 选取 llmProcessedAt 为空（未处理）的条目，批量更新 llmCategory/llmProcessedAt。
 * 配置 AI_SERVICE_URL 时调用 LLM 服务做分类；未配置或调用失败时回退到关键词规则。
 *
 * SDB-49：本批绝不写 llmSummary —— 该列由 summarizeFeedItems 独占产出。
 * 旧实现用 `item.summary ?? null` 无条件回填，与并发摘要批抢写同一列：
 * 已生成的 LLM 摘要被原文/NULL 覆盖，NULL 又让下一轮重新摘要并重复付费。
 */
export async function processLlmBatch(limit?: number): Promise<LlmBatchResult> {
  // LLM_BATCH_ENABLED 全局开关：false 时静默停用，不调用 LLM 也不改数据。
  if (!llmBatchEnabled()) {
    return { processedItems: 0, failed: 0, details: 'LLM 批处理已禁用（LLM_BATCH_ENABLED=false）' }
  }
  // 未显式传 limit 时使用可配置批大小（默认 200）。
  const batchSize = limit ?? llmCategoryBatchSize()
  const pending = await db
    .select()
    .from(aiFeedHotItem)
    .where(isNull(aiFeedHotItem.llmProcessedAt))
    .orderBy(desc(aiFeedHotItem.lastSeenAt))
    .limit(batchSize)

  // 2026-09-06 加速:由串行改为受控并发(默认 4,低于 litellm 8 上限),避免打爆并发。
  let processed = 0
  let failed = 0
  await mapLimit(pending, llmConcurrency(), async (item) => {
    // 优先调用 LLM 做分类，失败回退到关键词规则
    let category: string
    // 只有 LLM 真正产出可用类别时才计入"已处理"并落 llm_processed_at;
    // 一旦回退到关键词规则(LLM 失败/401/返回垃圾)，保持 llm_processed_at 为 NULL 留待重试，
    // 并计入 failed 供统计(避免"分类失败却被当作成功"的假清空,与 translateTitles 同理)。
    let llmSucceeded = false
    // 把 sourceCode 拼到 content 里,让 LLM 看到信源信息以便正确分类(arxiv→paper 等)
    const llmContent = `信源: ${item.sourceCode}\n标题: ${item.title}`
    // 不传 max_tokens:部分推理型模型(如已退役的 stepfun 档)reasoning 字段会消耗大量 token
    // (实测 ~760 token),限制 max_tokens=20/200 会导致 reasoning 未完成 content 为空。
    // 不限制时,content 是 markdown 文档(含 "### Classification result: paper" 等),
    // 由 extractCategory 正则提取类别名。
    // temperature=0 确定性输出
    const llmResult = await callLlm(CATEGORY_PROMPT, llmContent, {
      temperature: 0,
    })
    // 后处理:先尝试正则提取(防御 LLM 输出非类别内容,如被 markdown 包裹)
    const extracted = llmResult ? extractCategory(llmResult) : null
    if (extracted) {
      category = extracted
      llmSucceeded = true
    } else if (llmResult && isValidCategory(llmResult)) {
      category = llmResult.toLowerCase()
      llmSucceeded = true
    } else {
      category = inferCategoryByTitle(item.title, item.sourceCode)
    }

    await db
      .update(aiFeedHotItem)
      .set({
        llmCategory: category,
        // 关键词回退时保留 NULL：llm_processed_at 缺失=LLM 尚未真正处理(留待重试)
        llmProcessedAt: llmSucceeded ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(aiFeedHotItem.id, item.id))

    if (llmSucceeded) processed++
    else failed++
  })

  return {
    processedItems: processed,
    failed,
    details: `处理 ${processed} 条(LLM),回退关键词 ${failed} 条（共 ${pending.length} 条待处理）`,
  }
}

const VALID_CATEGORIES = new Set(['ai-models', 'ai-products', 'industry', 'paper', 'tip'])

function isValidCategory(value: string): boolean {
  return VALID_CATEGORIES.has(value.trim().toLowerCase())
}

/**
 * 从 LLM 输出中提取类别名(正则匹配,防御 LLM 输出非类别内容)。
 *
 * 即使 LLM 返回 markdown 包裹(如 "paper" 或 "类别: paper")或被 HTML 包裹,
 * 也能提取到第一个匹配的类别名。匹配不到返回 null。
 */
function extractCategory(llmOutput: string): string | null {
  const match = llmOutput.match(/\b(ai-models|ai-products|industry|paper|tip)\b/i)
  return match?.[1]?.toLowerCase() ?? null
}

/** 基于标题关键词的简单规则分类（LLM 不可用时的降级实现）。与 aihot 6 类对齐(5 类 + 默认)。 */
function inferCategoryByTitle(title: string, sourceCode?: string): string {
  // 信源级判断:arxiv 信源的条目天然是学术论文
  if (sourceCode && sourceCode.startsWith('arxiv')) return 'paper'
  const lower = title.toLowerCase()
  // paper 必须先判断,避免被 ai-models 关键词截胡(很多论文标题含"模型")
  if (/论文|paper|arxiv|research|研究|emnlp|neurips|icml|iclr|cvpr/.test(lower)) return 'paper'
  if (/融资|收购|ipo|funding|acquisition|市场|行业|政策|监管|ipo|上市/.test(lower))
    return 'industry'
  if (/教程|技巧|实践|guide|tutorial|tip|best practice|最佳实践|how-to|入门/.test(lower))
    return 'tip'
  if (
    /产品|应用|上线|product|app|platform|chatgpt|cursor|copilot|agent|智能体|机器人|机器人|平台|workspace|服务/.test(
      lower,
    )
  )
    return 'ai-products'
  // 默认 ai-models:覆盖模型发布/升级/评测,本任务 41 信源中一手厂商博客多数属此类
  if (
    /发布|推出|升级|launch|release|announce|gpt|claude|gemini|llama|mistral|qwen|deepseek|kimi|moonshot|glm|混元|hunyuan|模型|llm|foundation model|vlm|多模态|推理|reasoning/.test(
      lower,
    )
  )
    return 'ai-models'
  return 'ai-models'
}

// =============================================================================
// 6. 标题翻译（手动触发）
// =============================================================================

const TRANSLATE_PROMPT = '将以下中文标题翻译为英文，仅返回翻译结果，不要添加任何解释或引号。'

/**
 * 手动触发标题翻译批处理。
 *
 * 选取 titleEn 为空（未翻译）的条目，批量翻译为英文。
 * 配置 AI_SERVICE_URL 时调用 LLM 做翻译；未配置或调用失败时保持 titleEn 为 NULL
 * 并计入 failed（留待后续重试），不再用中文原标题回填（避免"假翻译"占用存量）。
 */
export async function translateTitles(limit?: number): Promise<LlmBatchResult> {
  // LLM_BATCH_ENABLED 全局开关：false 时静默停用，不清洗也不翻译。
  if (!llmBatchEnabled()) {
    return { processedItems: 0, failed: 0, details: 'LLM 批处理已禁用（LLM_BATCH_ENABLED=false）' }
  }
  // 未显式传 limit 时使用可配置批大小（默认 100）。
  const batchSize = limit ?? llmTranslateBatchSize()
  const pending = await db
    .select()
    .from(aiFeedHotItem)
    .where(isNull(aiFeedHotItem.titleEn))
    .orderBy(desc(aiFeedHotItem.lastSeenAt))
    .limit(batchSize)

  // 2026-09-06 加速:由串行改为受控并发(默认 4,低于 litellm 8 上限)。
  // 串行仅能 ~4-16 条/分钟,而多个并行 drain job 又会把 litellm 并发打爆到
  // limit=8 → 502 风暴 → 成功率 <10%。单 worker 受控并发可在不打爆上限的
  // 前提下把吞吐提到 ~40-80 条/分钟,回退显式锁定单一模型后基本稳定成功。
  let processed = 0
  let failed = 0
  await mapLimit(pending, llmConcurrency(), async (item) => {
    // 调 LLM 翻译；失败/空结果保持 titleEn 为 NULL(留待重试)，不再回填中文原标题
    try {
      // 2026-09-06:原文已是拉丁文(英文源,如 arxiv/openai/apple)的不走 LLM,
      // 直接回填原文作英文标题,避免为英文标题白耗配额并把 litellm 并发打爆成 502。
      if (isLatinTitle(item.title)) {
        await db
          .update(aiFeedHotItem)
          .set({ titleEn: item.title.slice(0, 500), updatedAt: new Date() })
          .where(eq(aiFeedHotItem.id, item.id))
        processed++
        return
      }
      const llmResult = await callLlm(TRANSLATE_PROMPT, item.title)
      if (llmResult && llmResult.trim().length > 0) {
        await db
          .update(aiFeedHotItem)
          .set({
            titleEn: llmResult.slice(0, 500),
            updatedAt: new Date(),
          })
          .where(eq(aiFeedHotItem.id, item.id))
        processed++
      } else {
        // LLM 调用失败/401/stub 或返回空：保留 NULL，计入 failed 供统计
        failed++
      }
    } catch (e) {
      logger.warn(`translateTitles: 翻译 ${item.id} 失败: ${(e as Error).message}`)
      failed++
    }
  })

  return {
    processedItems: processed,
    failed,
    details: `翻译 ${processed} 条,失败 ${failed} 条（共 ${pending.length} 条待翻译）`,
  }
}

// =============================================================================
// 6.2 摘要生成（llm_summary 缺失条目）
// =============================================================================

const SUMMARY_PROMPT = `你是 AI 资讯摘要助手。用不超过 60 字的中文,一句话概括以下资讯的核心要点(保留关键主体、动作与影响)。只返回摘要本身,不要任何解释、不要引号、不要 HTML、不要 markdown。
标题: {TITLE}
正文: {CONTENT}`

/**
 * 手动/抽干触发摘要生成批处理。
 *
 * 选取 llmSummary 为空（缺摘要）的条目批量生成摘要。
 * 背景(2026-09-06):历史 1426 行 llm_summary IS NULL——它们的 llm_processed_at
 * 早已置位(分类已做),processLlmBatch 按 llm_processed_at IS NULL 取数不会重扫,
 * 而旧抽干又只跑分类/翻译两个方向,导致摘要积压长期不清。本函数以
 * llm_summary IS NULL 独立取数,与 llm_processed_at 无关,确保存量摘要被抽干批次覆盖。
 * 生成失败时回退到原文 summary(或标题截断)兜底落库，仍计入 failed 供运维识别 LLM 异常态，
 * 避免摘要列永久空置（多数为原生 RSS 无 description 条目）。
 */
export async function summarizeFeedItems(limit?: number): Promise<LlmBatchResult> {
  // LLM_BATCH_ENABLED 全局开关：false 时静默停用，不清洗也不生成。
  if (!llmBatchEnabled()) {
    return { processedItems: 0, failed: 0, details: 'LLM 批处理已禁用（LLM_BATCH_ENABLED=false）' }
  }
  // 未显式传 limit 时使用可配置批大小（默认 100）。
  const batchSize = limit ?? llmSummaryBatchSize()
  const pending = await db
    .select()
    .from(aiFeedHotItem)
    .where(isNull(aiFeedHotItem.llmSummary))
    .orderBy(desc(aiFeedHotItem.lastSeenAt))
    .limit(batchSize)

  let processed = 0
  let failed = 0
  await mapLimit(pending, llmConcurrency(), async (item) => {
    try {
      // 输入 = 标题(+ 原文正文,若有)。正文缺失时仅标题,用于无 description 的原生 RSS 条目。
      const text = item.summary?.trim()
        ? `${item.title.trim()}\n正文: ${item.summary.trim()}`
        : item.title.trim()
      const llmResult = await callLlm(SUMMARY_PROMPT, text, {
        // 摘要短,限 maxTokens 即可;temperature=0 确定性输出
        maxTokens: 200,
        temperature: 0,
      })
      if (llmResult && llmResult.trim().length > 0) {
        // SDB-49：只在 llmSummary 仍为空时落库，避免覆盖并发批次已写入的摘要
        await db
          .update(aiFeedHotItem)
          .set({ llmSummary: llmResult.trim().slice(0, 2000), updatedAt: new Date() })
          .where(and(eq(aiFeedHotItem.id, item.id), isNull(aiFeedHotItem.llmSummary)))
        processed++
      } else {
        // LLM 失败(401/stub/返回空):回退原文 summary 或标题截断兜底落库,仍计 failed
        const fallback = (item.summary ?? item.title).slice(0, 300)
        if (fallback.trim().length > 0) {
          await db
            .update(aiFeedHotItem)
            .set({ llmSummary: fallback.trim(), updatedAt: new Date() })
            .where(and(eq(aiFeedHotItem.id, item.id), isNull(aiFeedHotItem.llmSummary)))
        }
        failed++
      }
    } catch (e) {
      logger.warn(`summarizeFeedItems: 摘要 ${item.id} 失败: ${(e as Error).message}`)
      failed++
    }
  })

  return {
    processedItems: processed,
    failed,
    details: `生成摘要 ${processed} 条,失败 ${failed} 条（共 ${pending.length} 条待摘要）`,
  }
}

// =============================================================================
// 6.5 存量 LLM 积压抽干（错峰加速）
// =============================================================================

interface DrainLlmBacklogResult {
  llmProcessed: number
  translated: number
  /** 本轮 LLM 分类失败(回退关键词)条数 */
  classifiedFailed: number
  /** 本轮翻译失败条数 */
  translateFailed: number
  iterations: number
  llmBacklogCleared: boolean
  translateBacklogCleared: boolean
  /** 结束后缺 LLM 分类(no_llm)的剩余条数 */
  remainingNoLlm: number
  /** 结束后缺英文标题(no_en)的剩余条数 */
  remainingNoEn: number
  /** 异常态:存在积压但本轮 0 分类且 0 翻译(LLM down/401/stub 静默返 0),提前退出 */
  zeroProgress: boolean
  /** 本轮生成的摘要条数(llm_summary 缺失方向)。2026-09-06 起纳入抽干。 */
  summarized?: number
  /** 本轮摘要生成失败(LLM 失败回退原文/标题)条数 */
  summaryFailed?: number
  /** 摘要方向是否已抽干 */
  summaryBacklogCleared?: boolean
  /** 结束后缺摘要(llm_summary 为空)的剩余条数 */
  remainingNoSummary?: number
}

/**
 * 存量 LLM 积压抽干（错峰加速）。
 *
 * 持续以「多轮小批量 + 轮间 sleep」的方式抽干缺英文标题/缺分类/缺摘要的存量条目：
 * - 每轮并行跑一次 processLlmBatch（缺分类）、translateTitles（缺英文标题）与
 *   summarizeFeedItems（缺摘要,2026-09-06 起纳入）
 * - 轮间 sleep LLM_DRAIN_STAGGER_MS，避免一次性把 LLM 并发/配额打爆
 * - 每轮后统计剩余积压，三个方向都抽干即提前结束
 * - 某轮三个方向都零进展（LLM 连续失败/401 静默返 0）时提前退出并标记 zeroProgress，
 *   避免空转；本轮处理子数、失败数、剩余积压与运行时间一并写入结构化日志供运维观测
 * - 受 LLM_BATCH_ENABLED 总开关控制
 *
 * 由 scheduler 的 ai-feed-drain job（错峰时刻）周期调用；批大小/轮数/错峰间隔
 * 均可通过环境变量覆盖。
 */
export async function drainLlmBacklog(): Promise<DrainLlmBacklogResult> {
  const startedAt = new Date()

  if (!llmBatchEnabled()) {
    return {
      llmProcessed: 0,
      translated: 0,
      classifiedFailed: 0,
      translateFailed: 0,
      iterations: 0,
      llmBacklogCleared: true,
      translateBacklogCleared: true,
      remainingNoLlm: 0,
      remainingNoEn: 0,
      zeroProgress: false,
      summarized: 0,
      summaryFailed: 0,
      summaryBacklogCleared: true,
      remainingNoSummary: 0,
    }
  }

  const maxIterations = llmDrainMaxIterations()
  const staggerMs = llmDrainStaggerMs()

  let llmProcessed = 0
  let translated = 0
  let classifiedFailed = 0
  let translateFailed = 0
  let summarized = 0
  let summaryFailed = 0
  let llmBacklogCleared = false
  let translateBacklogCleared = false
  let summaryBacklogCleared = false
  let iterations = 0
  let zeroProgress = false
  let llmLeft = 0
  let transLeft = 0
  let summaryLeft = 0

  for (let round = 1; round <= maxIterations; round++) {
    iterations = round
    const [catRes, transRes, sumRes] = await Promise.all([
      processLlmBatch(),
      translateTitles(),
      summarizeFeedItems(),
    ])
    llmProcessed += catRes.processedItems
    translated += transRes.processedItems
    classifiedFailed += catRes.failed
    translateFailed += transRes.failed
    summarized += sumRes.processedItems
    summaryFailed += sumRes.failed

    const backlog = await countBacklog()
    llmLeft = backlog.llmLeft
    transLeft = backlog.transLeft
    summaryLeft = backlog.summaryLeft
    llmBacklogCleared = llmLeft === 0
    translateBacklogCleared = transLeft === 0
    summaryBacklogCleared = summaryLeft === 0

    // 三个方向都抽干，提前结束
    if (llmBacklogCleared && translateBacklogCleared && summaryBacklogCleared) break
    // 有积压但本轮无任何真实进展（LLM 连续失败/401 静默返回 0）→ 提前退出标记零进展
    if (
      catRes.processedItems === 0 &&
      transRes.processedItems === 0 &&
      sumRes.processedItems === 0
    ) {
      zeroProgress = true
      break
    }
    if (iterations >= maxIterations) break
    // 两轮之间错峰睡眠
    await sleep(staggerMs)
  }

  const remainingNoLlm = llmLeft
  const remainingNoEn = transLeft
  const remainingNoSummary = summaryLeft

  const result: DrainLlmBacklogResult = {
    llmProcessed,
    translated,
    classifiedFailed,
    translateFailed,
    iterations,
    llmBacklogCleared,
    translateBacklogCleared,
    remainingNoLlm,
    remainingNoEn,
    zeroProgress,
    summarized,
    summaryFailed,
    summaryBacklogCleared,
    remainingNoSummary,
  }

  // 结构化日志(经 pino 落到 svc-api-nssm.log)：一行完整的 drain 进展，
  // 含运行时间/处理/失败/剩余积压/零进展异常态,供运维在不查库时直接定位。
  logger.info('ai-feed-drain run stats', {
    startedAt: startedAt.toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    llmProcessed,
    translated,
    classifiedFailed,
    translateFailed,
    summarized,
    summaryFailed,
    iterations,
    llmBacklogCleared,
    translateBacklogCleared,
    summaryBacklogCleared,
    remainingNoEn,
    remainingNoLlm,
    remainingNoSummary,
    zeroProgress,
  })

  return result
}

/** 统计缺分类/缺英文标题/缺摘要的剩余积压数量。 */
async function countBacklog(): Promise<{
  llmLeft: number
  transLeft: number
  summaryLeft: number
}> {
  const res = await db.execute(sql`
    SELECT
      (SELECT count(*) FROM ai_feed_hot_item WHERE llm_processed_at IS NULL)::int AS llm_left,
      (SELECT count(*) FROM ai_feed_hot_item WHERE title_en IS NULL)::int AS trans_left,
      (SELECT count(*) FROM ai_feed_hot_item WHERE llm_summary IS NULL)::int AS summary_left
  `)
  const rows = Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? [])
  const row = rows[0] as
    { llm_left?: number; trans_left?: number; summary_left?: number } | undefined
  return {
    llmLeft: row?.llm_left ?? 0,
    transLeft: row?.trans_left ?? 0,
    summaryLeft: row?.summary_left ?? 0,
  }
}

// =============================================================================
// 7. 趋势爆发通知（轮询用）
// =============================================================================

interface TrendNotificationItem {
  id: string
  title: string
  url: string | null
  coverUrl: string | null
  sourceCode: string
  currentHot: number | null
  currentRank: number | null
  trendTag: string | null
  trendGrowthPct: number | null
  lastSeenAt: Date
}

/**
 * 查询近期 trendTag=rising 且 trendGrowthPct >= minGrowth 的条目。
 *
 * 前端每 60 秒轮询一次此端点，有新条目时通过 ElNotification 推送。
 * 替代 socket.io 的轻量实时推送方案（与旧架构 server/app/api/v1/ai_feed/routes.py 一致）。
 */
export async function getTrendNotifications(
  hours: number,
  minGrowth: number,
  limit: number,
): Promise<{ list: TrendNotificationItem[]; total: number }> {
  const since = new Date()
  since.setHours(since.getHours() - hours)

  const list = await db
    .select({
      id: aiFeedHotItem.id,
      title: aiFeedHotItem.title,
      url: aiFeedHotItem.url,
      coverUrl: aiFeedHotItem.coverUrl,
      sourceCode: aiFeedHotItem.sourceCode,
      currentHot: aiFeedHotItem.currentHot,
      currentRank: aiFeedHotItem.currentRank,
      trendTag: aiFeedHotItem.trendTag,
      trendGrowthPct: aiFeedHotItem.trendGrowthPct,
      lastSeenAt: aiFeedHotItem.lastSeenAt,
    })
    .from(aiFeedHotItem)
    .where(
      and(
        eq(aiFeedHotItem.trendTag, 'rising'),
        gte(aiFeedHotItem.trendGrowthPct, minGrowth),
        gte(aiFeedHotItem.lastSeenAt, since),
      ),
    )
    .orderBy(desc(aiFeedHotItem.trendGrowthPct))
    .limit(limit)

  return { list, total: list.length }
}

// =============================================================================
// 8. 图片代理（防盗链）
// =============================================================================

/**
 * 代理图片请求，绕过 Referer 防盗链，返回图片二进制 + Content-Type。
 *
 * 用于前端 <img> 标签的 src，避免 403 Forbidden。
 * 与旧架构 server/app/api/v1/ai_feed/routes.py 的 image_proxy 一致。
 *
 * 安全防护(2026-07-21 安全审计加固):
 * - 拒绝内网 / loopback / link-local / 私有 IP 段(SSRF 防护)
 * - 域名白名单(只允许已知图床域名)
 * - 端口白名单(只允许 80/443)
 * - 响应体大小限制(防止内存耗尽)
 * - Content-Type 白名单(只允许 image/*)
 */
const ALLOWED_IMAGE_HOSTNAMES = new Set([
  'aizhs.top',
  'www.aizhs.top',
  'api.dicebear.com',
  'lh3.googleusercontent.com',
  'avatars.githubusercontent.com',
  'platform-lookaside.fbsbx.com',
  // 第三方资讯源常用图床
  'p3-search.byteimg.com',
  'p1-search.byteimg.com',
  'p6-search.byteimg.com',
  'img.zcool.cn',
  'pic.imgdb.cn',
  'image-cdn.huxiucdn.com',
  'nimg.ws.126.net',
  'img1.doubanio.com',
  'img2.doubanio.com',
  'img3.doubanio.com',
  'wx1.sinaimg.cn',
  'wx2.sinaimg.cn',
  'wx3.sinaimg.cn',
  'wx4.sinaimg.cn',
  'n.sinaimg.cn',
])

/** 私有/内网/loopback/link-local IP 检测(Node 的 net.isIP 解析后判定) */
function isPrivateOrReservedIp(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  // IPv4 字符串直接判定
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    const parts = lower.split('.').map(Number)
    if (parts.length !== 4 || parts.some((p) => p < 0 || p > 255)) return true
    const [a, b] = parts as [number, number, number, number]
    // 0.0.0.0/8
    if (a === 0) return true
    // 10.0.0.0/8
    if (a === 10) return true
    // 127.0.0.0/8 loopback
    if (a === 127) return true
    // 169.254.0.0/16 link-local(含云元数据 169.254.169.254)
    if (a === 169 && b === 254) return true
    // 172.16.0.0/12
    if (a === 172 && b >= 16 && b <= 31) return true
    // 192.168.0.0/16
    if (a === 192 && b === 168) return true
    // 100.64.0.0/10 CGN
    if (a === 100 && b >= 64 && b <= 127) return true
    // 224.0.0.0/4 multicast
    if (a >= 224 && a <= 239) return true
    return false
  }
  // IPv6 简化判定
  if (lower.includes(':')) {
    // ::1 loopback / :: unspecified / fc00::/7 unique-local / fe80::/10 link-local
    if (lower === '::1' || lower === '::') return true
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true
    if (
      lower.startsWith('fe80:') ||
      lower.startsWith('fe8') ||
      lower.startsWith('fe9') ||
      lower.startsWith('fea') ||
      lower.startsWith('feb')
    )
      return true
    return false
  }
  // 主机名形式:localhost + 常见内部域名
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true
  }
  return false
}

const MAX_IMAGE_BYTES = 20 * 1024 * 1024 // 20MB 上限

/**
 * 图片代理放行的 MIME 白名单（2026-10-31 安全强化第 10 批 R10）。
 *
 * 只列位图。**刻意不含 `image/svg+xml`**：SVG 是 XML 文档，可内嵌 `<script>` 与事件处理器，
 * 浏览器对顶层导航的 `image/svg+xml` 会按文档渲染并执行脚本；本代理端点无 CSP 且回
 * `Access-Control-Allow-Origin: *`，一旦放行 SVG 就等于给 api 域开一个同源 XSS 出口。
 * 也不含 `image/*` 通配，防止未来新增的脚本承载型 MIME 自动继承信任。
 */
const RASTER_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/apng',
])

/**
 * 图片代理的 Content-Type 放行判据（导出以便测试直接钉住，避免测试复制一份判据
 * —— AGENTS.md §0.6 单一真相源）。
 *
 * 取 `;` 前的裸 MIME 并小写归一（响应常带 `; charset=utf-8`）。
 */
export function isAllowedProxyImageMime(contentType: string): boolean {
  const bare = (contentType.split(';')[0] ?? '').trim().toLowerCase()
  return RASTER_IMAGE_MIME_TYPES.has(bare)
}

export async function proxyImage(url: string): Promise<{
  buffer: Buffer
  contentType: string
}> {
  if (!/^https?:\/\//i.test(url)) {
    throw new Error('无效的图片 URL')
  }
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('无效的图片 URL')
  }
  // 1) 协议白名单(http/https)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http/https 协议')
  }
  // 2) 端口白名单(默认 80/443 + 显式 80/443)
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80
  if (port !== 80 && port !== 443) {
    throw new Error('仅支持 80/443 端口')
  }
  // 3) 私有/内网 IP 阻断(防 SSRF)
  if (isPrivateOrReservedIp(parsed.hostname)) {
    throw new Error('禁止访问内网/私有 IP')
  }
  // 4) 域名白名单(只放行已知图床;若要支持自定义,需在 ALLOWED_IMAGE_HOSTNAMES 添加)
  const host = parsed.hostname.toLowerCase()
  if (!ALLOWED_IMAGE_HOSTNAMES.has(host) && !host.endsWith('.aizhs.top')) {
    throw new Error('域名不在图片代理白名单中')
  }
  const referer = `${parsed.protocol}//${parsed.host}`
  // G-651:出站公开资产必须走统一出口 fetchPublicAsset(credentials:'omit' +
  // redirect:'error' + 流式字节上限,替代裸 fetch + 整包 arrayBuffer() 无上限读入)。
  // 失败归一只回 stage/reason,业务 message 附 (x-request-id:…) 供与后端日志对账;
  // 调用方(ai-feed 路由)未透传 req id,由出口自动生成,路由 catch 后经
  // toUserFriendlyMessage 对含中文的 message 原样透传,502 语义不变。
  const result = await fetchPublicAsset({
    url,
    maxBytes: MAX_IMAGE_BYTES,
    timeoutMs: FETCH_TIMEOUT_MS,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Referer: referer,
    },
  })
  if (!result.ok) {
    throw new Error(formatPublicAssetFailure(result, '图片获取失败'))
  }
  // 5) Content-Type 白名单 —— 位图白名单，结构性排除矢量/可承载脚本的类型。
  //    2026-10-31 安全强化第 10 批 R10：此前只判 `^image/`，`image/svg+xml` 直接通过。
  //    本路由不设 CSP 且回 `Access-Control-Allow-Origin: *`，浏览器对**顶层导航**收到的
  //    `image/svg+xml` 会当 SVG 文档渲染 ⇒ SVG 内 <script> 以 api.aizhs.top 同源执行
  //    （同源 XSS：可读同源 API 与该域 cookie）。图床防盗链只服务位图，SVG 在本面
  //    没有任何正当用途，故用白名单而非黑名单/而非只靠 CSP 兜底。
  //    取 `;` 前的裸 MIME（响应可能带 charset）。
  if (!isAllowedProxyImageMime(result.contentType)) {
    throw new Error('响应内容不是受支持的图片格式')
  }
  return {
    buffer: Buffer.from(result.bytes),
    contentType: (result.contentType.split(';')[0] ?? '').trim().toLowerCase(),
  }
}

// =============================================================================
// 9. 每日快照生成
// =============================================================================

/**
 * 生成当日 AI 资讯快照（写入 ai_feed_snapshot 表）。
 *
 * 把所有 ai_feed_hot_item 的 (currentHot, currentRank) 写入 ai_feed_snapshot，
 * snapshotDate = 当天（YYYY-MM-DD），(sourceCode + platformItemId + snapshotDate) 三元组唯一，幂等 upsert。
 *
 * computeTrendSignals 依赖快照数据：需要 7/14 天窗口内至少 2 个快照点才能计算趋势。
 * 因此本函数必须在 computeTrendSignals 之前调用（由 ai-feed-process cron 保证顺序）。
 *
 * 只快照有 hot 或 rank 的条目（避免无热度数据条目污染趋势计算）。
 */
/**
 * 快照保留天数(2026-11-18 立)。
 * 消费方只有两处:趋势计算(14 天双窗口)与单条历史曲线(≤14 天),30 天留一倍余量。
 * 此前这张表只增不删 —— 91 天已 233 万行、每天再 +5.3 万,是"跑久必退化"的存储侧根因。
 * 存量按日期逐日收敛(不一次性大删:数百万行一条 DELETE 会撞 30s statement_timeout)。
 */
const SNAPSHOT_RETENTION_DAYS = 30

export async function generateSnapshot(): Promise<{ insertedRows: number }> {
  await db.execute(sql`
    INSERT INTO ai_feed_snapshot (source_code, platform_item_id, item_id, title, rank, hot_value, snapshot_date, captured_at, created_at, updated_at)
    SELECT
      h.source_code,
      h.platform_item_id,
      h.id,
      h.title,
      h.current_rank,
      h.current_hot,
      CURRENT_DATE,
      NOW(),
      NOW(),
      NOW()
    FROM ai_feed_hot_item h
    WHERE h.current_hot IS NOT NULL OR h.current_rank IS NOT NULL
    ON CONFLICT (source_code, platform_item_id, snapshot_date) DO UPDATE
    SET
      rank = EXCLUDED.rank,
      hot_value = EXCLUDED.hot_value,
      title = EXCLUDED.title,
      item_id = EXCLUDED.item_id,
      captured_at = NOW(),
      updated_at = NOW()
  `)
  // drizzle 的 db.execute 返回 RowList(无 rowCount 属性),用 COUNT 查询获取当天快照数
  const countRes = await db.execute(sql`
    SELECT COUNT(*)::int AS cnt
    FROM ai_feed_snapshot
    WHERE snapshot_date = CURRENT_DATE
  `)
  const countRows = Array.isArray(countRes)
    ? countRes
    : ((countRes as { rows?: unknown[] }).rows ?? [])
  const insertedRows = (countRows[0] as { cnt?: number } | undefined)?.cnt ?? 0

  // 保留期收敛(2026-11-18 立):这张表此前只增不删 —— 91 天已 233 万行、每天再 +5.3 万,
  // 是"跑久必退化"的另一半根因(另一半 = computeTrendSignals 曾把近 30 天快照全读进 Node,已改库内聚合)。
  // 按日期逐日删:一次性 DELETE 数百万行会撞 30s statement_timeout;每片约一天的量。
  // 每轮最多处理 400 天(防止异常数据把一轮拖死),清理失败不牵连本次快照。
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - SNAPSHOT_RETENTION_DAYS)
  const cutoffStr = cutoff.toISOString().slice(0, 10)
  let prunedRows = 0
  let prunedDays = 0
  try {
    const staleDates = await db.execute(sql`
      SELECT DISTINCT snapshot_date::text AS d
      FROM ai_feed_snapshot
      WHERE snapshot_date < ${cutoffStr}
      ORDER BY d ASC
      LIMIT 400
    `)
    const dateRows = (
      Array.isArray(staleDates) ? staleDates : ((staleDates as { rows?: unknown[] }).rows ?? [])
    ) as Array<{ d: string }>
    for (const row of dateRows) {
      const cntRes = await db.execute(sql`
        SELECT COUNT(*)::int AS cnt FROM ai_feed_snapshot WHERE snapshot_date = ${row.d}::date
      `)
      const cntRows = (
        Array.isArray(cntRes) ? cntRes : ((cntRes as { rows?: unknown[] }).rows ?? [])
      ) as Array<{ cnt?: number }>
      const dayRows = cntRows[0]?.cnt ?? 0
      if (dayRows > 0) {
        await db.execute(sql`DELETE FROM ai_feed_snapshot WHERE snapshot_date = ${row.d}::date`)
        prunedRows += dayRows
        prunedDays += 1
      }
    }
  } catch (err) {
    logger.warn('ai-feed snapshot prune failed', {
      error: String((err as Error)?.message ?? err).slice(0, 120),
      prunedRows,
      prunedDays,
    })
  }

  logger.info('ai-feed snapshot generated', {
    insertedRows,
    prunedRows,
    prunedDays,
    retentionDays: SNAPSHOT_RETENTION_DAYS,
    snapshotDate: new Date().toISOString().slice(0, 10),
  })
  return { insertedRows }
}

// =============================================================================
// 10. 手动触发趋势信号计算
// =============================================================================

/**
 * 手动触发趋势信号计算（管理员）。
 *
 * 遍历近 30 天有快照的条目，计算 7/14 天窗口的增长率与排名变化，
 * upsert 到 ai_feed_trend_signal 表，并同步 hot_item 的 trendTag（7 天窗口优先）。
 *
 * 与旧架构 server/app/services/ai_feed_service.py 的 compute_trend_signals 对齐。
 */
/** 趋势信号写入的分批大小:每批 300 条 upsert + 让出一次事件循环 */
const TREND_BATCH_SIZE = 300

export async function computeTrendSignals(): Promise<{ processedItems: number }> {
  const windows = [7, 14]
  let count = 0

  for (const windowDays of windows) {
    const since = new Date()
    since.setDate(since.getDate() - windowDays)
    const sinceStr = since.toISOString().slice(0, 10)

    // 单条聚合 SQL:每个 item 只取窗口内的「首次 / 末次」两个点 + 计数。
    // 旧实现把窗口内全部快照读进 Node(一天 5.3 万行,30 天累积百万级),再逐 item 串行
    // upsert(≈15 万次 roundtrip)—— 这正是 api 跑满数小时后 /api/auth/me 卡到 20s 的根因:
    // 长任务持续占用事件循环,堆被百万行快照撑到 2GB+ 后触发 GC 风暴。
    const aggRes = await db.execute(sql`
      SELECT
        item_id,
        count(*)::int AS snapshot_count,
        (array_agg(hot_value ORDER BY snapshot_date ASC))[1] AS first_hot,
        (array_agg(hot_value ORDER BY snapshot_date DESC))[1] AS last_hot,
        (array_agg(rank ORDER BY snapshot_date ASC))[1] AS first_rank,
        (array_agg(rank ORDER BY snapshot_date DESC))[1] AS last_rank,
        (array_agg(source_code ORDER BY snapshot_date DESC))[1] AS source_code,
        (array_agg(platform_item_id ORDER BY snapshot_date DESC))[1] AS platform_item_id
      FROM ai_feed_snapshot
      WHERE snapshot_date >= ${sinceStr} AND item_id IS NOT NULL
      GROUP BY item_id
      HAVING count(*) >= 2
    `)
    const aggRows = (
      Array.isArray(aggRes) ? aggRes : ((aggRes as { rows?: unknown[] }).rows ?? [])
    ) as Array<{
      item_id: string
      snapshot_count: number
      first_hot: string | number | null
      last_hot: string | number | null
      first_rank: number | null
      last_rank: number | null
      source_code: string
      platform_item_id: string
    }>

    const signalValues = aggRows.map((r) => {
      const firstHot = Number(r.first_hot ?? 0)
      const lastHot = Number(r.last_hot ?? 0)
      const growthPct = firstHot > 0 ? ((lastHot - firstHot) / firstHot) * 100 : null
      const rankDelta =
        r.last_rank !== null && r.first_rank !== null ? r.first_rank - r.last_rank : null
      // 趋势判定(2026-11-18 修):原来只认热度增长率。而实测 16 个信源、5.3 万条
      // current_hot 全为 null(见 ai_feed_hot_item 全表探查) ⇒ growthPct 恒 null、
      // trendTag 恒 stable,趋势功能整体空转。现在热度可用时按热度,
      // 不可用时按排名相对上升率(排名值越小越靠前,取正值 = 上升;阈值同为 15%,口径一致)。
      let trendTag = 'stable'
      if (growthPct !== null) {
        if (growthPct >= 15) trendTag = 'rising'
        else if (growthPct <= -15) trendTag = 'cooling'
      } else if (rankDelta !== null && r.first_rank !== null && r.first_rank > 0) {
        const rankChangePct = (rankDelta / r.first_rank) * 100
        if (rankChangePct >= 15) trendTag = 'rising'
        else if (rankChangePct <= -15) trendTag = 'cooling'
      }
      return {
        itemId: r.item_id,
        sourceCode: r.source_code,
        platformItemId: r.platform_item_id,
        windowDays,
        growthPct,
        rankDelta,
        hotThen: firstHot || null,
        emaHot: lastHot || null,
        trendTag,
        snapshotCount: r.snapshot_count,
      }
    })

    for (let offset = 0; offset < signalValues.length; offset += TREND_BATCH_SIZE) {
      const chunk = signalValues.slice(offset, offset + TREND_BATCH_SIZE)
      await db
        .insert(aiFeedTrendSignal)
        .values(chunk)
        .onConflictDoUpdate({
          target: [aiFeedTrendSignal.itemId, aiFeedTrendSignal.windowDays],
          set: {
            growthPct: sql`excluded.growth_pct`,
            rankDelta: sql`excluded.rank_delta`,
            hotThen: sql`excluded.hot_then`,
            emaHot: sql`excluded.ema_hot`,
            trendTag: sql`excluded.trend_tag`,
            snapshotCount: sql`excluded.snapshot_count`,
            updatedAt: new Date(),
          },
        })

      if (windowDays === 7) {
        // 同批一条 UPDATE ... FROM VALUES:旧实现逐条 update(5 万次),是 CPU 与 roundtrip 的双料大户
        const tuples = chunk.map(
          (v) => sql`(${v.itemId}::uuid, ${v.trendTag}::varchar, ${v.growthPct}::real)`,
        )
        await db.execute(sql`
          UPDATE ai_feed_hot_item AS h
          SET trend_tag = v.tag, trend_growth_pct = v.gap, updated_at = NOW()
          FROM (VALUES ${sql.join(tuples, sql`, `)}) AS v(id, tag, gap)
          WHERE h.id = v.id
        `)
      }

      count += chunk.length
      // 让出事件循环:长批任务不许把接口拖到超时
      await new Promise((resolve) => setImmediate(resolve))
    }
  }

  return { processedItems: count }
}

// =============================================================================
// 11. 更新数据源配置
// =============================================================================

export interface UpdateSourcePatch {
  enabled?: boolean
  sortOrder?: number
  fetchIntervalMinutes?: number
  sourceName?: string
  description?: string
  category?: string
  color?: string
  icon?: string
}

/**
 * 更新数据源配置（启用/停用/排序/采集间隔等，管理员）。
 *
 * 与旧架构 server/app/api/v1/ai_feed/routes.py 的 PUT /sources/{source_id} 一致。
 */
export async function updateSource(
  sourceId: string,
  patch: UpdateSourcePatch,
): Promise<AiFeedSource | undefined> {
  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (patch.enabled !== undefined) set.enabled = patch.enabled
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder
  if (patch.fetchIntervalMinutes !== undefined)
    set.fetchIntervalMinutes = patch.fetchIntervalMinutes
  if (patch.sourceName !== undefined) set.sourceName = patch.sourceName
  if (patch.description !== undefined) set.description = patch.description
  if (patch.category !== undefined) set.category = patch.category
  if (patch.color !== undefined) set.color = patch.color
  if (patch.icon !== undefined) set.icon = patch.icon

  const rows = await db
    .update(aiFeedSource)
    .set(set)
    .where(eq(aiFeedSource.id, sourceId))
    .returning()
  return rows[0]
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠