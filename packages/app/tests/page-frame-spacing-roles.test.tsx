// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PageFrame 间距角色回归锁(2026-12-16,李总「容器上下间距要统一唯一」)。
 *
 * 钉的是三件事,全部取自唯一角色而非硬编码数字:
 *   1. 页面顶部呼吸 = rnSpacingFor.pagePadTop(改 spacing.ts 一处全站同步),有页头时锁死为
 *      「页头高 + pagePadTop」,屏内写更大的 paddingTop 也不得放大顶部呼吸(2026-12-19);
 *   2. 页面底部留白 = rnSpacingFor.pageBottom,没自己写 paddingBottom 的屏一律取角色;
 *   3. 屏内写了更大的底部值(TabBar 遮挡预留 96 等)必须保留,不被骨架兜底值冲掉;
 *   4. 页面水平留白 = rnSpacingFor.pagePadX,屏内旧 paddingHorizontal 被骨架 gut 覆盖不叠加;
 *   5. 固定顶部区(搜索条/分类条/错误条)与主滚动体走同一条 gut 竖线(2026-12-16 真机「我的订单」实证):
 *      固定区每个元素由骨架包一层 paddingHorizontal: gut,主滚动体自己吃 gut,两者不叠成 32dp。
 *
 * 为什么断言里写角色而不是 20/32:本测试要保证「改一个数全局动」的构造存在 ——
 * 角色值一改,本测试自动跟随仍绿;一旦有人把 PageFrame 改回硬编码档位,断言立刻红。
 */
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { SPACING_ROLES, rnSpacing, rnSpacingFor } from '@ihui/design-tokens'

import { PageFrame } from '../src/components/PageFrame'

vi.mock('../src/theme/color-scheme', () => ({ useAppColorScheme: () => 'light' }))
vi.mock('../src/theme/tokens', () => ({
  getTokens: () => ({ surface: { bg: '#ffffff' } }),
}))

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((acc, s) => Object.assign(acc, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  return {
    ...actual,
    View: ({ style, children }: { style?: unknown; children?: unknown }) =>
      createElement('div', { 'data-style': JSON.stringify(flatten(style)) }, children as never),
    Text: ({ children }: { children?: unknown }) => createElement('span', {}, children as never),
    // ScrollView 保留 contentContainerStyle 到 DOM 上,供断言读取
    // (真 RN 里它是容器样式,不是 DOM 属性;测试替身把它落成 data-* 以便检查)。
    ScrollView: (p: Record<string, unknown>) =>
      createElement(
        'div',
        {
          'data-scrollview': 'true',
          'data-content-style': JSON.stringify(flatten(p.contentContainerStyle)),
        },
        p.children as never,
      ),
    StyleSheet: { flatten, create: (s: unknown) => s },
  }
})

// 顶层拿到的是被 mock 过的 ScrollView 替身,页面主滚动体必须用它构造。
import { ScrollView } from 'react-native'

/** PageFrame 首帧页头高初值(hasHeader 时 56,onLayout 实测后覆盖;jsdom 无布局,保持初值)。 */
const FRAME_HEADER_INITIAL = 56

const contentStyleOf = (container: HTMLElement): Record<string, unknown> => {
  const el = container.querySelector('[data-scrollview="true"]')
  expect(el).toBeTruthy()
  return JSON.parse(el!.getAttribute('data-content-style') || '{}') as Record<string, unknown>
}

describe('PageFrame 间距唯一角色', () => {
  it('有页头 + 主滚动体:顶部呼吸取 pagePadTop,底部留白取 pageBottom', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: createElement('span', {}, 'title') } as never,
        createElement(ScrollView as never, {}, 'body'),
      ),
    )
    const s = contentStyleOf(container)
    expect(s.paddingTop).toBe(FRAME_HEADER_INITIAL + rnSpacingFor.pagePadTop)
    expect(s.paddingBottom).toBe(rnSpacingFor.pageBottom)
    expect(s.paddingHorizontal).toBe(rnSpacingFor.pagePadX)
  })

  it('无页头(header=null):正文贴 0,底部仍取 pageBottom', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: null } as never,
        createElement(ScrollView as never, {}, 'body'),
      ),
    )
    const s = contentStyleOf(container)
    expect(s.paddingTop).toBe(0)
    expect(s.paddingBottom).toBe(rnSpacingFor.pageBottom)
  })

  it('屏内写了更大的 paddingBottom(TabBar 遮挡预留):保留屏内值,不被兜底冲掉', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: null } as never,
        createElement(ScrollView as never, { contentContainerStyle: { paddingBottom: 96 } }, 'x'),
      ),
    )
    expect(contentStyleOf(container).paddingBottom).toBe(96)
  })

  it('屏内写了更大的 paddingTop:顶部呼吸仍锁死为 页头高 + pagePadTop(统一唯一数值)', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: createElement('span', {}, 'head') } as never,
        createElement(ScrollView as never, { contentContainerStyle: { paddingTop: 24 } }, 'x'),
      ),
    )
    // 2026-12-19 起有页头时统一锁死 pagePadTop,屏内 24 不再放大顶部间距
    expect(contentStyleOf(container).paddingTop).toBe(FRAME_HEADER_INITIAL + rnSpacingFor.pagePadTop)
  })

  it('非滚动体兜底分支:同样带 pagePadTop 呼吸与 pageBottom 底部留白', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: createElement('span', {}, 'h') } as never,
        createElement('div', {}, 'static'),
      ),
    )
    const all = Array.from(container.querySelectorAll('[data-style]'))
      .map((el) => JSON.parse(el.getAttribute('data-style') || '{}') as Record<string, unknown>)
      .filter((s) => typeof s.paddingTop === 'number' && (s.paddingTop as number) > 0)
    const withPad = all[0]
    expect(withPad).toBeTruthy()
    expect(withPad.paddingTop).toBe(FRAME_HEADER_INITIAL + rnSpacingFor.pagePadTop)
    expect(withPad.paddingBottom).toBe(rnSpacingFor.pageBottom)
  })

  it('嵌入型共享整屏(embedded):只让出页头高度,不再叠 gut/pagePadTop/pageBottom', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: createElement('span', {}, 'h'), embedded: true } as never,
        createElement('div', { 'data-testid': 'shared-screen' }, 'shared'),
      ),
    )
    const holder = container.querySelector('[data-testid="shared-screen"]')!.parentElement!
    const s = JSON.parse(holder.getAttribute('data-style') || '{}') as Record<string, unknown>
    expect(s.paddingTop).toBe(FRAME_HEADER_INITIAL)
    expect(s.paddingHorizontal).toBe(0)
    expect(s.paddingBottom).toBe(0)
  })

  it('三个页面级角色由档位唯一派生:改 spacing.ts 的档位值,三端同步(不是第二份数字)', () => {
    expect(rnSpacingFor.pagePadTop).toBe(rnSpacing[SPACING_ROLES.pagePadTop])
    expect(rnSpacingFor.pageBottom).toBe(rnSpacing[SPACING_ROLES.pageBottom])
    expect(rnSpacingFor.pagePadX).toBe(rnSpacing[SPACING_ROLES.pagePadX])
  })

  it('屏内写了旧水平 paddingHorizontal:骨架 gut=pagePadX 覆盖,不叠加(改一个数全局同步)', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: null } as never,
        createElement(ScrollView as never, { contentContainerStyle: { paddingHorizontal: 12 } }, 'x'),
      ),
    )
    expect(contentStyleOf(container).paddingHorizontal).toBe(rnSpacingFor.pagePadX)
  })

  it('固定顶部区(搜索条/分类条)由骨架给 pagePadX:与滚动体同一竖线,固定区自身不写水平内边距', () => {
    const { container } = render(
      createElement(
        PageFrame,
        { header: createElement('span', {}, 'head') } as never,
        createElement('div', { 'data-testid': 'order-search' }, 'search'),
        createElement(ScrollView as never, {}, 'body'),
      ),
    )
    const search = container.querySelector('[data-testid="order-search"]')
    expect(search).toBeTruthy()
    // 每个固定区元素都被骨架包一层带 paddingHorizontal: gut 的 View,与滚动体同一 gut 值。
    const wrapperStyle = JSON.parse(search!.parentElement!.getAttribute('data-style') || '{}') as Record<
      string,
      unknown
    >
    expect(wrapperStyle.paddingHorizontal).toBe(rnSpacingFor.pagePadX)
    // 主滚动体 contentContainerStyle 的 gut 是同值,不叠加(若骨架给固定区自身又加一层会是 2×pagePadX)。
    expect(contentStyleOf(container).paddingHorizontal).toBe(rnSpacingFor.pagePadX)
    // 固定区让位量 = 页头高度 + pagePadTop(与滚动体分支同一呼吸角色)。
    const fixedTop = Array.from(container.querySelectorAll('[data-style]'))
      .map((el) => JSON.parse(el.getAttribute('data-style') || '{}') as Record<string, unknown>)
      .find((s) => typeof s.flex === 'number' && typeof s.paddingTop === 'number' && typeof s.paddingHorizontal !== 'number')
    expect(fixedTop).toBeTruthy()
    expect(fixedTop!.paddingTop).toBe(FRAME_HEADER_INITIAL + rnSpacingFor.pagePadTop)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
