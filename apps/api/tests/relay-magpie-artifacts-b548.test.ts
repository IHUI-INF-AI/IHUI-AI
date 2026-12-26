import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WebSocketServer } from 'ws'
import {
  isArtifactLoopbackRequest,
  isLoopbackAddress,
} from '../src/services/relay-magpie-artifacts-access.js'
import {
  endpointExternalRefPaths,
  normalizeEndpointRefPath,
  validateEndpointRequestBody,
} from '../src/services/relay-magpie-artifacts-endpoints-config.js'
import { publishArtifact } from '../src/services/relay-magpie-artifacts.js'
import { callArtifactsMcpTool } from '../src/services/relay-magpie-artifacts-mcp.js'
import {
  readShareBundle,
  type ArtifactShareRecord,
} from '../src/services/relay-magpie-artifacts-share.js'
import { searchShareUsers } from '../src/services/relay-magpie-artifacts-share-live.js'
import {
  GeminiLiveBridge,
  callRealtimeProxyForUrl,
  resolveCallRealtimeTarget,
  setCallRealtimeSocketFactoryForTest,
} from '../src/services/relay-magpie-artifacts-call-realtime.js'
import { CdpReplBrowser } from '../src/services/relay-magpie-artifacts-repl-cdp.js'

const BOUNDARY_KEYS = [
  'MAGPIE_REPL_CDP',
  'MAGPIE_REPL_CDP_WS_URL',
  'MAGPIE_REPL_CDP_HTTP',
  'MAGPIE_REPL_CDP_CREATE',
  'MAGPIE_REPL_CDP_TARGET_ID',
  'MAGPIE_CALL_REALTIME',
  'MAGPIE_CALL_REALTIME_MODEL',
]

let savedEnv: Record<string, string | undefined> = {}
let root = ''
let prevArtifactsDir: string | undefined

beforeEach(() => {
  savedEnv = {}
  for (const key of BOUNDARY_KEYS) savedEnv[key] = process.env[key]
  root = mkdtempSync(join(tmpdir(), 'magpie-b548-'))
  prevArtifactsDir = process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  process.env.RELAY_MAGPIE_ARTIFACTS_DIR = join(root, 'artifacts')
})

afterEach(() => {
  setCallRealtimeSocketFactoryForTest(null)
  for (const key of BOUNDARY_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key]
    else process.env[key] = savedEnv[key]
  }
  if (prevArtifactsDir === undefined) delete process.env.RELAY_MAGPIE_ARTIFACTS_DIR
  else process.env.RELAY_MAGPIE_ARTIFACTS_DIR = prevArtifactsDir
  rmSync(root, { recursive: true, force: true })
})

describe('B548 boundary 1: artifact loopback access', () => {
  it('accepts loopback Host/TCP and rejects proxied or public requests', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('127.8.9.10')).toBe(true)
    expect(isLoopbackAddress('::1')).toBe(true)
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('localhost')).toBe(true)
    expect(isLoopbackAddress('10.0.0.1')).toBe(false)
    expect(isLoopbackAddress('for=203.0.113.9')).toBe(false)

    const base = {
      hostname: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' },
      headers: {} as Record<string, unknown>,
    }
    expect(isArtifactLoopbackRequest(base)).toBe(true)
    expect(isArtifactLoopbackRequest({ ...base, hostname: 'aizhs.top' })).toBe(false)
    expect(isArtifactLoopbackRequest({ ...base, socket: { remoteAddress: '203.0.113.9' } })).toBe(
      false,
    )
    expect(
      isArtifactLoopbackRequest({ ...base, headers: { 'x-forwarded-for': '203.0.113.9' } }),
    ).toBe(false)
    expect(isArtifactLoopbackRequest({ ...base, headers: { 'x-real-ip': '10.0.0.2' } })).toBe(false)
    expect(
      isArtifactLoopbackRequest({
        ...base,
        headers: { forwarded: 'for="203.0.113.9";proto=https' },
      }),
    ).toBe(false)
    expect(
      isArtifactLoopbackRequest({ ...base, headers: { 'x-forwarded-for': '127.0.0.1' } }),
    ).toBe(true)
  })
})

describe('B548 boundary 4: complete OpenAPI request body validation', () => {
  const bodyOp = (content: Record<string, unknown>, required = true) => ({
    requestBody: { required, content },
  })

  it('validates external refs, formats, cycles, forms and multipart uploads', () => {
    expect(normalizeEndpointRefPath('', './user.json')).toBe('user.json')
    expect(normalizeEndpointRefPath('', '../secret.json')).toBe('')
    expect(normalizeEndpointRefPath('', '/etc/passwd')).toBe('')

    const externalOp = bodyOp({
      'application/json': { schema: { $ref: './user.json#/User' } },
    })
    const extRefs = endpointExternalRefPaths(externalOp)
    expect(extRefs).toEqual(['user.json'])
    const docs = new Map<string, Record<string, unknown>>([
      [
        'user.json',
        {
          User: {
            type: 'object',
            required: ['id', 'createdAt'],
            properties: {
              id: { type: 'string', format: 'uuid' },
              createdAt: { type: 'string', format: 'date-time' },
            },
          },
        },
      ],
    ])
    expect(
      validateEndpointRequestBody(
        externalOp,
        undefined,
        true,
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          createdAt: '2026-12-26T10:00:00Z',
        },
        { documents: docs },
      ),
    ).toBeNull()
    expect(
      validateEndpointRequestBody(
        externalOp,
        undefined,
        true,
        { id: 'bad', createdAt: 'nope' },
        {
          documents: docs,
        },
      ),
    ).toContain('body.id')

    const comps = {
      schemas: {
        Node: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            child: { $ref: '#/components/schemas/Node' },
          },
        },
      },
    }
    const cycleOp = bodyOp({
      'application/json': { schema: { $ref: '#/components/schemas/Node' } },
    })
    expect(
      validateEndpointRequestBody(cycleOp, comps, true, {
        name: 'root',
        child: { name: 'leaf' },
      }),
    ).toBeNull()
    expect(validateEndpointRequestBody(cycleOp, comps, true, { child: { name: 42 } })).toContain(
      'body.child.name',
    )

    const formOp = bodyOp({
      'application/x-www-form-urlencoded': {
        schema: {
          type: 'object',
          required: ['name'],
          properties: { name: { type: 'string' }, age: { type: 'integer' } },
        },
      },
    })
    expect(
      validateEndpointRequestBody(formOp, undefined, true, undefined, {
        contentType: 'application/x-www-form-urlencoded',
        formFields: { name: 'Alice', age: '30' },
      }),
    ).toBeNull()
    expect(
      validateEndpointRequestBody(formOp, undefined, true, undefined, {
        contentType: 'application/x-www-form-urlencoded',
        formFields: { age: 'x' },
      }),
    ).toContain('body.name')

    const uploadOp = bodyOp({
      'multipart/form-data': {
        schema: {
          type: 'object',
          required: ['file'],
          properties: {
            file: { type: 'string', format: 'binary' },
            note: { type: 'string' },
          },
        },
      },
    })
    expect(
      validateEndpointRequestBody(uploadOp, undefined, true, undefined, {
        contentType: 'multipart/form-data',
        formFields: { note: 'hi' },
        formFiles: [{ name: 'file', filename: 'a.png', contentType: 'image/png' }],
      }),
    ).toBeNull()
    expect(
      validateEndpointRequestBody(uploadOp, undefined, true, undefined, {
        contentType: 'multipart/form-data',
        formFields: { note: 'hi' },
      }),
    ).toContain('body.file')
  })
})

describe('B548 boundary 5: dynamic offline lib references in share bundles', () => {
  it('collects dynamically concatenated /a/_libs refs and rewrites the prefix', async () => {
    const caller = { dir: root, agent: 'claude' }
    const pub = await publishArtifact(
      {
        html: [
          '<!doctype html><html><body>',
          '<script>',
          'const n = "chart";',
          'const s = "/a/_libs/" + n + ".js";',
          'document.title = s;',
          '</script>',
          '</body></html>',
        ].join(''),
      },
      caller,
    )
    const shared = await callArtifactsMcpTool('share_artifact', { id: pub.meta.id }, caller)
    const shareId = (shared.structuredContent as { shareId: string }).shareId
    const bundle = await readShareBundle(shareId)
    const files = new Map(bundle.files.map((f) => [f.path, Buffer.from(f.contentBase64, 'base64')]))
    expect(files.has('_libs/chart.js')).toBe(true)
    const html = files.get('index.html')!.toString('utf8')
    expect(html).not.toContain('/a/_libs/')
    expect(html).toContain('const s = "_libs/" + n + ".js"')
  })
})

describe('B548 boundary 6: share user.search familiar filter', () => {
  it('hides other share visitors from a non-owner when familiar=true', () => {
    const ownerVisitor = 'ownerVisitor1234567890'
    const alice = 'aliceVisitor1234567890'
    const bob = 'bobVisitor1234567890'
    const share = {
      ownerVisitors: { [ownerVisitor]: true },
      visitorEmails: {},
      acl: [
        { subject: alice, role: 'view', label: 'Alice' },
        { subject: bob, role: 'view', label: 'Bob' },
      ],
      requests: [],
      defaultRole: 'view',
    } as unknown as ArtifactShareRecord

    const ownerView = searchShareUsers(share, ownerVisitor, '')
    expect(ownerView.users.map((u) => u.id)).toEqual(['owner', `v-${alice}`, `v-${bob}`])

    const aliceOpen = searchShareUsers(share, alice, '', false)
    expect(aliceOpen.users.map((u) => u.id)).toEqual(['owner', `v-${alice}`, `v-${bob}`])

    const aliceFamiliar = searchShareUsers(share, alice, '', true)
    expect(aliceFamiliar.users.map((u) => u.id)).toEqual(['owner', `v-${alice}`])
    expect(aliceFamiliar.users.some((u) => u.id === `v-${bob}`)).toBe(false)
  })
})

describe('B548 boundary 3: Gemini Live realtime call bridge', () => {
  class FakeSocket extends EventEmitter {
    readyState = 1
    sent: Record<string, unknown>[] = []
    send(data: string): void {
      this.sent.push(JSON.parse(data) as Record<string, unknown>)
    }
    close(): void {
      this.readyState = 3
      this.emit('close')
    }
  }

  it('uses MAGPIE_CALL_REALTIME_PROXY without a global PROXY_URL', () => {
    const savedLive = process.env.MAGPIE_CALL_REALTIME_PROXY
    const savedProxy = process.env.PROXY_URL
    try {
      process.env.MAGPIE_CALL_REALTIME_PROXY = 'http://127.0.0.1:7890'
      delete process.env.PROXY_URL
      expect(
        callRealtimeProxyForUrl('wss://generativelanguage.googleapis.com/ws/live'),
      ).toBe('http://127.0.0.1:7890')
    } finally {
      if (savedLive === undefined) delete process.env.MAGPIE_CALL_REALTIME_PROXY
      else process.env.MAGPIE_CALL_REALTIME_PROXY = savedLive
      if (savedProxy === undefined) delete process.env.PROXY_URL
      else process.env.PROXY_URL = savedProxy
    }
  })

  it('speaks the Gemini Live setup/audio protocol and falls back cleanly when disabled', async () => {
    process.env.MAGPIE_CALL_REALTIME = 'off'
    await expect(resolveCallRealtimeTarget()).resolves.toBeNull()

    const fake = new FakeSocket()
    setCallRealtimeSocketFactoryForTest(() => fake)
    const seen: { input: string[]; output: string[]; audio: string[]; states: string[] } = {
      input: [],
      output: [],
      audio: [],
      states: [],
    }
    const bridge = new GeminiLiveBridge(
      {
        model: 'gemini-test-live',
        voice: 'Puck',
        apiKey: 'k',
        url: 'wss://example.invalid/live',
        proxyUrl: '',
      },
      {
        onInputText: (text) => seen.input.push(text),
        onOutputText: (text, final) => {
          if (final) seen.output.push(text)
        },
        onAudio: (_data, mime) => seen.audio.push(mime),
        onState: (state) => seen.states.push(state),
      },
    )
    const connected = bridge.connect()
    fake.emit('open')
    expect((fake.sent[0] as { setup: { model: string } }).setup.model).toBe(
      'models/gemini-test-live',
    )
    fake.emit('message', JSON.stringify({ setupComplete: {} }))
    await expect(connected).resolves.toBe(true)
    expect(bridge.isReady()).toBe(true)

    bridge.sendAudio(Buffer.from([1, 2, 3, 4]))
    expect(JSON.stringify(fake.sent.at(-1))).toContain('realtimeInput')

    fake.emit(
      'message',
      JSON.stringify({
        serverContent: {
          inputTranscription: { text: 'hello?' },
          outputTranscription: { text: 'hi there' },
          modelTurn: {
            parts: [
              {
                inlineData: {
                  mimeType: 'audio/pcm;rate=24000',
                  data: Buffer.from([0, 0, 0, 0]).toString('base64'),
                },
              },
            ],
          },
          turnComplete: true,
        },
      }),
    )
    expect(seen.input).toEqual(['hello?'])
    expect(seen.output).toEqual(['hi there'])
    expect(seen.audio).toEqual(['audio/wav'])

    bridge.sendText('typed question')
    expect(JSON.stringify(fake.sent.at(-1))).toContain('typed question')
    bridge.close()
    expect(bridge.isReady()).toBe(false)
  })
})

describe('B548 boundary 2: CDP browser kernel for artifact_repl', () => {
  it('attaches to an existing CDP page, navigates to artifact and drives real page eval/query/click/type', async () => {
    const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 })
    await new Promise<void>((resolve, reject) => {
      wss.once('listening', () => resolve())
      wss.once('error', reject)
    })
    const port = (wss.address() as { port: number }).port
    let navigated = ''
    wss.on('connection', (ws) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(String(raw)) as {
          id?: number
          method?: string
          params?: Record<string, unknown>
        }
        if (typeof msg.id !== 'number') return
        const reply = (result: unknown): void => {
          ws.send(JSON.stringify({ id: msg.id, result }))
        }
        if (msg.method === 'Runtime.enable' || msg.method === 'Page.enable') {
          reply({})
          return
        }
        if (msg.method === 'Page.navigate') {
          navigated = String(msg.params?.url ?? '')
          reply({ frameId: 'frame-1' })
          setImmediate(() => {
            ws.send(JSON.stringify({ method: 'Page.loadEventFired', params: { timestamp: 1 } }))
          })
          return
        }
        if (msg.method === 'Runtime.evaluate') {
          const expr = String(msg.params?.expression ?? '')
          let value: unknown = null
          if (expr.includes('document.readyState')) {
            value = {
              title: 'Demo artifact',
              readyState: 'complete',
              url: 'http://test.local/a/artifact123@2/',
              text: 'hello from browser',
              counts: { elements: 4, buttons: 1, inputs: 1, links: 0 },
            }
          } else if (expr.includes('items = list.slice')) {
            value = {
              count: 1,
              items: [
                {
                  index: 0,
                  tag: 'button',
                  id: 'go',
                  classes: 'btn',
                  text: 'Go',
                  value: '',
                  href: '',
                  rect: { x: 1, y: 2, w: 3, h: 4 },
                },
              ],
            }
          } else if (expr.includes('clicked:')) {
            value = { ok: true, clicked: { tag: 'button', id: 'go', text: 'Go' } }
          } else if (expr.includes('typed:')) {
            value = { ok: true, typed: { tag: 'input', id: 'name', value: 'Alice' } }
          } else if (expr.includes('1 + 2')) {
            value = 3
          }
          reply({ result: { value } })
          return
        }
        reply({})
      })
    })
    process.env.MAGPIE_REPL_CDP_WS_URL = `ws://127.0.0.1:${port}/devtools/page/demo`
    delete process.env.MAGPIE_REPL_CDP
    let browser: CdpReplBrowser | null = null
    try {
      browser = await CdpReplBrowser.open({
        artifactId: 'artifact123',
        version: 2,
        baseUrl: 'http://test.local/',
      })
      expect(browser).not.toBeNull()
      expect(navigated).toBe('http://test.local/a/artifact123@2/')
      const state = await browser!.state()
      expect(state.mode).toBe('cdp')
      expect(state.title).toBe('Demo artifact')
      expect(state.counts.elements).toBe(4)
      const queried = await browser!.query({ selector: 'button', text: '', limit: 10 })
      expect(queried.count).toBe(1)
      expect(queried.items[0]?.id).toBe('go')
      const clicked = await browser!.click({ selector: 'button', index: 0, text: '' })
      expect(clicked.id).toBe('go')
      const typed = await browser!.type({ selector: '#name', text: 'Alice', clear: true })
      expect(typed.value).toBe('Alice')
      expect(await browser!.evaluate('1 + 2', 2000)).toBe(3)
    } finally {
      browser?.close()
      process.env.MAGPIE_REPL_CDP = 'off'
      delete process.env.MAGPIE_REPL_CDP_WS_URL
      for (const client of wss.clients) client.terminate()
      await new Promise<void>((resolve) => wss.close(() => resolve()))
    }
    await expect(
      CdpReplBrowser.open({ artifactId: 'artifact123', version: 2, baseUrl: 'http://test.local' }),
    ).resolves.toBeNull()
  })
})
