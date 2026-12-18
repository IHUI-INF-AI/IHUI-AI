// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native-svg', () => ({
  default: ({ children }: { children?: ReactNode }) => createElement('svg', null, children),
  Svg: ({ children }: { children?: ReactNode }) => createElement('svg', null, children),
  Circle: () => createElement('circle'),
  Path: () => createElement('path'),
}))

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const el =
    (tag: string) =>
    ({
      children,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      children?: ReactNode
      accessibilityRole?: string
      accessibilityLabel?: string
      testID?: string
    }) =>
      createElement(
        tag,
        {
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
          'data-testid': testID,
        },
        children,
      )
  return {
    ...actual,
    View: el('div'),
    Text: el('span'),
    Pressable: ({
      children,
      onPress,
      accessibilityRole,
      accessibilityLabel,
      testID,
    }: {
      children?: ReactNode
      onPress?: () => void
      accessibilityRole?: string
      accessibilityLabel?: string
      testID?: string
    }) =>
      createElement(
        'button',
        {
          onClick: onPress as never,
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
          'data-testid': testID,
        },
        typeof children === 'function' ? null : children,
      ),
    StyleSheet: { create: <T,>(s: T) => s, hairlineWidth: 1 },
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 1.4,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.android ?? o.default },
  }
})

import { BrandHero } from '../src/components/BrandHero'
import { SectionHeader } from '../src/components/SectionHeader'

afterEach(cleanup)

describe('BrandHero 品牌首屏主卡', () => {
  it('亮色模式渲染品牌眉题、主指标、完整标题和副标题', () => {
    const { getByText, queryByRole } = render(
      <BrandHero
        eyebrow="IHUI AI · COMPANY"
        metric={{ value: '8', label: '大部门' }}
        title="一条链路一个部门"
        subtitle="从经营决策到交付售后，每个部门各管一段业务。"
        colorScheme="light"
      />,
    )
    expect(getByText('IHUI AI · COMPANY')).toBeTruthy()
    expect(getByText('8')).toBeTruthy()
    expect(getByText('大部门')).toBeTruthy()
    expect(getByText('一条链路一个部门')).toBeTruthy()
    expect(getByText('从经营决策到交付售后，每个部门各管一段业务。')).toBeTruthy()
    expect(queryByRole('button')).toBeNull()
  })

  it('可点击时暴露按钮角色与无障碍名，并响应点击；暗色主题不改变可访问性', () => {
    const onPress = vi.fn()
    const { getByRole } = render(
      <BrandHero
        eyebrow="IHUI AI"
        title="AI 总管"
        subtitle="统一调度全部智能体"
        colorScheme="dark"
        onPress={onPress}
        accessibilityLabel="AI 总管入口"
      />,
    )
    const button = getByRole('button', { name: 'AI 总管入口' })
    fireEvent.click(button)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('大字号下标题和副标题不限制行数，文本完整保留', () => {
    const longTitle = '一条链路一个部门统一承接全部业务结果'
    const longSubtitle = '从经营决策到交付售后，每个部门各管一段业务，结果统一汇总到总经办。'
    const { getByText } = render(
      <BrandHero title={longTitle} subtitle={longSubtitle} onPress={() => undefined} />,
    )
    expect(getByText(longTitle)).toBeTruthy()
    expect(getByText(longSubtitle)).toBeTruthy()
  })
})

describe('SectionHeader 品牌强调条', () => {
  it('accent 开启时渲染标记，关闭时不渲染', () => {
    const withAccent = render(<SectionHeader title="部门目录" accent />)
    expect(withAccent.getByTestId('section-header-accent')).toBeTruthy()
    cleanup()
    const withoutAccent = render(<SectionHeader title="部门目录" />)
    expect(withoutAccent.queryByTestId('section-header-accent')).toBeNull()
  })
})
