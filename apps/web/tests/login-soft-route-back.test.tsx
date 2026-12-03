// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, cleanup } from '@testing-library/react'

/**
 * /login 独立页导航契约(2026-12-03 改版后)。
 *
 * 改版把 /login 从“弹窗 + back 回前一页”改成真正的独立登录页:
 * - 未登录直链/站内点入都停留在本页,不再 back() 把用户退回 about:blank;
 * - 只有登录成功回调才按 ?redirect= 做站内跳转,且仍过 resolveSafeRedirectTarget;
 * - 登录弹窗(LoginDialog)仍是侧栏/顶栏入口的另一条路径,但这页不再调用 open('login')。
 */
const mocks = vi.hoisted(() => ({
  open: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  search: { value: '' },
  onSuccess: null as null | (() => void),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: mocks.back, replace: mocks.replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mocks.search.value),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/link', async () => {
  const React = await import('react')
  return {
    default: ({ children, href }: { children?: unknown; href?: string }) =>
      React.createElement('a', { href }, children as never),
  }
})

vi.mock('@/stores/login-dialog', () => ({
  useLoginDialogStore: { getState: () => ({ open: mocks.open }) },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: { getState: () => ({ isAuthenticated: false, user: null }) },
}))

vi.mock('@ihui/ui-react', () => ({ QrTab: () => null }))
vi.mock('@/components/login/QrCodeLogin', () => ({ QrCodeLogin: () => null }))
vi.mock('@/components/login/LoginFormContent', () => ({
  QR_PLATFORMS: [{ key: 'app' }, { key: 'wechat' }],
  LoginFormContent: (props: { onSuccess?: () => void }) => {
    mocks.onSuccess = props.onSuccess ?? null
    return null
  },
}))

import React from 'react'
import LoginPageClient from '../app/login/PageClient'

describe('/login 独立页导航契约', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.search.value = ''
    mocks.onSuccess = null
  })

  afterEach(() => {
    cleanup()
  })

  it('新标签直链:不 back、不 replace、不弹登录弹窗,停留渲染登录表单', () => {
    mocks.search.value = ''
    render(<LoginPageClient />)
    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
    expect(mocks.open).not.toHaveBeenCalled()
    expect(mocks.onSuccess).toBeTypeOf('function')
  })

  it('站内 SPA 点入(history=3):也不 back 出站,停留本页', () => {
    Object.defineProperty(window.history, 'length', { configurable: true, value: 3 })
    render(<LoginPageClient />)
    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('外站 referrer 进来:不把用户 back 回外站', () => {
    Object.defineProperty(window.history, 'length', { configurable: true, value: 2 })
    Object.defineProperty(document, 'referrer', { configurable: true, get: () => 'https://example.com/x' })
    render(<LoginPageClient />)
    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('登录成功才按 ?redirect= 跳站内目标(仍经过守卫)', () => {
    mocks.search.value = 'redirect=%2Fedu%2Fcourses'
    render(<LoginPageClient />)
    expect(mocks.onSuccess).toBeTypeOf('function')
    mocks.onSuccess?.()
    expect(mocks.replace).toHaveBeenCalledWith('/edu/courses')
    expect(mocks.back).not.toHaveBeenCalled()
    expect(mocks.open).not.toHaveBeenCalled()
  })
})
