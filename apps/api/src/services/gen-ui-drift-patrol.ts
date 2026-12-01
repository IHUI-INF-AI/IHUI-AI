// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 表结构巡检（第三十三轮）。
 *
 * 第二十六轮只在打开/编辑页面时用 `checkSpecDrift` 检查一次；已发布页面在源表变化后
 * 不会自动下线，也没有后台告警。这里补一个 API 进程内巡检：
 * - 读取所有已发布 `admin_page_spec.*`；
 * - 按 `gen.<table>.list` 取来源表真实结构（gen_table + information_schema）；
 * - 复用 `@ihui/shared/spec/gen-ui-drift` 的同一套判据；
 * - 结果落 `admin_page_spec_drift_patrol.last`，阻断/不可用写 warn，可选 webhook。
 *
 * 边界：单 API 进程内定时器，不是分布式调度器；多实例会各跑一份。
 * 只读检查，不改 spec、不改表结构、不自动下线页面。
 */
import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { genTable, genTableColumn, sysDictData } from '@ihui/database'
import {
  checkSpecDrift,
  sourceTableFromSpec,
  type DriftSpecLike,
  type DriftStatus,
  type DriftTablePayloadLike,
  type SpecDriftReport,
} from '@ihui/shared/spec/gen-ui-drift'
import {
  findConfigByKey,
  createConfig,
  updateConfig,
  findConfigsByKeyPrefix,
} from '../db/system-queries.js'
import { logger } from '../utils/logger.js'
import { getProcessRole } from '../utils/process-role.js'

export const DRIFT_PATROL_CONFIG_KEY = 'admin_page_spec_drift_patrol.last'
export const DRIFT_PATROL_KEY_PREFIX = 'admin_page_spec_drift_patrol.'

const PAGE_SPEC_KEY_PREFIX = 'admin_page_spec.'
const DEFAULT_INTERVAL_MS = 5 * 60_000
const MIN_INTERVAL_MS = 10_000
const MAX_PERSISTED_ITEMS = 50

export type DriftPatrolTrigger = 'scheduler' | 'manual'

export interface DriftPatrolItem {
  specId: string
  table: string | null
  status: DriftStatus
  blocking: boolean
  issueCount: number
  errors: string[]
  warnings: string[]
  specColumns: number
  tableColumns: number
  message: string
}

export interface DriftPatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: DriftPatrolTrigger
  databasePages: number
  applicable: number
  okCount: number
  warningCount: number
  errorCount: number
  unavailableCount: number
  blockingCount: number
  issueCount: number
  items: DriftPatrolItem[]
  error: string | null
}

export interface DriftPatrolSettings {
  enabled: boolean
  intervalMs: number
}

export interface DriftPatrolStatus extends DriftPatrolSettings {
  last: DriftPatrolState | null
}

export interface DriftPatrolSummary {
  databasePages: number
  applicable: number
  items: DriftPatrolItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function parseDriftPatrolState(raw: string | null | undefined): DriftPatrolState | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as unknown
    if (!isRecord(value) || value['version'] !== 1) return null
    const checkedAt = typeof value['checkedAt'] === 'string' ? value['checkedAt'] : ''
    if (!checkedAt) return null
    const trigger = value['trigger'] === 'scheduler' ? 'scheduler' : 'manual'
    const items = Array.isArray(value['items'])
      ? value['items'].filter(isRecord).map((item) => ({
          specId: typeof item['specId'] === 'string' ? item['specId'] : '(unknown)',
          table: typeof item['table'] === 'string' ? item['table'] : null,
          status: (item['status'] === 'warning' ||
          item['status'] === 'error' ||
          item['status'] === 'unavailable'
            ? item['status']
            : 'ok') as DriftStatus,
          blocking: item['blocking'] === true,
          issueCount: Number.isFinite(item['issueCount']) ? Number(item['issueCount']) : 0,
          errors: Array.isArray(item['errors'])
            ? item['errors'].filter((message): message is string => typeof message === 'string')
            : [],
          warnings: Array.isArray(item['warnings'])
            ? item['warnings'].filter((message): message is string => typeof message === 'string')
            : [],
          specColumns: Number.isFinite(item['specColumns']) ? Number(item['specColumns']) : 0,
          tableColumns: Number.isFinite(item['tableColumns']) ? Number(item['tableColumns']) : 0,
          message: typeof item['message'] === 'string' ? item['message'] : '',
        }))
      : []
    return {
      version: 1,
      checkedAt,
      durationMs: Number.isFinite(value['durationMs']) ? Number(value['durationMs']) : 0,
      trigger,
      databasePages: Number.isFinite(value['databasePages']) ? Number(value['databasePages']) : 0,
      applicable: Number.isFinite(value['applicable']) ? Number(value['applicable']) : 0,
      okCount: Number.isFinite(value['okCount']) ? Number(value['okCount']) : 0,
      warningCount: Number.isFinite(value['warningCount']) ? Number(value['warningCount']) : 0,
      errorCount: Number.isFinite(value['errorCount']) ? Number(value['errorCount']) : 0,
      unavailableCount: Number.isFinite(value['unavailableCount'])
        ? Number(value['unavailableCount'])
        : 0,
      blockingCount: Number.isFinite(value['blockingCount']) ? Number(value['blockingCount']) : 0,
      issueCount: Number.isFinite(value['issueCount']) ? Number(value['issueCount']) : 0,
      items,
      error: typeof value['error'] === 'string' ? value['error'] : null,
    }
  } catch {
    return null
  }
}

/** 从环境变量解析巡检开关；NODE_ENV=test 默认关闭，避免单测后台写库。 */
export function getDriftPatrolSettings(env: NodeJS.ProcessEnv = process.env): DriftPatrolSettings {
  const raw = env.GEN_UI_DRIFT_PATROL_INTERVAL_MS?.trim()
  if (raw === undefined || raw === '') {
    if (env.NODE_ENV === 'test') return { enabled: false, intervalMs: 0 }
    return { enabled: true, intervalMs: DEFAULT_INTERVAL_MS }
  }
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { enabled: false, intervalMs: 0 }
  }
  return { enabled: true, intervalMs: Math.max(MIN_INTERVAL_MS, Math.floor(parsed)) }
}

export async function readDriftPatrolState(): Promise<DriftPatrolState | null> {
  const row = await findConfigByKey(DRIFT_PATROL_CONFIG_KEY)
  return parseDriftPatrolState(row?.value)
}

export async function getDriftPatrolStatus(): Promise<DriftPatrolStatus> {
  const settings = getDriftPatrolSettings()
  return { ...settings, last: await readDriftPatrolState() }
}

async function persistDriftPatrolState(state: DriftPatrolState): Promise<void> {
  const value = JSON.stringify(state)
  const existing = await findConfigByKey(DRIFT_PATROL_CONFIG_KEY)
  if (existing) {
    await updateConfig(existing.id, { value })
    return
  }
  await createConfig({
    key: DRIFT_PATROL_CONFIG_KEY,
    value,
    type: 'json',
    category: 'gen-ui',
    description: '生成式 UI 表结构巡检最近一次结果（服务端写入，管理台只读）',
  })
}

function parseTableOptions(options: string | null): Record<string, unknown> {
  if (!options) return {}
  try {
    const parsed: unknown = JSON.parse(options)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

interface ColumnFactRow {
  column_name: string
  column_default: string | null
  is_nullable: string
  data_type: string
  character_maximum_length: number | string | null
}

export async function loadTablePayload(tableName: string): Promise<DriftTablePayloadLike | null> {
  const [tableRow] = await db
    .select()
    .from(genTable)
    .where(eq(genTable.tableName, tableName))
    .limit(1)
  if (!tableRow) return null

  const columns = await db
    .select()
    .from(genTableColumn)
    .where(eq(genTableColumn.tableId, tableRow.tableId))
    .orderBy(genTableColumn.sort)

  const facts = (await db.execute(sql`
    SELECT column_name, column_default, is_nullable, data_type, character_maximum_length
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${tableName}
  `)) as unknown as ColumnFactRow[]
  const factMap = new Map(
    facts.map((fact) => [
      fact.column_name,
      {
        columnDefault: fact.column_default,
        isNullable: fact.is_nullable === 'YES',
        dataType: fact.data_type,
        characterMaximumLength:
          fact.character_maximum_length === null ? null : Number(fact.character_maximum_length),
      },
    ]),
  )

  const dictTypes = Array.from(
    new Set(
      columns.map((column) => column.dictType).filter((type): type is string => Boolean(type)),
    ),
  )
  const dictionaries: Record<string, Array<{ value: string; label: string }>> = {}
  if (dictTypes.length > 0) {
    const dictRows = await db
      .select({
        dictType: sysDictData.dictType,
        dictValue: sysDictData.dictValue,
        dictLabel: sysDictData.dictLabel,
      })
      .from(sysDictData)
      .where(inArray(sysDictData.dictType, dictTypes))
      .orderBy(sysDictData.dictSort, sysDictData.dictCode)
    for (const row of dictRows) {
      const type = row.dictType?.toLowerCase()
      if (!type || !row.dictValue) continue
      const list = dictionaries[type] ?? []
      list.push({ value: row.dictValue, label: row.dictLabel || row.dictValue })
      dictionaries[type] = list
    }
  }

  return {
    table: { tableName: tableRow.tableName },
    columns: columns.map((column) => {
      const fact = factMap.get(column.columnName)
      return {
        ...column,
        columnDefault: fact?.columnDefault ?? null,
        isNullable: fact?.isNullable ?? null,
        actualDataType: fact?.dataType ?? null,
        characterMaximumLength: fact?.characterMaximumLength ?? null,
      }
    }),
    dictionaries,
    readOnly: parseTableOptions(tableRow.options).readOnly === true,
  }
}

function reportToItem(specId: string, report: SpecDriftReport): DriftPatrolItem {
  return {
    specId,
    table: report.table,
    status: report.status,
    blocking: report.blocking,
    issueCount: report.errors.length + report.warnings.length,
    errors: report.errors,
    warnings: report.warnings,
    specColumns: report.specColumns,
    tableColumns: report.tableColumns,
    message: report.errors[0] ?? report.warnings[0] ?? '结构一致',
  }
}

/**
 * 收集一遍所有已发布 spec 的漂移状态。单页读取失败只让该页 unavailable，不拖垮整轮巡检。
 * 非 gen.<table> 的 spec 不适用，不计入 applicable。
 */
export async function collectDriftPatrolOverview(): Promise<DriftPatrolSummary> {
  const rows = await findConfigsByKeyPrefix(PAGE_SPEC_KEY_PREFIX)
  const published = rows.filter(
    (row) => !row.key.endsWith('_draft') && !row.key.endsWith('_history') && row.value,
  )
  const items: DriftPatrolItem[] = []

  for (const row of published) {
    let parsed: unknown
    try {
      parsed = JSON.parse(row.value)
    } catch (error) {
      items.push({
        specId: row.key.slice(PAGE_SPEC_KEY_PREFIX.length),
        table: null,
        status: 'unavailable',
        blocking: false,
        issueCount: 1,
        errors: [],
        warnings: [`spec JSON 解析失败：${error instanceof Error ? error.message : String(error)}`],
        specColumns: 0,
        tableColumns: 0,
        message: `spec JSON 解析失败：${error instanceof Error ? error.message : String(error)}`,
      })
      continue
    }

    if (!isRecord(parsed)) continue
    const specId =
      typeof parsed['id'] === 'string' ? parsed['id'] : row.key.slice(PAGE_SPEC_KEY_PREFIX.length)
    let table: string | null
    try {
      table = sourceTableFromSpec(parsed as unknown as DriftSpecLike)
    } catch {
      table = null
    }
    if (!table) continue

    try {
      const payload = await loadTablePayload(table)
      const report = checkSpecDrift(parsed as unknown as DriftSpecLike, payload)
      items.push(reportToItem(specId, report))
    } catch (error) {
      const message = `读取来源表 ${table} 失败：${error instanceof Error ? error.message : String(error)}`
      items.push({
        specId,
        table,
        status: 'unavailable',
        blocking: false,
        issueCount: 1,
        errors: [],
        warnings: [message],
        specColumns: 0,
        tableColumns: 0,
        message,
      })
    }
  }

  items.sort((a, b) => {
    const rank: Record<string, number> = { error: 0, unavailable: 1, warning: 2, ok: 3 }
    const delta = (rank[a.status] ?? 4) - (rank[b.status] ?? 4)
    return delta !== 0 ? delta : a.specId.localeCompare(b.specId)
  })

  return {
    databasePages: published.length,
    applicable: items.length,
    items,
  }
}

function summarize(
  items: DriftPatrolItem[],
): Pick<
  DriftPatrolState,
  'okCount' | 'warningCount' | 'errorCount' | 'unavailableCount' | 'blockingCount' | 'issueCount'
> {
  const okCount = items.filter((item) => item.status === 'ok').length
  const warningCount = items.filter((item) => item.status === 'warning').length
  const errorCount = items.filter((item) => item.status === 'error').length
  const unavailableCount = items.filter((item) => item.status === 'unavailable').length
  return {
    okCount,
    warningCount,
    errorCount,
    unavailableCount,
    blockingCount: items.filter((item) => item.blocking).length,
    issueCount: warningCount + errorCount + unavailableCount,
  }
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 500)
}

async function sendDriftWebhook(state: DriftPatrolState): Promise<void> {
  const webhook =
    process.env.GEN_UI_DRIFT_ALERT_WEBHOOK?.trim() || process.env.GEN_UI_AUDIT_ALERT_WEBHOOK?.trim()
  if (!webhook) return
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: 'gen_ui_drift_patrol_issue',
        checkedAt: state.checkedAt,
        blockingCount: state.blockingCount,
        errorCount: state.errorCount,
        unavailableCount: state.unavailableCount,
        items: state.items
          .filter((item) => item.status !== 'ok' && item.status !== 'warning')
          .slice(0, 10)
          .map((item) => ({
            specId: item.specId,
            table: item.table,
            status: item.status,
            message: item.message,
          })),
      }),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) {
      logger.warn('[gen-ui-drift-patrol] 告警 webhook 返回非 2xx', { status: response.status })
    }
  } catch (error) {
    logger.warn('[gen-ui-drift-patrol] 告警 webhook 发送失败', {
      err: error instanceof Error ? error.message : String(error),
    })
  }
}

export async function runDriftPatrolOnce(
  trigger: DriftPatrolTrigger,
  collect: () => Promise<DriftPatrolSummary> = collectDriftPatrolOverview,
): Promise<DriftPatrolState> {
  const startedAt = Date.now()
  let state: DriftPatrolState
  try {
    const summary = await collect()
    state = {
      version: 1,
      checkedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      trigger,
      databasePages: summary.databasePages,
      applicable: summary.applicable,
      ...summarize(summary.items),
      items: summary.items.slice(0, MAX_PERSISTED_ITEMS),
      error: null,
    }
  } catch (error) {
    const message = errorMessage(error)
    state = {
      version: 1,
      checkedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      trigger,
      databasePages: 0,
      applicable: 0,
      okCount: 0,
      warningCount: 0,
      errorCount: 0,
      unavailableCount: 0,
      blockingCount: 0,
      issueCount: 0,
      items: [],
      error: message,
    }
    logger.warn('[gen-ui-drift-patrol] 巡检采集失败', { err: message })
  }

  try {
    await persistDriftPatrolState(state)
  } catch (error) {
    logger.warn('[gen-ui-drift-patrol] 巡检结果落库失败', {
      err: error instanceof Error ? error.message : String(error),
    })
  }

  if (state.blockingCount > 0 || state.unavailableCount > 0 || state.error) {
    logger.warn('[gen-ui-drift-patrol] 发现表结构阻断/不可用', {
      checkedAt: state.checkedAt,
      blockingCount: state.blockingCount,
      unavailableCount: state.unavailableCount,
      items: state.items
        .filter((item) => item.blocking || item.status === 'unavailable')
        .slice(0, 5),
    })
    void sendDriftWebhook(state)
  } else if (state.warningCount > 0) {
    logger.info('[gen-ui-drift-patrol] 表结构有 warning', {
      checkedAt: state.checkedAt,
      warningCount: state.warningCount,
    })
  }

  return state
}

export interface DriftPatrolHandle {
  stop: () => void
}

export function startDriftPatrol(): DriftPatrolHandle {
  const settings = getDriftPatrolSettings()
  if (!settings.enabled || getProcessRole() !== 'api') {
    return { stop: () => undefined }
  }

  let inFlight = false
  let interval: NodeJS.Timeout | null = null

  const tick = async (): Promise<void> => {
    if (inFlight) return
    inFlight = true
    try {
      await runDriftPatrolOnce('scheduler')
    } catch (error) {
      logger.warn('[gen-ui-drift-patrol] 定时巡检异常', {
        err: error instanceof Error ? error.message : String(error),
      })
    } finally {
      inFlight = false
    }
  }

  const initial = setTimeout(() => {
    void tick()
    interval = setInterval(() => void tick(), settings.intervalMs)
    interval.unref()
  }, 5_000)
  initial.unref()

  return {
    stop: () => {
      clearTimeout(initial)
      if (interval) clearInterval(interval)
      interval = null
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
