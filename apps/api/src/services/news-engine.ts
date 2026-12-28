// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自有信源雷达（News Engine）服务端：采集、清洗、去重、入库与实时聚簇。
 *
 * 全部主动抓取均为公开 HTTP(S) 直连，零付费、无付费 API Key；
 * 外部推送接口由独立 Token 保护，每次最多 50 条。
 */
import * as cheerio from 'cheerio'
import Parser from 'rss-parser'
import { desc, eq, inArray, sql } from 'drizzle-orm'
import {
  newsCrawlerArticles,
  newsCrawlerSources,
  newsEngineClusterDecisions,
  newsEngineClusterOverrides,
  newsEngineIngestRuns,
  type NewsCrawlerArticle,
  type NewsCrawlerSource,
} from '@ihui/database'
import { db } from '../db/index.js'
import {
  NEWS_ENGINE_SOURCE_TYPES,
  buildNewsEngineClusters,
  buildNewsEngineItems,
  canonicalNewsEngineUrl,
  cleanNewsEngineSummary,
  NEWS_ADAPTIVE_WINDOW_DAYS,
  computeNewsAdaptiveFetchDecision,
  scoreNewsEngineItem,
  stableNewsEngineHash,
  stripNewsEngineHtml,
  type NewsAdaptiveFetchInput,
  type NewsEngineItem,
  type NewsEngineOverview,
  type NewsEngineParticipationMode,
  type NewsEngineRawItem,
  type NewsEngineSource,
  type NewsEngineSourceKind,
  type NewsEngineSourceTier,
} from '@ihui/shared/news'

export interface NewsEngineSourceConfig {
  kind?: NewsEngineSourceKind
  tier?: NewsEngineSourceTier
  participationMode?: NewsEngineParticipationMode
  feedUrl?: string
  itemSelector?: string
  linkSelector?: string
  titleSelector?: string
  summarySelector?: string
  publishedAtSelector?: string
  itemsPath?: string
  titlePaths?: string[]
  urlTemplate?: string
  summaryPaths?: string[]
  publishedAtPath?: string
  externalIdPath?: string
  authorPaths?: string[]
  defaultSummary?: string
  allowUrlPrefixes?: string[]
  denyUrlPrefixes?: string[]
  since?: string
  maxItemsPerFetch?: number
  adaptiveIntervalMinutes?: number
  adaptive?: boolean
  /** 管理员显式指定抓取间隔后置为 true，自动调频跳过该信源、不覆盖人工值。 */
  adaptivePinned?: boolean
}

interface NewsEngineSeedSource {
  name: string
  url: string
  kind: NewsEngineSourceKind
  tier: NewsEngineSourceTier
  participationMode: NewsEngineParticipationMode
  config?: NewsEngineSourceConfig
}

/** 种子信源：公开可达、零付费、覆盖官方一手与中英文行业媒体。 */
const NEWS_ENGINE_SEED_SOURCES: readonly NewsEngineSeedSource[] = [
  {
    name: 'OpenAI News',
    url: 'https://openai.com/news/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Anthropic News',
    url: 'https://www.anthropic.com/news',
    kind: 'web_list',
    tier: 'T1',
    participationMode: 'editorial',
    config: {
      itemSelector: 'article[class]',
      linkSelector: 'a:has(h2), a:has(h3)',
      titleSelector: 'h2, h3',
      summarySelector: 'p[data-component="Body"], p:not(:has(a))',
      publishedAtSelector: 'time',
    },
  },
  {
    name: 'LangChain Blog',
    url: 'https://www.langchain.com/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Google AI Blog',
    url: 'https://blog.google/technology/ai/rss/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Google DeepMind Blog',
    url: 'https://deepmind.google/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Microsoft Research Blog',
    url: 'https://www.microsoft.com/en-us/research/feed/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Google Research Blog',
    url: 'https://research.google/blog/rss/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'NVIDIA Blog',
    url: 'https://blogs.nvidia.com/feed/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'NVIDIA Technical Blog',
    url: 'https://developer.nvidia.com/blog/feed/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'AWS Machine Learning Blog',
    url: 'https://aws.amazon.com/blogs/machine-learning/feed/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Apple Machine Learning Research',
    url: 'https://machinelearning.apple.com/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Qwen Blog',
    url: 'https://qwenlm.github.io/blog/index.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'TensorFlow Blog',
    url: 'https://blog.tensorflow.org/feeds/posts/default',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Ollama Blog',
    url: 'https://ollama.com/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Cloudflare AI',
    url: 'https://blog.cloudflare.com/tag/ai/rss/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Together AI Blog',
    url: 'https://www.together.ai/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'ElevenLabs Blog',
    url: 'https://elevenlabs.io/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'DeepL Blog',
    url: 'https://www.deepl.com/en/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Pinecone Blog',
    url: 'https://www.pinecone.io/rss/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Weaviate Blog',
    url: 'https://weaviate.io/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Meta Engineering ML',
    url: 'https://engineering.fb.com/category/ml-applications/feed/',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'Cursor Changelog',
    url: 'https://cursor.com/changelog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: 'MLflow Blog',
    url: 'https://mlflow.org/blog/rss.xml',
    kind: 'rss',
    tier: 'T1',
    participationMode: 'editorial',
  },
  {
    name: '量子位',
    url: 'https://www.qbitai.com/feed',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: '雷峰网',
    url: 'https://www.leiphone.com/feed',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: 'InfoQ 中文',
    url: 'https://www.infoq.cn/feed',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: 'TechCrunch AI',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: '爱范儿',
    url: 'https://www.ifanr.com/feed',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: '钛媒体',
    url: 'https://www.tmtpost.com/rss.xml',
    kind: 'rss',
    tier: 'T2',
    participationMode: 'editorial',
  },
  {
    name: 'Hacker News AI 讨论',
    url: 'https://hn.algolia.com/api/v1/search_by_date?query=AI&tags=story&hitsPerPage=20',
    kind: 'json_list',
    tier: 'T2',
    participationMode: 'hot_signal',
    config: {
      itemsPath: 'hits',
      titlePaths: ['title'],
      urlTemplate: '{raw:url}',
      summaryPaths: ['story_text'],
      publishedAtPath: 'created_at',
      externalIdPath: 'objectID',
      defaultSummary: 'Hacker News 公开讨论条目，仅作为事件热度信号，不进入精选。',
    },
  },
] as const

const SOURCE_KINDS: NewsEngineSourceKind[] = [
  'rss',
  'web_list',
  'json_list',
  'x_search',
  'mp_account',
  'external',
]

const USER_AGENT =
  'Mozilla/5.0 (compatible; IHUI-NewsEngine/1.0; +https://aizhs.top) AppleWebKit/537.36'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const list = value.filter((item): item is string => typeof item === 'string' && item.length > 0)
  return list.length > 0 ? list : undefined
}

export function parseNewsEngineConfig(raw: unknown): NewsEngineSourceConfig {
  const r = asRecord(raw)
  const config: NewsEngineSourceConfig = {}
  const kind = asString(r.kind)
  if (SOURCE_KINDS.includes(kind as NewsEngineSourceKind)) {
    config.kind = kind as NewsEngineSourceKind
  }
  const tier = asString(r.tier)
  if (tier === 'T1' || tier === 'T1_5' || tier === 'T2') config.tier = tier
  const mode = asString(r.participationMode)
  if (mode === 'editorial' || mode === 'hot_signal' || mode === 'isolated') {
    config.participationMode = mode
  }
  const stringKeys: Array<keyof NewsEngineSourceConfig> = [
    'feedUrl',
    'itemSelector',
    'linkSelector',
    'titleSelector',
    'summarySelector',
    'publishedAtSelector',
    'itemsPath',
    'urlTemplate',
    'publishedAtPath',
    'externalIdPath',
    'defaultSummary',
    'since',
  ]
  for (const key of stringKeys) {
    const value = asString(r[key])
    if (value) (config as Record<string, unknown>)[key] = value
  }
  config.titlePaths = asStringArray(r.titlePaths)
  config.summaryPaths = asStringArray(r.summaryPaths)
  config.authorPaths = asStringArray(r.authorPaths)
  config.allowUrlPrefixes = asStringArray(r.allowUrlPrefixes)
  config.denyUrlPrefixes = asStringArray(r.denyUrlPrefixes)
  const maxItems = typeof r.maxItemsPerFetch === 'number' && Number.isFinite(r.maxItemsPerFetch)
    ? Math.max(1, Math.min(200, Math.floor(r.maxItemsPerFetch)))
    : undefined
  if (maxItems !== undefined) config.maxItemsPerFetch = maxItems
  const interval = typeof r.adaptiveIntervalMinutes === 'number' && Number.isFinite(r.adaptiveIntervalMinutes)
    ? Math.max(5, Math.min(720, Math.floor(r.adaptiveIntervalMinutes)))
    : undefined
  if (interval !== undefined) config.adaptiveIntervalMinutes = interval
  if (typeof r.adaptive === 'boolean') config.adaptive = r.adaptive
  if (typeof r.adaptivePinned === 'boolean') config.adaptivePinned = r.adaptivePinned
  return config
}

function resolveKind(row: NewsCrawlerSource, config: NewsEngineSourceConfig): NewsEngineSourceKind {
  if (config.kind) return config.kind
  return SOURCE_KINDS.includes(row.sourceType as NewsEngineSourceKind)
    ? (row.sourceType as NewsEngineSourceKind)
    : 'external'
}

function resolveParticipationMode(
  kind: NewsEngineSourceKind,
  config: NewsEngineSourceConfig,
): NewsEngineParticipationMode {
  if (config.participationMode) return config.participationMode
  return kind === 'x_search' ? 'hot_signal' : 'editorial'
}

function resolveTier(config: NewsEngineSourceConfig): NewsEngineSourceTier {
  return config.tier ?? 'T2'
}

export function isPublicHttpUrl(raw: string): URL | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!host) return null
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return null
  if (host.includes(':')) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:127.') ||
      host.startsWith('::ffff:10.')
    ) {
      return null
    }
  }
  if (
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^0\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return null
  }
  return url
}

function assertAllowedArticleUrl(raw: string, config: NewsEngineSourceConfig): string | null {
  const url = isPublicHttpUrl(raw)
  if (!url) return null
  const href = url.toString()
  if (config.denyUrlPrefixes?.some((prefix) => href.startsWith(prefix))) return null
  if (config.allowUrlPrefixes?.length) {
    if (!config.allowUrlPrefixes.some((prefix) => href.startsWith(prefix))) return null
  }
  return href
}

async function fetchText(rawUrl: string, timeoutMs = 12_000): Promise<string> {
  const target = isPublicHttpUrl(rawUrl)
  if (!target) throw new Error('目标地址不是公网 HTTP(S) URL')
  const res = await fetch(target, {
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': USER_AGENT,
      Accept:
        'application/rss+xml, application/atom+xml, application/xml, application/json, text/html;q=0.9, */*;q=0.8',
    },
  })
  if (res.url && !isPublicHttpUrl(res.url)) throw new Error('重定向目标不是公网地址')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const text = await res.text()
  if (text.length > 4_000_000) throw new Error('响应内容过大，已拒绝解析')
  return text
}

function parseDate(raw: string | null | undefined): Date | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const ms = Date.parse(trimmed)
  if (Number.isFinite(ms)) return new Date(ms)
  const cn = trimmed.match(/(\d{4})[-年/](\d{1,2})[-月/](\d{1,2})日?(?:\s+(\d{1,2}):(\d{2}))?/)
  if (cn) {
    const d = new Date(
      Date.UTC(
        Number(cn[1]),
        Number(cn[2]) - 1,
        Number(cn[3]),
        Number(cn[4] ?? 9),
        Number(cn[5] ?? 0),
      ),
    )
    if (Number.isFinite(d.getTime())) return d
  }
  return null
}

interface NormalizedCrawledItem {
  title: string
  summary: string
  url: string
  author: string | null
  publishedAt: Date | null
  externalId: string | null
  backfill?: boolean
}

function rssParser(): Parser {
  return new Parser({
    customFields: {
      item: [
        ['content:encoded', 'contentEncoded'],
        ['dc:creator', 'dcCreator'],
        ['media:content', 'mediaContent'],
      ],
    },
  })
}

async function fetchRssItems(
  source: NewsCrawlerSource,
  config: NewsEngineSourceConfig,
): Promise<NormalizedCrawledItem[]> {
  const xml = await fetchText(config.feedUrl || source.url)
  if (!/<(?:rss|feed|rdf:RDF)[\s>]/i.test(xml)) {
    throw new Error('返回内容不是 RSS / Atom 订阅源（可能是网页或反爬页面）')
  }
  const sanitizedXml = xml.replace(/&(?!(?:#\d+|#x[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);)/g, '&amp;')
  const parser = rssParser() as unknown as {
    parseString(xml: string): Promise<{ items?: Array<Record<string, unknown>> }>
  }
  const feed = await parser.parseString(sanitizedXml)
  const feedLink = asString((feed as unknown as Record<string, unknown>).link)
  const baseUrl = feedLink || config.feedUrl || source.url
  const items: NormalizedCrawledItem[] = []
  for (const raw of (feed.items ?? []).slice(0, 40)) {
    const title = stripNewsEngineHtml(asString(raw.title))
    const rawLink = asString(raw.link) || asString(raw.guid) || asString(raw.id)
    if (!title || !rawLink) continue
    let resolved: string
    try {
      resolved = new URL(rawLink, baseUrl).toString()
    } catch {
      continue
    }
    const articleUrl = assertAllowedArticleUrl(resolved, config)
    if (!articleUrl) continue
    const summarySource =
      asString(raw.contentSnippet) ||
      asString(raw.contentEncoded) ||
      asString(raw.content) ||
      asString(raw.summary) ||
      asString(raw.description)
    const publishedRaw =
      asString(raw.isoDate) ||
      asString(raw.pubDate) ||
      asString(raw.published) ||
      asString(raw.updated)
    const author = asString(raw.creator) || asString(raw.dcCreator) || asString(raw.author) || null
    items.push({
      title: title.slice(0, 500),
      summary: cleanNewsEngineSummary(summarySource).slice(0, 1200),
      url: articleUrl,
      author: author ? author.slice(0, 200) : null,
      publishedAt: parseDate(publishedRaw),
      externalId: asString(raw.guid) || asString(raw.id) || null,
    })
  }
  return items
}

async function fetchWebListItems(
  source: NewsCrawlerSource,
  config: NewsEngineSourceConfig,
): Promise<NormalizedCrawledItem[]> {
  const html = await fetchText(source.url)
  const $ = cheerio.load(html)
  const nodes = config.itemSelector ? $(config.itemSelector).toArray() : $('article, li').toArray()
  const baseUrl = config.feedUrl || source.url
  const items: NormalizedCrawledItem[] = []
  const seen = new Set<string>()

  for (const node of nodes) {
    const $node = $(node)
    const linkEl = config.linkSelector
      ? $node.find(config.linkSelector).first()
      : $node.find('a').first()
    const href = (linkEl.attr('href') ?? (($node.is('a') && $node.attr('href')) || '')).trim()
    if (!href) continue
    let resolved: string
    try {
      resolved = new URL(href, baseUrl).toString()
    } catch {
      continue
    }
    const articleUrl = assertAllowedArticleUrl(resolved, config)
    if (!articleUrl) continue
    const titleEl = config.titleSelector ? $node.find(config.titleSelector).first() : linkEl
    const title = stripNewsEngineHtml(titleEl.text() || linkEl.text())
    if (!title) continue
    const key = canonicalNewsEngineUrl(articleUrl) || title
    if (seen.has(key)) continue
    seen.add(key)

    const summaryText = config.summarySelector
      ? $node.find(config.summarySelector).first().text()
      : $node.find('p').first().text()
    const timeEl = config.publishedAtSelector
      ? $node.find(config.publishedAtSelector).first()
      : $node.find('time').first()
    const publishedRaw = timeEl.attr('datetime') || timeEl.text() || ''
    const author = stripNewsEngineHtml(
      $node.find('[rel="author"], [class*="author"]').first().text(),
    )

    items.push({
      title: title.slice(0, 500),
      summary: cleanNewsEngineSummary(summaryText || config.defaultSummary || '').slice(0, 1200),
      url: articleUrl,
      author: author ? author.slice(0, 200) : null,
      publishedAt: parseDate(publishedRaw),
      externalId: null,
    })
    if (items.length >= 40) break
  }
  return items
}

function getJsonPath(value: unknown, path: string): unknown {
  if (!path) return undefined
  return path.split('.').reduce<unknown>((current, key) => {
    if (current === null || current === undefined) return undefined
    if (Array.isArray(current)) {
      const index = Number(key)
      return Number.isInteger(index) ? current[index] : undefined
    }
    if (typeof current === 'object') return (current as Record<string, unknown>)[key]
    return undefined
  }, value)
}

function pickJsonString(value: unknown, paths: string[] | undefined): string {
  if (!paths) return ''
  for (const path of paths) {
    const found = getJsonPath(value, path)
    if (typeof found === 'string' && found.trim()) return found.trim()
    if (typeof found === 'number' && Number.isFinite(found)) return String(found)
  }
  return ''
}

function renderUrlTemplate(template: string, value: unknown): string {
  return template.replace(/\{(?:raw:)?([^}]+)\}/g, (_match, path: string) => {
    const found = getJsonPath(value, path.trim())
    if (found === null || found === undefined) return ''
    return typeof found === 'string' ? found : String(found)
  })
}

async function fetchJsonListItems(
  source: NewsCrawlerSource,
  config: NewsEngineSourceConfig,
): Promise<NormalizedCrawledItem[]> {
  const text = await fetchText(source.url)
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('JSON 接口返回内容不是合法 JSON')
  }
  const listRaw = config.itemsPath ? getJsonPath(parsed, config.itemsPath) : parsed
  const list = Array.isArray(listRaw) ? listRaw : []
  const items: NormalizedCrawledItem[] = []
  for (const raw of list.slice(0, 40)) {
    if (!raw || typeof raw !== 'object') continue
    const title = stripNewsEngineHtml(pickJsonString(raw, config.titlePaths ?? ['title']))
    if (!title) continue
    const rawUrl = config.urlTemplate
      ? renderUrlTemplate(config.urlTemplate, raw)
      : pickJsonString(raw, ['url', 'link', 'html_url'])
    if (!rawUrl) continue
    const articleUrl = assertAllowedArticleUrl(rawUrl, config)
    if (!articleUrl) continue
    const summary = stripNewsEngineHtml(
      pickJsonString(raw, config.summaryPaths ?? ['summary', 'description']),
    )
    const publishedRaw = pickJsonString(
      raw,
      config.publishedAtPath ? [config.publishedAtPath] : ['published_at', 'created_at', 'date'],
    )
    const author = stripNewsEngineHtml(
      pickJsonString(raw, config.authorPaths ?? ['author', 'by', 'creator']),
    )
    const externalId = config.externalIdPath ? pickJsonString(raw, [config.externalIdPath]) : ''
    items.push({
      title: title.slice(0, 500),
      summary: (cleanNewsEngineSummary(summary) || config.defaultSummary || '').slice(0, 1200),
      url: articleUrl,
      author: author ? author.slice(0, 200) : null,
      publishedAt: parseDate(publishedRaw),
      externalId: externalId || null,
    })
  }
  return items
}

function rowToPublicSource(row: NewsCrawlerSource, counts: Map<string, number>): NewsEngineSource {
  const config = parseNewsEngineConfig(row.selectorConfig)
  const kind = resolveKind(row, config)
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    kind,
    tier: resolveTier(config),
    participationMode: resolveParticipationMode(kind, config),
    enabled: row.enabled,
    status: row.status,
    lastFetchAt: row.lastFetchAt ? row.lastFetchAt.toISOString() : null,
    lastFetchStatus: row.lastFetchStatus,
    lastFetchCount: row.lastFetchCount ?? 0,
    lastError: row.lastError,
    itemCount: counts.get(row.id) ?? 0,
  }
}

/** 按信源配置抓取并返回待入库条目；供试抓、补抓与正式采集复用同一抓取链路。 */
export async function fetchNewsEngineSourceItems(source: NewsCrawlerSource): Promise<NormalizedCrawledItem[]> {
  const config = parseNewsEngineConfig(source.selectorConfig)
  const kind = resolveKind(source, config)
  let items: NormalizedCrawledItem[]
  if (kind === 'rss') items = await fetchRssItems(source, config)
  else if (kind === 'web_list') items = await fetchWebListItems(source, config)
  else items = await fetchJsonListItems(source, config)
  const sinceMs = config.since ? Date.parse(config.since) : Number.NaN
  let output = Number.isFinite(sinceMs)
    ? items.filter((item) => !item.publishedAt || item.publishedAt.getTime() >= sinceMs)
    : items
  if (config.maxItemsPerFetch) output = output.slice(0, config.maxItemsPerFetch)
  return output
}

/** 兼容旧调用：按近 7 天产出（或单轮新增量回退）计算建议抓取间隔。 */
function computeAdaptiveFetchIntervalMinutes(input: NewsAdaptiveFetchInput): number {
  return computeNewsAdaptiveFetchDecision(input).intervalMinutes
}

/** 依据上次抓取时间与自适应间隔判断当前是否到期。 */
function isNewsEngineSourceDue(source: NewsCrawlerSource, now = new Date()): boolean {
  const config = parseNewsEngineConfig(source.selectorConfig)
  if (config.adaptive === false) return true
  if (!source.lastFetchAt) return true
  const interval = config.adaptiveIntervalMinutes ?? 30
  return now.getTime() - new Date(source.lastFetchAt).getTime() >= interval * 60_000
}

interface NewsAdaptiveRefreshDecision {
  sourceId: string
  sourceName: string
  previousMinutes: number | null
  intervalMinutes: number
  bucket: string
  reason: string
  articles7d: number
  activeDays7d: number
}

interface NewsAdaptiveRefreshSummary {
  updated: number
  unchanged: number
  skipped: number
  decisions: NewsAdaptiveRefreshDecision[]
}

/**
 * 按近 7 天真实产出（优先取发布时间，缺省用入库时间；按北京时间自然日去重）刷新所有可抓取信源的抓取间隔。
 * 管理员显式固定（adaptivePinned）、关闭自适应（adaptive=false）、失败中的信源本轮跳过：
 * 失败间隔由采集失败分支固定 60 分钟，下次成功后恢复自动调频。
 */
async function refreshNewsEngineAdaptiveIntervals(
  now = new Date(),
): Promise<NewsAdaptiveRefreshSummary> {
  const sources = await ensureNewsEngineSeedSources()
  const cutoff = new Date(now.getTime() - NEWS_ADAPTIVE_WINDOW_DAYS * 86_400_000)
  const productionRows = await db
    .select({
      sourceId: newsCrawlerArticles.sourceId,
      articles7d: sql<number>`count(*)::int`,
      activeDays7d: sql<number>`count(distinct (timezone('Asia/Shanghai', coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})))::date)::int`,
    })
    .from(newsCrawlerArticles)
    .where(
      sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) >= ${cutoff.toISOString()} AND coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) <= ${now.toISOString()}`,
    )
    .groupBy(newsCrawlerArticles.sourceId)
  const statsBySource = new Map(
    productionRows.map((row) => [
      row.sourceId,
      { articles7d: Number(row.articles7d) || 0, activeDays7d: Number(row.activeDays7d) || 0 },
    ]),
  )
  const summary: NewsAdaptiveRefreshSummary = {
    updated: 0,
    unchanged: 0,
    skipped: 0,
    decisions: [],
  }
  for (const source of sources) {
    const config = parseNewsEngineConfig(source.selectorConfig)
    const kind = resolveKind(source, config)
    if (
      !source.enabled ||
      (kind !== 'rss' && kind !== 'web_list' && kind !== 'json_list') ||
      config.adaptive === false ||
      config.adaptivePinned === true ||
      source.lastFetchStatus === 'error'
    ) {
      summary.skipped += 1
      continue
    }
    const stats = statsBySource.get(source.id) ?? { articles7d: 0, activeDays7d: 0 }
    const decision = computeNewsAdaptiveFetchDecision({
      kind,
      participationMode: resolveParticipationMode(kind, config),
      articles7d: stats.articles7d,
      activeDays7d: stats.activeDays7d,
    })
    const previousMinutes =
      typeof config.adaptiveIntervalMinutes === 'number' ? config.adaptiveIntervalMinutes : null
    summary.decisions.push({
      sourceId: source.id,
      sourceName: source.name,
      previousMinutes,
      intervalMinutes: decision.intervalMinutes,
      bucket: decision.bucket,
      reason: decision.reason,
      articles7d: stats.articles7d,
      activeDays7d: stats.activeDays7d,
    })
    if (previousMinutes === decision.intervalMinutes) {
      summary.unchanged += 1
      continue
    }
    await db
      .update(newsCrawlerSources)
      .set({
        selectorConfig: {
          ...asRecord(source.selectorConfig),
          adaptiveIntervalMinutes: decision.intervalMinutes,
        },
        updatedAt: new Date(),
      })
      .where(eq(newsCrawlerSources.id, source.id))
    summary.updated += 1
  }
  return summary
}

export async function ensureNewsEngineSeedSources(): Promise<NewsCrawlerSource[]> {
  const existing = await db.select().from(newsCrawlerSources).orderBy(newsCrawlerSources.createdAt)
  const existingNames = new Set(existing.map((row) => row.name))
  const missing = NEWS_ENGINE_SEED_SOURCES.filter((seed) => !existingNames.has(seed.name))
  if (missing.length > 0) {
    await db
      .insert(newsCrawlerSources)
      .values(
        missing.map((seed) => ({
          name: seed.name,
          url: seed.url,
          sourceType: seed.kind,
          scheduleCron: '*/30 * * * *',
          selectorConfig: {
            kind: seed.kind,
            tier: seed.tier,
            participationMode: seed.participationMode,
            ...seed.config,
          },
          status: 'active',
          enabled: true,
        })),
      )
      .onConflictDoNothing()
  }
  return db.select().from(newsCrawlerSources).orderBy(newsCrawlerSources.createdAt)
}

interface IngestSourceResult {
  sourceId: string
  sourceName: string
  status: 'ok' | 'error' | 'skipped'
  fetched: number
  inserted: number
  skipped: number
  error?: string
}

export interface NewsEngineIngestSummary {
  ranAt: string
  sources: number
  fetched: number
  inserted: number
  skipped: number
  failed: number
  results: IngestSourceResult[]
  budgetLimit: number
  budgetExhausted: boolean
  durationMs: number
  trigger: string
}

async function insertCrawledItems(
  source: NewsCrawlerSource,
  items: NormalizedCrawledItem[],
): Promise<{ inserted: number; skipped: number }> {
  const config = parseNewsEngineConfig(source.selectorConfig)
  const kind = resolveKind(source, config)
  const tier = resolveTier(config)
  const participationMode = resolveParticipationMode(kind, config)
  const seenHashes = new Set<string>()
  const prepared: Array<{
    title: string
    summary: string
    url: string
    author: string | null
    publishedAt: Date | null
    dedupeHash: string
    rawPayload: Record<string, unknown>
  }> = []

  let skipped = 0
  for (const item of items) {
    const canonical = canonicalNewsEngineUrl(item.url)
    const hash = stableNewsEngineHash(canonical || item.title)
    if (seenHashes.has(hash)) {
      skipped += 1
      continue
    }
    seenHashes.add(hash)
    const score = scoreNewsEngineItem({
      title: item.title,
      summary: item.summary,
      sourceTier: tier,
      participationMode,
    })
    prepared.push({
      title: item.title,
      summary: item.summary,
      url: item.url.slice(0, 1000),
      author: item.author,
      publishedAt: item.publishedAt,
      dedupeHash: hash,
      rawPayload: {
        engineVersion: 1,
        kind,
        tier,
        participationMode,
        externalId: item.externalId,
        score: score.score,
        selected: score.selected,
        reason: score.reason,
        ...(item.backfill ? { backfill: true } : {}),
      },
    })
  }

  const hashes = prepared.map((item) => item.dedupeHash)
  const existing = hashes.length
    ? await db
        .select({ dedupeHash: newsCrawlerArticles.dedupeHash })
        .from(newsCrawlerArticles)
        .where(inArray(newsCrawlerArticles.dedupeHash, hashes))
    : []
  const existingHashes = new Set(
    existing.map((row) => row.dedupeHash).filter((value): value is string => Boolean(value)),
  )
  const fresh = prepared.filter((item) => {
    if (!existingHashes.has(item.dedupeHash)) return true
    skipped += 1
    return false
  })

  if (fresh.length === 0) return { inserted: 0, skipped }
  const existingForSource = await db
    .select({ id: newsCrawlerArticles.id })
    .from(newsCrawlerArticles)
    .where(eq(newsCrawlerArticles.sourceId, source.id))
    .limit(1)
  const isFirstImportBatch = existingForSource.length === 0
  const inserted = await db
    .insert(newsCrawlerArticles)
    .values(
      fresh.map((item) => ({
        sourceId: source.id,
        title: item.title,
        summary: item.summary,
        originalUrl: item.url,
        author: item.author,
        publishedAt: item.publishedAt,
        tags: [],
        dedupeHash: item.dedupeHash,
        status: 'stored',
        rawPayload: isFirstImportBatch ? { ...item.rawPayload, firstImportBatch: true } : item.rawPayload,
        fetchedAt: new Date(),
      })),
    )
    .onConflictDoNothing()
    .returning({ id: newsCrawlerArticles.id })
  return { inserted: inserted.length, skipped: skipped + (fresh.length - inserted.length) }
}

export async function ingestNewsEngineSource(
  source: NewsCrawlerSource,
  options: { updateAdaptive?: boolean } = {},
): Promise<IngestSourceResult> {
  const config = parseNewsEngineConfig(source.selectorConfig)
  const kind = resolveKind(source, config)
  if (kind === 'external' || kind === 'x_search' || kind === 'mp_account') {
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'skipped',
      fetched: 0,
      inserted: 0,
      skipped: 0,
    }
  }
  try {
    const items = await fetchNewsEngineSourceItems(source)
    const { inserted, skipped } = await insertCrawledItems(source, items)
    await db
      .update(newsCrawlerSources)
      .set({
        lastFetchAt: new Date(),
        lastFetchStatus: 'ok',
        lastFetchCount: items.length,
        lastError: null,
        status: 'active',
        updatedAt: new Date(),
      })
      .where(eq(newsCrawlerSources.id, source.id))
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'ok',
      fetched: items.length,
      inserted,
      skipped,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : '采集失败'
    const adaptiveIntervalMinutes =
      options.updateAdaptive !== false && config.adaptive !== false && config.adaptivePinned !== true
        ? computeAdaptiveFetchIntervalMinutes({
            kind,
            participationMode: resolveParticipationMode(kind, config),
            inserted: 0,
            fetchFailed: true,
          })
        : undefined
    await db
      .update(newsCrawlerSources)
      .set({
        lastFetchAt: new Date(),
        lastFetchStatus: 'error',
        lastFetchCount: 0,
        lastError: message.trim().slice(0, 500),
        status: 'error',
        updatedAt: new Date(),
        ...(adaptiveIntervalMinutes !== undefined
          ? { selectorConfig: { ...asRecord(source.selectorConfig), adaptiveIntervalMinutes } }
          : {}),
      })
      .where(eq(newsCrawlerSources.id, source.id))
    return {
      sourceId: source.id,
      sourceName: source.name,
      status: 'error',
      fetched: 0,
      inserted: 0,
      skipped: 0,
      error: message,
    }
  }
}

export async function runNewsEngineIngest(
  options: {
    sourceNames?: string[]
    concurrency?: number
    force?: boolean
    budgetLimit?: number
    trigger?: string
  } = {},
): Promise<NewsEngineIngestSummary> {
  const startedAt = Date.now()
  const now = new Date()
  await ensureNewsEngineSeedSources()
  await refreshNewsEngineAdaptiveIntervals(now)
  const allSources = await ensureNewsEngineSeedSources()
  const nameFilter = options.sourceNames?.length ? new Set(options.sourceNames) : null
  // 只主动抓取 rss / web_list / json_list 三类可抓取信源;external(外部推送)、
  // x_search、mp_account 由各自通道写入,不能被定时采集当成"失败源"反复计错。
  const targets = allSources.filter((source) => {
    if (!source.enabled) return false
    if (nameFilter && !nameFilter.has(source.name)) return false
    const kind = resolveKind(source, parseNewsEngineConfig(source.selectorConfig))
    if (kind !== 'rss' && kind !== 'web_list' && kind !== 'json_list') return false
    return options.force === true || isNewsEngineSourceDue(source, now)
  })
  const envBudget = Number(process.env.NEWS_ENGINE_INGEST_BUDGET ?? 400)
  const budgetLimit = Math.max(0, Math.min(5000, Math.floor(options.budgetLimit ?? (Number.isFinite(envBudget) ? envBudget : 400))))
  const concurrency = Math.max(1, Math.min(6, options.concurrency ?? 4))
  const results: IngestSourceResult[] = []
  let cursor = 0
  let insertedTotal = 0
  let budgetExhausted = false

  async function worker(): Promise<void> {
    while (cursor < targets.length) {
      if (budgetLimit > 0 && insertedTotal >= budgetLimit) {
        budgetExhausted = true
        break
      }
      const current = targets[cursor]
      cursor += 1
      if (!current) continue
      const result = await ingestNewsEngineSource(current)
      insertedTotal += result.inserted
      results.push(result)
      if (budgetLimit > 0 && insertedTotal >= budgetLimit && cursor < targets.length) {
        budgetExhausted = true
        break
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()))

  const ranAt = new Date().toISOString()
  const summary: NewsEngineIngestSummary = {
    ranAt,
    sources: results.length,
    fetched: results.reduce((sum, item) => sum + item.fetched, 0),
    inserted: insertedTotal,
    skipped: results.reduce((sum, item) => sum + item.skipped, 0),
    failed: results.filter((item) => item.status === 'error').length,
    results,
    budgetLimit,
    budgetExhausted,
    durationMs: Date.now() - startedAt,
    trigger: options.trigger ?? 'scheduler',
  }
  try {
    await db.insert(newsEngineIngestRuns).values({
      trigger: summary.trigger,
      sources: summary.sources,
      fetched: summary.fetched,
      inserted: summary.inserted,
      skipped: summary.skipped,
      failed: summary.failed,
      durationMs: summary.durationMs,
      budgetLimit: summary.budgetLimit,
      budgetExhausted: summary.budgetExhausted,
      summary: {
        ranAt,
        errors: results.filter((item) => item.error).map((item) => ({ source: item.sourceName, error: item.error })),
      },
    })
  } catch {
    /* 运行留痕失败不影响采集结果 */
  }
  return summary
}

export interface ExternalNewsIngestItem {
  title: string
  url: string
  summary?: string
  publishedAt?: string
  author?: string
  externalId?: string
  /** 历史回灌标记；兼容 raw._aihot.backfill 写法。 */
  backfill?: boolean
  raw?: unknown
}

interface ExternalNewsIngestResult {
  sourceId: string
  sourceName: string
  received: number
  inserted: number
  skipped: number
  backfill: number
}

export class ExternalNewsIngestError extends Error {
  statusCode: number

  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'ExternalNewsIngestError'
    this.statusCode = statusCode
  }
}

export async function ingestExternalNewsItems(input: {
  sourceName: string
  items: ExternalNewsIngestItem[]
  tier?: NewsEngineSourceTier
  participationMode?: NewsEngineParticipationMode
}): Promise<ExternalNewsIngestResult> {
  const sourceName = input.sourceName.trim().slice(0, 200)
  if (!sourceName) throw new ExternalNewsIngestError('sourceName 不能为空')
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ExternalNewsIngestError('items 不能为空')
  }
  if (input.items.length > 50) throw new ExternalNewsIngestError('每次最多推送 50 条', 413)

  const rows = await db
    .select()
    .from(newsCrawlerSources)
    .where(eq(newsCrawlerSources.name, sourceName))
    .limit(1)
  let source = rows[0]
  if (!source) {
    const inserted = await db
      .insert(newsCrawlerSources)
      .values({
        name: sourceName,
        url: 'push://external',
        sourceType: 'external',
        scheduleCron: 'manual',
        selectorConfig: {
          kind: 'external',
          tier: input.tier ?? 'T2',
          // 与 AIHOT 外部推送一致：新建外部信源默认不进公开页面，由管理员改为 editorial 后才公开。
          participationMode: input.participationMode ?? 'isolated',
        },
        status: 'active',
        enabled: true,
      })
      .returning()
    source = inserted[0]
  }
  if (!source) throw new ExternalNewsIngestError('外部信源创建失败', 500)
  if (!source.enabled || source.status === 'disabled') {
    throw new ExternalNewsIngestError('信源已暂停，恢复后才能继续推送', 409)
  }

  const normalized: NormalizedCrawledItem[] = []
  let backfill = 0
  for (const raw of input.items) {
    const item = asRecord(raw)
    const title = stripNewsEngineHtml(asString(item.title)).slice(0, 500)
    const rawUrl = asString(item.url)
    if (!title || !rawUrl) continue
    const url = assertAllowedArticleUrl(rawUrl, {})
    if (!url) continue
    const author = asString(item.author)
    const legacyBackfill = asRecord(asRecord(item.raw)._aihot).backfill === true
    const isBackfill = item.backfill === true || legacyBackfill
    if (isBackfill) backfill += 1
    normalized.push({
      title,
      summary: cleanNewsEngineSummary(asString(item.summary)).slice(0, 1200),
      url,
      author: author ? author.slice(0, 200) : null,
      publishedAt: parseDate(asString(item.publishedAt)),
      externalId: asString(item.externalId) || null,
      backfill: isBackfill,
    })
  }
  const { inserted, skipped } = await insertCrawledItems(source, normalized)
  return {
    sourceId: source.id,
    sourceName: source.name,
    received: input.items.length,
    inserted,
    skipped: skipped + (input.items.length - normalized.length),
    backfill,
  }
}

function rowToRawItem(row: NewsCrawlerArticle, sourceRow: NewsCrawlerSource): NewsEngineRawItem {
  const config = parseNewsEngineConfig(sourceRow.selectorConfig)
  const kind = resolveKind(sourceRow, config)
  const payload = asRecord(row.rawPayload)
  const payloadTier = asString(payload.tier)
  const tier: NewsEngineSourceTier =
    payloadTier === 'T1' || payloadTier === 'T1_5' ? payloadTier : resolveTier(config)
  const payloadMode = asString(payload.participationMode)
  const participationMode: NewsEngineParticipationMode =
    payloadMode === 'hot_signal' || payloadMode === 'isolated'
      ? payloadMode
      : resolveParticipationMode(kind, config)
  const pipeline = asRecord(payload.pipeline)
  const writing = asRecord(pipeline.writing)
  const factCheck = asRecord(pipeline.factCheck)
  const pipelineTitle = asString(writing.title)
  const pipelineSummary = asString(writing.summary)
  const pipelineUsable =
    pipelineTitle.length > 0 && pipelineSummary.length > 0 && factCheck.passed !== false
  const pipelineTags = Array.isArray(writing.tags)
    ? writing.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    : []
  return {
    id: row.id,
    sourceId: sourceRow.id,
    sourceName: sourceRow.name,
    sourceKind: kind,
    sourceTier: tier,
    participationMode,
    title: pipelineUsable ? pipelineTitle : row.title,
    summary: pipelineUsable ? pipelineSummary : (row.summary ?? ''),
    url: row.originalUrl,
    author: row.author,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    fetchedAt: row.fetchedAt.toISOString(),
    scoreOverride: typeof payload.score === 'number' ? payload.score : undefined,
    selectedOverride: typeof payload.selected === 'boolean' ? payload.selected : undefined,
    scoreReasonOverride: asString(payload.reason) || undefined,
    keywordsOverride: pipelineTags.length > 0 ? pipelineTags : undefined,
  }
}

export async function getNewsEngineOverview(limit = 40): Promise<NewsEngineOverview> {
  const sourceRows = await db
    .select()
    .from(newsCrawlerSources)
    .orderBy(newsCrawlerSources.createdAt)
  const countsRows = await db
    .select({
      sourceId: newsCrawlerArticles.sourceId,
      count: sql<number>`count(*)::int`,
    })
    .from(newsCrawlerArticles)
    .groupBy(newsCrawlerArticles.sourceId)
  const counts = new Map(countsRows.map((row) => [row.sourceId, Number(row.count)]))

  const sourceById = new Map(sourceRows.map((row) => [row.id, row]))
  const articleRows = await db
    .select()
    .from(newsCrawlerArticles)
    .orderBy(
      desc(sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})`),
    )
    .limit(500)

  const rawItems = articleRows
    .map((article) => {
      const source = sourceById.get(article.sourceId)
      if (!source || !source.enabled) return null
      return rowToRawItem(article, source)
    })
    .filter((item): item is NewsEngineRawItem => Boolean(item))
  const allItems = buildNewsEngineItems(rawItems)

  const nowMs = Date.now()
  const FOURTEEN_DAYS = 14 * 24 * 3_600_000
  const SEVEN_DAYS = 7 * 24 * 3_600_000
  const timestampOf = (item: NewsEngineItem): number => {
    const source = item.publishedAt || item.fetchedAt
    const ms = Date.parse(source)
    return Number.isFinite(ms) ? ms : 0
  }
  const recent = allItems
    .filter((item) => {
      const ts = timestampOf(item)
      return ts === 0 || nowMs - ts <= FOURTEEN_DAYS
    })
    .sort((a, b) => timestampOf(b) - timestampOf(a))
  const clusterItems = recent.filter((item) => {
    const ts = timestampOf(item)
    return ts === 0 || nowMs - ts <= SEVEN_DAYS
  })
  const overrideRows = await db.select().from(newsEngineClusterOverrides)
  const decisionRows = await db
    .select()
    .from(newsEngineClusterDecisions)
    .orderBy(desc(newsEngineClusterDecisions.createdAt))
    .limit(3000)
  const overrides: Record<string, { action: 'force_join' | 'force_isolate'; anchorArticleId?: string }> = {}
  for (const row of overrideRows) {
    if (row.action !== 'force_join' && row.action !== 'force_isolate') continue
    overrides[row.articleId] = {
      action: row.action,
      anchorArticleId: row.anchorArticleId ?? undefined,
    }
  }
  const pairDecisions: Record<string, 'same_event' | 'follow_up' | 'unrelated' | 'roundup'> = {}
  for (const row of decisionRows) {
    if (
      row.relation !== 'same_event' &&
      row.relation !== 'follow_up' &&
      row.relation !== 'unrelated' &&
      row.relation !== 'roundup'
    ) {
      continue
    }
    pairDecisions[row.pairKey] = row.relation
  }
  const allClusters = buildNewsEngineClusters(clusterItems, {
    now: nowMs,
    overrides,
    pairDecisions,
  })
  const clusters = allClusters.slice(0, 20)
  const latest = recent
    .filter((item) => item.participationMode === 'editorial')
    .slice(0, Math.max(1, Math.min(200, limit)))

  const lastFetchedAt =
    sourceRows
      .map((row) => (row.lastFetchAt ? row.lastFetchAt.toISOString() : null))
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null

  const editorial = recent.filter((item) => item.participationMode === 'editorial')
  return {
    generatedAt: new Date(nowMs).toISOString(),
    stats: {
      sources: sourceRows.length,
      enabledSources: sourceRows.filter((row) => row.enabled).length,
      items: recent.length,
      editorialItems: editorial.length,
      selectedItems: editorial.filter((item) => item.selected).length,
      clusters: allClusters.length,
      lastFetchedAt,
    },
    clusters,
    latest,
    sources: sourceRows.map((row) => rowToPublicSource(row, counts)),
    sourceTypes: NEWS_ENGINE_SOURCE_TYPES,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
