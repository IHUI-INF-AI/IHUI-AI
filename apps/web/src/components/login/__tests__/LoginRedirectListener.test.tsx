// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'

/**
 * LoginRedirectListener 懒触发策略契约测试(2026-07-24 深度根治版)。
 *
 * 锁定行为(用户要求"刷新进项目不弹窗,刚打开项目不弹窗"):
 * - `?reauth=1&next=<公开路径>` → 不弹窗,清理 URL(回归根因:旧版 reauth 分支无 isPublicPath 检查)
 * - `?reauth=1&next=<受保护路径>` → 弹窗,清理 URL
 * - `login_redirect=<公开路径>` cookie → 不弹窗,清理 cookie
 * - `login_redirect=<受保护路径>` cookie + 当前页面是公开页面 → 不弹窗(2026-07-26 新增:用户要求)
 * - `login_redirect=<受保护路径>` cookie + 当前页面是受保护页面 → 弹窗 + 清理 cookie
 * - 无 reauth 无 cookie → 不弹窗
 *
 * 深度根治(2026-07-24):
 * - LoginRedirectListener 改用共享模块 `@/lib/login-dialog-trigger` 的 isPublicPath + openLoginDialogOnce
 * - 测试用真实共享模块 + mock 底层 store,验证端到端行为
 * - openLoginDialogOnce 自带全局去重 guard,每个 case 前 __resetOpenGuardForTest 重置
 *
 * 2026-07-26 加强:cookie 分支额外检查当前路径,避免"在公开页面刷新残留 cookie"误弹
 *  - 用户场景:先访问 /dashboard → 留下 cookie login_redirect=/dashboard → 在首页 / 刷新
 *  - 旧逻辑:target=/dashboard 不是公开 → 弹窗(违反用户"刷新进项目不要弹窗")
 *  - 新逻辑:当前路径 / 是公开 → 不弹窗
 *
 * 目的:固定两个分支(reauth + cookie)的懒触发契约,防止后续 agent 误改回"全路径弹窗"。
 * 历史教训:a0bc9e5c5 只修了 cookie 分支,reauth 分支"保持不变"导致刷新 `/?reauth=1&next=/` 仍弹窗。
 */

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  search: { value: '' },
  cookie: { value: '' },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(mocks.search.value),
}))

vi.mock('@/stores/login-dialog', () => ({
  // login-dialog-trigger 内部用 getState() + subscribe(),不是 hook
  useLoginDialogStore: {
    getState: () => ({ open: mocks.open }),
    subscribe: vi.fn(() => () => {}),
  },
}))

import { LoginRedirectListener } from '../LoginRedirectListener'
import { __resetOpenGuardForTest } from '@/lib/login-dialog-trigger'

describe('LoginRedirectListener 懒触发策略', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.search.value = ''
    mocks.cookie.value = ''
    __resetOpenGuardForTest()
    window.history.replaceState({}, '', '/')
    Object.defineProperty(window.document, 'cookie', {
      configurable: true,
      get: () => mocks.cookie.value,
      set: (v: string) => {
        if (v.includes('max-age=0')) {
          mocks.cookie.value = mocks.cookie.value
            .split('; ')
            .filter((c) => !c.startsWith('login_redirect='))
            .join('; ')
        } else {
          mocks.cookie.value = (mocks.cookie.value ? mocks.cookie.value + '; ' : '') + v
        }
      },
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('?reauth=1&next=/ (next 是公开路径 /) → 不弹窗 + URL 被清理', () => {
    mocks.search.value = 'reauth=1&next=' + encodeURIComponent('/')
    window.history.replaceState({}, '', '/?reauth=1&next=' + encodeURIComponent('/'))

    render(<LoginRedirectListener />)

    expect(mocks.open).not.toHaveBeenCalled()
    expect(window.location.search).toBe('')
  })

  it('?reauth=1&next=/login (next 是公开路径 /login) → 不弹窗 + URL 被清理', () => {
    mocks.search.value = 'reauth=1&next=' + encodeURIComponent('/login')
    window.history.replaceState({}, '', '/?reauth=1&next=' + encodeURIComponent('/login'))

    render(<LoginRedirectListener />)

    expect(mocks.open).not.toHaveBeenCalled()
    expect(window.location.search).toBe('')
  })

  it('?reauth=1&next=/dashboard (next 是受保护路径) → 弹窗 + URL 被清理', () => {
    mocks.search.value = 'reauth=1&next=' + encodeURIComponent('/dashboard')
    window.history.replaceState({}, '', '/?reauth=1&next=' + encodeURIComponent('/dashboard'))

    render(<LoginRedirectListener />)

    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(mocks.open).toHaveBeenCalledWith('login', '/dashboard')
    expect(window.location.search).toBe('')
  })

  it('?reauth=1&next=/sso/redirect?redirect=x (next 是受保护 SSO 路径) → 弹窗', () => {
    const next = '/sso/redirect?redirect=' + encodeURIComponent('https://app.example.com')
    mocks.search.value = 'reauth=1&next=' + encodeURIComponent(next)
    window.history.replaceState({}, '', '/?reauth=1&next=' + encodeURIComponent(next))

    render(<LoginRedirectListener />)

    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(mocks.open).toHaveBeenCalledWith('login', next)
  })

  it('login_redirect=/ cookie (target 是公开路径 /) → 不弹窗 + cookie 被清理', () => {
    mocks.cookie.value = 'login_redirect=' + encodeURIComponent('/')

    render(<LoginRedirectListener />)

    expect(mocks.open).not.toHaveBeenCalled()
    expect(mocks.cookie.value).not.toContain('login_redirect=')
  })

  it('login_redirect=/dashboard cookie 在 / (公开页面) → 不弹窗 + cookie 被清理(2026-07-26 加强:用户要求"刷新进项目不要弹窗")', () => {
    // 模拟用户场景:先访问 /dashboard 留下 cookie,然后在首页 / 刷新
    // 旧逻辑:target=/dashboard 不是公开 → 弹窗(违反用户约定)
    // 新逻辑:当前路径 / 是公开 → 不弹窗(用户已在公开页面,弹窗纯属打扰)
    mocks.cookie.value = 'login_redirect=' + encodeURIComponent('/dashboard')
    window.history.replaceState({}, '', '/')

    render(<LoginRedirectListener />)

    expect(mocks.open).not.toHaveBeenCalled()
    expect(mocks.cookie.value).not.toContain('login_redirect=')
  })

  it('login_redirect=/dashboard cookie 在 /dashboard (受保护页面) → 弹窗 + cookie 被清理', () => {
    // 模拟用户场景:在受保护页面 /dashboard 刷新,确实需要登录
    // 当前路径 + cookie target 都是受保护路径 → 弹窗
    mocks.cookie.value = 'login_redirect=' + encodeURIComponent('/dashboard')
    window.history.replaceState({}, '', '/dashboard')

    render(<LoginRedirectListener />)

    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(mocks.open).toHaveBeenCalledWith('login', '/dashboard')
    expect(mocks.cookie.value).not.toContain('login_redirect=')
  })

  it('login_redirect=/dashboard cookie 在 /news 资讯详情页(公开页) → 不弹窗 + cookie 被清理', () => {
    mocks.cookie.value = 'login_redirect=' + encodeURIComponent('/dashboard')
    window.history.replaceState({}, '', '/news/817848fc-feea-4f9b-8a43-2713673faeb3')

    render(<LoginRedirectListener />)

    expect(mocks.open).not.toHaveBeenCalled()
    expect(mocks.cookie.value).not.toContain('login_redirect=')
  })

  it('login_redirect=/dashboard cookie 在 /chat (受保护页面) → 弹窗 + cookie 被清理', () => {
    // 模拟用户场景:cookie 残留 /dashboard,但用户当前在 /chat 受保护页面
    // 当前路径是受保护 + target 也是受保护 → 弹窗(用户没登录访问受保护页面)
    mocks.cookie.value = 'login_redirect=' + encodeURIComponent('/dashboard')
    window.history.replaceState({}, '', '/chat')

    render(<LoginRedirectListener />)

    expect(mocks.open).toHaveBeenCalledTimes(1)
    expect(mocks.open).toHaveBeenCalledWith('login', '/dashboard')
    expect(mocks.cookie.value).not.toContain('login_redirect=')
  })

  it('无 reauth 无 cookie → 不弹窗', () => {
    render(<LoginRedirectListener />)
    expect(mocks.open).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
