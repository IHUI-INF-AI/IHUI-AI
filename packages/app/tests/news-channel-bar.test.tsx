// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement, forwardRef, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { NewsChannelBar } from '../src/features/news/NewsChannelBar'

afterEach(cleanup)

vi.mock('react-native', () => ({
  View: (p: { children?: ReactNode; testID?: string }) =>
    createElement('div', { 'data-testid': p.testID }, p.children),
  Text: (p: { children?: ReactNode }) => createElement('span', null, p.children),
  ScrollView: forwardRef<{ scrollTo?: () => void }, { children?: ReactNode }>((p, _ref) =>
    createElement('div', null, p.children),
  ),
  StyleSheet: { create: (styles: unknown) => styles },
}))

vi.mock('@ihui/ui-native', () => ({
  OptionChip: (p: {
    label?: ReactNode
    selected?: boolean
    onPress?: () => void
    role?: string
    testID?: string
  }) =>
    createElement(
      'button',
      {
        type: 'button',
        role: p.role,
        'aria-selected': p.selected ? 'true' : 'false',
        'data-testid': p.testID,
        onClick: p.onPress,
      },
      p.label,
    ),
}))

const zhMessages = JSON.parse(
  readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../../i18n/messages/mobile-rn/zh-CN.json'),
    'utf8',
  ),
) as { newsChannels: Record<string, string> }

function translate(key: string): string {
  const value = key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        node && typeof node === 'object' && part in (node as Record<string, unknown>)
          ? (node as Record<string, unknown>)[part]
          : undefined,
      zhMessages,
    )
  return typeof value === 'string' ? value : key
}

const T = translate as unknown as Parameters<typeof NewsChannelBar>[0]['t']

describe('RN 资讯频道条 NewsChannelBar', () => {
  it('渲染 9 个频道 tab,默认「精选」选中并显示对应说明', () => {
    const { container, getByTestId } = render(
      createElement(NewsChannelBar, { t: T, active: 'selected', onChange: () => {} }),
    )
    const tabs = container.querySelectorAll('[role="tab"]')
    expect(tabs.length).toBe(9)
    expect(Array.from(tabs).map((node) => node.textContent)).toEqual([
      '精选',
      '全部',
      '一手',
      '模型',
      '产品',
      '行业',
      '论文',
      '教程',
      '观点',
    ])
    expect(getByTestId('news-channel-selected').getAttribute('aria-selected')).toBe('true')
    expect(getByTestId('news-channel-all').getAttribute('aria-selected')).toBe('false')
    expect(container.textContent).toContain(zhMessages.newsChannels.captionSelected)
  })

  it('点击频道把 channel id 回传给宿主(只按共享目录 id,不带第二套编码)', () => {
    const onChange = vi.fn()
    const { getByTestId } = render(
      createElement(NewsChannelBar, { t: T, active: 'selected', onChange }),
    )
    fireEvent.click(getByTestId('news-channel-paper'))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('paper')
    fireEvent.click(getByTestId('news-channel-first-party'))
    expect(onChange).toHaveBeenLastCalledWith('first-party')
  })

  it('active 切到「论文」时高亮与说明同步切换,非法 active 回落默认「精选」', () => {
    const first = render(
      createElement(NewsChannelBar, { t: T, active: 'paper', onChange: () => {} }),
    )
    expect(first.getByTestId('news-channel-paper').getAttribute('aria-selected')).toBe('true')
    expect(first.getByTestId('news-channel-selected').getAttribute('aria-selected')).toBe('false')
    expect(first.container.textContent).toContain(zhMessages.newsChannels.captionPaper)
    first.unmount()

    const fallback = render(
      createElement(NewsChannelBar, {
        t: T,
        active: 'not-a-channel' as never,
        onChange: () => {},
      }),
    )
    expect(fallback.getByTestId('news-channel-selected').getAttribute('aria-selected')).toBe('true')
    expect(fallback.container.textContent).toContain(zhMessages.newsChannels.captionSelected)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
