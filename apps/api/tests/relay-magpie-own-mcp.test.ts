import { describe, expect, it } from 'vitest'
import {
  buildMagpieOwnMcpResponse,
  listMagpieOwnMcpServers,
} from '../src/services/relay-magpie-own-mcp.js'

describe('Magpie own MCP list', () => {
  it('lists built-in own servers in stable order with real paths and tools', async () => {
    const servers = await listMagpieOwnMcpServers({
      loadPluginTools: async () => ({ tools: [], runtimes: new Map(), plugins: [] }),
    })
    expect(servers.map((s) => s.name)).toEqual([
      'ihui-magpie-search',
      'ihui-magpie-image',
      'ihui-magpie-memory',
      'ihui-magpie-sessions',
      'ihui-magpie-settings',
      'ihui-magpie-mailbox',
      'ihui-magpie-artifacts',
    ])
    expect(servers[0]).toMatchObject({
      path: '/mcp/magpie/search',
      tools: ['web_search', 'web_fetch'],
    })
    expect(servers[1]!.path).toBe('/mcp/magpie/image')
    expect(servers[1]!.tools).toEqual([
      'generate_image',
      'analyze_image',
      'generate_video',
      'generation_result',
    ])
    expect(servers[2]).toMatchObject({
      path: '/mcp/magpie/memory',
      tools: ['memory_search', 'memory_save', 'memory_forget', 'memory_context'],
    })
    expect(servers[3]!.path).toBe('/mcp/magpie/sessions')
    expect(servers[3]!.tools).toEqual(['search_sessions', 'read_session'])
    expect(servers[4]!.path).toBe('/mcp/magpie/settings')
    expect(servers[4]!.tools.length).toBeGreaterThanOrEqual(5)
    expect(servers[5]).toMatchObject({
      path: '/mcp/magpie/mailbox',
      tools: ['list_channels', 'post', 'read', 'wait'],
    })
    expect(servers[6]).toMatchObject({
      path: '/mcp/magpie/artifacts',
      tools: [
        'publish_artifact',
        'artifact_guide',
        'read_artifact',
        'artifact_check',
        'artifact_comments',
        'artifact_room',
        'list_artifacts',
        'open_artifact',
        'artifact_data',
        'artifact_endpoints',
        'share_artifact',
        'artifact_repl',
        'delete_artifact',
      ],
    })
  })

  it('omits plugin tools server when no plugin tool is enabled', async () => {
    const servers = await listMagpieOwnMcpServers({
      loadPluginTools: async () => ({ tools: [], runtimes: new Map(), plugins: [] }),
    })
    expect(servers.some((s) => s.name === 'ihui-magpie-tools')).toBe(false)
  })

  it('includes plugin tools server only when enabled tools exist', async () => {
    const fakeList = {
      tools: [{ name: 'demo_tool' }],
      runtimes: new Map(),
      plugins: [],
    } as never
    const servers = await listMagpieOwnMcpServers({ loadPluginTools: async () => fakeList })
    const tools = servers.find((s) => s.name === 'ihui-magpie-tools')
    expect(tools).toMatchObject({ path: '/mcp/magpie/tools', tools: ['demo_tool'] })
  })

  it('lists plugin tools server with empty tools when plugin directory cannot be read', async () => {
    const servers = await listMagpieOwnMcpServers({
      loadPluginTools: async () => {
        throw new Error('broken')
      },
    })
    expect(servers.find((s) => s.name === 'ihui-magpie-tools')).toMatchObject({
      path: '/mcp/magpie/tools',
      tools: [],
    })
  })

  it('never leaks secrets or credentials in response', async () => {
    const servers = await listMagpieOwnMcpServers({
      loadPluginTools: async () => ({ tools: [], runtimes: new Map(), plugins: [] }),
    })
    const text = JSON.stringify(buildMagpieOwnMcpResponse(servers))
    expect(text).not.toMatch(/apiKey|token|password|secret|Bearer/i)
    expect(Object.keys(buildMagpieOwnMcpResponse(servers))).toEqual(['servers'])
  })
})
