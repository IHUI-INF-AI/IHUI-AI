// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 资讯情报提醒（订阅规则）共享模型。
 *
 * 对标 AIHOT 的精选推送并补齐个人化能力：
 * - 规则 = 主题限定 + 关键词任一命中 + 精选/评分阈值；
 * - 投递 = 站内提醒（复用 notifications 幂等落库）+ 飞书/钉钉自定义机器人 Webhook；
 * - 所有校验、匹配、消息格式化与响应归一都在这里单源实现，Web / API / 后续 RN 共用。
 */
import { NEWS_TOPIC_SLUGS, findNewsTopic, newsTopicLabel } from './topics'

export const NEWS_ALERT_RULES_MAX = 10
export const NEWS_ALERT_NAME_MAX = 40
export const NEWS_ALERT_KEYWORDS_MAX = 8
export const NEWS_ALERT_KEYWORD_MAX = 24
export const NEWS_ALERT_TOPICS_MAX = 6
export const NEWS_ALERT_RULE_VERSION = 1
export const NEWS_ALERT_DELIVERY_TYPE = 'news_alert'

export type NewsAlertChannel = 'in_app' | 'feishu' | 'dingtalk'

export const NEWS_ALERT_CHANNELS: readonly NewsAlertChannel[] = ['in_app', 'feishu', 'dingtalk']

export const NEWS_ALERT_CHANNEL_LABELS: Record<NewsAlertChannel, string> = {
  in_app: '站内提醒',
  feishu: '飞书机器人',
  dingtalk: '钉钉机器人',
}

export interface NewsAlertRuleInput {
  name: string
  enabled: boolean
  keywords: string[]
  topics: string[]
  minScore: number
  onlySelected: boolean
  channels: NewsAlertChannel[]
  feishuWebhookUrl: string
  dingtalkWebhookUrl: string
}

export interface NewsAlertRule extends NewsAlertRuleInput {
  id: string
  createdAt: string
  updatedAt: string
  lastRunAt: string | null
  lastMatchAt: string | null
}

export interface NewsAlertArticle {
  id: string
  title: string
  originalTitle?: string | null
  summary?: string | null
  content?: string | null
  recommendReason?: string | null
  topicTags?: readonly string[] | null
  aiScore?: number | null
  isSelected?: boolean | null
  sourceName?: string | null
  sourceUrl?: string | null
  publishedAt?: string | null
}

export interface NewsAlertMatchResult {
  matched: boolean
  reasons: string[]
}

export type NewsAlertChannelStatus = 'sent' | 'failed' | 'skipped' | 'pending' | 'unknown'

export interface NewsAlertChannelResult {
  channel: NewsAlertChannel
  status: NewsAlertChannelStatus
  detail: string
}

export type NewsAlertDeliveryStatus = 'sent' | 'partial' | 'failed' | 'pending'

export interface NewsAlertDelivery {
  id: string
  ruleId: string
  ruleName: string
  articleId: string
  title: string
  summary: string
  sourceName: string
  sourceUrl: string
  aiScore: number | null
  matchedReasons: string[]
  channels: NewsAlertChannel[]
  channelResults: NewsAlertChannelResult[]
  status: NewsAlertDeliveryStatus
  createdAt: string
}

export interface NewsAlertOverview {
  rules: NewsAlertRule[]
  deliveries: NewsAlertDelivery[]
  limits: {
    maxRules: number
    maxKeywords: number
    maxTopics: number
    keywordMaxLength: number
    nameMaxLength: number
  }
}

export function emptyNewsAlertInput(): NewsAlertRuleInput {
  return {
    name: '',
    enabled: true,
    keywords: [],
    topics: [],
    minScore: 0,
    onlySelected: false,
    channels: ['in_app'],
    feishuWebhookUrl: '',
    dingtalkWebhookUrl: '',
  }
}

export function emptyNewsAlertOverview(): NewsAlertOverview {
  return {
    rules: [],
    deliveries: [],
    limits: {
      maxRules: NEWS_ALERT_RULES_MAX,
      maxKeywords: NEWS_ALERT_KEYWORDS_MAX,
      maxTopics: NEWS_ALERT_TOPICS_MAX,
      keywordMaxLength: NEWS_ALERT_KEYWORD_MAX,
      nameMaxLength: NEWS_ALERT_NAME_MAX,
    },
  }
}

export function isNewsAlertChannel(value: unknown): value is NewsAlertChannel {
  return value === 'in_app' || value === 'feishu' || value === 'dingtalk'
}

function normalizeStringList(value: readonly unknown[], max: number, itemMax: number): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    if (typeof raw !== 'string') continue
    const text = raw.trim().replace(/\s+/g, ' ').slice(0, itemMax)
    if (!text) continue
    const key = text.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(text)
    if (out.length >= max) break
  }
  return out
}

/** 规范化关键词：去空白、去重（忽略大小写）、截断到 24 字、最多 8 个。 */
export function normalizeNewsAlertKeywords(value: readonly unknown[]): string[] {
  return normalizeStringList(value, NEWS_ALERT_KEYWORDS_MAX, NEWS_ALERT_KEYWORD_MAX)
}

/** 规范化主题：只保留主题字典合法 slug，最多 6 个。 */
export function normalizeNewsAlertTopics(value: readonly unknown[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    if (typeof raw !== 'string') continue
    const slug = raw.trim().toLowerCase()
    if (!NEWS_TOPIC_SLUGS.includes(slug)) continue
    if (seen.has(slug)) continue
    seen.add(slug)
    out.push(slug)
    if (out.length >= NEWS_ALERT_TOPICS_MAX) break
  }
  return out
}

/**
 * 校验 Webhook 地址：只允许飞书 / 钉钉官方自定义机器人域名与路径。
 *
 * 这是服务端防 SSRF 的硬边界，浏览器与后端共用同一判据，不接受任意内网地址。
 */
export function validateNewsAlertWebhookUrl(channel: NewsAlertChannel, raw: string): string | null {
  if (channel === 'in_app') return null
  const url = raw.trim()
  if (!url) {
    return channel === 'feishu'
      ? '启用飞书机器人后请填写 Webhook 地址'
      : '启用钉钉机器人后请填写 Webhook 地址'
  }
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return 'Webhook 地址格式不正确'
  }
  if (parsed.protocol !== 'https:') return 'Webhook 地址必须使用 https'
  if (channel === 'feishu') {
    const hostOk = parsed.hostname === 'open.feishu.cn' || parsed.hostname === 'open.larksuite.com'
    const pathOk = parsed.pathname.startsWith('/open-apis/bot/v2/hook/')
    const tokenOk = parsed.pathname.length > '/open-apis/bot/v2/hook/'.length
    if (!hostOk || !pathOk || !tokenOk) {
      return '飞书 Webhook 需为 open.feishu.cn/open-apis/bot/v2/hook/ 地址'
    }
    return null
  }
  const hostOk = parsed.hostname === 'oapi.dingtalk.com'
  const pathOk = parsed.pathname === '/robot/send'
  const tokenOk = Boolean(parsed.searchParams.get('access_token')?.trim())
  if (!hostOk || !pathOk || !tokenOk) {
    return '钉钉 Webhook 需为 oapi.dingtalk.com/robot/send?access_token=... 地址'
  }
  return null
}

/** 把 Webhook 地址脱敏后展示，避免列表页完整 token 暴露。 */
export function maskNewsAlertWebhookUrl(raw: string): string {
  const url = raw.trim()
  if (!url) return ''
  try {
    const parsed = new URL(url)
    const tail = parsed.pathname.slice(-4)
    const token = parsed.searchParams.get('access_token')
    if (token) {
      return `${parsed.origin}${parsed.pathname}?access_token=••••${token.slice(-4)}`
    }
    return `${parsed.origin}${parsed.pathname.slice(0, -4)}••••${tail}`
  } catch {
    return '（地址格式异常）'
  }
}

export function normalizeNewsAlertInput(input: Partial<NewsAlertRuleInput>): NewsAlertRuleInput {
  const channels = Array.isArray(input.channels)
    ? NEWS_ALERT_CHANNELS.filter((channel) => input.channels?.includes(channel))
    : []
  const minScoreRaw = Number(input.minScore)
  const minScore = Number.isFinite(minScoreRaw)
    ? Math.min(100, Math.max(0, Math.round(minScoreRaw)))
    : 0
  return {
    name:
      typeof input.name === 'string'
        ? input.name.trim().replace(/\s+/g, ' ').slice(0, NEWS_ALERT_NAME_MAX)
        : '',
    enabled: input.enabled !== false,
    keywords: normalizeNewsAlertKeywords(Array.isArray(input.keywords) ? input.keywords : []),
    topics: normalizeNewsAlertTopics(Array.isArray(input.topics) ? input.topics : []),
    minScore,
    onlySelected: input.onlySelected === true,
    channels: channels.length > 0 ? channels : ['in_app'],
    feishuWebhookUrl:
      typeof input.feishuWebhookUrl === 'string' ? input.feishuWebhookUrl.trim() : '',
    dingtalkWebhookUrl:
      typeof input.dingtalkWebhookUrl === 'string' ? input.dingtalkWebhookUrl.trim() : '',
  }
}

/** 校验规范化后的规则草稿；通过返回 null，否则返回一句中文原因。 */
export function validateNewsAlertRuleInput(input: NewsAlertRuleInput): string | null {
  if (!input.name) return '请填写规则名称'
  if (input.name.length > NEWS_ALERT_NAME_MAX) return `规则名称不能超过 ${NEWS_ALERT_NAME_MAX} 个字`
  if (input.keywords.length === 0 && input.topics.length === 0) {
    return '请至少添加一个关键词或选择一个主题'
  }
  if (input.channels.length === 0) return '请至少选择一种提醒渠道'
  if (input.channels.includes('feishu')) {
    const error = validateNewsAlertWebhookUrl('feishu', input.feishuWebhookUrl)
    if (error) return error
  }
  if (input.channels.includes('dingtalk')) {
    const error = validateNewsAlertWebhookUrl('dingtalk', input.dingtalkWebhookUrl)
    if (error) return error
  }
  return null
}

/** 从规范化后的规则生成新规则对象（服务端保存时调用）。 */
export function buildNewsAlertRule(
  input: NewsAlertRuleInput,
  meta: {
    id: string
    now: string
    createdAt?: string
    lastRunAt?: string | null
    lastMatchAt?: string | null
  },
): NewsAlertRule {
  return {
    ...normalizeNewsAlertRule(input),
    id: meta.id,
    createdAt: meta.createdAt ?? meta.now,
    updatedAt: meta.now,
    lastRunAt: meta.lastRunAt ?? null,
    lastMatchAt: meta.lastMatchAt ?? null,
  }
}

function normalizeNewsAlertRule(rule: NewsAlertRuleInput): NewsAlertRuleInput {
  return normalizeNewsAlertInput(rule)
}

function articleText(article: NewsAlertArticle): string {
  return [
    article.title,
    article.originalTitle ?? '',
    article.summary ?? '',
    article.recommendReason ?? '',
    ...(article.topicTags ?? []),
    article.content ?? '',
  ]
    .filter(Boolean)
    .join('\n')
    .toLowerCase()
}

function articleMatchesTopic(article: NewsAlertArticle, topicSlug: string): boolean {
  const tags = (article.topicTags ?? []).map((tag) => String(tag).trim().toLowerCase())
  if (tags.includes(topicSlug)) return true
  const topic = findNewsTopic(topicSlug)
  if (!topic) return false
  const tagsLower = new Set(tags)
  if (tagsLower.has(topic.label.toLowerCase())) return true
  const haystack = articleText(article)
  return topic.keywords.some((keyword) => haystack.includes(keyword.toLowerCase()))
}

/**
 * 判断一条资讯是否命中提醒规则。
 *
 * 语义：主题是范围限定（多选任一命中即可），关键词是内容命中（多个关键词任一命中），
 * 两者同时配置时需要同时满足；`onlySelected` 与 `minScore` 是额外质量门槛。
 */
export function matchNewsAlertRule(
  rule: Pick<NewsAlertRuleInput, 'keywords' | 'topics' | 'minScore' | 'onlySelected'>,
  article: NewsAlertArticle,
): NewsAlertMatchResult {
  const reasons: string[] = []
  const keywords = normalizeNewsAlertKeywords(rule.keywords)
  const topics = normalizeNewsAlertTopics(rule.topics)
  if (keywords.length === 0 && topics.length === 0) return { matched: false, reasons: [] }
  if (rule.onlySelected && article.isSelected !== true) return { matched: false, reasons: [] }
  const minScore = Number.isFinite(rule.minScore) ? Math.max(0, Math.round(rule.minScore)) : 0
  const score =
    typeof article.aiScore === 'number' && Number.isFinite(article.aiScore) ? article.aiScore : null
  if (minScore > 0 && (score === null || score < minScore)) return { matched: false, reasons: [] }

  if (topics.length > 0) {
    const matchedTopic = topics.find((slug) => articleMatchesTopic(article, slug))
    if (!matchedTopic) return { matched: false, reasons: [] }
    reasons.push(`命中主题「${newsTopicLabel(matchedTopic)}」`)
  }

  if (keywords.length > 0) {
    const haystack = articleText(article)
    const matchedKeywords = keywords.filter((keyword) => haystack.includes(keyword.toLowerCase()))
    if (matchedKeywords.length === 0) return { matched: false, reasons: [] }
    for (const keyword of matchedKeywords.slice(0, 2)) {
      reasons.push(`命中关键词「${keyword}」`)
    }
  }

  if (rule.onlySelected) reasons.push('精选文章')
  if (minScore > 0 && score !== null) reasons.push(`AI 评分 ${score} ≥ ${minScore}`)
  return { matched: true, reasons }
}

export function describeNewsAlertChannels(channels: readonly NewsAlertChannel[]): string {
  return channels.map((channel) => NEWS_ALERT_CHANNEL_LABELS[channel]).join(' + ') || '未选择渠道'
}

export function buildNewsAlertSiteUrl(siteUrl: string, articleId: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  const id = articleId.trim()
  return id ? `${base}/news/${encodeURIComponent(id)}` : `${base}/news`
}

export interface NewsAlertWebhookResponse {
  ok: boolean
  detail: string
}

/**
 * 解析飞书 / 钉钉自定义机器人响应体。
 *
 * 两家机器人在 HTTP 200 时仍可能用业务码报错（例如签名、限流、关键词校验失败），
 * 因此不能只看 HTTP 状态码。
 */
export function parseNewsAlertWebhookResponse(
  channel: Exclude<NewsAlertChannel, 'in_app'>,
  httpStatus: number,
  bodyText: string,
): NewsAlertWebhookResponse {
  const trimmed = bodyText.trim()
  if (httpStatus < 200 || httpStatus >= 300) {
    return {
      ok: false,
      detail: `HTTP ${httpStatus}${trimmed ? `：${cleanInline(trimmed, 100)}` : ''}`,
    }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return { ok: false, detail: '机器人返回了无法解析的响应' }
  }
  const data = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {}
  if (channel === 'feishu') {
    const code = data.code ?? data.StatusCode
    if (code === 0) return { ok: true, detail: '飞书机器人已接收' }
    const message = data.msg ?? data.StatusMessage ?? data.message ?? '未知错误'
    return {
      ok: false,
      detail: `飞书机器人拒收（${String(code ?? '无业务码')}：${cleanInline(String(message), 100)}）`,
    }
  }
  const errcode = data.errcode
  if (errcode === 0) return { ok: true, detail: '钉钉机器人已接收' }
  const errmsg = data.errmsg ?? data.message ?? '未知错误'
  return {
    ok: false,
    detail: `钉钉机器人拒收（${String(errcode ?? '无业务码')}：${cleanInline(String(errmsg), 100)}）`,
  }
}

function cleanInline(value: string, max: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

function markdownEscape(value: string): string {
  return value.replace(/([\\`*_{}\[\]()#+\-.!>|])/g, '\\$1')
}

export interface NewsAlertMessageContext {
  ruleName: string
  article: NewsAlertArticle
  reasons: readonly string[]
  siteUrl: string
  matchedAt?: string
}

export function formatNewsAlertPlainText(ctx: NewsAlertMessageContext): string {
  const { article } = ctx
  const lines = [
    `【情报提醒 · ${cleanInline(ctx.ruleName, NEWS_ALERT_NAME_MAX)}】`,
    cleanInline(article.title, 200),
  ]
  if (article.summary) lines.push(cleanInline(article.summary, 280))
  const meta: string[] = []
  if (article.sourceName) meta.push(`来源：${cleanInline(article.sourceName, 60)}`)
  if (typeof article.aiScore === 'number') meta.push(`AI 评分：${article.aiScore}`)
  if (meta.length > 0) lines.push(meta.join(' · '))
  if (ctx.reasons.length > 0) lines.push(`命中原因：${ctx.reasons.join('；')}`)
  lines.push(`查看详情：${buildNewsAlertSiteUrl(ctx.siteUrl, article.id)}`)
  if (article.sourceUrl) lines.push(`原文：${article.sourceUrl}`)
  return lines.join('\n')
}

/** 飞书自定义机器人 interactive 卡片（卡片消息在群内更醒目，支持按钮直达站内详情）。 */
export function buildNewsAlertFeishuCard(ctx: NewsAlertMessageContext): Record<string, unknown> {
  const { article } = ctx
  const title = cleanInline(article.title, 200)
  const detailUrl = buildNewsAlertSiteUrl(ctx.siteUrl, article.id)
  const summary = cleanInline(article.summary ?? '', 260)
  const metaParts = [
    article.sourceName ? `来源：${markdownEscape(cleanInline(article.sourceName, 60))}` : '',
    typeof article.aiScore === 'number' ? `AI 评分：${article.aiScore}` : '',
  ].filter(Boolean)
  const bodyLines = [
    `**${markdownEscape(title)}**`,
    summary,
    '',
    `**命中规则**：${markdownEscape(ctx.ruleName)}`,
  ]
  if (ctx.reasons.length > 0)
    bodyLines.push(`**命中原因**：${markdownEscape(ctx.reasons.join('；'))}`)
  if (metaParts.length > 0) bodyLines.push(metaParts.join(' · '))
  return {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        template: 'blue',
        title: {
          tag: 'plain_text',
          content: `情报提醒 · ${cleanInline(ctx.ruleName, NEWS_ALERT_NAME_MAX)}`,
        },
      },
      elements: [
        {
          tag: 'markdown',
          content: bodyLines.filter((line, index) => line !== '' || index === 2).join('\n'),
        },
        {
          tag: 'action',
          actions: [
            {
              tag: 'button',
              text: { tag: 'plain_text', content: '查看详情' },
              type: 'primary',
              url: detailUrl,
            },
          ],
        },
      ],
    },
  }
}

/** 钉钉自定义机器人 markdown 消息。 */
export function buildNewsAlertDingtalkMarkdown(
  ctx: NewsAlertMessageContext,
): Record<string, unknown> {
  const { article } = ctx
  const title = cleanInline(article.title, 200)
  const detailUrl = buildNewsAlertSiteUrl(ctx.siteUrl, article.id)
  const lines = [
    `### 情报提醒 · ${markdownEscape(cleanInline(ctx.ruleName, NEWS_ALERT_NAME_MAX))}`,
    `**${markdownEscape(title)}**`,
  ]
  if (article.summary) lines.push(cleanInline(article.summary, 260))
  if (ctx.reasons.length > 0) lines.push(`- 命中原因：${markdownEscape(ctx.reasons.join('；'))}`)
  const meta: string[] = []
  if (article.sourceName) meta.push(`来源：${markdownEscape(cleanInline(article.sourceName, 60))}`)
  if (typeof article.aiScore === 'number') meta.push(`AI 评分：${article.aiScore}`)
  if (meta.length > 0) lines.push(`- ${meta.join(' · ')}`)
  lines.push(`[查看详情](${detailUrl})`)
  return {
    msgtype: 'markdown',
    markdown: {
      title: `情报提醒 · ${cleanInline(ctx.ruleName, NEWS_ALERT_NAME_MAX)}`,
      text: lines.join('\n\n'),
    },
  }
}

export function parseNewsAlertRule(value: unknown): NewsAlertRule | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'string' || !raw.id) return null
  const base = normalizeNewsAlertInput({
    name: typeof raw.name === 'string' ? raw.name : '',
    enabled: raw.enabled !== false,
    keywords: Array.isArray(raw.keywords)
      ? raw.keywords.filter((item): item is string => typeof item === 'string')
      : [],
    topics: Array.isArray(raw.topics)
      ? raw.topics.filter((item): item is string => typeof item === 'string')
      : [],
    minScore: typeof raw.minScore === 'number' ? raw.minScore : 0,
    onlySelected: raw.onlySelected === true,
    channels: Array.isArray(raw.channels) ? raw.channels.filter(isNewsAlertChannel) : ['in_app'],
    feishuWebhookUrl: typeof raw.feishuWebhookUrl === 'string' ? raw.feishuWebhookUrl : '',
    dingtalkWebhookUrl: typeof raw.dingtalkWebhookUrl === 'string' ? raw.dingtalkWebhookUrl : '',
  })
  const iso = (input: unknown): string | null => {
    if (typeof input !== 'string' || !input) return null
    const date = new Date(input)
    return Number.isFinite(date.getTime()) ? date.toISOString() : null
  }
  const createdAt = iso(raw.createdAt) ?? new Date(0).toISOString()
  return {
    ...base,
    id: raw.id,
    createdAt,
    updatedAt: iso(raw.updatedAt) ?? createdAt,
    lastRunAt: iso(raw.lastRunAt),
    lastMatchAt: iso(raw.lastMatchAt),
  }
}

function parseChannelResult(value: unknown): NewsAlertChannelResult | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (!isNewsAlertChannel(raw.channel)) return null
  const status = raw.status
  if (
    status !== 'sent' &&
    status !== 'failed' &&
    status !== 'skipped' &&
    status !== 'pending' &&
    status !== 'unknown'
  ) {
    return null
  }
  return {
    channel: raw.channel,
    status,
    detail: typeof raw.detail === 'string' ? raw.detail : '',
  }
}

export function parseNewsAlertDelivery(value: unknown): NewsAlertDelivery | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'string' || typeof raw.articleId !== 'string') return null
  const statusRaw = raw.status
  const status: NewsAlertDeliveryStatus =
    statusRaw === 'sent' || statusRaw === 'partial' || statusRaw === 'failed'
      ? statusRaw
      : 'pending'
  const channelResults = Array.isArray(raw.channelResults)
    ? raw.channelResults
        .map(parseChannelResult)
        .filter((item): item is NewsAlertChannelResult => item !== null)
    : []
  const channels = Array.isArray(raw.channels)
    ? raw.channels.filter(isNewsAlertChannel)
    : channelResults.map((item) => item.channel)
  return {
    id: raw.id,
    ruleId: typeof raw.ruleId === 'string' ? raw.ruleId : '',
    ruleName: typeof raw.ruleName === 'string' ? raw.ruleName : '未命名规则',
    articleId: raw.articleId,
    title: typeof raw.title === 'string' ? raw.title : '',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    sourceName: typeof raw.sourceName === 'string' ? raw.sourceName : '',
    sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl : '',
    aiScore: typeof raw.aiScore === 'number' ? raw.aiScore : null,
    matchedReasons: Array.isArray(raw.matchedReasons)
      ? raw.matchedReasons.filter((item): item is string => typeof item === 'string')
      : [],
    channels,
    channelResults,
    status,
    createdAt:
      typeof raw.createdAt === 'string' && Number.isFinite(new Date(raw.createdAt).getTime())
        ? raw.createdAt
        : new Date(0).toISOString(),
  }
}

export function normalizeNewsAlertOverview(value: unknown): NewsAlertOverview {
  const empty = emptyNewsAlertOverview()
  if (!value || typeof value !== 'object') return empty
  const raw = value as Record<string, unknown>
  const rules = Array.isArray(raw.rules)
    ? raw.rules.map(parseNewsAlertRule).filter((item): item is NewsAlertRule => item !== null)
    : []
  const deliveries = Array.isArray(raw.deliveries)
    ? raw.deliveries
        .map(parseNewsAlertDelivery)
        .filter((item): item is NewsAlertDelivery => item !== null)
    : []
  return { ...empty, rules, deliveries }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
