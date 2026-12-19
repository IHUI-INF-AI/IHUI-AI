// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的二维码 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 QrCodeScreen,标题/提示/邀请码标签走三个文案槽;
 *  ② 二维码图形经 renderQr 槽注入(Web 自绘网格),共享屏不自己画;
 *  ③ 未登录不渲染屏幕,先出登录提示;
 *  ④ 分享按钮真复制 origin+url,成功与失败分别落本端提示通道。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, act, cleanup } from '@testing-library/react'

import QrCodePage from '../page'

interface CapturedProps {
  t: (key: string) => string
  info: { content: string; url: string; inviteCode: string } | null
  loading: boolean
  error: string
  titleText?: string
  tipText?: string
  codeLabel?: string
  renderQr?: () => React.ReactNode
  onShare: () => void
  onCopyCode?: () => void
  onRetry: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  allow: true,
  toasts: [] as string[],
  backs: 0,
  copyOk: true,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: () => {
      mocks.backs += 1
    },
  }),
}))

vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    success: (m: string) => mocks.toasts.push(`success:${m}`),
    error: (m: string) => mocks.toasts.push(`error:${m}`),
    info: (m: string) => mocks.toasts.push(`info:${m}`),
  }),
}))

// shareOnWeb 走 sonner 统一提示;jsdom 没有 navigator.share,自动降级复制并落这里
vi.mock('sonner', () => ({
  toast: {
    success: (m: string) => mocks.toasts.push(`success:${m}`),
    error: (m: string) => mocks.toasts.push(`error:${m}`),
  },
}))

vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div', { 'data-testid': 'auth-gate' }),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: () =>
    Promise.resolve({ content: 'IHUI-QR', url: '/invite/abc', inviteCode: 'AB12CD' }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: { content: 'IHUI-QR', url: '/invite/abc', inviteCode: 'AB12CD' },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  QrCodeScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'qr-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 QrCodeScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
  mocks.toasts.length = 0
  mocks.backs = 0
  mocks.copyOk = true
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (v: string) =>
        mocks.copyOk ? Promise.resolve() : Promise.reject(new Error(`denied ${v}`)),
    },
  })
})

describe('我的二维码 × QrCodeScreen 装配', () => {
  it('渲染体交给共享屏,三个文案槽与二维码槽都注入', () => {
    const { getByTestId } = render(React.createElement(QrCodePage))
    expect(getByTestId('qr-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.titleText).toBe('title')
    expect(props.tipText).toBe('scanHint')
    expect(props.codeLabel).toBe('inviteCode')
    expect(props.info?.inviteCode).toBe('AB12CD')
    expect(typeof props.renderQr).toBe('function')
    expect(props.renderQr?.()).toBeTruthy()
    expect(props.colorScheme).toBe('light')
  })

  it('未登录先出登录提示,不渲染屏幕', () => {
    mocks.allow = false
    const { getByTestId, queryByTestId } = render(React.createElement(QrCodePage))
    expect(getByTestId('auth-gate')).toBeTruthy()
    expect(queryByTestId('qr-screen')).toBeNull()
  })

  it('分享复制 origin+url,成功与失败分别落提示通道', async () => {
    render(React.createElement(QrCodePage))
    await act(async () => {
      lastProps().onShare()
      await Promise.resolve()
    })
    expect(mocks.toasts).toEqual(['success:copied'])

    mocks.copyOk = false
    await act(async () => {
      lastProps().onShare()
      await Promise.resolve()
    })
    expect(mocks.toasts).toEqual(['success:copied', 'error:copyFailed'])
  })

  it('复制邀请码按钮把裸码复制到剪贴板并给出成功提示', async () => {
    render(React.createElement(QrCodePage))
    expect(typeof lastProps().onCopyCode).toBe('function')
    await act(async () => {
      lastProps().onCopyCode?.()
      await Promise.resolve()
    })
    expect(mocks.toasts).toEqual(['success:codeCopied'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
