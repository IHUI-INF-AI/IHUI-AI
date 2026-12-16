// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 桌面端从号池拉取税局会话：客户端路径与 API 注册前缀必须同源（2026-12-17 立）。
 *
 * 立因：桌面端曾把路径写成 /api/tax-session/pull，而路由实际挂在
 * /api/admin/tax-session，真实调用恒 404 —— 桌面端永远拉不到号池会话；
 * 两端各自硬编码字符串不会在编译期报错，所以这里用源码反向锁钉死。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(__dirname, '../../../../..')

describe('tax-session 桌面端拉取路径契约', () => {
  it('桌面端 pull 地址必须与 API 注册前缀一致', () => {
    const routesIndex = readFileSync(resolve(ROOT, 'apps/api/src/routes/index.ts'), 'utf8')
    const prefix = routesIndex.match(
      /server\.register\(taxSessionRoutes,\s*\{\s*prefix:\s*'([^']+)'\s*\}\)/,
    )?.[1]
    expect(prefix).toBe('/api/admin/tax-session')

    const rust = readFileSync(
      resolve(ROOT, 'apps/desktop/src-tauri/src/tax_session_keepalive.rs'),
      'utf8',
    )
    expect(rust).toContain('format!("{}/api/admin/tax-session/pull"')
    expect(rust).not.toContain('format!("{}/api/tax-session/pull"')
  })
})
