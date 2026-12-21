// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 信源自身更新节奏与信源周报（对标并超越 AIHOT 的「7 天没有新内容」口径）。
 *
 * 口径：
 * - 只看最近 90 天：产出日按北京时间自然日去重；优先取发布时间，页面没有发布时间时用发现时间。
 * - 首次导入单独算一天：一次首次批量导入不管发布时间铺得多远，都只记发现当天这一天。
 * - 自身节奏：最近 90 天至少 4 个产出日，相邻产出日间隔取中位数作为节奏天数；
 *   静默天数严格超过中位间隔的 4 倍才算「超出自身节奏」。
 * - 抓取间隔不参与判断：它表示我们多久看一次，不是信源多久发一次。
 * - 无法判断节奏的信源仍然列出但不算故障：90 天内无产出记录、产出天数不足 4 天、从未收到内容。
 * - 在自身节奏内的静默信源不列出。
 */

export const NEWS_SOURCE_CADENCE_WINDOW_DAYS = 90
export const NEWS_SOURCE_SILENCE_DAYS = 7
export const NEWS_SOURCE_MIN_RHYTHM_DAYS = 4
export const NEWS_SOURCE_OVERDUE_MULTIPLIER = 4

export type NewsSourceCadenceStatus =
  | 'active'
  | 'overdue'
  | 'within_rhythm'
  | 'insufficient_history'
  | 'outside_window'
  | 'never_received'

export interface NewsSourceCadenceArticle {
  publishedAt: string | null
  fetchedAt: string
  firstImportBatch?: boolean
}

export interface NewsSourceCadenceInput {
  articles: NewsSourceCadenceArticle[]
  totalArticles: number
  now?: string | Date
}

export interface NewsSourceCadenceResult {
  status: NewsSourceCadenceStatus
  silent7d: boolean
  /** 是否进入周报「7 天没有新内容」清单（在自身节奏内的不进入）。 */
  listed: boolean
  productionDays90d: number
  lastProductionDate: string | null
  silentDays: number | null
  cadenceDays: number | null
  overdueThresholdDays: number | null
  overdueRatio: number | null
  reason: string
}

const DAY_MS = 86_400_000
const SHANGHAI_DAY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function validDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function dayKeyOf(date: Date): string {
  const parts = SHANGHAI_DAY_FORMATTER.formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const day = parts.find((part) => part.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

function dayNumber(key: string): number {
  const parts = key.split('-')
  const year = Number(parts[0] ?? 1970)
  const month = Number(parts[1] ?? 1)
  const day = Number(parts[2] ?? 1)
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS)
}

function dayKeyFromNumber(dayNumberValue: number): string {
  const date = new Date(dayNumberValue * DAY_MS)
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function clampDay(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return sorted[mid] ?? null
  const left = sorted[mid - 1]
  const right = sorted[mid]
  if (left === undefined || right === undefined) return null
  return (left + right) / 2
}

/** 计算单个信源的 90 天更新节奏、静默天数与「7 天没有新内容」分类。 */
export function evaluateNewsSourceCadence(input: NewsSourceCadenceInput): NewsSourceCadenceResult {
  const nowDate = validDate(input.now ?? new Date()) ?? new Date()
  const todayNumber = dayNumber(dayKeyOf(nowDate))
  const windowStartNumber = todayNumber - (NEWS_SOURCE_CADENCE_WINDOW_DAYS - 1)

  const productionDaySet = new Set<number>()
  for (const article of input.articles) {
    const fetchedDate = validDate(article.fetchedAt)
    if (!fetchedDate) continue
    const fetchedNumber = dayNumber(dayKeyOf(fetchedDate))
    const publishedDate = validDate(article.publishedAt)
    const publishedNumber = publishedDate ? dayNumber(dayKeyOf(publishedDate)) : null
    const fetchedInWindow = fetchedNumber >= windowStartNumber && fetchedNumber <= todayNumber
    const publishedInWindow =
      publishedNumber !== null && publishedNumber >= windowStartNumber && publishedNumber <= todayNumber
    if (!fetchedInWindow && !publishedInWindow) continue
    const rawProductionNumber = article.firstImportBatch ? fetchedNumber : (publishedNumber ?? fetchedNumber)
    productionDaySet.add(clampDay(rawProductionNumber, windowStartNumber, todayNumber))
  }

  const productionDays = [...productionDaySet].sort((a, b) => a - b)
  const productionDaysCount = productionDays.length
  const hasHistory = input.totalArticles > 0 || productionDaysCount > 0
  const latestNumber = productionDays.at(-1) ?? null
  const silentDays = latestNumber === null ? null : Math.max(0, todayNumber - latestNumber)
  const silent7d = silentDays === null || silentDays >= NEWS_SOURCE_SILENCE_DAYS
  const lastProductionDate = latestNumber === null ? null : dayKeyFromNumber(latestNumber)

  let cadenceDays: number | null = null
  if (productionDaysCount >= NEWS_SOURCE_MIN_RHYTHM_DAYS) {
    const intervals: number[] = []
    for (let index = 1; index < productionDaysCount; index += 1) {
      const previous = productionDays[index - 1]
      const current = productionDays[index]
      if (previous !== undefined && current !== undefined) intervals.push(current - previous)
    }
    cadenceDays = medianOf(intervals)
  }
  const roundedCadence = cadenceDays === null ? null : round2(cadenceDays)
  const overdueThresholdDays =
    cadenceDays === null ? null : round2(cadenceDays * NEWS_SOURCE_OVERDUE_MULTIPLIER)
  const overdueRatio =
    cadenceDays === null || cadenceDays <= 0 || silentDays === null
      ? null
      : round2(silentDays / (cadenceDays * NEWS_SOURCE_OVERDUE_MULTIPLIER))

  let status: NewsSourceCadenceStatus
  let reason: string
  if (!silent7d && silentDays !== null) {
    status = 'active'
    reason = `近 7 天有更新（最近产出日 ${lastProductionDate}，距今 ${silentDays} 天）`
  } else if (!hasHistory) {
    status = 'never_received'
    reason = '从未收到过内容，优先排查信源地址、抓取与选择器'
  } else if (productionDaysCount === 0) {
    status = 'outside_window'
    reason = '有过历史产出，但近 90 天窗口内没有可比较的产出记录，无法判断自身节奏'
  } else if (cadenceDays === null) {
    status = 'insufficient_history'
    reason = `近 90 天只有 ${productionDaysCount} 个产出日（不足 ${NEWS_SOURCE_MIN_RHYTHM_DAYS} 天），无法判断自身节奏（非故障）`
  } else if (silentDays !== null && silentDays > cadenceDays * NEWS_SOURCE_OVERDUE_MULTIPLIER) {
    status = 'overdue'
    reason = `已静默 ${silentDays} 天，超过自身节奏约 ${roundedCadence} 天的 ${NEWS_SOURCE_OVERDUE_MULTIPLIER} 倍阈值（${overdueThresholdDays} 天）`
  } else {
    status = 'within_rhythm'
    reason = `已静默 ${silentDays} 天，仍处于自身节奏约 ${roundedCadence} 天的 ${NEWS_SOURCE_OVERDUE_MULTIPLIER} 倍阈值（${overdueThresholdDays} 天）内`
  }

  const listed =
    silent7d && (status === 'overdue' || status === 'outside_window' || status === 'insufficient_history' || status === 'never_received')

  return {
    status,
    silent7d,
    listed,
    productionDays90d: productionDaysCount,
    lastProductionDate,
    silentDays,
    cadenceDays: roundedCadence,
    overdueThresholdDays,
    overdueRatio,
    reason,
  }
}

export interface NewsSourceWeeklyItem {
  sourceId: string
  sourceName: string
  sourceType: string
  enabled: boolean
  lastFetchStatus: string | null
  lastFetchError: string | null
  lastFetchAt: string | null
  articles7d: number
  totalArticles: number
  cadence: NewsSourceCadenceResult
}

export interface NewsSourceWeeklyReport {
  generatedAt: string
  periodFrom: string
  periodTo: string
  summary: {
    totalSources: number
    enabledSources: number
    active: number
    silent: number
    overdue: number
    uncertain: number
    neverReceived: number
    withinRhythm: number
    failing: number
  }
  silentItems: NewsSourceWeeklyItem[]
  failingItems: NewsSourceWeeklyItem[]
  markdown: string
}

const SILENT_STATUS_LABELS: Record<NewsSourceCadenceStatus, string> = {
  active: '近 7 天有更新',
  overdue: '超出自身节奏',
  within_rhythm: '在自身节奏内',
  insufficient_history: '无法判断（产出天数不足）',
  outside_window: '无法判断（近 90 天无产出记录）',
  never_received: '从未收到内容',
}

const SILENT_STATUS_RANK: Record<NewsSourceCadenceStatus, number> = {
  overdue: 0,
  outside_window: 1,
  insufficient_history: 2,
  never_received: 3,
  within_rhythm: 4,
  active: 5,
}

/** 生成信源周报（结构化数据 + Markdown），超出自身节奏的排在最前。 */
export function buildNewsSourceWeeklyReport(input: {
  sources: NewsSourceWeeklyItem[]
  generatedAt?: string | Date
}): NewsSourceWeeklyReport {
  const generatedDate = validDate(input.generatedAt ?? new Date()) ?? new Date()
  const generatedAt = generatedDate.toISOString()
  const generatedDisplay = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(generatedDate)
  const toNumber = dayNumber(dayKeyOf(generatedDate))
  const periodFrom = dayKeyFromNumber(toNumber - (NEWS_SOURCE_SILENCE_DAYS - 1))
  const periodTo = dayKeyFromNumber(toNumber)

  const silentItems = input.sources
    .filter((source) => source.enabled && source.cadence.listed)
    .sort((left, right) => {
      const rankDiff = SILENT_STATUS_RANK[left.cadence.status] - SILENT_STATUS_RANK[right.cadence.status]
      if (rankDiff !== 0) return rankDiff
      const ratioDiff = (right.cadence.overdueRatio ?? -1) - (left.cadence.overdueRatio ?? -1)
      if (ratioDiff !== 0) return ratioDiff
      const silentDiff = (right.cadence.silentDays ?? -1) - (left.cadence.silentDays ?? -1)
      if (silentDiff !== 0) return silentDiff
      return left.sourceName.localeCompare(right.sourceName, 'zh-Hans-CN')
    })
  const failingItems = input.sources
    .filter((source) => source.enabled && source.lastFetchStatus === 'error')
    .sort((left, right) => left.sourceName.localeCompare(right.sourceName, 'zh-Hans-CN'))

  const summary = {
    totalSources: input.sources.length,
    enabledSources: input.sources.filter((source) => source.enabled).length,
    active: input.sources.filter((source) => source.enabled && source.cadence.status === 'active').length,
    silent: input.sources.filter((source) => source.enabled && source.cadence.silent7d).length,
    overdue: input.sources.filter((source) => source.enabled && source.cadence.status === 'overdue').length,
    uncertain: input.sources.filter(
      (source) =>
        source.enabled &&
        (source.cadence.status === 'outside_window' || source.cadence.status === 'insufficient_history'),
    ).length,
    neverReceived: input.sources.filter((source) => source.enabled && source.cadence.status === 'never_received')
      .length,
    withinRhythm: input.sources.filter((source) => source.enabled && source.cadence.status === 'within_rhythm')
      .length,
    failing: failingItems.length,
  }

  const lines: string[] = [
    `# 信源周报（${periodFrom} 至 ${periodTo}）`,
    '',
    `生成时间：${generatedDisplay}`,
    '',
    '## 总览',
    '',
    `- 信源共 ${summary.totalSources} 个，启用 ${summary.enabledSources} 个`,
    `- 近 7 天有更新 ${summary.active} 个`,
    `- 7 天没有新内容 ${summary.silent} 个：超出自身节奏 ${summary.overdue} 个、无法判断节奏 ${summary.uncertain} 个、从未收到内容 ${summary.neverReceived} 个、在自身节奏内 ${summary.withinRhythm} 个（不列出）`,
    `- 抓取失败 ${summary.failing} 个`,
    '',
  ]

  const overdueItems = silentItems.filter((item) => item.cadence.status === 'overdue')
  const uncertainItems = silentItems.filter((item) => item.cadence.status !== 'overdue')
  const pushSection = (title: string, items: NewsSourceWeeklyItem[], emptyText: string) => {
    lines.push(`## ${title}`, '')
    if (items.length === 0) {
      lines.push(emptyText, '')
      return
    }
    items.forEach((item, index) => {
      const label = SILENT_STATUS_LABELS[item.cadence.status]
      const cadenceText = item.cadence.cadenceDays !== null ? `，历史节奏约 ${item.cadence.cadenceDays} 天` : ''
      lines.push(
        `${index + 1}. **${item.sourceName}**（${label}）：${item.cadence.reason}${cadenceText}；近 90 天产出 ${item.cadence.productionDays90d} 天，累计 ${item.totalArticles} 篇，近 7 天 ${item.articles7d} 篇`,
      )
    })
    lines.push('')
  }
  pushSection('超出自身节奏（优先对照原站核查）', overdueItems, '本轮没有超出自身更新节奏的信源。')
  pushSection('无法判断节奏（非故障，仍列出）', uncertainItems, '本轮没有无法判断节奏的信源。')

  lines.push('## 抓取失败', '')
  if (failingItems.length === 0) {
    lines.push('本轮没有抓取失败的信源。', '')
  } else {
    failingItems.forEach((item, index) => {
      lines.push(`${index + 1}. **${item.sourceName}**：${item.lastFetchError ?? '最近一次抓取失败，暂无错误详情'}`)
    })
    lines.push('')
  }

  return {
    generatedAt,
    periodFrom,
    periodTo,
    summary,
    silentItems,
    failingItems,
    markdown: lines.join('\n').trimEnd() + '\n',
  }
}

/** 北京时间 ISO 周键（周一为一周起点），用于每周一信源周报通知幂等。 */
export function newsSourceWeeklyWeekKey(now: string | Date = new Date()): string {
  const date = now instanceof Date ? now : new Date(now)
  if (Number.isNaN(date.getTime())) return ''
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = formatter.formatToParts(date)
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  const localDate = new Date(Date.UTC(pick('year'), pick('month') - 1, pick('day')))
  const weekday = localDate.getUTCDay() || 7
  localDate.setUTCDate(localDate.getUTCDate() + 4 - weekday)
  const isoYear = localDate.getUTCFullYear()
  const yearStart = new Date(Date.UTC(isoYear, 0, 1))
  const week = Math.ceil(((localDate.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
  return `${isoYear}-W${String(week).padStart(2, '0')}`
}

/** 把信源周报转为站内通知标题/正文/结构化摘要。 */
export function formatNewsSourceWeeklyNotification(report: NewsSourceWeeklyReport): {
  title: string
  content: string
  data: {
    periodFrom: string
    periodTo: string
    silentCount: number
    failingCount: number
    summary: NewsSourceWeeklyReport['summary']
  }
} {
  const title = `信源周报：${report.periodFrom} 至 ${report.periodTo}（${report.silentItems.length} 个信源需关注）`
  const content = report.markdown.trim()
  return {
    title,
    content,
    data: {
      periodFrom: report.periodFrom,
      periodTo: report.periodTo,
      silentCount: report.silentItems.length,
      failingCount: report.failingItems.length,
      summary: report.summary,
    },
  }
}
