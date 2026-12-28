// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, act, cleanup } from '@testing-library/react'

import QrCodePage from '../page'

interface QrData {
  content: string
  url: string
  inviteCode: string
  qrSvg: string
}

const mocks = vi.hoisted(() => ({
  allow: true,
  data: {
    content: '/invite/abc',
    url: '/invite/abc',
    inviteCode: 'AB12CD',
    qrSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37"><path d="M0 0h37v37H0z"/></svg>',
  } as QrData,
  toasts: [] as string[],
  copied: [] as string[],
  copyOk: true,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))

vi.mock('@/components/common', () => ({
  PageShell: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', null, children),
  BackButton: () => React.createElement('div', { 'data-testid': 'back' }),
  AuthGatePrompt: () => React.createElement('div', { 'data-testid': 'auth-gate' }),
}))

vi.mock('@/components/common/Toaster', () => ({
  toast: {
    success: (m: string) => mocks.toasts.push(`success:${m}`),
    error: (m: string) => mocks.toasts.push(`error:${m}`),
  },
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: () => Promise.resolve(mocks.data),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: mocks.data,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

afterEach(cleanup)

beforeEach(() => {
  mocks.allow = true
  mocks.data = {
    content: '/invite/abc',
    url: '/invite/abc',
    inviteCode: 'AB12CD',
    qrSvg:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37"><path d="M0 0h37v37H0z"/></svg>',
  }
  mocks.toasts.length = 0
  mocks.copied.length = 0
  mocks.copyOk = true
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (v: string) => {
        if (!mocks.copyOk) return Promise.reject(new Error('denied'))
        mocks.copied.push(v)
        return Promise.resolve()
      },
    },
  })
})

describe('我的二维码页面', () => {
  it('渲染服务端下发的真实二维码，不再使用假点阵占位', () => {
    const { getByRole } = render(React.createElement(QrCodePage))
    const image = getByRole('img', { name: 'scanTip' })
    expect(image.innerHTML).toContain('<svg')
    expect(image.innerHTML).toContain('viewBox="0 0 37 37"')
  })

  it('未登录先出登录提示，不渲染二维码', () => {
    mocks.allow = false
    const { getByTestId, queryByRole } = render(React.createElement(QrCodePage))
    expect(getByTestId('auth-gate')).toBeTruthy()
    expect(queryByRole('img')).toBeNull()
  })

  it('复制邀请链接为完整站内地址，成功与失败分别提示', async () => {
    const { getByRole } = render(React.createElement(QrCodePage))
    await act(async () => {
      getByRole('button', { name: /share/ }).click()
      await Promise.resolve()
    })
    expect(mocks.copied[0]).toBe(`${window.location.origin}/invite/abc`)
    expect(mocks.toasts).toEqual(['success:copied'])

    mocks.copyOk = false
    await act(async () => {
      getByRole('button', { name: /share/ }).click()
      await Promise.resolve()
    })
    expect(mocks.toasts).toEqual(['success:copied', 'error:copyFailed'])
  })

  it('复制邀请码按钮只复制裸码并给出提示', async () => {
    const { getByRole } = render(React.createElement(QrCodePage))
    await act(async () => {
      getByRole('button', { name: 'copyCode' }).click()
      await Promise.resolve()
    })
    expect(mocks.copied).toEqual(['AB12CD'])
    expect(mocks.toasts).toEqual(['success:codeCopied'])
  })
})
