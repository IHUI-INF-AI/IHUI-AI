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
  it('Web 用户页使用共享编辑器并只调 /api/developer 用户态接口', () => {
    const page = read('apps/web/app/(main)/developer/relay/keys/page.tsx')
    expect(page).toContain("from '@/components/developer/gateway-key-mcp-editor'")
    expect(page).toContain('GatewayKeyMcpEditor')
    expect(page).toContain('/api/developer/relay/keys/${encodeURIComponent(id)}/mcp')
    expect(page).toContain("t('mcpWhitelist')")
    expect(stripComments(page)).not.toContain('/api/admin/relay')
  })

  it('管理面板复用同一编辑器，不保留第二套 MCP 文本解析', () => {
    const panel = read(
      'apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx',
    )
    expect(panel).toContain("from '@/components/developer/gateway-key-mcp-editor'")
    expect(panel).toContain('<GatewayKeyMcpEditor')
    expect(panel).not.toContain('function parseMcpText')
    expect(panel).toContain('data-testid="magpie-mcp-whitelist-panel"')
  })

  it('RN 共享壳（小程序同源）提供 MCP 白名单保存且不调用 admin 接口', () => {
    const screen = read('apps/mobile-rn/src/screens/DeveloperConsoleScreen.tsx')
    expect(screen).toContain('saveKeyMcp')
    expect(screen).toContain('/api/developer/relay/keys/${encodeURIComponent(key.id)}/mcp')
    expect(screen).toContain('保存 MCP')
    expect(stripComments(screen)).not.toContain('/api/admin/relay')
  })

  it('用户态路由只挂 requireAuth 并按登录 userId 取归属', () => {
    const route = read('apps/api/src/routes/developer-relay-gateway-mcp.ts')
    expect(route).toContain("server.addHook('preHandler', requireAuth)")
    expect(route).toContain('gatewayCallerFromUserId(userId)')
    expect(route).not.toContain('requireAdmin')
    const index = read('apps/api/src/routes/index.ts')
    expect(index).toContain('developerRelayGatewayMcpRoutes')
    expect(index).toContain("server.register(developerRelayGatewayMcpRoutes, { prefix: '/api' })")
  })

  it('用户 Key 列表返回每把 Key 的 mcp 状态与可选 MCP 服务器', () => {
    const dev = read('apps/api/src/routes/developer-relay.ts')
    expect(dev).toContain('gatewayKeyMcpSettings(row.permissions)')
    expect(dev).toContain('servers: (await listMagpieKeyMcp()).servers')
  })
})
