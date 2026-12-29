// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管「值班汇报」收件箱的共享纯逻辑（2026-12-17 立）。
 *
 * 后端 `/master/chat/reports` 返回逐条值班回报；Web 与 RN 共用这里的
 * 「今日汇总 + 按任务/常驻班组分组」判据，不在两端各写一套统计口径。
 */

import { padNumber } from '../utils/pad'
import { masterText, resolveMasterText, type MasterTextFn } from './i18n'

export const REPORT_INBOX_TITLE = '值班汇报'
/** 值班汇报首屏展示条数与「加载更早」每次追加条数。 */
export const REPORT_PAGE_SIZE = 50
/** 值班汇报单次读取上限，与后端读取窗口同宽（后端 limit 最大 300）。 */
export const REPORT_MAX_LIMIT = 300

/** 「加载更早」下一次请求的条数上限：每次多翻一页，最多到读取窗口上限。 */
export function nextReportLimit(current: number): number {
  const base = Number.isFinite(current)
    ? Math.max(REPORT_PAGE_SIZE, Math.floor(current))
    : REPORT_PAGE_SIZE
  return Math.min(REPORT_MAX_LIMIT, base + REPORT_PAGE_SIZE)
}

/** 已展示条数还没覆盖总数、且还没到读取窗口上限时，还可以继续加载更早的汇报。 */
export function reportHasMore(shown: number, total: number, limit: number): boolean {
  return limit < REPORT_MAX_LIMIT && shown < total
}

/** 展开一个班组时先展示的明细条数，以及点「再显示更多」每次追加的条数。 */
export const REPORT_GROUP_PAGE_SIZE = 6

/** 组内「再显示更多」下一次展示的条数：每次多翻一页，最多到该组当前条数。 */
export function nextReportGroupLimit(current: number, total: number): number {
  const base = Number.isFinite(current)
    ? Math.max(REPORT_GROUP_PAGE_SIZE, Math.floor(current))
    : REPORT_GROUP_PAGE_SIZE
  const cap = Number.isFinite(total)
    ? Math.max(0, Math.floor(total))
    : base + REPORT_GROUP_PAGE_SIZE
  return Math.min(cap, base + REPORT_GROUP_PAGE_SIZE)
}

export interface MasterReportExecutionBudget {
  usedToday: number
  dailyLimit: number
  remaining: number
}

export interface MasterReportItem {
  id: string
  title: string
  /** 后端解析出的来源类型：always_on / schedule / other。 */
  kind: string
  ok: boolean
  status: string
  summary: string
  detail: string
  created_at: string | null
  /** 「总管执行结果」指向原「总管跟进」报告的 id。 */
  execution_of?: string | null
  /** 「总管跟进」指向原值班汇报的 id（用户点「请总管支招」时记录）。 */
  followup_of?: string | null
  /** 总管执行耗时（毫秒）；旧回报没记录时为 None。 */
  duration_ms?: number | null
}

export interface MasterReportExecuting {
  reportId: string
  /** 后台开始执行的时间（ISO，UTC 带 Z）。 */
  startedAt: string | null
}

export interface MasterReportSuggesting {
  reportId: string
  /** 后台开始支招的时间（ISO，UTC 带 Z）。 */
  startedAt: string | null
}

export interface MasterReportsPayload {
  items: MasterReportItem[]
  total: number
  unread: number
  seen_at: string | null
  /** 当天总管执行预算（后端按 report_execution 次数行现算）。 */
  execution?: MasterReportExecutionBudget
  /** 当前用户正在执行的总管建议（内存即时态）。 */
  executing?: MasterReportExecuting[]
  /** 当前用户正在请总管支招的值班汇报（内存即时态）。 */
  suggesting?: MasterReportSuggesting[]
}

/** 正在支招的原始汇报 id 集合：用于禁用重复支招、显示「总管支招中」。 */
export function suggestingReportIds(
  suggesting: readonly MasterReportSuggesting[] | null | undefined,
): Set<string> {
  const ids = new Set<string>()
  for (const entry of suggesting ?? []) {
    if (entry?.reportId) ids.add(entry.reportId)
  }
  return ids
}

interface ReportGroup {
  key: string
  title: string
  kind: string
  total: number
  todayTotal: number
  todayFailed: number
  latestAt: string | null
  latestOk: boolean
  latestSummary: string
  items: MasterReportItem[]
}

interface ReportDigest {
  total: number
  todayTotal: number
  todayOk: number
  todayFailed: number
  groups: ReportGroup[]
}

function timeOf(iso: string | null | undefined): number {
  if (!iso) return Number.NEGATIVE_INFINITY
  const value = Date.parse(iso)
  return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY
}

function isSameLocalDay(iso: string | null | undefined, now: Date): boolean {
  if (!iso) return false
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return false
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

/** 把逐条值班回报折成「今日汇总 + 按标题分组的最近动态」。 */
export function buildReportDigest(
  items: readonly MasterReportItem[],
  now: Date = new Date(),
  t?: MasterTextFn,
): ReportDigest {
  const untitledTitle = masterText(t, 'master.', 'reports.title', REPORT_INBOX_TITLE)
  const sorted = [...items].sort((a, b) => timeOf(b.created_at) - timeOf(a.created_at))
  const groups = new Map<string, ReportGroup>()
  let todayTotal = 0
  let todayOk = 0
  let todayFailed = 0

  for (const item of sorted) {
    const title = item.title.trim() || untitledTitle
    const kind = item.kind || 'other'
    const key = `${kind}:${title}`
    const today = isSameLocalDay(item.created_at, now)
    if (today) {
      todayTotal += 1
      if (item.ok) todayOk += 1
      else todayFailed += 1
    }
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        title,
        kind,
        total: 0,
        todayTotal: 0,
        todayFailed: 0,
        latestAt: item.created_at,
        latestOk: item.ok,
        latestSummary: item.summary,
        items: [],
      }
      groups.set(key, group)
    }
    group.total += 1
    if (today) {
      group.todayTotal += 1
      if (!item.ok) group.todayFailed += 1
    }
    group.items.push(item)
  }

  return {
    total: sorted.length,
    todayTotal,
    todayOk,
    todayFailed,
    groups: [...groups.values()],
  }
}

function localDateStamp(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function briefingLine(text: string, limit = 200): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit)}…` : clean
}

/**
 * 生成可直接复制给同事或贴到日报里的「今日值班简报」。
 * Web 与 RN 共用同一份文字口径，避免两端复制的简报内容不一致。
 */
export function buildReportBriefing(
  items: readonly MasterReportItem[],
  now: Date = new Date(),
  options: {
    execution?: MasterReportExecutionBudget | null
    total?: number | null
    t?: MasterTextFn
  } = {},
): string {
  const tr = resolveMasterText(options.t)
  const digest = buildReportDigest(items, now, options.t)
  const pending = reportFilterCounts(items).pending
  const requestedTotal =
    typeof options.total === 'number' && Number.isFinite(options.total)
      ? Math.max(0, Math.floor(options.total))
      : 0
  const cumulative = Math.max(digest.total, requestedTotal)
  const partial = cumulative > digest.total
  const lines = [tr('master.shared.briefingTitle', { date: localDateStamp(now) })]
  if (digest.todayTotal === 0) {
    lines.push(tr('master.shared.briefingEmpty'))
  } else {
    const scope = partial ? tr('master.shared.briefingPartial', { count: digest.total }) : ''
    lines.push(
      tr('master.shared.briefingToday', {
        total: digest.todayTotal,
        ok: digest.todayOk,
        failed: digest.todayFailed,
        scope,
      }),
    )
  }
  lines.push(tr('master.shared.briefingPending', { pending, total: cumulative }))
  if (options.execution) {
    lines.push(
      tr('master.shared.briefingRemaining', {
        remaining: options.execution.remaining,
        limit: options.execution.dailyLimit,
      }),
    )
  }
  const activeGroups = digest.groups.filter((group) => group.todayTotal > 0)
  if (activeGroups.length > 0) {
    lines.push('')
    for (const group of activeGroups) {
      const failed =
        group.todayFailed > 0
          ? tr('master.shared.briefingGroupFailed', { failed: group.todayFailed })
          : ''
      lines.push(
        tr('master.shared.briefingGroup', {
          title: briefingLine(group.title, 60),
          total: group.todayTotal,
          failed,
          summary: briefingLine(group.latestSummary),
        }),
      )
    }
  }
  return lines.join('\n')
}

function localDateTimeStamp(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())} ${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`
}

/**
 * 单条值班汇报的可复制文本：状态、班组、类型、时间、摘要与完整正文。
 * 供用户把某一条失败回报直接转给同事或贴进工单，Web 与 RN 共用同一份格式。
 */
export function buildReportShareText(item: MasterReportItem, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  const lines: string[] = []
  const title = (item.title || '').trim() || tr('master.reports.title')
  lines.push(tr('master.shared.shareTitle', { status: reportStatusLabel(item.ok, t), title }))
  const meta = [reportKindLabel(item.kind, t), localDateTimeStamp(item.created_at)].filter(Boolean)
  if (meta.length > 0) lines.push(meta.join(' · '))
  const summary = (item.summary || '').trim()
  if (summary) lines.push(summary)
  const detail = (item.detail || '').trim()
  if (detail && detail !== summary) {
    lines.push('')
    lines.push(detail)
  }
  return lines.join('\n')
}

export function reportKindLabel(kind: string, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  if (kind === 'always_on') return tr('master.shared.reportKindAlwaysOn')
  if (kind === 'schedule') return tr('master.shared.reportKindSchedule')
  if (kind === 'automation') return tr('master.shared.reportKindAutomation')
  if (kind === 'team_discussion') return tr('master.shared.reportKindTeam')
  if (kind === 'master_auto_followup') return tr('master.shared.reportKindFollowup')
  if (kind === 'master_auto_execution') return tr('master.shared.reportKindExecution')
  return tr('master.shared.reportKindReport')
}

/** 只有总管自动生成的「总管跟进」建议可以一键交给总管带工具执行。 */
export function isExecutableReport(item: Pick<MasterReportItem, 'kind'>): boolean {
  return item.kind === 'master_auto_followup'
}

/** 除「总管跟进」本身外，任意值班汇报都能请总管支招生成下一步建议。 */
export function canRequestReportFollowup(item: Pick<MasterReportItem, 'kind'>): boolean {
  return item.kind !== 'master_auto_followup'
}

/** 已有总管跟进建议指向的原始汇报 id 集合，用来把「请总管支招」置为「总管已支招」。 */
export function suggestedReportIds(items: readonly MasterReportItem[]): Set<string> {
  const ids = new Set<string>()
  for (const item of items) {
    if (item.kind === 'master_auto_followup' && item.followup_of) {
      ids.add(item.followup_of)
    }
  }
  return ids
}

/** 没跑成且还能请总管支招的值班汇报：排除已支过招的、以及正在支招的。 */
export function pendingFollowupReports(
  items: readonly MasterReportItem[],
  runningIds: ReadonlySet<string> = new Set(),
): MasterReportItem[] {
  const suggested = suggestedReportIds(items)
  return items.filter(
    (item) =>
      !item.ok &&
      canRequestReportFollowup(item) &&
      !suggested.has(item.id) &&
      !runningIds.has(item.id),
  )
}

/** 已被成功执行过的「总管跟进」报告 id 集合，供两端把按钮置为「总管已执行」。 */
export function successfullyExecutedReportIds(items: readonly MasterReportItem[]): Set<string> {
  const ids = new Set<string>()
  for (const item of items) {
    if (item.kind === 'master_auto_execution' && item.ok && item.execution_of) {
      ids.add(item.execution_of)
    }
  }
  return ids
}

export type ReportFilter = 'all' | 'pending' | 'failed' | 'execution_succeeded' | 'execution_failed'

interface ReportFilterOption {
  value: ReportFilter
  label: string
}

/** 两端共用的值班汇报筛选档位；顺序按「先看全部，再看要处理的与失败记录，最后看执行结果」排。 */
export const REPORT_FILTERS: readonly ReportFilterOption[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待处理' },
  { value: 'failed', label: '没跑成' },
  { value: 'execution_succeeded', label: '执行成功' },
  { value: 'execution_failed', label: '执行失败' },
]

/** 值班汇报筛选档的当前语言名称；缺词条/未传翻译器回落规范中文。 */
export function reportFilterLabel(value: ReportFilter, t?: MasterTextFn | null): string {
  const fallback = REPORT_FILTERS.find((option) => option.value === value)?.label ?? value
  if (!t) return fallback
  const key = `master.reports.filter.${value}`
  const out = t(key)
  return typeof out === 'string' && out.length > 0 && out !== key ? out : fallback
}

/** 原汇报对应的总管跟进已经成功执行，说明这条失败报告已跟进解决。 */
function resolvedFollowupSourceIds(
  items: readonly MasterReportItem[],
  executedIds: ReadonlySet<string>,
): Set<string> {
  const ids = new Set<string>()
  for (const item of items) {
    if (item.kind === 'master_auto_followup' && item.followup_of && executedIds.has(item.id)) {
      ids.add(item.followup_of)
    }
  }
  return ids
}

/** 原汇报的跟进建议已有成功执行结果：这条原始失败报告已跟进解决。 */
export function resolvedOriginalReportIds(items: readonly MasterReportItem[]): Set<string> {
  return resolvedFollowupSourceIds(items, successfullyExecutedReportIds(items))
}

/**
 * 「待处理」口径：只算还没真正处理完的事——没跑成且没有成功跟进解决的值班回报、
 * 还没成功执行的总管跟进建议。总管执行结果只是过程日志（失败原因已挂在其跟进建议上，
 * 历次尝试也在时间线里），不再重复占待处理；已解决的原汇报也不占。
 */
function isPendingReport(
  item: MasterReportItem,
  executedIds: ReadonlySet<string>,
  resolvedSourceIds: ReadonlySet<string>,
): boolean {
  if (item.kind === 'master_auto_execution') return false
  if (item.kind === 'master_auto_followup') return !executedIds.has(item.id)
  return !item.ok && !resolvedSourceIds.has(item.id)
}

/** 把搜索框里的关键词按空白拆成多个词：每个词都要命中（AND），顺序不限。 */
function reportQueryTokens(query: string | null | undefined): string[] {
  return (query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
}

/** 关键词是否命中某条值班汇报：标题、摘要、正文、类型名称任一处包含全部关键词即可。 */
export function reportMatchesQuery(
  item: MasterReportItem,
  query: string | null | undefined,
): boolean {
  const tokens = reportQueryTokens(query)
  if (tokens.length === 0) return true
  const haystack = [item.title, item.summary, item.detail, reportKindLabel(item.kind)].map((text) =>
    (text ?? '').toLowerCase(),
  )
  return tokens.every((token) => haystack.some((text) => text.includes(token)))
}

/** 给关键词高亮用的文本片段：match 为真的一段需要在两端画成醒目的强调色。 */
interface ReportHighlightSegment {
  text: string
  match: boolean
}

/** 按关键词把一段文本切成普通片段与命中片段，不改变原文内容，供两端渲染高亮。 */
export function reportHighlightSegments(
  text: string | null | undefined,
  query: string | null | undefined,
): ReportHighlightSegment[] {
  const source = text ?? ''
  const tokens = reportQueryTokens(query)
  if (!source) return []
  if (tokens.length === 0) return [{ text: source, match: false }]
  const lower = source.toLowerCase()
  const segments: ReportHighlightSegment[] = []
  let cursor = 0
  while (cursor < source.length) {
    let hit = -1
    let hitLength = 0
    for (const token of tokens) {
      const position = lower.indexOf(token, cursor)
      if (position < 0) continue
      if (position < hit || hit < 0 || (position === hit && token.length > hitLength)) {
        hit = position
        hitLength = token.length
      }
    }
    if (hit < 0) {
      segments.push({ text: source.slice(cursor), match: false })
      break
    }
    if (hit > cursor) segments.push({ text: source.slice(cursor, hit), match: false })
    segments.push({ text: source.slice(hit, hit + hitLength), match: true })
    cursor = hit + hitLength
  }
  return segments
}

/** 按档位与关键词筛选值班汇报；计数与筛选共用同一份判据，不在两端各写一套。 */
export function filterReportItems(
  items: readonly MasterReportItem[],
  filter: ReportFilter,
  query: string | null | undefined = '',
): MasterReportItem[] {
  const scoped = query ? items.filter((item) => reportMatchesQuery(item, query)) : [...items]
  if (filter === 'all') return scoped
  if (filter === 'failed') return scoped.filter((item) => !item.ok)
  if (filter === 'execution_succeeded') {
    return scoped.filter((item) => item.kind === 'master_auto_execution' && item.ok)
  }
  if (filter === 'execution_failed') {
    return scoped.filter((item) => item.kind === 'master_auto_execution' && !item.ok)
  }
  const executedIds = successfullyExecutedReportIds(items)
  const resolvedSourceIds = resolvedFollowupSourceIds(items, executedIds)
  return scoped.filter((item) => isPendingReport(item, executedIds, resolvedSourceIds))
}

/** 四个筛选档位各自的实时条数，供两端的筛选片展示角标；有关键词时按命中范围计数。 */
export function reportFilterCounts(
  items: readonly MasterReportItem[],
  query: string | null | undefined = '',
): Record<ReportFilter, number> {
  const scoped = query ? items.filter((item) => reportMatchesQuery(item, query)) : items
  const counts: Record<ReportFilter, number> = {
    all: scoped.length,
    pending: 0,
    failed: 0,
    execution_succeeded: 0,
    execution_failed: 0,
  }
  const executedIds = successfullyExecutedReportIds(items)
  const resolvedSourceIds = resolvedFollowupSourceIds(items, executedIds)
  for (const item of scoped) {
    if (!item.ok) counts.failed += 1
    if (item.kind === 'master_auto_execution') {
      if (item.ok) counts.execution_succeeded += 1
      else counts.execution_failed += 1
    }
    if (isPendingReport(item, executedIds, resolvedSourceIds)) counts.pending += 1
  }
  return counts
}

/** 单次批量执行/批量支招的建议数量上限；后端同口径校验，避免一次点出过多条。 */
export const REPORT_BATCH_EXECUTION_LIMIT = 20
/** 一次批量请总管支招最多带入的汇报条数。 */
export const REPORT_FOLLOWUP_BATCH_LIMIT = 10

/**
 * 待处理且现在就能批量交给总管的「总管跟进」建议：
 * 排除已成功执行过的、以及总管正在执行的，避免重复排队和重复记次数。
 */
export function pendingExecutableReports(
  items: readonly MasterReportItem[],
  runningIds: ReadonlySet<string> = new Set(),
): MasterReportItem[] {
  const executedIds = successfullyExecutedReportIds(items)
  return items.filter(
    (item) => isExecutableReport(item) && !executedIds.has(item.id) && !runningIds.has(item.id),
  )
}

interface MasterReportBatchResultItem {
  reportId: string
  queued: boolean
  /** queued=false 时的原因码：not_found / not_followup / not_report / already_running / already_suggested / over_budget / record_failed / queue_failed。 */
  reason?: string
}

export interface MasterReportBatchExecuteResult {
  results: MasterReportBatchResultItem[]
  queued: number
  skipped: number
  remaining: number
  dailyLimit: number
  usedToday: number
}

export interface MasterReportBatchFollowupResult {
  results: MasterReportBatchResultItem[]
  queued: number
  skipped: number
}

/** 批量执行/支招被跳过的原因码，统一翻译成人话，两端不各写一套。 */
export function reportBatchSkipReasonLabel(
  reason: string | null | undefined,
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  if (reason === 'not_found') return tr('master.shared.reasonNotFound')
  if (reason === 'not_followup') return tr('master.shared.reasonNotFollowup')
  if (reason === 'not_report') return tr('master.shared.reasonNotReport')
  if (reason === 'already_running') return tr('master.shared.reasonAlreadyRunning')
  if (reason === 'already_suggested') return tr('master.shared.reasonAlreadySuggested')
  if (reason === 'over_budget') return tr('master.shared.reasonOverBudget')
  if (reason === 'record_failed') return tr('master.shared.reasonRecordFailed')
  if (reason === 'queue_failed') return tr('master.shared.reasonQueueFailed')
  return tr('master.shared.reasonDefault')
}

/** 一键处理待办：把「能执行的总管跟进」和「需支招的失败回报」本轮各自选中的数量。 */
export function reportHandleAllTargets(
  items: readonly MasterReportItem[],
  options: {
    remaining?: number | null
    executingIds?: ReadonlySet<string>
    suggestingIds?: ReadonlySet<string>
  } = {},
): { execute: MasterReportItem[]; followup: MasterReportItem[] } {
  const limit = Math.max(
    0,
    Math.min(REPORT_BATCH_EXECUTION_LIMIT, options.remaining ?? REPORT_BATCH_EXECUTION_LIMIT),
  )
  return {
    execute: pendingExecutableReports(items, options.executingIds).slice(0, limit),
    followup: pendingFollowupReports(items, options.suggestingIds).slice(
      0,
      REPORT_FOLLOWUP_BATCH_LIMIT,
    ),
  }
}

interface ReportHandleAllSummaryInput {
  execute?: Pick<MasterReportBatchExecuteResult, 'queued' | 'skipped'> | null
  followup?: Pick<MasterReportBatchFollowupResult, 'queued' | 'skipped'> | null
}

/** 「一键处理待办」完成后的合并回执摘要，把执行与支招两边结果收成一句话。 */
export function reportHandleAllSummary(
  input: ReportHandleAllSummaryInput,
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  const parts: string[] = []
  const execute = input.execute
  if (execute) {
    const skipped =
      execute.skipped > 0 ? tr('master.shared.skippedParen', { count: execute.skipped }) : ''
    parts.push(
      execute.queued > 0
        ? tr('master.shared.handleExecQueued', { count: execute.queued, skipped })
        : tr('master.shared.handleExecNone', { skipped }),
    )
  }
  const followup = input.followup
  if (followup) {
    const skipped =
      followup.skipped > 0 ? tr('master.shared.skippedParen', { count: followup.skipped }) : ''
    parts.push(
      followup.queued > 0
        ? tr('master.shared.handleFollowupQueued', { count: followup.queued, skipped })
        : tr('master.shared.handleFollowupNone', { skipped }),
    )
  }
  if (parts.length === 0) return tr('master.shared.handleAllNone')
  return tr('master.shared.handleAllDone', { parts: parts.join('；') })
}

/** 批量支招结果的一句人话摘要，用于提示条与无障碍播报。 */
export function reportBatchFollowupSummary(
  result: Pick<MasterReportBatchFollowupResult, 'queued' | 'skipped'>,
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  if (result.queued > 0) {
    const skipped =
      result.skipped > 0 ? tr('master.shared.skippedComma', { count: result.skipped }) : ''
    return tr('master.shared.followupQueued', { count: result.queued, skipped })
  }
  const skipped =
    result.skipped > 0 ? tr('master.shared.skippedParen', { count: result.skipped }) : ''
  return tr('master.shared.followupNone', { skipped })
}

/** 批量执行结果的一句人话摘要，用于提示条与无障碍播报。 */
export function reportBatchResultSummary(
  result: Pick<MasterReportBatchExecuteResult, 'queued' | 'skipped' | 'remaining'>,
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  const skipped =
    result.skipped > 0 ? tr('master.shared.skippedComma', { count: result.skipped }) : ''
  const base =
    result.queued > 0
      ? tr('master.shared.execQueued', { count: result.queued, skipped })
      : tr('master.shared.execNone', {
          skipped:
            result.skipped > 0 ? tr('master.shared.skippedParen', { count: result.skipped }) : '',
        })
  return tr('master.shared.remainingLine', { base, remaining: result.remaining })
}

/** 总管执行/跟进两类报告在展开项里展示正文；执行失败原因也靠它完整露出。 */
export function showsReportDetail(item: Pick<MasterReportItem, 'kind'>): boolean {
  return item.kind === 'master_auto_followup' || item.kind === 'master_auto_execution'
}

/** 每条「总管跟进」最近一次执行失败的结果报告，供两端显示失败原因与重试入口。 */
export function latestFailedExecutionByReportIds(
  items: readonly MasterReportItem[],
): Map<string, MasterReportItem> {
  const sorted = [...items].sort((a, b) => timeOf(a.created_at) - timeOf(b.created_at))
  const failures = new Map<string, MasterReportItem>()
  for (const item of sorted) {
    if (item.kind === 'master_auto_execution' && !item.ok && item.execution_of) {
      failures.set(item.execution_of, item)
    }
  }
  return failures
}

export interface MasterReportExecutionAttempt {
  id: string
  ok: boolean
  status: string
  summary: string
  createdAt: string | null
  durationMs: number | null
}

/** 某条「总管跟进」的历次执行尝试（按时间从早到晚），供两端画执行时间线。 */
export function reportExecutionAttempts(
  reportId: string,
  items: readonly MasterReportItem[],
): MasterReportExecutionAttempt[] {
  return items
    .filter((item) => item.kind === 'master_auto_execution' && item.execution_of === reportId)
    .sort((a, b) => timeOf(a.created_at) - timeOf(b.created_at))
    .map((item) => ({
      id: item.id,
      ok: item.ok,
      status: item.status,
      summary: item.summary,
      createdAt: item.created_at,
      durationMs: item.duration_ms ?? null,
    }))
}

/** 从失败执行报告里抽出人话原因，去掉固定前缀避免和界面标题重复。 */
export function executionFailureReason(
  item: Pick<MasterReportItem, 'summary' | 'detail'>,
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  const raw = (item.summary || item.detail || '').trim()
  if (!raw) return tr('master.shared.reasonUnknown')
  return raw.replace(/^总管执行没跑成[：:]\s*/, '').trim() || tr('master.shared.reasonUnknown')
}

/** 执行耗时文案：不到 1 秒、秒、分秒或整分钟；旧记录没有耗时返回空串。 */
export function executionDurationLabel(ms: number | null | undefined, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return ''
  if (ms < 1000) return tr('master.shared.durLtSecond')
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return tr('master.shared.durSeconds', { count: seconds })
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest
    ? tr('master.shared.durMinSec', { minutes, seconds: rest })
    : tr('master.shared.durMinutes', { count: minutes })
}

/** 执行中用时文案（随轮询刷新），让用户不用盲等。 */
export function executionElapsedLabel(
  startedAt: string | null | undefined,
  now: Date = new Date(),
  t?: MasterTextFn,
): string {
  const tr = resolveMasterText(t)
  if (!startedAt) return ''
  const start = Date.parse(startedAt)
  if (!Number.isFinite(start)) return ''
  const seconds = Math.max(0, Math.floor((now.getTime() - start) / 1000))
  if (seconds < 60) return tr('master.shared.elapsedSeconds', { count: seconds })
  return tr('master.shared.elapsedMinutes', { count: Math.floor(seconds / 60) })
}

export function reportStatusLabel(ok: boolean, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  return ok ? tr('master.shared.reportStatusOk') : tr('master.shared.reportStatusFailed')
}
