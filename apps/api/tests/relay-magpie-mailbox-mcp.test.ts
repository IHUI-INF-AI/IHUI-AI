import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  listMailboxChannels,
  mailboxName,
  postMailboxMessage,
  readMailboxChannel,
  waitMailboxChannel,
} from '../src/services/relay-magpie-mailbox.js'
import {
  buildMagpieMailboxMcpServerCard,
  callerFromMailboxHeaders,
  mailboxProgressFrame,
  mailboxProgressToken,
  runMagpieMailboxTool,
} from '../src/services/relay-magpie-mailbox-mcp.js'

let dir = ''
let env: NodeJS.ProcessEnv
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ihui-mailbox-'))
  env = { RELAY_MAGPIE_MAILBOX_DIR: dir }
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('Magpie mailbox store', () => {
  it('validates and normalizes channel names', () => {
    expect(mailboxName(' #Build ')).toBe('build')
    expect(mailboxName('release-1_2')).toBe('release-1_2')
    expect(() => mailboxName('')).toThrow(/needs a name/)
    expect(() => mailboxName('bad name')).toThrow(/letters, digits/)
    expect(() => mailboxName('#')).toThrow(/needs a name/)
    expect(() => mailboxName('con')).toThrow(/Windows keeps/)
    expect(() => mailboxName('com1')).toThrow(/Windows keeps/)
  })

  it('posts, replies, lists and pages with cursors', async () => {
    const first = await postMailboxMessage(
      { channel: '#build', text: ' hello ', as: 'planner', agent: 'claude', folder: '/work/app' },
      env,
    )
    expect(first).toMatchObject({ id: 1, text: 'hello', as: 'planner', agent: 'claude' })
    const second = await postMailboxMessage({ channel: 'build', text: 'done', replyTo: 1 }, env)
    expect(second).toMatchObject({ id: 2, reply_to: 1 })

    const all = await readMailboxChannel('build', -1, 50, env)
    expect(all.page.messages.map((m) => m.id)).toEqual([1, 2])
    expect(all.page.next).toBe(2)

    const after = await readMailboxChannel('build', 1, 50, env)
    expect(after.page.messages.map((m) => m.id)).toEqual([2])

    const paged = await readMailboxChannel('build', -1, 1, env)
    expect(paged.page.messages.map((m) => m.id)).toEqual([2])
    expect(paged.page.next).toBe(2)

    const restarted = await readMailboxChannel('build', 99, 50, env)
    expect(restarted.page.restarted).toBe(true)
    expect(restarted.page.messages.map((m) => m.id)).toEqual([1, 2])

    const channels = await listMailboxChannels(env)
    expect(channels).toHaveLength(1)
    expect(channels[0]).toMatchObject({
      name: 'build',
      messages: 2,
      last_id: 2,
      last_from: 'an agent',
    })
  })

  it('rejects invalid posts and unknown channels', async () => {
    await expect(postMailboxMessage({ channel: 'build', text: '   ' }, env)).rejects.toThrow(
      /needs text/,
    )
    await expect(
      postMailboxMessage({ channel: 'build', text: 'x'.repeat(16 * 1024 + 1) }, env),
    ).rejects.toThrow(/16 KB/)
    await expect(
      postMailboxMessage({ channel: 'build', text: 'hi', as: 'a\nb' }, env),
    ).rejects.toThrow(/one line/)
    await postMailboxMessage({ channel: 'build', text: 'one' }, env)
    await expect(
      postMailboxMessage({ channel: 'build', text: 'x', replyTo: 9 }, env),
    ).rejects.toThrow(/no message 9/)
    await expect(readMailboxChannel('missing', -1, 50, env)).rejects.toThrow(/no such channel/)
  })

  it('wait returns immediately when messages exist and times out with next cursor', async () => {
    await postMailboxMessage({ channel: 'build', text: 'one' }, env)
    const got = await waitMailboxChannel('build', 0, 50, 1, env)
    expect(got.page.messages.map((m) => m.id)).toEqual([1])
    const started = Date.now()
    const empty = await waitMailboxChannel('build', 1, 50, 1, env)
    expect(empty.page.messages).toEqual([])
    expect(empty.page.next).toBe(1)
    expect(Date.now() - started).toBeGreaterThanOrEqual(800)
  })

  it('wait wakes up when another call posts in process', async () => {
    const waiting = waitMailboxChannel('quiet', 0, 50, 5, env)
    setTimeout(() => {
      void postMailboxMessage({ channel: 'quiet', text: 'wake' }, env)
    }, 40)
    const started = Date.now()
    const got = await waiting
    expect(got.page.messages.map((m) => m.text)).toEqual(['wake'])
    expect(Date.now() - started).toBeLessThan(2000)
  })
})

describe('Magpie mailbox MCP helpers', () => {
  it('runs all four tools with structured output and tool-level errors', async () => {
    const posted = await runMagpieMailboxTool(
      'post',
      { channel: 'build', text: 'hi', as: 'qa' },
      { agent: 'codex' },
      env,
    )
    expect(posted.isError).toBeUndefined()
    expect(posted.structuredContent).toMatchObject({ channel: 'build', message: { id: 1 } })

    const listed = await runMagpieMailboxTool('list_channels', {}, {}, env)
    expect(listed.structuredContent?.channels).toHaveLength(1)

    const read = await runMagpieMailboxTool('read', { channel: 'build', since: '0' }, {}, env)
    expect(read.structuredContent).toMatchObject({ channel: 'build', next: 1, more: false })

    const bad = await runMagpieMailboxTool('read', { channel: 'missing' }, {}, env)
    expect(bad.isError).toBe(true)
    expect(String(bad.content[0]?.text)).toMatch(/no such channel/)
  })

  it('returns server card with four tools and parses caller headers', () => {
    const card = buildMagpieMailboxMcpServerCard()
    expect(card.transport).toMatchObject({ endpoint: '/mcp/magpie/mailbox' })
    expect((card.tools as Array<{ name: string }>).map((t) => t.name)).toEqual([
      'list_channels',
      'post',
      'read',
      'wait',
    ])
    expect(
      callerFromMailboxHeaders({ 'x-magpie-mcp-client': 'claude', 'x-magpie-cwd': '/work/repo' }),
    ).toEqual({
      agent: 'claude',
      folder: '/work/repo',
    })
    expect(callerFromMailboxHeaders({ 'x-magpie-cwd': '/bad\npath' })).toEqual({})
  })

  it('detects SSE progress tokens and formats notifications/progress heartbeat frames', () => {
    const call = {
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'wait', arguments: {}, _meta: { progressToken: 'wait-1' } },
    }
    expect(mailboxProgressToken({ accept: 'text/event-stream, application/json' }, call)).toBe(
      'wait-1',
    )
    expect(mailboxProgressToken({ accept: ['text/event-stream'] }, call)).toBe('wait-1')
    expect(mailboxProgressToken({ accept: 'application/json' }, call)).toBeNull()
    expect(
      mailboxProgressToken(
        { accept: 'text/event-stream' },
        { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      ),
    ).toBeNull()
    expect(
      mailboxProgressToken({ accept: 'text/event-stream' }, { ...call, params: { name: 'wait' } }),
    ).toBeNull()
    const frame = mailboxProgressFrame(7, 2)
    expect(frame.startsWith('event: message\ndata: ')).toBe(true)
    expect(JSON.parse(frame.split('data: ')[1]!)).toEqual({
      jsonrpc: '2.0',
      method: 'notifications/progress',
      params: { progressToken: 7, progress: 2, message: 'waiting for mailbox messages' },
    })
  })
})
