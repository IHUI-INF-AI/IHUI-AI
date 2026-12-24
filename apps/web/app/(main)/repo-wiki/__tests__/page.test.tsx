/**
 * 仓库百科页原生实现测试(2026-12-25 重写)。
 *
 * 钉两件事:
 *  ① 生成区展示「选择文件夹 / 生成」入口；
 *  ② 输入仓库名后点刷新会走 listRepoWiki，返回文档行渲染到列表。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'

import RepoWikiPage from '../page'

const listRepoWikiMock = vi.hoisted(() => vi.fn())

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    listRepoWiki: listRepoWikiMock,
    generateRepoWiki: vi.fn(),
    getRepoWikiDoc: vi.fn(),
    deleteRepoWikiDoc: vi.fn(),
  }
})

vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))

vi.mock('@/components/ai/markdown-stream', () => ({
  MarkdownStream: () => null,
}))

vi.mock('@/components/ai/ai-assist', () => ({
  AiAlert: () => null,
}))

vi.mock('@/components/feedback', () => ({
  confirmDialog: vi.fn(async () => true),
}))

const ROWS = [
  { id: 'd1', title: '总览', kind: 'overview', fileCount: 12, generatedAt: '2026-12-07T00:00:00Z' },
]

describe('仓库百科页', () => {
  beforeEach(() => {
    listRepoWikiMock.mockReset()
    listRepoWikiMock.mockResolvedValue(ROWS)
  })

  afterEach(() => {
    cleanup()
  })

  it('生成区展示选择文件夹与生成入口', () => {
    render(<RepoWikiPage />)
    expect(screen.getByText('repoWiki.pickFolder')).toBeTruthy()
    expect(screen.getByText('repoWiki.generate')).toBeTruthy()
  })

  it('输入仓库名后点刷新走 listRepoWiki，返回行渲染到列表', async () => {
    render(<RepoWikiPage />)
    fireEvent.change(screen.getByPlaceholderText('repoWiki.repoNamePlaceholder'), {
      target: { value: 'IHUI-AI' },
    })
    fireEvent.click(screen.getByText('repoWiki.refresh'))

    await waitFor(() => expect(listRepoWikiMock).toHaveBeenCalledWith('IHUI-AI'))
    await waitFor(() => expect(screen.getByText('总览')).toBeTruthy())
  })
})
