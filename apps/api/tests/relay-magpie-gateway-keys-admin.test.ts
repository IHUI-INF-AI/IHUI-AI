import { describe, expect, it } from 'vitest'
import {
  adminCallerFromRequest,
  sanitizeGatewayKeyForAdmin,
} from '../src/routes/admin/relay-magpie-gateway-keys.js'

describe('admin gateway key mcp whitelist helpers', () => {
  it('sanitizes key view and marks empty whitelist as all', () => {
    const base = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Codex',
      keyMasked: 'ihui_abcd…wxyz',
      enabled: true,
      modelsUnrestricted: false,
      models: ['a', 'b'],
      mcp: ['ihui-magpie-search'],
      permissions: ['magpie:mcp:secret'],
    }
    const view = sanitizeGatewayKeyForAdmin(
      base as unknown as Parameters<typeof sanitizeGatewayKeyForAdmin>[0],
    )
    expect(view).toEqual({
      id: base.id,
      name: 'Codex',
      keyMasked: 'ihui_abcd…wxyz',
      enabled: true,
      modelsUnrestricted: false,
      modelCount: 2,
      mcp: ['ihui-magpie-search'],
      mcpAll: false,
    })
    expect(JSON.stringify(view)).not.toContain('permissions')

    const all = sanitizeGatewayKeyForAdmin({
      ...base,
      mcp: null,
    } as unknown as Parameters<typeof sanitizeGatewayKeyForAdmin>[0])
    expect(all.mcp).toEqual([])
    expect(all.mcpAll).toBe(true)
  })

  it('builds admin caller from jwt payload and rejects missing user', () => {
    expect(adminCallerFromRequest({ jwtPayload: { userId: 'u-1' } } as never)).toMatchObject({
      userId: 'u-1',
      scope: 'any',
    })
    expect(() => adminCallerFromRequest({ jwtPayload: {} } as never)).toThrow()
  })
})
