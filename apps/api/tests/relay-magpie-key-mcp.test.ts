import { describe, expect, it } from 'vitest'
import {
  applyKeyMcpPolicyToConfig,
  cleanKeyMcpList,
  filterHubToolsForKey,
  filterOwnMcpServersForKey,
  keyMcpServerAllowed,
  keyMcpServerGate,
  keyMcpToolAllowed,
  readKeyMcpPolicy,
  isMagpieMcpOnlyKey,
  magpieMcpOnlyModelError,
  MAGPIE_KEY_MCP_PREFIX,
  MAGPIE_MODELS_NONE,
  MAGPIE_MODELS_NONE_PERMISSION,
} from '../src/services/relay-magpie-key-mcp.js'
import {
  dispatchMcpPayload,
  type StreamableMcpDispatchConfig,
} from '../src/utils/mcp-streamable.js'

const perm = (value: unknown) =>
  `${MAGPIE_KEY_MCP_PREFIX}${encodeURIComponent(JSON.stringify(value))}`

function fakeCfg(): StreamableMcpDispatchConfig {
  const ran: string[] = []
  const cfg: StreamableMcpDispatchConfig = {
    tools: [
      { name: 'web_search', description: 'search', inputSchema: {} },
      { name: 'web_fetch', description: 'fetch', inputSchema: {} },
    ],
    buildInitializeResult: () => ({ protocolVersion: '2025-06-18' }),
    runTool: async (name) => {
      ran.push(name)
      return { content: [{ type: 'text', text: `ok:${name}` }] }
    },
  }
  ;(cfg as StreamableMcpDispatchConfig & { ran: string[] }).ran = ran
  return cfg
}

describe('gateway key MCP allowlist', () => {
  it('cleans entries, dedupes, collapses whole-server entries and validates limits', () => {
    expect(
      cleanKeyMcpList(['search', 'search/web_search', 'search', 'artifacts/publish_artifact']),
    ).toEqual(['search', 'artifacts/publish_artifact'])
    expect(cleanKeyMcpList(['-', 'search'])).toEqual(['search'])
    expect(cleanKeyMcpList(['-'])).toEqual(['-'])
    expect(cleanKeyMcpList([])).toEqual([])
    expect(() => cleanKeyMcpList(['bad name'])).toThrow(/<server>/)
    expect(() => cleanKeyMcpList(['server/'])).toThrow(/<server>/)
    expect(() => cleanKeyMcpList(['server/tool with space'])).toThrow(/<server>/)
    expect(() => cleanKeyMcpList(Array.from({ length: 501 }, (_, i) => `s${i}`))).toThrow(/500/)
  })

  it('reads stored permission values, treats missing/empty as unrestricted and malformed as fail-closed', () => {
    expect(readKeyMcpPolicy(undefined)).toEqual({ held: false, noMcp: false, entries: [] })
    expect(readKeyMcpPolicy([perm([])])).toEqual({ held: false, noMcp: false, entries: [] })
    expect(readKeyMcpPolicy([perm(['ihui-magpie-search'])])).toEqual({
      held: true,
      noMcp: false,
      entries: ['ihui-magpie-search'],
    })
    expect(readKeyMcpPolicy([perm('-')])).toEqual({
      held: true,
      noMcp: true,
      entries: ['-'],
    })
    expect(readKeyMcpPolicy([`${MAGPIE_KEY_MCP_PREFIX}not-json`])).toEqual({
      held: true,
      noMcp: true,
      entries: ['-'],
    })
  })

  it('authorizes servers and tools by whole-server and single-tool entries', () => {
    const restricted = readKeyMcpPolicy([
      perm(['ihui-magpie-search', 'ihui-magpie-artifacts/publish_artifact']),
    ])
    expect(keyMcpServerAllowed(restricted, 'ihui-magpie-search')).toEqual({ ok: true, every: true })
    expect(keyMcpServerAllowed(restricted, 'ihui-magpie-artifacts')).toEqual({
      ok: true,
      every: false,
    })
    expect(keyMcpServerAllowed(restricted, 'ihui-magpie-memory').ok).toBe(false)
    expect(keyMcpToolAllowed(restricted, 'ihui-magpie-search', 'anything')).toBe(true)
    expect(keyMcpToolAllowed(restricted, 'ihui-magpie-artifacts', 'publish_artifact')).toBe(true)
    expect(keyMcpToolAllowed(restricted, 'ihui-magpie-artifacts', 'delete_artifact')).toBe(false)
    const none = readKeyMcpPolicy([perm('-')])
    expect(keyMcpServerAllowed(none, 'ihui-magpie-search').ok).toBe(false)
    expect(keyMcpToolAllowed(none, 'ihui-magpie-search', 'web_search')).toBe(false)
  })

  it('returns 403 with machine codes when a server is refused and passes unrestricted keys', () => {
    const makeReply = () => {
      const state: { status?: number; body?: unknown; headers: Record<string, string> } = {
        headers: {},
      }
      const reply = {
        header(k: string, v: string) {
          state.headers[k] = v
          return reply
        },
        status(n: number) {
          state.status = n
          return reply
        },
        send(b: unknown) {
          state.body = b
          return reply
        },
      }
      return { reply: reply as never, state }
    }
    const denied = makeReply()
    expect(
      keyMcpServerGate([perm(['ihui-magpie-memory'])], 'ihui-magpie-search', denied.reply, 'demo'),
    ).toBe(false)
    expect(denied.state.status).toBe(403)
    expect(denied.state.body).toMatchObject({ code: 'gateway_key_mcp_forbidden' })
    expect(JSON.stringify(denied.state.body)).toContain('ihui-magpie-search')

    const none = makeReply()
    expect(keyMcpServerGate([perm('-')], 'ihui-magpie-search', none.reply, 'demo')).toBe(false)
    expect(none.state.body).toMatchObject({ code: 'gateway_key_no_mcp' })

    const allowed = makeReply()
    expect(
      keyMcpServerGate([perm(['ihui-magpie-search'])], 'ihui-magpie-search', allowed.reply),
    ).toBe(true)
    expect(allowed.state.status).toBeUndefined()
    const legacy = makeReply()
    expect(keyMcpServerGate([], 'ihui-magpie-search', legacy.reply)).toBe(true)
  })

  it('filters own MCP server and tool lists by key allowlist', () => {
    const servers = [
      { name: 'ihui-magpie-search', tools: ['web_search', 'web_fetch'] },
      { name: 'ihui-magpie-artifacts', tools: ['publish_artifact', 'delete_artifact'] },
    ]
    expect(filterOwnMcpServersForKey(servers, [])).toHaveLength(2)
    expect(filterOwnMcpServersForKey(servers, [perm('-')])).toEqual([])
    const filtered = filterOwnMcpServersForKey(servers, [
      perm(['ihui-magpie-search/web_search', 'ihui-magpie-artifacts']),
    ])
    expect(filtered).toEqual([
      { name: 'ihui-magpie-search', tools: ['web_search'] },
      { name: 'ihui-magpie-artifacts', tools: ['publish_artifact', 'delete_artifact'] },
    ])
  })

  it('filters hub tools by the library server and tool behind each tool', () => {
    const refs = [
      {
        def: { name: 'github__create_issue', description: 'a', inputSchema: {} },
        server: 'github',
        tool: 'create_issue',
      },
      {
        def: { name: 'github__delete_repo', description: 'b', inputSchema: {} },
        server: 'github',
        tool: 'delete_repo',
      },
      {
        def: { name: 'fs__read_file', description: 'c', inputSchema: {} },
        server: 'fs',
        tool: 'read_file',
      },
    ]
    expect(filterHubToolsForKey(refs, []).map((t) => t.name)).toEqual([
      'github__create_issue',
      'github__delete_repo',
      'fs__read_file',
    ])
    expect(filterHubToolsForKey(refs, [perm('-')])).toEqual([])
    expect(filterHubToolsForKey(refs, [perm(['github/create_issue'])]).map((t) => t.name)).toEqual([
      'github__create_issue',
    ])
  })

  it('filters tools/list and blocks disallowed tools/call with JSON-RPC -32602', async () => {
    const cfg = fakeCfg()
    const gated = applyKeyMcpPolicyToConfig(
      cfg,
      'ihui-magpie-search',
      [perm(['ihui-magpie-search/web_search'])],
      'demo',
    )
    const list = await dispatchMcpPayload({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, gated)
    expect(
      (list.body as { result: { tools: Array<{ name: string }> } }).result.tools.map((t) => t.name),
    ).toEqual(['web_search'])
    const allowed = await dispatchMcpPayload(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'web_search', arguments: {} },
      },
      gated,
    )
    expect(
      (allowed.body as { result: { content: Array<{ text: string }> } }).result.content[0]!.text,
    ).toBe('ok:web_search')
    const denied = await dispatchMcpPayload(
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'web_fetch', arguments: {} } },
      gated,
    )
    expect(denied.body).toMatchObject({ jsonrpc: '2.0', id: 3, error: { code: -32602 } })
    expect((cfg as StreamableMcpDispatchConfig & { ran: string[] }).ran).toEqual(['web_search'])
  })

  it('keeps unrestricted config untouched and refuses raw base runner calls for restricted keys', async () => {
    const cfg = fakeCfg()
    expect(applyKeyMcpPolicyToConfig(cfg, 'ihui-magpie-search', [])).toBe(cfg)
    const gated = applyKeyMcpPolicyToConfig(cfg, 'ihui-magpie-search', [perm('-')], 'demo')
    await expect(gated.runTool('web_search', {})).rejects.toThrow(/不能使用任何 MCP 服务/)
  })

  it('identifies mcp-only gateway keys and returns gateway_key_mcp_only model rejection', () => {
    expect(isMagpieMcpOnlyKey([MAGPIE_MODELS_NONE], [])).toBe(true)
    expect(isMagpieMcpOnlyKey([], [MAGPIE_MODELS_NONE_PERMISSION])).toBe(true)
    expect(isMagpieMcpOnlyKey(['gpt-4o'], [])).toBe(false)
    expect(isMagpieMcpOnlyKey(null, null)).toBe(false)
    const err = magpieMcpOnlyModelError('mcp-key')
    expect(err).toMatchObject({
      statusCode: 403,
      code: 403,
      errorCode: 'gateway_key_mcp_only',
    })
    expect(err.message).toContain('仅用于 MCP 服务')
    expect(err.message).toContain('mcp-key')
  })
})
