// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 经营账本纯逻辑（2026-12-17 从 web 的 `use-master-ledger` / `MasterLedgerBoard` 上收）。
 *
 * Web 驾驶舱与 RN 共享屏共用这一份：
 * - 三路接口（总账 / 统一花名册 / 排班）折成屏上要的形状；
 * - 读不到就是 `unavailable`，绝不把读不到画成 0；
 * - 没派过活的员工不写「成功率 0%」，写「还没派过活」，不拿 0 冒充结论；
 * - 统计口径全在后端（summarizeRuns / group by），前端只展示，不二次计算。
 */
import { isMasterAgent, unifiedRowLabel } from './naming'

import { masterText, resolveMasterText, type MasterTextFn } from './i18n'

/** 与 packages/shared/src/agent-registry/run-summary.ts 的 RunSummary 对齐。 */
export interface LedgerModeBucket {
  mode: string
  total: number
  succeeded: number
  failed: number
  successRate: number
  avgDurationMs: number | null
}

export interface LedgerSummary {
  windowDays: number
  since: string
  total: number
  succeeded: number
  failed: number
  canceled: number
  inFlight: number
  successRate: number
  avgDurationMs: number | null
  p90DurationMs: number | null
  totalTokens: number
  totalCostPoints: number
  byMode: LedgerModeBucket[]
}

/** 一名在编员工的近 7 天产出与成本（只收注册表里带战绩的定义，不含总管本人）。 */
export interface LedgerEmployee {
  id: string
  title: string
  sourceLabel: string
  status: string
  runs7d: number
  runsTotal: number
  /** 近 7 天成功率（0–1）；runs7d=0 时无意义，界面不显示。 */
  successRate: number
  costPoints7d: number
  lastRunStatus: string | null
  lastRunAt: string | null
}

/** 一名在编人员（三套体系全收、总管本人除外）：编制与扩编套件按它判断「谁已在位」。 */
export interface LedgerStaff {
  id: string
  title: string
  source: LedgerUnifiedItem['source']
  sourceLabel: string
  status: string
  role: string
}

export interface LedgerRoster {
  registry: number
  workspace: number
  subagentRole: number
  total: number
}

export interface LedgerSchedule {
  total: number
  enabled: number
  nextRunAt: string | null
}

export interface MasterLedger {
  summary: LedgerSummary | null
  employees: LedgerEmployee[]
  /** 在编花名册（三套体系，除总管）：扩编套件按标题判断岗位在不在位。 */
  staff: LedgerStaff[]
  roster: LedgerRoster | null
  schedule: LedgerSchedule | null
  /** true = 总账最近一次读取失败或还没取到；此时数字一概不可信。 */
  unavailable: boolean
  /** 统一花名册（三端在编清单）是否读到了；false = 扩编按在位判据时不能动，免得重复建岗。 */
  staffAvailable?: boolean
  /** false = 第一次读取还没回来（写「正在翻账本」而不是「读不到」）。 */
  settled: boolean
}

/** 排班清单里账本只关心两格（其余由定时任务屏自己用）。 */
export interface LedgerScheduleLite {
  enabled?: boolean
  nextRunAt?: string | null
}

/**
 * 统一花名册（`GET /api/agent-registry/unified`）里账本会用到的结构形状。
 * 用结构类型而不是反向依赖某端的具体类型：Web 的 `UnifiedAgentItem` 可直接传入。
 */
export interface LedgerUnifiedItem {
  id: string
  source: 'registry' | 'workspace' | 'subagent-role'
  sourceLabel: string
  name?: string | null
  displayName?: string | null
  description?: string | null
  status?: string
  role?: string
  stats?: {
    runs7d?: number
    runsTotal?: number
    successRate?: number
    costPoints7d?: string | number
    lastRunAt?: string | null
    lastRunStatus?: string | null
  } | null
}

export interface LedgerUnifiedPayload {
  items?: LedgerUnifiedItem[]
  counts?: {
    registry?: number
    workspace?: number
    subagentRole?: number
    total?: number
  }
}

export const EMPTY_MASTER_LEDGER: MasterLedger = {
  summary: null,
  employees: [],
  staff: [],
  roster: null,
  schedule: null,
  unavailable: true,
  staffAvailable: false,
  settled: false,
}

function toLedgerNumber(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/** 把统一清单折成员工账本：只认注册表定义（只有它带战绩），总管本人不入列。 */
export function buildLedgerEmployees(items: readonly LedgerUnifiedItem[]): LedgerEmployee[] {
  const rows: LedgerEmployee[] = []
  for (const item of items) {
    if (item.source !== 'registry' || isMasterAgent(item)) continue
    const { title } = unifiedRowLabel(item)
    const stats = item.stats
    rows.push({
      id: item.id,
      title,
      sourceLabel: item.sourceLabel,
      status: item.status ?? '',
      runs7d: stats?.runs7d ?? 0,
      runsTotal: stats?.runsTotal ?? 0,
      successRate: stats?.successRate ?? 0,
      costPoints7d: toLedgerNumber(stats?.costPoints7d),
      lastRunStatus: stats?.lastRunStatus ?? null,
      lastRunAt: stats?.lastRunAt ?? null,
    })
  }
  rows.sort(
    (a, b) =>
      b.costPoints7d - a.costPoints7d ||
      b.runs7d - a.runs7d ||
      a.title.localeCompare(b.title, 'zh-CN'),
  )
  return rows
}

/** 在编花名册：三套体系全员（除总管），标题与账本同一套拆分口径，供扩编套件判在位。 */
export function buildLedgerStaff(items: readonly LedgerUnifiedItem[]): LedgerStaff[] {
  const rows: LedgerStaff[] = []
  for (const item of items) {
    if (isMasterAgent(item)) continue
    const { title } = unifiedRowLabel(item)
    rows.push({
      id: item.id,
      title,
      source: item.source,
      sourceLabel: item.sourceLabel,
      status: item.status ?? '',
      role: item.role ?? '',
    })
  }
  return rows
}

/** 把排班列表折成一条概览：在排 N 条、启用 M 条、最近一次何时响。 */
export function foldLedgerSchedule(items: readonly LedgerScheduleLite[]): LedgerSchedule {
  const nexts = items
    .map((it) => it.nextRunAt)
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .sort()
  return {
    total: items.length,
    enabled: items.filter((it) => it.enabled !== false).length,
    nextRunAt: nexts[0] ?? null,
  }
}

/**
 * 三路接口结果合成一份账本状态。
 * 任何一路没取到（null）都按「没有」处理并在屏上写读不到，不补 0。
 */
export function buildMasterLedger(input: {
  summary: LedgerSummary | null
  unified: LedgerUnifiedPayload | null
  scheduleItems: readonly LedgerScheduleLite[] | null
}): MasterLedger {
  const { summary, unified, scheduleItems } = input
  const items = unified && Array.isArray(unified.items) ? unified.items : null
  const counts = unified && unified.counts ? unified.counts : null
  return {
    summary,
    employees: items ? buildLedgerEmployees(items) : [],
    staff: items ? buildLedgerStaff(items) : [],
    roster: counts
      ? {
          registry: toLedgerNumber(counts.registry),
          workspace: toLedgerNumber(counts.workspace),
          subagentRole: toLedgerNumber(counts.subagentRole),
          total: toLedgerNumber(counts.total),
        }
      : null,
    schedule: scheduleItems ? foldLedgerSchedule(scheduleItems) : null,
    unavailable: summary === null,
    staffAvailable: items !== null,
    settled: true,
  }
}

/** 递话给总管：要它用账本真数字算账，再给能当场动手的增收动作，不许编。 */
export const LEDGER_PROMPT =
  '把经营账本读一遍：用 run_summary 和每只智能体的战绩数字，说清近 7 天派了多少活、成功率多少、花了多少智汇值和 Token，谁产出最高、谁在拖后腿；再给最多三条能当场执行的下一步（该加谁、该停谁、该把什么排成定时任务）。取不到就直说取不到，不要编。'

const LEDGER_TEXT_PREFIX = 'master.ledgerText.'

/** 账本递话（带翻译器）：缺词条/没传翻译器回落到旧中文，不把词条键展示给用户。 */
export function buildLedgerPrompt(t?: MasterTextFn | null): string {
  return masterText(t, LEDGER_TEXT_PREFIX, 'ledgerPrompt', LEDGER_PROMPT)
}

/** 唤醒话术里一次最多点出 12 个空闲员工，再多就把总管的话顶满、也不方便人核对。 */
const IDLE_WAKE_LIMIT = 12

/**
 * 账本里「在注册表但近 7 天一次活都没派过」的员工（停用的不算空闲，跳过）。
 * 只认能叫得应名字的员工，空标题不往总管话术里塞。
 */
export function idleLedgerEmployees(employees: readonly LedgerEmployee[]): LedgerEmployee[] {
  return employees.filter(
    (emp) => emp.runs7d <= 0 && emp.title.trim().length > 0 && emp.status !== 'disabled',
  )
}

/**
 * 「叫醒空闲员工」话术（2026-12-17 立）：
 * 把账本里真实的空闲名单递给总管，让它先核对能不能派单，再挑 1–3 人各派一单短活试工。
 * 没有空闲员工返回 null（界面不显示按钮）；不许编名单、不许替老板停用/删除/改配置。
 */
export function buildWakeIdlePrompt(
  employees: readonly LedgerEmployee[],
  t?: MasterTextFn | null,
): string | null {
  const idle = idleLedgerEmployees(employees)
  if (idle.length === 0) return null
  const shown = idle.slice(0, IDLE_WAKE_LIMIT)
  const names = shown
    .map((emp) =>
      masterText(t, LEDGER_TEXT_PREFIX, 'nameQuote', `《${emp.title.trim()}》`, {
        name: emp.title.trim(),
      }),
    )
    .join(masterText(t, LEDGER_TEXT_PREFIX, 'wakeIdleJoin', '、'))
  const moreCount = idle.length - shown.length
  const more =
    moreCount > 0
      ? masterText(t, LEDGER_TEXT_PREFIX, 'wakeIdleMore', `等 ${idle.length} 个`, {
          count: idle.length,
        })
      : ''
  const head = masterText(
    t,
    LEDGER_TEXT_PREFIX,
    'wakeIdleHead',
    `经营账本里，注册表上有 ${idle.length} 个员工近 7 天一次活都没派过：${names}${more}。`,
    { count: idle.length, names, more },
  )
  return [
    head,
    masterText(
      t,
      LEDGER_TEXT_PREFIX,
      'wakeIdleAsk',
      '请先用 agent_registry.list 核对这些员工还能不能派单（停用或草稿的跳过），再从里面挑 1 到 3 个最适合现在开工的，按他们各自擅长的方向各派一单短活当试工：任务写清交付物和验收标准，能并行就并行；派完告诉我派了谁、干什么、去哪里看结果。不要替我停用、删除或改配置。',
    ),
  ].join('')
}

/** 积分：整数直接千分位；不足 100 的保留至多两位小数，不摆 4 位尾巴。 */
export function costText(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100) return Math.round(value).toLocaleString('zh-CN')
  const rounded = Math.round(value * 100) / 100
  return rounded.toLocaleString('zh-CN')
}

/** Token 体积：过万按「万」、过亿按「亿」，不上屏一长串原始数字。 */
export function tokenText(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)} 亿`
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)} 万`
  return Math.round(value).toLocaleString('zh-CN')
}

export function percentText(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

/** 员工一行的人话摘要：没派过活的不写成功率，派过的三个数一起给。 */
export function employeeText(emp: LedgerEmployee, t?: MasterTextFn): string {
  const tr = resolveMasterText(t)
  if (emp.runs7d <= 0) {
    return emp.runsTotal > 0
      ? tr('master.shared.empRecentNone', { total: emp.runsTotal })
      : tr('master.shared.empNever')
  }
  return tr('master.shared.empLine', {
    runs: emp.runs7d,
    rate: percentText(emp.successRate),
    cost: costText(emp.costPoints7d),
  })
}

/** 员工账本最多列 20 行，再多滚屏也没人看，其余用一行尾注交代。 */
export const EMPLOYEE_LIMIT = 20

/** 活种的人话叫法（Web「我的任务」与经营账本共用这一份）。 */
const MODE_KEYS: Record<string, string> = {
  single: 'master.shared.modeSingle',
  parallel: 'master.shared.modeParallel',
  pipeline: 'master.shared.modePipeline',
  debate: 'master.shared.modeDebate',
  vote: 'master.shared.modeVote',
  critique: 'master.shared.modeCritique',
  team: 'master.shared.modeTeam',
  hierarchical: 'master.shared.modeHierarchical',
  decomposed: 'master.shared.modeDecomposed',
  recursive: 'master.shared.modeRecursive',
}

export function modeLabel(mode?: string, t?: MasterTextFn): string {
  if (!mode) return ''
  const tr = resolveMasterText(t)
  return tr(MODE_KEYS[mode] ?? 'master.shared.modeFallback')
}
