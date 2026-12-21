// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 额度重置监控共享模型（2026-12-21 立，对标 AIHOT 五家重置日历并超越）。
 *
 * 结构分工：
 * - 类型与五家注册表：前后端、接口、Agent Markdown 共用一份口径；
 * - 归一化：上游快照（codex / antigravity / claude / grok-bot / minimax）宽容解析，坏字段不拖垮整页；
 * - 统计：近 N 天额度重置次数、重置卡次数、平均/中位间隔、上次重置；
 * - 推算：按近 90 天重置间隔分位数给出「下次可能窗口」，明确标注非官方预告（AIHOT 不预测，这里超越）；
 * - 日历：按北京时间（UTC+8）自然月生成月历，供桌面端月历与跨服务时间线共用。
 */

export type NewsResetProviderId = 'codex' | 'antigravity' | 'claude' | 'grok-bot' | 'minimax'

export type NewsResetAccent = 'emerald' | 'sky' | 'amber' | 'violet' | 'rose'

export interface NewsResetProviderMeta {
  id: NewsResetProviderId
  label: string
  service: string
  description: string
  /** 公开监控账号的展示名（不拼 URL，仅说明数据口径）。 */
  monitors: readonly string[]
  accent: NewsResetAccent
}

export const NEWS_RESET_PROVIDERS: readonly NewsResetProviderMeta[] = [
  {
    id: 'codex',
    label: 'Codex',
    service: 'OpenAI Codex',
    description: 'Codex 额度重置与重置卡发放动态，来自官方账号与团队成员的公开帖。',
    monitors: ['Tibo', 'Andrew', 'Varun'],
    accent: 'emerald',
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    service: 'Google Antigravity',
    description: 'Antigravity 配额重置与额度补偿动态。',
    monitors: ['Antigravity 官方'],
    accent: 'sky',
  },
  {
    id: 'claude',
    label: 'Claude',
    service: 'Anthropic Claude',
    description: 'Claude 额度重置与额度加赠动态。',
    monitors: ['ClaudeDevs', 'Lydia'],
    accent: 'amber',
  },
  {
    id: 'grok-bot',
    label: 'Grok Bot',
    service: 'xAI Grok Bot',
    description: 'Grok Bot 额度重置动态。',
    monitors: ['@bot'],
    accent: 'violet',
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    service: 'MiniMax',
    description: 'MiniMax 额度重置动态。',
    monitors: ['MiniMax'],
    accent: 'rose',
  },
]

const PROVIDER_MAP = new Map<string, NewsResetProviderMeta>(
  NEWS_RESET_PROVIDERS.map((item) => [item.id, item]),
)

/** 宽容解析 provider slug：大小写、下划线、空格都归一；不认识的返回空串。 */
export function normalizeNewsResetProviderId(value: unknown): NewsResetProviderId | '' {
  if (typeof value !== 'string') return ''
  const key = value.trim().toLowerCase().replace(/[_\s]+/g, '-')
  return key && PROVIDER_MAP.has(key) ? (key as NewsResetProviderId) : ''
}

export function getNewsResetProviderMeta(value: unknown): NewsResetProviderMeta | null {
  const id = normalizeNewsResetProviderId(value)
  return id ? (PROVIDER_MAP.get(id) ?? null) : null
}

export type NewsResetEventKind = 'reset' | 'credit'
export type NewsResetStatusKey = 'confirmed' | 'scheduled' | 'rumored' | 'expired' | 'unknown'

export interface NewsResetPostContext {
  author: string | null
  relation: string | null
  text: string | null
  originalText: string | null
  url: string | null
}

export interface NewsResetPost {
  id: string | null
  author: string | null
  publishedAt: string | null
  stage: string | null
  text: string | null
  originalText: string | null
  url: string | null
  /** 引用的上下文原帖（引用/回复），帮助判断这条帖在回应什么。 */
  context: NewsResetPostContext[]
}

export interface NewsResetSchedule {
  precision: string | null
  from: string | null
  through: string | null
  label: string | null
}

export interface NewsResetPresentation {
  statusLabel: string | null
  scopeKnown: boolean
  scopeLabel: string | null
  kindExplicit: boolean
  timeInferred: boolean
  audience: string | null
  products: string | null
}

export interface NewsResetEvent {
  id: string
  kind: NewsResetEventKind
  rawType: string | null
  status: string | null
  statusKey: NewsResetStatusKey
  label: string | null
  displayLabel: string | null
  title: string | null
  scope: string | null
  /** 事件归属日（北京时间 YYYY-MM-DD）：occurredOn → 计划时间 → 确认时间 → 创建时间。 */
  day: string | null
  createdAt: string | null
  updatedAt: string | null
  confirmedAt: string | null
  occurredOn: string | null
  confirmationBasis: string | null
  schedule: NewsResetSchedule | null
  presentation: NewsResetPresentation | null
  posts: NewsResetPost[]
  url: string | null
}

export interface NewsResetActivity {
  id: string
  author: string | null
  publishedAt: string | null
  kind: string | null
  action: string | null
  text: string | null
  originalText: string | null
  eventIds: string[]
  url: string | null
}

export interface NewsResetMonitor {
  status: string | null
  lastAttemptAt: string | null
  lastCollectedAt: string | null
  lastVerifiedAt: string | null
  pendingCount: number | null
}

export interface NewsResetSnapshot {
  schemaVersion: number | null
  timezone: string | null
  today: string | null
  checkedAt: string | null
  historyFrom: string | null
  events: NewsResetEvent[]
  activities: NewsResetActivity[]
  monitor: NewsResetMonitor | null
}

const BEIJING_OFFSET_MS = 8 * 3600 * 1000
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function asString(value: unknown, max = 2000): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text.slice(0, max) : null
}

function asIso(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text) return null
  const ms = Date.parse(text)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

function asNumber(value: unknown): number | null {
  // null / undefined / 空串 表示「没有样本」，不能经 Number(null)===0 伪造成 0 天。
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

/** 任意时间串 → 北京时间自然日键（YYYY-MM-DD）；纯日期串原样返回。 */
export function newsResetDayKey(value: string | null | undefined): string | null {
  if (!value) return null
  const text = value.trim()
  if (DAY_RE.test(text)) return text
  const ms = Date.parse(text)
  if (Number.isNaN(ms)) return null
  return new Date(ms + BEIJING_OFFSET_MS).toISOString().slice(0, 10)
}

/** 日键 → UTC 零点时间戳（只做日期差与月历运算，不受运行机时区影响）。 */
function dayUtcMs(day: string): number {
  const parts = day.split('-')
  const y = Number(parts[0] ?? 0)
  const m = Number(parts[1] ?? 1)
  const d = Number(parts[2] ?? 1)
  return Date.UTC(y, m - 1, d)
}

export function diffNewsResetDays(fromDay: string, toDay: string): number {
  return Math.round((dayUtcMs(toDay) - dayUtcMs(fromDay)) / 86_400_000)
}

export function addNewsResetDays(day: string, delta: number): string {
  return new Date(dayUtcMs(day) + delta * 86_400_000).toISOString().slice(0, 10)
}

function normalizePost(raw: unknown): NewsResetPost | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const text = asString(rec.fullText ?? rec.text ?? rec.content ?? rec.body, 4000)
  const originalText = asString(rec.fullOriginalText ?? rec.originalText ?? rec.original_text, 4000)
  const author = asString(rec.author ?? rec.authorName ?? rec.handle, 120)
  const publishedAt = asIso(rec.publishedAt ?? rec.createdAt ?? rec.time)
  if (!text && !originalText) return null
  const context: NewsResetPostContext[] = (Array.isArray(rec.context) ? rec.context : [])
    .map((item) => {
      const ctx = asRecord(item)
      if (!ctx) return null
      const ctxText = asString(ctx.text, 1000)
      const ctxOriginal = asString(ctx.originalText, 1000)
      if (!ctxText && !ctxOriginal) return null
      return {
        author: asString(ctx.author, 120),
        relation: asString(ctx.relation, 40),
        text: ctxText,
        originalText: ctxOriginal,
        url: asString(ctx.url, 1024),
      }
    })
    .filter((item): item is NewsResetPostContext => Boolean(item))
  return {
    id: asString(rec.id, 120),
    author,
    publishedAt,
    stage: asString(rec.stage ?? rec.role, 40),
    text,
    originalText,
    url: asString(rec.url ?? rec.link, 1024),
    context,
  }
}

function normalizeSchedule(raw: unknown): NewsResetSchedule | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const schedule: NewsResetSchedule = {
    precision: asString(rec.precision, 40),
    from: asIso(rec.from),
    through: asIso(rec.through),
    label: asString(rec.label, 120),
  }
  return schedule.from || schedule.through || schedule.label ? schedule : null
}

function normalizePresentation(raw: unknown): NewsResetPresentation | null {
  const rec = asRecord(raw)
  if (!rec) return null
  return {
    statusLabel: asString(rec.statusLabel ?? rec.status_label, 80),
    scopeKnown: rec.scopeKnown === true,
    scopeLabel: asString(rec.scopeLabel ?? rec.scope_label, 200),
    kindExplicit: rec.kindExplicit === true,
    timeInferred: rec.timeInferred === true,
    audience: asString(rec.audienceZh ?? rec.audience, 200),
    products: asString(rec.productsZh ?? rec.products, 200),
  }
}

function detectKind(rawType: string | null, label: string | null, displayLabel: string | null): NewsResetEventKind {
  const haystack = `${rawType ?? ''} ${label ?? ''} ${displayLabel ?? ''}`.toLowerCase()
  return /credit|重置卡|reset card/.test(haystack) ? 'credit' : 'reset'
}

export function newsResetStatusKey(status: string | null, confirmedAt: string | null): NewsResetStatusKey {
  const key = (status ?? '').toLowerCase()
  if (key === 'confirmed' || key === 'done' || key === 'completed') return 'confirmed'
  if (key === 'scheduled' || key === 'announced' || key === 'upcoming') return 'scheduled'
  if (key === 'rumor' || key === 'rumoured' || key === 'rumored') return 'rumored'
  if (key === 'expired' || key === 'cancelled' || key === 'canceled') return 'expired'
  if (!key && confirmedAt) return 'confirmed'
  return 'unknown'
}

function normalizeEvent(raw: unknown, index: number): NewsResetEvent | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const label = asString(rec.label ?? rec.kindLabel, 120)
  const displayLabel = asString(rec.displayLabel ?? rec.display_label, 160)
  // 幂等：已归一化的快照再次归一（服务端详情二次包装）时保留 rawType 原始类型与归属日
  const rawType = asString(rec.rawType ?? rec.type ?? rec.kind, 60)
  const confirmedAt = asIso(rec.confirmedAt ?? rec.confirmed_at)
  const occurredOnRaw = asString(rec.occurredOn ?? rec.occurred_on, 40)
  const occurredOn = occurredOnRaw && DAY_RE.test(occurredOnRaw) ? occurredOnRaw : null
  const schedule = normalizeSchedule(rec.schedule)
  const createdAt = asIso(rec.createdAt ?? rec.created_at)
  const updatedAt = asIso(rec.updatedAt ?? rec.updated_at)
  const status = asString(rec.status, 40)
  const dayRaw = asString(rec.day, 10)
  const dayProvided = dayRaw && DAY_RE.test(dayRaw) ? dayRaw : null
  const day =
    dayProvided ??
    occurredOn ??
    newsResetDayKey(rec.occurredAt as string | undefined) ??
    newsResetDayKey(schedule?.from) ??
    newsResetDayKey(confirmedAt) ??
    newsResetDayKey(createdAt)
  const posts = (Array.isArray(rec.posts) ? rec.posts : [])
    .map(normalizePost)
    .filter((post): post is NewsResetPost => Boolean(post))
  const id =
    asString(rec.id ?? rec.publicId, 120) ??
    `${day ?? 'unknown'}-${rawType ?? 'event'}-${index}`
  return {
    id,
    kind: detectKind(rawType, label, displayLabel),
    rawType,
    status,
    statusKey: newsResetStatusKey(status, confirmedAt),
    label,
    displayLabel,
    title: asString(rec.title ?? rec.summary, 300),
    scope: asString(rec.scope ?? rec.audienceZh ?? rec.audience, 300),
    day,
    createdAt,
    updatedAt,
    confirmedAt,
    occurredOn,
    confirmationBasis: asString(rec.confirmationBasis ?? rec.confirmation_basis, 200),
    schedule,
    presentation: normalizePresentation(rec.presentation),
    posts,
    url: asString(rec.url ?? rec.sourceUrl, 1024),
  }
}

function normalizeActivity(raw: unknown, index: number): NewsResetActivity | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const eventIdsRaw = rec.eventIds ?? rec.event_ids
  const eventIds = Array.isArray(eventIdsRaw)
    ? eventIdsRaw
        .map((item) => asString(item, 120))
        .filter((item): item is string => Boolean(item))
    : []
  return {
    id: asString(rec.id, 120) ?? `activity-${index}`,
    author: asString(rec.author ?? rec.handle, 120),
    publishedAt: asIso(rec.publishedAt ?? rec.createdAt ?? rec.time),
    kind: asString(rec.kind ?? rec.type, 60),
    action: asString(rec.action ?? rec.summary, 120),
    text: asString(rec.text ?? rec.content, 4000),
    originalText: asString(rec.originalText ?? rec.original_text, 4000),
    eventIds,
    url: asString(rec.url ?? rec.link, 1024),
  }
}

function normalizeMonitor(raw: unknown): NewsResetMonitor | null {
  const rec = asRecord(raw)
  if (!rec) return null
  return {
    status: asString(rec.status ?? rec.state, 40),
    lastAttemptAt: asIso(rec.lastAttemptAt ?? rec.last_attempt_at),
    lastCollectedAt: asIso(rec.lastCollectedAt ?? rec.last_collected_at),
    lastVerifiedAt: asIso(rec.lastVerifiedAt ?? rec.last_verified_at),
    pendingCount: asNumber(rec.pendingCount ?? rec.pending_count),
  }
}

/** 宽容归一上游快照（或本地缓存快照），保证消费端拿到的永远是完整结构。 */
export function normalizeNewsResetSnapshot(raw: unknown): NewsResetSnapshot {
  const rec = asRecord(raw)
  if (!rec) {
    return {
      schemaVersion: null,
      timezone: null,
      today: null,
      checkedAt: null,
      historyFrom: null,
      events: [],
      activities: [],
      monitor: null,
    }
  }
  const events = (Array.isArray(rec.events) ? rec.events : [])
    .map(normalizeEvent)
    .filter((event): event is NewsResetEvent => Boolean(event))
    .sort(compareResetEventsDesc)
  const activities = (Array.isArray(rec.activities) ? rec.activities : [])
    .map(normalizeActivity)
    .filter((item): item is NewsResetActivity => Boolean(item))
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
  const checkedAt = asIso(rec.checkedAt ?? rec.checked_at)
  const today = asString(rec.today, 10)
  return {
    schemaVersion: asNumber(rec.schemaVersion),
    timezone: asString(rec.timezone, 60),
    today: today && DAY_RE.test(today) ? today : newsResetDayKey(checkedAt),
    checkedAt,
    historyFrom: asIso(rec.historyFrom ?? rec.history_from),
    events,
    activities,
    monitor: normalizeMonitor(rec.monitor),
  }
}

/** 事件排序：归属日倒序 → 确认/创建时间倒序 → id。 */
export function compareResetEventsDesc(a: NewsResetEvent, b: NewsResetEvent): number {
  const day = (b.day ?? '').localeCompare(a.day ?? '')
  if (day !== 0) return day
  const time = (b.confirmedAt ?? b.updatedAt ?? b.createdAt ?? '').localeCompare(
    a.confirmedAt ?? a.updatedAt ?? a.createdAt ?? '',
  )
  if (time !== 0) return time
  return b.id.localeCompare(a.id)
}

export function isNewsResetEventConfirmed(event: NewsResetEvent): boolean {
  return event.statusKey === 'confirmed'
}

/** 待生效预告：尚未确认、且计划窗口还没走完（或没有计划时间但状态是已预告）。 */
export function isNewsResetEventPending(event: NewsResetEvent, nowMs: number): boolean {
  if (event.statusKey === 'confirmed' || event.statusKey === 'expired') return false
  const fromMs = event.schedule?.from ? Date.parse(event.schedule.from) : NaN
  const throughMs = event.schedule?.through ? Date.parse(event.schedule.through) : NaN
  if (Number.isFinite(throughMs)) return throughMs >= nowMs - 6 * 3600_000
  if (Number.isFinite(fromMs)) return fromMs >= nowMs - 6 * 3600_000
  if (event.statusKey === 'scheduled' || event.statusKey === 'rumored') {
    // 无明确时间窗的预告/传闻：只认近 7 天归属或录入的，避免几个月前的旧传闻常年挂在「待生效」。
    const cutoffKey = newsResetDayKey(new Date(nowMs - 7 * 86_400_000).toISOString())
    if (event.day && cutoffKey) return event.day >= cutoffKey
    const stamp = event.updatedAt ?? event.confirmedAt ?? event.createdAt
    return Boolean(stamp && Date.parse(stamp) >= nowMs - 7 * 86_400_000)
  }
  return false
}

export interface NewsResetStats {
  windowDays: number
  resetCount: number
  creditCount: number
  avgIntervalDays: number | null
  medianIntervalDays: number | null
  lastResetDay: string | null
  daysSinceLastReset: number | null
}

export interface NewsResetPrediction {
  /** 参考窗口（北京时间日键），非官方预告。 */
  windowStartDay: string
  windowEndDay: string
  pointDay: string
  confidence: 'low' | 'medium' | 'high'
  sampleSize: number
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  const baseItem = sorted[base] ?? 0
  const next = sorted[Math.min(base + 1, sorted.length - 1)] ?? baseItem
  return baseItem + (next - baseItem) * rest
}

function confirmedResetDays(events: NewsResetEvent[]): string[] {
  const days = new Set<string>()
  for (const event of events) {
    if (event.kind !== 'reset') continue
    if (!isNewsResetEventConfirmed(event)) continue
    if (event.day) days.add(event.day)
  }
  return Array.from(days).sort()
}

/** 近 windowDays 天统计（默认 90 天，按北京时间日键窗口）。 */
export function buildNewsResetStats(
  events: NewsResetEvent[],
  nowMs: number = Date.now(),
  windowDays = 90,
): NewsResetStats {
  const today = newsResetDayKey(new Date(nowMs).toISOString()) ?? ''
  const fromDay = today ? addNewsResetDays(today, -(windowDays - 1)) : ''
  const inWindow = events.filter((event) => event.day && (!fromDay || event.day >= fromDay))
  const resetCount = inWindow.filter((e) => e.kind === 'reset' && isNewsResetEventConfirmed(e)).length
  const creditCount = inWindow.filter((e) => e.kind === 'credit').length
  const days = confirmedResetDays(events).filter((day) => !fromDay || day >= fromDay)
  const intervals: number[] = []
  for (let i = 1; i < days.length; i += 1) {
    const prev = days[i - 1]
    const curr = days[i]
    if (!prev || !curr) continue
    const diff = diffNewsResetDays(prev, curr)
    if (diff > 0) intervals.push(diff)
  }
  const sorted = [...intervals].sort((a, b) => a - b)
  const lastResetDay = days.length > 0 ? (days[days.length - 1] ?? null) : null
  return {
    windowDays,
    resetCount,
    creditCount,
    avgIntervalDays:
      intervals.length > 0
        ? Math.round((intervals.reduce((sum, n) => sum + n, 0) / intervals.length) * 10) / 10
        : null,
    medianIntervalDays: sorted.length > 0 ? Math.round(quantile(sorted, 0.5) * 10) / 10 : null,
    lastResetDay,
    daysSinceLastReset: lastResetDay && today ? diffNewsResetDays(lastResetDay, today) : null,
  }
}

/**
 * 下次可能窗口：只基于「已确认的官方额度重置」间隔的三分位给区间，明确是推算参考、不是官方预告。
 * 样本少于 2 个间隔时返回 null，宁可不给也不瞎猜。
 */
export function predictNextNewsReset(
  events: NewsResetEvent[],
  nowMs: number = Date.now(),
): NewsResetPrediction | null {
  const today = newsResetDayKey(new Date(nowMs).toISOString()) ?? ''
  const days = confirmedResetDays(events)
  // 只看近 90 天的已确认重置：几个月没重置过的服务（如 Claude 只有重置卡）不再拿陈年间隔硬算窗口。
  const source = today ? days.filter((day) => day >= addNewsResetDays(today, -89)) : days
  if (source.length < 3) return null
  const intervals: number[] = []
  for (let i = 1; i < source.length; i += 1) {
    const prev = source[i - 1]
    const curr = source[i]
    if (!prev || !curr) continue
    const diff = diffNewsResetDays(prev, curr)
    if (diff >= 1 && diff <= 45) intervals.push(diff)
  }
  if (intervals.length < 2) return null
  const sorted = [...intervals].sort((a, b) => a - b)
  const p25 = Math.max(1, Math.round(quantile(sorted, 0.25)))
  const p50 = Math.max(1, Math.round(quantile(sorted, 0.5)))
  const p75 = Math.max(p50, Math.round(quantile(sorted, 0.75)))
  const lastDay = source[source.length - 1]
  if (!lastDay) return null
  let windowStartDay = addNewsResetDays(lastDay, p25)
  let windowEndDay = addNewsResetDays(lastDay, p75)
  let pointDay = addNewsResetDays(lastDay, p50)
  // 推算窗口已过去但一直没有新重置：按中位间隔向后滚动，给出「下一个」预计窗口，避免展示过期日期误导用户。
  if (today && windowEndDay < today) {
    const overdueDays = diffNewsResetDays(windowEndDay, today)
    const steps = Math.max(1, Math.ceil(overdueDays / p50))
    const shift = steps * p50
    windowStartDay = addNewsResetDays(windowStartDay, shift)
    windowEndDay = addNewsResetDays(windowEndDay, shift)
    pointDay = addNewsResetDays(pointDay, shift)
  }
  return {
    windowStartDay,
    windowEndDay,
    pointDay,
    confidence: intervals.length >= 6 ? 'high' : intervals.length >= 3 ? 'medium' : 'low',
    sampleSize: intervals.length,
  }
}

export interface NewsResetDaySummary {
  id: string
  kind: NewsResetEventKind
  statusKey: NewsResetStatusKey
  title: string
  pending: boolean
}

export interface NewsResetCalendarCell {
  date: string
  day: number
  inMonth: boolean
  isToday: boolean
  items: NewsResetDaySummary[]
}

export function buildNewsResetDayMap(
  events: NewsResetEvent[],
  nowMs: number = Date.now(),
): Map<string, NewsResetDaySummary[]> {
  const map = new Map<string, NewsResetDaySummary[]>()
  for (const event of events) {
    if (!event.day) continue
    const list = map.get(event.day) ?? []
    list.push({
      id: event.id,
      kind: event.kind,
      statusKey: event.statusKey,
      title: event.displayLabel ?? event.title ?? (event.kind === 'credit' ? '重置卡' : '额度重置'),
      pending: isNewsResetEventPending(event, nowMs),
    })
    map.set(event.day, list)
  }
  return map
}

/** 月历（周一开头，7 列）；month 为 0-11。只拼日期格子，事件标记由调用方按日查表。 */
export function buildNewsResetCalendar(
  year: number,
  month: number,
  todayKey: string | null,
): NewsResetCalendarCell[][] {
  const firstOfMonth = Date.UTC(year, month, 1)
  const weekday = new Date(firstOfMonth).getUTCDay() // 0=周日
  const offsetToMonday = (weekday + 6) % 7
  const gridStart = firstOfMonth - offsetToMonday * 86_400_000
  const weeks: NewsResetCalendarCell[][] = []
  for (let w = 0; w < 6; w += 1) {
    const cells: NewsResetCalendarCell[] = []
    for (let d = 0; d < 7; d += 1) {
      const ms = gridStart + (w * 7 + d) * 86_400_000
      const dt = new Date(ms)
      const date = dt.toISOString().slice(0, 10)
      cells.push({
        date,
        day: dt.getUTCDate(),
        inMonth: dt.getUTCMonth() === month,
        isToday: Boolean(todayKey && date === todayKey),
        items: [],
      })
    }
    // 最后一行整行都在下个月时就不展示，避免 6 行固定撑高
    if (w === 5 && cells.every((cell) => !cell.inMonth)) break
    weeks.push(cells)
  }
  return weeks
}

export interface NewsResetProviderSummary {
  id: NewsResetProviderId
  label: string
  service: string
  accent: NewsResetAccent
  available: boolean
  eventCount: number
  pendingCount: number
  latestEvent: NewsResetEvent | null
  upcoming: NewsResetEvent[]
  stats: NewsResetStats
  prediction: NewsResetPrediction | null
  checkedAt: string | null
  fetchedAt: string | null
  lastError: string | null
  /** 最近一次成功同步已超过 3 小时（仍展示旧快照，页面提示数据可能滞后）。 */
  stale: boolean
}

export interface NewsResetTimelineItem {
  provider: NewsResetProviderId
  label: string
  eventId: string
  kind: NewsResetEventKind
  statusKey: NewsResetStatusKey
  day: string | null
  title: string
  time: string | null
}

export interface NewsResetOverview {
  generatedAt: string
  providers: NewsResetProviderSummary[]
  pending: NewsResetTimelineItem[]
  timeline: NewsResetTimelineItem[]
}

export interface NewsResetProviderDetail {
  provider: NewsResetProviderMeta
  snapshot: NewsResetSnapshot
  stats: NewsResetStats
  prediction: NewsResetPrediction | null
  fetchedAt: string | null
  lastError: string | null
  stale: boolean
}

function timelineItemOf(provider: NewsResetProviderMeta, event: NewsResetEvent): NewsResetTimelineItem {
  return {
    provider: provider.id,
    label: provider.label,
    eventId: event.id,
    kind: event.kind,
    statusKey: event.statusKey,
    day: event.day,
    title: event.displayLabel ?? event.title ?? (event.kind === 'credit' ? '重置卡' : '额度重置'),
    time: event.confirmedAt ?? event.createdAt ?? event.schedule?.from ?? null,
  }
}

/** 把各服务快照汇总成总览（服务端计算，客户端直接渲染；客户端另有 normalizeNewsResetOverview 兜底）。 */
export function buildNewsResetOverview(
  rows: Array<{
    provider: NewsResetProviderId
    snapshot: unknown
    fetchedAt: string | null
    lastError: string | null
  }>,
  nowMs: number = Date.now(),
): NewsResetOverview {
  const byId = new Map(rows.map((row) => [row.provider, row]))
  const providers: NewsResetProviderSummary[] = []
  const pending: NewsResetTimelineItem[] = []
  const timeline: NewsResetTimelineItem[] = []
  for (const meta of NEWS_RESET_PROVIDERS) {
    const row = byId.get(meta.id)
    const snapshot = normalizeNewsResetSnapshot(row?.snapshot)
    const stats = buildNewsResetStats(snapshot.events, nowMs)
    const prediction = predictNextNewsReset(snapshot.events, nowMs)
    const upcoming = snapshot.events
      .filter((event) => isNewsResetEventPending(event, nowMs))
      .sort((a, b) => (a.schedule?.from ?? a.day ?? '').localeCompare(b.schedule?.from ?? b.day ?? ''))
    for (const event of upcoming) pending.push(timelineItemOf(meta, event))
    const confirmed = snapshot.events.filter(isNewsResetEventConfirmed).slice(0, 6)
    for (const event of confirmed) timeline.push(timelineItemOf(meta, event))
    providers.push({
      id: meta.id,
      label: meta.label,
      service: meta.service,
      accent: meta.accent,
      available: snapshot.events.length > 0 || snapshot.activities.length > 0,
      eventCount: snapshot.events.length,
      pendingCount: upcoming.length,
      latestEvent: snapshot.events[0] ?? null,
      upcoming,
      stats,
      prediction,
      checkedAt: snapshot.checkedAt,
      fetchedAt: row?.fetchedAt ?? null,
      lastError: row?.lastError ?? null,
      stale: !row?.fetchedAt || nowMs - Date.parse(row.fetchedAt) > 3 * 3600_000,
    })
  }
  timeline.sort((a, b) => (b.day ?? '').localeCompare(a.day ?? '') || (b.time ?? '').localeCompare(a.time ?? ''))
  return { generatedAt: new Date(nowMs).toISOString(), providers, pending, timeline: timeline.slice(0, 24) }
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(asRecord).filter((r): r is Record<string, unknown> => Boolean(r)) : []
}

/** 宽容归一总览响应（客户端兜底：字段缺失/类型不对也不至于白屏）。 */
export function normalizeNewsResetOverview(raw: unknown): NewsResetOverview {
  const rec = asRecord(raw) ?? {}
  const fallback = buildNewsResetOverview([], Date.now())
  const providersRaw = asRecordArray(rec.providers)
  if (providersRaw.length === 0) return fallback
  const byId = new Map(providersRaw.map((p) => [String(p.id ?? ''), p]))
  const providers = fallback.providers.map((base): NewsResetProviderSummary => {
    const row = byId.get(base.id)
    if (!row) return base
    const statsRaw = asRecord(row.stats) ?? {}
    const predRaw = asRecord(row.prediction)
    return {
      ...base,
      available: row.available === true,
      eventCount: Number(row.eventCount ?? 0) || 0,
      pendingCount: Number(row.pendingCount ?? 0) || 0,
      checkedAt: asString(row.checkedAt, 40),
      fetchedAt: asString(row.fetchedAt, 40),
      lastError: asString(row.lastError, 300),
      stale: row.stale === true,
      stats: {
        windowDays: Number(statsRaw.windowDays ?? base.stats.windowDays) || 90,
        resetCount: Number(statsRaw.resetCount ?? 0) || 0,
        creditCount: Number(statsRaw.creditCount ?? 0) || 0,
        avgIntervalDays: asNumber(statsRaw.avgIntervalDays),
        medianIntervalDays: asNumber(statsRaw.medianIntervalDays),
        lastResetDay: asString(statsRaw.lastResetDay, 10),
        daysSinceLastReset: asNumber(statsRaw.daysSinceLastReset),
      },
      prediction: predRaw
        ? {
            windowStartDay: asString(predRaw.windowStartDay, 10) ?? '',
            windowEndDay: asString(predRaw.windowEndDay, 10) ?? '',
            pointDay: asString(predRaw.pointDay, 10) ?? '',
            confidence:
              predRaw.confidence === 'high' || predRaw.confidence === 'medium'
                ? predRaw.confidence
                : 'low',
            sampleSize: Number(predRaw.sampleSize ?? 0) || 0,
          }
        : null,
    }
  })
  const toTimeline = (value: unknown): NewsResetTimelineItem[] =>
    asRecordArray(value)
      .map((item): NewsResetTimelineItem | null => {
        const providerId = normalizeNewsResetProviderId(item.provider)
        const meta = providerId ? PROVIDER_MAP.get(providerId) : null
        if (!providerId || !meta) return null
        const kind = item.kind === 'credit' ? 'credit' : 'reset'
        const statusKeyRaw = String(item.statusKey ?? 'unknown')
        const statusKey: NewsResetStatusKey = (
          ['confirmed', 'scheduled', 'rumored', 'expired'] as readonly string[]
        ).includes(statusKeyRaw)
          ? (statusKeyRaw as NewsResetStatusKey)
          : 'unknown'
        return {
          provider: providerId,
          label: meta.label,
          eventId: String(item.eventId ?? ''),
          kind,
          statusKey,
          day: asString(item.day, 10),
          title: String(item.title ?? (kind === 'credit' ? '重置卡' : '额度重置')),
          time: asString(item.time, 40),
        }
      })
      .filter((item): item is NewsResetTimelineItem => Boolean(item))
  return {
    generatedAt: asString(rec.generatedAt, 40) ?? fallback.generatedAt,
    providers,
    pending: toTimeline(rec.pending),
    timeline: toTimeline(rec.timeline),
  }
}

/** 宽容归一单服务详情响应。 */
export function normalizeNewsResetDetail(raw: unknown, providerId: NewsResetProviderId): NewsResetProviderDetail {
  const meta = (PROVIDER_MAP.get(providerId) ?? NEWS_RESET_PROVIDERS[0]) as NewsResetProviderMeta
  const rec = asRecord(raw) ?? {}
  const snapshot = normalizeNewsResetSnapshot(rec.snapshot ?? rec)
  const nowMs = Date.now()
  const statsRaw = asRecord(rec.stats)
  const stats: NewsResetStats = statsRaw
    ? {
        windowDays: Number(statsRaw.windowDays ?? 90) || 90,
        resetCount: Number(statsRaw.resetCount ?? 0) || 0,
        creditCount: Number(statsRaw.creditCount ?? 0) || 0,
        avgIntervalDays: asNumber(statsRaw.avgIntervalDays),
        medianIntervalDays: asNumber(statsRaw.medianIntervalDays),
        lastResetDay: asString(statsRaw.lastResetDay, 10),
        daysSinceLastReset: asNumber(statsRaw.daysSinceLastReset),
      }
    : buildNewsResetStats(snapshot.events, nowMs)
  const predRaw = asRecord(rec.prediction)
  const prediction: NewsResetPrediction | null = predRaw
    ? {
        windowStartDay: asString(predRaw.windowStartDay, 10) ?? '',
        windowEndDay: asString(predRaw.windowEndDay, 10) ?? '',
        pointDay: asString(predRaw.pointDay, 10) ?? '',
        confidence:
          predRaw.confidence === 'high' || predRaw.confidence === 'medium' ? predRaw.confidence : 'low',
        sampleSize: Number(predRaw.sampleSize ?? 0) || 0,
      }
    : predictNextNewsReset(snapshot.events, nowMs)
  return {
    provider: meta,
    snapshot,
    stats,
    prediction,
    fetchedAt: asIso(rec.fetchedAt),
    lastError: asString(rec.lastError, 300),
    stale: rec.stale === true,
  }
}

export const NEWS_RESET_STATUS_LABELS: Record<NewsResetStatusKey, string> = {
  confirmed: '已确认',
  scheduled: '已预告',
  rumored: '待核实',
  expired: '已过期',
  unknown: '进行中',
}

export const NEWS_RESET_CONFIDENCE_LABELS: Record<NewsResetPrediction['confidence'], string> = {
  high: '样本充足',
  medium: '参考',
  low: '样本偏少',
}

/** 给 Agent 看的单服务 Markdown 版（AIHOT 每个榜单/重置页都有 .md，我们同样提供且带推算窗口与统计）。 */
export function renderNewsResetProviderMarkdown(detail: NewsResetProviderDetail): string {
  const { provider, snapshot, stats, prediction } = detail
  const lines: string[] = []
  lines.push(`# ${provider.service} 额度重置记录`)
  lines.push('')
  lines.push(`> 数据更新时间：${detail.fetchedAt ?? snapshot.checkedAt ?? '未知'} · 北京时间（UTC+8）`)
  lines.push('')
  lines.push(`## 近 ${stats.windowDays} 天统计`)
  lines.push('')
  lines.push(`- 额度重置：${stats.resetCount} 次`)
  lines.push(`- 重置卡发放：${stats.creditCount} 次`)
  lines.push(
    `- 平均间隔：${stats.avgIntervalDays === null ? '样本不足' : `${stats.avgIntervalDays} 天`}（中位 ${stats.medianIntervalDays === null ? '样本不足' : `${stats.medianIntervalDays} 天`}）`,
  )
  lines.push(`- 上次重置：${stats.lastResetDay ?? '暂无记录'}${stats.daysSinceLastReset === null ? '' : `（${stats.daysSinceLastReset} 天前）`}`)
  if (prediction) {
    lines.push(
      `- 下次可能窗口（按历史间隔推算，非官方预告）：${prediction.windowStartDay} ~ ${prediction.windowEndDay}，最可能 ${prediction.pointDay}`,
    )
  } else {
    lines.push('- 下次可能窗口：已确认重置样本不足 3 次，暂不推算（推算仅供参考，非官方预告）')
  }
  lines.push('')
  lines.push('## 事件列表')
  lines.push('')
  for (const event of snapshot.events.slice(0, 60)) {
    const kind = event.kind === 'credit' ? '重置卡' : '额度重置'
    const status = NEWS_RESET_STATUS_LABELS[event.statusKey]
    lines.push(`- ${event.day ?? '未知日期'} · ${kind} · ${status} · ${event.displayLabel ?? event.title ?? ''}`.trimEnd())
    const post = event.posts[0]
    if (post?.text) lines.push(`  - 原帖：${post.text.replace(/\s+/g, ' ').slice(0, 300)}`)
  }
  return lines.join('\n')
}

/** 给 Agent 看的五家总览 Markdown。 */
export function renderNewsResetOverviewMarkdown(overview: NewsResetOverview): string {
  const lines: string[] = ['# 五家 AI 额度重置监控总览', '']
  // 时间戳取各服务最近一次成功同步时间（而非请求时刻），让 Markdown 内容在两次同步之间保持稳定、ETag 可命中 304。
  const stamps = overview.providers
    .map((item) => item.fetchedAt ?? item.checkedAt)
    .filter((stamp): stamp is string => Boolean(stamp))
    .sort()
  const stamp = stamps[stamps.length - 1] ?? overview.generatedAt
  lines.push(`> 数据更新时间：${stamp} · 北京时间（UTC+8）`)
  lines.push('')
  for (const item of overview.providers) {
    const pred = item.prediction
      ? `下次可能窗口 ${item.prediction.windowStartDay} ~ ${item.prediction.windowEndDay}（推算）`
      : '下次窗口：样本不足'
    lines.push(
      `- **${item.service}**：近 ${item.stats.windowDays} 天 ${item.stats.resetCount} 次重置、${item.stats.creditCount} 次重置卡；上次 ${item.stats.lastResetDay ?? '暂无'}；${pred}`,
    )
  }
  if (overview.pending.length > 0) {
    lines.push('', '## 待生效预告', '')
    for (const item of overview.pending) lines.push(`- [${item.label}] ${item.day ?? '时间待定'} · ${item.title}`)
  }
  return lines.join('\n')
}
