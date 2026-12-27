// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import developerRelayGatewayMcpRoutes from '../src/routes/developer-relay-gateway-mcp.js'
import { MagpieAdminError } from '../src/services/relay-magpie-admin-auth.js'
import type * as GatewayKeysModule from '../src/services/relay-magpie-gateway-keys.js'
import { gatewayKeyMcpSettings } from '../src/services/relay-magpie-gateway-keys.js'

const OWNER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const KEY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const KEY_ID_OTHER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

const h = vi.hoisted(() => ({
  listKeys: vi.fn(),
  setMcp: vi.fn(),
  listMcp: vi.fn(),
}))

vi.mock('../src/plugins/require-permission.js', () => ({
  requireAuth: vi.fn(async (request: { headers: Record<string, unknown>; userId?: string }) => {
    const raw = request.headers['x-test-user']
    if (typeof raw === 'string' && raw) request.userId = raw
  }),
}))

vi.mock('../src/services/relay-magpie-gateway-keys.js', async (importOriginal) => {
  const actual = await importOriginal<typeof GatewayKeysModule>()
  return {
    ...actual,
    listMagpieGatewayKeys: h.listKeys,
    setMagpieGatewayKeyListSetting: h.setMcp,
    listMagpieKeyMcp: h.listMcp,
  }
})

function keyView(overrides: Record<string, unknown> = {}) {
  return {
    id: KEY_ID,
    name: 'Codex',
    keyMasked: 'ihui_abcd…wxyz',
    enabled: true,
    modelsUnrestricted: true,
    models: null,
    mcp: ['ihui-magpie-search'],
    mcpAll: false,
    ...overrides,
  }
}

async function buildApp() {
  const app = Fastify({ logger: false })
  await app.register(developerRelayGatewayMcpRoutes, { prefix: '/api' })
  await app.ready()
  return app
}

describe('developer gateway key MCP whitelist routes', () => {
  beforeEach(() => {
    h.listKeys.mockReset()
    h.setMcp.mockReset()
    h.listMcp.mockReset()
    h.listMcp.mockResolvedValue({
      servers: [{ name: 'github', title: 'GitHub MCP', tools: ['search'], own: false }],
    })
  })

  it('lists only the logged-in user gateway keys with available servers', async () => {
    h.listKeys.mockResolvedValue([keyView()])
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/developer/relay/magpie-gateway-keys',
      headers: { 'x-test-user': OWNER },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.code).toBe(0)
    expect(body.data.keys).toEqual([
      expect.objectContaining({ id: KEY_ID, mcp: ['ihui-magpie-search'], mcpAll: false }),
    ])
    expect(body.data.servers).toEqual([
      { name: 'github', title: 'GitHub MCP', tools: ['search'], own: false },
    ])
    expect(h.listKeys).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: OWNER,
        keyId: 'developer-web',
        permissions: ['magpie:gateway:user'],
      }),
    )
    await app.close()
  })

  it('passes each caller user id so another user only sees their own keys', async () => {
    h.listKeys.mockImplementation(async (caller: { userId: string }) =>
      caller.userId === OWNER ? [keyView()] : [keyView({ id: KEY_ID_OTHER, name: 'Other' })],
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/developer/relay/magpie-gateway-keys',
      headers: { 'x-test-user': OTHER },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.keys).toEqual([expect.objectContaining({ id: KEY_ID_OTHER })])
    expect(h.listKeys).toHaveBeenCalledWith(expect.objectContaining({ userId: OTHER }))
    await app.close()
  })

  it('saves MCP whitelist with the logged-in user id and returns sanitized key', async () => {
    h.setMcp.mockResolvedValue(keyView({ mcp: ['github/search'], mcpAll: false }))
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/developer/relay/magpie-gateway-keys/${KEY_ID}/mcp`,
      headers: { 'x-test-user': OWNER, 'content-type': 'application/json' },
      payload: { mcp: ['github/search'] },
    })
    expect(res.statusCode).toBe(200)
    expect(h.setMcp).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: OWNER,
        keyId: 'developer-web',
        permissions: ['magpie:gateway:user'],
      }),
      { id: KEY_ID, mcp: ['github/search'] },
      'mcp',
    )
    expect(res.json().data.key).toMatchObject({ id: KEY_ID, mcp: ['github/search'], mcpAll: false })
    expect(JSON.stringify(res.json())).not.toContain('permissions')
    await app.close()
  })

  it('returns the service 404 for another user key or a missing key', async () => {
    h.setMcp.mockRejectedValue(
      new MagpieAdminError('网关 Key 不存在', 404, 'gateway_key_not_found'),
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/developer/relay/magpie-gateway-keys/${KEY_ID}/mcp`,
      headers: { 'x-test-user': OTHER, 'content-type': 'application/json' },
      payload: { mcp: ['github/search'] },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json()).toMatchObject({ code: 404, message: '网关 Key 不存在' })
    await app.close()
  })

  it('rejects malformed payload before touching the service', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: `/api/developer/relay/magpie-gateway-keys/${KEY_ID}/mcp`,
      headers: { 'x-test-user': OWNER, 'content-type': 'application/json' },
      payload: { mcp: ['github'], admin: true },
    })
    expect(res.statusCode).toBe(400)
    expect(h.setMcp).not.toHaveBeenCalled()
    await app.close()
  })

  it('rejects malformed key id before touching the service', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/developer/relay/magpie-gateway-keys/not-a-uuid/mcp',
      headers: { 'x-test-user': OWNER, 'content-type': 'application/json' },
      payload: { mcp: ['github'] },
    })
    expect(res.statusCode).toBe(400)
    expect(h.setMcp).not.toHaveBeenCalled()
    await app.close()
  })

  it('rejects unauthenticated request', async () => {
    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/developer/relay/magpie-gateway-keys',
    })
    expect(res.statusCode).toBe(401)
    await app.close()
  })

  it('parses stored MCP whitelist from permissions and treats empty as allow-all', () => {
    const encoded = encodeURIComponent(JSON.stringify(['github/search', 'ihui-magpie-search']))
    expect(gatewayKeyMcpSettings([`magpie:mcp:${encoded}`, 'chat:write'])).toEqual({
      mcp: ['github/search', 'ihui-magpie-search'],
      mcpAll: false,
    })
    expect(gatewayKeyMcpSettings(['chat:write'])).toEqual({ mcp: [], mcpAll: true })
    expect(gatewayKeyMcpSettings('not-json')).toEqual({ mcp: [], mcpAll: true })
  })
})
