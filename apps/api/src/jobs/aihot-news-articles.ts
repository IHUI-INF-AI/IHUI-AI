// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AIHOT 条目镜像到站内 news_articles 表:
// 1) 让 /news 主资讯流直接消费同一批实时内容, 无需额外数据接口;
// 2) 封面图只存远程 og:image 直链(不落本地盘), 抓不到时退回分类默认封面;
// 3) 按标题去重, 多次同步幂等。

import { createHash } from 'node:crypto'
import { Agent, fetch as undiciFetch } from 'undici'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { newsArticles, newsCategories } from '@ihui/database'
import { matchNewsTopics, NEWS_TOPIC_SLUGS } from '@ihui/shared/news'
import { escapeHtml } from '@ihui/shared/utils/escape-html'
import type { AihotItem } from './aihot-news.js'

const COVER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const coverDispatcher = new Agent({ connect: { timeout: 4_000 }, keepAliveTimeout: 30_000 })

const SKIP_COVER_HOSTS = [
  'x.com',
  'twitter.com',
  'mobile.twitter.com',
  't.co',
  'youtube.com',
  'youtu.be',
  'github.com',
  'bilibili.com',
  'douyin.com',
]

const ALLOWED_CATEGORIES = [
  'AI 模型发布',
  'AI 学术前沿',
  'AI 产业动态',
  'AI 安全与治理',
  '政策法规',
  '创业投资',
  '机器人产业',
  '医疗健康',
  '金融科技',
  '教育创新',
  'AI 艺术',
  '科技前沿',
] as const

const KEYWORD_GROUPS: Array<[string, string[]]> = [
  ['政策法规', ['政策', '法规', '法案', '立法', '政府', '白宫', '国会', '欧盟', '监管']],
  ['AI 安全与治理', ['安全', '治理', '隐私', '漏洞', '入侵', '攻击', '越狱', '版权', '诉讼']],
  ['创业投资', ['融资', '投资', '估值', '收购', '并购', 'ipo', '上市', '创业']],
  ['机器人产业', ['机器人', '具身', '人形', '自动驾驶', '智驾']],
  ['医疗健康', ['医疗', '药物', '健康', '生物', '医院', '诊断']],
  ['金融科技', ['金融', '银行', '支付', '证券', '保险', '量化']],
  ['教育创新', ['教育', '学校', '课程', '学生', '教师']],
  ['AI 艺术', ['艺术', '绘画', '音乐', '视频生成', '设计', '图像生成']],
  ['AI 模型发布', ['模型', '发布', '开源', '参数', '推理', '上下文', '权重', '基准', 'benchmark']],
  ['AI 学术前沿', ['论文', '研究', '证明', '算法', '理论']],
]

const RAW_CATEGORY_MAP: Record<string, string> = {
  'ai-models': 'AI 模型发布',
  model: 'AI 模型发布',
  paper: 'AI 学术前沿',
  research: 'AI 学术前沿',
  'ai-products': 'AI 产业动态',
  product: 'AI 产业动态',
  industry: 'AI 产业动态',
  tip: '科技前沿',
  opinion: 'AI 产业动态',
}

export const AIHOT_MARKER = '<!-- data-ihui-news-source="aihot" -->'

function cleanText(value: string | null | undefined, max: number): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

function titleKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .slice(0, 120)
}

export function classifyAihotCategory(item: AihotItem): string {
  const text = `${item.title ?? ''} ${item.summary ?? ''}`.toLowerCase()
  for (const [category, keywords] of KEYWORD_GROUPS) {
    if (keywords.some((k) => text.includes(k))) return category
  }
  const raw = (item.category ?? '').trim().toLowerCase()
  return RAW_CATEGORY_MAP[raw] ?? 'AI 产业动态'
}

/** 与 ai-service/news_ingestor.py 的 _default_cover_filename 保持同一命名算法。 */
export function fallbackAihotCover(category: string): string {
  const safe = category || 'AI 产业动态'
  const digest = createHash('sha1').update(`default:${safe}`, 'utf8').digest('hex').slice(0, 12)
  return `/uploads/news-covers/default-${digest}.jpg`
}

function isAllowedCategory(category: string): boolean {
  return (ALLOWED_CATEGORIES as readonly string[]).includes(category)
}

export async function fetchAihotCover(item: AihotItem): Promise<string | null> {
  const originalUrl = item.links?.original?.trim() || ''
  let host = ''
  if (/^https?:\/\//i.test(originalUrl)) {
    try {
      host = new URL(originalUrl).hostname.toLowerCase()
    } catch {
      host = ''
    }
  }
  const skippedHost = !host || SKIP_COVER_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  if (!skippedHost) {
    const direct = await fetchSourceCover(originalUrl)
    if (direct) return direct
  }
  // 原文站点拒绝抓取/超时的（x.com、部分国内媒体等），使用 AIHOT 自带的 1200×630 分享卡片直链：
  // 该地址由条目 id 确定性生成、无需再抓网页（可避开 EdgeOne 人机校验），浏览器端直接加载远程原图。
  return aihotOgCover(item.id)
}

export function aihotOgCover(itemId: string | null | undefined): string | null {
  const id = (itemId ?? '').trim()
  if (!id || !/^[a-zA-Z0-9_-]{6,64}$/.test(id)) return null
  return `https://aihot.news/og/items/${encodeURIComponent(id)}.png`
}

async function fetchSourceCover(originalUrl: string): Promise<string | null> {
  try {
    const res = await undiciFetch(originalUrl, {
      redirect: 'follow',
      headers: {
        'User-Agent': COVER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(3_500),
      dispatcher: coverDispatcher,
    })
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined)
      return null
    }
    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('html')) {
      await res.body?.cancel().catch(() => undefined)
      return null
    }
    const html = await readCapped(res, 240_000)
    return normalizeCoverCandidate(extractCoverUrl(html, originalUrl))
  } catch {
    return null
  }
}

function normalizeCoverCandidate(raw: string | null): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    const resolved = url.toString()
    if (resolved.length > 1024) return null
    if (/\.svg(\?|$)/i.test(resolved)) return null
    return resolved
  } catch {
    return null
  }
}

async function readCapped(
  res: Awaited<ReturnType<typeof undiciFetch>>,
  maxBytes: number,
): Promise<string> {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder('utf-8', { fatal: false })
  let total = 0
  let text = ''
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        total += value.byteLength
        text += decoder.decode(value, { stream: true })
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  return text
}

function decodeAttr(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

function extractCoverUrl(html: string, pageUrl: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? []
  const keys = ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']
  let raw: string | null = null
  for (const key of keys) {
    for (const tag of tags) {
      const name = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i
        .exec(tag)?.[1]
        ?.toLowerCase()
      if (name !== key) continue
      const content = /content\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]
      if (content) {
        raw = decodeAttr(content)
        break
      }
    }
    if (raw) break
  }
  if (!raw) raw = extractBodyImage(html)
  if (!raw) return null
  try {
    const resolved = new URL(raw, pageUrl)
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null
    return resolved.toString()
  } catch {
    return null
  }
}

function extractAttribute(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')
  const m = re.exec(tag)
  if (!m) return null
  return decodeAttr(m[1] ?? m[2] ?? '')
}

function extractBodyImage(html: string): string | null {
  const tags = html.match(/<img\b[^>]*>/gi) ?? []
  for (const tag of tags.slice(0, 24)) {
    const srcset = extractAttribute(tag, 'srcset') ?? extractAttribute(tag, 'data-srcset')
    const srcsetUrl = srcset?.split(',')[0]?.trim().split(/\s+/)[0] ?? null
    const candidates = [
      extractAttribute(tag, 'data-original'),
      extractAttribute(tag, 'data-src'),
      extractAttribute(tag, 'data-lazy-src'),
      srcsetUrl,
      extractAttribute(tag, 'src'),
    ]
    for (const candidate of candidates) {
      if (!candidate || candidate.startsWith('data:')) continue
      const lower = candidate.toLowerCase()
      if (
        /(?:^|\/)(?:t|lazy|blank|spacer|placeholder|loading|default|logo|avatar|emoji|qrcode|qr_code|sprite|icon)[^/]*\.(?:png|gif|svg|webp)(?:\?|$)/.test(
          lower,
        )
      ) {
        continue
      }
      if (!/\.(?:jpe?g|png|webp|avif)(?:\?|#|$)/i.test(lower)) continue
      return candidate
    }
  }
  return null
}

function buildContent(item: AihotItem, sourceName: string): string {
  const summary = cleanText(item.summary, 500) || cleanText(item.title, 500)
  const reason = cleanText(item.reason, 1000)
  const originalUrl = item.links?.original?.trim() || ''
  const aihotUrl =
    item.links?.aihot?.trim() || (item.id ? `https://aihot.news/items/${item.id}` : '')
  const parts = [
    AIHOT_MARKER,
    `<article data-aihot-id="${escapeHtml(item.id ?? '')}">`,
    `<p>${escapeHtml(summary)}</p>`,
  ]
  if (reason && reason !== summary) {
    parts.push(
      `<blockquote><p><strong>AIHOT 入选理由：</strong>${escapeHtml(reason)}</p></blockquote>`,
    )
  }
  parts.push('<h2>延伸阅读</h2><ul>')
  parts.push(`<li>信息来源：${escapeHtml(sourceName)}</li>`)
  if (originalUrl) {
    parts.push(
      `<li><a href="${escapeHtml(originalUrl)}" target="_blank" rel="noopener noreferrer">查看原文</a></li>`,
    )
  }
  if (aihotUrl) {
    parts.push(
      `<li><a href="${escapeHtml(aihotUrl)}" target="_blank" rel="noopener noreferrer">AIHOT 情报页</a></li>`,
    )
  }
  parts.push('</ul></article>')
  return parts.join('')
}

export interface AihotArticleInput {
  item: AihotItem
  /** 远程 og:image 直链; null 时按分类使用默认封面。 */
  remoteCover: string | null
}

export interface AihotArticleMirrorResult {
  inserted: number
  updated: number
  skipped: number
  failed: number
}

function parseItemDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function parseScore(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.max(0, Math.min(100, Math.round(value)))
}

function linkStoryId(item: AihotItem): string | null {
  const raw = item.links?.story?.trim() || ''
  if (!raw) return null
  const match = /\/story\/([a-zA-Z0-9-]+)/.exec(raw)
  return (match?.[1] ?? raw).slice(0, 64)
}

/** 把上游条目里可解释情报字段抽成统一写库形状（新插入与存量回填共用）。 */
export function buildIntelligencePatch(item: AihotItem, now = new Date()) {
  const title = cleanText(item.title, 200)
  const summary = cleanText(item.summary, 500)
  const originalUrl = item.links?.original?.trim() || ''
  const aihotUrl =
    item.links?.aihot?.trim() || (item.id ? `https://aihot.news/items/${item.id}` : '')
  const originalPublishedAt = parseItemDate(item.publishedAt)
  const topicTags = matchNewsTopics(
    `${title} ${summary} ${cleanText(item.reason, 500)} ${item.category ?? ''}`,
  ).filter((slug) => NEWS_TOPIC_SLUGS.includes(slug))
  return {
    externalId: item.id ? item.id.slice(0, 64) : null,
    sourceUrl: (originalUrl || aihotUrl || null)?.slice(0, 1024) ?? null,
    originalTitle: cleanText(item.originalTitle, 300) || null,
    originalPublishedAt,
    ...(originalPublishedAt ? { publishedAt: originalPublishedAt } : {}),
    aiScore: parseScore(item.score),
    recommendReason: cleanText(item.reason, 500) || null,
    isSelected: Boolean(item.selected),
    storyPublicId: linkStoryId(item),
    topicTags,
    ingestSource: 'aihot',
    updatedAt: now,
  }
}

export async function syncAihotArticles(
  inputs: AihotArticleInput[],
): Promise<AihotArticleMirrorResult> {
  if (inputs.length === 0) return { inserted: 0, updated: 0, skipped: 0, failed: 0 }

  const [categories, existingRows] = await Promise.all([
    db
      .select({ id: newsCategories.id, name: newsCategories.name })
      .from(newsCategories)
      .where(eq(newsCategories.status, 1)),
    db
      .select({
        id: newsArticles.id,
        title: newsArticles.title,
        externalId: newsArticles.externalId,
        coverImage: newsArticles.coverImage,
      })
      .from(newsArticles)
      .limit(6000),
  ])

  const categoryIdByName = new Map(categories.map((c) => [c.name, c.id]))
  const existingByKey = new Map<string, { id: string; coverImage: string | null }>()
  const existingByExternal = new Map<string, { id: string; coverImage: string | null }>()
  for (const row of existingRows) {
    const key = titleKey(row.title)
    const entry = { id: row.id, coverImage: row.coverImage }
    if (key) existingByKey.set(key, entry)
    if (row.externalId) existingByExternal.set(row.externalId, entry)
  }
  const batchKeys = new Set<string>()
  const now = new Date()
  const rows: Array<typeof newsArticles.$inferInsert> = []
  const updates: Array<{
    id: string
    patch: ReturnType<typeof buildIntelligencePatch> & { coverImage?: string }
  }> = []
  let skipped = 0

  for (const { item, remoteCover } of inputs) {
    const title = cleanText(item.title, 200)
    if (!title || !item.id) continue
    const key = titleKey(title)
    const existing = existingByExternal.get(item.id) ?? existingByKey.get(key)
    const patch = buildIntelligencePatch(item, now)
    if (existing) {
      // 存量文章（此前以旧逻辑采集，缺少评分/推荐理由/原文链接）就地回填情报字段，
      // 不覆盖人工维护的封面与正文；仅当库里还是默认/空封面且本轮抓到远程原图时升级为直链。
      const coverUpgrade =
        remoteCover &&
        (!existing.coverImage || existing.coverImage.startsWith('/uploads/news-covers/'))
          ? { coverImage: remoteCover }
          : {}
      updates.push({ id: existing.id, patch: { ...patch, ...coverUpgrade } })
      continue
    }
    if (!key || batchKeys.has(key)) {
      skipped += 1
      continue
    }
    batchKeys.add(key)
    const rawCategory = classifyAihotCategory(item)
    const category = isAllowedCategory(rawCategory) ? rawCategory : 'AI 产业动态'
    const categoryId = categoryIdByName.get(category) ?? categoryIdByName.get('AI 产业动态') ?? null
    const sourceName = cleanText(item.source?.name, 100) || 'AIHOT'
    const publishedAt = patch.originalPublishedAt ?? now
    const summary = cleanText(item.summary, 500) || cleanText(item.title, 500)

    rows.push({
      categoryId,
      title,
      summary,
      content: buildContent(item, sourceName),
      coverImage: remoteCover || fallbackAihotCover(category),
      authorName: sourceName,
      isPublished: true,
      isPinned: false,
      viewCount: 0,
      sort: 0,
      status: 1,
      publishedAt,
      createdAt: publishedAt,
      ...patch,
    })
  }

  let inserted = 0
  let updated = 0
  let failed = 0
  for (let i = 0; i < rows.length; i += 40) {
    const chunk = rows.slice(i, i + 40)
    try {
      const returned = await db
        .insert(newsArticles)
        .values(chunk)
        .onConflictDoNothing()
        .returning({ id: newsArticles.id })
      inserted += returned.length
    } catch (err) {
      failed += chunk.length
      // 分类被并发禁用时 categoryId 外键可能失效, 降级为无分类再试一次, 不丢整批。
      try {
        const safeChunk = chunk.map((row) => ({ ...row, categoryId: null }))
        const returned = await db
          .insert(newsArticles)
          .values(safeChunk)
          .onConflictDoNothing()
          .returning({ id: newsArticles.id })
        inserted += returned.length
        failed -= chunk.length
      } catch {
        // 保留 failed 计数, 由调用方日志显式上报。
        void err
      }
    }
  }

  for (let i = 0; i < updates.length; i += 20) {
    const chunk = updates.slice(i, i + 20)
    const results = await Promise.allSettled(
      chunk.map((u) => db.update(newsArticles).set(u.patch).where(eq(newsArticles.id, u.id))),
    )
    for (const result of results) {
      if (result.status === 'fulfilled') updated += 1
      else failed += 1
    }
  }

  return { inserted, updated, skipped, failed }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
