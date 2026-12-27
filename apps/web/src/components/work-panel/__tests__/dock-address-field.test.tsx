// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { searchEngineUrl, useWorkPanelStore } from '@/stores/work-panel'
import { WorkPanelAddressField } from '../dock-address-field'
import type { WorkPanelAddressFieldProps } from '../dock-address-field'

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn(async () => null) }))

vi.mock('@/lib/tauri-bridge', () => ({
  dockedBrowserNavigate: navigateMock,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string | number>) => {
    if (key === 'searchWith') return `用 ${values?.engine} 搜索 ${values?.query}`
    if (key === 'addressSuggestionsAria') return '地址栏建议'
    if (key === 'switchSearchEngineAria') return '切换搜索引擎'
    if (key === 'addressSuggestBookmarks') return '书签'
    if (key === 'addressSuggestHistory') return '历史'
    if (key === 'siteInfoTitle') return '站点信息'
    if (key === 'siteInfoPermissions') return '查看站点权限'
    return key
  },
}))

function renderField(overrides: Partial<WorkPanelAddressFieldProps> = {}) {
  const props: WorkPanelAddressFieldProps = {
    isReadOnlyPip: false,
    isDockedMode: true,
    isSecure: true,
    currentUrl: 'https://aizhs.top/doc',
    isLoading: false,
    placeholder: '搜索或输入网址',
    bookmarks: [{ url: 'https://aizhs.top', title: '智汇AI' } as never],
    history: [{ url: 'https://ai.example.com', title: 'AI 浏览器' } as never],
    searchEngine: 'bing',
    onCycleSearchEngine: vi.fn(),
    onSuggestOpenChange: vi.fn(),
    runDockAction: async (action) => {
      await action()
    },
    ...overrides,
  }
  return { ...render(<WorkPanelAddressField {...props} />), props }
}

beforeEach(() => {
  navigateMock.mockClear()
  useWorkPanelStore.setState({ addressInput: 'ai' })
})

afterEach(cleanup)

describe('WorkPanelAddressField', () => {
  it('聚焦后以 combobox/listbox/option 暴露建议，方向键选择并可用回车执行搜索', () => {
    const { props } = renderField()
    const input = screen.getByRole('combobox', { name: '搜索或输入网址' }) as HTMLInputElement
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')

    fireEvent.focus(input)
    const listbox = screen.getByRole('listbox', { name: '地址栏建议' })
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(listbox.id)
    expect(props.onSuggestOpenChange).toHaveBeenLastCalledWith(true)

    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(4)
    expect(options.every((option) => option.tabIndex === -1)).toBe(true)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id)
    expect(options[0]!.getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input.getAttribute('aria-activedescendant')).toBe(options[2]!.id)
    expect(options[2]!.getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(navigateMock).toHaveBeenCalledWith(searchEngineUrl('ai', 'bing'))
  })

  it('建议项上按 Esc 只收起列表并保留输入焦点，继续输入会重新展开', () => {
    const { props } = renderField()
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.focus(input)
    const option = screen.getAllByRole('option')[0]!
    option.focus()
    expect(document.activeElement).toBe(option)

    fireEvent.keyDown(option, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(input.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(input)
    expect(props.onSuggestOpenChange).toHaveBeenLastCalledWith(false)

    fireEvent.change(input, { target: { value: 'aizhs' } })
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('方向键可以选到切换搜索引擎项并用回车触发切换', () => {
    const { props } = renderField()
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.focus(input)
    const options = screen.getAllByRole('option')

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input.getAttribute('aria-activedescendant')).toBe(options[3]!.id)
    expect(options[3]!.getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(props.onCycleSearchEngine).toHaveBeenCalledTimes(1)
    expect(navigateMock).not.toHaveBeenCalled()
    expect(screen.getByRole('listbox')).toBeTruthy()
  })

  it('Esc 收起后按方向键可重新展开建议并高亮第一项', () => {
    renderField()
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(document.activeElement).toBe(input)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    const listbox = screen.getByRole('listbox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(listbox.id)
    const first = screen.getAllByRole('option')[0]!
    expect(input.getAttribute('aria-activedescendant')).toBe(first.id)
    expect(first.getAttribute('aria-selected')).toBe('true')
  })

  it('站点信息按钮展示 origin 与 HTTPS 状态，可跳转站点权限，Esc 关闭', () => {
    const onOpenSitePermissions = vi.fn()
    renderField({ onOpenSitePermissions })
    const trigger = screen.getByRole('button', { name: '站点信息' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const dialog = screen.getByRole('dialog', { name: '站点信息' })
    expect(dialog.textContent).toContain('https://aizhs.top')
    expect(dialog.textContent).toContain('siteInfoSecure')
    expect(screen.queryByRole('listbox')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '查看站点权限' }))
    expect(onOpenSitePermissions).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog', { name: '站点信息' })).toBeNull()

    fireEvent.click(trigger)
    fireEvent.keyDown(screen.getByRole('dialog', { name: '站点信息' }), { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '站点信息' })).toBeNull()
  })

  it('HTTP 页面展示不安全提示而不是隐藏安全状态', () => {
    renderField({ isSecure: false, currentUrl: 'http://example.com/page' })
    const trigger = screen.getByRole('button', { name: '站点信息' })
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog', { name: '站点信息' })
    expect(dialog.textContent).toContain('http://example.com')
    expect(dialog.textContent).toContain('siteInfoInsecure')
  })
})
