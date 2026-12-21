// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 用量补充账本（2026-12-22 第 198 批）：网关外直连与上报用量。
 *
 * 网关只看到经过自己的请求，Magpie 还统计两类「没走网关」的用量：
 * - `session`：各台电脑上的 Agent 直接调用模型，由本地采集器把脱敏记录逐行追加到
 *   `direct-usage.jsonl`（可用 `RELAY_MAGPIE_DIRECT_USAGE_FILE` 覆盖，支持逗号/分号多文件）；
 * - `reported`：Agent/采集器通过 `POST /v1/magpie/usage/requests` 上报，落盘到
 *   `reported-usage.jsonl`（`RELAY_MAGPIE_REPORTED_USAGE_FILE` 可覆盖），按网关 Key 归属。
 * 两类记录都只含用量元数据，绝不接收或保存对话正文；损坏行跳过，绝不把解析失败当成功。
 * 参考文档口径：`/v1/magpie/usage` 汇总只看网关行，`/v1/magpie/usage/requests` 的
 * `total/by/through/direct` 才覆盖全部匹配行（会话行与上报行）。
 */
import { randomUUID, createHash } from 'node:crypto'
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { libraryConfigPath } from './relay-library-paths.js'
import { MagpieGatewayApiError, type MagpieGatewayCaller } from './relay-magpie-remote-serving.js'
import type { UsageRow } from './relay-magpie-usage.js'

type JsonRecord = Record<string, unknown>
export type UsageExtraOrigin = 'session' | 'reported'

export interface PersistedExtraUsageRecord {
  id: string
  originalId?: string
  time: string
  ownerKeyId?: string
  ownerUserId?: string
  agent: string
  provider: string
  model: string
  account: string
  purpose: string
  failed: boolean
  retried: boolean
  via: string
  computer: string
  in: number
  out: number
  tokens: number
  cache_read: number
  cache_write: number
  cost: number
  ms: number
  ttft_ms: number | null
  status: number | string | null
  conversationId: string
}

const MAX_STRING = 200
const MAX_SCAN_LINES = 20_000

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {}
}

function text(value: unknown, max = MAX_STRING): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

function bool(value: unknown): boolean {
  return value === true || value === 'true' || value === 1 || value === '1'
}

function parseTime(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
    return null
  }
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d.toISOString() : null
}

function numOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null
}

export function magpieReportedUsageFilePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MAGPIE_REPORTED_USAGE_FILE ?? '').trim()
  if (override) return override
  return join(dirname(libraryConfigPath()), 'reported-usage.jsonl')
}

export function magpieDirectUsageFilePaths(env: NodeJS.ProcessEnv = process.env): string[] {
  const override = String(env.RELAY_MAGPIE_DIRECT_USAGE_FILE ?? '').trim()
  if (override) {
    return override
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return [join(dirname(libraryConfigPath()), 'direct-usage.jsonl')]
}

function extraRowId(rawId: string, salt = ''): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 48)
  if (cleaned) return `u_${cleaned}`
  const digest = createHash('sha256').update(salt).digest('hex').slice(0, 24)
  return `u_${digest}`
}

/** 把落盘的会话/上报记录转成用量账本行；字段缺失或非法时返回 null。 */
export function storedExtraRecordToUsageRow(
  raw: unknown,
  origin: UsageExtraOrigin,
  fallbackId = '',
): UsageRow | null {
  const obj = asRecord(raw)
  const model = text(obj.model)
  const time = parseTime(obj.time ?? obj.createdAt ?? obj.created_at)
  if (!model || !time) return null
  const id = extraRowId(text(obj.id), `${origin}|${fallbackId}|${time}|${model}`)
  const inTokens = num(obj.in ?? obj.input_tokens ?? obj.prompt_tokens ?? obj.promptTokens)
  const outTokens = num(
    obj.out ?? obj.output_tokens ?? obj.completion_tokens ?? obj.completionTokens,
  )
  const tokens = num(obj.tokens ?? obj.total_tokens ?? obj.totalTokens) || inTokens + outTokens
  const conversationId = text(obj.conversationId ?? obj.conversation_id ?? obj.session_id, 120)
  const nativeSessionId = text(obj.native_session_id ?? obj.nativeSessionId, 120)
  const status = obj.status
  const safeStatus = typeof status === 'number' || typeof status === 'string' ? status : null
  const originalIds: Record<string, string> = {}
  const sourceRequestId = text(obj.originalId ?? obj.request_id ?? obj.requestId)
  if (sourceRequestId) originalIds.request_id = sourceRequestId
  if (conversationId) originalIds.session_id = conversationId
  if (nativeSessionId) originalIds.native_session_id = nativeSessionId
  return {
    id,
    time,
    agent: text(obj.agent) || 'unknown',
    provider: text(obj.provider),
    model,
    account: text(obj.account) || text(obj.ownerKeyId) || origin,
    callerKey: text(obj.callerKey) || text(obj.ownerKeyId) || 'none',
    purpose: text(obj.purpose) || 'chat',
    failed: bool(obj.failed),
    retried: bool(obj.retried),
    via: text(obj.via) || origin,
    computer: text(obj.computer ?? obj.machine ?? obj.host),
    in: inTokens,
    out: outTokens,
    tokens,
    cache_read: num(obj.cache_read ?? obj.cacheReadTokens),
    cache_write: num(obj.cache_write ?? obj.cacheCreationTokens),
    cost: num(obj.cost ?? obj.costCents),
    ms: num(obj.ms ?? obj.latencyMs),
    ttft_ms: numOrNull(obj.ttft_ms ?? obj.ttftMs),
    status: safeStatus,
    origin,
    seq: 1,
    conversationId,
    original_ids: originalIds,
  }
}

function ownerFields(raw: JsonRecord): { ownerKeyId?: string; ownerUserId?: string } {
  const ownerKeyId = text(raw.ownerKeyId, 80)
  const ownerUserId = text(raw.ownerUserId, 80)
  return {
    ...(ownerKeyId ? { ownerKeyId } : {}),
    ...(ownerUserId ? { ownerUserId } : {}),
  }
}

export interface NormalizeReportedUsageResult {
  record: PersistedExtraUsageRecord
  row: UsageRow
}

/** 校验外部上报：必须带模型与可解析时间；用量数值取非负整数；不接受未知大型字段。 */
export function normalizeReportedUsageInput(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  input: unknown,
  now = Date.now(),
): NormalizeReportedUsageResult {
  const obj = asRecord(input)
  const model = text(obj.model)
  if (!model) {
    throw new MagpieGatewayApiError('上报用量必须提供 model', 400, 'usage_model_required')
  }
  const timeRaw = obj.time ?? obj.createdAt ?? obj.created_at
  const time =
    timeRaw === undefined || timeRaw === null ? new Date(now).toISOString() : parseTime(timeRaw)
  if (!time) {
    throw new MagpieGatewayApiError('上报用量的时间无效', 400, 'usage_time_invalid')
  }
  const requestedId = text(obj.id, 80)
  const id = requestedId || `rep_${randomUUID().replace(/-/g, '')}`
  const inTokens = num(obj.in ?? obj.input_tokens ?? obj.prompt_tokens ?? obj.promptTokens)
  const outTokens = num(
    obj.out ?? obj.output_tokens ?? obj.completion_tokens ?? obj.completionTokens,
  )
  const tokens = num(obj.tokens ?? obj.total_tokens ?? obj.totalTokens) || inTokens + outTokens
  const status = obj.status
  const safeStatus = typeof status === 'number' || typeof status === 'string' ? status : null
  const record: PersistedExtraUsageRecord = {
    id,
    ...(requestedId ? { originalId: requestedId } : {}),
    time,
    ownerKeyId: caller.id,
    ownerUserId: caller.userId,
    agent: text(obj.agent) || 'unknown',
    provider: text(obj.provider),
    model,
    account: text(obj.account) || caller.id,
    purpose: text(obj.purpose) || 'chat',
    failed: bool(obj.failed),
    retried: bool(obj.retried),
    via: text(obj.via) || 'reported',
    computer: text(obj.computer ?? obj.machine ?? obj.host),
    in: inTokens,
    out: outTokens,
    tokens,
    cache_read: num(obj.cache_read ?? obj.cacheReadTokens),
    cache_write: num(obj.cache_write ?? obj.cacheCreationTokens),
    cost: num(obj.cost ?? obj.costCents),
    ms: num(obj.ms ?? obj.latencyMs),
    ttft_ms: numOrNull(obj.ttft_ms ?? obj.ttftMs),
    status: safeStatus,
    conversationId: text(obj.conversationId ?? obj.conversation_id ?? obj.session_id, 120),
  }
  const row = storedExtraRecordToUsageRow(
    { ...record, callerKey: caller.id },
    'reported',
    record.id,
  )
  if (!row) {
    throw new MagpieGatewayApiError('上报用量无法转换为账本行', 400, 'usage_invalid')
  }
  return { record, row }
}

async function readJsonlRecords(file: string): Promise<JsonRecord[]> {
  let raw = ''
  try {
    raw = await readFile(file, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return []
    throw err
  }
  const lines = raw.split(/\r?\n/).filter((line) => line.trim())
  const slice = lines.length > MAX_SCAN_LINES ? lines.slice(-MAX_SCAN_LINES) : lines
  const records: JsonRecord[] = []
  for (const line of slice) {
    try {
      const parsed = JSON.parse(line) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        records.push(parsed as JsonRecord)
      }
    } catch {
      // 损坏行跳过：一条坏记录不拖垮整份用量账本。
    }
  }
  return records
}

/** 读取会话文件（session）与上报（reported）两类补充用量；按调用者与受限 Key 过滤。 */
export async function loadExtraUsageRows(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  held: boolean,
  since: Date | null,
  env: NodeJS.ProcessEnv = process.env,
): Promise<UsageRow[]> {
  const rows: UsageRow[] = []
  const include = (owner: { ownerKeyId?: string; ownerUserId?: string }): boolean => {
    if (owner.ownerUserId && owner.ownerUserId !== caller.userId) return false
    if (held && owner.ownerKeyId !== caller.id) return false
    return true
  }
  const push = (raw: JsonRecord, origin: UsageExtraOrigin, fallbackId: string) => {
    if (!include(ownerFields(raw))) return
    const row = storedExtraRecordToUsageRow(raw, origin, fallbackId)
    if (!row) return
    if (since && Date.parse(row.time) < since.getTime()) return
    rows.push(row)
  }
  const directFiles = magpieDirectUsageFilePaths(env)
  for (let f = 0; f < directFiles.length; f++) {
    const records = await readJsonlRecords(directFiles[f]!)
    records.forEach((raw, i) => push(raw, 'session', `session:${f}:${i}`))
  }
  const reported = await readJsonlRecords(magpieReportedUsageFilePath(env))
  reported.forEach((raw, i) => push(raw, 'reported', `reported:${i}`))
  return rows
}

export interface AppendReportedUsageResult {
  id: string
  row: UsageRow
  duplicate: boolean
}

/**
 * 写入一条上报用量：同 Key 下相同 id 幂等（重复上报返回已有行，不再追加）；
 * 文件以 0600 权限追加，目录不存在则创建。
 */
export async function appendReportedUsageForCaller(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  input: unknown,
  opts: { now?: number; env?: NodeJS.ProcessEnv } = {},
): Promise<AppendReportedUsageResult> {
  const env = opts.env ?? process.env
  const { record, row } = normalizeReportedUsageInput(caller, input, opts.now ?? Date.now())
  const file = magpieReportedUsageFilePath(env)
  const existing = await readJsonlRecords(file)
  const found = existing.find(
    (r) => text(r.id, 80) === record.id && text(r.ownerKeyId, 80) === caller.id,
  )
  if (found) {
    const existingRow = storedExtraRecordToUsageRow(
      { ...found, callerKey: caller.id },
      'reported',
      record.id,
    )
    if (existingRow) return { id: record.id, row: existingRow, duplicate: true }
  }
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  await appendFile(file, `${JSON.stringify(record)}\n`, { encoding: 'utf8', mode: 0o600 })
  return { id: record.id, row: { ...row, callerKey: caller.id }, duplicate: false }
}

export const __test__ = {
  storedExtraRecordToUsageRow,
  normalizeReportedUsageInput,
  readJsonlRecords,
  ownerFields,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
