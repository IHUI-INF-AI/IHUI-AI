// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PageShell 统一入口行为锁(2026-12-06,页头统一最后一刀)。
 *
 * 页面只该认 PageShell:标准页头由 title/subtitle/onBack/actions 生成,
 * 自定义头走 header,无头页走 header={null}/hideHeader。这里钉住三条:
 * 1) 标准页头真的渲染标题/副标题,并给正文留 `56 + rnSpacingFor.pagePadTop`(页头高度 + 页头下沿呼吸);
 * 2) header=null 不画头也不留白;
 * 3) Header/Surface 是同一枚 PageHeader/HeaderSurface,页面不用再 import 旧组件。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { ScrollView, View } from 'react-native'
import { rnSpacingFor } from '@ihui/design-tokens'

vi.mock('lucide-react-native', () => ({
  ChevronLeft: () => createElement('i', { 'data-icon': 'chevron-left' }),
  // 2026-12-15:ScreenStates 空态/错误态默认图标改真图标库(Inbox/TriangleAlert),
  // 整包 mock 缺一枚就在渲染期抛「No export is defined」——补进同一张名单。
  Inbox: () => createElement('i', { 'data-icon': 'inbox' }),
  TriangleAlert: () => createElement('i', { 'data-icon': 'triangle-alert' }),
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
          'data-padding-top':
            flatContent.paddingTop === null || flatContent.paddingTop === undefined
              ? ''
              : String(flatContent.paddingTop),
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

const { PageShell } = await import('../../../packages/app/src/components/PageShell')
const { PageHeader, HeaderSurface } =
  await import('../../../packages/app/src/components/PageHeader')

afterEach(cleanup)

describe('PageShell 统一入口', () => {
  it('title/subtitle 生成标准页头,正文让位 56', () => {
    render(
      <PageShell title="统一标题" subtitle="统一副标题">
        <ScrollView testID="body" />
      </PageShell>,
    )
    expect(screen.getByText('统一标题')).toBeTruthy()
    expect(screen.getByText('统一副标题')).toBeTruthy()
    expect(screen.getByTestId('body').getAttribute('data-padding-top')).toBe(
      String(56 + rnSpacingFor.pagePadTop),
    )
  })

  it('header=null 与 hideHeader 都不画头、不留白', () => {
    render(
      <PageShell header={null}>
        <ScrollView testID="bare" />
      </PageShell>,
    )
    expect(screen.getByTestId('bare').getAttribute('data-padding-top')).toBe('0')

    cleanup()
    render(
      <PageShell title="不该出现" hideHeader>
        <ScrollView testID="hidden" />
      </PageShell>,
    )
    expect(screen.queryByText('不该出现')).toBeNull()
    expect(screen.getByTestId('hidden').getAttribute('data-padding-top')).toBe('0')
  })

  it('自定义 header 原样透传,并且 Header/Surface 与旧组件同一枚', () => {
    render(
      <PageShell header={createElement(View, { testID: 'custom-header' })}>
        <ScrollView testID="custom-body" />
      </PageShell>,
    )
    expect(screen.getByTestId('custom-header')).toBeTruthy()
    expect(PageShell.Header).toBe(PageHeader)
    expect(PageShell.Surface).toBe(HeaderSurface)
  })

  /**
   * 2026-12-18 李总「顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」→
   * 「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」→「现成的左侧侧边栏上下都有渐变遮罩啊」:
   * 页头图层默认透明,其下挂共享 `BarHaloMask`(anchor='top')做四周遮罩——页底色实底托住
   * 页头整块 + 壳底往下 24px 走现成 `EdgeFadeMask`(与左侧侧边栏同一份 bottom-fade-spec);
   * 显式传非 transparent 颜色时仍走铺底兼容,不再叠遮罩。
   */
  it('页头图层默认透明并挂现成 24px 边缘渐变遮罩,显式传色才铺底且不叠遮罩', () => {
    render(
      <PageShell title="透明悬浮">
        <ScrollView testID="body-clear" />
      </PageShell>,
    )
    const layer = screen.getByTestId('page-header-layer') as unknown as HTMLElement
    expect(layer.style.backgroundColor).toBe('')
    expect(screen.queryByTestId('page-header-fade')).toBeNull()
    const halo = screen.getByTestId('page-header-halo') as unknown as HTMLElement
    expect(halo.style.height).toBe(`${56 + 24}px`)
    expect(halo.style.pointerEvents).toBe('none')
    // 上半页底色实底,下半 24px 现成边缘渐隐(100%→0 两停点)
    const fade = halo.children[1] as HTMLElement
    expect(fade.style.height).toBe('24px')
    const stops = Array.from(document.querySelectorAll('linearGradient#ihuiEdgeFadeMask-top stop'))
    expect(stops).toHaveLength(2)
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('1')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('0')
    // 顶栏壳的投影宿主存在(投影与裁剪分层,见 bar-surface.test.ts 同锁)
    expect(screen.getByTestId('header-surface-shadow-host')).toBeTruthy()

    cleanup()
    render(
      <PageShell title="显式铺底" headerLayerBackground="rgb(1, 2, 3)">
        <ScrollView testID="body-tinted" />
      </PageShell>,
    )
    const tinted = screen.getByTestId('page-header-layer') as unknown as HTMLElement
    expect(tinted.style.backgroundColor).toBe('rgb(1, 2, 3)')
    expect(screen.queryByTestId('page-header-fade')).toBeNull()
    expect(screen.queryByTestId('page-header-halo')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
