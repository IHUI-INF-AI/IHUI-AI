import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, mkdtempSync, promises as fs, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify from 'fastify'
import magpieArtifactsPageRoutes from '../src/routes/magpie-artifacts-page.js'
import { deleteArtifact, publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { artifactDraftDir } from '../src/services/relay-magpie-artifacts-drafts.js'
import {
  listCommentThreads,
  startCommentThread,
} from '../src/services/relay-magpie-artifacts-comments.js'
import {
  ARTIFACT_RUNTIME_JS,
  artifactPageToken,
  artifactShellToken,
} from '../src/services/relay-magpie-artifacts-runtime.js'
import {
  agyResult,
  artifactSendState,
  commentAgentInfo,
  opencodeText,
  publisherSessionFor,
  resetArtifactSend,
  saidLine,
  sendAgentOf,
  sendPrompt,
  sendThreadToAgent,
  setArtifactSendAdapters,
  type AgentRunInput,
  type AgentRunner,
} from '../src/services/relay-magpie-artifacts-send.js'

let root = ''
let prevDir: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-artifacts-send-'))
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

async function waitFor(check: () => Promise<boolean>, ms = 8000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < ms) {
    if (await check()) return
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('timed out waiting for condition')
}

function deferred<T>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('Magpie Artifacts send to agent', () => {
  it('maps publishers, picks installed agents and builds the prompt', async () => {
    expect(sendAgentOf('claude-cli')).toBe('claude')
    expect(sendAgentOf('claude-code')).toBe('claude')
    expect(sendAgentOf('opencode/1.2')).toBe('opencode')
    expect(sendAgentOf('pi-client')).toBe('pi')
    expect(sendAgentOf('dsh-mcp-client')).toBe('dsh')
    expect(sendAgentOf('antigravity-client')).toBe('agy')
    expect(sendAgentOf('someone-else')).toBe('')

    const installed = new Set(['claude', 'codex'])
    setArtifactSendAdapters({ look: (ag) => (installed.has(ag) ? `/bin/${ag}` : '') })
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><head><title>Fix page</title></head><body>x</body></html>',
        capabilities: { comments: {} },
      },
      { agent: 'claude-cli', dir: root },
    )
    expect(pub.meta.versions[0]!.cwd).toBe(root)
    const info = commentAgentInfo(pub.meta)
    expect(info.can).toBe('available')
    expect(info.id).toBe('claude')
    expect(info.agents).toEqual([
      { id: 'claude', name: 'Claude Code' },
      { id: 'codex', name: 'Codex' },
    ])

    setArtifactSendAdapters({ look: () => '' })
    expect(commentAgentInfo(pub.meta)).toEqual({ can: 'no_session' })

    const prompt = sendPrompt(pub.meta, {
      id: 't_1',
      version: 2,
      author: 'owner',
      created: new Date().toISOString(),
      label: 'Submit button',
      anchor: { path: 'body > button', x: 0.5, y: 0.5 },
      quote: 'Save draft',
      detail: 'Too small',
      comments: [
        { id: 'c_1', author: 'owner', text: 'First note', at: '' },
        { id: 'c_2', author: 'agent:claude', agent: 'claude', text: 'Did half', at: '' },
        { id: 'c_3', author: 'owner', text: 'Make it blue', at: '' },
      ],
    })
    expect(prompt).toContain(`artifact ${pub.meta.id}, version 2`)
    expect(prompt).toContain('at "Submit button" (element "body > button")')
    expect(prompt).toContain('Selected text there: "Save draft"')
    expect(prompt).toContain('About the spot: "Too small"')
    expect(prompt).toContain('- Person: First note')
    expect(prompt).toContain('- You: Did half')
    expect(prompt).toContain('The latest comment:\n\nMake it blue')
    expect(prompt).toContain(`publish it again as the same artifact (id ${pub.meta.id})`)

    expect(
      opencodeText(
        '{"type":"text","part":{"type":"text","text":"old"}}\n{"type":"tool_use"}\n{"type":"text","part":{"type":"text","text":"new"}}',
      ),
    ).toBe('new')
    expect(
      agyResult('{"event":"result","result":{"status":"SUCCESS","response":"hello"}}'),
    ).toEqual({ result: { status: 'SUCCESS', response: 'hello' }, ok: true })
    expect(saidLine('line one\n[1207/011500.123:ERROR:disk_cache.cc(293)] noise\n')).toBe(
      'line one',
    )
    expect(ARTIFACT_RUNTIME_JS).toContain('canSendToClaude')
  })

  it('queues one run per artifact, posts the answer, stops waiting and working runs, and refuses unavailable agents', async () => {
    const gates: Array<
      ReturnType<typeof deferred<{ stdout: string; stderr: string; code: number | null }>>
    > = []
    const calls: AgentRunInput[] = []
    const installed = new Set(['claude', 'codex'])
    setArtifactSendAdapters({
      look: (ag) => (installed.has(ag) ? `/bin/${ag}` : ''),
      run: ((input: AgentRunInput) => {
        calls.push(input)
        const d = deferred<{ stdout: string; stderr: string; code: number | null }>()
        gates.push(d)
        input.signal.addEventListener('abort', () =>
          d.reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
        )
        return d.promise
      }) as AgentRunner,
    })
    const pub = await publishArtifact(
      {
        html: '<!doctype html><html><body>send page</body></html>',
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
      const list0 = await postJson(base, { t: shell, op: 'list' })
      expect(list0.status).toBe(200)
      expect(list0.json.version).toBe(1)
      expect(list0.json.me).toBe('owner')
      expect(list0.json.agent).toMatchObject({ id: 'claude', can: 'available' })
      expect(list0.json.customAnchors).toBe(false)

      const can = await postJson(base, { t: shell, op: 'can' })
      expect(can.json).toEqual({ can: 'available', role: 'shell' })

      const created = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Please fix the title',
        send: true,
        agent: 'codex',
      })
      expect(created.status).toBe(200)
      expect(created.json.run).toBe('working')
      const firstThreadId = String(created.json.threadId)
      const thread0 = (created.json.thread as { comments: Array<{ sent?: boolean }> }).comments[0]!
      expect(thread0.sent).toBe(true)

      await waitFor(async () => calls.length === 1)
      expect(calls[0]!.agent).toBe('codex')
      expect(calls[0]!.cwd).toBe(artifactDraftDir(id, firstThreadId))
      expect(calls[0]!.prompt).toContain('Do not publish the page')
      const codexArgs = calls[0]!.args
      expect(codexArgs.slice(0, 1)).toEqual(['exec'])
      expect(codexArgs).toContain('--skip-git-repo-check')
      expect(codexArgs).toContain('-')
      // codex 读取 -o 文件；这里让假运行器写出答案文件
      const outAt = codexArgs.indexOf('-o')
      await fs.writeFile(codexArgs[outAt + 1]!, 'Fixed the title.')
      gates[0]!.resolve({ stdout: '', stderr: '', code: 0 })
      await waitFor(async () => {
        const ts = await listCommentThreads(id)
        return ts[0]?.run?.state === 'done'
      })
      const doneThread = (await listCommentThreads(id))[0]!
      expect(doneThread.run).toMatchObject({ agent: 'codex', state: 'done' })
      const agentReply = doneThread.comments.at(-1)!
      expect(agentReply).toMatchObject({
        author: 'agent:codex',
        agent: 'codex',
        text: 'Fixed the title.',
      })

      // 新线程发给 codex 再次运行，同制品第二个线程排队；Stop 取消排队
      const second = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Second thread',
        send: true,
        agent: 'codex',
      })
      const tid2 = String(second.json.threadId)
      await waitFor(async () => calls.length === 2)
      const third = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Third thread waits',
        send: true,
        agent: 'codex',
      })
      const tid3 = String(third.json.threadId)
      expect(third.json.run).toBe('waiting')
      expect(artifactSendState(id).queue).toHaveLength(1)
      const stoppedWaiting = await postJson(base, { t: shell, op: 'stop', tid: tid3 })
      expect(stoppedWaiting.status).toBe(200)
      expect(artifactSendState(id).queue).toHaveLength(0)
      const tsAfterStop = await listCommentThreads(id)
      expect(tsAfterStop.find((t) => t.id === tid3)?.run).toBeUndefined()

      // 停止运行中的第二轮：run 清掉，不写代理回复
      await postJson(base, { t: shell, op: 'stop', tid: tid2 })
      await waitFor(async () => {
        const ts = await listCommentThreads(id)
        const t2 = ts.find((t) => t.id === tid2)
        return !t2?.run && artifactSendState(id).busy === false
      })
      const t2Final = (await listCommentThreads(id)).find((t) => t.id === tid2)!
      expect(t2Final.comments).toHaveLength(1)

      // 失败运行写 failed，不写代理回复
      setArtifactSendAdapters({
        look: (ag) => (installed.has(ag) ? `/bin/${ag}` : ''),
        run: (async () => ({ stdout: '', stderr: 'boom line\n', code: 1 })) as AgentRunner,
      })
      const failCreate = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Will fail',
        send: true,
      })
      const tidFail = String(failCreate.json.threadId)
      await waitFor(async () => {
        const ts = await listCommentThreads(id)
        return ts.find((t) => t.id === tidFail)?.run?.state === 'failed'
      })
      const failed = (await listCommentThreads(id)).find((t) => t.id === tidFail)!
      expect(failed.run?.error).toBe('boom line')
      expect(failed.comments).toHaveLength(1)

      // Try again (send op) 重试，显式选 codex；成功回复
      setArtifactSendAdapters({
        look: (ag) => (installed.has(ag) ? `/bin/${ag}` : ''),
        run: (async () => ({
          stdout: JSON.stringify({ result: 'Retried fine' }),
          stderr: '',
          code: 0,
        })) as AgentRunner,
      })
      const retry = await postJson(base, {
        t: shell,
        op: 'send',
        tid: tidFail,
        agent: 'claude',
      })
      expect(retry.status).toBe(200)
      expect(retry.json).toMatchObject({ ok: true, agent: 'claude', state: 'working' })
      await waitFor(async () => {
        const ts = await listCommentThreads(id)
        return ts.find((t) => t.id === tidFail)?.run?.state === 'done'
      })
      const retried = (await listCommentThreads(id)).find((t) => t.id === tidFail)!
      expect(retried.comments.at(-1)).toMatchObject({
        author: 'agent:claude',
        text: 'Retried fine',
      })

      // 没有安装任何代理：报 claude_unavailable，且不写评论
      setArtifactSendAdapters({ look: () => '' })
      const before = (await listCommentThreads(id)).length
      const none = await postJson(base, { t: shell, op: 'create', text: 'Nobody home', send: true })
      expect(none.status).toBe(400)
      expect((none.json.error as Record<string, unknown>).code).toBe('claude_unavailable')
      expect((await listCommentThreads(id)).length).toBe(before)

      setArtifactSendAdapters({ look: (ag) => (ag === 'claude' ? '/bin/claude' : '') })
      const notInstalled = await postJson(base, {
        t: shell,
        op: 'create',
        text: 'Pick codex',
        send: true,
        agent: 'codex',
      })
      expect(notInstalled.status).toBe(400)
      expect((notInstalled.json.error as Record<string, unknown>).code).toBe('claude_unavailable')
      expect((await listCommentThreads(id)).length).toBe(before)
    } finally {
      await app.close()
      await deleteArtifact(id)
    }
  })

  it('honours composer_only pages, customAnchors stop and page token boundaries', async () => {
    setArtifactSendAdapters({ look: () => '' })
    const pub = await publishArtifact({
      html: '<!doctype html><html><body>comments flags</body></html>',
      capabilities: { comments: { composer_only: true } },
    })
    const id = pub.meta.id
    const page = await artifactPageToken(id)
    const app = Fastify()
    await app.register(magpieArtifactsPageRoutes as never)
    await app.ready()
    const addr = await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `${addr}/a/${id}/_api/comments`
    try {
      const canPage = await postJson(base, { t: page, op: 'can' })
      expect(canPage.status).toBe(403)
      expect((canPage.json.error as Record<string, unknown>).code).toBe('not_granted')
      expect(String((canPage.json.error as Record<string, unknown>).message)).toContain(
        'composer_only',
      )
      const composerShell = await (
        await fetch(`${addr}/a/${id}/`, { headers: { 'sec-fetch-dest': 'document' } })
      ).text()
      expect(composerShell).toContain('"composerOnly":true')

      const pub2 = await publishArtifact({
        html: '<!doctype html><html><body>anchors</body></html>',
        capabilities: { comments: { customAnchors: true } },
      })
      const id2 = pub2.meta.id
      const page2 = await artifactPageToken(id2)
      const shell2 = await artifactShellToken(id2)
      const base2 = `${addr}/a/${id2}/_api/comments`
      const anchorsShell = await (
        await fetch(`${addr}/a/${id2}/`, { headers: { 'sec-fetch-dest': 'document' } })
      ).text()
      expect(anchorsShell).toContain('"customAnchors":true')
      const list = await postJson(base2, { t: shell2, op: 'list' })
      expect(list.json.customAnchors).toBe(true)
      const created = await postJson(base2, { t: shell2, op: 'create', text: 'stop me' })
      const tid = String((created.json.thread as { id: string }).id)
      const denied = await postJson(base2, { t: page2, op: 'stop', tid })
      expect(denied.status).toBe(403)
      const allowed = await postJson(base2, { t: page2, op: 'stop', tid, page: true })
      expect(allowed.status).toBe(200)
      const writePage = await postJson(base2, { t: page2, op: 'create', text: 'page write' })
      expect(writePage.status).toBe(403)
      expect((writePage.json.error as Record<string, unknown>).code).toBe('consent_required')
      const pageSend = await postJson(base2, { t: page2, op: 'send', tid })
      expect(pageSend.status).toBe(403)

      await deleteArtifact(id)
      await deleteArtifact(id2)
    } finally {
      await app.close()
    }
  })

  it('resumes the publisher session and falls back when dsh or agy rejects it', async () => {
    const all = new Set(['claude', 'codex', 'opencode', 'pi', 'dsh', 'agy'])
    const calls: AgentRunInput[] = []
    const now = new Date().toISOString()
    let sessionHits: Record<string, Array<{ id: string; cwd?: string; time?: string }>> = {}
    let dshCalls = 0
    let agyCalls = 0
    let agySettingsSeen = ''
    let agySettingsPath = ''
    setArtifactSendAdapters({
      look: (ag) => (all.has(ag) ? `/bin/${ag}` : ''),
      sessions: (q) => sessionHits[q.agent] ?? [],
      run: (async (input: AgentRunInput) => {
        calls.push(input)
        if (input.agent === 'claude') {
          return { stdout: JSON.stringify({ result: 'claude resumed ok' }), stderr: '', code: 0 }
        }
        if (input.agent === 'dsh') {
          dshCalls++
          if (dshCalls === 1)
            return { stdout: '', stderr: 'dsh: session "dsh-sess" busy\n', code: 1 }
          return { stdout: 'dsh new ok\n', stderr: '', code: 0 }
        }
        if (input.agent === 'agy') {
          agyCalls++
          const si = input.args.indexOf('--settings')
          agySettingsPath = input.args[si + 1] ?? ''
          agySettingsSeen = readFileSync(agySettingsPath, 'utf8')
          if (agyCalls === 1) {
            return {
              stdout:
                JSON.stringify({
                  event: 'result',
                  result: { status: 'ERROR', error: 'conversation "agy-conv" not found' },
                }) + '\n',
              stderr: '',
              code: 0,
            }
          }
          return {
            stdout:
              JSON.stringify({
                event: 'result',
                result: { status: 'SUCCESS', response: 'agy new ok' },
              }) + '\n',
            stderr: '',
            code: 0,
          }
        }
        return { stdout: '', stderr: 'unexpected agent', code: 1 }
      }) as AgentRunner,
    })

    const runAndWait = async (id: string, tid: string, agent: 'claude' | 'dsh' | 'agy') => {
      await sendThreadToAgent(id, tid, agent, process.env)
      await waitFor(async () => {
        const ts = await listCommentThreads(id)
        return ts.find((t) => t.id === tid)?.run?.state === 'done'
      })
      return (await listCommentThreads(id)).find((t) => t.id === tid)!
    }

    const pubClaude = await publishArtifact(
      {
        html: '<!doctype html><html><body>claude page</body></html>',
        capabilities: { comments: {} },
      },
      { agent: 'claude-cli', dir: root },
    )
    expect(publisherSessionFor(pubClaude.meta, 'claude')).toEqual({ id: '' })
    sessionHits = { claude: [{ id: 'claude-sess', cwd: join(root, 'other'), time: now }] }
    expect(publisherSessionFor(pubClaude.meta, 'claude')).toEqual({ id: '' })
    sessionHits = { claude: [{ id: 'claude-sess', cwd: root, time: now }] }
    expect(publisherSessionFor(pubClaude.meta, 'claude')).toEqual({ id: 'claude-sess', cwd: root })
    expect(publisherSessionFor(pubClaude.meta, 'codex')).toEqual({ id: '' })
    const claudeThread = await startCommentThread(
      pubClaude.meta.id,
      { text: 'resume me', sent: true },
      process.env,
    )
    const claudeDone = await runAndWait(pubClaude.meta.id, claudeThread.id, 'claude')
    const claudeCall = calls.find((c) => c.agent === 'claude')!
    expect(claudeCall.cwd).toBe(artifactDraftDir(pubClaude.meta.id, claudeThread.id))
    expect(claudeCall.args).toContain('--resume')
    expect(claudeCall.args).toContain('claude-sess')
    expect(claudeDone.comments.at(-1)?.text).toBe('claude resumed ok')

    const pubDsh = await publishArtifact(
      { html: '<!doctype html><html><body>dsh page</body></html>', capabilities: { comments: {} } },
      { agent: 'dsh-mcp-client', dir: root },
    )
    sessionHits = { dsh: [{ id: 'dsh-sess', cwd: root, time: now }] }
    const dshThread = await startCommentThread(
      pubDsh.meta.id,
      { text: 'dsh me', sent: true },
      process.env,
    )
    const dshDone = await runAndWait(pubDsh.meta.id, dshThread.id, 'dsh')
    const dshArgs = calls.filter((c) => c.agent === 'dsh').map((c) => c.args)
    expect(dshArgs[0]).toEqual(['--profile', 'headless', '--session-id', 'dsh-sess'])
    expect(dshArgs[1]).toEqual(['--profile', 'headless'])
    expect(dshDone.comments.at(-1)?.text).toBe('dsh new ok')

    const pubAgy = await publishArtifact(
      { html: '<!doctype html><html><body>agy page</body></html>', capabilities: { comments: {} } },
      { agent: 'antigravity-client', dir: root },
    )
    sessionHits = { agy: [{ id: 'agy-conv', cwd: root, time: now }] }
    const agyThread = await startCommentThread(
      pubAgy.meta.id,
      { text: 'agy me', sent: true },
      process.env,
    )
    const agyDone = await runAndWait(pubAgy.meta.id, agyThread.id, 'agy')
    const agyArgs = calls.filter((c) => c.agent === 'agy').map((c) => c.args)
    expect(agyArgs[0]).toContain('--conversation')
    expect(agyArgs[0]).toContain('agy-conv')
    expect(agyArgs[1]).not.toContain('--conversation')
    const settings = JSON.parse(agySettingsSeen) as {
      permissions: { allow: string[] }
    }
    expect(settings.permissions.allow).toContain('write_file(*)')
    expect(settings.permissions.allow).toContain('mcp(magpie/publish_artifact)')
    expect(existsSync(agySettingsPath)).toBe(false)
    expect(agyDone.comments.at(-1)?.text).toBe('agy new ok')
  })
})
