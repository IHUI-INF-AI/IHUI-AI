// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/** 自动成刊共享内核：日报规则编排、周报/月报汇编、模型总述/导读校验与 Markdown 输出。 */

export type NewsIssueKind = 'daily' | 'weekly' | 'monthly'

export interface NewsIssueCandidate {
  id: string
  title: string
  summary: string
  url: string
  sourceName: string
  sourceTier: 'T1' | 'T1_5' | 'T2'
  score: number
  selected: boolean
  publishedAt: string | null
  clusterId?: string
  category?: string
  isProgress?: boolean
  /** 同事件聚簇内报道总数与独立来源数，用于重要度排序与历史跟进门槛。 */
  clusterSize?: number
  clusterSourceCount?: number
}

export interface NewsIssueItem {
  id: string
  title: string
  summary: string
  reason: string
  url: string
  sourceName: string
  sourceTier: 'T1' | 'T1_5' | 'T2'
  score: number
  category: string
  publishedAt: string | null
  clusterId?: string
  isProgress: boolean
  recurring?: boolean
  appearances?: number
}

export interface NewsIssueSection {
  key: string
  title: string
  intro: string
  items: NewsIssueItem[]
}

export interface NewsEngineIssue {
  kind: NewsIssueKind
  period: string
  title: string
  overview: string
  highlights: string[]
  sections: NewsIssueSection[]
  /** 正文之外的快讯：超出正文配额或同源限流后的次要动态。 */
  flashes: NewsIssueItem[]
  itemCount: number
  sourceCount: number
  model: string
  generatedAt: string
}

export const NEWS_ISSUE_KIND_LABELS: Record<NewsIssueKind, string> = {
  daily: '日报',
  weekly: '周报',
  monthly: '月报',
}

export const NEWS_ISSUE_MAX_ITEMS: Record<NewsIssueKind, number> = {
  daily: 12,
  weekly: 20,
  monthly: 30,
}

/** 日报正文最多 12 条、同一信源正文最多 2 条，其余最多 10 条进入快讯。 */
export const NEWS_ISSUE_DAILY_MAX_FLASHES = 10
export const NEWS_ISSUE_DAILY_MAX_PER_SOURCE = 2
/** 最近 7 期日报已经报过的事件默认不再重复，只有明确新进展才允许跟进。 */
export const NEWS_ISSUE_REPEAT_LOOKBACK_DAYS = 7
/** 非官方一手进展至少需要 4 家独立来源同时报道才重新进入日报。 */
export const NEWS_ISSUE_FOLLOWUP_MIN_SOURCES = 4

const SHANGHAI_OFFSET_MS = 8 * 3_600_000
const SECTION_META: ReadonlyArray<{ key: string; title: string }> = [
  { key: 'headlines', title: '今日要闻' },
  { key: 'models', title: '模型与产品' },
  { key: 'opensource', title: '开源与研究' },
  { key: 'industry', title: '行业与资本' },
  { key: 'more', title: '更多动态' },
]

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function shanghaiDateParts(date: Date): { y: number; m: number; d: number } {
  const shifted = new Date(date.getTime() + SHANGHAI_OFFSET_MS)
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth() + 1, d: shifted.getUTCDate() }
}

/** 将任意时间格式化为北京时间日期 YYYY-MM-DD。 */
export function formatNewsIssueDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return ''
  const p = shanghaiDateParts(d)
  return `${p.y}-${pad2(p.m)}-${pad2(p.d)}`
}

/** 返回指定时间所在 ISO 周（北京时间），例如 2026-W52。 */
export function newsIssueIsoWeek(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const p = shanghaiDateParts(d)
  const utc = Date.UTC(p.y, p.m - 1, p.d)
  const day = new Date(utc).getUTCDay() || 7
  const thursday = new Date(utc + (4 - day) * 86_400_000)
  const year = thursday.getUTCFullYear()
  const yearStart = Date.UTC(year, 0, 1)
  const week = Math.ceil(((thursday.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${year}-W${pad2(week)}`
}

export function newsIssuePeriodOf(kind: NewsIssueKind, date: Date | string = new Date()): string {
  if (kind === 'daily') return formatNewsIssueDate(date)
  if (kind === 'weekly') return newsIssueIsoWeek(date)
  return formatNewsIssueDate(date).slice(0, 7)
}

/** 计算指定期号的北京时间起止毫秒区间 [start, end)。 */
export function newsIssueRangeMs(kind: NewsIssueKind, period: string): { start: number; end: number } | null {
  if (kind === 'daily') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(period)
    if (!m) return null
    const start = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - SHANGHAI_OFFSET_MS
    return { start, end: start + 86_400_000 }
  }
  if (kind === 'monthly') {
    const m = /^(\d{4})-(\d{2})$/.exec(period)
    if (!m) return null
    const y = Number(m[1])
    const month = Number(m[2])
    const start = Date.UTC(y, month - 1, 1) - SHANGHAI_OFFSET_MS
    const end = Date.UTC(y, month, 1) - SHANGHAI_OFFSET_MS
    return { start, end }
  }
  const m = /^(\d{4})-W(\d{2})$/.exec(period)
  if (!m) return null
  const year = Number(m[1])
  const week = Number(m[2])
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const jan4Day = jan4.getUTCDay() || 7
  const week1Monday = jan4.getTime() - (jan4Day - 1) * 86_400_000
  const mondayUtc = week1Monday + (week - 1) * 7 * 86_400_000
  const start = mondayUtc - SHANGHAI_OFFSET_MS
  return { start, end: start + 7 * 86_400_000 }
}

/** 上一个完整自然日/自然周/自然月（北京时间），用于定时出刊。 */
export function previousNewsIssuePeriod(kind: NewsIssueKind, now: Date = new Date()): string {
  if (kind === 'daily') return formatNewsIssueDate(new Date(now.getTime() - 86_400_000))
  if (kind === 'weekly') {
    const day = new Date(now.getTime() + SHANGHAI_OFFSET_MS).getUTCDay() || 7
    return newsIssueIsoWeek(new Date(now.getTime() - day * 86_400_000))
  }
  const p = shanghaiDateParts(now)
  const prevMonth = new Date(Date.UTC(p.y, p.m - 2, 1))
  return `${prevMonth.getUTCFullYear()}-${pad2(prevMonth.getUTCMonth() + 1)}`
}

const CATEGORY_RULES: ReadonlyArray<{ key: string; pattern: RegExp }> = [
  { key: 'models', pattern: /(模型|大模型|GPT|Claude|Gemini|Llama|Qwen|DeepSeek|多模态|推理|上下文|模型发布)/i },
  { key: 'opensource', pattern: /(开源|GitHub|仓库|论文|研究|评测|基准|算法|框架|LangChain|Agent)/i },
  { key: 'industry', pattern: /(融资|并购|收购|上市|股价|营收|利润|投资|政策|监管|合作|芯片|算力|数据中心)/i },
]

export function classifyNewsIssueCategory(candidate: Pick<NewsIssueCandidate, 'title' | 'summary' | 'category'>): string {
  const explicit = candidate.category?.trim()
  if (explicit) {
    if (/模型|产品/.test(explicit)) return 'models'
    if (/开源|研究|评测/.test(explicit)) return 'opensource'
    if (/融资|并购|政策|行业|动态/.test(explicit)) return 'industry'
  }
  const text = `${candidate.title} ${candidate.summary}`
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(text)) return rule.key
  }
  return 'more'
}

function normalizeIssueTitle(title: string): string {
  return title.toLowerCase().replace(/[\s\-_·:：,，。.!！?？()（）【】\[\]]+/g, '').slice(0, 64)
}

function eventKeyOf(item: {
  clusterId?: string
  url?: string
  title?: string
  id?: string
}): string {
  return (
    item.clusterId?.trim() ||
    item.url?.trim() ||
    (item.title ? normalizeIssueTitle(item.title) : '') ||
    item.id ||
    ''
  )
}

function toIssueItem(candidate: NewsIssueCandidate, reason = ''): NewsIssueItem {
  const clusterId = candidate.clusterId?.trim()
  return {
    id: candidate.id,
    title: candidate.title.trim(),
    summary: candidate.summary.trim().slice(0, 260),
    reason,
    url: candidate.url,
    sourceName: candidate.sourceName,
    sourceTier: candidate.sourceTier,
    score: candidate.score,
    category: candidate.category?.trim() || '',
    publishedAt: candidate.publishedAt,
    ...(clusterId ? { clusterId } : {}),
    isProgress: Boolean(candidate.isProgress),
  }
}

function issueHistoryKeys(previousIssues: NewsEngineIssue[]): Set<string> {
  const keys = new Set<string>()
  const remember = (item: Pick<NewsIssueItem, 'clusterId' | 'url' | 'title'>) => {
    const key = eventKeyOf(item)
    if (key) keys.add(key)
    if (item.url?.trim()) keys.add(item.url.trim())
    if (item.title?.trim()) keys.add(normalizeIssueTitle(item.title))
  }
  for (const issue of previousIssues) {
    for (const section of issue.sections) {
      for (const item of section.items) remember(item)
    }
    for (const item of issue.flashes ?? []) remember(item)
  }
  return keys
}

function wasReportedRecently(candidate: NewsIssueCandidate, historyKeys: Set<string>): boolean {
  return (
    historyKeys.has(eventKeyOf(candidate)) ||
    Boolean(candidate.url?.trim() && historyKeys.has(candidate.url.trim())) ||
    historyKeys.has(normalizeIssueTitle(candidate.title))
  )
}

function importanceScoreOf(candidate: NewsIssueCandidate): number {
  const coverage = Math.max(0, (candidate.clusterSourceCount ?? 1) - 1)
  const coverageBonus = Math.min(6, coverage * 2)
  const officialBonus = candidate.sourceTier === 'T1' ? 2 : 0
  const minorFollowUpPenalty =
    candidate.isProgress && (candidate.clusterSourceCount ?? 1) < NEWS_ISSUE_FOLLOWUP_MIN_SOURCES ? 2 : 0
  return candidate.score + coverageBonus + officialBonus - minorFollowUpPenalty
}

function mergeClusterCandidate(prev: NewsIssueCandidate, item: NewsIssueCandidate): NewsIssueCandidate {
  const representative =
    item.score > prev.score || (item.score === prev.score && item.sourceTier < prev.sourceTier)
      ? item
      : prev
  return {
    ...representative,
    clusterSize: Math.max(prev.clusterSize ?? 1, item.clusterSize ?? 1),
    clusterSourceCount: Math.max(prev.clusterSourceCount ?? 1, item.clusterSourceCount ?? 1),
    isProgress: Boolean(prev.isProgress || item.isProgress),
  }
}

function buildHeuristicNarrative(issue: NewsEngineIssue): string {
  const topTitles = issue.highlights.slice(0, 3).join('、')
  const label = NEWS_ISSUE_KIND_LABELS[issue.kind]
  if (issue.itemCount === 0) {
    return `${label} ${issue.period} 暂无达到收录标准的要闻，建议关注下一期更新。`
  }
  const flashNote = issue.flashes.length > 0 ? `，另附 ${issue.flashes.length} 条快讯` : ''
  return `${label} ${issue.period} 共收录 ${issue.itemCount} 条要闻${flashNote}，覆盖 ${issue.sourceCount} 家信源。${topTitles ? `焦点集中在：${topTitles}。` : ''}以下按主题分栏，一事一条，同一事件只保留最高分报道。`
}

/**
 * 规则编排日报（编辑部 2.0）：
 * - 一事一条，同一事件只保留最权威报道；
 * - 最近 7 期已报事件默认不再重复，只有明确新进展（官方一手或 ≥4 家独立来源）才允许跟进；
 * - 正文最多 12 条、同一信源最多 2 条，其余最多 10 条进入快讯；
 * - 按重要度（评分 + 多源覆盖 + 官方一手）排序，前 3 条进入头条区。
 */
export function buildDailyNewsIssue(
  candidates: NewsIssueCandidate[],
  options: { date?: Date | string; period?: string; previousIssues?: NewsEngineIssue[] } = {},
): NewsEngineIssue {
  const date = options.date ?? new Date()
  const period = options.period ?? newsIssuePeriodOf('daily', date)
  const range = newsIssueRangeMs('daily', period)
  const nowMs = date instanceof Date ? date.getTime() : new Date(date).getTime()
  const inRange = range
    ? candidates.filter((item) => {
        const ts = Date.parse(item.publishedAt ?? '')
        return Number.isFinite(ts) && ts >= range.start && ts < range.end
      })
    : candidates
  const selectedPool = inRange.filter((item) => item.selected || item.score >= 80)
  const pool =
    selectedPool.length >= 3
      ? selectedPool
      : [...inRange].sort((a, b) => b.score - a.score).slice(0, Math.max(3, selectedPool.length))

  const byCluster = new Map<string, NewsIssueCandidate>()
  for (const item of pool) {
    const key = eventKeyOf(item)
    const prev = byCluster.get(key)
    if (!prev) byCluster.set(key, { ...item })
    else byCluster.set(key, mergeClusterCandidate(prev, item))
  }

  const historyKeys = issueHistoryKeys(options.previousIssues ?? [])
  const ranked: Array<{ candidate: NewsIssueCandidate; followUp: boolean }> = []
  for (const candidate of byCluster.values()) {
    const seenRecently = wasReportedRecently(candidate, historyKeys)
    if (seenRecently) {
      const hasMeaningfulFollowUp =
        Boolean(candidate.isProgress) &&
        (candidate.sourceTier === 'T1' ||
          (candidate.clusterSourceCount ?? 1) >= NEWS_ISSUE_FOLLOWUP_MIN_SOURCES)
      if (!hasMeaningfulFollowUp) continue
    }
    ranked.push({ candidate, followUp: seenRecently })
  }
  ranked.sort(
    (a, b) =>
      importanceScoreOf(b.candidate) - importanceScoreOf(a.candidate) ||
      b.candidate.score - a.candidate.score ||
      (b.candidate.publishedAt ?? '').localeCompare(a.candidate.publishedAt ?? ''),
  )

  const main: Array<{ candidate: NewsIssueCandidate; followUp: boolean }> = []
  const overflow: Array<{ candidate: NewsIssueCandidate; followUp: boolean }> = []
  const sourceUsage = new Map<string, number>()
  for (const entry of ranked) {
    const sourceKey = entry.candidate.sourceName.trim().toLowerCase() || entry.candidate.id
    const used = sourceUsage.get(sourceKey) ?? 0
    if (main.length < NEWS_ISSUE_MAX_ITEMS.daily && used < NEWS_ISSUE_DAILY_MAX_PER_SOURCE) {
      main.push(entry)
      sourceUsage.set(sourceKey, used + 1)
    } else if (overflow.length < NEWS_ISSUE_DAILY_MAX_FLASHES) {
      overflow.push(entry)
    }
  }

  const sectionBuckets = new Map<string, NewsIssueItem[]>()
  main.forEach((entry, index) => {
    const key = index < 3 ? 'headlines' : classifyNewsIssueCategory(entry.candidate)
    const bucket = sectionBuckets.get(key) ?? []
    bucket.push(
      toIssueItem(
        entry.candidate,
        entry.followUp ? '此前已报道，本期确认有新进展' : entry.candidate.isProgress ? '事件最新进展' : '',
      ),
    )
    sectionBuckets.set(key, bucket)
  })
  const sections: NewsIssueSection[] = []
  for (const meta of SECTION_META) {
    const items = sectionBuckets.get(meta.key)
    if (!items || items.length === 0) continue
    sections.push({
      key: meta.key,
      title: meta.title,
      intro: `本期「${meta.title}」收录 ${items.length} 条，按重要度从高到低排列。`,
      items,
    })
  }
  const flashes = overflow.map((entry) =>
    toIssueItem(
      entry.candidate,
      entry.followUp ? '此前已报道，本期确认有新进展' : entry.candidate.isProgress ? '事件最新进展' : '快讯',
    ),
  )
  const sourceNames = new Set([
    ...main.map((entry) => entry.candidate.sourceName),
    ...overflow.map((entry) => entry.candidate.sourceName),
  ])
  const issue: NewsEngineIssue = {
    kind: 'daily',
    period,
    title: `AI 情报日报 · ${period}`,
    overview: '',
    highlights: main.slice(0, 3).map((entry) => entry.candidate.title),
    sections,
    flashes,
    itemCount: main.length,
    sourceCount: sourceNames.size,
    model: 'rule',
    generatedAt: new Date(nowMs).toISOString(),
  }
  issue.overview = buildHeuristicNarrative(issue)
  return issue
}

/** 将多期日报汇编为周报/月报：一事一条、重复出现的事件合并计分并标注持续跟踪。 */
export function buildPeriodNewsIssue(
  kind: 'weekly' | 'monthly',
  period: string,
  dailyIssues: NewsEngineIssue[],
  options: { generatedAt?: string } = {},
): NewsEngineIssue {
  const range = newsIssueRangeMs(kind, period)
  const inRange = range
    ? dailyIssues.filter((issue) => {
        const ts = Date.parse(`${issue.period}T00:00:00+08:00`)
        return Number.isFinite(ts) && ts >= range.start && ts < range.end
      })
    : dailyIssues
  const byKey = new Map<
    string,
    {
      item: NewsIssueItem
      count: number
      scoreTotal: number
      days: Set<string>
      placementTotal: number
    }
  >()
  for (const issue of inRange) {
    const entriesOfIssue: Array<{ item: NewsIssueItem; placement: number }> = []
    for (const section of issue.sections) {
      section.items.forEach((item, index) => {
        const placement = section.key === 'headlines' ? (index === 0 ? 3 : 2) : 1
        entriesOfIssue.push({ item, placement })
      })
    }
    for (const item of issue.flashes ?? []) entriesOfIssue.push({ item, placement: 1 })
    const seenInIssue = new Set<string>()
    for (const { item, placement } of entriesOfIssue) {
      const key = eventKeyOf(item)
      if (!key || seenInIssue.has(key)) continue
      seenInIssue.add(key)
      const prev = byKey.get(key)
      if (prev) {
        prev.count += 1
        prev.scoreTotal += item.score
        prev.days.add(issue.period)
        prev.placementTotal += placement
        if (item.score > prev.item.score) prev.item = item
      } else {
        byKey.set(key, {
          item,
          count: 1,
          scoreTotal: item.score,
          days: new Set([issue.period]),
          placementTotal: placement,
        })
      }
    }
  }
  const entries = [...byKey.values()]
    .map((entry) => ({
      ...entry,
      count: entry.days.size,
      finalScore: Math.min(
        100,
        Math.round(
          entry.scoreTotal / Math.max(1, entry.count) +
            (entry.days.size - 1) * 5 +
            (entry.placementTotal / Math.max(1, entry.count)) * 1.5,
        ),
      ),
    }))
    .sort(
      (a, b) =>
        b.finalScore - a.finalScore ||
        b.days.size - a.days.size ||
        b.placementTotal - a.placementTotal,
    )
    .slice(0, NEWS_ISSUE_MAX_ITEMS[kind])
  const label = NEWS_ISSUE_KIND_LABELS[kind]
  const recurring = entries.filter((entry) => entry.days.size > 1)
  const top = entries.filter((entry) => entry.days.size === 1).slice(0, 8)
  const rest = entries.filter((entry) => entry.days.size === 1).slice(8)
  const toSection = (key: string, title: string, list: typeof entries, intro: string): NewsIssueSection | null => {
    if (list.length === 0) return null
    return {
      key,
      title,
      intro,
      items: list.map((entry) => ({
        ...entry.item,
        score: entry.finalScore,
        recurring: entry.days.size > 1,
        appearances: entry.days.size,
        reason: entry.days.size > 1 ? `在 ${entry.days.size} 期日报中持续出现` : entry.item.reason,
      })),
    }
  }
  const sections = [
    toSection('headlines', `${label}大事记`, top, `按事件重要度、日报版面位置与持续跟踪天数综合排序，共 ${top.length} 条。`),
    toSection('ongoing', '持续跟踪', recurring, '在多期日报中反复出现、值得持续跟踪的事件线。'),
    toSection('more', '更多动态', rest, '本期其余重要动态。'),
  ].filter((section): section is NewsIssueSection => Boolean(section))
  const issue: NewsEngineIssue = {
    kind,
    period,
    title: `AI 情报${label} · ${period}`,
    overview: '',
    highlights: entries.slice(0, 3).map((entry) => entry.item.title),
    sections,
    flashes: [],
    itemCount: entries.length,
    sourceCount: new Set(entries.map((entry) => entry.item.sourceName)).size,
    model: 'rule',
    generatedAt: options.generatedAt ?? new Date().toISOString(),
  }
  const days = inRange.length
  issue.overview = days === 0
    ? `${label} ${period} 暂无可汇编的日报。`
    : `${label} ${period} 汇编了 ${days} 期日报，共提炼 ${entries.length} 条要闻，覆盖 ${issue.sourceCount} 家信源。${issue.highlights[0] ? `最受关注的是：${issue.highlights[0]}。` : ''}`
  return issue
}

export interface NewsIssueNarrative {
  overview: string
  sectionIntros: Record<string, string>
}

export function parseNewsIssueNarrative(raw: string): NewsIssueNarrative | null {
  const text = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>
    const overview = typeof parsed.overview === 'string' ? parsed.overview.trim().slice(0, 800) : ''
    if (!overview) return null
    const intros: Record<string, string> = {}
    const rawIntros = parsed.sectionIntros
    if (rawIntros && typeof rawIntros === 'object' && !Array.isArray(rawIntros)) {
      for (const [key, value] of Object.entries(rawIntros as Record<string, unknown>)) {
        if (typeof value === 'string' && value.trim()) intros[key] = value.trim().slice(0, 240)
      }
    }
    return { overview, sectionIntros: intros }
  } catch {
    return null
  }
}

const ISSUE_GUARD_COMPANY_TERMS = [
  'OpenAI',
  'Anthropic',
  'Google',
  'DeepMind',
  'Microsoft',
  'Meta',
  'Apple',
  'Amazon',
  'NVIDIA',
  'DeepSeek',
  'Mistral',
  'Cohere',
  '阿里',
  '阿里巴巴',
  '腾讯',
  '字节跳动',
  '百度',
  '华为',
  '小米',
  '智谱',
  '月之暗面',
  '商汤',
  '科大讯飞',
]

function unsupportedIssueTerms(text: string, corpus: string): string[] {
  const corpusLower = corpus.toLowerCase()
  const corpusCompact = corpusLower.replace(/[\s\-_·:：,，。.!！?？()（）【】\[\]]+/g, '')
  const unsupported = new Set<string>()
  for (const token of text.match(/[A-Za-z][A-Za-z0-9]*(?:[._-][A-Za-z0-9]+)*/g) ?? []) {
    if (token.length < 2) continue
    if (!corpusLower.includes(token.toLowerCase())) unsupported.add(token)
  }
  for (const token of text.match(/(?<![A-Za-z0-9.])\d[\d,]*(?:\.\d+)?%?/g) ?? []) {
    const clean = token.replace(/,/g, '')
    const significant = clean.length >= 3 || clean.includes('.') || clean.includes('%')
    if (significant && !corpusLower.includes(clean) && !corpusCompact.includes(clean)) {
      unsupported.add(token)
    }
  }
  for (const company of ISSUE_GUARD_COMPANY_TERMS) {
    if (text.includes(company) && !corpus.includes(company)) unsupported.add(company)
  }
  return [...unsupported]
}

function issueCorpusOf(issue: NewsEngineIssue): string {
  const itemLine = (item: NewsIssueItem) => `${item.title}\n${item.summary}\n${item.sourceName}`
  return [
    issue.title,
    issue.period,
    ...issue.sections.flatMap((section) => [section.title, ...section.items.map(itemLine)]),
    ...(issue.flashes ?? []).map(itemLine),
  ].join('\n')
}

/** 校验模型总述/导读：出现清单外的机构、产品、版本号或显著数字时整段不使用。 */
export function validateNewsIssueNarrative(
  issue: NewsEngineIssue,
  narrative: NewsIssueNarrative,
): { overview: string; sectionIntros: Record<string, string>; rejected: string[] } {
  const corpus = issueCorpusOf(issue)
  const rejected: string[] = []
  let overview = narrative.overview
  const badOverview = unsupportedIssueTerms(overview, corpus)
  if (badOverview.length > 0) {
    rejected.push(`overview:${badOverview.join('、')}`)
    overview = issue.overview
  }
  const sectionIntros: Record<string, string> = {}
  for (const section of issue.sections) {
    const intro = narrative.sectionIntros[section.key]
    if (!intro) continue
    const badIntro = unsupportedIssueTerms(intro, corpus)
    if (badIntro.length > 0) {
      rejected.push(`${section.key}:${badIntro.join('、')}`)
      continue
    }
    sectionIntros[section.key] = intro
  }
  return { overview, sectionIntros, rejected }
}

export function applyNewsIssueNarrative(
  issue: NewsEngineIssue,
  narrative: NewsIssueNarrative,
  model: string,
): NewsEngineIssue {
  const checked = validateNewsIssueNarrative(issue, narrative)
  return {
    ...issue,
    overview: checked.overview,
    model,
    sections: issue.sections.map((section) => ({
      ...section,
      intro: checked.sectionIntros[section.key] ?? section.intro,
    })),
  }
}

export function newsIssueNarrativePrompt(issue: NewsEngineIssue): { system: string; user: string } {
  const outline = issue.sections
    .map((section) => `【${section.title}】\n${section.items.map((item) => `- ${item.title}（${item.sourceName}）`).join('\n')}`)
    .join('\n')
  const flashes = (issue.flashes ?? []).map((item) => `- ${item.title}（${item.sourceName}）`).join('\n')
  return {
    system:
      '你是 AI 情报周刊主编。只输出严格 JSON：{"overview":"不超过220字的本期总述","sectionIntros":{"栏目key":"不超过80字的栏目导读"}}。不得编造清单外的机构、产品、版本号或三位以上数字/百分比，不得改变任何事实；语气专业克制，中文。',
    user: `刊物：${issue.title}\n可用栏目 key：${issue.sections.map((s) => `${s.key}=${s.title}`).join('、')}\n要闻清单：\n${outline}${flashes ? `\n快讯清单：\n${flashes}` : ''}`,
  }
}

/** 把结构化刊物导出为可复制的 Markdown 全文。 */
export function newsIssueToMarkdown(issue: NewsEngineIssue): string {
  const lines: string[] = [`# ${issue.title}`, '', issue.overview, '']
  for (const section of issue.sections) {
    lines.push(`## ${section.title}`, '', `> ${section.intro}`, '')
    section.items.forEach((item, index) => {
      lines.push(`### ${index + 1}. ${item.title}`)
      if (item.summary) lines.push('', item.summary)
      lines.push('', `- 信源：${item.sourceName}（${item.sourceTier}） · 评分 ${item.score}`)
      if (item.reason) lines.push(`- 跟踪：${item.reason}`)
      if (item.url) lines.push(`- 原文：${item.url}`)
      lines.push('')
    })
  }
  if ((issue.flashes ?? []).length > 0) {
    lines.push('## 快讯', '')
    for (const item of issue.flashes) {
      lines.push(`- ${item.title}${item.sourceName ? ` — ${item.sourceName}` : ''}${item.url ? ` · ${item.url}` : ''}`)
    }
    lines.push('')
  }
  lines.push('---', '')
  lines.push(`由 IHUI-AI 自有信源引擎生成 · 自动成刊规则编排 · 模型：${issue.model}`)
  return lines.join('\n')
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function normalizeStoredIssueItem(entry: unknown): NewsIssueItem | null {
  const ir = asRecord(entry)
  const title = asString(ir.title)
  if (!title) return null
  const tierRaw = asString(ir.sourceTier, 'T2')
  const sourceTier: NewsIssueItem['sourceTier'] =
    tierRaw === 'T1' || tierRaw === 'T1_5' ? tierRaw : 'T2'
  const clusterId = asString(ir.clusterId)
  return {
    id: asString(ir.id),
    title,
    summary: asString(ir.summary),
    reason: asString(ir.reason),
    url: asString(ir.url),
    sourceName: asString(ir.sourceName, '未知信源'),
    sourceTier,
    score: typeof ir.score === 'number' ? ir.score : 0,
    category: asString(ir.category),
    publishedAt: asString(ir.publishedAt) || null,
    ...(clusterId ? { clusterId } : {}),
    isProgress: ir.isProgress === true,
    ...(typeof ir.recurring === 'boolean' ? { recurring: ir.recurring } : {}),
    ...(typeof ir.appearances === 'number' ? { appearances: ir.appearances } : {}),
  }
}

/** 读取持久化 payload 时做宽松校验，损坏数据直接返回 null。 */
export function normalizeNewsEngineIssue(raw: unknown): NewsEngineIssue | null {
  const r = asRecord(raw)
  const kindRaw = asString(r.kind)
  if (kindRaw !== 'daily' && kindRaw !== 'weekly' && kindRaw !== 'monthly') return null
  const period = asString(r.period)
  const title = asString(r.title)
  if (!period || !title) return null
  const sectionsRaw = Array.isArray(r.sections) ? r.sections : []
  const sections: NewsIssueSection[] = []
  for (const s of sectionsRaw) {
    const sr = asRecord(s)
    const key = asString(sr.key)
    const sectionTitle = asString(sr.title)
    if (!key || !sectionTitle) continue
    const itemsRaw = Array.isArray(sr.items) ? sr.items : []
    const items: NewsIssueItem[] = itemsRaw
      .map(normalizeStoredIssueItem)
      .filter((item): item is NewsIssueItem => Boolean(item))
    sections.push({ key, title: sectionTitle, intro: asString(sr.intro), items })
  }
  const flashesRaw = Array.isArray(r.flashes) ? r.flashes : []
  const flashes = flashesRaw
    .map(normalizeStoredIssueItem)
    .filter((item): item is NewsIssueItem => Boolean(item))
  return {
    kind: kindRaw,
    period,
    title,
    overview: asString(r.overview),
    highlights: Array.isArray(r.highlights)
      ? r.highlights.filter((v): v is string => typeof v === 'string').slice(0, 5)
      : [],
    sections,
    flashes,
    itemCount: typeof r.itemCount === 'number' ? r.itemCount : sections.reduce((sum, s) => sum + s.items.length, 0),
    sourceCount: typeof r.sourceCount === 'number' ? r.sourceCount : 0,
    model: asString(r.model, 'rule'),
    generatedAt: asString(r.generatedAt) || new Date().toISOString(),
  }
}