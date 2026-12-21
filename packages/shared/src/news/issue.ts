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

function toIssueItem(candidate: NewsIssueCandidate): NewsIssueItem {
  return {
    id: candidate.id,
    title: candidate.title.trim(),
    summary: candidate.summary.trim().slice(0, 260),
    reason: '',
    url: candidate.url,
    sourceName: candidate.sourceName,
    sourceTier: candidate.sourceTier,
    score: candidate.score,
    category: candidate.category?.trim() || '',
    publishedAt: candidate.publishedAt,
    isProgress: Boolean(candidate.isProgress),
  }
}

function buildHeuristicNarrative(issue: NewsEngineIssue): string {
  const topTitles = issue.highlights.slice(0, 3).join('、')
  const label = NEWS_ISSUE_KIND_LABELS[issue.kind]
  if (issue.itemCount === 0) {
    return `${label} ${issue.period} 暂无达到收录标准的要闻，建议关注下一期更新。`
  }
  return `${label} ${issue.period} 共收录 ${issue.itemCount} 条要闻，覆盖 ${issue.sourceCount} 家信源。${topTitles ? `焦点集中在：${topTitles}。` : ''}以下按主题分栏，一事一条，同一事件只保留最高分报道。`
}

/** 规则编排日报：当天要闻、一事一条、有进展才跟进、按主题分栏。 */
export function buildDailyNewsIssue(
  candidates: NewsIssueCandidate[],
  options: { date?: Date | string; period?: string } = {},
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
  const eligible = inRange.filter((item) => item.selected || item.score >= 78 || item.sourceTier === 'T1')
  const pool = eligible.length >= 3 ? eligible : inRange

  const byCluster = new Map<string, NewsIssueCandidate>()
  for (const item of pool) {
    const key = item.clusterId?.trim() || item.url.trim() || item.id
    const prev = byCluster.get(key)
    if (!prev) {
      byCluster.set(key, item)
      continue
    }
    // 同一事件有明确进展才允许额外跟进一条；否则只保留分更高/更权威的一条。
    if (item.isProgress && !prev.isProgress) {
      byCluster.set(`${key}::progress`, item)
      continue
    }
    if (item.isProgress && prev.isProgress) continue
    if (item.score > prev.score || (item.score === prev.score && item.sourceTier < prev.sourceTier)) {
      byCluster.set(key, item)
    }
  }

  const ranked = [...byCluster.values()]
    .sort((a, b) => b.score - a.score || (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''))
    .slice(0, NEWS_ISSUE_MAX_ITEMS.daily)

  const sectionBuckets = new Map<string, NewsIssueItem[]>()
  ranked.forEach((candidate, index) => {
    const key = index < 3 ? 'headlines' : classifyNewsIssueCategory(candidate)
    const bucket = sectionBuckets.get(key) ?? []
    bucket.push(toIssueItem(candidate))
    sectionBuckets.set(key, bucket)
  })
  const sections: NewsIssueSection[] = []
  for (const meta of SECTION_META) {
    const items = sectionBuckets.get(meta.key)
    if (!items || items.length === 0) continue
    sections.push({
      key: meta.key,
      title: meta.title,
      intro: `本期「${meta.title}」收录 ${items.length} 条，按评分从高到低排列。`,
      items,
    })
  }
  const issue: NewsEngineIssue = {
    kind: 'daily',
    period,
    title: `AI 情报日报 · ${period}`,
    overview: '',
    highlights: ranked.slice(0, 3).map((item) => item.title),
    sections,
    itemCount: ranked.length,
    sourceCount: new Set(ranked.map((item) => item.sourceName)).size,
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
    { item: NewsIssueItem; count: number; scoreTotal: number; days: Set<string> }
  >()
  for (const issue of inRange) {
    for (const section of issue.sections) {
      for (const item of section.items) {
        const key = item.url || item.title.toLowerCase().replace(/\s+/g, ' ').slice(0, 48)
        const prev = byKey.get(key)
        if (prev) {
          prev.count += 1
          prev.scoreTotal += item.score
          prev.days.add(issue.period)
          if (item.score > prev.item.score) prev.item = item
        } else {
          byKey.set(key, { item, count: 1, scoreTotal: item.score, days: new Set([issue.period]) })
        }
      }
    }
  }
  const entries = [...byKey.values()]
    .map((entry) => ({
      ...entry,
      finalScore: Math.min(100, Math.round(entry.scoreTotal / entry.count + (entry.count - 1) * 5)),
    }))
    .sort((a, b) => b.finalScore - a.finalScore || b.count - a.count)
    .slice(0, NEWS_ISSUE_MAX_ITEMS[kind])
  const label = NEWS_ISSUE_KIND_LABELS[kind]
  const recurring = entries.filter((entry) => entry.count > 1)
  const top = entries.filter((entry) => entry.count === 1).slice(0, 8)
  const rest = entries.filter((entry) => entry.count === 1).slice(8)
  const toSection = (key: string, title: string, list: typeof entries, intro: string): NewsIssueSection | null => {
    if (list.length === 0) return null
    return {
      key,
      title,
      intro,
      items: list.map((entry) => ({
        ...entry.item,
        score: entry.finalScore,
        recurring: entry.count > 1,
        appearances: entry.count,
        reason: entry.count > 1 ? `在 ${entry.count} 期日报中持续出现` : entry.item.reason,
      })),
    }
  }
  const sections = [
    toSection('headlines', `${label}大事记`, top, `按事件重要度与持续跟踪天数综合排序，共 ${top.length} 条。`),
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

export function applyNewsIssueNarrative(
  issue: NewsEngineIssue,
  narrative: NewsIssueNarrative,
  model: string,
): NewsEngineIssue {
  return {
    ...issue,
    overview: narrative.overview,
    model,
    sections: issue.sections.map((section) => ({
      ...section,
      intro: narrative.sectionIntros[section.key] ?? section.intro,
    })),
  }
}

export function newsIssueNarrativePrompt(issue: NewsEngineIssue): { system: string; user: string } {
  const outline = issue.sections
    .map((section) => `【${section.title}】\n${section.items.map((item) => `- ${item.title}（${item.sourceName}）`).join('\n')}`)
    .join('\n')
  return {
    system:
      '你是 AI 情报周刊主编。只输出严格 JSON：{"overview":"不超过220字的本期总述，不得编造名单外事实","sectionIntros":{"栏目key":"不超过80字的栏目导读"}}。语气专业克制，中文。',
    user: `刊物：${issue.title}\n可用栏目 key：${issue.sections.map((s) => `${s.key}=${s.title}`).join('、')}\n要闻清单：\n${outline}`,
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
    const items: NewsIssueItem[] = itemsRaw.map((entry) => {
      const ir = asRecord(entry)
      const tierRaw = asString(ir.sourceTier, 'T2')
      const sourceTier: NewsIssueItem['sourceTier'] =
        tierRaw === 'T1' || tierRaw === 'T1_5' ? tierRaw : 'T2'
      return {
        id: asString(ir.id),
        title: asString(ir.title),
        summary: asString(ir.summary),
        reason: asString(ir.reason),
        url: asString(ir.url),
        sourceName: asString(ir.sourceName, '未知信源'),
        sourceTier,
        score: typeof ir.score === 'number' ? ir.score : 0,
        category: asString(ir.category),
        publishedAt: asString(ir.publishedAt) || null,
        isProgress: ir.isProgress === true,
        recurring: ir.recurring === true,
        ...(typeof ir.appearances === 'number' ? { appearances: ir.appearances } : {}),
      }
    }).filter((item) => item.title)
    sections.push({ key, title: sectionTitle, intro: asString(sr.intro), items })
  }
  return {
    kind: kindRaw,
    period,
    title,
    overview: asString(r.overview),
    highlights: Array.isArray(r.highlights)
      ? r.highlights.filter((v): v is string => typeof v === 'string').slice(0, 5)
      : [],
    sections,
    itemCount: typeof r.itemCount === 'number' ? r.itemCount : sections.reduce((sum, s) => sum + s.items.length, 0),
    sourceCount: typeof r.sourceCount === 'number' ? r.sourceCount : 0,
    model: asString(r.model, 'rule'),
    generatedAt: asString(r.generatedAt) || new Date().toISOString(),
  }
}