import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import {
  MAX_THREADS,
  listCommentThreads,
  replyCommentThread,
  resolveCommentThread,
  startCommentThread,
} from '../src/services/relay-magpie-artifacts-comments.js'
import {
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-comments-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  rmSync(root, { recursive: true, force: true })
})

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

describe('Magpie Artifacts comments store', () => {
  it('validates text and anchors, keeps reply ordering and reopens threads on human reply', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>comments</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    expect(MAX_THREADS).toBe(500)
    await expect(startCommentThread(id, { text: '   ' })).rejects.toMatchObject({ code: 'invalid' })
    await expect(startCommentThread(id, { text: 'bad\u0007bell' })).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(startCommentThread(id, { text: 'x'.repeat(4097) })).rejects.toMatchObject({
      code: 'invalid',
    })
    await expect(
      startCommentThread(id, { text: 'hi', anchor: { path: '', x: 0, y: 0 } }),
    ).rejects.toMatchObject({ code: 'invalid' })

    const thread = await startCommentThread(id, {
      text: 'first note',
      anchor: { path: '#hero', x: 2, y: -1 },
      label: '  Hero  ',
      quote: 'Hello',
      version: 1,
    })
    expect(thread.anchor).toEqual({ path: '#hero', x: 1, y: 0 })
    expect(thread.label).toBe('Hero')
    expect(thread.comments).toHaveLength(1)

    const replied = await replyCommentThread(id, thread.id, { text: 'reply one' })
    expect(replied.thread.comments).toHaveLength(2)
    const resolved = await resolveCommentThread(id, thread.id, true)
    expect(resolved.resolved).toBe(true)
    const agentReply = await replyCommentThread(id, thread.id, {
      text: 'agent stayed resolved',
      agent: 'claude-code',
    })
    expect(agentReply.thread.resolved).toBe(true)
    const humanReply = await replyCommentThread(id, thread.id, { text: 'reopen please' })
    expect(humanReply.thread.resolved).toBe(false)

    const all = await listCommentThreads(id)
    expect(all.map((t) => t.id)).toEqual([thread.id])
  })
})

describe('Magpie Artifacts comments API and shell stream', () => {
  it('separates page and shell tokens and supports create/reply/resolve/delete', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>comments</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    expect(shellToken).not.toBe(pageToken)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const bad = await postJson(base, { t: 'nope', op: 'list' })
      expect(bad.status).toBe(403)

      const canPage = await postJson(base, { t: pageToken, op: 'can' })
      expect(canPage.status).toBe(200)
      expect(canPage.json).toEqual({ can: true, role: 'page' })

      const pageWrite = await postJson(base, { t: pageToken, op: 'create', text: 'nope' })
      expect(pageWrite.status).toBe(403)
      expect((pageWrite.json.error as Record<string, unknown>).code).toBe('consent_required')

      const shellCan = await postJson(base, { t: shellToken, op: 'can' })
      expect(shellCan.json).toEqual({ can: true, role: 'shell' })

      const created = await postJson(base, {
        t: shellToken,
        op: 'create',
        text: 'hello from shell',
        anchor: { path: '#a', x: 0.5, y: 0.25 },
      })
      expect(created.status).toBe(200)
      const thread = created.json.thread as Record<string, unknown>
      const tid = String(thread.id)

      const replied = await postJson(base, { t: shellToken, op: 'reply', tid, text: 'more' })
      expect(replied.status).toBe(200)
      expect((replied.json.thread as Record<string, unknown>).comments).toHaveLength(2)

      const resolved = await postJson(base, { t: shellToken, op: 'resolve', tid })
      expect(resolved.status).toBe(200)
      expect((resolved.json.thread as Record<string, unknown>).resolved).toBe(true)

      const list = await postJson(base, { t: shellToken, op: 'list' })
      expect(list.status).toBe(200)
      expect((list.json.threads as unknown[]).length).toBe(1)
      expect((list.json.versions as unknown[]).length).toBe(1)

      const deletedThread = await postJson(base, { t: shellToken, op: 'delete', tid })
      expect(deletedThread.status).toBe(200)
      const emptyList = await postJson(base, { t: shellToken, op: 'list' })
      expect((emptyList.json.threads as unknown[]).length).toBe(0)
    } finally {
      await app.close()
    }
  })

  it('streams comments and versions to shell token and ends when artifact is deleted', async () => {
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>shell stream</body></html>',
      capabilities: { comments: {} },
    })
    const id = pub.meta.id
    const pageToken = await artifactPageToken(id)
    const shellToken = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const denied = await fetch(`${addr}/a/${id}/_api/shell?t=${pageToken}`)
      expect(denied.status).toBe(403)

      const ctrl = new AbortController()
      const res = await fetch(`${addr}/a/${id}/_api/shell?t=${shellToken}`, {
        signal: ctrl.signal,
      })
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toContain('text/event-stream')
      const reader = res.body!.getReader()
      const dec = new TextDecoder()
      let acc = ''
      const waitFor = async (part: string) => {
        const start = Date.now()
        while (!acc.includes(part)) {
          if (Date.now() - start > 3000)
            throw new Error(`shell SSE timeout waiting ${part}: ${acc}`)
          const { value, done } = await reader.read()
          if (done) break
          acc += dec.decode(value, { stream: true })
        }
      }
      await waitFor(': connected')
      const created = await postJson(`${addr}/a/${id}/_api/comments`, {
        t: shellToken,
        op: 'create',
        text: 'stream note',
      })
      expect(created.status).toBe(200)
      await waitFor('{"comments":true}')
      await publishArtifact({
        id,
        html: '<!doctype html><html><body>shell stream v2</body></html>',
      })
      await waitFor('{"version":2}')
      acc = ''
      await deleteArtifact(id)
      let ended = false
      const start = Date.now()
      while (Date.now() - start < 3000) {
        const { done } = await reader.read()
        if (done) {
          ended = true
          break
        }
      }
      expect(ended).toBe(true)
      ctrl.abort()
    } finally {
      await app.close()
    }
  })
})
