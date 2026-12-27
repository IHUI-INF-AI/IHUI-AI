// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 用量补充账本（第 198/199/200 批）：会话文件直读与外部上报用量。
 *
 * 网关只看到经过自己的请求，Magpie 还统计两类「没走网关」的用量：
 * - `session`：各台电脑上的 Agent 直接调用模型，由采集器把脱敏记录逐行追加到
 *   `direct-usage.jsonl`（`RELAY_MAGPIE_DIRECT_USAGE_FILE` 可覆盖，支持逗号/分号多文件）；
 * - `reported`：外部应用通过 `POST /v1/magpie/usage/requests` 上报（参考文档契约：
 *   单条或最多 5000 条数组，必填 `t/agent/provider/model/rid`，负数/越界时间/缺字段
 *   整批拒绝并指名 `error.index + error.param`，已上报 `rid` 幂等跳过并跨重启生效）。
 * 两类记录只含用量元数据，绝不接收或保存对话正文；损坏行跳过，绝不把解析失败当成功。
 * 参考文档口径：`/v1/magpie/usage` 汇总只看网关行，`/v1/magpie/usage/requests` 的
 * `total/by/through/direct` 才覆盖全部匹配行（会话行与上报行）。
 */
import { createHash } from 'node:crypto'
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { libraryConfigPath } from './relay-library-paths.js'
import type { MagpieGatewayCaller } from './relay-magpie-remote-serving.js'
import type { UsageRow } from './relay-magpie-usage.js'

type JsonRecord = Record<string, unknown>
type UsageExtraOrigin = 'session' | 'reported'

export const REPORTED_USAGE_MAX_BATCH = 5000
const REPORTED_USAGE_MIN_TIME_MS = Date.UTC(2000, 0, 1)
const REPORTED_USAGE_MAX_FUTURE_MS = 60 * 60 * 1000

export class MagpieUsageRecordError extends Error {
  readonly code = 'usage_record_invalid'
  constructor(
    public index: number,
    public param: string,
    detail: string,
  ) {
    super(`record ${index}: ${param}: ${detail}`)
    this.name = 'MagpieUsageRecordError'
  }
}

interface PersistedExtraUsageRecord {
  id: string
  rid?: string
  time: string
  ownerKeyId?: string
  ownerUserId?: string
  agent: string
  provider: string
  model: string
  account: string
  providerKeyName?: string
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
  cache_write_1h?: number
  reasoning?: number
  cost: number
  ms: number
  ttft_ms: number | null
  first_text_ms?: number
  flow_ms?: number
  status: number | string | null
  effort?: string
  req?: string
  served?: string
  err?: string
  conversationId: string
  native_session_id?: string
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
  const time = parseTime(obj.t ?? obj.time ?? obj.createdAt ?? obj.created_at)
  if (!model || !time) return null
  const rid = text(obj.rid ?? obj.id, 120)
  const id = extraRowId(rid, `${origin}|${fallbackId}|${time}|${model}`)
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
  const sourceRequestId = origin === 'reported' ? rid : text(obj.request_id ?? obj.requestId)
  if (sourceRequestId) originalIds.request_id = sourceRequestId
  const sourceResponseId = text(obj.response_id ?? obj.responseId, 160)
  if (sourceResponseId) originalIds.response_id = sourceResponseId
  const clientResponseId = text(obj.client_response_id ?? obj.clientResponseId, 160)
  if (clientResponseId) originalIds.client_response_id = clientResponseId
  const messageId = text(obj.message_id ?? obj.messageId, 160)
  if (messageId) originalIds.message_id = messageId
  if (conversationId) originalIds.session_id = conversationId
  if (nativeSessionId) originalIds.native_session_id = nativeSessionId
  const cacheWrite1h = num(obj.cache_write_1h ?? obj.cacheWrite1h)
  const usageUnknown = obj.usage_unknown === true || obj.usageUnknown === true
  const askedEffort = text(obj.asked_effort ?? obj.askedEffort, 80)
  const upstreamStatusRaw = numOrNull(obj.upstream_status ?? obj.upstreamStatus)
  const upstreamStatus =
    upstreamStatusRaw !== null &&
    Number.isInteger(upstreamStatusRaw) &&
    upstreamStatusRaw >= 100 &&
    upstreamStatusRaw <= 599
      ? upstreamStatusRaw
      : undefined
  const requestTypeRaw = text(obj.request_type ?? obj.requestType, 20).toLowerCase()
  const requestType =
    requestTypeRaw === 'stream' || requestTypeRaw === 'sync' ? requestTypeRaw : undefined
  return {
    id,
    time,
    agent: text(obj.agent) || 'unknown',
    provider: text(obj.provider),
    model,
    account: text(obj.account) || text(obj.ownerKeyId) || origin,
    ...(text(obj.providerKeyName) ? { providerKeyName: text(obj.providerKeyName) } : {}),
    callerKey: text(obj.callerKey) || text(obj.ownerKeyId) || 'none',
    purpose: text(obj.purpose) || 'chat',
    failed: bool(obj.failed) || Boolean(text(obj.err)),
    retried: bool(obj.retried),
    via: text(obj.via) || origin,
    computer: text(obj.computer ?? obj.machine ?? obj.host),
    in: inTokens,
    out: outTokens,
    tokens,
    cache_read: num(obj.cache_read ?? obj.cacheReadTokens),
    cache_write: num(obj.cache_write ?? obj.cacheCreationTokens),
    ...(cacheWrite1h ? { cache_write_1h: cacheWrite1h } : {}),
    ...(num(obj.reasoning) ? { reasoning: num(obj.reasoning) } : {}),
    cost: num(obj.cost ?? obj.costCents),
    ms: num(obj.ms ?? obj.latencyMs),
    ttft_ms: numOrNull(obj.ttft_ms ?? obj.ttftMs),
    ...(numOrNull(obj.first_text_ms) !== null
      ? { first_text_ms: numOrNull(obj.first_text_ms)! }
      : {}),
    ...(numOrNull(obj.flow_ms) !== null ? { flow_ms: numOrNull(obj.flow_ms)! } : {}),
    status: safeStatus,
    ...(text(obj.effort) ? { effort: text(obj.effort) } : {}),
    ...(text(obj.req) ? { req: text(obj.req) } : {}),
    ...(text(obj.served) ? { served: text(obj.served) } : {}),
    ...(text(obj.err) ? { err: text(obj.err) } : {}),
    ...(usageUnknown ? { usage_unknown: true as const } : {}),
    ...(askedEffort ? { asked_effort: askedEffort } : {}),
    ...(upstreamStatus !== undefined ? { upstream_status: upstreamStatus } : {}),
    ...(requestType ? { request_type: requestType } : {}),
    ...(origin === 'reported' ? { source: 'reported' as const } : {}),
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

function requireString(obj: JsonRecord, keys: string[], index: number, param: string): string {
  for (const key of keys) {
    const v = obj[key]
    if (typeof v === 'string' && v.trim()) return v.trim().slice(0, MAX_STRING)
  }
  throw new MagpieUsageRecordError(index, param, 'is required')
}

function optionalNumber(
  obj: JsonRecord,
  keys: string[],
  index: number,
  param: string,
): number | undefined {
  for (const key of keys) {
    const raw = obj[key]
    if (raw === undefined || raw === null || raw === '') continue
    const n = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isFinite(n)) {
      throw new MagpieUsageRecordError(index, param, 'must be a number')
    }
    if (n < 0) {
      throw new MagpieUsageRecordError(index, param, 'must not be negative')
    }
    return Math.floor(n)
  }
  return undefined
}

function optionalFloat(
  obj: JsonRecord,
  keys: string[],
  index: number,
  param: string,
): number | undefined {
  for (const key of keys) {
    const raw = obj[key]
    if (raw === undefined || raw === null || raw === '') continue
    const n = typeof raw === 'number' ? raw : Number(raw)
    if (!Number.isFinite(n)) {
      throw new MagpieUsageRecordError(index, param, 'must be a number')
    }
    if (n < 0) {
      throw new MagpieUsageRecordError(index, param, 'must not be negative')
    }
    return n
  }
  return undefined
}

interface NormalizeReportedUsageResult {
  record: PersistedExtraUsageRecord
  row: UsageRow
}

/** 按参考文档上报契约校验单条记录：必填 t/agent/provider/model/rid，负数/越界时间整条拒绝。 */
export function normalizeReportedUsageInput(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  input: unknown,
  now = Date.now(),
  index = 0,
): NormalizeReportedUsageResult {
  const obj = asRecord(input)
  const rawTime = obj.t ?? obj.time ?? obj.createdAt ?? obj.created_at
  if (rawTime === undefined || rawTime === null || rawTime === '') {
    throw new MagpieUsageRecordError(index, 't', 'is required')
  }
  const time = parseTime(rawTime)
  if (!time) {
    throw new MagpieUsageRecordError(index, 't', 'must be an RFC 3339 time')
  }
  const timeMs = Date.parse(time)
  if (timeMs < REPORTED_USAGE_MIN_TIME_MS) {
    throw new MagpieUsageRecordError(index, 't', 'must not be before 2000-01-01T00:00:00Z')
  }
  if (timeMs > now + REPORTED_USAGE_MAX_FUTURE_MS) {
    throw new MagpieUsageRecordError(index, 't', 'must not be more than one hour ahead')
  }
  const agent = requireString(obj, ['agent'], index, 'agent')
  const provider = requireString(obj, ['provider'], index, 'provider')
  const model = requireString(obj, ['model'], index, 'model')
  const rid = requireString(obj, ['rid', 'id'], index, 'rid')

  const inTokens = optionalNumber(obj, ['in', 'input_tokens', 'prompt_tokens'], index, 'in') ?? 0
  const outTokens =
    optionalNumber(obj, ['out', 'output_tokens', 'completion_tokens'], index, 'out') ?? 0
  const cacheRead = optionalNumber(obj, ['cache_read'], index, 'cache_read') ?? 0
  const cacheWrite = optionalNumber(obj, ['cache_write'], index, 'cache_write') ?? 0
  const cacheWrite1h = optionalNumber(obj, ['cache_write_1h'], index, 'cache_write_1h')
  const reasoning = optionalNumber(obj, ['reasoning'], index, 'reasoning')
  const ms = optionalNumber(obj, ['ms'], index, 'ms') ?? 0
  const ttftMs = optionalNumber(obj, ['ttft_ms'], index, 'ttft_ms')
  const firstTextMs = optionalNumber(obj, ['first_text_ms'], index, 'first_text_ms')
  const flowMs = optionalNumber(obj, ['flow_ms'], index, 'flow_ms')
  const cost = optionalFloat(obj, ['cost'], index, 'cost')
  if (ttftMs !== undefined && firstTextMs !== undefined && firstTextMs < ttftMs) {
    throw new MagpieUsageRecordError(index, 'first_text_ms', 'must not be before ttft_ms')
  }
  if (ms > 0 && firstTextMs !== undefined && firstTextMs > ms) {
    throw new MagpieUsageRecordError(index, 'first_text_ms', 'must not be after ms')
  }
  if (ms > 0 && flowMs !== undefined && flowMs > (ms * 10) / 8) {
    throw new MagpieUsageRecordError(index, 'flow_ms', 'must not be more than ms × 10/8')
  }
  const rawStatus = obj.status
  const status =
    typeof rawStatus === 'number' && Number.isFinite(rawStatus)
      ? rawStatus
      : typeof rawStatus === 'string' && rawStatus.trim()
        ? rawStatus.trim().slice(0, 80)
        : null
  const effort = text(obj.effort)
  const reqModel = text(obj.req)
  const servedModel = text(obj.served)
  const err = text(obj.err)
  const record: PersistedExtraUsageRecord = {
    id: rid,
    rid,
    time,
    ownerKeyId: caller.id,
    ownerUserId: caller.userId,
    agent,
    provider,
    model,
    account: text(obj.providerAccount) || text(obj.account) || caller.id,
    ...(text(obj.providerKeyName) ? { providerKeyName: text(obj.providerKeyName) } : {}),
    purpose: text(obj.purpose) || 'chat',
    failed: Boolean(err),
    retried: bool(obj.retried),
    via: text(obj.via) || 'reported',
    computer: text(obj.computer ?? obj.machine ?? obj.host),
    in: inTokens,
    out: outTokens,
    tokens: inTokens + outTokens,
    cache_read: cacheRead,
    cache_write: cacheWrite,
    ...(cacheWrite1h !== undefined ? { cache_write_1h: cacheWrite1h } : {}),
    ...(reasoning !== undefined ? { reasoning } : {}),
    cost: cost ?? 0,
    ms,
    ttft_ms: ttftMs ?? null,
    ...(firstTextMs !== undefined ? { first_text_ms: firstTextMs } : {}),
    ...(flowMs !== undefined ? { flow_ms: flowMs } : {}),
    status,
    ...(effort ? { effort } : {}),
    ...(reqModel ? { req: reqModel } : {}),
    ...(servedModel ? { served: servedModel } : {}),
    ...(err ? { err } : {}),
    conversationId: text(
      obj.session ?? obj.conversationId ?? obj.conversation_id ?? obj.session_id,
      120,
    ),
    ...(text(obj.native_session_id ?? obj.nativeSessionId)
      ? { native_session_id: text(obj.native_session_id ?? obj.nativeSessionId, 120) }
      : {}),
  }
  const row = storedExtraRecordToUsageRow(
    { ...record, callerKey: caller.id },
    'reported',
    record.id,
  )
  if (!row) {
    throw new MagpieUsageRecordError(index, 'model', 'cannot build usage row')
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
  options: { requireOwner?: boolean } = {},
): Promise<UsageRow[]> {
  const rows: UsageRow[] = []
  const include = (owner: { ownerKeyId?: string; ownerUserId?: string }): boolean => {
    if (options.requireOwner === true && owner.ownerUserId !== caller.userId) return false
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

interface UsageReportRecordResult {
  index: number
  rid: string
  status: 'accepted' | 'skipped'
}

interface AppendReportedUsageBatchResult {
  accepted: number
  skipped: number
  records: UsageReportRecordResult[]
}

/**
 * 批量上报（参考文档 `POST /v1/magpie/usage/requests`）：
 * 单条或最多 5000 条数组；先整批校验，任何坏记录整批 400 且不写盘；
 * 已有 rid（跨 Key、跨重启）或同批重复 rid 直接 skipped，不重复记账。
 */
export async function appendReportedUsageBatchForCaller(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  body: unknown,
  opts: { now?: number; env?: NodeJS.ProcessEnv } = {},
): Promise<AppendReportedUsageBatchResult> {
  const env = opts.env ?? process.env
  const list = Array.isArray(body) ? body : [body]
  if (list.length > REPORTED_USAGE_MAX_BATCH) {
    throw new MagpieUsageRecordError(
      0,
      'records',
      `must contain at most ${REPORTED_USAGE_MAX_BATCH} records`,
    )
  }
  const now = opts.now ?? Date.now()
  const normalized = list.map((item, index) =>
    normalizeReportedUsageInput(caller, item, now, index),
  )
  const file = magpieReportedUsageFilePath(env)
  const existing = await readJsonlRecords(file)
  const seenRids = new Set<string>()
  for (const raw of existing) {
    const rid = text(raw.rid ?? raw.originalId ?? raw.id, 120)
    if (rid) seenRids.add(rid)
  }
  const lines: string[] = []
  const records: UsageReportRecordResult[] = []
  for (let index = 0; index < normalized.length; index++) {
    const { record } = normalized[index]!
    const rid = record.rid ?? record.id
    if (seenRids.has(rid)) {
      records.push({ index, rid, status: 'skipped' })
      continue
    }
    seenRids.add(rid)
    lines.push(JSON.stringify(record))
    records.push({ index, rid, status: 'accepted' })
  }
  if (lines.length > 0) {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 })
    await appendFile(file, `${lines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 })
  }
  const accepted = records.filter((r) => r.status === 'accepted').length
  return { accepted, skipped: records.length - accepted, records }
}

interface AppendReportedUsageResult {
  id: string
  row: UsageRow
  duplicate: boolean
}

/** 兼容单条调用方：内部走批量语义，重复 rid 返回已有行且 duplicate=true。 */
export async function appendReportedUsageForCaller(
  caller: Pick<MagpieGatewayCaller, 'id' | 'userId'>,
  input: unknown,
  opts: { now?: number; env?: NodeJS.ProcessEnv } = {},
): Promise<AppendReportedUsageResult> {
  const env = opts.env ?? process.env
  const { record, row } = normalizeReportedUsageInput(caller, input, opts.now ?? Date.now(), 0)
  const batch = await appendReportedUsageBatchForCaller(caller, input, opts)
  const status = batch.records[0]
  if (status?.status === 'accepted') {
    return { id: record.id, row, duplicate: false }
  }
  const existing = await readJsonlRecords(magpieReportedUsageFilePath(env))
  const found = existing.find((r) => text(r.rid ?? r.id, 120) === record.rid)
  const existingRow = found
    ? storedExtraRecordToUsageRow({ ...found, callerKey: caller.id }, 'reported', record.id)
    : null
  return { id: record.id, row: existingRow ?? row, duplicate: true }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠