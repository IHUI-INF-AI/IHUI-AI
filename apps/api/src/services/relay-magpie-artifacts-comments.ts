/**
 * Magpie Artifacts 页面评论存储（2026-12-23 第 310 批）。
 *
 * 对标上游 internal/artifact/comments.go，但为本仓独立实现：
 * - comments.json 与 meta.json 同目录，原子写盘（临时文件 + rename，0600）；
 * - 线程树：anchor/label/detail/quote/version/author/created/resolved/comments/run；
 * - 文本 1..4096 字节 UTF-8，仅允许换行与制表符控制字符；
 * - 最多 500 个线程、每线程 200 条评论；人物回复自动重新打开已解决线程；
 * - 写入通过事件总线广播 comments 事件，供页内 SSE 与外壳 SSE 推送。
 */
import { randomBytes } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { acquireFileLock } from './relay-magpie-file-lock.js'
import { artifactFolder, artifactsDir, readArtifactMeta } from './relay-magpie-artifacts.js'
import { emitArtifactComments } from './relay-magpie-artifacts-events.js'

export const COMMENTS_NAME = 'comments.json'
export const MAX_COMMENT_TEXT = 4096
export const MAX_THREADS = 500
export const MAX_REPLIES = 200
export const MAX_COMMENT_IMAGES = 4
export const MAX_COMMENT_IMAGE_BYTES = 5 << 20
export const MAX_COMMENT_IMAGES_TOTAL = 200
export const COMMENT_IMAGES_DIR = 'comment-images'
const MAX_THREAD_LABEL = 128
const MAX_DETAIL = 512
const MAX_QUOTE = 512
const MAX_ANCHOR = 1024

const COMMENT_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
}
const COMMENT_IMAGE_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}
const COMMENT_IMAGE_ID_RE = /^ci_[a-z2-7]{16}\.(jpg|png|webp|gif)$/

export interface ShellAnchor {
  path?: string
  x: number
  y: number
  /** 拖框区域评论的归一化宽高；普通点锚不携带。 */
  w?: number
  h?: number
  name?: string
}

export interface ShellComment {
  id: string
  author: string
  agent?: string
  text: string
  at: string
  edited?: string
  images?: string[]
  sent?: boolean
}

export interface ShellRun {
  agent: string
  state: 'waiting' | 'working' | 'done' | 'failed'
  error?: string
  at: string
  version?: number
}

export interface ShellDraft {
  changes: boolean
  baseVersion: number
  agent: string
  at: string
  said?: string
}

export interface ShellThread {
  id: string
  anchor?: ShellAnchor
  label?: string
  detail?: string
  quote?: string
  version: number
  author: string
  created: string
  resolved?: boolean
  comments: ShellComment[]
  run?: ShellRun
  draft?: ShellDraft
  /** 分享链接访客线程在本地查看器/草稿队列中的镜像标记；不对外展示为本地线程。 */
  linkMirror?: boolean
}

export type CommentErrorCode =
  | 'invalid'
  | 'not_found'
  | 'not_granted'
  | 'consent_required'
  | 'claude_unavailable'
  | 'upstream_error'

export class CommentError extends Error {
  constructor(
    public readonly code: CommentErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'CommentError'
  }
}

function nowIso(): string {
  return new Date().toISOString()
}

function newId(prefix: string, bytesLen = 16): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567'
  const bytes = randomBytes(bytesLen)
  let out = ''
  for (const b of bytes) out += alphabet[b % 32]
  return `${prefix}_${out}`
}

/** 评论正文规则：非空、不超过 4096 字节、仅换行与制表符控制字符。 */
export function checkCommentText(input: unknown): string {
  if (typeof input !== 'string') {
    throw new CommentError('invalid', 'a comment has text')
  }
  if (!input.trim()) throw new CommentError('invalid', 'a comment has text')
  if (Buffer.byteLength(input, 'utf8') > MAX_COMMENT_TEXT) {
    throw new CommentError(
      'invalid',
      `a comment is at most ${MAX_COMMENT_TEXT} bytes as UTF-8; this one is ${Buffer.byteLength(input, 'utf8')}`,
    )
  }
  for (const ch of input) {
    const code = ch.codePointAt(0)!
    const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f)
    if (isControl && ch !== '\n' && ch !== '\t') {
      throw new CommentError('invalid', 'a comment has no control characters but newlines and tabs')
    }
  }
  return input
}

function plainLine(input: unknown, most: number): string | undefined {
  if (typeof input !== 'string') return undefined
  let s = ''
  for (const ch of input) {
    const code = ch.codePointAt(0)!
    const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f)
    s += isControl ? ' ' : ch
  }
  s = s.trim()
  if (Buffer.byteLength(s, 'utf8') > most) {
    while (Buffer.byteLength(s, 'utf8') > most) s = [...s].slice(0, -1).join('')
  }
  return s || undefined
}

/** 锚点：path 或 name 二选一，x/y 截到 0..1，不允许控制与不可见字符。 */
export function checkCommentAnchor(raw: unknown): ShellAnchor | undefined {
  if (raw === undefined || raw === null) return undefined
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new CommentError('invalid', 'an anchor is an object')
  }
  const obj = raw as Record<string, unknown>
  const path = typeof obj.path === 'string' ? obj.path : ''
  const name = typeof obj.name === 'string' ? obj.name : ''
  if (!path && !name) {
    throw new CommentError('invalid', 'an anchor has the path anchorFor gave')
  }
  if (Buffer.byteLength(path, 'utf8') > MAX_ANCHOR || Buffer.byteLength(name, 'utf8') > 256) {
    throw new CommentError(
      'invalid',
      `an anchor's path is at most ${MAX_ANCHOR} bytes, its name 256`,
    )
  }
  for (const s of [path, name]) {
    for (const ch of s) {
      const code = ch.codePointAt(0)!
      if (code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x200b || code === 0xfeff) {
        throw new CommentError('invalid', 'an anchor has no control or invisible characters')
      }
    }
  }
  const clamp = (v: unknown, field: string): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      throw new CommentError('invalid', `an anchor's ${field} is a number`)
    }
    if (field === 'x' || field === 'y') {
      return Math.min(1, Math.max(0, v))
    }
    if (v < 0) throw new CommentError('invalid', `an anchor's ${field} is at least 0`)
    return Math.min(1, v)
  }
  const anchor: ShellAnchor = { x: clamp(obj.x, 'x'), y: clamp(obj.y, 'y') }
  const hasW = obj.w !== undefined && obj.w !== null
  const hasH = obj.h !== undefined && obj.h !== null
  if (hasW || hasH) {
    if (!hasW || !hasH) {
      throw new CommentError('invalid', 'an area anchor has both w and h')
    }
    anchor.w = clamp(obj.w, 'w')
    anchor.h = clamp(obj.h, 'h')
  }
  if (path) anchor.path = path
  if (name) anchor.name = name
  return anchor
}

export function validCommentImageId(name: string): boolean {
  return COMMENT_IMAGE_ID_RE.test(name)
}

function commentImageMagicOk(data: Buffer, contentType: string): boolean {
  if (contentType === 'image/jpeg') {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
  }
  if (contentType === 'image/png') {
    return (
      data.length >= 8 &&
      data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    )
  }
  if (contentType === 'image/gif') {
    const head = data.subarray(0, 6).toString('ascii')
    return data.length >= 6 && (head === 'GIF87a' || head === 'GIF89a')
  }
  if (contentType === 'image/webp') {
    return (
      data.length >= 12 &&
      data.subarray(0, 4).toString('ascii') === 'RIFF' &&
      data.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  return false
}

/** 保存一张评论图片，返回 `ci_<16位base32>.<ext>` 标识（单张 ≤5 MiB，单制品最多 200 张）。 */
export async function saveCommentImage(
  id: string,
  data: Buffer,
  contentType: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  const ct = contentType.split(';')[0]?.trim().toLowerCase() ?? ''
  const ext = COMMENT_IMAGE_TYPES[ct]
  if (!ext) throw new CommentError('invalid', 'a comment image is JPEG, PNG, WebP or GIF')
  if (!data.length || data.length > MAX_COMMENT_IMAGE_BYTES) {
    throw new CommentError(
      'invalid',
      `a comment image is 1 byte to ${MAX_COMMENT_IMAGE_BYTES >> 20} MiB`,
    )
  }
  if (!commentImageMagicOk(data, ct)) {
    throw new CommentError('invalid', `the file's bytes don't match ${ct}`)
  }
  await readArtifactMeta(id, env)
  const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
  try {
    const dir = join(artifactFolder(id, env), COMMENT_IMAGES_DIR)
    await fs.mkdir(dir, { recursive: true, mode: 0o700 })
    const entries = await fs.readdir(dir).catch(() => [])
    if (entries.length >= MAX_COMMENT_IMAGES_TOTAL) {
      throw new CommentError(
        'upstream_error',
        `an artifact keeps at most ${MAX_COMMENT_IMAGES_TOTAL} comment images`,
      )
    }
    const imgId = `${newId('ci')}${ext}`
    await fs.writeFile(join(dir, imgId), data, { mode: 0o600, flag: 'wx' })
    return imgId
  } finally {
    await lock.release()
  }
}

/** 校验评论图片标识并确认文件在位；返回路径与 MIME。 */
export async function commentImageFile(
  id: string,
  imgId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ path: string; contentType: string }> {
  if (!validCommentImageId(imgId)) throw new CommentError('not_found', 'no such image')
  const path = join(artifactFolder(id, env), COMMENT_IMAGES_DIR, imgId)
  try {
    const st = await fs.stat(path)
    if (!st.isFile()) throw new Error('not a file')
  } catch {
    throw new CommentError('not_found', 'no such image')
  }
  const ext = imgId.slice(imgId.lastIndexOf('.'))
  return { path, contentType: COMMENT_IMAGE_MIME[ext] ?? 'application/octet-stream' }
}

async function checkCommentImages(
  id: string,
  raw: unknown,
  env: NodeJS.ProcessEnv,
): Promise<string[] | undefined> {
  if (raw === undefined || raw === null) return undefined
  if (!Array.isArray(raw)) throw new CommentError('invalid', 'images is a list of image ids')
  if (raw.length === 0) return undefined
  if (raw.length > MAX_COMMENT_IMAGES) {
    throw new CommentError('invalid', `a comment attaches at most ${MAX_COMMENT_IMAGES} images`)
  }
  const out: string[] = []
  for (const img of raw) {
    if (typeof img !== 'string' || !validCommentImageId(img)) {
      throw new CommentError('invalid', 'invalid comment image id')
    }
    await commentImageFile(id, img, env)
    if (!out.includes(img)) out.push(img)
  }
  return out
}

function commentsPath(id: string, env: NodeJS.ProcessEnv): string {
  return join(artifactFolder(id, env), COMMENTS_NAME)
}

async function readThreads(id: string, env: NodeJS.ProcessEnv): Promise<ShellThread[]> {
  let raw: string
  try {
    raw = await fs.readFile(commentsPath(id, env), 'utf8')
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code
    if (code === 'ENOENT') {
      // 没有评论文件时先确认制品存在；不存在抛原始 not_found。
      await readArtifactMeta(id, env)
      return []
    }
    throw e
  }
  let parsed: { threads?: unknown }
  try {
    parsed = JSON.parse(raw) as { threads?: unknown }
  } catch (e) {
    throw new CommentError('upstream_error', `comments.json is not JSON: ${(e as Error).message}`)
  }
  if (!Array.isArray(parsed.threads)) return []
  return parsed.threads.filter(
    (t): t is ShellThread =>
      Boolean(t) && typeof t === 'object' && Array.isArray((t as ShellThread).comments),
  )
}

async function writeThreads(
  id: string,
  threads: ShellThread[],
  env: NodeJS.ProcessEnv,
): Promise<void> {
  const file = commentsPath(id, env)
  const body = JSON.stringify({ threads }, null, 2)
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  await fs.writeFile(tmp, body, { mode: 0o600 })
  await fs.rename(tmp, file)
  emitArtifactComments(id)
}

/** 读取全部线程（最旧在前），先校验制品存在。 */
export async function listCommentThreads(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread[]> {
  await readArtifactMeta(id, env)
  return readThreads(id, env)
}

/** 读取单条线程，不存在抛 not_found。 */
export async function getCommentThread(
  id: string,
  tid: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread> {
  await readArtifactMeta(id, env)
  const threads = await readThreads(id, env)
  const found = threads.find((t) => t.id === tid)
  if (!found) throw new CommentError('not_found', 'no such thread')
  return found
}

/** 写入/清除线程的代理运行状态（waiting/working/done/failed 或 undefined）。 */
export async function setCommentThreadRun(
  id: string,
  tid: string,
  run: ShellRun | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  await changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = { ...threads[i]! }
    if (run) current.run = run
    else delete current.run
    return {
      threads: threads.map((t, n) => (n === i ? current : t)),
      result: undefined,
    }
  })
}

/** 写入/清除线程的代理草稿状态（供查看器 changes 抽屉与采用/放弃使用）。 */
export async function setCommentThreadDraft(
  id: string,
  tid: string,
  draft: ShellDraft | undefined,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  await changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = { ...threads[i]! }
    if (draft) current.draft = { ...draft }
    else delete current.draft
    return {
      threads: threads.map((t, n) => (n === i ? current : t)),
      result: undefined,
    }
  })
}

export interface LinkMirrorCommentInput {
  id: string
  author: string
  guest?: boolean
  text: string
  at: string
}

export interface LinkMirrorThreadInput {
  version: number
  author?: string
  created?: string
  anchor?: ShellAnchor
  label?: string
  quote?: string
  comments: LinkMirrorCommentInput[]
}

/**
 * 把分享链接访客线程的可见快照写成/更新为本地镜像线程：
 * 只用于承接代理 run/draft 队列（runOne 与 changes/use/discard 都按本地 tid 读写），
 * 不影响分享评论存储；shell list 会把镜像线程排除在本地 threads 外并叠加到 linkThreads。
 */
export async function ensureLinkMirrorThread(
  id: string,
  tid: string,
  input: LinkMirrorThreadInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread> {
  return changeThreads(id, env, (threads) => {
    const i = threads.findIndex((t) => t.id === tid)
    const existing = i >= 0 ? threads[i] : undefined
    const comments: ShellComment[] = input.comments.map((c) => ({
      id: c.id,
      author: c.guest ? `Visitor · ${c.author}` : c.author,
      text: c.text,
      at: c.at,
    }))
    const next: ShellThread = {
      ...(existing || {}),
      id: tid,
      version: input.version,
      author: input.author || 'Visitor',
      created: input.created || nowIso(),
      comments,
      linkMirror: true,
    }
    if (input.anchor) next.anchor = { ...input.anchor }
    else delete next.anchor
    if (input.label) next.label = input.label
    else delete next.label
    if (input.quote) next.quote = input.quote
    else delete next.quote
    if (existing) {
      return { threads: threads.map((t, n) => (n === i ? next : t)), result: next }
    }
    if (threads.length >= MAX_THREADS) {
      throw new CommentError(
        'upstream_error',
        `an artifact keeps at most ${MAX_THREADS} threads; resolve or delete some`,
      )
    }
    return { threads: [...threads, next], result: next }
  })
}

async function changeThreads<T>(
  id: string,
  env: NodeJS.ProcessEnv,
  fn: (threads: ShellThread[]) => { threads: ShellThread[]; result: T },
): Promise<T> {
  await readArtifactMeta(id, env)
  const lock = await acquireFileLock(join(artifactsDir(env), '.lock'))
  try {
    const threads = await readThreads(id, env)
    const next = fn(threads)
    await writeThreads(id, next.threads, env)
    return next.result
  } finally {
    await lock.release()
  }
}

function threadIndex(threads: ShellThread[], tid: string): number {
  const i = threads.findIndex((t) => t.id === tid)
  if (i < 0) throw new CommentError('not_found', 'no such thread')
  return i
}

export interface StartThreadInput {
  anchor?: unknown
  label?: unknown
  detail?: unknown
  quote?: unknown
  version?: unknown
  author?: string
  agent?: string
  text: unknown
  images?: unknown
  sent?: boolean
}

export async function startCommentThread(
  id: string,
  input: StartThreadInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread> {
  const text = checkCommentText(input.text)
  const anchor = checkCommentAnchor(input.anchor)
  const imgs = await checkCommentImages(id, input.images, env)
  const versionRaw = Number(input.version)
  const version = Number.isInteger(versionRaw) && versionRaw > 0 ? versionRaw : 1
  const author = typeof input.author === 'string' && input.author ? input.author : 'owner'
  const at = nowIso()
  const thread: ShellThread = {
    id: newId('t'),
    version,
    author,
    created: at,
    comments: [
      {
        id: newId('c'),
        author,
        text,
        at,
        ...(input.agent ? { agent: input.agent } : {}),
        ...(imgs ? { images: imgs } : {}),
        ...(input.sent ? { sent: true } : {}),
      },
    ],
  }
  if (anchor) thread.anchor = anchor
  const label = plainLine(input.label, MAX_THREAD_LABEL)
  const detail = plainLine(input.detail, MAX_DETAIL)
  const quote = plainLine(input.quote, MAX_QUOTE)
  if (label) thread.label = label
  if (detail) thread.detail = detail
  if (quote) thread.quote = quote
  return changeThreads(id, env, (threads) => {
    if (threads.length >= MAX_THREADS) {
      throw new CommentError(
        'upstream_error',
        `an artifact keeps at most ${MAX_THREADS} threads; resolve or delete some`,
      )
    }
    return { threads: [...threads, thread], result: thread }
  })
}

export interface ReplyCommentInput {
  author?: string
  agent?: string
  text: unknown
  images?: unknown
  sent?: boolean
}

export async function replyCommentThread(
  id: string,
  tid: string,
  input: ReplyCommentInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ comment: ShellComment; thread: ShellThread }> {
  const text = checkCommentText(input.text)
  const imgs = await checkCommentImages(id, input.images, env)
  const author = typeof input.author === 'string' && input.author ? input.author : 'owner'
  const at = nowIso()
  const comment: ShellComment = {
    id: newId('c'),
    author,
    text,
    at,
    ...(input.agent ? { agent: input.agent } : {}),
    ...(imgs ? { images: imgs } : {}),
    ...(input.sent ? { sent: true } : {}),
  }
  return changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = threads[i]!
    if (current.comments.length >= MAX_REPLIES) {
      throw new CommentError('upstream_error', `a thread keeps at most ${MAX_REPLIES} comments`)
    }
    // 人物回复会重新打开已解决的线程；代理回复不会。
    if (!input.agent && current.resolved) current.resolved = false
    current.comments = [...current.comments, comment]
    return {
      threads: threads.map((t, n) => (n === i ? current : t)),
      result: { comment, thread: current },
    }
  })
}

export async function resolveCommentThread(
  id: string,
  tid: string,
  resolved: boolean,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread> {
  return changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = threads[i]!
    current.resolved = resolved
    return { threads: threads.map((t, n) => (n === i ? current : t)), result: current }
  })
}

export async function editCommentThread(
  id: string,
  tid: string,
  cid: string,
  rawText: unknown,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellComment> {
  const text = checkCommentText(rawText)
  return changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = threads[i]!
    const j = current.comments.findIndex((c) => c.id === cid)
    if (j < 0) throw new CommentError('not_found', 'no such comment')
    const target = current.comments[j]!
    if (target.agent) throw new CommentError('not_granted', 'agent replies cannot be edited')
    const edited: ShellComment = { ...target, text, edited: new Date().toISOString() }
    const comments = current.comments.map((c, n) => (n === j ? edited : c))
    return {
      threads: threads.map((t, n) => (n === i ? { ...current, comments } : t)),
      result: edited,
    }
  })
}

export async function moveCommentThread(
  id: string,
  tid: string,
  anchorInput: unknown,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ShellThread> {
  if (!anchorInput || typeof anchorInput !== 'object' || Array.isArray(anchorInput)) {
    throw new CommentError('invalid', 'an anchor is an object')
  }
  return changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    const current = threads[i]!
    const anchor = checkCommentAnchor({ ...(current.anchor ?? {}), ...anchorInput })
    if (!anchor) throw new CommentError('invalid', 'an anchor is an object')
    const next: ShellThread = { ...current, anchor }
    return { threads: threads.map((t, n) => (n === i ? next : t)), result: next }
  })
}

export async function deleteCommentThread(
  id: string,
  tid: string,
  cid?: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  await changeThreads(id, env, (threads) => {
    const i = threadIndex(threads, tid)
    if (!cid) return { threads: threads.filter((_, n) => n !== i), result: undefined }
    const current = threads[i]!
    const j = current.comments.findIndex((c) => c.id === cid)
    if (j < 0) throw new CommentError('not_found', 'no such comment')
    const comments = current.comments.filter((_, n) => n !== j)
    if (!comments.length) {
      return { threads: threads.filter((_, n) => n !== i), result: undefined }
    }
    const nextThread = { ...current, comments }
    return {
      threads: threads.map((t, n) => (n === i ? nextThread : t)),
      result: undefined,
    }
  })
}

/** 评论文件时间戳：外壳跨进程轮询发现写入变化（同进程则走事件总线）。 */
export async function commentsStamp(
  id: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  try {
    const st = await fs.stat(commentsPath(id, env))
    return `${st.mtimeMs}-${st.size}`
  } catch {
    return ''
  }
}
