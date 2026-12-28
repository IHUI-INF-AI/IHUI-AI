import { describe, expect, it } from 'vitest'
import { runInNewContext } from 'node:vm'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

type McpToolResult = Record<string, unknown>

function makeRuntime(caps: Record<string, unknown>) {
  const posted: Record<string, unknown>[] = []
  const listeners: Record<string, (e: Record<string, unknown>) => void> = {}
  const parent = {
    postMessage(m: Record<string, unknown>) {
      if (!m.__frame_embed_hello) posted.push(m)
    },
  }
  const win: Record<string, unknown> = {
    __MAGPIE_ARTIFACT__: {
      api: '/a/mcpid',
      token: 'page-tok',
      caps,
      version: 1,
      pinned: false,
      home: '/a/mcpid/',
      viewer: { id: 'owner', name: '', owner: true, guest: false },
    },
    parent,
    addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
      const prev = listeners[type]
      listeners[type] = prev
        ? (e) => {
            prev(e)
            fn(e)
          }
        : fn
    },
    getSelection: () => '',
  }
  const ctx = {
    window: win,
    document: {
      addEventListener() {},
      documentElement: { nodeType: 1, tagName: 'HTML' },
      querySelectorAll: () => [],
    },
    CSS: { escape: (s: string) => s },
    location: { reload() {} },
    setTimeout,
    clearTimeout,
    Promise,
    Map,
    Set,
    JSON,
    Object,
    Error,
    String,
    Array,
    Uint8Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    Blob,
  }
  runInNewContext(ARTIFACT_RUNTIME_JS, ctx)
  return { win, posted, listeners, parent }
}

async function mcpOf(win: Record<string, unknown>) {
  const claude = win.claude as {
    use: (name: string) => Promise<{
      callTool: (
        server: string,
        tool: string,
        input?: unknown,
        opts?: Record<string, unknown>,
      ) => Promise<McpToolResult>
    }>
  }
  return claude.use('mcp')
}

async function callAccepted(
  rt: ReturnType<typeof makeRuntime>,
  mcp: { callTool: (s: string, t: string, i?: unknown) => Promise<McpToolResult> },
  input: unknown,
) {
  const before = rt.posted.length
  const pending = mcp.callTool('demo', 'echo', input)
  await new Promise((r) => setTimeout(r, 0))
  expect(rt.posted).toHaveLength(before + 1)
  const msg = rt.posted[rt.posted.length - 1]!
  expect(msg).toMatchObject({ t: 'mcp', op: 'call', server: 'demo', tool: 'echo' })
  rt.listeners.message!({
    source: rt.parent,
    data: {
      magpie: 'artifact-shell',
      t: 'mcp-response',
      req: msg.req as number,
      result: { result: { content: [{ type: 'text', text: '{"ok":true}' }] } },
    },
  })
  await expect(pending).resolves.toMatchObject({ payload: { ok: true } })
  return msg
}

describe('Magpie Artifacts page mcp $file argument validation', () => {
  it('accepts asset markers when assets is declared and rejects malformed markers', async () => {
    const rt = makeRuntime({
      assets: {},
      mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
    })
    const mcp = await mcpOf(rt.win)
    const strMsg = await callAccepted(rt, mcp, { a: { $file: 'asset-1' } })
    expect(strMsg.input).toEqual({ a: { $file: 'asset-1' } })
    const objMsg = await callAccepted(rt, mcp, {
      a: [{ $file: { asset: 'asset-1', encoding: 'dataUrl' } }],
      b: { $file: { assetId: 'asset-2' } },
    })
    expect(objMsg.input).toEqual({
      a: [{ $file: { asset: 'asset-1', encoding: 'dataUrl' } }],
      b: { $file: { assetId: 'asset-2' } },
    })
    for (const bad of [
      { $file: '' },
      { $file: 'x'.repeat(257) },
      { $file: 123 },
      { $file: null },
      { $file: ['asset-1'] },
      { $file: { asset: 'a', path: 'note.txt' } },
      { $file: {} },
      { $file: { asset: 'a', encoding: 'hex' } },
    ]) {
      await expect(mcp.callTool('demo', 'echo', bad)).rejects.toMatchObject({
        code: 'bad_request',
      })
    }
    await expect(
      mcp.callTool('demo', 'echo', { $file: { path: 'note.txt' } }),
    ).rejects.toMatchObject({ code: 'capability_disabled' })
    expect(rt.posted).toHaveLength(2)
  })

  it('accepts project file markers only when files is declared', async () => {
    const rt = makeRuntime({
      files: {},
      mcp: { servers: [{ server: 'demo', tools: ['echo'] }] },
    })
    const mcp = await mcpOf(rt.win)
    const msg = await callAccepted(rt, mcp, { doc: { $file: { path: 'note.txt' } } })
    expect(msg.input).toEqual({ doc: { $file: { path: 'note.txt' } } })
    await callAccepted(rt, mcp, { doc: { $file: { path: 'raw.bin', encoding: 'base64' } } })
    for (const bad of [{ $file: 'asset-1' }, { $file: { asset: 'asset-1' } }]) {
      await expect(mcp.callTool('demo', 'echo', bad)).rejects.toMatchObject({
        code: 'capability_disabled',
      })
    }
    for (const bad of [{ $file: { path: '' } }, { $file: { path: 5 } }]) {
      await expect(mcp.callTool('demo', 'echo', bad)).rejects.toMatchObject({
        code: 'bad_request',
      })
    }
    expect(rt.posted).toHaveLength(2)
  })

  it('tells pages without assets/files to send bytes inline as base64', async () => {
    const rt = makeRuntime({ mcp: { servers: [{ server: 'demo', tools: ['echo'] }] } })
    const mcp = await mcpOf(rt.win)
    await expect(
      mcp.callTool('demo', 'echo', { $file: { path: 'note.txt' } }),
    ).rejects.toMatchObject({
      code: 'capability_disabled',
      message: /send the bytes inline, as base64/,
    })
    await expect(mcp.callTool('demo', 'echo', { $file: 'asset-1' })).rejects.toMatchObject({
      code: 'capability_disabled',
    })
    await expect(mcp.callTool('demo', 'echo', { $file: 5 })).rejects.toMatchObject({
      code: 'capability_disabled',
    })
    expect(rt.posted).toHaveLength(0)
  })
})
