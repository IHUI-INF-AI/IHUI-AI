/**
 * Magpie Artifacts server 能力（2026-12-23 第 358 批，对标 internal/artifact/server_sync.go）。
 *
 * local-first 同步引擎：<artifact>/server.json 持久化有序操作日志（journal）、state、
 * computed 投影、协作文本 texts 与作用域文件 files；SyncServerOps 幂等应用操作，可选
 * `_server.js` reducer 在复用 endpoints 的沙箱中重算 state/computed；SSE 通过 seq 通知。
 * 复用 artifact 锁、artifactsDir、cleanArtifactPath、readArtifactMeta 与 runEndpointScript。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import {
  ArtifactError,
  artifactsDir,
  cleanArtifactPath,
  readArtifactMeta,
  type ArtifactDataStoreScope,
} from './relay-magpie-artifacts.js'
import { ArtifactRuntimeError } from './relay-magpie-artifacts-runtime.js'
import {
  normalizeHandlerModule,
  readArtifactHandlerSource,
  runEndpointScript,
} from './relay-magpie-artifacts-endpoints.js'
import { parseServerConfig } from './relay-magpie-artifacts-server-config.js'

export const SERVER_FILE_NAME = 'server.json'
export const SERVER_MAX_TEXT_BYTES = 256 << 10
export const SERVER_MAX_OPS_CALL = 200
export const SERVER_MAX_JOURNAL = 5000
export const SERVER_MAX_JOURNAL_BYTES = 4 << 20
export const SERVER_MAX_BYTES = 8 << 20

export interface ServerTextOp {
  set?: string
  index?: number
  delete?: number
  insert?: string
  baseSeq?: number
}

export interface ServerOp {
  seq?: number
  id?: string
  kind?: string
  key?: string
  value?: unknown
  textOp?: ServerTextOp | null
  by?: string
  at?: string
}

export interface ServerFileMeta {
  name: string
  contentType: string
  size: number
  text: string
  updatedAt: string
}

export interface ServerSnapshot {
  scope: string
  seq: number
  journal: ServerOp[]
  state: Record<string, unknown>
  computed: Record<string, unknown>
  texts: Record<string, string>
  files: Record<string, ServerFileMeta>
}

/** 可选存储作用域：分享页等副本使用自己的目录与事件通道，不读写原制品 server 状态。 */
export interface ArtifactServerStoreScope {
  folder: string
  channel?: string
}

type ServerWatcher = (seq: number) => void
const watchers = new Map<string, Set<ServerWatcher>>()

export function watchServerSeq(id: string, fn: ServerWatcher, channel: string = id): () => void {
  let set = watchers.get(channel)
  if (!set) {
    set = new Set()
    watchers.set(channel, set)
  }
  set.add(fn)
  return () => {
    set!.delete(fn)
    if (set!.size === 0) watchers.delete(channel)
  }
}

function notifyServer(id: string, seq: number): void {
  const set = watchers.get(id)
  if (!set) return
  for (const fn of set) {
    try {
      fn(seq)
    } catch {
      // 单个订阅者失败不影响其他连接
    }
  }
}

function serverChannel(id: string, scope?: ArtifactServerStoreScope): string {
  return scope?.channel ?? id
}

function serverDir(id: string, env: NodeJS.ProcessEnv, scope?: ArtifactServerStoreScope): string {
  return scope?.folder ?? join(artifactsDir(env), id)
}

function serverPath(id: string, env: NodeJS.ProcessEnv, scope?: ArtifactServerStoreScope): string {
  return join(serverDir(id, env, scope), SERVER_FILE_NAME)
}

function emptySnapshot(scope: string): ServerSnapshot {
  return {
    scope: scope || 'artifact',
    seq: 0,
    journal: [],
    state: {},
    computed: {},
    texts: {},
    files: {},
  }
}

function normalizeSnapshot(raw: unknown, scope: string): ServerSnapshot {
  const s = emptySnapshot(scope)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  if (typeof o.seq === 'number' && Number.isFinite(o.seq) && o.seq >= 0) s.seq = Math.floor(o.seq)
  if (Array.isArray(o.journal)) s.journal = o.journal as ServerOp[]
  if (o.state && typeof o.state === 'object' && !Array.isArray(o.state)) {
    s.state = o.state as Record<string, unknown>
  }
  if (o.computed && typeof o.computed === 'object' && !Array.isArray(o.computed)) {
    s.computed = o.computed as Record<string, unknown>
  }
  if (o.texts && typeof o.texts === 'object' && !Array.isArray(o.texts)) {
    s.texts = o.texts as Record<string, string>
  }
  if (o.files && typeof o.files === 'object' && !Array.isArray(o.files)) {
    s.files = o.files as Record<string, ServerFileMeta>
  }
  if (scope) s.scope = scope
  return s
}

async function readServerUnlocked(
  id: string,
  scope: string,
  env: NodeJS.ProcessEnv,
  store?: ArtifactServerStoreScope,
) {
  try {
    const text = await fs.readFile(serverPath(id, env, store), 'utf8')
    return normalizeSnapshot(JSON.parse(text) as unknown, scope)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return emptySnapshot(scope)
    throw new ArtifactRuntimeError(
      'unavailable',
      `server.json can't be read: ${e instanceof Error ? e.message : String(e)}`,
      500,
    )
  }
}

async function atomicWriteServer(
  id: string,
  s: ServerSnapshot,
  env: NodeJS.ProcessEnv,
  store?: ArtifactServerStoreScope,
) {
  const file = serverPath(id, env, store)
  await fs.mkdir(serverDir(id, env, store), { recursive: true, mode: 0o700 })
  const tmp = `${file}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`
  await fs.writeFile(tmp, JSON.stringify(s), 'utf8')
  await fs.rename(tmp, file)
}

function heldBytes(s: ServerSnapshot): number {
  return (
    Buffer.byteLength(JSON.stringify(s.state), 'utf8') +
    Buffer.byteLength(JSON.stringify(s.computed), 'utf8') +
    Buffer.byteLength(JSON.stringify(s.texts), 'utf8') +
    Buffer.byteLength(JSON.stringify(s.files), 'utf8')
  )
}

function trimJournal(s: ServerSnapshot): void {
  let first = Math.max(0, s.journal.length - SERVER_MAX_JOURNAL)
  let size = 0
  for (let i = s.journal.length - 1; i >= first; i--) {
    size += Buffer.byteLength(JSON.stringify(s.journal[i]), 'utf8')
    if (size > SERVER_MAX_JOURNAL_BYTES) first = i + 1
  }
  if (first > 0) s.journal = s.journal.slice(first)
}

async function writeServerUnlocked(
  id: string,
  s: ServerSnapshot,
  before: ServerSnapshot | null,
  env: NodeJS.ProcessEnv,
  store?: ArtifactServerStoreScope,
) {
  const n = heldBytes(s)
  if (n > SERVER_MAX_BYTES) {
    const was = before ? heldBytes(before) : 0
    if (n > was) {
      throw new ArtifactRuntimeError(
        'quota_exceeded',
        `the page's server state would hold over ${SERVER_MAX_BYTES >> 20} MiB, the most it may`,
        400,
      )
    }
  }
  trimJournal(s)
  await atomicWriteServer(id, s, env, store)
}

async function withServerLock<T>(
  _id: string,
  env: NodeJS.ProcessEnv,
  fn: () => Promise<T>,
): Promise<T> {
  const { acquireFileLock } = await import('./relay-magpie-file-lock.js')
  const root = artifactsDir(env)
  await fs.mkdir(root, { recursive: true, mode: 0o700 })
  // 独立锁：reducer 在沙箱里可能通过 __magpieDB 调 artifactData（持有 .lock），
  // 若 server 也拿 .lock 会自锁，因此 server.json 用单独的 .server.lock 串行化。
  const lock = await acquireFileLock(join(root, '.server.lock'))
  try {
    return await fn()
  } finally {
    await lock.release()
  }
}

async function versionConfig(
  id: string,
  version: number,
  env: NodeJS.ProcessEnv,
): Promise<{ n: number; scope: string; entry?: string }> {
  let meta
  try {
    meta = await readArtifactMeta(id, env)
  } catch {
    throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
  }
  const ver = meta.versions.find((v) => v.n === version)
  if (!ver) throw new ArtifactRuntimeError('revoked', 'no such version', 404)
  const raw = ver.capabilities?.server
  if (!raw) {
    throw new ArtifactRuntimeError(
      'not_granted',
      'this version of the page does not declare server',
      403,
    )
  }
  const cfg = parseServerConfig(raw)
  return { n: ver.n, scope: cfg.scope, ...(cfg.entry ? { entry: cfg.entry } : {}) }
}

function snapshotSince(s: ServerSnapshot, sinceSeq: number): ServerSnapshot {
  const since = Number.isFinite(sinceSeq) ? Math.floor(sinceSeq) : 0
  return {
    ...s,
    journal: s.journal.filter((op) => (op.seq ?? 0) > since),
  }
}

function plainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
}

function transformTextOp(
  op: ServerTextOp | null | undefined,
  journal: ServerOp[],
  key: string,
): ServerTextOp | null | undefined {
  if (!op) return op
  if (op.baseSeq !== undefined) {
    if (typeof op.baseSeq !== 'number' || !Number.isFinite(op.baseSeq)) {
      throw new ArtifactRuntimeError('invalid_argument', 'textOp.baseSeq must be a number', 400)
    }
  }
  if (op.set !== undefined || !op.baseSeq || op.baseSeq <= 0) return op
  const count = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(Math.trunc(v), 0) : 0
  let idx = count(op.index)
  let del = count(op.delete)
  for (const prev of journal) {
    if ((prev.seq ?? 0) <= op.baseSeq || prev.kind !== 'text' || prev.key !== key || !prev.textOp) {
      continue
    }
    const pt = prev.textOp
    if (pt.set !== undefined) continue
    const pIdx = count(pt.index)
    const pDel = count(pt.delete)
    const pIns = Array.from(typeof pt.insert === 'string' ? pt.insert : '').length
    const pEnd = pIdx + pDel
    const myEnd = idx + del
    if (pEnd <= idx) {
      idx += pIns - pDel
    } else if (pIdx >= myEnd) {
      // 前序编辑起点不在本次删除范围内，无需移动
    } else if (pIdx <= idx && pEnd >= myEnd) {
      idx = pIdx + pIns
      del = 0
    } else if (pIdx < idx) {
      const overlap = pEnd - idx
      del = Math.max(0, del - overlap)
      idx = pIdx + pIns
    } else {
      const overlap = Math.min(myEnd, pEnd) - pIdx
      del = Math.max(0, del - overlap)
    }
  }
  return {
    index: Math.max(idx, 0),
    delete: Math.max(del, 0),
    insert: typeof op.insert === 'string' ? op.insert : '',
    baseSeq: op.baseSeq,
  }
}

function applyTextOp(cur: string, op: ServerTextOp | null | undefined): string {
  if (!op) return cur
  if (op.set !== undefined) {
    if (typeof op.set !== 'string') {
      throw new ArtifactRuntimeError('invalid_argument', 'textOp.set must be a string', 400)
    }
    if (Buffer.byteLength(op.set, 'utf8') > SERVER_MAX_TEXT_BYTES) {
      throw new ArtifactRuntimeError(
        'quota_exceeded',
        `a text is at most ${SERVER_MAX_TEXT_BYTES >> 10} KiB`,
        400,
      )
    }
    return op.set
  }
  const chars = Array.from(cur)
  const rawIdx =
    typeof op.index === 'number' && Number.isFinite(op.index) ? Math.trunc(op.index) : 0
  const idx = Math.min(Math.max(rawIdx, 0), chars.length)
  const rawDel =
    typeof op.delete === 'number' && Number.isFinite(op.delete) ? Math.trunc(op.delete) : 0
  const del = Math.min(Math.max(rawDel, 0), chars.length - idx)
  const insert = typeof op.insert === 'string' ? op.insert : ''
  const next = chars.slice(0, idx).join('') + insert + chars.slice(idx + del).join('')
  if (Buffer.byteLength(next, 'utf8') > SERVER_MAX_TEXT_BYTES) {
    throw new ArtifactRuntimeError(
      'quota_exceeded',
      `a text is at most ${SERVER_MAX_TEXT_BYTES >> 10} KiB`,
      400,
    )
  }
  return next
}

function applyServerOps(s: ServerSnapshot, incoming: ServerOp[], who: { id?: string }): ServerOp[] {
  const seen = new Set<string>()
  for (const op of s.journal) if (op.id) seen.add(op.id)
  const applied: ServerOp[] = []
  const now = new Date()
  for (let i = 0; i < incoming.length; i++) {
    const raw = incoming[i]
    if (!plainObject(raw)) {
      throw new ArtifactRuntimeError('invalid_argument', 'each server op must be an object', 400)
    }
    const op: ServerOp = { ...(raw as ServerOp) }
    if (op.id && seen.has(op.id)) continue
    if (!op.id) op.id = `op-${now.getTime()}-${i}`
    s.seq++
    op.seq = s.seq
    op.by = who.id ?? 'owner'
    op.at = now.toISOString()
    const kind = op.kind === undefined || op.kind === '' ? 'set' : String(op.kind)
    op.kind = kind
    if (kind === 'set') {
      if (typeof op.key === 'string' && op.key) s.state[op.key] = op.value
    } else if (kind === 'delete') {
      if (typeof op.key === 'string' && op.key) delete s.state[op.key]
    } else if (kind === 'merge') {
      if (plainObject(op.value)) {
        for (const [k, val] of Object.entries(op.value)) {
          if (val === null || val === undefined) delete s.state[k]
          else s.state[k] = val
        }
      }
    } else if (kind === 'text') {
      if (typeof op.key !== 'string' || !op.key) {
        throw new ArtifactRuntimeError('invalid_argument', 'text op requires key', 400)
      }
      const effOp = transformTextOp(op.textOp, s.journal, op.key)
      op.textOp = effOp
      s.texts[op.key] = applyTextOp(s.texts[op.key] ?? '', effOp)
    } else if (kind === 'custom') {
      // Handled by the optional _server.js reducer.
    } else {
      throw new ArtifactRuntimeError(
        'invalid_argument',
        `unknown op kind ${JSON.stringify(kind)}`,
        400,
      )
    }
    s.journal.push(op)
    seen.add(op.id)
    applied.push(op)
  }
  return applied
}

async function runServerReducer(
  id: string,
  version: number,
  entry: string | undefined,
  state: Record<string, unknown>,
  applied: ServerOp[],
  dataScope?: ArtifactDataStoreScope,
): Promise<{ state: Record<string, unknown>; computed?: Record<string, unknown> }> {
  const candidates = [...(entry ? [entry] : []), '_server.js', 'server.js']
  const found = await readArtifactHandlerSource(id, version, candidates)
  if (!found) return { state }
  const wrapped = `const module = { exports: {} };
const exports = module.exports;
${normalizeHandlerModule(found.src)};
const mod = globalThis.__epExport || module.exports.default || module.exports;
let st = ${JSON.stringify(state)};
const ops = ${JSON.stringify(applied)};
let computed = null;
const reduce = typeof mod === "function" ? mod : (mod && typeof mod.reduce === "function" ? mod.reduce : null);
if (reduce) {
  for (const op of ops) {
    const next = await reduce(st, op);
    if (next && typeof next === "object" && !Array.isArray(next)) {
      if (next.state && typeof next.state === "object" && !Array.isArray(next.state) && next.computed && typeof next.computed === "object") {
        st = next.state;
        computed = next.computed;
      } else {
        st = next;
      }
    }
  }
}
if (mod && typeof mod.compute === "function") {
  const c = await mod.compute(st);
  if (c && typeof c === "object" && !Array.isArray(c)) computed = c;
}
return { state: st, computed: computed };`
  const out = await runEndpointScript(id, version, wrapped, undefined, 9 << 20, dataScope)
  if (out.error) {
    throw new ArtifactRuntimeError('reducer_error', out.error, 400)
  }
  if (!plainObject(out.result)) return { state }
  const result = out.result
  const nextState = plainObject(result.state) ? result.state : state
  const computed = plainObject(result.computed) ? result.computed : undefined
  return { state: nextState, ...(computed ? { computed } : {}) }
}

export async function getServerState(
  id: string,
  version: number,
  sinceSeq = 0,
  env: NodeJS.ProcessEnv = process.env,
  store?: ArtifactServerStoreScope,
): Promise<ServerSnapshot> {
  const cfg = await versionConfig(id, version, env)
  return await withServerLock(id, env, async () => {
    const s = await readServerUnlocked(id, cfg.scope, env, store)
    return snapshotSince(s, sinceSeq)
  })
}

export async function syncServerOps(
  id: string,
  version: number,
  sinceSeq: number,
  incoming: unknown,
  who: { id?: string } = {},
  env: NodeJS.ProcessEnv = process.env,
  store?: ArtifactServerStoreScope,
  dataScope?: ArtifactDataStoreScope,
): Promise<ServerSnapshot> {
  const cfg = await versionConfig(id, version, env)
  if (!Array.isArray(incoming)) {
    throw new ArtifactRuntimeError('invalid_argument', 'ops must be an array', 400)
  }
  if (incoming.length > SERVER_MAX_OPS_CALL) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      `at most ${SERVER_MAX_OPS_CALL} ops per sync`,
      400,
    )
  }
  return await withServerLock(id, env, async () => {
    const before = await readServerUnlocked(id, cfg.scope, env, store)
    const s = await readServerUnlocked(id, cfg.scope, env, store)
    const applied = applyServerOps(s, incoming as ServerOp[], who)
    if (applied.length === 0) return snapshotSince(s, sinceSeq)
    const next = await runServerReducer(id, version, cfg.entry, s.state, applied, dataScope)
    s.state = next.state
    if (next.computed) {
      s.computed = next.computed
    } else {
      s.computed = {
        ...s.computed,
        count: Object.keys(s.state).length,
        keys: Object.keys(s.state).length,
        seq: s.seq,
        textCount: Object.keys(s.texts).length,
      }
    }
    await writeServerUnlocked(id, s, before, env, store)
    notifyServer(serverChannel(id, store), s.seq)
    return snapshotSince(s, sinceSeq)
  })
}

export async function putServerFile(
  id: string,
  version: number,
  name: unknown,
  contentType: unknown,
  text: unknown,
  env: NodeJS.ProcessEnv = process.env,
  store?: ArtifactServerStoreScope,
): Promise<ServerFileMeta> {
  const cfg = await versionConfig(id, version, env)
  let clean: string
  try {
    clean = cleanArtifactPath(String(name ?? ''))
  } catch (e) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      e instanceof Error ? e.message : 'invalid server file name',
      400,
    )
  }
  if (typeof text !== 'string') {
    throw new ArtifactRuntimeError('invalid_argument', 'server file text must be a string', 400)
  }
  if (Buffer.byteLength(text, 'utf8') > SERVER_MAX_TEXT_BYTES) {
    throw new ArtifactRuntimeError(
      'too_large',
      `server file inline text is at most ${SERVER_MAX_TEXT_BYTES} bytes`,
      400,
    )
  }
  const ct =
    typeof contentType === 'string' && contentType.trim()
      ? contentType.trim().slice(0, 200)
      : 'text/plain'
  return await withServerLock(id, env, async () => {
    const before = await readServerUnlocked(id, cfg.scope, env, store)
    const s = await readServerUnlocked(id, cfg.scope, env, store)
    s.seq++
    const meta: ServerFileMeta = {
      name: clean,
      contentType: ct,
      size: Buffer.byteLength(text, 'utf8'),
      text,
      updatedAt: new Date().toISOString(),
    }
    s.files[clean] = meta
    await writeServerUnlocked(id, s, before, env, store)
    notifyServer(serverChannel(id, store), s.seq)
    return meta
  })
}

export async function deleteServerFile(
  id: string,
  version: number,
  name: unknown,
  env: NodeJS.ProcessEnv = process.env,
  store?: ArtifactServerStoreScope,
): Promise<boolean> {
  const cfg = await versionConfig(id, version, env)
  let clean: string
  try {
    clean = cleanArtifactPath(String(name ?? ''))
  } catch (e) {
    throw new ArtifactRuntimeError(
      'invalid_argument',
      e instanceof Error ? e.message : 'invalid server file name',
      400,
    )
  }
  return await withServerLock(id, env, async () => {
    const before = await readServerUnlocked(id, cfg.scope, env, store)
    const s = await readServerUnlocked(id, cfg.scope, env, store)
    if (!Object.prototype.hasOwnProperty.call(s.files, clean)) return false
    delete s.files[clean]
    s.seq++
    await writeServerUnlocked(id, s, before, env, store)
    notifyServer(serverChannel(id, store), s.seq)
    return true
  })
}

export async function readServerSeq(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
  store?: ArtifactServerStoreScope,
): Promise<number> {
  try {
    const text = await fs.readFile(serverPath(id, env, store), 'utf8')
    const parsed = JSON.parse(text) as { seq?: unknown }
    return typeof parsed.seq === 'number' && Number.isFinite(parsed.seq) ? parsed.seq : 0
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return 0
    return 0
  }
}

export function serverErrorCodeOf(e: unknown): string {
  if (e instanceof ArtifactError) return e.code
  if (e instanceof ArtifactRuntimeError) return e.code
  return 'unavailable'
}
