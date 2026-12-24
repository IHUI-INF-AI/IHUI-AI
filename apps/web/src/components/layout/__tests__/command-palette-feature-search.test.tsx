// 统一命令面板功能直达回归锁（2026-12-25 页面体检 9.74）
// ① 输入「全部功能」里的页面名称，面板直接给出功能直达行，回车跳转并关闭面板；
// ② 没有命中功能页时不渲染空白分组，仍保留「去搜索页搜」出口。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, fireEvent, cleanup } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  onOpenChange: vi.fn(),
  askMaster: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => {
    const map: Record<string, string> = {
      functionsGroup: '功能直达',
      searchPlaceholder: '搜索功能或命令',
      resultCount: '{count} 个结果',
      keyboardHint: '↑↓ 选择 · Enter 确认 · Esc 关闭',
      agentsGroup: '智能体',
      searchAll: '去搜索页搜「{query}」',
      askMaster: '问总管「{query}」',
    }
    const translate = ((key: string, values?: Record<string, unknown>) => {
      let text = ns === 'commandPalette' ? (map[key] ?? key) : key
      if (values) {
        for (const [name, value] of Object.entries(values)) {
          text = text.replaceAll(`{${name}}`, String(value))
        }
      }
      return text
    }) as ((key: string, values?: Record<string, unknown>) => string) & {
      raw: (key: string) => unknown
    }
    translate.raw = () => []
    return translate
  },
}))

vi.mock('@ihui/ui-react', () => ({
  Dialog: ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? <>{children}</> : null,
  DialogContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  TapTarget: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement> & { children?: React.ReactNode }) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}))

vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: React.forwardRef<
    HTMLInputElement,
    React.InputHTMLAttributes<HTMLInputElement> & {
      variant?: string
      wrapperClassName?: string
    }
  >(function MockSearchInput(props, ref) {
    const { variant, wrapperClassName, ...rest } = props
    void variant
    void wrapperClassName
    return <input ref={ref} {...rest} />
  }),
}))

vi.mock('@ihui/api-client', () => ({
  fetchApi: vi.fn().mockResolvedValue({ success: false }),
}))

vi.mock('@/components/sidebar/use-nav-visibility', () => ({
  useNavVisibilityFilter: () => (items: unknown[]) => items,
}))

vi.mock('@/components/master/created-agents-unified-label', () => ({
  isMasterAgent: () => false,
  unifiedRowLabel: () => ({ title: '', description: '' }),
  unifiedStatusText: () => '',
}))

vi.mock('@/components/master/MasterQuickAsk', () => ({
  askMaster: mocks.askMaster,
}))

vi.mock('@/stores/navigation', () => ({
  useNavigateWithProgress: () => mocks.navigate,
}))

vi.mock('@/stores/ide-workspace', () => ({
  useIDEWorkspace: (selector: (state: { setActiveTopTab: () => void }) => unknown) =>
    selector({ setActiveTopTab: vi.fn() }),
}))

vi.mock('@/stores/work-panel', () => ({
  useWorkPanelStore: (selector: (state: { toggle: () => void }) => unknown) =>
    selector({ toggle: vi.fn() }),
}))

vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openPanel: vi.fn() }) },
}))

import { CommandPalette } from '../CommandPalette'

afterEach(() => {
  cleanup()
})

describe('CommandPalette 全站功能直达', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn()
    mocks.navigate.mockReset()
    mocks.onOpenChange.mockReset()
    mocks.askMaster.mockReset()
  })

  it('输入「我的论文」直接显示功能直达行，回车跳转并关闭面板', () => {
    const { getByPlaceholderText, getByText, queryByText } = render(
      <CommandPalette open onOpenChange={mocks.onOpenChange} />,
    )
    expect(queryByText('功能直达')).toBeNull()

    const input = getByPlaceholderText('搜索功能或命令')
    fireEvent.change(input, { target: { value: '我的论文' } })

    expect(getByText('功能直达')).toBeTruthy()
    expect(getByText('我的论文')).toBeTruthy()
    expect(getByText('/learn/me/papers')).toBeTruthy()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mocks.navigate).toHaveBeenCalledWith('/learn/me/papers')
    expect(mocks.onOpenChange).toHaveBeenCalledWith(false)
  })

  it('输入「事件触发器」可直接落到 /hooks，不是只给搜索页入口', () => {
    const { getByPlaceholderText, getByText } = render(
      <CommandPalette open onOpenChange={mocks.onOpenChange} />,
    )
    const input = getByPlaceholderText('搜索功能或命令')
    fireEvent.change(input, { target: { value: '事件触发器' } })

    expect(getByText('事件触发器')).toBeTruthy()
    expect(getByText('/hooks')).toBeTruthy()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mocks.navigate).toHaveBeenCalledWith('/hooks')
  })

  it('支持空格多关键词并可用分组名命中：「学习 证书」找到我的证书', () => {
    const { getByPlaceholderText, getByText } = render(
      <CommandPalette open onOpenChange={mocks.onOpenChange} />,
    )
    const input = getByPlaceholderText('搜索功能或命令')
    fireEvent.change(input, { target: { value: '学习 证书' } })

    expect(getByText('功能直达')).toBeTruthy()
    expect(getByText('我的证书')).toBeTruthy()
    expect(getByText('/learn/me/certificates')).toBeTruthy()
  })

  it('没有命中功能页时不渲染功能直达分组，仍保留去搜索页搜', () => {
    const { getByPlaceholderText, getByText, queryByText } = render(
      <CommandPalette open onOpenChange={mocks.onOpenChange} />,
    )
    const input = getByPlaceholderText('搜索功能或命令')
    fireEvent.change(input, { target: { value: 'zzzz-不存在-zzzz' } })

    expect(queryByText('功能直达')).toBeNull()
    expect(getByText('去搜索页搜「zzzz-不存在-zzzz」')).toBeTruthy()
  })
})
