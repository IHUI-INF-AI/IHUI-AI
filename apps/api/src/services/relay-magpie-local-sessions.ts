// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 本地 Agent 会话用量读取（第 201 批）。
 *
 * 对齐参考文档「Supported clients and formats」：读取本机已安装客户端的会话存储，
 * 把已记录的模型用量转换成脱敏的 `session` 补充账本行（只含模型、令牌、缓存、时间、
 * 会话号，绝不导出提示词、回复正文、目录、凭据或账号名）：
 * - Codex JSONL rollouts（token_count / token_usage_record）；
 * - Pi 与 Oh My Pi 版本 3 JSONL（assistant message usage / model_usage）；
 * - Claude Code / Cowork `projects/**\/*.jsonl`（assistant message usage，含子代理目录）；
 * - Gemini CLI `tmp/*\/chats/session-*.json[l]`（消息 tokens 字段）；
 * - OpenCode SQLite V1/V2（`message` / `session_message` 的 assistant 行，只读打开含 WAL）与 legacy JSON 存储。
 *
 * 采集器每轮只取各存储最近 200 个文件、总读取量软上限 8 MiB，按稳定 rid 去重后
 * 追加到 direct-usage.jsonl（路径仍由 RELAY_MAGPIE_DIRECT_USAGE_FILE 决定）。
 */
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { magpieDirectUsageFilePaths } from './relay-magpie-usage-extras.js'

export type LocalSessionAdapter =
  'claude-code' | 'codex' | 'pi' | 'oh-my-pi' | 'gemini-cli' | 'opencode'

export interface LocalSessionUsageEntry {
  rid: string
  t: string
  agent: LocalSessionAdapter
  provider: string
  model: string
  in: number
  out: number
  cache_read: number
  cache_write: number
  reasoning?: number
  session?: string
  status: number
}

interface ParsedLocalSession {
  entries: LocalSessionUsageEntry[]
  skippedLines: number
}

const MAX_FILES_PER_STORE = 200
const MAX_SCAN_BYTES = 8 * 1024 * 1024
const MAX_SINGLE_FILE_BYTES = 32 * 1024 * 1024

function asRecord(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

function text(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

function nonNeg(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

function firstNonNeg(...values: unknown[]): number {
  for (const v of values) {
    if (v === undefined || v === null || v === '') continue
    const n = nonNeg(v)
    if (n > 0) return n
  }
  return 0
}

function isoTime(v: unknown): string | null {
  if (typeof v !== 'string' && typeof v !== 'number' && !(v instanceof Date)) return null
  const d = new Date(v)
  return Number.isFinite(d.getTime()) ? d.toISOString() : null
}

function localRid(salt: string, entryKey: string): string {
  return `ls_${createHash('sha256').update(`${salt}|${entryKey}`).digest('hex').slice(0, 24)}`
}

function liveTimeOrNow(value: unknown): string {
  return isoTime(value) ?? new Date().toISOString()
}

function parseJsonLines(textContent: string): { rows: Record<string, unknown>[]; bad: number } {
  const rows: Record<string, unknown>[] = []
  let bad = 0
  for (const line of textContent.split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    try {
      const parsed = JSON.parse(t) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        rows.push(parsed as Record<string, unknown>)
      } else {
        bad += 1
      }
    } catch {
      bad += 1
    }
  }
  return { rows, bad }
}

function parseClaudeTranscript(textContent: string, sourceKey: string): ParsedLocalSession {
  const { rows, bad } = parseJsonLines(textContent)
  const entries = new Map<string, LocalSessionUsageEntry>()
  let sessionId = ''
  for (let i = 0; i < rows.length; i++) {
    const obj = rows[i]!
    if (text(obj.sessionId)) sessionId = text(obj.sessionId)
    const msg = asRecord(obj.message)
    const role = text(msg.role)
    const isAssistant = obj.type === 'assistant' || role === 'assistant'
    if (!isAssistant) continue
    const usage = asRecord(msg.usage ?? obj.usage)
    if (Object.keys(usage).length === 0) continue
    const model = text(msg.model ?? obj.model)
    if (!model || model.toLowerCase() === '<synthetic>') continue
    const input = nonNeg(usage.input_tokens ?? usage.input)
    const output = nonNeg(usage.output_tokens ?? usage.output)
    const cacheRead = nonNeg(usage.cache_read_input_tokens ?? usage.cacheRead ?? usage.cache_read)
    const cacheWrite = nonNeg(
      usage.cache_creation_input_tokens ?? usage.cacheWrite ?? usage.cache_write,
    )
    if (input + output + cacheRead + cacheWrite === 0) continue
    const time = isoTime(obj.timestamp ?? msg.timestamp ?? obj.createdAt)
    if (!time) continue
    const entryKey = text(msg.id) || text(obj.requestId) || text(obj.uuid) || `line:${i}`
    const rid = localRid(sourceKey, entryKey)
    if (entries.has(rid)) continue
    const reasoning = nonNeg(usage.reasoning_tokens ?? usage.reasoning)
    entries.set(rid, {
      rid,
      t: time,
      agent: 'claude-code',
      provider: 'anthropic',
      model,
      in: input,
      out: output,
      cache_read: cacheRead,
      cache_write: cacheWrite,
      ...(reasoning ? { reasoning } : {}),
      ...(sessionId ? { session: sessionId } : {}),
      status: obj.isApiErrorMessage === true ? 500 : 200,
    })
  }
  return { entries: [...entries.values()], skippedLines: bad }
}

function usageNumbers(u: Record<string, unknown>): {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  reasoning: number
} {
  return {
    input: firstNonNeg(u.input_tokens, u.inputTokens, u.prompt_tokens, u.promptTokens, u.input),
    output: firstNonNeg(
      u.output_tokens,
      u.outputTokens,
      u.completion_tokens,
      u.completionTokens,
      u.output,
    ),
    cacheRead: firstNonNeg(
      u.cached_input_tokens,
      u.cache_read_input_tokens,
      u.cacheReadInputTokens,
      u.cache_read,
      u.cacheRead,
    ),
    cacheWrite: firstNonNeg(
      u.cache_creation_input_tokens,
      u.cache_write_input_tokens,
      u.cache_write,
      u.cacheWrite,
    ),
    reasoning: firstNonNeg(u.reasoning_output_tokens, u.reasoning_tokens, u.reasoning, u.thoughts),
  }
}

interface CodexCounters {
  input: number
  output: number
  cacheRead: number
  reasoning: number
}

function codexCounters(u: Record<string, unknown>): CodexCounters {
  const n = usageNumbers(u)
  return { input: n.input, output: n.output, cacheRead: n.cacheRead, reasoning: n.reasoning }
}

function parseCodexRollout(textContent: string, sourceKey: string): ParsedLocalSession {
  const { rows, bad } = parseJsonLines(textContent)
  const entries: LocalSessionUsageEntry[] = []
  let sessionId = ''
  let model = ''
  let provider = 'openai'
  let previousTotal: CodexCounters | null = null
  const seen = new Set<string>()
  const push = (
    u: CodexCounters,
    time: string,
    entryKey: string,
    modelName: string,
    session: string,
  ) => {
    if (u.input + u.output + u.cacheRead + u.reasoning === 0) return
    const rid = localRid(sourceKey, entryKey)
    if (seen.has(rid)) return
    seen.add(rid)
    entries.push({
      rid,
      t: time,
      agent: 'codex',
      provider,
      model: modelName,
      in: u.input,
      out: u.output,
      cache_read: u.cacheRead,
      cache_write: 0,
      ...(u.reasoning ? { reasoning: u.reasoning } : {}),
      ...(session ? { session } : {}),
      status: 200,
    })
  }
  for (let i = 0; i < rows.length; i++) {
    const obj = rows[i]!
    const payload = asRecord(obj.payload)
    const ptype = text(payload.type) || text(obj.type)
    if (text(obj.type) === 'session_meta') {
      sessionId = text(payload.id ?? payload.session_id) || sessionId
      provider = text(payload.model_provider ?? payload.provider) || provider
      model = text(payload.model) || model
    }
    if (text(obj.type) === 'turn_context' || text(payload.type) === 'turn_context') {
      model = text(payload.model ?? obj.model) || model
      provider = text(payload.model_provider ?? payload.provider) || provider
    }
    const time = isoTime(obj.timestamp ?? payload.timestamp)
    if (!time) continue
    if (ptype === 'token_count' && text(obj.type) === 'event_msg') {
      const info = asRecord(payload.info ?? payload)
      const last = asRecord(info.last_token_usage)
      const total = asRecord(info.total_token_usage)
      if (Object.keys(last).length > 0) {
        push(codexCounters(last), time, `token_count:${i}`, model || 'codex', sessionId)
      } else if (Object.keys(total).length > 0) {
        const cur = codexCounters(total)
        const prev = previousTotal
        const delta: CodexCounters = prev
          ? {
              input: Math.max(0, cur.input - prev.input),
              output: Math.max(0, cur.output - prev.output),
              cacheRead: Math.max(0, cur.cacheRead - prev.cacheRead),
              reasoning: Math.max(0, cur.reasoning - prev.reasoning),
            }
          : cur
        previousTotal = cur
        push(delta, time, `token_total:${i}`, model || 'codex', sessionId)
      }
      continue
    }
    const direct =
      ptype === 'token_usage_record'
        ? payload
        : text(obj.type) === 'token_usage_record' || text(obj.type) === 'item_completed'
          ? asRecord(payload.item ?? obj)
          : null
    if (direct) {
      const u = usageNumbers(asRecord(direct.usage ?? direct))
      if (u.input + u.output + u.cacheRead + u.cacheWrite + u.reasoning > 0) {
        const entryModel = text(direct.model ?? obj.model) || model || 'codex'
        push(
          {
            input: u.input,
            output: u.output,
            cacheRead: u.cacheRead,
            reasoning: u.reasoning,
          },
          time,
          `direct:${text(direct.id) || text(payload.id) || i}`,
          entryModel,
          sessionId,
        )
      }
    }
  }
  return { entries, skippedLines: bad }
}

function parsePiTranscript(
  textContent: string,
  sourceKey: string,
  agent: 'pi' | 'oh-my-pi',
): ParsedLocalSession {
  const { rows, bad } = parseJsonLines(textContent)
  const entries = new Map<string, LocalSessionUsageEntry>()
  let sessionId = ''
  let model = ''
  let provider = ''
  for (let i = 0; i < rows.length; i++) {
    const obj = rows[i]!
    const type = text(obj.type)
    if (type === 'session' || type === 'session_meta') {
      sessionId = text(obj.id ?? obj.sessionId ?? obj.session_id) || sessionId
      model = text(obj.model) || model
      provider = text(obj.provider) || provider
    }
    const msg = asRecord(obj.message)
    const role = text(msg.role)
    const usage = asRecord(msg.usage ?? obj.usage)
    const directModel =
      text(obj.model) ||
      text(msg.model) ||
      text(asRecord(obj.model_change).model) ||
      text(asRecord(obj.modelChange).model)
    if (directModel) model = directModel
    const directProvider = text(obj.provider) || text(msg.provider)
    if (directProvider) provider = directProvider
    const isUsageEvent =
      type === 'model_usage' ||
      type === 'message_usage' ||
      (role === 'assistant' && Object.keys(usage).length > 0)
    if (!isUsageEvent || Object.keys(usage).length === 0) continue
    const modelName = directModel || model
    if (!modelName) continue
    const u = usageNumbers(usage)
    if (u.input + u.output + u.cacheRead + u.cacheWrite + u.reasoning === 0) continue
    const time = isoTime(obj.timestamp ?? msg.timestamp ?? obj.time)
    if (!time) continue
    const entryKey = text(obj.id) || text(msg.id) || text(obj.requestId) || `line:${i}`
    const rid = localRid(sourceKey, entryKey)
    if (entries.has(rid)) continue
    entries.set(rid, {
      rid,
      t: time,
      agent,
      provider: directProvider || provider || 'pi',
      model: modelName,
      in: u.input,
      out: u.output,
      cache_read: u.cacheRead,
      cache_write: u.cacheWrite,
      ...(u.reasoning ? { reasoning: u.reasoning } : {}),
      ...(sessionId ? { session: sessionId } : {}),
      status: 200,
    })
  }
  return { entries: [...entries.values()], skippedLines: bad }
}

function parseGeminiSession(textContent: string, sourceKey: string): ParsedLocalSession {
  let roots: Record<string, unknown>[] = []
  let bad = 0
  const trimmed = textContent.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown
      if (Array.isArray(parsed)) {
        roots = parsed.filter(
          (v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object',
        )
      } else if (parsed && typeof parsed === 'object') {
        roots = [parsed as Record<string, unknown>]
      }
    } catch {
      const lines = parseJsonLines(textContent)
      roots = lines.rows
      bad = lines.bad
    }
  } else {
    const lines = parseJsonLines(textContent)
    roots = lines.rows
    bad = lines.bad
  }
  const entries = new Map<string, LocalSessionUsageEntry>()
  let topSession = ''
  let topModel = ''
  for (const root of roots) {
    if (text(root.sessionId ?? root.session_id ?? root.id)) {
      topSession = text(root.sessionId ?? root.session_id ?? root.id)
    }
    if (text(root.model)) topModel = text(root.model)
    let currentModel = topModel
    const messages: Record<string, unknown>[] = []
    if (Array.isArray(root.messages)) {
      for (const m of root.messages) {
        if (m && typeof m === 'object' && !Array.isArray(m)) {
          messages.push(m as Record<string, unknown>)
        }
      }
    } else if ('tokens' in root || 'type' in root) {
      messages.push(root)
    }
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i]!
      const tokens = asRecord(m.tokens)
      if (Object.keys(tokens).length === 0) continue
      const type = text(m.type)
      const role = text(m.role)
      if (
        type &&
        !['gemini', 'model', 'assistant', 'message', 'response'].includes(type.toLowerCase()) &&
        role !== 'model' &&
        role !== 'assistant'
      ) {
        continue
      }
      const input = nonNeg(tokens.input ?? tokens.prompt)
      const output = nonNeg(tokens.output ?? tokens.candidates)
      const cached = nonNeg(tokens.cached ?? tokens.cache_read)
      const thoughts = nonNeg(tokens.thoughts ?? tokens.reasoning)
      if (input + output + cached + thoughts === 0) continue
      const time = isoTime(m.timestamp ?? root.lastUpdated ?? root.startTime)
      if (!time) continue
      const explicitModel = text(m.model)
      if (explicitModel) currentModel = explicitModel
      const modelName = explicitModel || currentModel || 'gemini'
      const entryKey = text(m.id) || `msg:${i}:${time}:${modelName}`
      const rid = localRid(sourceKey, entryKey)
      if (entries.has(rid)) continue
      const session = text(m.sessionId) || topSession
      entries.set(rid, {
        rid,
        t: time,
        agent: 'gemini-cli',
        provider: 'google',
        model: modelName,
        in: input,
        out: output,
        cache_read: cached,
        cache_write: 0,
        ...(thoughts ? { reasoning: thoughts } : {}),
        ...(session ? { session } : {}),
        status: 200,
      })
    }
  }
  return { entries: [...entries.values()], skippedLines: bad }
}

interface SqliteStatement {
  all(...params: unknown[]): Record<string, unknown>[]
}

interface SqliteDatabase {
  prepare(sql: string): SqliteStatement
  close(): void
}

interface SqliteModule {
  DatabaseSync: new (path: string, options?: { readOnly?: boolean }) => SqliteDatabase
}

function loadNodeSqlite(): SqliteModule | null {
  try {
    const require = createRequire(import.meta.url)
    return require('node:sqlite') as SqliteModule
  } catch {
    return null
  }
}

function parseSqliteTimestamp(value: unknown): string | null {
  if (typeof value === 'number') {
    const ms = value < 1e12 ? value * 1000 : value
    return isoTime(ms)
  }
  return isoTime(value)
}

function openCodeMessageEntry(
  raw: unknown,
  sourceKey: string,
  fallbackKey: string,
  fallbackSession = '',
  fallbackTime?: unknown,
): LocalSessionUsageEntry | null {
  const data = asRecord(raw)
  const info = asRecord(data.info)
  const role = text(data.role ?? info.role).toLowerCase()
  const type = text(data.type).toLowerCase()
  const usage = asRecord(data.tokens ?? data.usage ?? info.tokens ?? info.usage)
  if (Object.keys(usage).length === 0) return null
  const acceptedRole =
    role === 'assistant' ||
    role === 'model' ||
    type === 'assistant' ||
    type === 'model' ||
    (!role && !['user', 'tool', 'system'].includes(type))
  if (!acceptedRole) return null
  const cache = asRecord(usage.cache)
  const input = firstNonNeg(usage.input, usage.input_tokens, usage.prompt_tokens)
  const output = firstNonNeg(usage.output, usage.output_tokens, usage.completion_tokens)
  const reasoning = firstNonNeg(usage.reasoning, usage.reasoning_tokens)
  const cacheRead = firstNonNeg(usage.cache_read, usage.cacheRead, cache.read)
  const cacheWrite = firstNonNeg(usage.cache_write, usage.cacheWrite, cache.write)
  if (input + output + reasoning + cacheRead + cacheWrite === 0) return null
  const timeObj = asRecord(data.time)
  const time = parseSqliteTimestamp(
    timeObj.completed ??
      timeObj.created ??
      timeObj.updated ??
      data.createdAt ??
      data.created_at ??
      data.timestamp ??
      data.t ??
      fallbackTime,
  )
  if (!time) return null
  const modelRaw = data.modelID ?? data.modelId ?? info.modelID ?? info.modelId
  const modelObj = asRecord(data.model)
  const model =
    (typeof modelRaw === 'string' ? modelRaw.trim() : '') ||
    text(modelObj.id ?? modelObj.model) ||
    text(typeof data.model === 'string' ? data.model : '') ||
    text(info.model)
  if (!model) return null
  const provider =
    text(data.providerID ?? data.providerId ?? info.providerID ?? info.providerId) ||
    text(data.provider ?? info.provider) ||
    'opencode'
  const session =
    text(data.sessionID ?? data.sessionId ?? data.session_id ?? info.sessionID) || fallbackSession
  const entryKey = text(data.id) || fallbackKey
  const rid = localRid(sourceKey, entryKey)
  return {
    rid,
    t: time,
    agent: 'opencode',
    provider,
    model,
    in: input,
    out: output,
    cache_read: cacheRead,
    cache_write: cacheWrite,
    ...(reasoning ? { reasoning } : {}),
    ...(session ? { session } : {}),
    status: data.error ? 500 : 200,
  }
}

interface ParsedOpenCodeDatabase extends ParsedLocalSession {
  error?: string
  unavailable?: boolean
}

/** 只读打开 OpenCode SQLite（V1 message / V2 session_message），自动容忍 WAL 与未知结构。 */
export function parseOpenCodeSqlite(dbPath: string): ParsedOpenCodeDatabase {
  if (!existsSync(dbPath)) return { entries: [], skippedLines: 0, unavailable: true }
  const sqlite = loadNodeSqlite()
  if (!sqlite) return { entries: [], skippedLines: 0, unavailable: true }
  let db: SqliteDatabase
  try {
    db = new sqlite.DatabaseSync(dbPath, { readOnly: true })
  } catch (err) {
    return { entries: [], skippedLines: 0, error: (err as Error).message }
  }
  const entries = new Map<string, LocalSessionUsageEntry>()
  let skipped = 0
  try {
    const tables = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND lower(name) IN ('message', 'session_message')",
      )
      .all()
    for (const tableRow of tables) {
      const table = text(tableRow.name)
      if (table !== 'message' && table !== 'session_message') continue
      const columns = db
        .prepare(`PRAGMA table_info("${table}")`)
        .all()
        .map((c) => text(c.name))
      if (columns.length === 0) continue
      const sessionCol = columns.find((c) =>
        ['session_id', 'sessionid', 'session'].includes(c.toLowerCase()),
      )
      const timeCol = columns.find((c) =>
        ['time_created', 'timecreated', 'created_at', 'timestamp'].includes(c.toLowerCase()),
      )
      const hasData = columns.includes('data')
      let rows: Record<string, unknown>[] = []
      try {
        rows = db.prepare(`SELECT * FROM "${table}" ORDER BY rowid DESC LIMIT 5000`).all()
      } catch {
        try {
          rows = db.prepare(`SELECT * FROM "${table}" LIMIT 5000`).all()
        } catch {
          rows = []
        }
      }
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!
        let payload: unknown = row
        if (hasData) {
          const rawData = row.data
          if (typeof rawData === 'string') {
            if (rawData.length > 8 * 1024 * 1024) {
              skipped += 1
              continue
            }
            try {
              payload = JSON.parse(rawData) as unknown
            } catch {
              skipped += 1
              continue
            }
          } else if (rawData && typeof rawData === 'object') {
            payload = rawData
          } else {
            skipped += 1
            continue
          }
        }
        const fallbackId = text(row.id) || `${table}:${text(row.rowid, 40) || i}`
        const entry = openCodeMessageEntry(
          payload,
          resolve(dbPath),
          fallbackId,
          sessionCol ? text(row[sessionCol]) : '',
          timeCol ? row[timeCol] : undefined,
        )
        if (!entry) {
          skipped += 1
          continue
        }
        if (!entries.has(entry.rid)) entries.set(entry.rid, entry)
      }
    }
  } catch (err) {
    return { entries: [...entries.values()], skippedLines: skipped, error: (err as Error).message }
  } finally {
    try {
      db.close()
    } catch {}
  }
  return { entries: [...entries.values()], skippedLines: skipped }
}

function listJsonFilesRecursive(root: string, depth = 0): FoundFile[] {
  if (depth > 8 || !existsSync(root)) return []
  let dirents
  try {
    dirents = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  const found: FoundFile[] = []
  for (const dirent of dirents) {
    const full = join(root, dirent.name)
    if (dirent.isDirectory()) {
      found.push(...listJsonFilesRecursive(full, depth + 1))
    } else if (dirent.isFile() && dirent.name.toLowerCase().endsWith('.json')) {
      try {
        const st = statSync(full)
        if (st.size > 0 && st.size <= 8 * 1024 * 1024) {
          found.push({ path: full, size: st.size, mtimeMs: st.mtimeMs })
        }
      } catch {}
    }
  }
  return found
}

/** OpenCode legacy JSON 存储：`storage/message/**\/*.json`，每份文件是一条 message 记录。 */
export function parseOpenCodeLegacyDir(
  dir: string,
  maxFiles = MAX_FILES_PER_STORE,
): ParsedLocalSession {
  const files = listJsonFilesRecursive(resolve(dir))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, maxFiles)
  const entries = new Map<string, LocalSessionUsageEntry>()
  let skipped = 0
  for (const file of files) {
    let raw: unknown
    try {
      raw = JSON.parse(readFileSync(file.path, 'utf8')) as unknown
    } catch {
      skipped += 1
      continue
    }
    const entry = openCodeMessageEntry(raw, resolve(file.path), resolve(file.path))
    if (!entry) {
      skipped += 1
      continue
    }
    if (!entries.has(entry.rid)) entries.set(entry.rid, entry)
  }
  return { entries: [...entries.values()], skippedLines: skipped }
}

export function defaultOpenCodeDbPaths(env: NodeJS.ProcessEnv = process.env): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_OPENCODE_DB_PATH)
  if (override.length) return override
  const home = homedir()
  const dataHome = env.XDG_DATA_HOME || join(home, '.local', 'share')
  const candidates = [
    env.OPENCODE_DATA_DIR ? join(env.OPENCODE_DATA_DIR, 'opencode.db') : '',
    env.LOCALAPPDATA ? join(env.LOCALAPPDATA, 'opencode', 'opencode.db') : '',
    env.APPDATA ? join(env.APPDATA, 'opencode', 'opencode.db') : '',
    join(dataHome, 'opencode', 'opencode.db'),
    join(home, 'Library', 'Application Support', 'opencode', 'opencode.db'),
    join(home, '.opencode', 'opencode.db'),
  ]
  return [...new Set(candidates.filter(Boolean))]
}

export function defaultOpenCodeLegacyDirs(env: NodeJS.ProcessEnv = process.env): string[] {
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const override = split(env.MAGPIE_OPENCODE_LEGACY_DIR)
  if (override.length) return override
  const home = homedir()
  const dataHome = env.XDG_DATA_HOME || join(home, '.local', 'share')
  const candidates = [
    env.OPENCODE_DATA_DIR ? join(env.OPENCODE_DATA_DIR, 'storage', 'message') : '',
    env.LOCALAPPDATA ? join(env.LOCALAPPDATA, 'opencode', 'storage', 'message') : '',
    env.APPDATA ? join(env.APPDATA, 'opencode', 'storage', 'message') : '',
    join(dataHome, 'opencode', 'storage', 'message'),
    join(home, '.opencode', 'storage', 'message'),
  ]
  return [...new Set(candidates.filter((p) => p && existsSync(p)))]
}

export function parseLocalSessionText(
  adapter: LocalSessionAdapter,
  textContent: string,
  sourceKey = adapter,
): ParsedLocalSession {
  switch (adapter) {
    case 'claude-code':
      return parseClaudeTranscript(textContent, sourceKey)
    case 'codex':
      return parseCodexRollout(textContent, sourceKey)
    case 'pi':
      return parsePiTranscript(textContent, sourceKey, 'pi')
    case 'oh-my-pi':
      return parsePiTranscript(textContent, sourceKey, 'oh-my-pi')
    case 'gemini-cli':
      return parseGeminiSession(textContent, sourceKey)
    case 'opencode':
      return { entries: [], skippedLines: 0 }
  }
}

export function defaultLocalSessionRoots(
  env: NodeJS.ProcessEnv = process.env,
): Record<LocalSessionAdapter, string[]> {
  const home = homedir()
  const split = (value: string | undefined): string[] =>
    String(value ?? '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
  const claudeOverride = split(env.MAGPIE_CLAUDE_SESSIONS_DIR)
  const codexOverride = split(env.MAGPIE_CODEX_SESSIONS_DIR)
  const piOverride = split(env.MAGPIE_PI_SESSIONS_DIR)
  const ompOverride = split(env.MAGPIE_OH_MY_PI_SESSIONS_DIR)
  const geminiOverride = split(env.MAGPIE_GEMINI_SESSIONS_DIR)
  return {
    'claude-code': claudeOverride.length
      ? claudeOverride
      : [join(env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'projects')],
    codex: codexOverride.length
      ? codexOverride
      : [join(env.CODEX_HOME || join(home, '.codex'), 'sessions')],
    pi: piOverride.length
      ? piOverride
      : [join(home, '.pi', 'agent', 'sessions'), join(home, '.pi', 'sessions')],
    'oh-my-pi': ompOverride.length
      ? ompOverride
      : [join(home, '.oh-my-pi', 'sessions'), join(home, '.omp', 'sessions')],
    'gemini-cli': geminiOverride.length ? geminiOverride : [join(home, '.gemini', 'tmp')],
    opencode: [],
  }
}

interface FoundFile {
  path: string
  size: number
  mtimeMs: number
}

function matchesAdapterFile(adapter: LocalSessionAdapter, filePath: string): boolean {
  const base = basename(filePath).toLowerCase()
  if (adapter === 'gemini-cli') {
    return /^session-.*\.jsonl?$/.test(base)
  }
  return base.endsWith('.jsonl')
}

function listFilesRecursive(root: string, adapter: LocalSessionAdapter, depth = 0): FoundFile[] {
  if (depth > 8 || !existsSync(root)) return []
  let dirents
  try {
    dirents = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  const found: FoundFile[] = []
  for (const dirent of dirents) {
    const full = join(root, dirent.name)
    if (dirent.isDirectory()) {
      found.push(...listFilesRecursive(full, adapter, depth + 1))
    } else if (dirent.isFile() && matchesAdapterFile(adapter, full)) {
      try {
        const st = statSync(full)
        if (st.size > 0 && st.size <= MAX_SINGLE_FILE_BYTES) {
          found.push({ path: full, size: st.size, mtimeMs: st.mtimeMs })
        }
      } catch {}
    }
  }
  return found
}

function existingDirectIds(filePaths: string[]): Set<string> {
  const ids = new Set<string>()
  for (const file of filePaths) {
    if (!existsSync(file)) continue
    let raw = ''
    try {
      raw = readFileSync(file, 'utf8')
    } catch {
      continue
    }
    const lines = raw.split(/\r?\n/)
    const start = Math.max(0, lines.length - 20_001)
    for (let i = start; i < lines.length; i++) {
      const line = lines[i]?.trim()
      if (!line) continue
      try {
        const obj = asRecord(JSON.parse(line))
        const rid = text(obj.rid ?? obj.id, 120)
        if (rid) ids.add(rid)
      } catch {}
    }
  }
  return ids
}

function buildDirectLine(
  entry: LocalSessionUsageEntry,
  owner: { ownerUserId?: string; ownerKeyId?: string },
): string {
  return JSON.stringify({
    id: entry.rid,
    rid: entry.rid,
    time: entry.t,
    agent: entry.agent,
    provider: entry.provider,
    model: entry.model,
    ...(owner.ownerUserId ? { ownerUserId: owner.ownerUserId } : {}),
    ...(owner.ownerKeyId ? { ownerKeyId: owner.ownerKeyId } : {}),
    in: entry.in,
    out: entry.out,
    tokens: entry.in + entry.out,
    cache_read: entry.cache_read,
    cache_write: entry.cache_write,
    ...(entry.reasoning ? { reasoning: entry.reasoning } : {}),
    ...(entry.session ? { session_id: entry.session, conversationId: entry.session } : {}),
    via: 'session',
    status: entry.status,
    cost: 0,
    ms: 0,
  })
}

export interface CollectLocalSessionsOptions {
  env?: NodeJS.ProcessEnv
  roots?: Partial<Record<LocalSessionAdapter, string[]>>
  opencodeDbPaths?: string[]
  opencodeLegacyDirs?: string[]
  ownerUserId?: string
  ownerKeyId?: string
  write?: boolean
  now?: number
  maxFilesPerStore?: number
  maxScanBytes?: number
  /** 轮询模式：同一路径的 mtime/size 未变则跳过读取（默认关闭，手动采集仍全量重读）。 */
  skipUnchanged?: boolean
  /** 新增会话用量条目回调（只对本次新去重的条目触发，供 OTLP 会话 trace 导出消费）。 */
  onNewEntry?: (entry: LocalSessionUsageEntry) => void
}

/** 文件头缓存键 = 路径，值 = mtimeMs:size；供常驻轮询复用，避免每 2 秒重读未变化文件。 */
const fileStampCache = new Map<string, string>()

function sqliteStoreStamp(dbPath: string): string {
  const parts: string[] = []
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      const st = statSync(`${dbPath}${suffix}`)
      parts.push(`${suffix}:${st.mtimeMs}:${st.size}`)
    } catch {
      if (suffix === '') return ''
    }
  }
  return parts.join('|')
}

export function resetLocalSessionFileCacheForTest(): void {
  fileStampCache.clear()
}

export interface CollectLocalSessionsResult {
  scannedFiles: number
  parsed: number
  added: number
  skipped: number
  skippedLines: number
  byAgent: Record<string, number>
  writtenTo: string | null
  limited: boolean
  unchanged: number
}

/** 扫描本地会话文件，把新增用量追加到 direct-usage.jsonl；只写脱敏元数据，可重复执行不重复记账。 */
export function collectLocalSessionUsage(
  options: CollectLocalSessionsOptions = {},
): CollectLocalSessionsResult {
  const env = options.env ?? process.env
  const defaults = defaultLocalSessionRoots(env)
  const roots: Record<LocalSessionAdapter, string[]> = {
    'claude-code': options.roots?.['claude-code'] ?? defaults['claude-code'],
    codex: options.roots?.codex ?? defaults.codex,
    pi: options.roots?.pi ?? defaults.pi,
    'oh-my-pi': options.roots?.['oh-my-pi'] ?? defaults['oh-my-pi'],
    'gemini-cli': options.roots?.['gemini-cli'] ?? defaults['gemini-cli'],
  }
  const maxFiles = options.maxFilesPerStore ?? MAX_FILES_PER_STORE
  let budget = options.maxScanBytes ?? MAX_SCAN_BYTES
  const directFile = magpieDirectUsageFilePaths(env)[0] ?? ''
  const existingFiles = magpieDirectUsageFilePaths(env)
  const seen = existingDirectIds(existingFiles)
  const newLines: string[] = []
  const byAgent: Record<string, number> = {}
  let scannedFiles = 0
  let parsed = 0
  let added = 0
  let skipped = 0
  let skippedLines = 0
  let limited = false
  let unchanged = 0
  const adapters: Array<Exclude<LocalSessionAdapter, 'opencode'>> = [
    'claude-code',
    'codex',
    'pi',
    'oh-my-pi',
    'gemini-cli',
  ]
  const consumeEntries = (agent: string, entries: LocalSessionUsageEntry[]) => {
    for (const entry of entries) {
      if (seen.has(entry.rid)) {
        skipped += 1
        continue
      }
      seen.add(entry.rid)
      newLines.push(
        buildDirectLine(entry, {
          ownerUserId: options.ownerUserId,
          ownerKeyId: options.ownerKeyId,
        }),
      )
      added += 1
      byAgent[agent] = (byAgent[agent] ?? 0) + 1
      try {
        options.onNewEntry?.(entry)
      } catch {
        // 会话 trace 导出失败不影响本地用量记账主链路。
      }
    }
  }
  for (const adapter of adapters) {
    const files: FoundFile[] = []
    for (const root of roots[adapter] ?? []) {
      files.push(...listFilesRecursive(resolve(root), adapter))
    }
    const unique = new Map<string, FoundFile>()
    for (const f of files) unique.set(resolve(f.path), f)
    const ordered = [...unique.values()].sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, maxFiles)
    for (const file of ordered) {
      const absPath = resolve(file.path)
      const stamp = `${file.mtimeMs}:${file.size}`
      if (options.skipUnchanged && fileStampCache.get(absPath) === stamp) {
        unchanged += 1
        continue
      }
      if (budget <= 0) {
        limited = true
        break
      }
      if (file.size > budget) {
        limited = true
        continue
      }
      let content = ''
      try {
        content = readFileSync(file.path, 'utf8')
      } catch {
        continue
      }
      fileStampCache.set(absPath, stamp)
      budget -= Buffer.byteLength(content, 'utf8')
      scannedFiles += 1
      const result = parseLocalSessionText(adapter, content, absPath)
      parsed += result.entries.length
      skippedLines += result.skippedLines
      consumeEntries(adapter, result.entries)
    }
  }
  // OpenCode：SQLite 只读打开（V1 message / V2 session_message，含 WAL）+ legacy JSON 存储。
  const openCodeDbPaths =
    options.opencodeDbPaths ?? defaultOpenCodeDbPaths(env).filter((p) => existsSync(p))
  const openCodeEntries = new Map<string, LocalSessionUsageEntry>()
  for (const dbPath of openCodeDbPaths) {
    if (!existsSync(dbPath)) continue
    const dbKey = `sqlite:${resolve(dbPath)}`
    const stamp = options.skipUnchanged ? sqliteStoreStamp(dbPath) : ''
    if (stamp && fileStampCache.get(dbKey) === stamp) {
      unchanged += 1
      continue
    }
    const result = parseOpenCodeSqlite(dbPath)
    if (stamp && !result.unavailable && !result.error) fileStampCache.set(dbKey, stamp)
    scannedFiles += 1
    parsed += result.entries.length
    skippedLines += result.skippedLines
    for (const entry of result.entries) {
      if (!openCodeEntries.has(entry.rid)) openCodeEntries.set(entry.rid, entry)
    }
  }
  const openCodeLegacyDirs = options.opencodeLegacyDirs ?? defaultOpenCodeLegacyDirs(env)
  for (const legacyDir of openCodeLegacyDirs) {
    if (!existsSync(legacyDir)) continue
    const result = parseOpenCodeLegacyDir(legacyDir, maxFiles)
    parsed += result.entries.length
    skippedLines += result.skippedLines
    for (const entry of result.entries) {
      if (!openCodeEntries.has(entry.rid)) openCodeEntries.set(entry.rid, entry)
    }
  }
  consumeEntries('opencode', [...openCodeEntries.values()])
  let writtenTo: string | null = null
  if (options.write !== false && directFile && newLines.length > 0) {
    mkdirSync(dirname(directFile), { recursive: true, mode: 0o700 })
    appendFileSync(directFile, `${newLines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 })
    writtenTo = directFile
  }
  return {
    scannedFiles,
    parsed,
    added,
    skipped,
    skippedLines,
    byAgent,
    writtenTo,
    limited,
    unchanged,
  }
}

export const __test__ = {
  parseClaudeTranscript,
  parseCodexRollout,
  parsePiTranscript,
  parseGeminiSession,
  localRid,
  listFilesRecursive,
  liveTimeOrNow,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠