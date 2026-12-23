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
  CommentError,
  commentImageFile,
  commentsStamp,
  deleteCommentThread,
  editCommentThread,
  getCommentThread,
  listCommentThreads,
  moveCommentThread,
  replyCommentThread,
  resolveCommentThread,
  saveCommentImage,
  startCommentThread,
} from './relay-magpie-artifacts-comments.js'
import {
  commentAgentInfo,
  resolveSendAgent,
  sendThreadToAgent,
  stopThreadAgent,
} from './relay-magpie-artifacts-send.js'
import { subscribeArtifactEvents } from './relay-magpie-artifacts-events.js'
import { readArtifactMeta } from './relay-magpie-artifacts.js'
import {
  ArtifactRuntimeError,
  verifyArtifactPageToken,
  verifyArtifactShellToken,
} from './relay-magpie-artifacts-runtime.js'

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
      const threads = await listCommentThreads(resolved.id)
      const versionCaps = meta.versions.find(
        (v) => v.n === (resolved.version || latest),
      )?.capabilities
      const commentsCap = versionCaps?.comments as Record<string, unknown> | undefined
      return jsonReply(reply, 200, {
        threads,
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
      const thread = await getCommentThread(resolved.id, tid)
      const target = resolveSendAgent(meta, str(body.agent) || undefined, thread)
      const state = await sendThreadToAgent(resolved.id, tid, target)
      return jsonReply(reply, 200, { ok: true, agent: target, state })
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
    let stamp = await commentsStamp(id)
    const poll = setInterval(() => {
      if (closed) return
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
        return
      }
      closed = true
      clearInterval(poll)
      clearInterval(beat)
      unsubscribe()
    }
    raw.on('close', cleanup)
    raw.on('error', cleanup)
  } catch (e) {
    return errorReply(reply, e)
  }
}
