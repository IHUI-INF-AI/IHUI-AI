// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯订阅中心共享模型（跨端唯一真相源，2026-12-20 立）。
 *
 * 契约与 `GET /api/news/feeds` 返回的订阅目录一一对应；Web / RN 只消费这一份归一结果，
 * 不再各自解析原始 JSON 或硬编码主题分组。
 */
import { NEWS_TOPIC_GROUPS } from './topics'

export type NewsFeedFormat = 'atom' | 'rss' | 'json'

export interface NewsFeedLink {
  path: string
  url: string
  contentType: string
}

export interface NewsFeedStreamDescriptor {
  id: string
  label: string
  description: string
  kind: 'articles' | 'reports'
  cadence: string
  limit: { default: number; max: number }
  atom: NewsFeedLink
  rss: NewsFeedLink
  json: NewsFeedLink
}

export interface NewsFeedTopicDescriptor {
  slug: string
  label: string
  group: string
  atom: NewsFeedLink
  rss: NewsFeedLink
  json: NewsFeedLink
}

export interface NewsFeedChannelDescriptor {
  id: string
  label: string
  caption: string
  atom: NewsFeedLink
  rss: NewsFeedLink
  json: NewsFeedLink
  full: {
    atom: NewsFeedLink
    rss: NewsFeedLink
    json: NewsFeedLink
  }
}

export interface NewsFeedsOpmlDescriptor {
  path: string
  url: string
  contentType: string
  defaultFormat: NewsFeedFormat
  formats: NewsFeedFormat[]
  streamCount: number
  channelCount: number
  topicCount: number
  outlineCount: number
  description: string
}

export interface NewsFeedsDirectory {
  type: 'feeds'
  apiVersion: string
  auth: { anonymous: boolean; readOnly: boolean; apiKeyRequired: boolean }
  cache: { etag: boolean; notModifiedStatus: number; cacheControl: string }
  formats: Array<{
    id: NewsFeedFormat
    label: string
    extension: 'xml' | 'rss' | 'json'
    contentType: string
  }>
  streamCount: number
  channelCount: number
  topicCount: number
  streams: NewsFeedStreamDescriptor[]
  channels: { count: number; description: string; items: NewsFeedChannelDescriptor[] }
  topics: { count: number; description: string; items: NewsFeedTopicDescriptor[] }
  opml: NewsFeedsOpmlDescriptor
  legacyFeed: { path: string; url: string; format: 'atom'; description: string }
  discovery: {
    directoryUrl: string
    markdownUrl: string
    opmlUrl: string
    guideUrl: string
    openApiUrl: string
    mcpUrl: string
  }
}

export const NEWS_FEED_FORMAT_OPTIONS: readonly {
  id: NewsFeedFormat
  label: string
  shortLabel: string
}[] = [
  { id: 'atom', label: 'Atom 1.0', shortLabel: 'Atom' },
  { id: 'rss', label: 'RSS 2.0', shortLabel: 'RSS' },
  { id: 'json', label: 'JSON Feed 1.1', shortLabel: 'JSON' },
]

export function newsFeedFormatLabel(format: NewsFeedFormat): string {
  return NEWS_FEED_FORMAT_OPTIONS.find((item) => item.id === format)?.label ?? 'Atom 1.0'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeLink(raw: unknown, fallbackPath: string): NewsFeedLink {
  const source = isRecord(raw) ? raw : {}
  return {
    path: text(source.path, fallbackPath),
    url: text(source.url),
    contentType: text(source.contentType),
  }
}

function isFormat(value: unknown): value is NewsFeedFormat {
  return value === 'atom' || value === 'rss' || value === 'json'
}

/** 把 `/api/news/feeds` 原始响应归一成类型安全的订阅目录；结构不合法返回 null。 */
export function normalizeNewsFeedsDirectory(raw: unknown): NewsFeedsDirectory | null {
  if (!isRecord(raw) || raw.type !== 'feeds' || !Array.isArray(raw.streams)) return null
  const rawTopics = isRecord(raw.topics) ? raw.topics : null
  const rawTopicItems: unknown[] | null =
    rawTopics && Array.isArray(rawTopics.items) ? rawTopics.items : null
  if (!rawTopics || !rawTopicItems) return null

  const streams: NewsFeedStreamDescriptor[] = raw.streams
    .filter(isRecord)
    .map((item): NewsFeedStreamDescriptor => {
      const id = text(item.id)
      const rawLimit = isRecord(item.limit) ? item.limit : {}
      return {
        id,
        label: text(item.label, id),
        description: text(item.description),
        kind: item.kind === 'reports' ? 'reports' : 'articles',
        cadence: text(item.cadence),
        limit: {
          default: numberOr(rawLimit.default),
          max: numberOr(rawLimit.max),
        },
        atom: normalizeLink(item.atom, `/api/news/feeds/${id}.xml`),
        rss: normalizeLink(item.rss, `/api/news/feeds/${id}.rss`),
        json: normalizeLink(item.json, `/api/news/feeds/${id}.json`),
      }
    })
    .filter((item) => item.id.length > 0)

  const rawChannels = isRecord(raw.channels) ? raw.channels : null
  const rawChannelItems: unknown[] =
    rawChannels && Array.isArray(rawChannels.items) ? rawChannels.items : []
  const channels: NewsFeedChannelDescriptor[] = rawChannelItems
    .filter(isRecord)
    .map((item) => {
      const id = text(item.id)
      const rawFull = isRecord(item.full) ? item.full : {}
      return {
        id,
        label: text(item.label, id),
        caption: text(item.caption),
        atom: normalizeLink(item.atom, `/api/news/feeds/channel/${id}.xml`),
        rss: normalizeLink(item.rss, `/api/news/feeds/channel/${id}.rss`),
        json: normalizeLink(item.json, `/api/news/feeds/channel/${id}.json`),
        full: {
          atom: normalizeLink(rawFull.atom, `/api/news/feeds/channel/${id}/full.xml`),
          rss: normalizeLink(rawFull.rss, `/api/news/feeds/channel/${id}/full.rss`),
          json: normalizeLink(rawFull.json, `/api/news/feeds/channel/${id}/full.json`),
        },
      }
    })
    .filter((item) => item.id.length > 0)

  const topics: NewsFeedTopicDescriptor[] = rawTopicItems
    .filter(isRecord)
    .map((item) => {
      const slug = text(item.slug)
      return {
        slug,
        label: text(item.label, slug),
        group: text(item.group),
        atom: normalizeLink(item.atom, `/api/news/feeds/topic/${slug}.xml`),
        rss: normalizeLink(item.rss, `/api/news/feeds/topic/${slug}.rss`),
        json: normalizeLink(item.json, `/api/news/feeds/topic/${slug}.json`),
      }
    })
    .filter((item) => item.slug.length > 0)

  const rawOpml = isRecord(raw.opml) ? raw.opml : {}
  const rawDiscovery = isRecord(raw.discovery) ? raw.discovery : {}
  const rawAuth = isRecord(raw.auth) ? raw.auth : {}
  const rawCache = isRecord(raw.cache) ? raw.cache : {}
  const rawLegacy = isRecord(raw.legacyFeed) ? raw.legacyFeed : {}
  const formats = Array.isArray(raw.formats)
    ? raw.formats.filter(isRecord).map((item) => {
        const id: NewsFeedFormat = isFormat(item.id) ? item.id : 'atom'
        const extension: 'xml' | 'rss' | 'json' =
          item.extension === 'rss' || item.extension === 'json' ? item.extension : 'xml'
        return {
          id,
          label: text(item.label, newsFeedFormatLabel(id)),
          extension,
          contentType: text(item.contentType),
        }
      })
    : []

  const opmlFormats = Array.isArray(rawOpml.formats)
    ? rawOpml.formats.filter(isFormat)
    : (['atom', 'rss', 'json'] as NewsFeedFormat[])

  return {
    type: 'feeds',
    apiVersion: text(raw.apiVersion),
    auth: {
      anonymous: rawAuth.anonymous !== false,
      readOnly: rawAuth.readOnly !== false,
      apiKeyRequired: rawAuth.apiKeyRequired === true,
    },
    cache: {
      etag: rawCache.etag !== false,
      notModifiedStatus: numberOr(rawCache.notModifiedStatus, 304),
      cacheControl: text(rawCache.cacheControl),
    },
    formats,
    streamCount: numberOr(raw.streamCount, streams.length),
    channelCount: numberOr(raw.channelCount, channels.length),
    topicCount: numberOr(raw.topicCount, topics.length),
    streams,
    channels: {
      count: numberOr(rawChannels?.count, channels.length),
      description: text(rawChannels?.description),
      items: channels,
    },
    topics: {
      count: numberOr(rawTopics.count, topics.length),
      description: text(rawTopics.description),
      items: topics,
    },
    opml: {
      path: text(rawOpml.path, '/api/news/feeds.opml'),
      url: text(rawOpml.url),
      contentType: text(rawOpml.contentType, 'application/xml; charset=utf-8'),
      defaultFormat: isFormat(rawOpml.defaultFormat) ? rawOpml.defaultFormat : 'atom',
      formats: opmlFormats,
      streamCount: numberOr(rawOpml.streamCount, streams.length),
      channelCount: numberOr(rawOpml.channelCount, channels.length),
      topicCount: numberOr(rawOpml.topicCount, topics.length),
      outlineCount: numberOr(rawOpml.outlineCount, streams.length + channels.length * 2 + topics.length),
      description: text(rawOpml.description),
    },
    legacyFeed: {
      path: text(rawLegacy.path, '/api/news/feed.xml'),
      url: text(rawLegacy.url),
      format: 'atom',
      description: text(rawLegacy.description),
    },
    discovery: {
      directoryUrl: text(rawDiscovery.directoryUrl),
      markdownUrl: text(rawDiscovery.markdownUrl),
      opmlUrl: text(rawDiscovery.opmlUrl, text(rawOpml.url)),
      guideUrl: text(rawDiscovery.guideUrl),
      openApiUrl: text(rawDiscovery.openApiUrl),
      mcpUrl: text(rawDiscovery.mcpUrl),
    },
  }
}

/** 取某条流/主题在指定格式下的订阅地址；缺格式时回落到 Atom。 */
export function newsFeedLinkFor(
  entry: { atom: NewsFeedLink; rss: NewsFeedLink; json: NewsFeedLink },
  format: NewsFeedFormat,
): NewsFeedLink {
  const link = entry[format]
  return link && (link.path || link.url) ? link : entry.atom
}

/** OPML 全量包地址：默认格式保持无查询串的规范地址，其余格式追加 `?format=`。 */
export function newsFeedOpmlUrl(directory: NewsFeedsDirectory, format: NewsFeedFormat): string {
  if (format === directory.opml.defaultFormat) return directory.opml.url
  return `${directory.opml.url}?format=${format}`
}

/** OPML 全量包的站内路径（Web 直接用作 href，复制时再按当前 origin 补全）。 */
export function newsFeedOpmlPath(directory: NewsFeedsDirectory, format: NewsFeedFormat): string {
  const base = directory.opml.path || '/api/news/feeds.opml'
  return format === directory.opml.defaultFormat ? base : `${base}?format=${format}`
}

export interface NewsFeedTopicGroup {
  id: string
  label: string
  description: string
  topics: NewsFeedTopicDescriptor[]
}

/** 按官方主题分组与固定顺序整理主题流，支持按名称/slug/分组关键词过滤。 */
export function buildNewsFeedTopicGroups(
  items: readonly NewsFeedTopicDescriptor[],
  query = '',
): NewsFeedTopicGroup[] {
  const keyword = query.trim().toLowerCase()
  const matched = items.filter((item) => {
    if (!keyword) return true
    return (
      item.label.toLowerCase().includes(keyword) ||
      item.slug.toLowerCase().includes(keyword) ||
      item.group.toLowerCase().includes(keyword)
    )
  })
  const knownGroups = new Set(NEWS_TOPIC_GROUPS.map((group) => group.label))
  const groups: NewsFeedTopicGroup[] = NEWS_TOPIC_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    description: group.description,
    topics: matched.filter((item) => item.group === group.label),
  })).filter((group) => group.topics.length > 0)
  const others = matched.filter((item) => !knownGroups.has(item.group))
  if (others.length > 0) {
    groups.push({
      id: 'others',
      label: '其他主题',
      description: '未分组主题流',
      topics: others,
    })
  }
  return groups
}

/** 复制到剪贴板的纯文本：全部订阅流地址清单（按当前格式）。 */
export function buildNewsFeedLinkList(
  directory: NewsFeedsDirectory,
  format: NewsFeedFormat,
): string {
  const lines: string[] = [`IHUI AI 资讯订阅地址（${newsFeedFormatLabel(format)}）`]
  for (const stream of directory.streams) {
    lines.push(`${stream.label}：${newsFeedLinkFor(stream, format).url}`)
  }
  for (const channel of directory.channels.items) {
    lines.push(`${channel.label}：${newsFeedLinkFor(channel, format).url}`)
    lines.push(`${channel.label}（全文）：${newsFeedLinkFor(channel.full, format).url}`)
  }
  for (const topic of directory.topics.items) {
    lines.push(`${topic.group} · ${topic.label}：${newsFeedLinkFor(topic, format).url}`)
  }
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
