// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('lucide-react-native', () => ({
  Link2: () => createElement('span', { 'data-icon': 'link2' }),
  Copy: () => createElement('span', { 'data-icon': 'copy' }),
}))

vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: (key: string) => key, locale: 'zh-CN' }),
}))

vi.mock('../src/components/BottomPops', () => ({
  default: ({
    visible,
    title,
    children,
  }: {
    visible: boolean
    title?: string
    children?: ReactNode
  }) => (visible ? createElement('div', { 'data-sheet': title }, children) : null),
}))

vi.mock('../src/components/WechatBrandIcons', () => ({
  WechatFriendIcon: () => createElement('span', { 'data-icon': 'wechat-friend' }),
  WechatMomentsIcon: () => createElement('span', { 'data-icon': 'wechat-moments' }),
}))

vi.mock('../src/theme/active-tokens', () => ({
  tokens: {
    text: { primary: '#000000', secondary: '#666666' },
    surface: { muted: '#f5f5f5' },
    line: { container: '#dddddd' },
  },
}))

vi.mock('@ihui/ui-native', () => ({
  Button: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children?: ReactNode
    onPress?: () => void
    accessibilityLabel?: string
  }) =>
    createElement(
      'button',
      { type: 'button', 'aria-label': accessibilityLabel, onClick: onPress },
      children,
    ),
  Tappable: ({
    children,
    testID,
    onPress,
    accessibilityLabel,
  }: {
    children?: (state: { pressed: boolean }) => ReactNode
    testID?: string
    onPress?: () => void
    accessibilityLabel?: string
  }) =>
    createElement(
      'button',
      { type: 'button', 'data-testid': testID, 'aria-label': accessibilityLabel, onClick: onPress },
      children ? children({ pressed: false }) : null,
    ),
  ShareGlyph: () => createElement('span', { 'data-icon': 'share-glyph' }),
}))

import { ShareSheet } from '../src/components/ShareSheet'

afterEach(() => {
  cleanup()
})

describe('ShareSheet:RN 统一分享面板', () => {
  it('visible=false 不渲染面板内容', () => {
    const { queryByTestId } = render(
      <ShareSheet
        visible={false}
        onClose={() => undefined}
        payload={{ url: 'https://aizhs.top/a' }}
        wechatAvailable
        onSelect={() => undefined}
      />,
    )
    expect(queryByTestId('share-option-copy')).toBeNull()
  })

  it('http 链接 + 微信可用:依次给出微信好友/朋友圈/复制链接/系统分享', () => {
    const onSelect = vi.fn()
    const { container, getByTestId, getByText } = render(
      <ShareSheet
        visible
        onClose={() => undefined}
        payload={{ title: '标题', url: 'https://aizhs.top/a' }}
        wechatAvailable
        onSelect={onSelect}
      />,
    )
    const options = Array.from(container.querySelectorAll('[data-testid^="share-option-"]')).map(
      (el) => el.getAttribute('data-testid'),
    )
    expect(options).toEqual([
      'share-option-wechat-session',
      'share-option-wechat-timeline',
      'share-option-copy',
      'share-option-system',
    ])
    // 复制项在链接形态下文案与无障碍名称都取"复制链接"词条
    expect(getByText('promote.copyLink')).toBeTruthy()
    expect(getByTestId('share-option-copy').getAttribute('aria-label')).toBe('share.copyLinkA11y')
    expect(getByTestId('share-option-copy').querySelector('[data-icon="link2"]')).toBeTruthy()
    fireEvent.click(getByTestId('share-option-wechat-timeline'))
    expect(onSelect).toHaveBeenCalledWith('wechat-timeline')
  })

  it('纯文本 + 微信不可用:只给复制文本与系统分享,不出现微信项', () => {
    const onSelect = vi.fn()
    const { container, getByTestId, getByText } = render(
      <ShareSheet
        visible
        onClose={() => undefined}
        payload={{ text: '正文' }}
        wechatAvailable={false}
        onSelect={onSelect}
      />,
    )
    const options = Array.from(container.querySelectorAll('[data-testid^="share-option-"]')).map(
      (el) => el.getAttribute('data-testid'),
    )
    expect(options).toEqual(['share-option-copy', 'share-option-system'])
    expect(getByText('share.copyText')).toBeTruthy()
    expect(getByTestId('share-option-copy').getAttribute('aria-label')).toBe('share.copyTextA11y')
    // 纯文本形态复制项用 Copy 图标,不能用表示链接的 Link2 图标
    expect(getByTestId('share-option-copy').querySelector('[data-icon="copy"]')).toBeTruthy()
    expect(getByTestId('share-option-copy').querySelector('[data-icon="link2"]')).toBeNull()
    fireEvent.click(getByTestId('share-option-system'))
    expect(onSelect).toHaveBeenCalledWith('system')
  })

  it('取消按钮走 onClose', () => {
    const onClose = vi.fn()
    const { getByLabelText } = render(
      <ShareSheet
        visible
        onClose={onClose}
        payload={{ url: 'https://aizhs.top/a' }}
        wechatAvailable={false}
        onSelect={() => undefined}
      />,
    )
    fireEvent.click(getByLabelText('share.cancelA11y'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
