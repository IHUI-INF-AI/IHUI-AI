// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const REPO = resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(resolve(REPO, rel), 'utf8')
const stripRustAndTsComments = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

describe('官方网厅不得再创建独立浏览器窗口', () => {
  it('CDP 客户端不得主动建 target 或把后台页拉到前台', () => {
    const src = stripRustAndTsComments(
      read('apps/api/src/services/official-channel/cdp-client.ts'),
    )
    expect(src).not.toMatch(/Page\.bringToFront/)
    expect(src).not.toMatch(/Target\.createTarget/)
    expect(src).not.toContain('/json/new')
    expect(src).toMatch(/Page\.setWebLifecycleState/)
    expect(src).toMatch(/Emulation\.setFocusEmulationEnabled/)
  })

  it('桌面端 popout 永久拒绝且不再保留独立浏览器窗口降级创建路径', () => {
    const src = read('apps/desktop/src-tauri/src/embedded_browser.rs')
    expect(src).not.toContain('spawn_degraded_window')
    expect(src).not.toContain('NewWindowResponse::Allow')
    expect(src).toMatch(/pub async fn open_popout_window[\s\S]{0,600}IpcError::permission/)
    expect(src).toMatch(/browser_args_for_keepalive/)
  })

  it('税局保活窗使用独立 profile、无调试口并强制隐藏成工具窗', () => {
    const keepalive = read('apps/desktop/src-tauri/src/tax_session_keepalive.rs')
    expect(keepalive).toContain('"builtin-browser-profile/tax-keeper-profile"')
    expect(keepalive).toMatch(/browser_args_for_keepalive\(\)/)
    expect(keepalive).toMatch(/WS_EX_TOOLWINDOW/)
    expect(keepalive).toMatch(/WS_EX_NOACTIVATE/)
    expect(keepalive).toMatch(/SW_HIDE/)
  })

  it('税局隐藏保活窗同时给统一认证主会话保活，且用顶层 OAuth2 授权导航避开页面 CSP 拦截', () => {
    const keepalive = read('apps/desktop/src-tauri/src/tax_session_keepalive.rs')
    expect(keepalive).toContain('TAX_SSO_AUTHORIZE_URL')
    expect(keepalive).toContain('https://tpass.jilin.chinatax.gov.cn:8443/api/v1.0/auth/oauth2/login')
    expect(keepalive).toContain('tax_sso_bounce_url')
    expect(keepalive).toContain('TAX_SSO_BOUNCE_TICKS')
    expect(keepalive).toContain('TAX_RESUME_GAP')
    expect(keepalive).toContain('ticks_since_sso_bounce')
    expect(keepalive).not.toContain('ihui-tax-sso-keepalive')
  })
})