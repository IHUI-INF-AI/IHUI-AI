// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, promises as fs, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import {
  deleteArtifact,
  publishArtifact,
  readArtifact,
  readArtifactMeta,
} from '../src/services/relay-magpie-artifacts.js'
import { listCommentThreads } from '../src/services/relay-magpie-artifacts-comments.js'
import {
  artifactDraftDir,
  artifactDraftFingerprint,
} from '../src/services/relay-magpie-artifacts-drafts.js'
import { artifactShellToken } from '../src/services/relay-magpie-artifacts-runtime.js'
import { ARTIFACT_SHELL_JS } from '../src/services/relay-magpie-artifacts-shell.js'
import {
  resetArtifactSend,
  setArtifactSendAdapters,
  type AgentRunInput,
  type AgentRunner,
} from '../src/services/relay-magpie-artifacts-send.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-drafts-'))
  prevDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
  resetArtifactSend()
  setArtifactSendAdapters({ sessions: () => [] })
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

async function waitFor(check: () => Promise<boolean>, ms = 12000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (await check()) return
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('timed out waiting for condition')
}

describe('Magpie Artifacts draft changes', () => {
  it('edits a draft copy, shows the diff, checks the sum and publishes with Use it', async () => {
    const calls: AgentRunInput[] = []
    setArtifactSendAdapters({
      look: (ag) => (ag === 'claude' ? '/bin/claude' : ''),
      run: (async (input: AgentRunInput) => {
        calls.push(input)
        await fs.writeFile(
          join(input.cwd, 'index.html'),
          '<!doctype html><html><head><title>Draft page</title></head><body><h1>New</h1></body></html>',
        )
        await fs.writeFile(join(input.cwd, 'style.css'), 'h1{color:blue}')
        await fs.unlink(join(input.cwd, 'app.js'))
        return {
          stdout: JSON.stringify({ result: 'Changed the heading.' }),
          stderr: '',
          code: 0,
        }
      }) as AgentRunner,
    })
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><head><title>Draft page</title></head><body><h1>Old</h1></body></html>',
        files: { 'app.js': { text: 'console.log(1)' } },
        capabilities: { comments: {} },
      },
      { agent: 'claude-cli', dir: root },
    )
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const created = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Change the heading',
        send: true,
        agent: 'claude',
      })
      expect(created.status).toBe(200)
      const tid = String(created.json.threadId)
      await waitFor(async () => {
        const t = (await listCommentThreads(id)).find((x) => x.id === tid)
        return t?.run?.state === 'done'
      })
      const thread = (await listCommentThreads(id)).find((x) => x.id === tid)!
      expect(thread.draft).toMatchObject({ changes: true, baseVersion: 1, agent: 'claude' })
      expect(thread.run).toMatchObject({ agent: 'claude', state: 'done' })
      expect(calls[0]!.cwd).toBe(artifactDraftDir(id, tid))
      expect(calls[0]!.prompt).toContain(artifactDraftDir(id, tid))
      expect(calls[0]!.prompt).toContain('Do not publish the page')
      expect(calls[0]!.prompt).not.toContain('publish it again as the same artifact')
      expect((await readArtifactMeta(id)).versions).toHaveLength(1)
      expect(await fs.readFile(join(artifactDraftDir(id, tid), 'index.html'), 'utf8')).toContain(
        '<h1>New</h1>',
      )

      const changes = await postJson(base, { t: shell, op: 'changes', thread: tid })
      expect(changes.status).toBe(200)
      const files = changes.json.files as Array<{
        name: string
        much?: boolean
        rows?: Array<{ k: string; t?: string }>
      }>
      expect(files.map((f) => f.name)).toEqual(['index.html', 'app.js', 'style.css'])
      expect(JSON.stringify(files[0]!.rows)).toContain('New')
      const sum = String(changes.json.sum)
      expect(sum).toHaveLength(64)

      const wrong = await postJson(base, { t: shell, op: 'use', thread: tid, sum: 'bad' })
      expect(wrong.status).toBe(409)
      expect((wrong.json.error as Record<string, unknown>).code).toBe('changed')

      const used = await postJson(base, { t: shell, op: 'use', thread: tid, sum })
      expect(used.status).toBe(200)
      expect(used.json.version).toBe(2)
      const meta = await readArtifactMeta(id)
      expect(meta.versions).toHaveLength(2)
      expect(meta.versions[1]!.agent).toBe('claude-cli')
      expect(meta.versions[1]!.label).toBe('Change the heading')
      expect((meta.versions[1]!.files ?? []).map((f) => f.path)).toEqual(['style.css'])
      expect((await readArtifact(id)).html).toContain('<h1>New</h1>')
      const done = (await listCommentThreads(id)).find((x) => x.id === tid)!
      expect(done.draft).toBeUndefined()
      expect(done.run).toMatchObject({ state: 'done', version: 2 })
      expect(existsSync(artifactDraftDir(id, tid))).toBe(false)
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })

  it('marks a no-op run as changed nothing and Discard removes a draft without publishing', async () => {
    let mode: 'none' | 'edit' = 'none'
    setArtifactSendAdapters({
      look: (ag) => (ag === 'claude' ? '/bin/claude' : ''),
      run: (async (input: AgentRunInput) => {
        if (mode === 'edit') {
          await fs.writeFile(
            join(input.cwd, 'index.html'),
            '<!doctype html><html><body><h1>Edited</h1></body></html>',
          )
        }
        return { stdout: JSON.stringify({ result: 'Done.' }), stderr: '', code: 0 }
      }) as AgentRunner,
    })
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><body><h1>Original</h1></body></html>',
        capabilities: { comments: {} },
      },
      { agent: 'claude-cli', dir: root },
    )
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const first = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Just a question?',
        send: true,
        agent: 'claude',
      })
      const tid1 = String(first.json.threadId)
      await waitFor(async () => {
        const t = (await listCommentThreads(id)).find((x) => x.id === tid1)
        return t?.run?.state === 'done'
      })
      const t1 = (await listCommentThreads(id)).find((x) => x.id === tid1)!
      expect(t1.draft).toMatchObject({ changes: false, baseVersion: 1, agent: 'claude' })
      expect(existsSync(artifactDraftDir(id, tid1))).toBe(false)

      mode = 'edit'
      const second = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Try an edit',
        send: true,
        agent: 'claude',
      })
      const tid2 = String(second.json.threadId)
      await waitFor(async () => {
        const t = (await listCommentThreads(id)).find((x) => x.id === tid2)
        return t?.run?.state === 'done'
      })
      const t2 = (await listCommentThreads(id)).find((x) => x.id === tid2)!
      expect(t2.draft).toMatchObject({ changes: true, baseVersion: 1, agent: 'claude' })
      const changes = await postJson(base, { t: shell, op: 'changes', thread: tid2 })
      const discarded = await postJson(base, {
        t: shell,
        op: 'discard',
        thread: tid2,
        sum: String(changes.json.sum),
      })
      expect(discarded.status).toBe(200)
      expect((await readArtifactMeta(id)).versions).toHaveLength(1)
      expect((await listCommentThreads(id)).find((x) => x.id === tid2)!.draft).toBeUndefined()
      expect(existsSync(artifactDraftDir(id, tid2))).toBe(false)
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })

  it('refuses to use a draft after the artifact publishes a newer version', async () => {
    setArtifactSendAdapters({
      look: (ag) => (ag === 'claude' ? '/bin/claude' : ''),
      run: (async (input: AgentRunInput) => {
        await fs.writeFile(
          join(input.cwd, 'index.html'),
          '<!doctype html><html><body><h1>Draft</h1></body></html>',
        )
        return { stdout: JSON.stringify({ result: 'Drafted.' }), stderr: '', code: 0 }
      }) as AgentRunner,
    })
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><body><h1>One</h1></body></html>',
        capabilities: { comments: {} },
      },
      { agent: 'claude-cli', dir: root },
    )
    const id = pub.meta.id
    const shell = await artifactShellToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const created = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Draft this',
        send: true,
        agent: 'claude',
      })
      const tid = String(created.json.threadId)
      await waitFor(async () => {
        const t = (await listCommentThreads(id)).find((x) => x.id === tid)
        return t?.run?.state === 'done'
      })
      const changes = await postJson(base, { t: shell, op: 'changes', thread: tid })
      const sum = String(changes.json.sum)
      expect(await artifactDraftFingerprint(id, tid, 1)).toBe(sum)
      await publishArtifact(
        {
          id,
          version: 1,
          html: '<!doctype html><html><body><h1>Live two</h1></body></html>',
        },
        { agent: 'claude-cli' },
      )
      const stale = await postJson(base, { t: shell, op: 'changes', thread: tid })
      expect(stale.status).toBe(409)
      expect((stale.json.error as Record<string, unknown>).code).toBe('changed')
      const refused = await postJson(base, { t: shell, op: 'use', thread: tid, sum })
      expect(refused.status).toBe(409)
      expect((refused.json.error as Record<string, unknown>).code).toBe('changed')
      expect((await readArtifact(id)).html).toContain('Live two')
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })

  it('renders draft status, See the change and the Changes drawer in the viewer shell', () => {
    expect(ARTIFACT_SHELL_JS).toContain('function openChanges(id)')
    expect(ARTIFACT_SHELL_JS).toContain('api("changes",{thread:id})')
    expect(ARTIFACT_SHELL_JS).toContain('api(op,{thread:id,sum:sum})')
    expect(ARTIFACT_SHELL_JS).toContain('"See the change"')
    expect(ARTIFACT_SHELL_JS).toContain('" is done"')
    expect(ARTIFACT_SHELL_JS).toContain('" changed nothing"')
    expect(ARTIFACT_SHELL_JS).toContain('Too much changed to show here.')
    expect(ARTIFACT_SHELL_JS).toContain('The page has changed since, and this no longer fits it.')
    expect(ARTIFACT_SHELL_JS).toContain('The page has changed. Look again.')
    expect(ARTIFACT_SHELL_JS).toContain('"Discard"')
    expect(ARTIFACT_SHELL_JS).toContain('"Use it"')
    expect(ARTIFACT_SHELL_JS).toContain('openChanges(t.id)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
