// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 帮助屏状态回归锁：FAQ 首屏加载失败必须是“错误态 + 重试”，
// 不得把 error 和 EmptyState 同时渲染成“加载失败 + 暂无帮助”两个互相矛盾的结论。

import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const { toastMessages } = vi.hoisted(() => ({ toastMessages: [] as string[] }))

// 已有数据时遇错统一走顶部滑下 ErrorToast;替身记录它收到的 message。
vi.mock('../src/components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) => {
    if (typeof message === 'string' && message.trim()) toastMessages.push(message)
    return null
  },
}))

vi.mock('../src/components/BackChevron', () => ({
  BackChevron: (p: { label: string }) => createElement('button', { 'data-back': p.label }),
}))

vi.mock('../src/components/ScreenStates', async () => {
  const { screenStatesMock } = await import('./helpers/screen-states-mock')
  return screenStatesMock({
    ScreenSkeleton: () => createElement('div', { 'data-testid': 'help-skeleton' }),
    EmptyState: (p: { title: string; testID?: string }) =>
      createElement('div', { 'data-testid': p.testID }, p.title),
    ErrorState: (p: {
      message: string
      onRetry?: () => void
      retryLabel?: string
      testID?: string
    }) =>
      createElement(
        'div',
        { 'data-testid': p.testID },
        createElement('span', null, p.message),
        p.onRetry
          ? createElement(
              'button',
              { 'data-testid': 'help-retry', onClick: p.onRetry },
              p.retryLabel,
            )
          : null,
      ),
  })
})

import { HelpScreen } from '../src/features/help/HelpScreen'

const baseProps = {
  t: (key: string) => key,
  loading: false,
  refreshing: false,
  expandedId: null,
  onRefresh: vi.fn(),
  onToggle: vi.fn(),
  onBack: vi.fn(),
  onToast: vi.fn(),
}

describe('帮助屏错误态', () => {
  afterEach(() => {
    cleanup()
    toastMessages.length = 0
  })
  it('首屏失败且无数据:只出 ErrorState,重试真回调,不出 EmptyState', () => {
    const onRefresh = vi.fn()
    render(
      createElement(HelpScreen, {
        ...baseProps,
        items: [],
        error: '加载失败',
        onRefresh,
      }),
    )

    expect(screen.getByTestId('help-error')).toBeTruthy()
    expect(screen.queryByTestId('help-empty')).toBeNull()
    fireEvent.click(screen.getByTestId('help-retry'))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('已有数据时遇错:保留列表并走顶部 ErrorToast,不再整屏错误态', () => {
    render(
      createElement(HelpScreen, {
        ...baseProps,
        items: [{ id: 'h1', question: '怎么退款', answer: '在订单里申请' }],
        error: '刷新失败',
      }),
    )

    expect(screen.queryByTestId('help-error')).toBeNull()
    expect(toastMessages).toContain('刷新失败')
    expect(screen.getByText('怎么退款')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
