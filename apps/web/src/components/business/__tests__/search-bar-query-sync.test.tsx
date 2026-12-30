// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const { SEARCH_COMMON } = vi.hoisted(() => {
  const map: Record<string, string> = {
    searchHistory: '搜索历史',
    clear: '清空',
    searchPopular: '热门搜索',
    searchAllCount: '全部 {count} 条',
    searchEmptyHint: '输入关键词，按 Enter 搜索',
    searchNoMatch: '没有找到「{query}」· 按 Enter 直接搜索',
    searchPanelHintNav: '↑↓ 选择 · Enter 搜索 · Esc 关闭',
    searchPanelHintSubmit: 'Enter 搜索 · Esc 关闭',
    searchPlaceholder: '搜索',
  }
  return { SEARCH_COMMON: map }
})

vi.mock('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string, values?: Record<string, unknown>) => {
    const raw = SEARCH_COMMON[key] ?? key
    return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(values?.[k] ?? `{${k}}`))
  },
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@ihui/ui-react/search-input', () => ({
  SearchInput: (props: {
    value?: string
    onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
    panelExtra?: React.ReactNode
    panelHint?: string
  }): React.ReactElement => (
    <input
      type="search"
      value={props.value}
      onChange={(e) =>
        props.onChange?.({
          target: { value: e.target.value },
          currentTarget: { value: e.target.value },
        })
      }
      data-testid="search-input"
    />
  ),
}))

import { SearchPanel } from '../SearchPanel'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('SearchPanel 地址栏查询词回显', () => {
  it('带 q 直达搜索页时输入框回显当前查询词', () => {
    render(<SearchPanel query="钱包" history={[]} popular={[]} suggestions={[]} />)
    const input = screen.getByTestId('search-input') as HTMLInputElement
    expect(input.value).toBe('钱包')
  })

  it('用户输入不被同值 query 覆盖，地址栏切到新查询词时同步', () => {
    const { rerender } = render(
      <SearchPanel query="钱包" history={[]} popular={[]} suggestions={[]} />,
    )
    const input = screen.getByTestId('search-input') as HTMLInputElement
    fireEvent.change(input, { target: { value: '证书' } })
    expect(input.value).toBe('证书')

    rerender(<SearchPanel query="钱包" history={[]} popular={[]} suggestions={[]} />)
    expect(input.value).toBe('证书')

    rerender(<SearchPanel query="考勤" history={[]} popular={[]} suggestions={[]} />)
    expect(input.value).toBe('考勤')
  })
})
