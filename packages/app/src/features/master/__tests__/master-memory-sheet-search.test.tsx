// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 记忆抽屉的搜索（2026-12-11）：RN 共享屏渲染测试。
 *
 * 覆盖：
 *  1. 有记忆时标题带总数「N 条」；
 *  2. 输入关键词只留命中的条目，标题变「命中 / 总数 条」，被筛空的组不渲染；
 *  3. 全部不命中时给出「没有匹配「xx」的记忆」，不留空白面板。
 *
 * react-native 在本包 vitest(jsdom)下无 DOM 承载，沿用同目录既有做法：
 * 文件内替身把 RN 基础组件映射到 DOM 标签，TextInput 单独映射成 input 以承接 onChangeText。
 */
import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { getRnTokens } from '@ihui/design-tokens'

vi.mock('react-native', async () => {
  const react = await import('react')
  const h = react.createElement
  interface RnStubProps {
    children?: React.ReactNode
    onPress?: () => void
    onChangeText?: (value: string) => void
    value?: string
    placeholder?: string
    [key: string]: unknown
  }
  const RN_ONLY = [
    'style',
    'numberOfLines',
    'accessibilityRole',
    'accessibilityLabel',
    'contentContainerStyle',
    'refreshControl',
    'onRefresh',
    'refreshing',
    'collapsable',
    'pointerEvents',
    'activeOpacity',
    'selectable',
    'placeholderTextColor',
    'onFocus',
    'onBlur',
  ]
  const clean = (props: RnStubProps): Record<string, unknown> => {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(props)) {
      if (RN_ONLY.includes(k)) continue
      out[k] = v
    }
    return out
  }
  return {
    ScrollView: (props: RnStubProps) => h('div', clean(props), props.children),
    StyleSheet: {
      create: <T,>(styles: T): T => styles,
      flatten: (style: unknown) => style,
    },
    Text: (props: RnStubProps) => h('span', clean(props), props.children),
    TextInput: (props: RnStubProps) =>
      h('input', {
        value: props.value ?? '',
        placeholder: props.placeholder,
        onChange: (event: { target: { value: string } }) =>
          props.onChangeText?.(event.target.value),
      }),
    TouchableOpacity: (props: RnStubProps) =>
      h('button', { type: 'button', onClick: props.onPress }, props.children),
    View: (props: RnStubProps) => h('div', clean(props), props.children),
  }
})

// 图标走通用替身（任意图标名都放行），不再维护白名单：
// 实现里每新增一个图标都不该让整屏在 render 阶段抛「No "Xxx" export is defined on the mock」。
vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('../../../../tests/helpers/lucide-mock')
  return lucideMock()
})

// 抽屉的搜索框走共享 Input(ui-native)，jsdom 下同样映射成可输入的 input。
// 2026-12-13 记忆表底部已收口到 ui-native 的 Tappable(遮罩/关闭)与 AppModal,
// 整体替换模块会让这些出口凭空消失 ⇒ 一律 importOriginal 再覆盖,只桩本用例要断言的那一件。
vi.mock('@ihui/ui-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const react = await import('react')
  const h = react.createElement
  return {
    ...actual,
    Input: (props: {
      value?: string
      placeholder?: string
      onChangeText?: (value: string) => void
    }) =>
      h('input', {
        value: props.value ?? '',
        placeholder: props.placeholder,
        onChange: (event: { target: { value: string } }) =>
          props.onChangeText?.(event.target.value),
      }),
  }
})

import { MasterMemorySheet } from '../master-screen-memory-sheet'
import { groupMemoryRows } from '../use-master-memory'

const tk = getRnTokens('light')

function renderSheet(groups: ReturnType<typeof groupMemoryRows>) {
  return render(
    <MasterMemorySheet
      open
      onClose={() => undefined}
      styles={{} as never}
      tk={tk as never}
      groups={groups}
    />,
  )
}

const groups = groupMemoryRows([
  { id: 'a', text: '周报写三段：进展、风险、下一步', scope: 'working' },
  { id: 'b', text: '每周五下午发周报', scope: 'working' },
  { id: 'c', text: '喜欢先看结论再看细节', scope: 'user' },
])

describe('MasterMemorySheet 搜索', () => {
  it('无关键词时标题显示总数', () => {
    renderSheet(groups)
    expect(screen.getByText('3 条')).toBeTruthy()
    cleanup()
  })

  it('关键词只留命中条目，标题显示命中/总数', () => {
    renderSheet(groups)
    fireEvent.change(screen.getByPlaceholderText('搜记忆内容'), { target: { value: '周报' } })
    expect(screen.getByText('2 / 3 条')).toBeTruthy()
    expect(screen.getByText('周报写三段：进展、风险、下一步')).toBeTruthy()
    // 未命中的分组整组收起
    expect(screen.queryByText('喜欢先看结论再看细节')).toBeNull()
    cleanup()
  })

  it('全部不命中时给出空态而不是空白面板', () => {
    renderSheet(groups)
    fireEvent.change(screen.getByPlaceholderText('搜记忆内容'), { target: { value: '不存在的词' } })
    expect(screen.getByText('没有匹配「不存在的词」的记忆')).toBeTruthy()
    cleanup()
  })

  it('关闭时不渲染任何内容', () => {
    render(
      <MasterMemorySheet
        open={false}
        onClose={() => undefined}
        styles={{} as never}
        tk={tk as never}
        groups={groups}
      />,
    )
    expect(screen.queryByPlaceholderText('搜记忆内容')).toBeNull()
    cleanup()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
