import { describe, expect, it } from 'vitest'
import {
  ARTIFACT_SHELL_JS,
  artifactShellHtml,
} from '../src/services/relay-magpie-artifacts-shell.js'

type Handler = (event: {
  key?: string
  target?: unknown
  preventDefault: () => void
  stopPropagation: () => void
}) => void

interface FakeEl {
  hidden: boolean
  disabled: boolean
  textContent: string
  addEventListener: (type: string, fn: Handler) => void
  fire: (type: string, event?: Partial<Parameters<Handler>[0]>) => void
}

function fakeEl(hidden = false): FakeEl {
  const handlers: Record<string, Handler[]> = {}
  const el: FakeEl = {
    hidden,
    disabled: false,
    textContent: '',
    addEventListener(type, fn) {
      ;(handlers[type] ??= []).push(fn)
    },
    fire(type, event) {
      for (const fn of handlers[type] ?? []) {
        fn({ preventDefault() {}, stopPropagation() {}, ...event })
      }
    },
  }
  return el
}

const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve()
  await new Promise((resolve) => setImmediate(resolve))
}

function harness(options: { tools?: string[]; resources?: boolean; prompts?: boolean } = {}) {
  const nodes = {
    mg: fakeEl(true),
    mgTitle: fakeEl(),
    mgMeta: fakeEl(),
    mgAllow: fakeEl(),
    mgDeny: fakeEl(),
    mgOnce: fakeEl(true),
    mgAlways: fakeEl(true),
  }
  const docHandlers: Record<string, Handler[]> = {}
  const documentStub = {
    getElementById: (id: string) => (nodes as Record<string, FakeEl>)[id] ?? null,
    addEventListener(type: string, fn: Handler) {
      ;(docHandlers[type] ??= []).push(fn)
    },
    removeEventListener(type: string, fn: Handler) {
      docHandlers[type] = (docHandlers[type] ?? []).filter((x) => x !== fn)
    },
  }
  const store = new Map<string, string>()
  const localStorageStub = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
  }
  const manifest: { tools: string[]; resources?: boolean; prompts?: boolean } = {
    tools: [...(options.tools ?? ['echo', 'read'])],
  }
  if (options.resources) manifest.resources = true
  if (options.prompts) manifest.prompts = true
  let connected = true
  const calls: Array<Record<string, unknown>> = []
  const posted: Array<Record<string, unknown>> = []
  const frame = {
    contentWindow: {
      postMessage: (message: Record<string, unknown>) => {
        posted.push(message)
      },
    },
  }
  let permPushes = 0
  const resp = (status: number, body: unknown) => ({
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(JSON.stringify(body)),
  })
  const approval = (server: string) =>
    resp(403, {
      error: {
        code: 'approval_required',
        message: 'the viewer has not allowed this',
        server,
        retryable: true,
      },
    })
  const fetchStub = (url: string, init: { body: string }) => {
    expect(url).toBe('/a/art1/_api/mcp')
    const body = JSON.parse(init.body) as Record<string, unknown>
    calls.push(body)
    const op = String(body.op || '')
    if (op === 'list') {
      return Promise.resolve(
        resp(200, {
          servers: connected
            ? [
                {
                  server: 'demo',
                  kind: 'connector',
                  authStatus: 'connected',
                  tools: manifest.tools.map((name) => ({ name, description: 'd ' + name })),
                },
              ]
            : [],
          manifest: [{ server: 'demo', ...manifest }],
        }),
      )
    }
    if (op === 'call' || op === 'describe') {
      const allowed = body.allowed as { tools?: string[] } | undefined
      const tool = String(body.tool || '')
      if (!allowed || !Array.isArray(allowed.tools) || !allowed.tools.includes(tool)) {
        return Promise.resolve(approval('demo'))
      }
      return Promise.resolve(
        resp(200, {
          result: {
            ok: tool,
            watch: !!body.watch,
            files: !!body.files,
            input: body.input,
          },
        }),
      )
    }
    if (op === 'list_resources' || op === 'read_resource') {
      const allowed = body.allowed as { resources?: boolean } | undefined
      if (!allowed || allowed.resources !== true) return Promise.resolve(approval('demo'))
      return Promise.resolve(
        resp(200, { result: { resources: [{ uri: 'file:///a.txt', name: 'a.txt' }] } }),
      )
    }
    if (op === 'list_prompts' || op === 'get_prompt') {
      const allowed = body.allowed as { prompts?: boolean } | undefined
      if (!allowed || allowed.prompts !== true) return Promise.resolve(approval('demo'))
      return Promise.resolve(resp(200, { result: { prompts: [{ name: 'summarize' }] } }))
    }
    return Promise.resolve(approval('demo'))
  }
  const timers: Array<{ fn: () => void; ms: number }> = []
  const setTimeoutStub = (fn: () => void, ms: number) => {
    if (ms <= 500) {
      fn()
      return 0
    }
    timers.push({ fn, ms })
    return timers.length
  }
  const S = {
    id: 'art1',
    api: '/a/art1',
    token: 'tk',
    title: 'Demo',
    mcp: {
      servers: [
        {
          server: 'demo',
          tools: [...manifest.tools],
          ...(options.resources ? { resources: true } : {}),
          ...(options.prompts ? { prompts: true } : {}),
        },
      ],
    },
  }
  const start = ARTIFACT_SHELL_JS.indexOf('function mgEl(id){return document.getElementById(id)}')
  const end = ARTIFACT_SHELL_JS.indexOf('\nfunction setStatus(t){statusEl.textContent=t||""}')
  expect(start).toBeGreaterThan(-1)
  expect(end).toBeGreaterThan(start)
  const source = ARTIFACT_SHELL_JS.slice(start, end)
  const api = new Function(
    'document',
    'localStorage',
    'frame',
    'S',
    'shown',
    'permPush',
    'fconsent',
    'ensureFilesConsent',
    'fetch',
    'setTimeout',
    'clearTimeout',
    `${source}
return {
  handleMcpMsg: handleMcpMsg,
  ensureMcpConsent: ensureMcpConsent,
  mcpGrantState: mcpGrantState,
  mcpRecGet: mRecGet,
  mcpEntry: mcpEntry,
  mcpWordList: mcpWordList,
  cancelMcp: cancelMcp
}`,
  )(
    documentStub,
    localStorageStub,
    frame,
    S,
    2,
    () => {
      permPushes += 1
    },
    () => 'prompt',
    () => Promise.reject(new Error('not used')),
    fetchStub,
    setTimeoutStub,
    () => {},
  ) as {
    handleMcpMsg: (message: Record<string, unknown>) => void
    ensureMcpConsent: (server: string) => Promise<boolean>
    mcpGrantState: (server: string) => string
    mcpRecGet: (server: string) => Record<string, unknown> | null
    mcpEntry: (server: string) => Record<string, unknown> | null
    mcpWordList: (record: Record<string, unknown>) => string[]
    cancelMcp: (req: number) => void
  }
  return {
    nodes,
    store,
    manifest,
    calls,
    posted,
    timers,
    api,
    setConnected: (value: boolean) => {
      connected = value
    },
    permPushes: () => permPushes,
    last: () => posted[posted.length - 1]!,
  }
}

const key = 'magpie.artifact.art1.mcp:demo'

describe('Magpie Artifacts viewer MCP scoped consent', () => {
  it('asks once per tool, keeps partial grants and widens them to the manifest', async () => {
    const h = harness()
    h.api.handleMcpMsg({
      req: 1,
      op: 'call',
      server: 'demo',
      tool: 'echo',
      ask: true,
      input: { q: 1 },
    })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    expect(h.nodes.mgTitle.textContent).toBe('Let Demo use demo?')
    expect(h.nodes.mgMeta.textContent).toContain('It can run echo as you.')
    expect(h.nodes.mgOnce.hidden).toBe(false)
    expect(h.nodes.mgAlways.hidden).toBe(false)
    expect(h.nodes.mgAlways.textContent).toBe('Always allow echo')

    h.nodes.mgOnce.fire('click')
    await flush()
    let res = h.last()
    expect(res).toMatchObject({ t: 'mcp-response', req: 1 })
    expect(res.error).toBeUndefined()
    expect((res.result as { result: { ok: string } }).result.ok).toBe('echo')
    expect(h.store.size).toBe(0)
    let call = h.calls.find((x) => x.op === 'call')!
    expect(call).toMatchObject({
      op: 'call',
      server: 'demo',
      tool: 'echo',
      input: { q: 1 },
      watch: false,
      files: false,
      allowed: {
        kind: 'connector',
        artifact: '',
        tools: ['echo', 'read'],
        resources: false,
        prompts: false,
      },
    })

    h.api.handleMcpMsg({ req: 2, op: 'call', server: 'demo', tool: 'echo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    h.nodes.mgAlways.fire('click')
    await flush()
    expect(h.last().req).toBe(2)
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'some',
      kind: 'connector',
      artifact: '',
      tools: ['echo'],
      resources: false,
      prompts: false,
    })
    expect(h.api.mcpGrantState('demo')).toBe('prompt')

    h.api.handleMcpMsg({ req: 3, op: 'call', server: 'demo', tool: 'echo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(true)
    expect(h.last().req).toBe(3)
    expect(h.last().error).toBeUndefined()

    h.api.handleMcpMsg({ req: 4, op: 'call', server: 'demo', tool: 'read', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    expect(h.nodes.mgMeta.textContent).toContain('It can run read as you.')
    expect(h.nodes.mgAlways.textContent).toBe('Always allow read')
    const attempts = h.calls.filter(
      (x) => x.op === 'call' && x.req === undefined && x.tool === 'read',
    )
    expect(attempts.length).toBeGreaterThanOrEqual(1)
    h.nodes.mgAllow.fire('click')
    await flush()
    expect(h.last().req).toBe(4)
    expect(h.last().error).toBeUndefined()
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'granted',
      tools: ['echo', 'read'],
    })
    expect(h.api.mcpGrantState('demo')).toBe('granted')

    h.api.handleMcpMsg({ req: 5, op: 'call', server: 'demo', tool: 'read', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(true)
    expect(h.last().req).toBe(5)
    expect(h.last().error).toBeUndefined()
  })

  it('asks again when a new version adds tools, remembers single-tool grants and denials', async () => {
    const h = harness()
    h.api.handleMcpMsg({ req: 1, op: 'call', server: 'demo', tool: 'echo', ask: true })
    await flush()
    h.nodes.mgAllow.fire('click')
    await flush()
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({ g: 'granted', tools: ['echo', 'read'] })

    h.manifest.tools = ['echo', 'read', 'extra']
    h.api.handleMcpMsg({ req: 2, op: 'call', server: 'demo', tool: 'extra', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    expect(h.nodes.mgAlways.textContent).toBe('Always allow extra')
    h.nodes.mgAlways.fire('click')
    await flush()
    expect(h.last().req).toBe(2)
    expect(h.last().error).toBeUndefined()
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'granted',
      tools: ['echo', 'read', 'extra'],
    })

    h.manifest.tools = ['echo', 'read', 'extra', 'blocked']
    h.api.handleMcpMsg({ req: 3, op: 'call', server: 'demo', tool: 'blocked', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    h.nodes.mgDeny.fire('click')
    await flush()
    expect((h.last().error as { code: string }).code).toBe('not_in_manifest')
    expect(JSON.parse(h.store.get(key)!)).toEqual({ g: 'denied' })
    expect(h.api.mcpGrantState('demo')).toBe('denied')

    h.api.handleMcpMsg({ req: 4, op: 'call', server: 'demo', tool: 'echo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(true)
    expect((h.last().error as { code: string }).code).toBe('not_in_manifest')
  })

  it('filters the manifest list, never asks for watches or describes, and migrates old yes', async () => {
    const h = harness()
    h.api.handleMcpMsg({ req: 1, op: 'describe', server: 'demo', tool: 'echo' })
    await flush()
    expect((h.last().error as { code: string }).code).toBe('not_in_manifest')
    expect(h.nodes.mg.hidden).toBe(true)

    h.api.handleMcpMsg({ req: 2, op: 'call', server: 'demo', tool: 'echo', watch: true })
    await flush()
    expect((h.last().error as { code: string }).code).toBe('approval_required')
    expect(h.nodes.mg.hidden).toBe(true)

    h.api.handleMcpMsg({ req: 3, op: 'list' })
    await flush()
    expect(h.last().result).toEqual({
      servers: [
        {
          server: 'demo',
          kind: 'connector',
          authStatus: 'unknown',
          tools: [
            { name: 'echo', description: '' },
            { name: 'read', description: '' },
          ],
        },
      ],
    })

    h.store.set(key, 'allow')
    h.api.handleMcpMsg({ req: 4, op: 'list' })
    await flush()
    const listed = h.last().result as { servers: Array<{ authStatus: string }> }
    expect(listed.servers[0]!.authStatus).toBe('connected')
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'granted',
      kind: 'connector',
      tools: ['echo', 'read'],
    })

    h.api.handleMcpMsg({ req: 5, op: 'call', server: 'demo', tool: 'echo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(true)
    expect(h.last().error).toBeUndefined()
  })

  it('asks for all of a server from permissions.request with only Allow and Deny', async () => {
    const h = harness()
    const pending = h.api.ensureMcpConsent('demo')
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    expect(h.nodes.mgOnce.hidden).toBe(true)
    expect(h.nodes.mgAlways.hidden).toBe(true)
    expect(h.nodes.mgAllow.disabled).toBe(false)
    h.nodes.mgAllow.fire('click')
    await expect(pending).resolves.toBe(true)
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'granted',
      tools: ['echo', 'read'],
    })
  })

  it('handles resources and prompts declarations with scoped prompts and full-server grants', async () => {
    const h = harness({ tools: [], resources: true, prompts: true })
    h.api.handleMcpMsg({ req: 1, op: 'list_resources', server: 'demo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    expect(h.nodes.mgMeta.textContent).toContain('It can read all resources of demo.')
    expect(h.nodes.mgMeta.textContent).toContain('It can get all prompts of demo.')
    expect(h.nodes.mgMeta.textContent).not.toContain('It can run')
    expect(h.nodes.mgOnce.hidden).toBe(false)
    expect(h.nodes.mgAlways.hidden).toBe(true)
    h.nodes.mgOnce.fire('click')
    await flush()
    expect(h.last().req).toBe(1)
    expect(h.last().error).toBeUndefined()
    expect(h.store.size).toBe(0)
    expect(h.calls.find((x) => x.op === 'list_resources')).toMatchObject({
      allowed: { tools: [], resources: true, prompts: true },
    })

    h.api.handleMcpMsg({ req: 2, op: 'list_prompts', server: 'demo', ask: true })
    await flush()
    expect(h.nodes.mg.hidden).toBe(false)
    h.nodes.mgAllow.fire('click')
    await flush()
    expect(h.last().req).toBe(2)
    expect(h.last().error).toBeUndefined()
    expect(JSON.parse(h.store.get(key)!)).toMatchObject({
      g: 'granted',
      tools: [],
      resources: true,
      prompts: true,
    })
    expect(h.api.mcpGrantState('demo')).toBe('granted')
    expect(h.api.mcpWordList({ tools: ['echo'], resources: true, prompts: true })).toEqual([
      'echo',
      'resources',
      'prompts',
    ])
  })

  it('wires the scoped MCP consent markup and dialog buttons into the viewer shell', () => {
    const html = artifactShellHtml(
      {
        id: 'a'.repeat(26),
        version: 2,
        pinned: false,
        api: '/a/x',
        base: '/a/',
        home: '/a/x/',
        token: 'tk',
        title: 'MCP consent',
      },
      'nonce',
    )
    expect(html).toContain('id="mgOnce"')
    expect(html).toContain('id="mgAlways"')
    expect(html).toContain('Allow once')
    expect(ARTIFACT_SHELL_JS).toContain('function mCovers')
    expect(ARTIFACT_SHELL_JS).toContain('function mcpGrantState')
    expect(ARTIFACT_SHELL_JS).toContain('function mcpList')
    expect(ARTIFACT_SHELL_JS).toContain('Always allow ')
    expect(ARTIFACT_SHELL_JS).toContain('approval_required')
    expect(ARTIFACT_SHELL_JS).toContain('mcpPart')
    expect(ARTIFACT_SHELL_JS).toContain('setMTool')
    expect(ARTIFACT_SHELL_JS).toContain('It can read all resources of ')
    expect(ARTIFACT_SHELL_JS).toContain('It can get all prompts of ')
    expect(ARTIFACT_SHELL_JS).toContain('mcpWordList')
    expect(ARTIFACT_SHELL_JS).toContain('Allow all')
    expect(() => new Function(ARTIFACT_SHELL_JS)).not.toThrow()
  })
})
