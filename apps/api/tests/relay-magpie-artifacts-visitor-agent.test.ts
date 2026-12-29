import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, promises as fs, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact, readArtifactMeta } from '../src/services/relay-magpie-artifacts.js'
import { listCommentThreads } from '../src/services/relay-magpie-artifacts-comments.js'
import {
  shareArtifactLatest,
  sharedArtifact,
} from '../src/services/relay-magpie-artifacts-share.js'
import { handleShareComments } from '../src/services/relay-magpie-artifacts-share-comments.js'
import { artifactShellToken } from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  resetArtifactSend,
  setArtifactSendAdapters,
  type AgentRunInput,
  type AgentRunner,
} from '../src/services/relay-magpie-artifacts-send.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-visitor-agent-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactSend()
})

afterEach(() => {
  resetArtifactSend()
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

async function waitFor(check: () => Promise<boolean>, ms = 8000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (await check()) return
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('timed out waiting for condition')
}

describe('Magpie Artifacts visitor agent flow', () => {
  it('gives a visitor thread to the agent, overlays its draft and updates the shared link', async () => {
    const calls: AgentRunInput[] = []
    setArtifactSendAdapters({
      look: (ag) => (ag === 'claude' ? '/bin/claude' : ''),
      sessions: () => [],
      run: (async (input: AgentRunInput) => {
        calls.push(input)
        await fs.writeFile(
          join(input.cwd, 'index.html'),
          '<!doctype html><html><head><title>Shared</title></head><body><h1>Shorter</h1></body></html>',
        )
        return {
          stdout: JSON.stringify({ result: 'Updated the heading.' }),
          stderr: '',
          code: 0,
        }
      }) as AgentRunner,
    })
    const published = await publishArtifact({
      html: '<!doctype html><html><head><title>Shared</title></head><body><h1>Hi</h1></body></html>',
      capabilities: { comments: {} },
    })
    const id = published.meta.id
    const shellToken = await artifactShellToken(id)
    await shareArtifactLatest(id, process.env, undefined, { comments: true })
    const share = (await sharedArtifact(id))!
    const visitorViewer = {
      id: 'visitor-1',
      name: 'Alice',
      owner: false,
      role: 'comment',
      version: share.version,
      artifactVersion: share.version,
      on: true,
    }
    const created = await handleShareComments(
      share,
      visitorViewer,
      {
        op: 'create',
        text: 'Please make the heading shorter',
        version: share.version,
        anchor: { path: 'h1', x: 0.5, y: 0.5 },
        label: 'Heading',
        quote: 'Hi',
      },
      { ip: '192.0.2.10' },
    )
    const rawThread = created.thread as Record<string, unknown>
    const tid = String(rawThread.id)
    const cid = String((rawThread.comments as Array<Record<string, unknown>>)[0]!.id)

    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const before = await postJson(base, { t: shellToken, op: 'list' })
      expect(before.status).toBe(200)
      expect(before.json.visitorAgent).toMatchObject({
        id: 'claude',
        name: 'Claude Code',
        can: true,
      })
      const beforeLink = before.json.linkThreads as Array<Record<string, unknown>>
      expect(beforeLink).toHaveLength(1)
      expect(beforeLink[0]!.run).toBeUndefined()
      expect(beforeLink[0]!.draft).toBeUndefined()

      const sent = await postJson(base, {
        t: shellToken,
        op: 'send',
        thread: tid,
        link: true,
        comments: [cid],
      })
      expect(sent.status).toBe(200)
      expect(sent.json).toMatchObject({ ok: true, agent: 'claude' })

      await waitFor(async () => {
        const mirror = (await listCommentThreads(id)).find((t) => t.id === tid)
        return mirror?.run?.state === 'done' && mirror?.draft?.changes === true
      })
      const localThreads = await listCommentThreads(id)
      const mirror = localThreads.find((t) => t.id === tid)!
      expect(mirror.linkMirror).toBe(true)
      expect(mirror.comments.some((c) => c.author.startsWith('Visitor · Alice'))).toBe(true)
      expect(calls[0]!.prompt).toContain('Please make the heading shorter')
      expect(await readArtifactMeta(id).then((m) => m.versions.length)).toBe(1)

      const shareAfter = (await sharedArtifact(id))!
      const ownerViewer = {
        id: 'owner',
        name: 'Owner',
        owner: true,
        role: 'owner',
        version: shareAfter.version,
        artifactVersion: shareAfter.version,
        on: true,
      }
      const shareList = await handleShareComments(
        shareAfter,
        ownerViewer,
        { op: 'list' },
        { ip: 'owner' },
      )
      const sharedThread = (shareList.threads as Array<Record<string, unknown>>).find(
        (t) => t.id === tid,
      )!
      const sharedComments = sharedThread.comments as Array<Record<string, unknown>>
      expect(sharedComments[sharedComments.length - 1]).toMatchObject({
        authorId: 'owner',
        text: 'Updated the heading.',
      })

      const listed = await postJson(base, { t: shellToken, op: 'list' })
      expect((listed.json.threads as Array<Record<string, unknown>>).length).toBe(0)
      const linkThreads = listed.json.linkThreads as Array<Record<string, unknown>>
      expect(linkThreads[0]).toMatchObject({
        id: tid,
        run: { state: 'done', agent: 'claude' },
        draft: { changes: true, baseVersion: 1, agent: 'claude' },
      })

      const changes = await postJson(base, { t: shellToken, op: 'changes', thread: tid })
      expect(changes.status).toBe(200)

      const used = await postJson(base, {
        t: shellToken,
        op: 'use',
        thread: tid,
        sum: changes.json.sum,
      })
      expect(used.status).toBe(200)
      expect((await readArtifactMeta(id)).versions).toHaveLength(2)

      const afterUse = await postJson(base, { t: shellToken, op: 'list' })
      expect(afterUse.json.version).toBe(2)
      const usedThread = (afterUse.json.linkThreads as Array<Record<string, unknown>>)[0]!
      expect(usedThread.run).toMatchObject({ state: 'done', version: 2 })
      expect(usedThread.draft).toBeUndefined()
      const inviteBefore = await postJson(base, { t: shellToken, op: 'invite' })
      expect(inviteBefore.json.version).toBe(2)
      const updated = await postJson(base, { t: shellToken, op: 'link-update', version: 2 })
      expect(updated.status).toBe(200)
      expect(updated.json.version).toBe(2)
    } finally {
      await app.close()
    }
  })

  it('streams guest comment writes over the shell SSE', async () => {
    const published = await publishArtifact({
      html: '<!doctype html><html><head><title>Live</title></head><body><h1>Hi</h1></body></html>',
      capabilities: { comments: {} },
    })
    const id = published.meta.id
    const shellToken = await artifactShellToken(id)
    await shareArtifactLatest(id, process.env, undefined, { comments: true })
    const share = (await sharedArtifact(id))!
    const visitorViewer = {
      id: 'visitor-2',
      name: 'Bob',
      owner: false,
      role: 'comment',
      version: share.version,
      artifactVersion: share.version,
      on: true,
    }
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    try {
      const ac = new AbortController()
      const res = await fetch(`${addr}/a/${id}/_api/shell?t=${encodeURIComponent(shellToken)}`, {
        signal: ac.signal,
      })
      expect(res.status).toBe(200)
      const reader = res.body!.getReader()
      const dec = new TextDecoder()
      let text = ''
      const pump = (async () => {
        try {
          for (;;) {
            const { value, done } = await reader.read()
            if (done) return false
            text += dec.decode(value, { stream: true })
            if (text.includes('"comments":true')) return true
          }
        } catch {
          return false
        }
      })()
      await new Promise((r) => setTimeout(r, 80))
      await handleShareComments(
        share,
        visitorViewer,
        { op: 'create', text: 'A live comment', version: share.version },
        { ip: '192.0.2.20' },
      )
      const got = await Promise.race([
        pump,
        new Promise<boolean>((r) => setTimeout(() => r(false), 4000)),
      ])
      ac.abort()
      expect(got).toBe(true)
    } finally {
      await app.close()
    }
  })
})
