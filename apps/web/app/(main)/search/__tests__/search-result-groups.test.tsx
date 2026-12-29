// 搜索页内容空态回归锁（2026-12-25 页面体检 9.76）
// 顶部已有功能直达结果时，用户/项目/文件为空不能再显示整页「未找到匹配结果」造成自相矛盾。
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'

vi.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: { children?: React.ReactNode; href?: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => `search.${key}`,
  useLocale: () => 'zh',
}))

vi.mock('@ihui/ui-react', () => ({
  Card: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAssistButton: () => <button type="button">ai-assist</button>,
  AiDiagnosisCard: () => <div>ai-diagnosis</div>,
}))

vi.mock('@/lib/date-format', () => ({
  createDateFormatter: () => ({ format: () => '' }),
}))

vi.mock('../helpers', () => ({
  formatSize: (size: number) => `${size} B`,
}))

import { SearchResultGroups } from '../SearchResultGroups'

afterEach(() => {
  cleanup()
})

describe('SearchResultGroups 内容空态文案', () => {
  it('已有功能直达结果且内容为空时，提示只在用户/项目/文件中无匹配，不说整页未找到', () => {
    const { getByText, queryByText } = render(
      <SearchResultGroups
        q="我的论文"
        tab="all"
        isLoading={false}
        error={null}
        users={[]}
        projects={[]}
        files={[]}
        hasFunctionResults
      />,
    )
    expect(getByText('search.contentEmpty')).toBeTruthy()
    expect(queryByText('search.emptyResult')).toBeNull()
    expect(getByText('ai-assist')).toBeTruthy()
  })

  it('没有功能直达结果时维持原来的整页无结果提示', () => {
    const { getByText, queryByText } = render(
      <SearchResultGroups
        q="完全不存在的内容"
        tab="all"
        isLoading={false}
        error={null}
        users={[]}
        projects={[]}
        files={[]}
      />,
    )
    expect(getByText('search.emptyResult')).toBeTruthy()
    expect(queryByText('search.contentEmpty')).toBeNull()
  })
})
