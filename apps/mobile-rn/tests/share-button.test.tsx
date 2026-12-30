// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ICON_SIZES, rnLightTokens } from '@ihui/design-tokens'

const mocks = vi.hoisted(() => ({
  share2Props: [] as Array<Record<string, unknown>>,
}))

vi.mock('lucide-react-native', () => ({
  Share2: (props: Record<string, unknown>) => {
    mocks.share2Props.push(props)
    return createElement('span', { 'data-icon': 'share2' })
  },
}))

vi.mock('../../../packages/ui-native/src/button', () => ({
  Button: ({
    children,
    variant,
    size,
    accessibilityLabel,
    onPress,
    ...rest
  }: {
    children?: ReactNode
    variant?: string
    size?: string
    accessibilityLabel?: string
    onPress?: () => void
    [key: string]: unknown
  }) =>
    createElement(
      'button',
      {
        type: 'button',
        'data-variant': variant,
        'data-size': size,
        'aria-label': accessibilityLabel,
        onClick: onPress,
        ...rest,
      },
      children,
    ),
  buttonLabelColor: (_tk: unknown, variant?: string) => {
    if (variant === 'default') return '#010101'
    if (variant === 'secondary') return '#020202'
    return '#999999'
  },
}))

vi.mock('../../../packages/ui-native/src/color-scheme', () => ({
  useAppColorScheme: () => 'light',
}))

import { ShareButton, ShareGlyph } from '../../../packages/ui-native/src/share-button'

beforeEach(() => {
  mocks.share2Props = []
})

afterEach(() => {
  cleanup()
})

describe('ShareButton:RN 唯一分享按钮', () => {
  it('无文案:纯图标按钮,缺省 icon-muted / icon,图标取主题次级色', () => {
    const onPress = vi.fn()
    const { container, queryByText } = render(
      <ShareButton accessibilityLabel="分享" onPress={onPress} />,
    )
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('data-variant')).toBe('icon-muted')
    expect(btn.getAttribute('data-size')).toBe('icon')
    expect(btn.getAttribute('aria-label')).toBe('分享')
    expect(queryByText('分享')).toBeNull()
    expect(mocks.share2Props.length).toBeGreaterThan(0)
    const last = mocks.share2Props.at(-1)!
    expect(last.size).toBe(ICON_SIZES.md)
    expect(last.color).toBe(rnLightTokens.text.secondary)
    expect(last.strokeWidth).toBe(2)
    fireEvent.click(btn)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('带文案:缺省 secondary / sm(与 Web 分享按钮对齐),渲染文案并把文案回落为无障碍名称', () => {
    const { container, getByText } = render(<ShareButton label="分享给好友" />)
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('data-variant')).toBe('secondary')
    expect(btn.getAttribute('data-size')).toBe('sm')
    expect(btn.getAttribute('aria-label')).toBe('分享给好友')
    expect(getByText('分享给好友')).toBeTruthy()
    expect(mocks.share2Props.at(-1)?.color).toBe('#020202')
    // 文案字号与 Button sm(12px) 同步,不再沿用正文 14px 导致 RN/Web 按钮字级不一致
    expect((getByText('分享给好友') as HTMLElement).style.fontSize).toBe('12px')
  })

  it('显式 accessibilityLabel 优先于文案', () => {
    const { container } = render(
      <ShareButton label="分享给好友" accessibilityLabel="分享这条资讯" />,
    )
    expect(container.querySelector('button')!.getAttribute('aria-label')).toBe('分享这条资讯')
  })

  it('hideIcon:只渲染文案,不再渲染分享图标', () => {
    const { container, getByText } = render(
      <ShareButton label="发送给好友" hideIcon variant="outline" size="lg" />,
    )
    expect(container.querySelector('[data-icon="share2"]')).toBeNull()
    expect(getByText('发送给好友')).toBeTruthy()
    expect(container.querySelector('button')!.getAttribute('data-variant')).toBe('outline')
    expect(container.querySelector('button')!.getAttribute('data-size')).toBe('lg')
  })

  it('iconColor 覆盖:图标使用指定颜色', () => {
    render(<ShareButton label="12" iconColor="#abcdef" variant="secondary" size="sm" />)
    expect(mocks.share2Props.at(-1)?.color).toBe('#abcdef')
  })

  it('stacked:图标与文案容器改为纵向排列', () => {
    const { container } = render(<ShareButton stacked label="12" variant="icon-muted" />)
    const content = container.querySelector('button > div') as HTMLElement | null
    expect(content).not.toBeNull()
    expect(content!.style.flexDirection).toBe('column')
    expect(content!.style.alignItems).toBe('center')
  })
})

describe('ShareGlyph:RN 唯一分享图标画法', () => {
  it('缺省尺寸 ICON_SIZES.md、主题次级色、线宽 2', () => {
    const { container } = render(<ShareGlyph />)
    expect(container.querySelector('[data-icon="share2"]')).toBeTruthy()
    const last = mocks.share2Props.at(-1)!
    expect(last.size).toBe(ICON_SIZES.md)
    expect(last.color).toBe(rnLightTokens.text.secondary)
    expect(last.strokeWidth).toBe(2)
  })

  it('可指定尺寸/颜色/线宽', () => {
    render(<ShareGlyph size={32} color="#123456" strokeWidth={1.5} />)
    const last = mocks.share2Props.at(-1)!
    expect(last.size).toBe(32)
    expect(last.color).toBe('#123456')
    expect(last.strokeWidth).toBe(1.5)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
