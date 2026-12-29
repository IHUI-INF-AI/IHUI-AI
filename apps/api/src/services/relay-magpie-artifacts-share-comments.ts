// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts 分享链接评论（2026-12-24 第 429 批）。
 *
 * 对标上游 `site/live.js` 的 `handleComments`：评论按分享保存、按制品版本标记
 * `here`，支持 list / create / reply / resolve / delete / purge，含访客名字清洗、
 * 位置锚点校验、每分享 1000 条、每访客 200 条、每地址每小时 300 次写入限制。
 * 持久化落在制品目录 `share-comments.json`，用文件锁串行并原子替换，供多进程共享。
 */
import { createHash, randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { artifactFolder } from './relay-magpie-artifacts.js'
import { emitShareComments } from './relay-magpie-artifacts-events.js'
import { acquireFileLock } from './relay-magpie-file-lock.js'
import { ArtifactRuntimeError } from './relay-magpie-artifacts-runtime.js'
import type { ArtifactShareRecord } from './relay-magpie-artifacts-share.js'

const COMMENTS_FILE = 'share-comments.json'
const COMMENTS_LOCK = '.share-comments-lock'
const COMMENTS_EVENTS_FILE = 'share-comment-events.jsonl'
const MAX_COMMENTS = 1000
const MAX_COMMENT = 2000
const MAX_BY = 200
const MAX_LABEL = 80
const MAX_QUOTE = 512
const MAX_ANCHOR = 1024
const MAX_NAME = 40
const WRITES_PER_HOUR = 300
const HOUR_MS = 3600_000

export interface ShareCommentAnchor {
  path: string
  x: number
  y: number
  w?: number
  h?: number
}

interface ShareCommentRow {
  id: string
  parent: string
  authorId: string
  authorName: string
  text: string
  resolved: boolean
  created: number
  anchor?: ShareCommentAnchor
  label?: string
  quote?: string
  n: number | null
  v: number
}

interface ShareCommentsState {
  version: 1
  seq: number
  rows: ShareCommentRow[]
  netWrites: Array<{ ipHash: string; at: number }>
  /** 下线前封印到期时间：到期前拒绝一切非 list 操作，60 秒后自动恢复（上游 sealed 语义）。 */
  sealedUntil?: number
}

export interface ShareCommentsViewer {
  id: string
  name: string
  owner: boolean
  role: string
  version: number
  artifactVersion: number
  on: boolean
  agent?: boolean
}

interface CommentView {
  id: string
  authorId: string
  authorName: string
  owner: boolean
  text: string
  at: number
}

interface ThreadView extends Omit<CommentView, 'text' | 'at'> {
  resolved: boolean
  created: number
  here: boolean
  version: number
  comments: CommentView[]
  anchor?: ShareCommentAnchor
  label?: string
  quote?: string
}

function emptyState(): ShareCommentsState {
  return { version: 1, seq: 0, rows: [], netWrites: [] }
}

function cut(s: string, n: number): string {
  return s.slice(0, n).replace(/[\ud800-\udbff]$/, '')
}

function cleanName(s: unknown): string {
  if (typeof s !== 'string') return ''
  return s
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME)
}

function cleanText(s: unknown): string {
  if (typeof s !== 'string') return ''
  return cut(
    s
      .replace(/\r\n?/g, '\n')
      .replace(/(?![\n\t])\p{Cc}|\p{Co}|[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, '')
      .trim(),
    MAX_COMMENT,
  )
}

function cleanLine(s: unknown, n: number): string {
  return cut(cleanText(s).replace(/\s+/g, ' '), n)
}

function spotOf(
  body: Record<string, unknown>,
): { anchor: ShareCommentAnchor; label: string; quote: string } | null | undefined {
  const a = body.anchor
  if (a == null) return null
  if (typeof a !== 'object' || Array.isArray(a)) return undefined
  const raw = a as Record<string, unknown>
  if (
    typeof raw.path !== 'string' ||
    !raw.path ||
    /[\p{Cc}\p{Cf}]/u.test(raw.path) ||
    Buffer.byteLength(raw.path, 'utf8') > MAX_ANCHOR
  ) {
    return undefined
  }
  const at: ShareCommentAnchor = { path: raw.path, x: 0, y: 0 }
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    const value = raw[k]
    if (value == null && (k === 'w' || k === 'h')) continue
    if (typeof value !== 'number' || !(value >= 0 && value <= 1)) return undefined
    at[k] = value
  }
  return {
    anchor: at,
    label: cleanLine(body.label, MAX_LABEL),
    quote: cleanLine(body.quote, MAX_QUOTE),
  }
}

function viewerID(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
  return [...randomBytes(32)].map((b) => alphabet[b & 31]).join('')
}

export function shareRoleCanComment(role: string): boolean {
  return (
    role === 'comment' ||
    role === 'interact' ||
    role === 'edit' ||
    role === 'admin' ||
    role === 'owner'
  )
}

function commentOf(row: ShareCommentRow, viewer: ShareCommentsViewer): CommentView {
  return {
    id: row.id,
    authorId: row.authorId,
    authorName: row.authorName,
    owner: Boolean(viewer.owner && row.authorId === viewer.id),
    text: row.text,
    at: row.created,
  }
}

function threadOf(row: ShareCommentRow, viewer: ShareCommentsViewer): ThreadView {
  const { text: _text, at: _at, ...who } = commentOf(row, viewer)
  const th: ThreadView = {
    ...who,
    resolved: row.resolved,
    created: row.created,
    here:
      row.n == null ||
      row.n === viewer.version ||
      (Boolean(viewer.artifactVersion) && row.v === viewer.artifactVersion),
    version: row.v || 0,
    comments: [commentOf(row, viewer)],
  }
  if (row.anchor) {
    th.anchor = row.anchor
    th.label = row.label ?? ''
    th.quote = row.quote ?? ''
  }
  return th
}

async function readState(path: string): Promise<ShareCommentsState> {
  try {
    const parsed = JSON.parse(await fs.readFile(path, 'utf8')) as Partial<ShareCommentsState>
    const rows = Array.isArray(parsed.rows)
      ? parsed.rows.filter(
          (row): row is ShareCommentRow =>
            Boolean(row) &&
            typeof row === 'object' &&
            typeof (row as ShareCommentRow).id === 'string' &&
            typeof (row as ShareCommentRow).parent === 'string' &&
            typeof (row as ShareCommentRow).authorId === 'string' &&
            typeof (row as ShareCommentRow).text === 'string' &&
            typeof (row as ShareCommentRow).created === 'number',
        )
      : []
    const netWrites = Array.isArray(parsed.netWrites)
      ? parsed.netWrites.filter(
          (entry): entry is { ipHash: string; at: number } =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.ipHash === 'string' &&
            typeof entry.at === 'number',
        )
      : []
    return {
      version: 1,
      seq: typeof parsed.seq === 'number' && Number.isFinite(parsed.seq) ? parsed.seq : 0,
      rows,
      netWrites,
      ...(typeof parsed.sealedUntil === 'number' && Number.isFinite(parsed.sealedUntil)
        ? { sealedUntil: parsed.sealedUntil }
        : {}),
    }
  } catch {
    return emptyState()
  }
}

async function writeState(path: string, _folder: string, state: ShareCommentsState): Promise<void> {
  const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 })
    await fs.rename(tmp, path)
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => undefined)
    throw e
  }
}

async function withCommentsLock<T>(
  artifactId: string,
  fn: (state: ShareCommentsState, path: string, folder: string) => Promise<T>,
): Promise<T> {
  const folder = artifactFolder(artifactId)
  await fs.mkdir(folder, { recursive: true })
  const lock = await acquireFileLock(join(folder, COMMENTS_LOCK), {
    timeoutMs: 5_000,
    staleMs: 10_000,
  })
  try {
    const path = join(folder, COMMENTS_FILE)
    const state = await readState(path)
    return await fn(state, path, folder)
  } finally {
    await lock.release()
  }
}

/** 读取评论序号（不存在时为 0），供分享下线前按 `?comments=<seq>` 防漏拷贝。 */
export async function readShareCommentsSeq(artifactId: string): Promise<number> {
  return withCommentsLock(artifactId, async (state) => state.seq)
}

/**
 * 下线前在同一评论锁内校验序号并封印 60 秒，阻止校验后又有新评论写入（上游 `sealed`）。
 * 序号不符抛 409 conflict 且不封印；封印后 60 秒自动恢复，用于取消下线未成功的宽限。
 */
export async function sealShareComments(
  artifactId: string,
  expectedSeq?: number,
  now: number = Date.now(),
): Promise<{ seq: number; sealedUntil: number }> {
  return withCommentsLock(artifactId, async (state, path, folder) => {
    if (expectedSeq !== undefined && state.seq !== expectedSeq) {
      fail(409, 'conflict', 'a comment was written since; read them again')
    }
    state.sealedUntil = now + 60_000
    await writeState(path, folder, state)
    return { seq: state.seq, sealedUntil: state.sealedUntil }
  })
}

/** 链接被取下后清空评论与事件日志，避免同一制品重新分享时旧评论/旧增量串到新链接。 */
export async function clearShareComments(artifactId: string): Promise<void> {
  await withCommentsLock(artifactId, async (_state, path, folder) => {
    await writeState(path, folder, emptyState())
    await fs.rm(join(folder, COMMENTS_EVENTS_FILE), { force: true }).catch(() => undefined)
  })
}

/** 评论增量以 JSON 行追加到制品目录，供其它进程上的 SSE 连接按偏移量尾随。 */
async function appendCommentJournal(
  folder: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await fs.appendFile(join(folder, COMMENTS_EVENTS_FILE), `${JSON.stringify(payload)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  })
}

/** 当前事件日志长度；新 SSE 连接从这里开始，只推送连接之后发生的增量。 */
export async function shareCommentEventsOffset(artifactId: string): Promise<number> {
  try {
    const st = await fs.stat(join(artifactFolder(artifactId), COMMENTS_EVENTS_FILE))
    return st.size
  } catch {
    return 0
  }
}

/** 从字节偏移读取完整 JSON 行（只消费到最后一个换行，半行留到下次）。 */
export async function readShareCommentEventsSince(
  artifactId: string,
  offset: number,
): Promise<{ events: Record<string, unknown>[]; offset: number }> {
  let buf: Buffer
  try {
    buf = await fs.readFile(join(artifactFolder(artifactId), COMMENTS_EVENTS_FILE))
  } catch {
    return { events: [], offset }
  }
  let start = offset
  if (buf.length < start) start = 0
  const chunk = buf.subarray(start)
  const lastNewline = chunk.lastIndexOf(0x0a)
  if (lastNewline < 0) return { events: [], offset: start }
  const events: Record<string, unknown>[] = []
  for (const line of chunk.subarray(0, lastNewline).toString('utf8').split('\n')) {
    if (!line.trim()) continue
    try {
      const parsed: unknown = JSON.parse(line)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        events.push(parsed as Record<string, unknown>)
      }
    } catch {
      // 跳过损坏行，不影响后续事件
    }
  }
  return { events, offset: start + lastNewline + 1 }
}

function fail(status: number, code: string, message: string): never {
  throw new ArtifactRuntimeError(code, message, status)
}

export async function handleShareComments(
  share: ArtifactShareRecord,
  viewer: ShareCommentsViewer,
  body: Record<string, unknown>,
  options: { ip?: string; now?: number } = {},
): Promise<Record<string, unknown>> {
  const op = String(body.op ?? 'list')
  if (!viewer.on && !(viewer.agent && ['list', 'resolve', 'delete', 'purge'].includes(op))) {
    fail(403, 'comments_off', "this page doesn't take comments")
  }
  const role = viewer.agent ? 'owner' : viewer.role
  const canComment = shareRoleCanComment(role) && Boolean(viewer.id)
  const isAdmin = role === 'admin' || role === 'owner'
  const now = options.now ?? Date.now()
  const ipHash = createHash('sha256')
    .update(String(options.ip ?? 'unknown').trim() || 'unknown')
    .digest('hex')
  return withCommentsLock(share.artifactId, async (state, path, folder) => {
    const save = async (): Promise<void> => {
      await writeState(path, folder, state)
    }
    const tell = async (payload: Record<string, unknown>): Promise<void> => {
      await appendCommentJournal(folder, payload)
      emitShareComments(share.id, payload)
    }
    const count = (pred: (row: ShareCommentRow) => boolean): number =>
      state.rows.reduce((n, row) => (pred(row) ? n + 1 : n), 0)
    if (op !== 'list' && typeof state.sealedUntil === 'number' && now < state.sealedUntil) {
      fail(403, 'comments_off', 'the page is being taken down')
    }
    if (op === 'list') {
      const said = { seq: state.seq, on: viewer.on }
      if (body.seq === said.seq) return { ...said, same: true }
      const threads: ThreadView[] = []
      const byId = new Map<string, ThreadView>()
      for (const row of state.rows.slice(0, MAX_COMMENTS)) {
        if (row.parent) {
          byId.get(row.parent)?.comments.push(commentOf(row, viewer))
        } else {
          const th = threadOf(row, viewer)
          byId.set(row.id, th)
          threads.push(th)
        }
      }
      return { ...said, threads }
    }
    if (!viewer.agent) {
      state.netWrites = state.netWrites.filter((entry) => now - entry.at < HOUR_MS)
      if (state.netWrites.filter((entry) => entry.ipHash === ipHash).length >= WRITES_PER_HOUR) {
        await save()
        fail(429, 'rate_limited', 'too many comments from here this hour; try again later')
      }
      state.netWrites.push({ ipHash, at: now })
      if (state.netWrites.length > 5000) state.netWrites = state.netWrites.slice(-5000)
    }
    if (op === 'create' || op === 'reply') {
      if (!canComment) fail(403, 'not_permitted', 'comment role required')
      const text = cleanText(body.text)
      if (!text) fail(400, 'invalid_argument', 'comment text is required')
      const parent = op === 'reply' ? String(body.thread ?? '') : ''
      if (op === 'reply' && !state.rows.some((row) => row.id === parent && row.parent === '')) {
        fail(404, 'not_found', 'thread not found')
      }
      if (!parent && body.version != null && Number(body.version) !== viewer.version) {
        fail(409, 'changed', 'the page has a new version; open it again')
      }
      const spot = parent ? null : spotOf(body)
      if (spot === undefined) {
        fail(
          400,
          'invalid_argument',
          "an anchor is an element's path and a point in it, each 0 to 1",
        )
      }
      if (count(() => true) >= MAX_COMMENTS) {
        await save()
        fail(
          429,
          'limit_reached',
          `a shared page holds ${MAX_COMMENTS} comments at most; delete some first`,
        )
      }
      if (!isAdmin && count((row) => row.authorId === viewer.id) >= MAX_BY) {
        await save()
        fail(429, 'limit_reached', `one visitor has ${MAX_BY} comments on a page at most`)
      }
      const row: ShareCommentRow = {
        id: viewerID(),
        parent,
        authorId: viewer.id,
        authorName: cleanName(viewer.name),
        text,
        resolved: false,
        created: now,
        ...(spot ? { anchor: spot.anchor, label: spot.label, quote: spot.quote } : {}),
        n: viewer.version,
        v: viewer.artifactVersion,
      }
      state.rows.push(row)
      state.seq += 1
      await save()
      const said = parent
        ? { id: parent, reply: commentOf(row, viewer) }
        : { thread: threadOf(row, viewer) }
      await tell(said)
      return { ...said, id: row.id, threadId: parent || row.id }
    }
    if (op === 'resolve' || op === 'delete') {
      const tid = String(body.thread ?? '')
      const row = state.rows.find((entry) => entry.id === tid)
      if (!row || (op === 'resolve' && row.parent)) {
        fail(404, 'not_found', op === 'resolve' ? 'thread not found' : 'comment not found')
      }
      if (!isAdmin && row.authorId !== viewer.id) {
        fail(403, 'not_permitted', `only the author or owner may ${op}`)
      }
      if (op === 'resolve') {
        row.resolved = Boolean(body.resolved)
        state.seq += 1
        await save()
        await tell({ id: tid, resolved: row.resolved })
        return { resolved: row.resolved }
      }
      state.rows = state.rows.filter((entry) => entry.id !== tid && entry.parent !== tid)
      state.seq += 1
      await save()
      await tell({ gone: tid })
      return { deleted: true }
    }
    if (op === 'purge') {
      if (!isAdmin) fail(403, 'not_permitted', "only the owner may delete a visitor's comments")
      const who = String(body.author ?? '')
      if (!who || who === viewer.id) fail(400, 'invalid_argument', "author is a visitor's id")
      const had = state.rows.length
      state.rows = state.rows.filter(
        (entry) =>
          entry.authorId !== who &&
          !state.rows.some((parent) => parent.id === entry.parent && parent.authorId === who),
      )
      const deleted = had - state.rows.length
      if (deleted) state.seq += 1
      await save()
      if (deleted) await tell({ purged: who })
      return { deleted }
    }
    fail(400, 'invalid_argument', 'unknown comments op')
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
