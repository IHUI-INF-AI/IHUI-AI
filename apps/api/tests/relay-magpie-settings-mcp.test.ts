// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const hoisted = vi.hoisted(() => {
  process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/test'
  process.env.JWT_SECRET ??= 'test-jwt-secret-for-vitest-at-least-32-chars'
  return {
    recordCalls: [] as Array<Record<string, unknown>>,
    fullAccessError: null as { statusCode: number; code: string; message: string } | null,
    apiKeyContext: {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test_key',
      permissions: ['*'],
      allowedModels: [] as string[] | null,
    } as {
      id: string
      userId: string
      key: string
      permissions: string[]
      allowedModels: string[] | null
    } | null,
    providers: [
      {
        id: 'acme',
        name: 'Acme AI',
        icon: '',
        preset: 'acme',
        host: 'api.acme.test',
        chat: 'https://api.acme.test/v1',
        responses: '',
        anthropic: '',
        baseUrl: 'https://api.acme.test/v1',
        apiFormat: 'openai_chat',
        off: false,
        sortOrder: 1,
        exposed: 2,
        keyList: [
          {
            id: 'key-row-1',
            name: '主 Key',
            key: 'sk-secret-should-not-leak',
            masked: 'sk-***',
            protocol: 'openai',
            weight: 1,
            priority: 0,
            on: true,
            off: false,
          },
        ],
        models: [
          { id: 'claude-opus-4', name: 'Claude Opus 4', enabled: true, exposed: true },
          { id: 'gpt-5', name: 'GPT-5', enabled: true, exposed: true },
          { id: 'legacy-model', name: 'Legacy', enabled: false, exposed: false },
        ],
        accounts: [
          {
            id: 'acct-1',
            uid: 'u-1',
            name: '账号一',
            user: 'user@example.test',
            agent: '',
            provider: 'acme',
            enabled: true,
            on: true,
            off: false,
            weight: 1,
            priority: 0,
          },
        ],
        sink: false,
        usefirst: false,
        noModels: false,
        bestInFamily: false,
        freeOnly: false,
        listOff: false,
      },
    ],
    groups: [
      {
        id: 'group-1',
        slug: 'coding',
        displayName: 'Coding',
        enabled: true,
        strategy: 'order',
        remark: '',
        members: [{ model: 'claude-opus-4', weight: 1, priority: 0, enabled: true }],
      },
    ],
  }
})

vi.mock('../src/plugins/api-key-auth.js', () => ({
  requireApiKeyAuth: async (request: Record<string, unknown>) => {
    if (hoisted.apiKeyContext) request.apiKey = hoisted.apiKeyContext
  },
}))

vi.mock('../src/services/relay-magpie-remote-serving.js', () => {
  class MagpieGatewayApiError extends Error {
    statusCode: number
    code: string
    constructor(message: string, statusCode: number, code: string) {
      super(message)
      this.name = 'MagpieGatewayApiError'
      this.statusCode = statusCode
      this.code = code
    }
  }
  const assertFullAccess = async () => {
      if (hoisted.fullAccessError) {
        throw new MagpieGatewayApiError(
          hoisted.fullAccessError.message,
          hoisted.fullAccessError.statusCode,
          hoisted.fullAccessError.code,
        )
      }
    }
  return {
    MagpieGatewayApiError,
    assertMagpieFullAccess: assertFullAccess,
    assertMagpieMcpRouteAccess: assertFullAccess,
  }
})

vi.mock('../src/services/permission-entries.js', () => ({
  requireEntryPermission: async () => {},
  permissionDeniedMessage: () => null,
}))

vi.mock('../src/services/relay-billing-service.js', () => ({
  recordCall: async (entry: Record<string, unknown>) => {
    hoisted.recordCalls.push(entry)
  },
}))

vi.mock('../src/services/relay-magpie-admin-providers.js', () => ({
  listMagpieProviders: async () => hoisted.providers,
}))

vi.mock('../src/services/relay-routing-group.js', () => ({
  listRoutingGroups: async () => hoisted.groups,
}))

vi.mock('../src/services/relay-account-pool-scheduler.js', () => ({
  sweepAccountPool: async () => ({
    refreshed: 0,
    refreshFailed: 0,
    keepalive: 0,
    healthChecked: 0,
    healthFailed: 0,
    healthRecovered: 0,
  }),
}))

import magpieSettingsMcpRoutes from '../src/routes/magpie-settings-mcp.js'

const TOOL_NAMES = ['get_config', 'list_models', 'list_settings', 'set_setting', 'set_agent_model']

describe('Magpie 设置 MCP /mcp/magpie/settings', () => {
  let app: FastifyInstance
  let root: string
  let adminDir: string
  let warmupFile: string
  let statsFile: string
  let agentHome: string
  const envBackup: Record<string, string | undefined> = {}

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), 'ihui-magpie-settings-mcp-'))
    adminDir = path.join(root, 'magpie-admin')
    warmupFile = path.join(root, 'warmup.json')
    statsFile = path.join(root, 'stats.json')
    agentHome = path.join(root, 'agent-home')
    mkdirSync(adminDir, { recursive: true })
    mkdirSync(agentHome, { recursive: true })
    for (const key of [
      'IHUI_MAGPIE_ADMIN_DIR',
      'RELAY_MAGPIE_WARMUP_FILE',
      'RELAY_MAGPIE_STATS_FILE',
      'IHUI_AGENT_CONFIG_HOME',
    ]) {
      envBackup[key] = process.env[key]
    }
    process.env.IHUI_MAGPIE_ADMIN_DIR = adminDir
    process.env.RELAY_MAGPIE_WARMUP_FILE = warmupFile
    process.env.RELAY_MAGPIE_STATS_FILE = statsFile
    process.env.IHUI_AGENT_CONFIG_HOME = agentHome
    app = Fastify({ logger: false })
    await app.register(magpieSettingsMcpRoutes)
    await app.ready()
  })

  afterAll(async () => {
    await app.close()
    rmSync(root, { recursive: true, force: true })
    for (const [key, value] of Object.entries(envBackup)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  beforeEach(() => {
    hoisted.recordCalls.length = 0
    hoisted.fullAccessError = null
    hoisted.apiKeyContext = {
      id: 'key-1',
      userId: 'user-1',
      key: 'ihui_test_key',
      permissions: ['*'],
      allowedModels: [],
    }
  })

  async function rpc(body: Record<string, unknown>, injectOptions: Record<string, unknown> = {}) {
    const res = await app.inject({
      method: 'POST',
      url: '/mcp/magpie/settings',
      payload: body,
      ...injectOptions,
    })
    return { status: res.statusCode, body: res.body, json: res.json() as Record<string, unknown> }
  }

  async function callTool(name: string, args: Record<string, unknown> = {}) {
    const res = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name, arguments: args },
    })
    const result = (res.json.result ?? {}) as {
      content?: Array<{ type: string; text?: string }>
      structuredContent?: Record<string, unknown>
      isError?: boolean
    }
    return { res, result, text: result.content?.[0]?.text ?? '' }
  }

  it('GET 返回设置 MCP 自描述卡片与五个工具', async () => {
    const res = await app.inject({ method: 'GET', url: '/mcp/magpie/settings' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
    const card = res.json() as Record<string, unknown>
    expect(card.name).toBe('ihui-magpie-settings')
    expect((card.transport as Record<string, unknown>).endpoint).toBe('/mcp/magpie/settings')
    expect((card.tools as Array<Record<string, unknown>>).map((t) => t.name)).toEqual(TOOL_NAMES)
  })

  it('initialize 与 tools/list 返回协议信息与同名五工具', async () => {
    const init = await rpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18' },
    })
    expect(init.status).toBe(200)
    const initResult = init.json.result as Record<string, unknown>
    expect(initResult.protocolVersion).toBe('2025-06-18')
    expect((initResult.serverInfo as Record<string, unknown>).name).toBe('ihui-magpie-settings')
    expect(String(initResult.instructions)).toContain('Key')

    const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
    const tools = (list.json.result as { tools: Array<{ name: string }> }).tools
    expect(tools.map((t) => t.name)).toEqual(TOOL_NAMES)
  })

  it('get_config 返回配置且不泄露供应商 Key/账号凭据', async () => {
    const { result, text } = await callTool('get_config')
    expect(result.isError).toBeUndefined()
    const data = result.structuredContent as Record<string, unknown>
    expect(text).toContain('"routing_groups"')
    const providers = data.providers as Array<Record<string, unknown>>
    expect(providers).toHaveLength(1)
    expect(providers[0]).toMatchObject({
      id: 'acme',
      name: 'Acme AI',
      key_count: 1,
      account_count: 1,
    })
    expect(providers[0]!.keyList).toBeUndefined()
    expect(providers[0]!.accounts).toBeUndefined()
    expect(JSON.stringify(data)).not.toContain('sk-secret-should-not-leak')
    const groups = data.routing_groups as Array<Record<string, unknown>>
    expect(groups[0]).toMatchObject({ slug: 'coding', displayName: 'Coding', enabled: true })
    expect((data.settings as unknown[]).length).toBe(8)
    expect(hoisted.recordCalls).toHaveLength(1)
    expect(hoisted.recordCalls[0]).toMatchObject({
      model: 'mcp-tool-get_config',
      status: 'success',
    })
  })

  it('list_models 支持关键词过滤、limit 与截断标记', async () => {
    const filtered = await callTool('list_models', { query: 'claude' })
    const filteredData = filtered.result.structuredContent as Record<string, unknown>
    expect(filteredData.total).toBe(1)
    expect((filteredData.models as Array<Record<string, unknown>>)[0]).toMatchObject({
      id: 'claude-opus-4',
      provider: 'acme',
    })

    const limited = await callTool('list_models', { limit: 1 })
    const limitedData = limited.result.structuredContent as Record<string, unknown>
    expect(limitedData.total).toBe(3)
    expect(limitedData.truncated).toBe(true)
    expect((limitedData.models as unknown[]).length).toBe(1)

    const invalid = await callTool('list_models', { limit: 0 })
    expect(invalid.result.isError).toBe(true)
    expect(invalid.text).toContain('limit')
  })

  it('list_settings 返回八项可设置项与当前值', async () => {
    const { result, text } = await callTool('list_settings')
    expect(result.isError).toBeUndefined()
    const rows = (result.structuredContent as { settings: Array<Record<string, unknown>> }).settings
    expect(rows.map((r) => r.key)).toEqual([
      'routing.sink',
      'routing.firstToken',
      'routing.patience',
      'warmup.enabled',
      'warmup.hourUtc',
      'warmup.minuteUtc',
      'privacy.countMe',
      'privacy.shareUsage',
    ])
    expect(text).toContain('routing.sink = false')
    expect(text).toContain('warmup.hourUtc = 3')
    expect(text).toContain('privacy.countMe = false')
    expect(text).toContain('privacy.shareUsage = true')
  })

  it('privacy 匿名统计开关可设置并写本机文件，非法值返回 isError', async () => {
    const on = await callTool('set_setting', { key: 'privacy.countMe', value: true })
    expect(on.result.isError).toBeUndefined()
    expect(on.result.structuredContent).toMatchObject({ key: 'privacy.countMe', value: true })
    const shareOff = await callTool('set_setting', {
      key: 'privacy.shareUsage',
      value: false,
    })
    expect(shareOff.result.structuredContent).toMatchObject({
      key: 'privacy.shareUsage',
      value: false,
    })
    const saved = JSON.parse(readFileSync(statsFile, 'utf8')) as Record<string, unknown>
    expect(saved.countMe).toBe(true)
    expect(saved.shareUsage).toBe(false)
    expect(typeof saved.installId).toBe('string')
    expect(String(saved.installId).length).toBeGreaterThanOrEqual(8)

    const list = await callTool('list_settings')
    const rows = (list.result.structuredContent as { settings: Array<Record<string, unknown>> })
      .settings
    expect(rows.find((r) => r.key === 'privacy.countMe')?.value).toBe(true)
    expect(rows.find((r) => r.key === 'privacy.shareUsage')?.value).toBe(false)

    const bad = await callTool('set_setting', { key: 'privacy.countMe', value: 'yes-please' })
    expect(bad.result.isError).toBe(true)
  })

  it('set_setting 修改路由默认值并持久化，非法值/未知键返回 isError', async () => {
    const setSink = await callTool('set_setting', { key: 'routing.sink', value: true })
    expect(setSink.result.isError).toBeUndefined()
    expect(setSink.result.structuredContent).toMatchObject({ key: 'routing.sink', value: true })
    const setFirstToken = await callTool('set_setting', {
      key: 'routing.firstToken',
      value: '120',
    })
    expect(setFirstToken.result.structuredContent).toMatchObject({
      key: 'routing.firstToken',
      value: 120,
    })

    const list = await callTool('list_settings')
    const rows = (list.result.structuredContent as { settings: Array<Record<string, unknown>> })
      .settings
    expect(rows.find((r) => r.key === 'routing.sink')?.value).toBe(true)
    expect(rows.find((r) => r.key === 'routing.firstToken')?.value).toBe(120)

    const badBool = await callTool('set_setting', { key: 'routing.sink', value: 'maybe' })
    expect(badBool.result.isError).toBe(true)
    const badRange = await callTool('set_setting', { key: 'routing.patience', value: 86_401 })
    expect(badRange.result.isError).toBe(true)
    const unknownKey = await callTool('set_setting', { key: 'nope', value: 1 })
    expect(unknownKey.result.isError).toBe(true)
    const missingValue = await callTool('set_setting', { key: 'routing.sink' })
    expect(missingValue.result.isError).toBe(true)
  })

  it('set_setting 修改每日预热设置并落盘', async () => {
    for (const [key, value] of [
      ['warmup.enabled', true],
      ['warmup.hourUtc', 5],
      ['warmup.minuteUtc', '30'],
    ] as const) {
      const res = await callTool('set_setting', { key, value })
      expect(res.result.isError).toBeUndefined()
    }
    expect(existsSync(warmupFile)).toBe(true)
    const saved = JSON.parse(readFileSync(warmupFile, 'utf8')) as Record<string, unknown>
    expect(saved).toMatchObject({ enabled: true, hourUtc: 5, minuteUtc: 30 })
    const bad = await callTool('set_setting', { key: 'warmup.hourUtc', value: 24 })
    expect(bad.result.isError).toBe(true)
  })

  it('set_agent_model 复用 CLI 写模型，get_config 可见且 Key 只留掩码', async () => {
    const set = await callTool('set_agent_model', {
      agent: 'claude-code',
      model: 'ihui-test-model',
    })
    expect(set.result.isError).toBeUndefined()
    expect(set.result.structuredContent).toMatchObject({
      agent: 'claude-code',
      model: 'ihui-test-model',
      changed: true,
    })
    const settingsFile = path.join(agentHome, '.claude', 'settings.json')
    expect(existsSync(settingsFile)).toBe(true)
    expect(JSON.parse(readFileSync(settingsFile, 'utf8'))).toMatchObject({
      model: 'ihui-test-model',
    })

    const config = await callTool('get_config')
    const agents = (config.result.structuredContent as { agents: Array<Record<string, unknown>> })
      .agents
    expect(agents.some((a) => a.agent === 'claude-code' && a.model === 'ihui-test-model')).toBe(
      true,
    )

    const badAgent = await callTool('set_agent_model', {
      agent: '../evil',
      model: 'x',
    })
    expect(badAgent.result.isError).toBe(true)
    const unknownAgent = await callTool('set_agent_model', {
      agent: 'no-such-agent',
      model: 'x',
    })
    expect(unknownAgent.result.isError).toBe(true)
  })

  it('非回环来源、浏览器来源与域名重绑定一律 403', async () => {
    const body = { jsonrpc: '2.0', id: 1, method: 'tools/list' }
    const remote = await rpc(body, { remoteAddress: '203.0.113.9' })
    expect(remote.status).toBe(403)
    expect(remote.json.code).toBe('local_only')

    const browser = await rpc(body, { headers: { origin: 'https://evil.example' } })
    expect(browser.status).toBe(403)
    expect(browser.json.code).toBe('browser_forbidden')

    const referer = await rpc(body, { headers: { referer: 'https://evil.example/page' } })
    expect(referer.status).toBe(403)
    expect(referer.json.code).toBe('browser_forbidden')

    const secFetch = await rpc(body, { headers: { 'sec-fetch-site': 'cross-site' } })
    expect(secFetch.status).toBe(403)
    expect(secFetch.json.code).toBe('browser_forbidden')

    const rebind = await rpc(body, { headers: { host: 'evil.example' } })
    expect(rebind.status).toBe(403)
    expect(rebind.json.code).toBe('gateway_key_rebind')

    const getRemote = await app.inject({
      method: 'GET',
      url: '/mcp/magpie/settings',
      remoteAddress: '203.0.113.9',
    })
    expect(getRemote.statusCode).toBe(403)
  })

  it('受限/只读网关 Key 403 且不执行工具', async () => {
    hoisted.fullAccessError = {
      statusCode: 403,
      code: 'gateway_key_held',
      message: '该操作需要完整权限的网关 Key',
    }
    const res = await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    expect(res.status).toBe(403)
    expect(res.json.code).toBe('gateway_key_held')
    expect(hoisted.recordCalls).toHaveLength(0)
  })

  it('缺少网关 Key 返回 401', async () => {
    hoisted.apiKeyContext = null
    const res = await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
    expect(res.status).toBe(401)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
