// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie Artifacts `artifact_comments` 与 `artifact_room` MCP 工具（2026-12-23 第 374 批）。
 *
 * 对标上游 internal/gateway/artifacts_comments_mcp.go：
 * - artifact_comments：读取/回复/解决/重开/删除评论线程、查看状态、长轮询 watch 新评论、
 *   unwatch / resume_replies；复用 relay-magpie-artifacts-comments.ts 的存储与文件锁。
 * - artifact_room：向页面房间广播消息、查看房间在线页面；复用 relay-magpie-artifacts-room.ts
 *   的 ArtifactRoomHub（内存 + 跨进程文件总线），不另建第二套房间或广播实现。
 */
import {
  ArtifactError,
  parseArtifactRef,
  readArtifactMeta,
  type ArtifactMeta,
} from './relay-magpie-artifacts.js'
import {
  CommentError,
  commentImageFile,
  commentsStamp,
  deleteCommentThread,
  getCommentThread,
  listCommentThreads,
  replyCommentThread,
  resolveCommentThread,
  type ShellComment,
  type ShellThread,
} from './relay-magpie-artifacts-comments.js'
import { ROOM_NAME_RE, artifactRoomHub } from './relay-magpie-artifacts-room.js'
import {
  getCommentWatch,
  setCommentWatch,
  type CommentWatchState,
} from './relay-magpie-artifacts-comments-watch.js'

const refSchema = {
  type: 'string',
  description: 'The artifact: its id or its address, as a publish or list gave it',
}

export const ARTIFACT_COMMENTS_TOOL_DEF = {
  name: 'artifact_comments',
  title: 'Artifact comments',
  description:
    'Reads and manages viewer comment threads on an artifact: read threads (with status filter and cursor paging), reply to a thread as the agent, resolve/reopen, delete a thread or one comment, check status, watch for new comments (long-poll up to 60s), unwatch, or resume auto-replies.',
  inputSchema: {
    type: 'object',
    properties: {
      id: refSchema,
      action: {
        type: 'string',
        description:
          'read (default), reply, resolve, reopen, delete, status, watch, unwatch or resume_replies',
      },
      thread_id: { type: 'string', description: 'Thread id for thread-scoped actions' },
      comment_id: { type: 'string', description: 'Comment id for delete' },
      status: {
        type: 'string',
        enum: ['all', 'open', 'resolved'],
        description: 'Thread filter for read (default all)',
      },
      cursor: { type: 'string', description: 'Pagination cursor returned by read' },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 100,
        description: 'Threads per page for read (default 25, max 100)',
      },
      text: { type: 'string', description: 'Reply body for reply' },
      images: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional comment image ids to attach to a reply',
      },
      since: {
        type: 'string',
        description: 'RFC3339 timestamp; watch returns threads/activity after it',
      },
      after_stamp: {
        type: 'string',
        description: 'Watch baseline stamp (use a previous stamp to detect any change)',
      },
      timeout_seconds: {
        type: 'integer',
        minimum: 0,
        maximum: 60,
        description: 'How long watch waits for a change (default 25s, max 60s)',
      },
    },
    required: ['id'],
    additionalProperties: false,
  },
}

export const ARTIFACT_ROOM_TOOL_DEF = {
  name: 'artifact_room',
  title: 'Artifact room',
  description:
    'Sends a live broadcast message to the connected pages of an artifact room (action "send", default) or lists connected peers (action "peers"). Pages subscribed via claude.use("room") receive the message.',
  inputSchema: {
    type: 'object',
    properties: {
      id: refSchema,
      action: { type: 'string', enum: ['send', 'peers'] },
      room: {
        type: 'string',
        description: 'Room name (^[a-z0-9][a-z0-9_.-]{0,47}$); empty for the lobby',
      },
      topic: { type: 'string', description: 'Topic to broadcast (for send)' },
      data: {
        description: 'Optional JSON value broadcast with the topic (<=4096 bytes, <=8 deep)',
      },
    },
    required: ['id'],
    additionalProperties: false,
  },
}

type WatchState = CommentWatchState

export function resetArtifactCommentWatchesForTests(): void {
  // watch 状态已持久化到各制品 comment_watch.json，测试用临时目录隔离，无需清内存。
}

function strArg(args: Record<string, unknown>, key: string): string {
  return typeof args[key] === 'string' ? args[key].trim() : ''
}

async function artifactOf(idInput: string): Promise<{ id: string; meta: ArtifactMeta }> {
  const ref = parseArtifactRef(idInput)
  if (!ref) {
    throw new ArtifactError('bad_ref', `artifact ${JSON.stringify(idInput)} isn't an id or address`)
  }
  const meta = await readArtifactMeta(ref.id)
  return { id: ref.id, meta }
}

async function commentEntry(artId: string, cm: ShellComment): Promise<Record<string, unknown>> {
  const entry: Record<string, unknown> = {
    id: cm.id,
    author: cm.author,
    text: cm.text,
    at: cm.at,
  }
  if (cm.agent) entry.agent = cm.agent
  if (cm.edited) entry.edited = cm.edited
  if (cm.sent) entry.sent = true
  if (cm.images && cm.images.length) {
    const images: Array<Record<string, string>> = []
    for (const imgId of cm.images) {
      const item: Record<string, string> = { id: imgId }
      try {
        const file = await commentImageFile(artId, imgId)
        item.file_path = file.path
      } catch {
        // 图片文件缺失时仍保留 id，与上游一致
      }
      images.push(item)
    }
    entry.images = images
  }
  return entry
}

async function threadDetail(artId: string, t: ShellThread): Promise<Record<string, unknown>> {
  const comments: Array<Record<string, unknown>> = []
  for (const cm of t.comments) comments.push(await commentEntry(artId, cm))
  const out: Record<string, unknown> = {
    id: t.id,
    version: t.version,
    author: t.author,
    created: t.created,
    resolved: Boolean(t.resolved),
    comments,
  }
  if (t.anchor) out.anchor = t.anchor
  if (t.label) out.label = t.label
  if (t.detail) out.detail = t.detail
  if (t.quote) out.quote = t.quote
  if (t.run) out.run = t.run
  return out
}

function parseSince(raw: string): Date | undefined {
  if (!raw) return undefined
  const ms = Date.parse(raw)
  if (Number.isNaN(ms)) {
    throw new CommentError('invalid', `since must be RFC3339 timestamp: ${JSON.stringify(raw)}`)
  }
  return new Date(ms)
}

function parseCursor(raw: string): number {
  if (!raw) return 0
  if (!/^\d+$/.test(raw)) throw new CommentError('invalid', `invalid cursor ${JSON.stringify(raw)}`)
  const n = Number.parseInt(raw, 10)
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new CommentError('invalid', `invalid cursor ${JSON.stringify(raw)}`)
  }
  return n
}

async function watchStateOf(id: string): Promise<WatchState | null> {
  return getCommentWatch(id)
}

async function collectWatch(
  id: string,
  afterStamp: string,
  since: Date | undefined,
): Promise<{ items: Array<Record<string, unknown>>; stamp: string; changed: boolean }> {
  const stamp = await commentsStamp(id)
  const threads = await listCommentThreads(id)
  let changed = Boolean(afterStamp && stamp !== afterStamp)
  const matching: ShellThread[] = []
  for (const t of threads) {
    if (!since) {
      matching.push(t)
      continue
    }
    let hit = Date.parse(t.created) > since.getTime()
    for (const cm of t.comments) {
      if (Date.parse(cm.at) > since.getTime()) hit = true
      if (cm.edited && Date.parse(cm.edited) > since.getTime()) hit = true
      if (hit) break
    }
    if (hit) {
      changed = true
      matching.push(t)
    }
  }
  const items: Array<Record<string, unknown>> = []
  for (const t of matching) items.push(await threadDetail(id, t))
  return { items, stamp, changed }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function runArtifactCommentsTool(
  args: Record<string, unknown>,
  caller: { agent?: string },
): Promise<Record<string, unknown>> {
  const { id } = await artifactOf(strArg(args, 'id'))
  const action = strArg(args, 'action') || 'read'
  const tid = strArg(args, 'thread_id')

  if (action === 'status') {
    const threads = await listCommentThreads(id)
    let open = 0
    let resolved = 0
    let latest = ''
    for (const t of threads) {
      if (t.resolved) resolved++
      else open++
      if (t.created > latest) latest = t.created
      for (const cm of t.comments) if (cm.at > latest) latest = cm.at
    }
    const out: Record<string, unknown> = {
      id,
      open,
      resolved,
      total: threads.length,
      stamp: await commentsStamp(id),
      watch_state: await watchStateOf(id),
    }
    if (latest) out.latest_at = latest
    return out
  }

  if (action === 'read') {
    if (tid) {
      const thread = await getCommentThread(id, tid)
      return {
        id,
        stamp: await commentsStamp(id),
        thread: await threadDetail(id, thread),
      }
    }
    const statusRaw = strArg(args, 'status')
    const statusFilter = statusRaw.toLowerCase()
    if (
      statusFilter &&
      statusFilter !== 'all' &&
      statusFilter !== 'open' &&
      statusFilter !== 'resolved'
    ) {
      throw new CommentError(
        'invalid',
        `status must be all, open or resolved, not ${JSON.stringify(statusRaw)}`,
      )
    }
    const threads = await listCommentThreads(id)
    const filtered = threads.filter((t) => {
      if (statusFilter === 'open' && t.resolved) return false
      if (statusFilter === 'resolved' && !t.resolved) return false
      return true
    })
    const offset = parseCursor(strArg(args, 'cursor'))
    let limit =
      typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.trunc(args.limit) : 0
    if (limit <= 0) limit = 25
    if (limit > 100) limit = 100
    let next = ''
    let page: ShellThread[] = []
    if (offset < filtered.length) {
      let end = offset + limit
      if (end > filtered.length) end = filtered.length
      else if (end < filtered.length) next = String(end)
      page = filtered.slice(offset, end)
    }
    const items: Array<Record<string, unknown>> = []
    for (const t of page) items.push(await threadDetail(id, t))
    const out: Record<string, unknown> = {
      id,
      total: filtered.length,
      stamp: await commentsStamp(id),
      threads: items,
    }
    if (next) out.next_cursor = next
    return out
  }

  if (action === 'reply') {
    if (!tid) throw new CommentError('invalid', 'reply requires thread_id')
    const agent = caller.agent || 'agent'
    const reply = await replyCommentThread(id, tid, {
      author: `agent:${agent}`,
      agent,
      text: typeof args.text === 'string' ? args.text : '',
      ...(Array.isArray(args.images) ? { images: args.images } : {}),
    })
    return {
      id,
      thread_id: tid,
      comment: await commentEntry(id, reply.comment),
      stamp: await commentsStamp(id),
    }
  }

  if (action === 'resolve' || action === 'reopen') {
    if (!tid) throw new CommentError('invalid', `${action} requires thread_id`)
    const resolved = action === 'resolve'
    await resolveCommentThread(id, tid, resolved)
    return {
      id,
      thread_id: tid,
      resolved,
      stamp: await commentsStamp(id),
    }
  }

  if (action === 'delete') {
    if (!tid) throw new CommentError('invalid', 'delete requires thread_id')
    const cid = strArg(args, 'comment_id')
    if (cid) {
      await deleteCommentThread(id, tid, cid)
      return { deleted: true, thread_id: tid, comment_id: cid }
    }
    await deleteCommentThread(id, tid)
    return { deleted: true, thread_id: tid }
  }

  if (action === 'unwatch') {
    const state = await setCommentWatch(id, {
      watching: false,
      replies: false,
      ...(caller.agent ? { agent: caller.agent } : {}),
      at: new Date().toISOString(),
    })
    return { id, watch_state: state }
  }

  if (action === 'resume_replies') {
    const state = await setCommentWatch(id, {
      watching: true,
      replies: true,
      ...(caller.agent ? { agent: caller.agent } : {}),
      at: new Date().toISOString(),
    })
    return { id, watch_state: state }
  }

  if (action === 'watch') {
    const _state = await setCommentWatch(id, {
      watching: true,
      replies: false,
      ...(caller.agent ? { agent: caller.agent } : {}),
      at: new Date().toISOString(),
    })
    const timeoutRaw =
      typeof args.timeout_seconds === 'number' && Number.isFinite(args.timeout_seconds)
        ? args.timeout_seconds
        : 0
    const timeoutSec = timeoutRaw > 0 ? Math.min(60, timeoutRaw) : 25
    const since = parseSince(strArg(args, 'since'))
    const afterStamp = strArg(args, 'after_stamp')
    const first = await collectWatch(id, afterStamp, since)
    if (first.changed) {
      return { changed: true, stamp: first.stamp, threads: first.items }
    }
    const baseStamp = afterStamp || first.stamp
    const deadline = Date.now() + timeoutSec * 1000
    while (Date.now() < deadline) {
      await sleep(100)
      const stamp = await commentsStamp(id)
      if (stamp !== baseStamp) {
        const hit = await collectWatch(id, baseStamp, since)
        return { changed: true, stamp: hit.stamp, threads: hit.items }
      }
    }
    return { changed: false, stamp: await commentsStamp(id), threads: [] }
  }

  throw new CommentError(
    'invalid',
    `${JSON.stringify(action)} isn't an action: read, reply, resolve, reopen, delete, status, watch, unwatch or resume_replies`,
  )
}

export async function runArtifactRoomTool(
  args: Record<string, unknown>,
  caller: { agent?: string },
): Promise<Record<string, unknown>> {
  const { id, meta } = await artifactOf(strArg(args, 'id'))
  const action = (strArg(args, 'action') || 'send').toLowerCase()
  const roomName = strArg(args, 'room')
  if (action === 'peers') {
    if (roomName && !ROOM_NAME_RE.test(roomName)) {
      throw new ArtifactError(
        'invalid_argument',
        'room name must match ^[a-z0-9][a-z0-9_.-]{0,47}$',
      )
    }
    const peers = artifactRoomHub().artifactRoomPeers(id, roomName)
    return { id, room: roomName, count: peers.length, peers }
  }
  if (action === 'send') {
    const topic = strArg(args, 'topic')
    if (!topic) throw new ArtifactError('invalid_argument', 'send requires topic')
    const hasData = args.data !== undefined && args.data !== null
    const data = hasData ? args.data : undefined
    let reached: number
    try {
      reached = await artifactRoomHub().artifactRoomBroadcast(
        id,
        roomName,
        topic,
        data,
        hasData,
        caller.agent || 'agent',
      )
    } catch (e) {
      throw new ArtifactError('invalid_argument', e instanceof Error ? e.message : String(e))
    }
    const latest = meta.versions[meta.versions.length - 1]
    const declared =
      latest?.capabilities && Object.prototype.hasOwnProperty.call(latest.capabilities, 'room')
    const out: Record<string, unknown> = { id, room: roomName, topic, reached }
    if (!declared) {
      out.note = "This artifact's latest version does not declare the room capability."
    }
    return out
  }
  throw new ArtifactError('bad_action', `${JSON.stringify(action)} isn't an action: send or peers`)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
