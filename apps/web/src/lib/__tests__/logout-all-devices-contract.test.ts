// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「退出所有设备」契约锁(2026-11-30 立)。
 *
 * 现状核对:`settings/authorizations` 页早已能逐条撤销 refresh 会话(单会话级),
 * 但没有"一次清空"的应急入口。丢手机/怀疑凭证泄露时,用户只能逐条点,且不知道
 * 还有没有别的活会话。本锁钉的是那条一次性全量通道。
 *
 * 契约:
 *  ① 服务端存在 POST /auth/logout-all,必须登录,调用 revokeAllUserRefreshTokens 并清 cookie;
 *  ② 会话管理页必须真的打这个端点,确认走 Dialog(项目禁原生 confirm),不搞"点了就退";
 *  ③ 成功后必须走本地 logout 收口,不能只清服务端令牌而把前端会话留在内存里。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../../../../..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf-8')

const AUTH_FILE = 'apps/api/src/routes/auth.ts'
const PAGE_UI = 'apps/web/app/(main)/settings/authorizations/page.tsx'
const LEGACY_DEVICES_UI = 'apps/web/app/(main)/user/security/DevicesSection.tsx'

describe('退出所有设备:服务端契约', () => {
  const auth = read(AUTH_FILE)

  it('logout-all 路由存在、必须登录、吊销全部 refresh token 并清 cookie', () => {
    const start = auth.indexOf("'/logout-all'")
    expect(start, '缺少 /logout-all 路由').toBeGreaterThan(-1)
    const block = auth.slice(start, auth.indexOf('server.post(', start + 10))

    expect(block).toContain('preHandler: [authenticate]')
    expect(block).toContain('revokeAllUserRefreshTokens(request.userId!')
    expect(block).toContain('clearAuthCookies(reply)')
  })
})

describe('退出所有设备:会话管理页接线', () => {
  const pageUi = read(PAGE_UI)

  it('端点被真实调用,且确认走 Dialog 而非原生 confirm', () => {
    expect(pageUi).toContain("'/api/auth/logout-all'")
    expect(pageUi).toContain("t('sessionLogoutAll')")
    expect(pageUi).toContain('logoutAllOpen')
    expect(pageUi).not.toContain('window.confirm')
  })

  it('成功后才本地登出(服务端令牌与前端会话同时收口)', () => {
    expect(pageUi).toContain('useAuthStore.getState().logout()')
  })

  it('遗留设备列表不再保留无处理函数的"退出"按钮(死控件)', () => {
    const legacy = read(LEGACY_DEVICES_UI)
    expect(legacy).not.toContain("t('logout')")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
