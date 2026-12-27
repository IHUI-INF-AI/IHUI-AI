// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

/** 去掉注释后再查接口字面量，避免把「不得调用 admin」说明当成误报。 */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

describe('P14 批次 A1：网关 Key MCP 白名单用户自助', () => {
  it('Web 用户页只挂一份开发者自助面板，不再叠加第二套编辑弹窗', () => {
    const page = read('apps/web/app/(main)/developer/relay/keys/page.tsx')
    expect(page).toContain("from '@/components/developer/gateway-key-mcp-panel'")
    expect(page).toContain('<GatewayKeyMcpPanel />')
    expect(page).not.toContain('GatewayKeyMcpEditor')
    expect(page.match(/<GatewayKeyMcpPanel\s*\/>/g)?.length).toBe(1)
    expect(stripComments(page)).not.toContain('/api/admin/relay')
  })

  it('开发者自助面板走用户态端点，管理后台不再重复挂载 MCP 白名单', () => {
    const panel = read('apps/web/src/components/developer/gateway-key-mcp-panel.tsx')
    expect(panel).toContain("fetchApi<KeysView>('/api/developer/relay/magpie-gateway-keys')")
    expect(panel).toContain(
      '`/api/developer/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`',
    )
    expect(panel).toContain("from '@/components/developer/gateway-key-mcp-editor'")
    expect(panel).toContain('<GatewayKeyMcpEditor')
    expect(panel).not.toContain('function parseMcpText')
    expect(stripComments(panel)).not.toContain('/api/admin/relay')
    const adminInsights = read('apps/web/app/(main)/admin/relay/insights/page.tsx')
    expect(adminInsights).not.toContain('magpie-mcp-whitelist-panel')
    expect(adminInsights).not.toContain('GatewayKeyMcpPanel')
  })

  it('RN 共享壳（小程序同源）提供 MCP 白名单自助且不调用 admin 接口', () => {
    const screen = read('apps/mobile-rn/src/screens/DeveloperConsoleScreen.tsx')
    expect(screen).toContain('saveMcp')
    expect(screen).toContain('/api/developer/relay/magpie-gateway-keys')
    expect(screen).toContain(
      '`/api/developer/relay/magpie-gateway-keys/${encodeURIComponent(key.id)}/mcp`',
    )
    expect(screen).toContain('网关 Key MCP 白名单')
    expect(stripComments(screen)).not.toContain('/api/admin/relay')
  })

  it('用户态路由只挂 requireAuth，并按登录用户构造归属调用者', () => {
    const route = read('apps/api/src/routes/developer-relay-gateway-mcp.ts')
    expect(route).toContain("server.addHook('preHandler', requireAuth)")
    expect(route).toContain("buildGatewayKeyWebCaller(userId, 'developer-web')")
    expect(route).toContain('listMagpieGatewayKeys')
    expect(route).toContain('setMagpieGatewayKeyListSetting')
    expect(route).not.toContain('requireAdmin')
    const index = read('apps/api/src/routes/index.ts')
    expect(index).toContain('developerRelayGatewayMcpRoutes')
    expect(index).toContain("server.register(developerRelayGatewayMcpRoutes, { prefix: '/api' })")
  })

  it('MCP 路由与脱敏校验只有一份实现，developer-relay 不再重复注册', () => {
    const dev = read('apps/api/src/routes/developer-relay.ts')
    expect(dev).not.toContain('/developer/relay/magpie-gateway-keys')
    expect(dev).not.toContain('gatewayKeyMcpSettings(row.permissions)')
    const service = read('apps/api/src/services/relay-magpie-gateway-keys.ts')
    expect(service).toContain("from './relay-magpie-gateway-key-view.js'")
    expect(service).toContain('return sanitizeGatewayKeyView(row)')
    for (const rel of [
      'apps/api/src/routes/admin/relay-magpie-gateway-keys.ts',
      'apps/api/src/routes/developer-relay.ts',
      'apps/mobile-rn/src/screens/DeveloperConsoleScreen.tsx',
      'apps/web/src/components/developer/gateway-key-mcp-panel.tsx',
    ]) {
      const text = read(rel)
      expect(text).not.toMatch(/^<{7} /m)
      expect(text).not.toMatch(/^>{7} /m)
    }
  })
})
