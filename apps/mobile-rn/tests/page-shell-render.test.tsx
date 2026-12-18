// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PageShell 统一入口行为锁(2026-12-06,页头统一最后一刀)。
 *
 * 页面只该认 PageShell:标准页头由 title/subtitle/onBack/actions 生成,
 * 自定义头走 header,无头页走 header={null}/hideHeader。这里钉住三条:
 * 1) 标准页头真的渲染标题/副标题,并给正文留 56+20(页头高度 + 页头下沿呼吸,2026-12-15);
 * 2) header=null 不画头也不留白;
 * 3) Header/Surface 是同一枚 PageHeader/HeaderSurface,页面不用再 import 旧组件。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { ScrollView, View } from 'react-native'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'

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
    expect(screen.getByTestId('body').getAttribute('data-padding-top')).toBe('76')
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
   * 2026-12-15 李总真机实证:页头图层是绝对定位的透明容器,页头卡下方/左右留白能漏出
   * 正在滚动的正文(设置页分组标题从卡片下沿半截露出来)。修法是给整层铺页面底色。
   * 这条用例钉住:默认铺上不透明底色;显式传 'transparent' 才允许关掉。
   */
  it('页头图层默认铺不透明底色,传 transparent 才关', () => {
    render(
      <PageShell title="遮罩">
        <ScrollView testID="body-mask" />
      </PageShell>,
    )
    const layer = screen.getByTestId('page-header-layer') as unknown as HTMLElement
    // React DOM 会把 style 对象落成 inline style;颜色一律归一成 rgb(),所以只看是否非空。
    expect(layer.style.backgroundColor).not.toBe('')

    cleanup()
    render(
      <PageShell title="透明" headerLayerBackground="transparent">
        <ScrollView testID="body-clear" />
      </PageShell>,
    )
    const clear = screen.getByTestId('page-header-layer') as unknown as HTMLElement
    expect(clear.style.backgroundColor).toBe('')
  })

  /**
   * 2026-12-16 李总「顶部标题栏容器底边下方怎么没有跟底部菜单栏顶部一样的模糊遮罩」:
   * 页头图层底边下方补上同档渐隐(与底栏停靠态顶部同一份 bottom-fade-spec)。
   * 这条用例钉住:渐隐层存在、底边贴实测页头高度、高度走共享档、停点是「顶实底→底透明」;
   * 页头底色关掉(transparent)或无页头时不渲染,不在正文上凭空压色带。
   */
  it('页头图层底边下方挂同档渐隐遮罩:贴页头底、顶实底向下透明', () => {
    render(
      <PageShell title="渐隐">
        <ScrollView testID="body-fade" />
      </PageShell>,
    )
    const fade = screen.getByTestId('page-header-fade') as unknown as HTMLElement
    // 底边贴页头实测高度:首帧初始值 56(与 page-header-layer 同一让位高度)。
    expect(fade.style.top).toBe('56px')
    expect(fade.style.left).toBe('0px')
    expect(fade.style.right).toBe('0px')

    const gradient = fade.querySelector('linearGradient#ihuiHeaderFade-top')
    expect(gradient, '页头渐隐渐变层缺失(又被摘掉了)').not.toBeNull()
    const stops = Array.from(gradient!.querySelectorAll('stop'))
    expect(stops).toHaveLength(2)
    expect(stops[0]!.getAttribute('stop-opacity')).toBe('1')
    expect(stops[1]!.getAttribute('stop-opacity')).toBe('0')
    expect(stops[0]!.getAttribute('stop-color')).not.toBe('')

    const mask = fade.firstElementChild as HTMLElement
    expect(mask.style.height).toBe(`${EDGE_FADE_HEIGHT_PX}px`)
  })

  it('页头底色 transparent 或无页头时不挂渐隐遮罩', () => {
    render(
      <PageShell title="透明" headerLayerBackground="transparent">
        <ScrollView testID="body-clear-fade" />
      </PageShell>,
    )
    expect(screen.queryByTestId('page-header-fade')).toBeNull()

    cleanup()
    render(
      <PageShell header={null}>
        <ScrollView testID="body-no-header" />
      </PageShell>,
    )
    expect(screen.queryByTestId('page-header-fade')).toBeNull()
  })

  it('正文外包了一层(非直接滚动体)时不挂渐隐遮罩', () => {
    // 让位内边距写在外层包装上,滚动体上沿被容器裁在页头下方,正文到不了页头底边;
    // 此时压一条渐隐只会在静止态白白盖住首卡顶部,属"凭空色带",必须不渲染。
    render(
      <PageShell title="包一层">
        <View testID="wrapped-host">
          <ScrollView testID="body-wrapped" />
        </View>
      </PageShell>,
    )
    expect(screen.queryByTestId('page-header-fade')).toBeNull()
  })

  it('有固定顶部区(搜索条/标签条)在前时也不挂渐隐遮罩', () => {
    // before 非空时滚动体被塞进 fixedTop,同样被外层让位裁在页头下方。
    render(
      <PageShell title="固定顶区">
        <View testID="filter-bar" />
        <ScrollView testID="body-fixed-top" />
      </PageShell>,
    )
    expect(screen.queryByTestId('page-header-fade')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
