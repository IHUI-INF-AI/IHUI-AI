/**
 * Magpie Artifacts 评论接口与外壳事件流（2026-12-23 第 310 批）。
 *
 * - POST /a/<ref>/_api/comments：外壳令牌可 list/create/reply/resolve/delete；页面令牌只可 can，
 *   写操作返回 consent_required（由外壳代写，页面令牌永远不能直接改评论）。
 * - GET  /a/<ref>/_api/shell?t=：外壳令牌独占的 SSE，评论变化推 {comments:true}，发布推 {version:n}，
 *   制品删除时正常结束流；同进程走事件总线，跨进程每 2 秒比对 comments.json 时间戳与最新版本。
 */
import type { FastifyReply, FastifyRequest } from 'fastify'
import { promises as fs } from 'node:fs'
import {
  ensureIhuiStaticFontsStyleTag,
  IHUI_OFFLINE_FONT_BASE_URL,
} from '@ihui/shared/design/static-html-fonts'
import {
  CommentError,
  commentImageFile,
  commentsStamp,
  deleteCommentThread,
  editCommentThread,
  ensureLinkMirrorThread,
  getCommentThread,
  listCommentThreads,
  moveCommentThread,
  replyCommentThread,
  resolveCommentThread,
  saveCommentImage,
  setCommentThreadDraft,
  setCommentThreadRun,
  startCommentThread,
} from './relay-magpie-artifacts-comments.js'
import {
  artifactDraftChangedNames,
  artifactDraftFingerprint,
  artifactDraftLabel,
  publishArtifactDraft,
  readArtifactDraftSource,
  removeArtifactDraft,
} from './relay-magpie-artifacts-drafts.js'
import {
  commentAgentInfo,
  resolveSendAgent,
  sendThreadToAgent,
  stopThreadAgent,
} from './relay-magpie-artifacts-send.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import {
  ArtifactError,
  type ArtifactMeta,
  artifactData,
  artifactDataStats,
  artifactFolder,
  deleteArtifact,
  dumpArtifactDocs,
  openArtifactFile,
  readArtifactMeta,
  setArtifactMeta,
} from './relay-magpie-artifacts.js'
import {
  clearManagedArtifactStorage,
  duplicateManagedArtifact,
} from './relay-magpie-artifacts-manage.js'
import {
  ArtifactRuntimeError,
  listArtifactAssets,
  verifyArtifactPageToken,
  verifyArtifactShellToken,
} from './relay-magpie-artifacts-runtime.js'
import {
  createShareInviteLink,
  revokeShareInviteLink,
  setShareAccess,
  shareArtifactLatest,
  shareCommentsOn,
  sharedArtifact,
  unshareArtifact,
} from './relay-magpie-artifacts-share.js'
import { handleShareComments } from './relay-magpie-artifacts-share-comments.js'

const REF_RE = /^([a-z2-7]{26})(?:@(\d+))?$/

function loopback(request: FastifyRequest): boolean {
  const h = (request.hostname || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function agentName(agent: string | undefined): string {
  if (!agent) return ''
  if (agent === 'claude-cli' || agent === 'claude-code') return 'Claude Code'
  if (agent.startsWith('opencode')) return 'OpenCode'
  if (agent.startsWith('pi')) return 'Pi'
  if (agent === 'dsh-mcp-client' || agent.startsWith('dsh')) return 'DeepSeek Harness'
  if (agent === 'antigravity-client' || agent.startsWith('agy')) return 'Antigravity CLI'
  if (agent === 'codex') return 'Codex'
  return agent
}

function jsonReply(reply: FastifyReply, status: number, payload: unknown) {
  return reply
    .status(status)
    .header('Content-Type', 'application/json; charset=utf-8')
    .header('Cache-Control', 'no-store')
    .header('X-Content-Type-Options', 'nosniff')
    .send(JSON.stringify(payload))
}

function errorReply(reply: FastifyReply, e: unknown) {
  let status = 500
  let code = 'unavailable'
  let message = 'comments failed'
  if (e instanceof CommentError) {
    code = e.code
    message = e.message
    if (e.code === 'invalid') status = 400
    else if (e.code === 'not_found') status = 404
    else if (e.code === 'not_granted' || e.code === 'consent_required') status = 403
    else if (e.code === 'claude_unavailable') status = 400
    else if (e.code === 'upstream_error') status = 409
  } else if (e instanceof ArtifactRuntimeError) {
    status = e.status
    code = e.code
    message = e.message
  } else if (e instanceof ArtifactError) {
    code = e.code
    message = e.message
    if (e.code === 'not_found') status = 404
    else if (e.code === 'not_shared' || e.code === 'conflict') status = 409
    else if (
      e.code === 'invalid_argument' ||
      e.code === 'bad_request' ||
      e.code === 'bad_path' ||
      e.code === 'bad_data' ||
      e.code === 'bad_ref'
    )
      status = 400
  }
  return jsonReply(reply, status, { error: { code, message } })
}

function parseBody(request: FastifyRequest): Record<string, unknown> {
  const raw = Buffer.isBuffer(request.body)
    ? request.body
    : typeof request.body === 'string'
      ? Buffer.from(request.body, 'utf8')
      : Buffer.alloc(0)
  if (raw.length > 1 << 20) {
    throw new ArtifactRuntimeError('invalid_argument', 'a call is at most 1 MiB', 413)
  }
  try {
    const parsed = JSON.parse(raw.toString('utf8')) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object')
    }
    return parsed as Record<string, unknown>
  } catch {
    throw new ArtifactRuntimeError('invalid_argument', 'the call must be a JSON object', 400)
  }
}

async function resolveRole(
  refSeg: string,
  token: string,
  env: NodeJS.ProcessEnv,
): Promise<{
  id: string
  version: number
  role: 'shell' | 'page'
  composerOnly: boolean
  customAnchors: boolean
}> {
  const m = REF_RE.exec(refSeg)
  if (!m) throw new ArtifactRuntimeError('not_granted', 'no such artifact here', 404)
  const id = m[1]!
  if (await verifyArtifactShellToken(id, token, env)) {
    return {
      id,
      version: m[2] ? Number(m[2]) : 0,
      role: 'shell',
      composerOnly: false,
      customAnchors: false,
    }
  }
  if (await verifyArtifactPageToken(id, token, env)) {
    let meta
    try {
      meta = await readArtifactMeta(id, env)
    } catch {
      throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
    }
    const n = m[2] ? Number(m[2]) : (meta.versions[meta.versions.length - 1]?.n ?? 0)
    const version = meta.versions.find((v) => v.n === n)
    if (!version || !Object.prototype.hasOwnProperty.call(version.capabilities ?? {}, 'comments')) {
      throw new ArtifactRuntimeError(
        'not_granted',
        "this version of the page doesn't declare comments",
        403,
      )
    }
    const commentsCap = version.capabilities?.comments as Record<string, unknown> | undefined
    return {
      id,
      version: n,
      role: 'page',
      composerOnly: commentsCap?.composer_only === true,
      customAnchors: commentsCap?.customAnchors === true,
    }
  }
  throw new ArtifactRuntimeError('not_granted', "this isn't the artifact's own page", 403)
}

const SHELL_MAX_SOURCE_BYTES = 512 << 10
const SHELL_DIFF_CELL_LIMIT = 2_000_000

interface ShellDiffRow {
  k: string
  n?: number
  t?: string
  before?: number
  after?: number
}

function clipDiffLine(line: string): { t: string; before?: number; after?: number } {
  if (line.length <= 240) return { t: line }
  return { t: line.slice(0, 160), before: 0, after: line.length - 160 }
}

function diffRows(was: string, now: string): { ok: boolean; rows: ShellDiffRow[] } {
  const split = (s: string) => (s.length ? s.replace(/\n$/, '').split('\n') : [])
  const a = split(was)
  const b = split(now)
  const n = a.length
  const m = b.length
  if (n * m > SHELL_DIFF_CELL_LIMIT) return { ok: false, rows: [] }
  const dp: Int32Array[] = Array.from({ length: n + 1 }, () => new Int32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
    }
  }
  const ops: Array<{ k: string; t: string }> = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ k: ' ', t: a[i]! })
      i++
      j++
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      ops.push({ k: '-', t: a[i]! })
      i++
    } else {
      ops.push({ k: '+', t: b[j]! })
      j++
    }
  }
  while (i < n) ops.push({ k: '-', t: a[i++]! })
  while (j < m) ops.push({ k: '+', t: b[j++]! })
  const rows: ShellDiffRow[] = []
  for (let at = 0; at < ops.length;) {
    const op = ops[at]!
    if (op.k !== ' ') {
      rows.push({ k: op.k, ...clipDiffLine(op.t) })
      at++
      continue
    }
    let end = at
    while (end < ops.length && ops[end]!.k === ' ') end++
    const run = end - at
    if (run > 8) {
      for (let x = at; x < at + 2; x++) rows.push({ k: ' ', ...clipDiffLine(ops[x]!.t) })
      rows.push({ k: '…', n: run - 4 })
      for (let x = end - 2; x < end; x++) rows.push({ k: ' ', ...clipDiffLine(ops[x]!.t) })
    } else {
      for (let x = at; x < end; x++) rows.push({ k: ' ', ...clipDiffLine(ops[x]!.t) })
    }
    at = end
  }
  return { ok: true, rows }
}

async function readVersionSource(
  id: string,
  version: number,
  name: string,
): Promise<{ had: boolean; bin: boolean; text: string }> {
  try {
    const file = await openArtifactFile(id, version, name === 'index.html' ? undefined : name)
    if (file.size > SHELL_MAX_SOURCE_BYTES) return { had: true, bin: true, text: '' }
    const buf = await fs.readFile(file.absolutePath)
    if (buf.includes(0)) return { had: true, bin: true, text: '' }
    try {
      return {
        had: true,
        bin: false,
        text: new TextDecoder('utf-8', { fatal: true }).decode(buf),
      }
    } catch {
      return { had: true, bin: true, text: '' }
    }
  } catch (e) {
    if (e instanceof ArtifactError && e.code === 'not_found') {
      return { had: false, bin: false, text: '' }
    }
    throw e
  }
}

const ZIP_CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = ZIP_CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** 无压缩 store 形态 ZIP（复用 node:zlib 以外零依赖，解压工具均可直接打开）。 */
function buildStoreZip(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = []
  const centralParts: Buffer[] = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const crc = crc32(entry.data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt16LE(0, 10)
    local.writeUInt16LE(0, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(entry.data.length, 18)
    local.writeUInt32LE(entry.data.length, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    localParts.push(local, name, entry.data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt16LE(0, 12)
    central.writeUInt16LE(0, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(entry.data.length, 20)
    central.writeUInt32LE(entry.data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt16LE(0, 30)
    central.writeUInt16LE(0, 32)
    central.writeUInt16LE(0, 34)
    central.writeUInt16LE(0, 36)
    central.writeUInt32LE(0, 38)
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, name)
    offset += local.length + name.length + entry.data.length
  }
  const centralBuf = Buffer.concat(centralParts)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(0, 4)
  eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(centralBuf.length, 12)
  eocd.writeUInt32LE(offset, 16)
  eocd.writeUInt16LE(0, 20)
  return Buffer.concat([...localParts, centralBuf, eocd])
}

function withProjectFonts(data: Buffer): Buffer {
  return Buffer.from(
    ensureIhuiStaticFontsStyleTag(data.toString('utf8'), undefined, IHUI_OFFLINE_FONT_BASE_URL),
    'utf8',
  )
}

function safeExportName(title: string, ext: string): string {
  const slug = title
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return `${slug || 'artifact'}.${ext}`
}

const SHELL_MAX_EXPORT_BYTES = 64 << 20

async function shellShareState(id: string): Promise<Record<string, unknown>> {
  const share = await sharedArtifact(id)
  if (!share) return { shared: false, can: true, on: false }
  const on = shareCommentsOn(share)
  let host = ''
  try {
    host = new URL(share.url).host
  } catch {
    host = ''
  }
  return {
    shared: true,
    can: true,
    on,
    host,
    url: share.url,
    version: share.version,
    comments: on,
    access: share.access,
    defaultRole: share.defaultRole,
  }
}

async function shellShareLinks(id: string): Promise<Array<Record<string, unknown>>> {
  const share = await sharedArtifact(id)
  if (!share) return []
  return (share.links ?? []).map((link) => ({
    id: link.id,
    url: link.url,
    role: link.role,
    maxUses: link.maxUses,
    uses: link.uses,
    exp: link.exp,
  }))
}

async function shellShareRequests(id: string): Promise<Array<Record<string, unknown>>> {
  const share = await sharedArtifact(id)
  if (!share) return []
  return (share.requests ?? []).map((request) => ({
    id: request.id,
    name: request.name,
    note: request.note ?? '',
    status: request.status,
    created: request.created,
  }))
}

async function shellShareAcl(id: string): Promise<Array<Record<string, unknown>>> {
  const share = await sharedArtifact(id)
  if (!share) return []
  return (share.acl ?? []).map((entry) => ({
    subject: entry.subject,
    label: entry.label || entry.subject,
    role: entry.role,
    created: entry.created,
  }))
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function isoOf(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? new Date(value).toISOString() : ''
}

/** 分享链接访客线程转为查看器评论线程形状；只读映射，不写本地 comments.json。 */
function shellLinkThreads(raw: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) return []
  const out: Array<Record<string, unknown>> = []
  for (const item of raw) {
    const t = recordOf(item)
    const tid = str(t.id)
    if (!tid) continue
    const comments: Array<Record<string, unknown>> = []
    for (const rawComment of Array.isArray(t.comments) ? t.comments : []) {
      const c = recordOf(rawComment)
      const cid = str(c.id)
      const text = str(c.text)
      if (!cid || !text) continue
      const owner = str(c.authorId) === 'owner'
      const comment: Record<string, unknown> = {
        id: cid,
        author: owner ? 'owner' : str(c.authorName) || 'Visitor',
        text,
        at: isoOf(c.at),
      }
      if (!owner) comment.guest = true
      comments.push(comment)
    }
    const thread: Record<string, unknown> = {
      id: tid,
      version: typeof t.version === 'number' && t.version > 0 ? t.version : 1,
      author: str(t.authorId) === 'owner' ? 'owner' : str(t.authorName) || 'Visitor',
      created: isoOf(t.created),
      comments,
      link: true,
    }
    if (t.resolved === true) thread.resolved = true
    const label = str(t.label)
    if (label) thread.label = label
    const quote = str(t.quote)
    if (quote) thread.quote = quote
    const anchor = recordOf(t.anchor)
    if (typeof anchor.x === 'number' && typeof anchor.y === 'number') {
      const mapped: Record<string, unknown> = { x: anchor.x, y: anchor.y }
      if (typeof anchor.path === 'string' && anchor.path) mapped.path = anchor.path
      if (typeof anchor.w === 'number') mapped.w = anchor.w
      if (typeof anchor.h === 'number') mapped.h = anchor.h
      thread.anchor = mapped
    }
    out.push(thread)
  }
  return out
}

/** 上游 visitorAgent 提案：访客线程可交给哪个本机代理改页；不可用时带 why。 */
function shellVisitorAgent(meta: ArtifactMeta): Record<string, unknown> {
  const info = commentAgentInfo(meta)
  const name = info.name || 'Claude'
  const id = info.id || 'claude'
  if (info.can === 'available') return { id, name, can: true }
  return { id, name, can: false, why: 'model' }
}

/** 分享评论快照 → 本地镜像线程输入（只带可见评论快照，不复制 run/draft）。 */
function shellLinkMirrorInput(raw: Record<string, unknown>): {
  version: number
  author: string
  created: string
  anchor?: { x: number; y: number; path?: string; w?: number; h?: number }
  label?: string
  quote?: string
  comments: Array<{ id: string; author: string; guest?: boolean; text: string; at: string }>
} {
  const anchor = recordOf(raw.anchor)
  const mappedAnchor =
    typeof anchor.x === 'number' && typeof anchor.y === 'number'
      ? {
          x: anchor.x,
          y: anchor.y,
          ...(typeof anchor.path === 'string' && anchor.path ? { path: anchor.path } : {}),
          ...(typeof anchor.w === 'number' ? { w: anchor.w } : {}),
          ...(typeof anchor.h === 'number' ? { h: anchor.h } : {}),
        }
      : undefined
  const comments = (Array.isArray(raw.comments) ? raw.comments : [])
    .map(recordOf)
    .map((c) => {
      const owner = str(c.authorId) === 'owner'
      const id = str(c.id)
      const text = str(c.text)
      return id && text
        ? {
            id,
            author: owner ? 'owner' : str(c.authorName) || 'Visitor',
            ...(owner ? {} : { guest: true }),
            text,
            at: isoOf(c.at),
          }
        : null
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)
  return {
    version: typeof raw.version === 'number' && raw.version > 0 ? raw.version : 1,
    author: str(raw.authorId) === 'owner' ? 'owner' : str(raw.authorName) || 'Visitor',
    created: isoOf(raw.created),
    ...(mappedAnchor ? { anchor: mappedAnchor } : {}),
    ...(str(raw.label) ? { label: str(raw.label) } : {}),
    ...(str(raw.quote) ? { quote: str(raw.quote) } : {}),
    comments,
  }
}

function shellShareViewer(
  share: NonNullable<Awaited<ReturnType<typeof sharedArtifact>>>,
  artifactVersion: number,
) {
  return {
    id: 'owner',
    name: 'Owner',
    owner: true,
    role: 'owner',
    version: share.version,
    artifactVersion,
    on: shareCommentsOn(share),
  }
}

async function shellLinkCommentOp(
  id: string,
  artifactVersion: number,
  body: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const share = await sharedArtifact(id)
  if (!share) throw new ArtifactRuntimeError('not_shared', "it isn't shared", 409)
  const out = await handleShareComments(share, shellShareViewer(share, artifactVersion), body, {
    ip: 'owner',
  })
  return recordOf(out)
}

export async function handleArtifactComments(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
): Promise<unknown> {
  try {
    if (!loopback(request)) {
      throw new ArtifactRuntimeError(
        'revoked',
        'artifact comments are reached from this computer only',
        403,
      )
    }
    const body = parseBody(request)
    const resolved = await resolveRole(refSeg, str(body.t), process.env)
    const op = str(body.op)
    if (resolved.role === 'page') {
      if (resolved.composerOnly) {
        throw new ArtifactRuntimeError(
          'not_granted',
          'the page declares comments as composer_only: it opens the composer, and writes nothing',
          403,
        )
      }
      if (op === 'stop') {
        if (!resolved.customAnchors || body.page !== true) {
          throw new ArtifactRuntimeError(
            'not_granted',
            "this version of the page doesn't declare {comments: {customAnchors: true}}",
            403,
          )
        }
      } else if (op !== 'can') {
        if (
          op === 'create' ||
          op === 'reply' ||
          op === 'resolve' ||
          op === 'delete' ||
          op === 'edit' ||
          op === 'anchor'
        ) {
          throw new CommentError(
            'consent_required',
            "a page's comments are written through magpie's viewer, which asks the viewer first",
          )
        }
        throw new ArtifactRuntimeError(
          'not_granted',
          'a page writes comments; the shell lists them',
          403,
        )
      }
    }
    const meta = await readArtifactMeta(resolved.id)
    const latest = meta.versions[meta.versions.length - 1]?.n ?? 0
    if (op === 'can') {
      return jsonReply(reply, 200, { can: commentAgentInfo(meta).can, role: resolved.role })
    }
    if (op === 'list') {
      const allLocal = await listCommentThreads(resolved.id)
      const threads = allLocal.filter((t) => !t.linkMirror)
      let linkThreads: Array<Record<string, unknown>> = []
      const share = await sharedArtifact(resolved.id)
      if (share && shareCommentsOn(share)) {
        try {
          const listed = await handleShareComments(
            share,
            shellShareViewer(share, resolved.version || latest),
            { op: 'list' },
            { ip: 'owner' },
          )
          linkThreads = shellLinkThreads(listed.threads).map((t) => {
            const mirror = allLocal.find((x) => x.linkMirror && x.id === str(t.id))
            if (!mirror) return t
            if (mirror.run) t.run = mirror.run
            if (mirror.draft) t.draft = mirror.draft
            return t
          })
        } catch {
          linkThreads = []
        }
      }
      const versionCaps = meta.versions.find(
        (v) => v.n === (resolved.version || latest),
      )?.capabilities
      const commentsCap = versionCaps?.comments as Record<string, unknown> | undefined
      return jsonReply(reply, 200, {
        threads,
        linkThreads,
        version: latest,
        versions: meta.versions
          .slice()
          .reverse()
          .map((v) => ({
            n: v.n,
            at: v.time,
            label: v.label ?? '',
            agent: v.agent ?? '',
            agentName: agentName(v.agent),
          })),
        agent: commentAgentInfo(meta),
        visitorAgent: shellVisitorAgent(meta),
        me: 'owner',
        customAnchors: commentsCap?.customAnchors === true,
      })
    }
    if (op === 'create') {
      const wantsSend = body.send === true || body.sent === true
      let target: ReturnType<typeof resolveSendAgent> | undefined
      if (wantsSend) target = resolveSendAgent(meta, str(body.agent) || undefined)
      const thread = await startCommentThread(resolved.id, {
        anchor: body.anchor,
        label: body.label,
        detail: body.detail,
        quote: body.quote,
        version: body.version ?? resolved.version,
        author: 'owner',
        text: body.text,
        images: body.images,
        sent: body.send === true,
      })
      let run: string | undefined
      if (target) run = await sendThreadToAgent(resolved.id, thread.id, target)
      return jsonReply(reply, 200, {
        thread,
        threadId: thread.id,
        commentId: thread.comments[0]?.id,
        ...(run ? { run } : {}),
      })
    }
    if (op === 'reply') {
      const tid = str(body.tid) || str(body.thread)
      if (body.link === true) {
        if (!tid) throw new ArtifactRuntimeError('invalid_argument', 'tid is required', 400)
        const out = await shellLinkCommentOp(resolved.id, resolved.version || latest, {
          op: 'reply',
          thread: tid,
          text: body.text,
        })
        return jsonReply(reply, 200, {
          ...out,
          threadId: tid,
          commentId: str(recordOf(out.reply).id),
        })
      }
      const wantsSend = body.send === true || body.sent === true
      let target: ReturnType<typeof resolveSendAgent> | undefined
      if (wantsSend) {
        const thread = await getCommentThread(resolved.id, tid)
        target = resolveSendAgent(meta, str(body.agent) || undefined, thread)
      }
      const out = await replyCommentThread(resolved.id, tid, {
        author: 'owner',
        text: body.text,
        images: body.images,
        sent: body.send === true,
      })
      let run: string | undefined
      if (target) run = await sendThreadToAgent(resolved.id, tid, target)
      return jsonReply(reply, 200, {
        ...out,
        threadId: tid,
        commentId: out.comment.id,
        ...(run ? { run } : {}),
      })
    }
    if (op === 'resolve') {
      const tid = str(body.tid) || str(body.thread)
      if (body.link === true) {
        if (!tid) throw new ArtifactRuntimeError('invalid_argument', 'tid is required', 400)
        await shellLinkCommentOp(resolved.id, resolved.version || latest, {
          op: 'resolve',
          thread: tid,
          resolved: body.resolved !== false,
        })
        return jsonReply(reply, 200, { ok: true })
      }
      const thread = await resolveCommentThread(
        resolved.id,
        str(body.tid) || str(body.thread),
        body.resolved !== false,
      )
      return jsonReply(reply, 200, { thread })
    }
    if (op === 'anchor') {
      const tid = str(body.tid) || str(body.thread)
      const thread = await getCommentThread(resolved.id, tid)
      const patch =
        body.anchor && typeof body.anchor === 'object'
          ? body.anchor
          : { ...(thread.anchor ?? {}), x: body.x, y: body.y }
      const moved = await moveCommentThread(resolved.id, tid, patch)
      return jsonReply(reply, 200, { thread: moved })
    }
    if (op === 'edit') {
      const tid = str(body.tid) || str(body.thread)
      const comment = await editCommentThread(resolved.id, tid, str(body.cid), body.text)
      return jsonReply(reply, 200, { comment })
    }
    if (op === 'delete') {
      const tid = str(body.tid) || str(body.thread)
      if (body.link === true) {
        if (!tid) throw new ArtifactRuntimeError('invalid_argument', 'tid is required', 400)
        await shellLinkCommentOp(resolved.id, resolved.version || latest, {
          op: 'delete',
          thread: tid,
        })
        return jsonReply(reply, 200, { ok: true })
      }
      if (resolved.role === 'shell' && !tid && !str(body.cid)) {
        await deleteArtifact(resolved.id)
        return jsonReply(reply, 200, { deleted: true })
      }
      await stopThreadAgent(resolved.id, tid)
      await deleteCommentThread(resolved.id, tid, str(body.cid) || undefined)
      return jsonReply(reply, 200, { ok: true })
    }
    if (op === 'stop') {
      await stopThreadAgent(resolved.id, str(body.tid) || str(body.thread))
      return jsonReply(reply, 200, { ok: true })
    }
    if (op === 'send') {
      const tid = str(body.tid) || str(body.thread)
      if (body.link === true) {
        const share = await sharedArtifact(resolved.id)
        if (!share || !shareCommentsOn(share)) {
          throw new ArtifactRuntimeError('not_shared', "it isn't shared", 409)
        }
        const listed = await handleShareComments(
          share,
          shellShareViewer(share, resolved.version || latest),
          { op: 'list' },
          { ip: 'owner' },
        )
        const raw = (Array.isArray(listed.threads) ? listed.threads : [])
          .map(recordOf)
          .find((x) => str(x.id) === tid)
        if (!raw) throw new ArtifactRuntimeError('not_found', 'no such thread', 404)
        const wanted = Array.isArray(body.comments)
          ? body.comments.map((v) => str(v)).filter(Boolean)
          : []
        const input = shellLinkMirrorInput(raw)
        if (wanted.length) {
          input.comments = input.comments.filter((c) => wanted.includes(c.id))
        }
        await ensureLinkMirrorThread(resolved.id, tid, input, process.env)
        const thread = await getCommentThread(resolved.id, tid)
        const target = resolveSendAgent(meta, str(body.agent) || undefined, thread)
        const state = await sendThreadToAgent(resolved.id, tid, target)
        return jsonReply(reply, 200, { ok: true, agent: target, state })
      }
      const thread = await getCommentThread(resolved.id, tid)
      const target = resolveSendAgent(meta, str(body.agent) || undefined, thread)
      const state = await sendThreadToAgent(resolved.id, tid, target)
      return jsonReply(reply, 200, { ok: true, agent: target, state })
    }
    if (op === 'source') {
      const want = Number(body.version) > 0 ? Number(body.version) : resolved.version || latest
      const v = meta.versions.find((x) => x.n === want)
      if (!v) throw new ArtifactRuntimeError('not_found', 'no such version', 404)
      const paths = ['index.html', ...(v.files ?? []).map((f) => f.path).sort()]
      const files: Array<{
        path: string
        size: number
        binary?: boolean
        truncated?: boolean
        content?: string
      }> = []
      for (const path of paths) {
        try {
          const file = await openArtifactFile(
            resolved.id,
            v.n,
            path === 'index.html' ? undefined : path,
          )
          if (file.size > SHELL_MAX_SOURCE_BYTES) {
            files.push({ path, size: file.size, truncated: true })
            continue
          }
          const buf = await fs.readFile(file.absolutePath)
          if (buf.includes(0)) {
            files.push({ path, size: buf.length, binary: true })
            continue
          }
          try {
            const content = new TextDecoder('utf-8', { fatal: true }).decode(buf)
            files.push({ path, size: buf.length, content })
          } catch {
            files.push({ path, size: buf.length, binary: true })
          }
        } catch (e) {
          if (e instanceof ArtifactError && e.code === 'not_found') continue
          throw e
        }
      }
      return jsonReply(reply, 200, { version: v.n, files })
    }
    if (op === 'export') {
      const want = Number(body.version) > 0 ? Number(body.version) : resolved.version || latest
      const v = meta.versions.find((x) => x.n === want)
      if (!v) throw new ArtifactRuntimeError('not_found', 'no such version', 404)
      const formatRaw = str(body.format).trim().toLowerCase()
      const format = formatRaw || 'html'
      if (format !== 'html' && format !== 'zip') {
        throw new ArtifactRuntimeError(
          'invalid_argument',
          `unknown export format ${JSON.stringify(formatRaw)}`,
          400,
        )
      }
      if (format === 'html') {
        const file = await openArtifactFile(resolved.id, v.n)
        const raw = await fs.readFile(file.absolutePath)
        if (raw.length > SHELL_MAX_EXPORT_BYTES) {
          throw new ArtifactRuntimeError('too_large', 'the export is over 64 MiB', 413)
        }
        const data = withProjectFonts(raw)
        if (data.length > SHELL_MAX_EXPORT_BYTES) {
          throw new ArtifactRuntimeError('too_large', 'the export is over 64 MiB', 413)
        }
        const filename = safeExportName(meta.title, 'html')
        return reply
          .status(200)
          .header('Content-Type', 'application/octet-stream')
          .header('Content-Disposition', `attachment; filename="${filename}"`)
          .header('X-Magpie-Filename', filename)
          .header('Cache-Control', 'no-store')
          .header('X-Content-Type-Options', 'nosniff')
          .send(data)
      }
      const names = ['index.html', ...(v.files ?? []).map((f) => f.path).sort()]
      const entries: Array<{ name: string; data: Buffer }> = []
      let total = 0
      for (const name of names) {
        try {
          const file = await openArtifactFile(
            resolved.id,
            v.n,
            name === 'index.html' ? undefined : name,
          )
          const raw = await fs.readFile(file.absolutePath)
          const data = name === 'index.html' ? withProjectFonts(raw) : raw
          total += data.length
          if (total > SHELL_MAX_EXPORT_BYTES) {
            throw new ArtifactRuntimeError('too_large', 'the export is over 64 MiB', 413)
          }
          entries.push({ name, data })
        } catch (e) {
          if (e instanceof ArtifactError && e.code === 'not_found') continue
          throw e
        }
      }
      const zip = buildStoreZip(entries)
      const filename = safeExportName(meta.title, 'zip')
      return reply
        .status(200)
        .header('Content-Type', 'application/zip')
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .header('X-Magpie-Filename', filename)
        .header('Cache-Control', 'no-store')
        .header('X-Content-Type-Options', 'nosniff')
        .send(zip)
    }
    if (op === 'meta') {
      const patch: {
        title?: string
        description?: string
        pinned?: boolean
        folder?: string
        archived?: boolean
      } = {}
      if (typeof body.title === 'string') patch.title = body.title
      if (typeof body.description === 'string') patch.description = body.description
      if (typeof body.pinned === 'boolean') patch.pinned = body.pinned
      if (typeof body.folder === 'string') patch.folder = body.folder
      if (typeof body.archived === 'boolean') patch.archived = body.archived
      const updated =
        Object.keys(patch).length > 0 ? await setArtifactMeta(resolved.id, patch) : meta
      return jsonReply(reply, 200, {
        title: updated.title,
        description: updated.description ?? '',
        pinned: updated.pinned === true,
        icon: updated.icon ?? '',
        folder: updated.folder ?? '',
        archived: updated.archived === true,
      })
    }
    if (op === 'duplicate') {
      const dup = await duplicateManagedArtifact(resolved.id)
      return jsonReply(reply, 200, {
        id: dup.id,
        title: dup.title,
        url: `/a/${dup.id}/`,
      })
    }
    if (op === 'stats') {
      const [db, assets] = await Promise.all([
        artifactDataStats(resolved.id),
        listArtifactAssets(resolved.id),
      ])
      let files = 0
      let fileBytes = 0
      for (const v of meta.versions) {
        files += 1 + (v.files?.length ?? 0)
        for (const f of v.files ?? []) fileBytes += f.size ?? 0
      }
      return jsonReply(reply, 200, {
        title: meta.title,
        folder: meta.folder ?? '',
        pinned: meta.pinned === true,
        archived: meta.archived === true,
        versions: meta.versions.length,
        stats: {
          files,
          file_bytes: fileBytes,
          db_docs: db.docs,
          db_bytes: db.bytes,
          assets: assets.usage.count,
          asset_bytes: assets.usage.bytes,
        },
      })
    }
    if (op === 'clear') {
      const what = str(body.what).trim().toLowerCase()
      if (what !== 'db' && what !== 'assets') {
        throw new ArtifactRuntimeError('invalid_argument', 'what must be db or assets', 400)
      }
      const out = await clearManagedArtifactStorage(resolved.id, what)
      return jsonReply(reply, 200, {
        cleared: out.cleared,
        stats: {
          db_docs: out.stats.dbDocs,
          db_bytes: out.stats.dbBytes,
          assets: out.stats.assetFiles,
          asset_bytes: out.stats.assetBytes,
        },
      })
    }
    if (op === 'share') {
      await shareArtifactLatest(resolved.id, process.env)
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'access') {
      const patch: { access?: string; defaultRole?: string } = {}
      if (typeof body.access === 'string') patch.access = body.access
      if (typeof body.defaultRole === 'string') patch.defaultRole = body.defaultRole
      if (Object.keys(patch).length === 0) {
        throw new ArtifactRuntimeError('invalid_argument', 'access or defaultRole is required', 400)
      }
      await setShareAccess(resolved.id, patch)
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'links') {
      return jsonReply(reply, 200, { links: await shellShareLinks(resolved.id) })
    }
    if (op === 'link-create') {
      const opts: { role?: string; maxUses?: number; ttlHours?: number } = {}
      if (typeof body.role === 'string') opts.role = body.role
      if (body.maxUses !== undefined) opts.maxUses = Number(body.maxUses)
      if (body.ttlHours !== undefined) opts.ttlHours = Number(body.ttlHours)
      const link = await createShareInviteLink(resolved.id, opts)
      return jsonReply(reply, 200, {
        link: {
          id: link.id,
          url: link.url,
          role: link.role,
          maxUses: link.maxUses,
          uses: link.uses,
          exp: link.exp,
        },
        links: await shellShareLinks(resolved.id),
      })
    }
    if (op === 'link-revoke') {
      const out = await revokeShareInviteLink(resolved.id, str(body.linkId))
      return jsonReply(reply, 200, {
        revoked: out.revoked,
        links: await shellShareLinks(resolved.id),
      })
    }
    if (op === 'requests') {
      return jsonReply(reply, 200, { requests: await shellShareRequests(resolved.id) })
    }
    if (op === 'request-decide') {
      const requestId = str(body.requestId)
      const decision = str(body.decision)
      if (!requestId) {
        throw new ArtifactRuntimeError('invalid_argument', 'requestId is required', 400)
      }
      if (decision !== 'approve' && decision !== 'deny') {
        throw new ArtifactRuntimeError('invalid_argument', 'decision must be approve or deny', 400)
      }
      const patch: {
        decideRequestId: string
        decision: string
        inviteRole?: string
      } = { decideRequestId: requestId, decision }
      if (typeof body.role === 'string') patch.inviteRole = body.role
      await setShareAccess(resolved.id, patch)
      return jsonReply(reply, 200, {
        requests: await shellShareRequests(resolved.id),
      })
    }
    if (op === 'acl') {
      return jsonReply(reply, 200, { acl: await shellShareAcl(resolved.id) })
    }
    if (op === 'acl-update') {
      const subject = str(body.subject).trim()
      if (!subject) {
        throw new ArtifactRuntimeError('invalid_argument', 'subject is required', 400)
      }
      const patch: {
        remove?: string
        inviteEmail?: string
        inviteVisitor?: string
        inviteRole?: string
      } = {}
      if (body.remove === true) {
        patch.remove = subject
      } else {
        const role = str(body.role).trim()
        if (!role) {
          throw new ArtifactRuntimeError('invalid_argument', 'role is required', 400)
        }
        if (subject.includes('@')) patch.inviteEmail = subject
        else patch.inviteVisitor = subject
        patch.inviteRole = role
      }
      await setShareAccess(resolved.id, patch)
      return jsonReply(reply, 200, { acl: await shellShareAcl(resolved.id) })
    }
    if (op === 'invite') {
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'invite-on') {
      const existing = await sharedArtifact(resolved.id)
      if (!existing) {
        await shareArtifactLatest(resolved.id, process.env, undefined, { comments: true })
      } else {
        await setShareAccess(resolved.id, { comments: true })
      }
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'invite-off') {
      await setShareAccess(resolved.id, { comments: false })
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'link-update') {
      if (!(await sharedArtifact(resolved.id))) {
        throw new ArtifactError('not_shared', "it isn't shared")
      }
      const want = Number(body.version)
      await shareArtifactLatest(
        resolved.id,
        process.env,
        undefined,
        want > 0 ? { version: want } : {},
      )
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'unshare') {
      await unshareArtifact(resolved.id)
      return jsonReply(reply, 200, await shellShareState(resolved.id))
    }
    if (op === 'changes') {
      const tid = str(body.tid) || str(body.thread)
      const thread = await getCommentThread(resolved.id, tid)
      const draft = thread.draft
      if (!draft) {
        throw new ArtifactRuntimeError('not_found', 'this thread has no draft to look at', 404)
      }
      const latestN = meta.versions[meta.versions.length - 1]?.n ?? 0
      if (latestN !== draft.baseVersion) {
        throw new ArtifactRuntimeError(
          'changed',
          'The page has changed since, and this no longer fits it.',
          409,
        )
      }
      let names: string[]
      let sum: string
      try {
        names = await artifactDraftChangedNames(resolved.id, tid, draft.baseVersion)
        sum = await artifactDraftFingerprint(resolved.id, tid, draft.baseVersion)
      } catch (e) {
        if (e instanceof ArtifactError && e.code === 'not_found') {
          throw new ArtifactRuntimeError('changed', 'The page has changed. Look again.', 409)
        }
        throw e
      }
      const files: Array<{ name: string; much?: boolean; rows?: ShellDiffRow[] }> = []
      for (const name of names) {
        const oldSrc = await readVersionSource(resolved.id, draft.baseVersion, name)
        const newSrc = await readArtifactDraftSource(resolved.id, tid, name, SHELL_MAX_SOURCE_BYTES)
        if (oldSrc.bin || newSrc.bin) {
          files.push({ name, much: true })
          continue
        }
        const diff = diffRows(oldSrc.text, newSrc.text)
        if (diff.ok && diff.rows.length === 0 && oldSrc.had === newSrc.had) continue
        if (diff.ok) files.push({ name, ...(diff.rows.length ? { rows: diff.rows } : {}) })
        else files.push({ name, much: true })
      }
      return jsonReply(reply, 200, { files, sum })
    }
    if (op === 'use' || op === 'discard') {
      const tid = str(body.tid) || str(body.thread)
      const thread = await getCommentThread(resolved.id, tid)
      const draft = thread.draft
      if (!draft) {
        throw new ArtifactRuntimeError('not_found', 'this thread has no draft', 404)
      }
      const wantSum = str(body.sum)
      let curSum = ''
      try {
        curSum = await artifactDraftFingerprint(resolved.id, tid, draft.baseVersion)
      } catch {
        throw new ArtifactRuntimeError('changed', 'The page has changed. Look again.', 409)
      }
      if (wantSum && wantSum !== curSum) {
        throw new ArtifactRuntimeError('changed', 'The page has changed. Look again.', 409)
      }
      if (op === 'discard') {
        await removeArtifactDraft(resolved.id, tid)
        await setCommentThreadDraft(resolved.id, tid, undefined)
        return jsonReply(reply, 200, { ok: true })
      }
      const latestN = meta.versions[meta.versions.length - 1]?.n ?? 0
      if (latestN !== draft.baseVersion) {
        throw new ArtifactRuntimeError(
          'changed',
          'The page has changed since, and this no longer fits it.',
          409,
        )
      }
      let names: string[]
      try {
        names = await artifactDraftChangedNames(resolved.id, tid, draft.baseVersion)
      } catch {
        throw new ArtifactRuntimeError('changed', 'The page has changed. Look again.', 409)
      }
      if (!names.length) {
        await removeArtifactDraft(resolved.id, tid)
        await setCommentThreadDraft(resolved.id, tid, undefined)
        return jsonReply(reply, 200, { ok: true, unchanged: true })
      }
      let published: { version: { n: number } }
      try {
        published = await publishArtifactDraft(resolved.id, tid, {
          baseVersion: draft.baseVersion,
          agent: draft.agent,
          label: artifactDraftLabel(thread),
        })
      } catch (e) {
        if (e instanceof ArtifactError && (e.code === 'conflict' || e.code === 'not_found')) {
          throw new ArtifactRuntimeError('changed', 'The page has changed. Look again.', 409)
        }
        throw e
      }
      await removeArtifactDraft(resolved.id, tid)
      await setCommentThreadDraft(resolved.id, tid, undefined)
      await setCommentThreadRun(resolved.id, tid, {
        agent: draft.agent,
        state: 'done',
        at: new Date().toISOString(),
        version: published.version.n,
      }).catch(() => {})
      return jsonReply(reply, 200, { ok: true, version: published.version.n })
    }
    if (op === 'diff') {
      const latestV = meta.versions[meta.versions.length - 1]?.n ?? 0
      const wantTo = Number(body.version) > 0 ? Number(body.version) : resolved.version || latestV
      const toV = meta.versions.find((v) => v.n === wantTo)
      if (!toV) throw new ArtifactRuntimeError('not_found', 'no such version', 404)
      let fromN = Number(body.compareVersion) > 0 ? Number(body.compareVersion) : 0
      if (!fromN) {
        const lower = meta.versions.filter((v) => v.n < toV.n).sort((a, b) => b.n - a.n)
        fromN = lower[0]?.n ?? toV.n
      }
      const fromV = meta.versions.find((v) => v.n === fromN)
      if (!fromV) throw new ArtifactRuntimeError('not_found', 'no such compare version', 404)
      const nameSet = new Set<string>(['index.html'])
      for (const f of fromV.files ?? []) nameSet.add(f.path)
      for (const f of toV.files ?? []) nameSet.add(f.path)
      const others = [...nameSet].filter((n) => n !== 'index.html').sort()
      const outFiles: Array<{
        name: string
        status: string
        much?: boolean
        rows?: ShellDiffRow[]
      }> = []
      for (const name of ['index.html', ...others]) {
        const oldSrc = await readVersionSource(resolved.id, fromV.n, name)
        const newSrc = await readVersionSource(resolved.id, toV.n, name)
        if (!oldSrc.had && !newSrc.had) continue
        const status = !oldSrc.had ? 'added' : !newSrc.had ? 'removed' : 'modified'
        if (oldSrc.bin || newSrc.bin) {
          outFiles.push({ name, status, much: true })
          continue
        }
        if (oldSrc.text === newSrc.text && oldSrc.had === newSrc.had) continue
        const diff = diffRows(oldSrc.text, newSrc.text)
        if (diff.ok && diff.rows.length === 0 && oldSrc.had === newSrc.had) continue
        outFiles.push(
          diff.ok
            ? { name, status, ...(diff.rows.length ? { rows: diff.rows } : {}) }
            : { name, status, much: true },
        )
      }
      return jsonReply(reply, 200, {
        fromVersion: fromV.n,
        toVersion: toV.n,
        files: outFiles,
      })
    }
    if (op === 'db_browse') {
      const all = await dumpArtifactDocs(resolved.id)
      const q = str(body.q).trim().toLowerCase()
      const filtered = all.filter((d) => !q || d.path.toLowerCase().includes(q))
      return jsonReply(reply, 200, {
        total: filtered.length,
        docs: filtered.slice(0, 500),
      })
    }
    if (op === 'db_put') {
      const path = str(body.path).trim()
      const data = body.data
      if (!path || !data || typeof data !== 'object' || Array.isArray(data)) {
        throw new ArtifactRuntimeError(
          'invalid_argument',
          'path and JSON object data are required',
          400,
        )
      }
      const out = await artifactData(
        resolved.id,
        'set',
        { path, data: data as Record<string, unknown> },
        process.env,
        {
          skipCapabilityCheck: true,
          folder: artifactFolder(resolved.id),
          channel: resolved.id,
        },
      )
      const rev = (out as { rev?: number } | undefined)?.rev
      return jsonReply(reply, 200, { ok: true, path, ...(rev !== undefined ? { rev } : {}) })
    }
    if (op === 'db_delete') {
      const path = str(body.path).trim()
      if (!path) {
        throw new ArtifactRuntimeError('invalid_argument', 'path is required', 400)
      }
      const out = await artifactData(resolved.id, 'delete', { path }, process.env, {
        skipCapabilityCheck: true,
        folder: artifactFolder(resolved.id),
        channel: resolved.id,
      })
      const rev = (out as { rev?: number } | undefined)?.rev
      return jsonReply(reply, 200, { ok: true, path, ...(rev !== undefined ? { rev } : {}) })
    }
    throw new ArtifactRuntimeError(
      'invalid_request',
      `${JSON.stringify(op)} isn't a comments op`,
      400,
    )
  } catch (e) {
    return errorReply(reply, e)
  }
}

/** POST /a/<ref>/comment-image：外壳用自身令牌上传评论图片（原始二进制，≤5 MiB）。 */
export async function handleArtifactCommentImageUpload(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactRuntimeError(
        'revoked',
        'artifact comments are reached from this computer only',
        403,
      )
    }
    const m = REF_RE.exec(refSeg)
    if (!m) throw new ArtifactRuntimeError('not_granted', 'no such artifact here', 404)
    const id = m[1]!
    const token = str(request.headers['x-magpie-token'])
    if (!(await verifyArtifactShellToken(id, token))) {
      throw new ArtifactRuntimeError('not_granted', "this isn't the artifact's shell token", 403)
    }
    if (!Buffer.isBuffer(request.body)) {
      throw new CommentError('invalid', 'a comment image is binary')
    }
    const imgId = await saveCommentImage(id, request.body, str(request.headers['content-type']))
    return jsonReply(reply, 200, { id: imgId })
  } catch (e) {
    return errorReply(reply, e)
  }
}

/** GET /a/<ref>/comment-image/<imgId>?t=：外壳令牌读取评论图片。 */
export async function handleArtifactCommentImageGet(
  request: FastifyRequest,
  reply: FastifyReply,
  refSeg: string,
  imgId: string,
) {
  try {
    if (!loopback(request)) {
      throw new ArtifactRuntimeError(
        'revoked',
        'artifact comments are reached from this computer only',
        403,
      )
    }
    const m = REF_RE.exec(refSeg)
    if (!m) throw new ArtifactRuntimeError('not_granted', 'no such artifact here', 404)
    const id = m[1]!
    const query = request.query as { t?: string }
    if (!(await verifyArtifactShellToken(id, str(query.t)))) {
      throw new ArtifactRuntimeError('not_granted', "this isn't the artifact's shell token", 403)
    }
    const file = await commentImageFile(id, imgId)
    let data: Buffer
    try {
      data = await fs.readFile(file.path)
    } catch {
      throw new CommentError('not_found', 'no such image')
    }
    return reply
      .status(200)
      .header('Content-Type', file.contentType)
      .header('Content-Length', String(data.length))
      .header('Cache-Control', 'no-store')
      .header('X-Content-Type-Options', 'nosniff')
      .send(data)
  } catch (e) {
    return errorReply(reply, e)
  }
}

export async function serveArtifactShellEvents(request: FastifyRequest, reply: FastifyReply) {
  try {
    if (!loopback(request)) {
      throw new ArtifactRuntimeError(
        'revoked',
        'artifact shell is reached from this computer only',
        403,
      )
    }
    const params = request.params as { ref?: string }
    const refSeg = params.ref ?? ''
    const query = request.query as { t?: string }
    const m = REF_RE.exec(refSeg)
    if (!m) throw new ArtifactRuntimeError('not_granted', 'no such artifact here', 404)
    const id = m[1]!
    if (!(await verifyArtifactShellToken(id, str(query.t)))) {
      throw new ArtifactRuntimeError('not_granted', "this isn't the artifact's shell token", 403)
    }
    let latest = 0
    try {
      const meta = await readArtifactMeta(id)
      latest = meta.versions[meta.versions.length - 1]?.n ?? 0
    } catch {
      throw new ArtifactRuntimeError('revoked', 'the artifact is gone', 404)
    }

    reply.hijack()
    const raw = reply.raw
    raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    })
    raw.write(': connected\n\n')

    let closed = false
    const send = (event: unknown) => {
      if (closed) return
      try {
        raw.write(`data: ${JSON.stringify(event)}\n\n`)
      } catch {
        closed = true
      }
    }
    const unsubscribe = subscribeArtifactEvents(id, (event) => {
      if (event.version !== undefined) {
        if (event.version > latest) latest = event.version
        send({ version: event.version })
        return
      }
      if (event.comments) {
        send({ comments: true })
        return
      }
      if (event.deleted) {
        closed = true
        try {
          raw.end()
        } catch {
          // 连接已断开
        }
      }
    })
    let shareChannel = ''
    let unsubscribeShare: (() => void) | null = null
    const syncShareChannel = async () => {
      const share = await sharedArtifact(id).catch(() => null)
      const next = share ? `share:${share.id}` : ''
      if (next === shareChannel) return
      if (unsubscribeShare) unsubscribeShare()
      unsubscribeShare = null
      shareChannel = next
      if (next) {
        unsubscribeShare = subscribeArtifactEvents(next, (event) => {
          if (!closed && event.shareComments !== undefined) send({ comments: true })
        })
      }
    }
    await syncShareChannel()
    let stamp = await commentsStamp(id)
    const shareKeyOf = async () => {
      const share = await sharedArtifact(id).catch(() => null)
      return share ? `${share.version}:${shareCommentsOn(share) ? 1 : 0}:${share.url || ''}` : ''
    }
    let shareKey = await shareKeyOf()
    const poll = setInterval(() => {
      if (closed) return
      void shareKeyOf()
        .then((next) => {
          if (closed || next === shareKey) return
          shareKey = next
          void syncShareChannel()
          send({ link: true })
        })
        .catch(() => {})
      void commentsStamp(id)
        .then((next) => {
          if (closed || next === stamp) return
          stamp = next
          send({ comments: true })
        })
        .catch(() => {})
      void readArtifactMeta(id)
        .then((meta) => {
          const n = meta.versions[meta.versions.length - 1]?.n ?? 0
          if (closed || n <= latest) return
          latest = n
          send({ version: n })
        })
        .catch(() => {})
    }, 2000)
    const beat = setInterval(() => {
      if (closed) return
      try {
        raw.write(': ping\n\n')
      } catch {
        closed = true
      }
    }, 15000)
    const cleanup = () => {
      if (closed) {
        clearInterval(poll)
        clearInterval(beat)
        unsubscribe()
        if (unsubscribeShare) unsubscribeShare()
        return
      }
      closed = true
      clearInterval(poll)
      clearInterval(beat)
      unsubscribe()
      if (unsubscribeShare) unsubscribeShare()
    }
    raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    return errorReply(reply, e)
  }
}
