import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appendFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import { resolveSharedArtifact } from '../src/services/relay-magpie-artifacts-share.js'
import { sealShareComments } from '../src/services/relay-magpie-artifacts-share-comments.js'

let root = ''
let work = ''
let prevDir: string | undefined
let prevPublic: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-share-comments-'))
  work = join(root, 'work')
  mkdirSync(work, { recursive: true })
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  prevPublic = process.env.RELAY_MAGPIE_PUBLIC_URL
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  if (prevDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevDir
  if (prevPublic === undefined) delete process.env.RELAY_MAGPIE_PUBLIC_URL
  else process.env.RELAY_MAGPIE_PUBLIC_URL = prevPublic
  rmSync(root, { recursive: true, force: true })
})

async function newServer() {
  const server = Fastify()
  await server.register(magpieArtifactsPageRoutes)
  await server.listen({ host: '127.0.0.1', port: 0 })
  const addr = server.addresses()[0] as { port: number }
  process.env.RELAY_MAGPIE_PUBLIC_URL = `http://127.0.0.1:${addr.port}`
  return server
}

function runtimeConfigOf(html: string): Record<string, unknown> {
  const m = /window\.__MAGPIE_ARTIFACT__=(\{.*?\});<\/script>/.exec(html)
  if (!m) throw new Error('runtime config missing')
  return JSON.parse(m[1]!) as Record<string, unknown>
}

function cookieJar(setCookie: unknown, extra = ''): string {
  const parts = Array.isArray(setCookie) ? setCookie.map(String) : [String(setCookie ?? '')]
  const jar = new Map<string, string>()
  for (const line of extra.split(';')) {
    const m = /^\s*([^=]+)=([^;]+)/.exec(line)
    if (m) jar.set(m[1]!.trim(), m[2]!.trim())
  }
  for (const line of parts) {
    const m = /^(magpie_(?:visitor|device)_[^=]+)=([^;]+)/.exec(line)
    if (m) jar.set(m[1]!, m[2]!)
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
}

async function pageConfig(server: ReturnType<typeof Fastify>, shareId: string, cookie = '') {
  const page = await server.inject({
    method: 'GET',
    url: `/s/${shareId}/`,
    headers: { accept: 'text/html', ...(cookie ? { cookie } : {}) },
  })
  expect(page.statusCode).toBe(200)
  const nextCookie = cookieJar(page.headers['set-cookie'], cookie)
  const cfg = runtimeConfigOf(page.body) as {
    token: string
    commentToken?: string
    comments?: boolean
    version: number
    viewer: { canComment?: boolean; canEdit?: boolean; owner?: boolean }
  }
  return { cfg, cookie: nextCookie }
}

async function commentCall(
  server: ReturnType<typeof Fastify>,
  shareId: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  return server.inject({
    method: 'POST',
    url: `/api/shares/${shareId}/rt/comments`,
    headers: { 'content-type': 'text/plain', ...headers },
    payload: JSON.stringify(body),
  })
}

describe('shared link comments (batch 429)', () => {
  it('supports comments flag, tokens, create/reply/resolve/delete/purge and boundaries', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Comments</title><p>Hello comments</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId

      const initial = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'access' },
        caller,
      )
      expect((initial.structuredContent as { comments: boolean }).comments).toBe(false)

      const enabled = await callArtifactsMcpTool(
        'share_artifact',
        {
          id: pub.meta.id,
          action: 'set_access',
          comments: true,
          default_role: 'comment',
        },
        caller,
      )
      expect(enabled.isError).not.toBe(true)
      expect((enabled.structuredContent as { comments: boolean }).comments).toBe(true)

      const first = await pageConfig(server, shareId)
      expect(first.cfg.comments).toBe(true)
      expect(first.cfg.viewer.canComment).toBe(true)
      expect(typeof first.cfg.commentToken).toBe('string')
      expect(first.cfg.commentToken).not.toBe(first.cfg.token)

      const token = first.cfg.commentToken!
      const empty = await commentCall(server, shareId, { t: token, op: 'list' })
      expect(empty.statusCode).toBe(200)
      expect(JSON.parse(empty.body)).toEqual({ seq: 0, on: true, threads: [] })

      const created = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        version: first.cfg.version,
        text: '  Hello\r\nworld  ',
        anchor: { path: 'body > p:nth-of-type(1)', x: 0.5, y: 0.25, w: 0.2, h: 0.1 },
        label: '  Heading  ',
        quote: '  quoted  ',
      })
      expect(created.statusCode).toBe(200)
      const made = JSON.parse(created.body) as {
        id: string
        threadId: string
        thread: {
          id: string
          authorId: string
          here: boolean
          version: number
          comments: Array<{ text: string }>
          anchor: Record<string, unknown>
          label: string
          quote: string
        }
      }
      expect(made.id).toMatch(/^[a-z2-7]{32}$/)
      expect(made.thread.id).toBe(made.id)
      expect(made.threadId).toBe(made.id)
      expect(made.thread.comments[0]!.text).toBe('Hello\nworld')
      expect(made.thread.here).toBe(true)
      expect(made.thread.version).toBe(0)
      expect(made.thread.comments).toHaveLength(1)
      expect(made.thread.anchor).toMatchObject({ path: 'body > p:nth-of-type(1)', x: 0.5, y: 0.25 })
      expect(made.thread.label).toBe('Heading')
      expect(made.thread.quote).toBe('quoted')

      const same = await commentCall(server, shareId, { t: token, op: 'list', seq: 1 })
      expect(JSON.parse(same.body)).toEqual({ seq: 1, on: true, same: true })

      const replied = await commentCall(server, shareId, {
        t: token,
        op: 'reply',
        thread: made.id,
        text: 'a reply',
      })
      expect(replied.statusCode).toBe(200)
      const reply = JSON.parse(replied.body) as {
        id: string
        threadId: string
        reply: { id: string; text: string }
      }
      expect(reply.threadId).toBe(made.id)
      expect(reply.reply.text).toBe('a reply')

      const listed = await commentCall(server, shareId, { t: token, op: 'list' })
      const threads = JSON.parse(listed.body) as {
        seq: number
        threads: Array<{ comments: unknown[] }>
      }
      expect(threads.seq).toBe(2)
      expect(threads.threads[0]!.comments).toHaveLength(2)

      const missingThread = await commentCall(server, shareId, {
        t: token,
        op: 'reply',
        thread: 'nope',
        text: 'x',
      })
      expect(missingThread.statusCode).toBe(404)
      expect(JSON.parse(missingThread.body)).toMatchObject({ error: { code: 'not_found' } })

      const blank = await commentCall(server, shareId, { t: token, op: 'create', text: '  ' })
      expect(blank.statusCode).toBe(400)
      expect(JSON.parse(blank.body)).toMatchObject({ error: { code: 'invalid_argument' } })

      const stale = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'old page',
        version: 999,
      })
      expect(stale.statusCode).toBe(409)
      expect(JSON.parse(stale.body)).toMatchObject({ error: { code: 'changed' } })

      const badAnchor = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'bad spot',
        anchor: { path: 'body', x: 2, y: 0.5 },
      })
      expect(badAnchor.statusCode).toBe(400)
      expect(JSON.parse(badAnchor.body).error.message).toContain('anchor')

      const crossOrigin = await commentCall(
        server,
        shareId,
        { t: token, op: 'list' },
        { origin: 'https://evil.example' },
      )
      expect(crossOrigin.statusCode).toBe(403)
      expect(JSON.parse(crossOrigin.body)).toMatchObject({ error: { code: 'not_permitted' } })

      const wrongToken = await commentCall(server, shareId, { t: first.cfg.token, op: 'list' })
      expect(wrongToken.statusCode).toBe(401)
      expect(JSON.parse(wrongToken.body)).toMatchObject({ error: { code: 'expired' } })

      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', default_role: 'view' },
        caller,
      )
      const viewer = await pageConfig(server, shareId)
      expect(viewer.cfg.comments).toBe(true)
      expect(viewer.cfg.viewer.canComment).toBe(false)
      const viewerToken = viewer.cfg.commentToken!
      const deniedCreate = await commentCall(server, shareId, {
        t: viewerToken,
        op: 'create',
        text: 'cannot write',
      })
      expect(deniedCreate.statusCode).toBe(403)
      expect(JSON.parse(deniedCreate.body)).toMatchObject({ error: { code: 'not_permitted' } })
      const deniedResolve = await commentCall(server, shareId, {
        t: viewerToken,
        op: 'resolve',
        thread: made.id,
        resolved: true,
      })
      expect(deniedResolve.statusCode).toBe(403)
      expect(JSON.parse(deniedResolve.body).error.message).toContain('only the author or owner')

      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', default_role: 'comment' },
        caller,
      )
      const second = await pageConfig(server, shareId)
      expect(second.cfg.viewer.canComment).toBe(true)
      const secondComment = await commentCall(server, shareId, {
        t: second.cfg.commentToken!,
        op: 'create',
        text: 'second visitor thread',
      })
      expect(secondComment.statusCode).toBe(200)
      const secondMade = JSON.parse(secondComment.body) as {
        id: string
        thread: { authorId: string }
      }

      const ownerLink = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'owner_link' },
        caller,
      )
      const ownerUrl = (ownerLink.structuredContent as { url: string }).url
      const ownerCode = decodeURIComponent(ownerUrl.split('#owner=')[1]!)
      const exchanged = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code: ownerCode }),
      })
      expect(exchanged.statusCode).toBe(200)
      const ownerCookie = cookieJar(exchanged.headers['set-cookie'])
      const owner = await pageConfig(server, shareId, ownerCookie)
      expect(owner.cfg.viewer.owner).toBe(true)
      expect(owner.cfg.viewer.canComment).toBe(true)
      const ownerToken = owner.cfg.commentToken!

      const resolved = await commentCall(server, shareId, {
        t: ownerToken,
        op: 'resolve',
        thread: made.id,
        resolved: true,
      })
      expect(resolved.statusCode).toBe(200)
      expect(JSON.parse(resolved.body)).toEqual({ resolved: true })
      const afterResolve = await commentCall(server, shareId, { t: ownerToken, op: 'list' })
      const resolvedThread = (
        JSON.parse(afterResolve.body) as {
          threads: Array<{ id: string; resolved: boolean }>
        }
      ).threads.find((t) => t.id === made.id)
      expect(resolvedThread?.resolved).toBe(true)

      const deletedReply = await commentCall(server, shareId, {
        t: ownerToken,
        op: 'delete',
        thread: reply.id,
      })
      expect(deletedReply.statusCode).toBe(200)
      expect(JSON.parse(deletedReply.body)).toEqual({ deleted: true })
      const afterDelete = await commentCall(server, shareId, { t: ownerToken, op: 'list' })
      const survived = (
        JSON.parse(afterDelete.body) as {
          threads: Array<{ id: string; comments: unknown[] }>
        }
      ).threads.find((t) => t.id === made.id)
      expect(survived?.comments).toHaveLength(1)

      const selfPurge = await commentCall(server, shareId, {
        t: ownerToken,
        op: 'purge',
        author: 'owner',
      })
      expect(selfPurge.statusCode).toBe(400)
      expect(JSON.parse(selfPurge.body)).toMatchObject({ error: { code: 'invalid_argument' } })

      const purged = await commentCall(server, shareId, {
        t: ownerToken,
        op: 'purge',
        author: secondMade.thread.authorId,
      })
      expect(purged.statusCode).toBe(200)
      expect(JSON.parse(purged.body)).toEqual({ deleted: 1 })
      const afterPurge = await commentCall(server, shareId, { t: ownerToken, op: 'list' })
      const remain = (
        JSON.parse(afterPurge.body) as {
          threads: Array<{ id: string }>
        }
      ).threads
      expect(remain.some((t) => t.id === secondMade.id)).toBe(false)
      expect(remain.some((t) => t.id === made.id)).toBe(true)

      const unknown = await commentCall(server, shareId, { t: ownerToken, op: 'nope' })
      expect(unknown.statusCode).toBe(400)
      expect(JSON.parse(unknown.body).error.message).toBe('unknown comments op')

      const off = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', comments: false },
        caller,
      )
      expect((off.structuredContent as { comments: boolean }).comments).toBe(false)
      const offList = await commentCall(server, shareId, { t: ownerToken, op: 'list' })
      expect(offList.statusCode).toBe(403)
      expect(JSON.parse(offList.body)).toMatchObject({ error: { code: 'comments_off' } })

      const offPage = await pageConfig(server, shareId, ownerCookie)
      expect(offPage.cfg.comments).toBe(false)
      expect(offPage.cfg.commentToken).toBeUndefined()
      expect(offPage.cfg.viewer.canComment).toBe(false)
    } finally {
      await server.close()
    }
  })

  it('streams comment changes over SSE and ends when comments are turned off', async () => {
    const server = await newServer()
    const abort = new AbortController()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Live comments</title><p>live</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      await callArtifactsMcpTool(
        'share_artifact',
        {
          id: pub.meta.id,
          action: 'set_access',
          comments: true,
          default_role: 'comment',
        },
        caller,
      )
      const page = await pageConfig(server, shareId)
      const token = page.cfg.commentToken!
      const base = process.env.RELAY_MAGPIE_PUBLIC_URL!
      const res = await fetch(
        `${base}/api/shares/${shareId}/rt/comments/events?t=${encodeURIComponent(token)}`,
        { signal: abort.signal },
      )
      expect(res.status).toBe(200)
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let acc = ''
      const waitFor = async (marker: string) => {
        const deadline = Date.now() + 3000
        while (!acc.includes(marker)) {
          const left = deadline - Date.now()
          if (left <= 0) throw new Error(`comments SSE timeout waiting ${marker}: ${acc}`)
          const timeout = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`comments SSE timeout: ${acc}`)), left),
          )
          const chunk = await Promise.race([reader.read(), timeout])
          if (chunk.done) throw new Error(`comments SSE ended early: ${acc}`)
          acc += decoder.decode(chunk.value, { stream: true })
        }
      }
      await waitFor(': connected')

      const created = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'live comment text',
      })
      expect(created.statusCode).toBe(200)
      const made = JSON.parse(created.body) as { id: string }
      await waitFor('"t":"comments"')
      expect(acc).toContain('live comment text')

      const resolved = await commentCall(server, shareId, {
        t: token,
        op: 'resolve',
        thread: made.id,
        resolved: true,
      })
      expect(resolved.statusCode).toBe(200)
      await waitFor('"resolved":true')

      const off = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', comments: false },
        caller,
      )
      expect((off.structuredContent as { comments: boolean }).comments).toBe(false)
      await waitFor('"on":false')
    } finally {
      abort.abort()
      await server.close()
    }
  })
})

describe('share capabilities and comment-aware lifecycle (batch 431)', () => {
  it('reports capabilities, toggles comments on share, and guards unshare with ?comments=<seq>', async () => {
    const server = await newServer()
    try {
      const caps = await server.inject({ method: 'GET', url: '/api/shares' })
      expect(caps.statusCode).toBe(200)
      expect(JSON.parse(caps.body)).toEqual({ comments: true, pins: true })

      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Lifecycle</title><p>Comments lifecycle</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true },
        caller,
      )
      expect(shared.isError).not.toBe(true)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      expect((shared.structuredContent as { comments: boolean }).comments).toBe(true)

      const badFlag = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: 'yes' },
        caller,
      )
      expect(badFlag.isError).toBe(true)

      const preserved = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      expect((preserved.structuredContent as { comments: boolean }).comments).toBe(true)

      const off = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: false },
        caller,
      )
      expect((off.structuredContent as { comments: boolean }).comments).toBe(false)
      const stillOff = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      expect((stillOff.structuredContent as { comments: boolean }).comments).toBe(false)
      const onAgain = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true },
        caller,
      )
      expect((onAgain.structuredContent as { comments: boolean }).comments).toBe(true)

      const ownerLink = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'owner_link' },
        caller,
      )
      const ownerUrl = (ownerLink.structuredContent as { url: string }).url
      const ownerCode = decodeURIComponent(ownerUrl.split('#owner=')[1]!)
      const exchanged = await server.inject({
        method: 'POST',
        url: `/api/shares/${shareId}/owner`,
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ code: ownerCode }),
      })
      expect(exchanged.statusCode).toBe(200)
      const ownerCookie = cookieJar(exchanged.headers['set-cookie'])
      const page = await pageConfig(server, shareId, ownerCookie)
      const token = page.cfg.commentToken!

      const created = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'guard this unshare',
      })
      expect(created.statusCode).toBe(200)
      const listed = await commentCall(server, shareId, { t: token, op: 'list' })
      const seq = (JSON.parse(listed.body) as { seq: number }).seq
      expect(seq).toBeGreaterThan(0)

      const anonymous = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}`,
      })
      expect(anonymous.statusCode).toBe(401)

      const badSeq = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}?comments=abc`,
        headers: { cookie: ownerCookie },
      })
      expect(badSeq.statusCode).toBe(400)
      expect(JSON.parse(badSeq.body)).toMatchObject({ error: { code: 'bad_request' } })

      const stale = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}?comments=0`,
        headers: { cookie: ownerCookie },
      })
      expect(stale.statusCode).toBe(409)
      expect(JSON.parse(stale.body)).toMatchObject({
        error: { code: 'conflict', message: 'a comment was written since; read them again' },
      })
      const stillOpen = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(stillOpen.statusCode).toBe(200)

      const removed = await server.inject({
        method: 'DELETE',
        url: `/api/shares/${shareId}?comments=${seq}`,
        headers: { cookie: ownerCookie },
      })
      expect(removed.statusCode).toBe(200)
      expect(JSON.parse(removed.body)).toEqual({ deleted: true })
      const gone = await server.inject({ method: 'GET', url: `/s/${shareId}/` })
      expect(gone.statusCode).toBe(404)

      const reshared = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true },
        caller,
      )
      const newShareId = (reshared.structuredContent as { shareId: string }).shareId
      expect(newShareId).not.toBe(shareId)
      const freshPage = await pageConfig(server, newShareId)
      const freshList = await commentCall(server, newShareId, {
        t: freshPage.cfg.commentToken!,
        op: 'list',
      })
      expect(freshList.statusCode).toBe(200)
      expect(JSON.parse(freshList.body)).toMatchObject({ seq: 0, threads: [] })
    } finally {
      await server.close()
    }
  })
})

describe('owner magpie bearer token for link comments (batch 432)', () => {
  it('reads and clears comments with the share token even after comments are switched off', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Agent comments</title><p>Owner agent channel</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true },
        caller,
      )
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const record = await resolveSharedArtifact(shareId)
      const bearer = record!.token

      const wrong = await commentCall(
        server,
        shareId,
        { op: 'list' },
        { authorization: 'Bearer not-the-share-token' },
      )
      expect(wrong.statusCode).toBe(401)
      expect(JSON.parse(wrong.body)).toMatchObject({ error: { code: 'expired' } })

      const crossOrigin = await commentCall(
        server,
        shareId,
        { op: 'list' },
        { authorization: `Bearer ${bearer}`, origin: 'https://evil.example' },
      )
      expect(crossOrigin.statusCode).toBe(403)
      expect(JSON.parse(crossOrigin.body)).toMatchObject({
        error: { code: 'not_permitted' },
      })

      const agentList = await commentCall(
        server,
        shareId,
        { op: 'list' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(agentList.statusCode).toBe(200)
      expect(JSON.parse(agentList.body)).toEqual({ seq: 0, on: true, threads: [] })

      const agentMade = await commentCall(
        server,
        shareId,
        { op: 'create', text: 'note from the owner magpie' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(agentMade.statusCode).toBe(200)
      const agentThread = JSON.parse(agentMade.body) as {
        id: string
        thread: { id: string; authorId: string; owner: boolean; comments: unknown[] }
      }
      expect(agentThread.thread.authorId).toBe('owner')
      expect(agentThread.thread.owner).toBe(true)
      expect(agentThread.thread.comments).toHaveLength(1)

      const allowComments = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', default_role: 'comment' },
        caller,
      )
      expect(allowComments.isError).not.toBe(true)

      const page = await pageConfig(server, shareId)
      const visitorToken = page.cfg.commentToken!
      const visitorMade = await commentCall(server, shareId, {
        t: visitorToken,
        op: 'create',
        text: 'visitor comment to clean',
      })
      expect(visitorMade.statusCode).toBe(200)
      const visitorThread = JSON.parse(visitorMade.body) as {
        thread: { id: string; authorId: string }
      }

      const off = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', comments: false },
        caller,
      )
      expect((off.structuredContent as { comments: boolean }).comments).toBe(false)

      const visitorOff = await commentCall(server, shareId, {
        t: visitorToken,
        op: 'list',
      })
      expect(visitorOff.statusCode).toBe(403)
      expect(JSON.parse(visitorOff.body)).toMatchObject({
        error: { code: 'comments_off' },
      })

      const agentCreateOff = await commentCall(
        server,
        shareId,
        { op: 'create', text: 'must not be added while off' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(agentCreateOff.statusCode).toBe(403)
      expect(JSON.parse(agentCreateOff.body)).toMatchObject({
        error: { code: 'comments_off' },
      })

      const offList = await commentCall(
        server,
        shareId,
        { op: 'list' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(offList.statusCode).toBe(200)
      const offBody = JSON.parse(offList.body) as {
        seq: number
        on: boolean
        threads: Array<{ id: string }>
      }
      expect(offBody.on).toBe(false)
      expect(offBody.threads).toHaveLength(2)

      const resolved = await commentCall(
        server,
        shareId,
        { op: 'resolve', thread: visitorThread.thread.id, resolved: true },
        { authorization: `Bearer ${bearer}` },
      )
      expect(resolved.statusCode).toBe(200)
      expect(JSON.parse(resolved.body)).toEqual({ resolved: true })

      const purgeOwner = await commentCall(
        server,
        shareId,
        { op: 'purge', author: 'owner' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(purgeOwner.statusCode).toBe(400)
      expect(JSON.parse(purgeOwner.body)).toMatchObject({
        error: { code: 'invalid_argument' },
      })

      const purged = await commentCall(
        server,
        shareId,
        { op: 'purge', author: visitorThread.thread.authorId },
        { authorization: `Bearer ${bearer}` },
      )
      expect(purged.statusCode).toBe(200)
      expect(JSON.parse(purged.body)).toEqual({ deleted: 1 })

      const finalList = await commentCall(
        server,
        shareId,
        { op: 'list' },
        { authorization: `Bearer ${bearer}` },
      )
      expect(finalList.statusCode).toBe(200)
      const finalBody = JSON.parse(finalList.body) as {
        seq: number
        on: boolean
        threads: Array<{ id: string; resolved: boolean }>
      }
      expect(finalBody.on).toBe(false)
      expect(finalBody.seq).toBeGreaterThan(offBody.seq)
      expect(finalBody.threads.map((t) => t.id)).toEqual([agentThread.thread.id])
      expect(finalBody.threads[0]!.resolved).toBe(false)
    } finally {
      await server.close()
    }
  })
})

describe('cross-process comment events journal (batch 433)', () => {
  it('streams journal lines written by another process over the link comment SSE', async () => {
    const server = await newServer()
    const abort = new AbortController()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Cross process</title><p>Shared journal</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true, action: 'share' },
        caller,
      )
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const record = await resolveSharedArtifact(shareId)
      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', default_role: 'comment' },
        caller,
      )
      const page = await pageConfig(server, shareId)
      const token = page.cfg.commentToken!
      const base = process.env.RELAY_MAGPIE_PUBLIC_URL!
      const res = await fetch(
        `${base}/api/shares/${shareId}/rt/comments/events?t=${encodeURIComponent(token)}`,
        { signal: abort.signal },
      )
      expect(res.status).toBe(200)
      const reader = res.body!.getReader()
      const decoder = new TextDecoder()
      let acc = ''
      const waitFor = async (marker: string) => {
        const deadline = Date.now() + 4000
        while (!acc.includes(marker)) {
          const left = deadline - Date.now()
          if (left <= 0) throw new Error(`comments SSE timeout waiting ${marker}: ${acc}`)
          const timeout = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`comments SSE timeout: ${acc}`)), left),
          )
          const chunk = await Promise.race([reader.read(), timeout])
          if (chunk.done) throw new Error(`comments SSE ended early: ${acc}`)
          acc += decoder.decode(chunk.value, { stream: true })
        }
      }
      await waitFor(': connected')

      const journal = join(
        process.env.RELAY_MAGPIE_ARTIFACTS_DIR!,
        record!.artifactId,
        'share-comment-events.jsonl',
      )
      appendFileSync(
        journal,
        `${JSON.stringify({
          thread: {
            id: 'external-thread',
            authorId: 'v-remote',
            authorName: 'Remote',
            owner: false,
            resolved: false,
            created: 1,
            here: true,
            version: 0,
            comments: [],
          },
        })}\n`,
        'utf8',
      )
      await waitFor('external-thread')

      const created = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'journaled local comment',
      })
      expect(created.statusCode).toBe(200)
      await waitFor('journaled local comment')
    } finally {
      abort.abort()
      await server.close()
    }
  })
})

describe('comment seal during take-down (batch 434)', () => {
  it('seals writes for 60 seconds atomically while keeping list readable and recovers after expiry', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        { html: '<!doctype html><title>Seal</title><p>Take-down seal</p>' },
        caller,
      )
      const shared = await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, comments: true, action: 'share' },
        caller,
      )
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      const record = await resolveSharedArtifact(shareId)
      const artifactId = record!.artifactId
      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', default_role: 'comment' },
        caller,
      )
      const page = await pageConfig(server, shareId)
      const token = page.cfg.commentToken!

      await expect(sealShareComments(artifactId, 5)).rejects.toMatchObject({
        code: 'conflict',
        message: 'a comment was written since; read them again',
      })
      const afterFailedSeal = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'still allowed after failed seal',
      })
      expect(afterFailedSeal.statusCode).toBe(200)

      const listed = await commentCall(server, shareId, { t: token, op: 'list' })
      const seq = (JSON.parse(listed.body) as { seq: number }).seq
      await sealShareComments(artifactId, seq, Date.now() - 61_000)
      const afterExpired = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'allowed once the seal lapsed',
      })
      expect(afterExpired.statusCode).toBe(200)

      const listedAgain = await commentCall(server, shareId, { t: token, op: 'list' })
      const parsedAgain = JSON.parse(listedAgain.body) as {
        seq: number
        threads: Array<{ id: string }>
      }
      expect(parsedAgain.threads).toHaveLength(2)

      const sealed = await sealShareComments(artifactId, parsedAgain.seq)
      expect(sealed.seq).toBe(parsedAgain.seq)
      expect(sealed.sealedUntil).toBeGreaterThan(Date.now())
      expect(sealed.sealedUntil).toBeLessThanOrEqual(Date.now() + 60_000)

      const blockedCreate = await commentCall(server, shareId, {
        t: token,
        op: 'create',
        text: 'blocked during seal',
      })
      expect(blockedCreate.statusCode).toBe(403)
      expect(JSON.parse(blockedCreate.body)).toMatchObject({
        error: { code: 'comments_off', message: 'the page is being taken down' },
      })
      const blockedDelete = await commentCall(server, shareId, {
        t: token,
        op: 'delete',
        thread: parsedAgain.threads[0]!.id,
      })
      expect(blockedDelete.statusCode).toBe(403)
      expect(JSON.parse(blockedDelete.body)).toMatchObject({
        error: { code: 'comments_off', message: 'the page is being taken down' },
      })

      const stillListed = await commentCall(server, shareId, { t: token, op: 'list' })
      expect(stillListed.statusCode).toBe(200)
      expect(JSON.parse(stillListed.body).threads).toHaveLength(2)
    } finally {
      await server.close()
    }
  })

  it('injects a syntax-valid visitor comments widget only when comments are enabled', async () => {
    const server = await newServer()
    try {
      const caller = { dir: work, agent: 'claude' }
      const pub = await publishArtifact(
        {
          html: '<!doctype html><html><head><title>Widget</title></head><body><p>Page</p></body></html>',
          capabilities: { comments: {} },
        },
        caller,
      )
      const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
      const shareId = (shared.structuredContent as { shareId: string }).shareId
      await callArtifactsMcpTool(
        'share_artifact',
        { id: pub.meta.id, action: 'set_access', comments: true, default_role: 'comment' },
        caller,
      )
      const page = await server.inject({
        method: 'GET',
        url: `/s/${shareId}/`,
        headers: { accept: 'text/html' },
      })
      expect(page.statusCode).toBe(200)
      expect(page.body).toContain('id="magpie-share-comments-style"')
      expect(page.body).toContain('id="magpie-share-comments"')
      expect(page.body).toContain('aria-label","Comments')
      expect(page.body).toContain('op:"list"')
      expect(page.body).toContain('selectionInfo')
      expect(page.body).toContain('msc-compose-quote')
      expect(page.body).toContain('body.anchor=pending.anchor')
      expect(page.body).toContain('body.quote=pending.quote')
      expect(page.body).toContain('viewerId')
      expect(page.body).toContain('canModerate')
      expect(page.body).toContain('op:"resolve"')
      expect(page.body).toContain('Delete thread')
      expect(page.body).toContain('EventSource')
      expect(page.body).toContain('/comments/events?t=')
      expect(page.body).toContain('revealAnchor')
      expect(page.body).toContain('scrollIntoView')
      expect(page.body).toContain('msc-flash')
      expect(page.body).toContain('function hashThread')
      expect(page.body).toContain('function threadURL')
      expect(page.body).toContain('addEventListener("hashchange",openHash)')
      expect(page.body).toContain('function focusThread')
      expect(page.body).toContain('Copy link')
      expect(page.body).toContain('Link copied')
      expect(page.body).toContain('#comment=')
      expect(page.body).toContain('Comment not found')

      const m = /<div id="magpie-share-comments"[^>]*><\/div><script>([\s\S]*?)<\/script>/.exec(
        page.body,
      )
      expect(m).toBeTruthy()
      expect(() => new Function(m![1]!)).not.toThrow()

      const withoutComments = await publishArtifact(
        { html: '<!doctype html><html><body><p>No comments</p></body></html>' },
        caller,
      )
      const plainShare = await callArtifactsMcpTool(
        'share_artifact',
        { id: withoutComments.meta.id },
        caller,
      )
      const plainId = (plainShare.structuredContent as { shareId: string }).shareId
      const plainPage = await server.inject({
        method: 'GET',
        url: `/s/${plainId}/`,
        headers: { accept: 'text/html' },
      })
      expect(plainPage.statusCode).toBe(200)
      expect(plainPage.body).not.toContain('id="magpie-share-comments"')
    } finally {
      await server.close()
    }
  })
})
