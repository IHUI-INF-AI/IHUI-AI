// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GlassPage 统一入口行为锁(2026-12-06,页头统一最后一刀)。
 *
 * 页面只该认 GlassPage:标准页头由 title/subtitle/onBack/actions 生成,
 * 自定义头走 header,无头页走 header={null}/hideHeader。这里钉住三条:
 * 1) 标准页头真的渲染标题/副标题,并给正文留 56;
 * 2) header=null 不画头也不留白;
 * 3) Header/Surface 是同一枚 GlassHeader/GlassHeaderSurface,页面不用再 import 旧组件。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { ScrollView, View } from 'react-native'

vi.mock('lucide-react-native', () => ({
  ChevronLeft: () => createElement('i', { 'data-icon': 'chevron-left' }),
}))

vi.mock('react-native', () => {
  const flatten = (value: unknown): Record<string, unknown> => {
    if (Array.isArray(value)) return Object.assign({}, ...value.filter(Boolean).map(flatten))
    return (value as Record<string, unknown>) ?? {}
  }
  const mk = (tag: string) =>
    function MockComp(props: { children?: ReactNode; testID?: string; [key: string]: unknown }) {
      const { testID, children, style, ...rest } = props
      const flatStyle = flatten(style)
      return createElement(
        tag,
        {
          'data-testid': testID,
          ...(Object.keys(flatStyle).length > 0 ? { style: flatStyle } : {}),
          ...rest,
        },
        children,
      )
    }
  const scroll = (tag: string) =>
    function MockScroll(props: {
      children?: ReactNode
      testID?: string
      style?: unknown
      contentContainerStyle?: unknown
    }) {
      const flatContent = flatten(props.contentContainerStyle)
      return createElement(
        tag,
        {
          'data-testid': props.testID,
          'data-padding-top': flatContent.paddingTop == null ? '' : String(flatContent.paddingTop),
        },
        props.children,
      )
    }
  return {
    Appearance: { getColorScheme: () => 'light', addChangeListener: () => ({ remove() {} }) },
    PixelRatio: { getFontScale: () => 1 },
    useColorScheme: () => 'light',
    View: mk('div'),
    Text: mk('span'),
    ScrollView: scroll('div'),
    FlatList: scroll('div'),
    Pressable: mk('button'),
    TouchableOpacity: mk('button'),
    StyleSheet: { create: <T extends object>(styles: T) => styles, flatten },
  }
})

const { GlassPage } = await import('../../../packages/app/src/components/GlassPage')
const { GlassHeader, GlassHeaderSurface } =
  await import('../../../packages/app/src/components/GlassHeader')

afterEach(cleanup)

describe('GlassPage 统一入口', () => {
  it('title/subtitle 生成标准页头,正文让位 56', () => {
    render(
      createElement(GlassPage, {
        title: '统一标题',
        subtitle: '统一副标题',
        children: createElement(ScrollView, { testID: 'body' }),
      }),
    )
    expect(screen.getByText('统一标题')).toBeTruthy()
    expect(screen.getByText('统一副标题')).toBeTruthy()
    expect(screen.getByTestId('body').getAttribute('data-padding-top')).toBe('56')
  })

  it('header=null 与 hideHeader 都不画头、不留白', () => {
    render(
      createElement(GlassPage, {
        header: null,
        children: createElement(ScrollView, { testID: 'bare' }),
      }),
    )
    expect(screen.getByTestId('bare').getAttribute('data-padding-top')).toBe('0')

    cleanup()
    render(
      createElement(GlassPage, {
        title: '不该出现',
        hideHeader: true,
        children: createElement(ScrollView, { testID: 'hidden' }),
      }),
    )
    expect(screen.queryByText('不该出现')).toBeNull()
    expect(screen.getByTestId('hidden').getAttribute('data-padding-top')).toBe('0')
  })

  it('自定义 header 原样透传,并且 Header/Surface 与旧组件同一枚', () => {
    render(
      createElement(GlassPage, {
        header: createElement(View, { testID: 'custom-header' }),
        children: createElement(ScrollView, { testID: 'custom-body' }),
      }),
    )
    expect(screen.getByTestId('custom-header')).toBeTruthy()
    expect(GlassPage.Header).toBe(GlassHeader)
    expect(GlassPage.Surface).toBe(GlassHeaderSurface)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
