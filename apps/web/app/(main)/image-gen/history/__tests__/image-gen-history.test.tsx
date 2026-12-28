// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 图片生成历史页（Web 原生）装配钉桩。
 *
 * 钉四件事：
 *  ① 登录态未就绪只显示加载，不误显登录引导、不发请求；
 *  ② 确认未登录显示登录引导且不发请求；
 *  ③ 列表展示提示词与安全日期，异常日期保留原文；
 *  ④ 加载失败可重试。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import ImageGenHistoryPage from '../page'

const mocks = vi.hoisted(() => ({
  ready: true,
  allow: true,
  calls: 0,
  fail: false,
  empty: false,
  items: [
    {
      id: 'g1',
      prompt: '赛博朋克猫',
      imageUrl: 'https://cdn.example.com/g1.png',
      size: '1024x1024',
      createdAt: '2026-12-01T08:30:00.000Z',
    },
    {
      id: 'g2',
      prompt: '无尺寸',
      imageUrl: 'https://cdn.example.com/g2.png',
      size: null,
      createdAt: 'bad-date',
    },
  ],
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
  useLocale: () => 'zh-CN',
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('next/image', () => ({
  default: ({ alt, fill: _fill, ...rest }: { alt: string; fill?: boolean }) =>
    React.createElement('img', { alt, 'data-testid': 'record-image', ...rest }),
}))
vi.mock('@/hooks/use-auth-gate', () => ({
  useAuthGate: () => ({ ready: mocks.ready, allow: mocks.allow }),
}))
vi.mock('@/components/ai/ai-assist', () => ({
  AiAssistButton: () => null,
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: ({ message }: { message: string }) =>
    React.createElement('div', { 'data-testid': 'auth-gate' }, message),
  Empty: ({ title }: { title: string }) =>
    React.createElement('div', { 'data-testid': 'empty' }, title),
}))
vi.mock('@/components/common/ErrorState', () => ({
  ErrorState: ({ message, onRetry }: { message: string; onRetry?: () => void }) =>
    React.createElement('button', { type: 'button', onClick: onRetry }, message),
}))
vi.mock('@ihui/api-client', () => ({
  getImageHistory: () => {
    mocks.calls += 1
    if (mocks.fail) return Promise.resolve({ success: false, error: 'boom' })
    return Promise.resolve({ success: true, data: { list: mocks.empty ? [] : mocks.items } })
  },
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc }, React.createElement(ImageGenHistoryPage)),
  )
}

afterEach(cleanup)
beforeEach(() => {
  mocks.ready = true
  mocks.allow = true
  mocks.calls = 0
  mocks.fail = false
  mocks.empty = false
})

describe('图片生成历史页（Web 原生）', () => {
  it('登录态未就绪只显示加载，不误显登录引导、不发请求', async () => {
    mocks.ready = false
    mocks.allow = false
    renderPage()
    await waitFor(() => expect(screen.getByText('common.loading')).toBeTruthy())
    expect(screen.queryByTestId('auth-gate')).toBeNull()
    expect(mocks.calls).toBe(0)
  })

  it('未登录显示登录引导且不发请求', async () => {
    mocks.allow = false
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('auth-gate').textContent).toContain(
        'imageGenPage.loginRequiredHistory',
      ),
    )
    expect(mocks.calls).toBe(0)
  })

  it('列表展示提示词与异常日期原文，返回键指向图片生成首页', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('赛博朋克猫')).toBeTruthy())
    expect(screen.getByText('bad-date')).toBeTruthy()
    expect(screen.getAllByTestId('record-image').length).toBe(2)
    expect(screen.getByText('imageGenPage.back').closest('a')?.getAttribute('href')).toBe(
      '/image-gen',
    )
  })

  it('空列表展示空态', async () => {
    mocks.empty = true
    renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('empty').textContent).toContain('imageGenPage.historyEmpty'),
    )
  })

  it('加载失败可重试', async () => {
    mocks.fail = true
    renderPage()
    await waitFor(() => expect(screen.getByText('imageGenPage.loadFailed')).toBeTruthy())
    mocks.fail = false
    await act(async () => {
      screen.getByText('imageGenPage.loadFailed').click()
    })
    await waitFor(() => expect(screen.getByText('赛博朋克猫')).toBeTruthy())
  })
})
