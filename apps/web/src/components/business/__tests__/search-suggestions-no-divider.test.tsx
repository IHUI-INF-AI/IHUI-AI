// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 装车证明:搜索段间「既不画线,也不留占位空 div」(AGENTS.md §4 禁纯分隔线)。
// 2026-12-18 收编:SearchPanel 不再自建第二套下拉层(PortalPanel 已删),历史/热门/联想三段
// 统一挂在唯一 SearchInput 的 panelExtra 上 —— 面板本体(顶部下滑)由共享组件提供,
// 段间节奏由面板自己的间距档给,段内不得再出现任何线/占位节点。
// 断言面(裸 DOM 匹配器,本包未装 @testing-library/jest-dom):
// ① search-suggestions 模块不得再导出 SectionDivider(线或 spacer 一旦回来就红);
// ② SearchPanel 只把三段交给 SearchInput 的 panelExtra,自己不再渲染第二个浮层;
// ③ panelExtra 的直接子节点**只有**两个 role="group" 分段,带发丝尺寸 h-px/w-px、背景色档 bg-*、
//    单边描边 border-*、divide-* 也红;
// ④ 分组语义由 role="group" + 与可见段标题同文的无障碍名承载,段内不得有 separator;
// ⑤ 去掉线/占位节点后,词条行点击链路仍通。
// 用例不写中文文案字面量:无障碍名一律与 DOM 里真实渲染出的标题文本对照。
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string) => key,
}))

// 唯一搜索框退化成受控 input:契约是「SearchPanel 把三段交给 panelExtra,不自建浮层」,
// 面板本体(顶部下滑 Sheet)属共享组件,不在本票射程。
vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: (props: {
    value?: string
    onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
    placeholder?: string
    open?: boolean
    onOpenChange?: (open: boolean) => void
    panelExtra?: React.ReactNode
  }): React.ReactElement => {
    ;(globalThis as { __searchInputProps?: typeof props }).__searchInputProps = props
    return (
      <input
        type="search"
        value={props.value}
        onChange={(e) =>
          props.onChange?.({
            target: { value: e.target.value },
            currentTarget: { value: e.target.value },
          })
        }
        placeholder={props.placeholder}
        data-testid="search-input"
      />
    )
  },
}))

import * as SearchSuggestions from '../search-suggestions'
import { HistorySection, PopularSection } from '../search-suggestions'
import { SearchPanel } from '../SearchPanel'

/** 段间节点的合法形状:只有分组本身,不带任何"线"的书写形态 */
const HAIRLINE_OR_BORDER_CLASS = /h-px|w-px|(^|\s)bg-|(^|\s)border-|(^|\s)divide-/

type CapturedProps = {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  panelExtra?: React.ReactNode
}
const captured = () => (globalThis as { __searchInputProps?: CapturedProps }).__searchInputProps

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  delete (globalThis as { __searchInputProps?: CapturedProps }).__searchInputProps
})

describe('search-suggestions 段间分隔', () => {
  it('占位节点已退役:模块不再导出 SectionDivider', () => {
    expect(Object.prototype.hasOwnProperty.call(SearchSuggestions, 'SectionDivider')).toBe(false)
  })

  it('SearchPanel 不自建第二套浮层:三段只经 panelExtra 交给唯一 SearchInput', () => {
    render(<SearchPanel history={['alpha']} suggestions={[]} />)

    // 页面里只有唯一搜索框本身,没有第二个下拉容器
    expect(screen.getAllByTestId('search-input')).toHaveLength(1)
    expect(screen.queryByTestId('search-panel')).toBeNull()

    const props = captured()
    expect(props?.panelExtra).toBeTruthy()
    // 开合走受控,面板浮层由共享组件渲染
    expect(typeof props?.onOpenChange).toBe('function')
  })

  it('panelExtra 内只有两个分组,无第三种节点/线/单边 border', () => {
    render(<SearchPanel history={['alpha']} suggestions={[]} />)
    const panelExtra = captured()?.panelExtra
    expect(panelExtra).toBeTruthy()

    const { container } = render(<div data-testid="panel-extra">{panelExtra}</div>)
    const host = screen.getByTestId('panel-extra')
    // 外层容器必须撑满面板:落在 react-native-web 面板里,w-full 一掉行宽就塌成文字宽
    const wrapper = host.children[0] as HTMLElement
    expect(wrapper.className).toMatch(/(^|\s)w-full(\s|$)/)

    const sections = Array.from(wrapper.children) as HTMLElement[]
    expect(sections.length).toBe(2)
    for (const section of sections) {
      // 直接子节点只能是有名字的分组;裸 spacer/线节点一律红
      expect(section.getAttribute('role')).toBe('group')
      expect(section.className).not.toMatch(HAIRLINE_OR_BORDER_CLASS)
    }
    expect(container.querySelector('hr')).toBeNull()
    expect(container.querySelectorAll('[role="separator"]')).toHaveLength(0)
  })

  it('两段并列时分组语义由 role=group + 同文无障碍名承载,且无 separator', () => {
    render(
      <div>
        <HistorySection items={['alpha']} onItemClick={() => {}} />
        <PopularSection items={['beta']} onItemClick={() => {}} />
      </div>,
    )

    const groups = screen.getAllByRole('group')
    expect(groups).toHaveLength(2)
    for (const group of groups) {
      const visibleLabel = group.querySelector('span')
      expect(visibleLabel).not.toBeNull()
      // 无障碍名必须等于这一组自己渲染出来的段标题文本
      expect(group.getAttribute('aria-label')).toBe(visibleLabel?.textContent)
      expect(group.getAttribute('aria-label')).not.toBeNull()
    }
    expect(screen.queryByRole('separator')).toBeNull()
  })

  it('每段内的词条行仍可点击(去线不影响交互链路)', () => {
    const clicked: string[] = []
    render(
      <div>
        <HistorySection items={['alpha']} onItemClick={(v) => clicked.push(v)} />
        <PopularSection items={['beta']} onItemClick={(v) => clicked.push(v)} />
      </div>,
    )

    const rows = screen.getAllByRole('button')
    expect(rows).toHaveLength(2)
    rows[0]?.click()
    rows[1]?.click()
    expect(clicked).toEqual(['alpha', 'beta'])
  })

  it('面板本体无分割线:唯一 SearchInput 源码不得再有 panelDivider 发丝线样式/节点(2026-12-19)', () => {
    const src = readFileSync(
      path.resolve(__dirname, '../../../../../../packages/app/src/components/SearchInput.tsx'),
      'utf8',
    )
    // 样式键:发丝高度 + 中性底画出来的那条线,删了就不许回来
    expect(src).not.toMatch(/panelDivider\s*:/)
    expect(src).not.toMatch(/height:\s*STROKE_WIDTH\.hairline/)
    // 节点:JSX 里不得出现「发丝样式键 + 内联中性 backgroundColor」拼出来的线
    expect(src).not.toMatch(/styles\.panelDivider/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
