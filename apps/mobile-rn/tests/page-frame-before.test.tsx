// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PageFrame 固定顶部区行为锁(2026-12-06,二级页统一组件续刀)。
 *
 * 页面结构不是只有「页头 + 滚动体」:搜索条、标签条、错误条常夹在中间。
 * 这批页面批量套 PageFrame 后,夹层必须整体下移,且滚动内容不能再重复补
 * 一次页头高度;否则正文会多空一条、搜索条会被绝对定位的页头盖住。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { ScrollView, View, Text } from 'react-native'
import { rnSpacingFor } from '@ihui/design-tokens'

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
      horizontal?: boolean
      style?: unknown
      contentContainerStyle?: unknown
    }) {
      const flatStyle = flatten(props.style)
      const flatContent = flatten(props.contentContainerStyle)
      return createElement(
        tag,
        {
          'data-testid': props.testID,
          'data-horizontal': props.horizontal ? '1' : '0',
          'data-flex':
            flatStyle.flex === null || flatStyle.flex === undefined ? '' : String(flatStyle.flex),
          'data-padding-top':
            flatContent.paddingTop === null || flatContent.paddingTop === undefined
              ? ''
              : String(flatContent.paddingTop),
        },
        props.children,
      )
    }
  return {
    View: mk('div'),
    Text: mk('span'),
    ScrollView: scroll('div'),
    FlatList: scroll('div'),
    useColorScheme: () => 'light',
    StyleSheet: { create: <T extends object>(styles: T) => styles, flatten },
  }
})

const { PageFrame } = await import('../../../packages/app/src/components/PageFrame')
const { PageHeader } = await import('../../../packages/app/src/components/PageHeader')

function renderScreen(children: ReactNode) {
  return render(
    <PageFrame header={createElement('div', { 'data-testid': 'header' })}>
      {children}
    </PageFrame>,
  )
}

afterEach(cleanup)

describe('PageFrame 夹层布局', () => {
  it('页头与滚动体之间的搜索条留在固定顶部区,滚动内容不再重复补页头高度', () => {
    renderScreen(
      createElement(
        'div',
        null,
        createElement('div', { 'data-testid': 'search' }),
        createElement(ScrollView, { testID: 'list', contentContainerStyle: { paddingTop: 4 } }),
      ),
    )
    expect(screen.getByTestId('search')).toBeTruthy()
    expect(screen.getByTestId('list').getAttribute('data-padding-top')).toBe('4')
  })

  it('没有夹层时仍给滚动内容补页头高度,正文可以从玻璃背后穿过', () => {
    renderScreen(
      createElement(ScrollView, { testID: 'list', contentContainerStyle: { paddingTop: 4 } }),
    )
    // 有页头且无夹层时统一锁死为页头高 + pagePadTop:屏内自带 4dp 不再放大顶部呼吸。
    expect(screen.getByTestId('list').getAttribute('data-padding-top')).toBe(
      String(56 + rnSpacingFor.pagePadTop),
    )
  })

  it('header 显式传 null 时不画页头层,也不给正文预留高度', () => {
    render(
      <PageFrame header={null}>
        <ScrollView testID="bare-list" />
      </PageFrame>,
    )
    expect(screen.queryByTestId('header')).toBeNull()
    expect(screen.getByTestId('bare-list').getAttribute('data-padding-top')).toBe('0')
  })

  it('标题被页面包进 View 时仍收进中心列,内部文本统一居中', () => {
    const BackStub = (_props: { onPress?: () => void }) => createElement(View, { testID: 'back' })
    render(
      createElement(
        PageHeader,
        null,
        createElement(BackStub, { key: 'back', onPress: () => {} }),
        createElement(
          View,
          { key: 'titleBox', testID: 'titleBox' },
          createElement(Text, null, '标题'),
          createElement(Text, null, '副标题'),
        ),
      ),
    )
    expect(screen.getByText('标题').style.textAlign).toBe('center')
    expect(screen.getByText('副标题').style.textAlign).toBe('center')
    expect(screen.getByTestId('titleBox').style.flexGrow).toBe('0')
  })

  it('标题容器里再套一层 CssInterop.View 时,深层文本仍居中', () => {
    const BackStub = (_props: { onPress?: () => void }) => createElement(View, { testID: 'back' })
    const CssInteropView = Object.assign(
      ({ children }: { children?: ReactNode }) => createElement(View, null, children),
      { displayName: 'CssInterop.View' },
    )
    render(
      createElement(
        PageHeader,
        null,
        createElement(BackStub, { key: 'back', onPress: () => {} }),
        createElement(
          View,
          { key: 'titleBox', testID: 'titleBox' },
          createElement(CssInteropView, null, createElement(Text, null, '深层标题')),
        ),
      ),
    )
    expect(screen.getByText('深层标题').style.textAlign).toBe('center')
  })

  it('带 onPress 的 View 不会被误当标题容器吞进中心列', () => {
    const BackStub = (_props: { onPress?: () => void }) => createElement(View, { testID: 'back' })
    const ActionStub = (_props: { onPress?: () => void }) =>
      createElement(View, { testID: 'action' }, createElement(Text, null, '保存'))
    render(
      createElement(
        PageHeader,
        null,
        createElement(BackStub, { key: 'back', onPress: () => {} }),
        createElement(ActionStub, { key: 'action', onPress: () => {} }),
      ),
    )
    expect(screen.getByText('保存').style.textAlign).not.toBe('center')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
