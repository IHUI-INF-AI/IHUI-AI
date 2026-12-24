// 搜索页项目卡片的文件数量文案回归锁（2026-12-25 页面体检 9.78）
// 中文界面不能再混入英文「3 files」，五语言统一走 search.fileCount。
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
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    key === 'fileCount' ? `${values?.count} 个文件` : `search.${key}`,
  useLocale: () => 'zh-CN',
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
  createDateFormatter: () => ({ format: () => '2026-12-25' }),
}))

vi.mock('../helpers', () => ({
  formatSize: (size: number) => `${size} B`,
}))

import { SearchResultGroups } from '../SearchResultGroups'

afterEach(() => {
  cleanup()
})

describe('SearchResultGroups 项目文件数量文案', () => {
  it('项目卡片按当前语言展示文件数，不再硬编码英文 files', () => {
    const { container } = render(
      <SearchResultGroups
        q="设计"
        tab="project"
        isLoading={false}
        error={null}
        users={[]}
        projects={[
          {
            id: 'p1',
            name: '设计项目',
            description: '设计资料',
            fileCount: 3,
            updatedAt: '2026-12-25T00:00:00Z',
          },
        ]}
        files={[]}
      />,
    )
    expect(container.textContent).toContain('3 个文件')
    expect(container.textContent).not.toContain('3 files')
  })
})
