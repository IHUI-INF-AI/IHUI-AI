// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 仓库百科页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉两件事:
 *  ① 列表/详情交给 `@ihui/rn-app/pilot` 的 RepoWikiScreen,生成区经 renderGenerator 注入;
 *  ② 仓库名输入后 onLoad 走 listRepoWiki,文档行映射进屏的 docs。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'

import RepoWikiPage from '../page'

interface CapturedProps {
  docs: Array<{ id: string; title: string }>
  repoName: string
  onChangeRepoName: (v: string) => void
  onLoad: () => void | Promise<void>
  renderGenerator?: () => React.ReactNode
  renderDetail?: (content: string) => React.ReactNode
}

const captured = vi.hoisted(() => ({ props: null as unknown as CapturedProps }))
const listRepoWikiMock = vi.hoisted(() => vi.fn())

vi.mock('@ihui/rn-app/pilot', () => ({
  RepoWikiScreen: (props: CapturedProps) => {
    captured.props = props
    return React.createElement('div', null, props.renderGenerator ? props.renderGenerator() : null)
  },
}))

vi.mock('@ihui/api-client', () => ({
  listRepoWiki: listRepoWikiMock,
  generateRepoWiki: vi.fn(),
  getRepoWikiDoc: vi.fn(),
  deleteRepoWikiDoc: vi.fn(),
}))

vi.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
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

describe('仓库百科页 × RepoWikiScreen 装配', () => {
  beforeEach(() => {
    captured.props = null as unknown as CapturedProps
    listRepoWikiMock.mockReset()
    listRepoWikiMock.mockResolvedValue(ROWS)
  })

  afterEach(() => {
    cleanup()
  })

  it('生成区经 renderGenerator 注入，含选文件夹按钮', () => {
    render(React.createElement(RepoWikiPage))
    expect(captured.props).not.toBeNull()
    const text = document.body.textContent ?? ''
    expect(text).toContain('repoWiki.pickFolder')
    expect(text).toContain('repoWiki.generate')
  })

  it('仓库名输入后 onLoad 走 listRepoWiki，行映射进 docs', async () => {
    render(React.createElement(RepoWikiPage))
    captured.props.onChangeRepoName('IHUI-AI')
    await waitFor(() => expect(captured.props.repoName).toBe('IHUI-AI'))

    await captured.props.onLoad()
    await waitFor(() => expect(listRepoWikiMock).toHaveBeenCalledWith('IHUI-AI'))
    await waitFor(() => expect(captured.props.docs.map((d) => d.id)).toEqual(['d1']))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
