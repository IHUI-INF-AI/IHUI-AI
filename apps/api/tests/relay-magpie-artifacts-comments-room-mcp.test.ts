import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ARTIFACTS_MCP_TOOLS,
  callArtifactsMcpTool,
} from '../src/services/relay-magpie-artifacts-mcp.js'
import { publishArtifact, readArtifactMeta } from '../src/services/relay-magpie-artifacts.js'
import {
  commentsStamp,
  listCommentThreads,
  startCommentThread,
} from '../src/services/relay-magpie-artifacts-comments.js'
import { resetArtifactCommentWatchesForTests } from '../src/services/relay-magpie-artifacts-comments-mcp.js'
import { artifactRoomHub } from '../src/services/relay-magpie-artifacts-room.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-comments-room-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactCommentWatchesForTests()
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

type ToolRes = {
  isError?: boolean
  content?: Array<Record<string, unknown>>
  structuredContent?: Record<string, unknown>
}

function textOf(r: ToolRes): string {
  return (r.content ?? []).map((c) => (typeof c.text === 'string' ? c.text : '')).join('\n')
}

function dataOf<T = Record<string, unknown>>(r: ToolRes): T {
  return r.structuredContent as T
}

function clickError(r: ToolRes): string {
  expect(r.isError).toBe(true)
  return String(dataOf<{ code?: string }>(r).code ?? '')
}

describe('artifact_comments MCP tool', () => {
  it('reads, replies, resolves, reopens, deletes, paginates and filters comment threads', async () => {
    const p = await publishArtifact({ html: '<!doctype html><title>Comments</title>' })
    const id = p.meta.id

    const st0 = await callArtifactsMcpTool('artifact_comments', { id, action: 'status' }, {})
    expect(st0.isError).toBeUndefined()
    expect(dataOf(st0)).toMatchObject({
      id,
      open: 0,
      resolved: 0,
      total: 0,
      watch_state: null,
    })

    const t1 = await startCommentThread(id, {
      text: 'viewer question',
      author: 'viewer',
      label: 'Question 1',
      anchor: { path: 'body', x: 0.5, y: 0.25 },
    })
    const readAll = await callArtifactsMcpTool('artifact_comments', { id, action: 'read' }, {})
    expect(readAll.isError).toBeUndefined()
    const readData = dataOf<{
      total: number
      stamp: string
      threads: Array<Record<string, unknown>>
    }>(readAll)
    expect(readData.total).toBe(1)
    expect(readData.stamp).toBeTruthy()
    expect(readData.threads[0]).toMatchObject({
      id: t1.id,
      version: 1,
      author: 'viewer',
      resolved: false,
      label: 'Question 1',
      anchor: { path: 'body', x: 0.5, y: 0.25 },
    })
    const firstComment = (readData.threads[0]!.comments as Array<Record<string, unknown>>)[0]!
    expect(firstComment).toMatchObject({ author: 'viewer', text: 'viewer question' })
    expect(typeof firstComment.id).toBe('string')
    expect(textOf(readAll)).toContain('"viewer question"')

    const readOne = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', thread_id: t1.id },
      {},
    )
    const one = dataOf<{ thread: { id: string; comments: unknown[] }; stamp: string }>(readOne)
    expect(one.thread.id).toBe(t1.id)
    expect(one.thread.comments).toHaveLength(1)
    expect(one.stamp).toBeTruthy()

    const reply = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', thread_id: t1.id, text: 'agent answer' },
      { agent: 'claude' },
    )
    expect(reply.isError).toBeUndefined()
    const replyData = dataOf<{
      id: string
      thread_id: string
      comment: { author: string; agent: string; text: string }
      stamp: string
    }>(reply)
    expect(replyData.thread_id).toBe(t1.id)
    expect(replyData.comment).toMatchObject({
      author: 'agent:claude',
      agent: 'claude',
      text: 'agent answer',
    })
    expect(replyData.stamp).toBeTruthy()

    const replyDefaultAgent = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', thread_id: t1.id, text: 'plain agent reply' },
      {},
    )
    expect(dataOf<{ comment: { agent: string } }>(replyDefaultAgent).comment.agent).toBe('agent')

    const noThread = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', text: 'missing tid' },
      {},
    )
    expect(clickError(noThread)).toBe('invalid')
    const missingThread = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', thread_id: 't_missing', text: 'x' },
      {},
    )
    expect(clickError(missingThread)).toBe('not_found')
    const badText = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', thread_id: t1.id, text: '   ' },
      {},
    )
    expect(clickError(badText)).toBe('invalid')

    const resolved = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'resolve', thread_id: t1.id },
      {},
    )
    expect(dataOf(resolved)).toMatchObject({ thread_id: t1.id, resolved: true })
    const stResolved = await callArtifactsMcpTool('artifact_comments', { id, action: 'status' }, {})
    expect(dataOf(stResolved)).toMatchObject({
      open: 0,
      resolved: 1,
      total: 1,
      latest_at: expect.any(String),
    })
    expect(dataOf<{ stamp: string }>(stResolved).stamp).toBeTruthy()

    // Agent reply on a resolved thread does not reopen it
    await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reply', thread_id: t1.id, text: 'still resolved' },
      { agent: 'claude' },
    )
    expect((await listCommentThreads(id))[0]!.resolved).toBe(true)
    const reopened = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'reopen', thread_id: t1.id },
      {},
    )
    expect(dataOf(reopened)).toMatchObject({ resolved: false })
    const noTidResolve = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'resolve' },
      {},
    )
    expect(clickError(noTidResolve)).toBe('invalid')

    const threadsBeforeDelete = await listCommentThreads(id)
    const secondCommentId = threadsBeforeDelete[0]!.comments[1]!.id
    const deletedComment = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'delete', thread_id: t1.id, comment_id: secondCommentId },
      {},
    )
    expect(dataOf(deletedComment)).toEqual({
      deleted: true,
      thread_id: t1.id,
      comment_id: secondCommentId,
    })
    const noTidDelete = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'delete' },
      {},
    )
    expect(clickError(noTidDelete)).toBe('invalid')
    const deletedThread = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'delete', thread_id: t1.id },
      {},
    )
    expect(dataOf(deletedThread)).toEqual({ deleted: true, thread_id: t1.id })
    expect(await listCommentThreads(id)).toEqual([])

    const extra: string[] = []
    for (let i = 0; i < 5; i++) {
      extra.push((await startCommentThread(id, { text: `thread ${i}` })).id)
    }
    await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'resolve', thread_id: extra[0] },
      {},
    )
    const page1 = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', limit: 2 },
      {},
    )
    const p1 = dataOf<{
      total: number
      threads: Array<{ id: string }>
      next_cursor?: string
    }>(page1)
    expect(p1.total).toBe(5)
    expect(p1.threads.map((t) => t.id)).toEqual([extra[0], extra[1]])
    expect(p1.next_cursor).toBe('2')
    const page2 = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', limit: 2, cursor: '2' },
      {},
    )
    const p2 = dataOf<{ threads: Array<{ id: string }>; next_cursor?: string }>(page2)
    expect(p2.threads.map((t) => t.id)).toEqual([extra[2], extra[3]])
    expect(p2.next_cursor).toBe('4')
    const page3 = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', limit: 2, cursor: '4' },
      {},
    )
    const p3 = dataOf<{ threads: Array<{ id: string }>; next_cursor?: string }>(page3)
    expect(p3.threads.map((t) => t.id)).toEqual([extra[4]])
    expect(p3.next_cursor).toBeUndefined()
    const beyond = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', cursor: '99' },
      {},
    )
    expect(dataOf<{ threads: unknown[]; next_cursor?: string }>(beyond)).toMatchObject({
      threads: [],
    })
    const resolvedOnly = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', status: 'resolved' },
      {},
    )
    expect(
      dataOf<{ threads: Array<{ id: string }> }>(resolvedOnly).threads.map((t) => t.id),
    ).toEqual([extra[0]])
    const openOnly = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', status: 'open' },
      {},
    )
    expect(dataOf<{ total: number }>(openOnly).total).toBe(4)
    const allFilter = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'read', status: 'all' },
      {},
    )
    expect(dataOf<{ total: number }>(allFilter).total).toBe(5)
    const missingId = p.meta.id.slice(0, -1) + (p.meta.id.endsWith('a') ? 'b' : 'a')
    for (const [args, code] of [
      [{ id, action: 'read', status: 'bogus' }, 'invalid'],
      [{ id, action: 'read', cursor: '-1' }, 'invalid'],
      [{ id, action: 'read', cursor: 'abc' }, 'invalid'],
      [{ id, action: 'nope' }, 'invalid'],
      [{ id: 'not-a-ref', action: 'status' }, 'bad_ref'],
      [{ id: missingId, action: 'status' }, 'not_found'],
    ] as Array<[Record<string, unknown>, string]>) {
      const r = await callArtifactsMcpTool('artifact_comments', args, {})
      expect(clickError(r)).toBe(code)
    }
  })

  it('watches for changes with after_stamp/since, times out cleanly and tracks watch state', async () => {
    const p = await publishArtifact({ html: '<!doctype html><title>Watch</title>' })
    const id = p.meta.id
    const t1 = await startCommentThread(id, { text: 'existing' })
    const stamp1 = await commentsStamp(id)

    const unwatch = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'unwatch' },
      { agent: 'claude' },
    )
    expect(dataOf(unwatch)).toMatchObject({
      id,
      watch_state: { watching: false, replies: false, agent: 'claude' },
    })
    const resume = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'resume_replies' },
      { agent: 'claude' },
    )
    expect(dataOf(resume)).toMatchObject({
      id,
      watch_state: { watching: true, replies: true, agent: 'claude' },
    })
    const st = await callArtifactsMcpTool('artifact_comments', { id, action: 'status' }, {})
    expect(dataOf<{ watch_state: { replies: boolean } }>(st).watch_state.replies).toBe(true)

    const t2 = await startCommentThread(id, { text: 'new thread' })
    const immediate = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', after_stamp: stamp1, timeout_seconds: 0.2 },
      {},
    )
    const imm = dataOf<{
      changed: boolean
      stamp: string
      threads: Array<{ id: string }>
    }>(immediate)
    expect(imm.changed).toBe(true)
    expect(imm.stamp).not.toBe(stamp1)
    expect(imm.threads.map((t) => t.id)).toEqual([t1.id, t2.id])

    const timeout = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', after_stamp: imm.stamp, timeout_seconds: 0.15 },
      {},
    )
    expect(dataOf(timeout)).toMatchObject({ changed: false, threads: [] })

    const future = new Date(Date.now() + 60_000).toISOString()
    const sinceTimeout = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', since: future, timeout_seconds: 0.15 },
      {},
    )
    expect(dataOf(sinceTimeout)).toMatchObject({ changed: false, threads: [] })
    const badSince = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', since: 'not-a-time', timeout_seconds: 0.1 },
      {},
    )
    expect(clickError(badSince)).toBe('invalid')

    const afterSince = new Date(Date.now() - 60_000).toISOString()
    const sinceHit = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', since: afterSince, timeout_seconds: 0.15 },
      {},
    )
    const hit = dataOf<{ changed: boolean; threads: Array<{ id: string }> }>(sinceHit)
    expect(hit.changed).toBe(true)
    expect(hit.threads.map((t) => t.id)).toEqual([t1.id, t2.id])

    const baseStamp = await commentsStamp(id)
    setTimeout(() => {
      void startCommentThread(id, { text: 'arrived while watching' })
    }, 150)
    const waitChange = await callArtifactsMcpTool(
      'artifact_comments',
      { id, action: 'watch', after_stamp: baseStamp, timeout_seconds: 2 },
      {},
    )
    const changed = dataOf<{ changed: boolean; stamp: string; threads: Array<{ id: string }> }>(
      waitChange,
    )
    expect(changed.changed).toBe(true)
    expect(changed.stamp).not.toBe(baseStamp)
    expect(changed.threads.map((t) => t.id)).toContain(t1.id)
    expect(changed.threads).toHaveLength(3)
  })
})

describe('artifact_room MCP tool', () => {
  it('broadcasts to connected page sockets, lists peers and enforces room/topic/data bounds', async () => {
    const p = await publishArtifact({
      html: '<!doctype html><title>Room</title><script>claude.use("room")</script>',
      capabilities: { room: {} },
    })
    const id = p.meta.id
    const noRoom = await publishArtifact({ html: '<!doctype html><title>No room</title>' })
    const noRoomId = noRoom.meta.id

    const hub = artifactRoomHub()
    const inbox: Array<Record<string, unknown>> = []
    const conn = hub.connect((payload) => inbox.push(payload), 'owner', undefined, id)
    hub.handleRaw(conn, JSON.stringify({ t: 'join', room: 'game', ref: 'r1' }))
    expect(inbox.at(-1)).toMatchObject({ t: 'joined', room: 'game' })

    const peers = await callArtifactsMcpTool(
      'artifact_room',
      { id, action: 'peers', room: 'game' },
      {},
    )
    expect(peers.isError).toBeUndefined()
    const peersData = dataOf<{
      id: string
      room: string
      count: number
      peers: Array<{ peer: string; kind: string; isMe: boolean }>
    }>(peers)
    expect(peersData).toMatchObject({ id, room: 'game', count: 1 })
    expect(peersData.peers[0]).toMatchObject({ peer: conn.id, kind: 'viewer', isMe: false })
    const lobby = await callArtifactsMcpTool('artifact_room', { id, action: 'peers' }, {})
    expect(dataOf<{ room: string; count: number }>(lobby)).toMatchObject({ room: '', count: 0 })

    const sent = await callArtifactsMcpTool(
      'artifact_room',
      {
        id,
        action: 'send',
        room: 'game',
        topic: 'state',
        data: { score: 3, label: 'hi' },
      },
      { agent: 'claude' },
    )
    expect(sent.isError).toBeUndefined()
    const sentData = dataOf<{
      id: string
      room: string
      topic: string
      reached: number
      note?: string
    }>(sent)
    expect(sentData).toEqual({ id, room: 'game', topic: 'state', reached: 1 })
    expect(sentData.note).toBeUndefined()
    const msg = inbox.at(-1)!
    expect(msg).toMatchObject({
      t: 'msg',
      room: 'game',
      topic: 'state',
      data: { score: 3, label: 'hi' },
      from: { peer: 'agent', by: 'claude', kind: 'agent' },
    })

    const noData = await callArtifactsMcpTool(
      'artifact_room',
      { id, room: 'game', topic: 'ping' },
      {},
    )
    expect(dataOf<{ reached: number }>(noData).reached).toBe(1)
    const ping = inbox.at(-1)!
    expect(ping.topic).toBe('ping')
    expect('data' in ping).toBe(false)
    expect((ping.from as { by: string }).by).toBe('agent')

    const noRoomSent = await callArtifactsMcpTool(
      'artifact_room',
      { id: noRoomId, room: 'game', topic: 'ping', data: [1, 2] },
      {},
    )
    expect(dataOf<{ reached: number; note?: string }>(noRoomSent)).toMatchObject({
      reached: 0,
      note: "This artifact's latest version does not declare the room capability.",
    })

    // peers/lobby counts the artifact that joined its lobby room as well
    hub.handleRaw(conn, JSON.stringify({ t: 'join', room: '', ref: 'r2' }))
    const lobbyNow = await callArtifactsMcpTool('artifact_room', { id, action: 'peers' }, {})
    expect(dataOf<{ count: number }>(lobbyNow).count).toBe(1)
    hub.handleRaw(conn, JSON.stringify({ t: 'leave', room: '', ref: 'r3' }))

    const missingId = p.meta.id.slice(0, -1) + (p.meta.id.endsWith('a') ? 'b' : 'a')
    for (const [args, code] of [
      [{ id, action: 'peers', room: 'Bad Name' }, 'invalid_argument'],
      [{ id, action: 'send', room: 'game' }, 'invalid_argument'],
      [{ id, action: 'send', room: 'game', topic: 'Bad Topic' }, 'invalid_argument'],
      [{ id, action: 'send', room: 'BAD', topic: 'ok' }, 'invalid_argument'],
      [{ id, room: 'game', topic: 'big', data: 'x'.repeat(5000) }, 'invalid_argument'],
      [
        {
          id,
          room: 'game',
          topic: 'deep',
          data: { a: { b: { c: { d: { e: { f: { g: { h: { i: 1 } } } } } } } } },
        },
        'invalid_argument',
      ],
      [{ id, action: 'nope' }, 'bad_action'],
      [{ id: 'not-a-ref', action: 'peers' }, 'bad_ref'],
      [{ id: missingId, action: 'peers' }, 'not_found'],
    ] as Array<[Record<string, unknown>, string]>) {
      const r = await callArtifactsMcpTool('artifact_room', args, {})
      expect(clickError(r)).toBe(code)
    }
    hub.disconnect(conn)
    const afterGone = await callArtifactsMcpTool(
      'artifact_room',
      { id, action: 'peers', room: 'game' },
      {},
    )
    expect(dataOf<{ count: number }>(afterGone).count).toBe(0)
  })

  it('registers comments and room tool schemas in the artifacts MCP catalog', async () => {
    const names = (ARTIFACTS_MCP_TOOLS as unknown as Array<{ name: string }>).map((t) => t.name)
    expect(names).toEqual(
      expect.arrayContaining(['artifact_comments', 'artifact_room', 'artifact_check']),
    )
    expect(names).toHaveLength(13)
    const comments = (ARTIFACTS_MCP_TOOLS as unknown as Array<Record<string, unknown>>).find(
      (t) => t.name === 'artifact_comments',
    )
    const room = (ARTIFACTS_MCP_TOOLS as unknown as Array<Record<string, unknown>>).find(
      (t) => t.name === 'artifact_room',
    )
    expect(
      Object.keys((comments!.inputSchema as { properties: Record<string, unknown> }).properties),
    ).toEqual(
      expect.arrayContaining([
        'id',
        'action',
        'thread_id',
        'comment_id',
        'status',
        'cursor',
        'limit',
        'text',
        'images',
        'since',
        'after_stamp',
        'timeout_seconds',
      ]),
    )
    expect(
      Object.keys((room!.inputSchema as { properties: Record<string, unknown> }).properties),
    ).toEqual(expect.arrayContaining(['id', 'action', 'room', 'topic', 'data']))
    const p = await publishArtifact({ html: '<!doctype html><title>Meta</title>' })
    const meta = await readArtifactMeta(p.meta.id)
    expect(meta.id).toBe(p.meta.id)
  })
})
