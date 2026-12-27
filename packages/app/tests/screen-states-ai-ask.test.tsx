// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ScreenStates.EmptyState × AiAskScope 状态锁:
 *  ① 无作用域且无显式 props ⇒ 不渲染入口(不打扰正常屏);
 *  ② 有作用域 ⇒ 自动渲染入口且点击调作用域回调(全域接入的契约);
 *  ③ askAiLabel={false} ⇒ 显式关闭(后台表格等噪音场景);
 *  ④ 显式字符串 ⇒ 覆盖作用域文案(页内更精准)。
 */
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('react-native', () => {
  const el = (tag: string) => (p: Record<string, unknown>) => {
    const { style: _style, children, onPress, ...rest } = p
    const dom: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rest)) {
      if (k.startsWith('accessibility') || k === 'testID') {
        dom[k === 'testID' ? 'data-testid' : k] = v as never
      }
    }
    if (typeof onPress === 'function') dom.onClick = onPress
    return createElement(tag, dom, children as never)
  }
  return {
    View: el('div'),
    Text: el('span'),
    Animated: { View: el('div'), Value: class {}, timing: () => ({ start: () => {} }) },
    Easing: { out: () => undefined, ease: () => undefined },
    Pressable: el('button'),
    StyleSheet: { create: <T,>(s: T) => s, flatten: (s: unknown) => s },
  }
})

vi.mock('@ihui/ui-native', () => ({
  Tappable: ({ onPress, children }: { onPress?: () => void; children?: ReactNode }) =>
    createElement('button', { onClick: onPress }, children as never),
  // ScreenStates 自 2026-12-15 起走卡片表面唯一出口 cardSurface/cardSurfaceRaised，
  // 问 AI 入口与重试都改用 Button；本用例只验挂载与回调，外观不参与断言 ⇒ 给零值替身。
  // 不用 importOriginal：本文件的 react-native 是极简 mock，加载真 ui-native 会缺依赖。
  cardSurface: () => ({}),
  cardSurfaceRaised: () => ({}),
  useReduceMotionEnabled: () => false,
  Button: ({ onPress, children }: { onPress?: () => void; children?: ReactNode }) =>
    createElement('button', { onClick: onPress }, children as never),
}))

import { AiAskScope, EmptyState, ErrorState } from '../src/components/ScreenStates'

afterEach(() => cleanup())

describe('EmptyState × AiAskScope', () => {
  it('无作用域且无显式 props:不渲染「问 AI」', () => {
    render(createElement(EmptyState, { title: '暂无数据' }))
    expect(screen.queryByText('问 AI')).toBeNull()
  })

  it('有作用域:自动渲染入口,点击走作用域回调', () => {
    const onAskAi = vi.fn()
    render(
      createElement(
        AiAskScope,
        { value: { label: '问 AI', onAskAi } },
        createElement(EmptyState, { title: '暂无数据' }),
      ),
    )
    fireEvent.click(screen.getByText('问 AI'))
    expect(onAskAi).toHaveBeenCalledTimes(1)
  })

  it('askAiLabel={false}:显式关闭作用域入口', () => {
    render(
      createElement(
        AiAskScope,
        { value: { label: '问 AI', onAskAi: vi.fn() } },
        createElement(EmptyState, { title: '暂无数据', askAiLabel: false }),
      ),
    )
    expect(screen.queryByText('问 AI')).toBeNull()
  })

  it('显式字符串覆盖作用域文案', () => {
    render(
      createElement(
        AiAskScope,
        { value: { label: '作用域文案', onAskAi: vi.fn() } },
        createElement(EmptyState, { title: '暂无数据', askAiLabel: '页内文案' }),
      ),
    )
    expect(screen.getByText('页内文案')).toBeTruthy()
    expect(screen.queryByText('作用域文案')).toBeNull()
  })

  it('ErrorState 同样走作用域:错误态可问 AI', () => {
    const onAskAi = vi.fn()
    render(
      createElement(
        AiAskScope,
        { value: { label: '问 AI', onAskAi } },
        createElement(ErrorState, { message: '加载失败', onRetry: vi.fn() }),
      ),
    )
    fireEvent.click(screen.getByText('问 AI'))
    expect(onAskAi).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
