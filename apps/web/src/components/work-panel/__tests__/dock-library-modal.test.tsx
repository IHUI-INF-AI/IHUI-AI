// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { DockBookmark, DockBrowserData } from '@/lib/tauri-bridge'
import { DockLibraryModal } from '../dock-library-modal'
import type { DockLibraryModalProps } from '../dock-library-modal'

const t = (key: string, values?: Record<string, string | number>): string => {
  const labels: Record<string, string> = {
    libraryTitle: '书签和历史',
    libraryBookmarks: '书签',
    libraryHistory: '历史记录',
    libraryRename: '重命名',
    libraryDelete: '删除',
    librarySaveTitle: '保存名称',
    libraryCancelEdit: '取消编辑',
    libraryEditUrlLabel: '书签网址',
    librarySearchPlaceholder: '搜索书签或历史记录',
    libraryAddUrlPlaceholder: '输入网址',
    libraryAddTitlePlaceholder: '名称',
    libraryAddBookmark: '添加书签',
    libraryUseCurrentPage: '填入当前页',
    libraryEmptyBookmarks: '还没有书签',
    libraryNoMatches: '没有匹配的条目',
    emptyHistory: '还没有历史记录',
    libraryImport: '导入书签',
    libraryImportHtml: '导入 HTML',
    libraryExportHtml: '导出书签',
    libraryImporting: '正在导入',
    libraryImportHint: '从本机浏览器导入',
    libraryOpenCurrent: '打开当前页',
    libraryClose: '关闭',
    clearHistory: '清空历史',
  }
  return labels[key] ?? String(values?.permission ?? key)
}

const data: DockBrowserData = {
  bookmarks: [
    { id: 'b1', url: 'https://aizhs.top', title: '智汇AI', createdAt: 1700000000000 },
  ] as DockBookmark[],
  history: [
    { url: 'https://ai.example.com', title: 'AI 浏览器', visitedAt: 1700000000000 },
  ] as never,
}

function renderModal(overrides: Partial<DockLibraryModalProps> = {}) {
  const props: DockLibraryModalProps = {
    data,
    initialTab: 'bookmarks',
    currentUrl: 'https://aizhs.top',
    currentTitle: '智汇AI',
    t,
    onClose: vi.fn(),
    onOpen: vi.fn(),
    onAddBookmark: vi.fn(async () => true),
    onUpdateBookmark: vi.fn(async () => true),
    onDeleteBookmark: vi.fn(),
    onDeleteHistory: vi.fn(),
    onClearHistory: vi.fn(),
    onImport: vi.fn(async () => {}),
    onImportHtml: vi.fn(async () => {}),
    onExportHtml: vi.fn(async () => {}),
    ...overrides,
  }
  return { ...render(<DockLibraryModal {...props} />), props }
}

afterEach(cleanup)

describe('DockLibraryModal 无障碍与键盘交互', () => {
  it('书签/历史页签具备 tablist/tab/tabpanel 语义，方向键可切换并带走焦点', () => {
    renderModal()
    const tablist = screen.getByRole('tablist', { name: '书签和历史' })
    expect(tablist).toBeTruthy()
    const bookmarksTab = screen.getByRole('tab', { name: /书签/ })
    const historyTab = screen.getByRole('tab', { name: /历史记录/ })
    expect(bookmarksTab.getAttribute('aria-selected')).toBe('true')
    expect(historyTab.getAttribute('aria-selected')).toBe('false')
    expect(bookmarksTab.tabIndex).toBe(0)
    expect(historyTab.tabIndex).toBe(-1)
    const panel = screen.getByRole('tabpanel')
    expect(panel.getAttribute('aria-labelledby')).toBe(bookmarksTab.id)

    bookmarksTab.focus()
    fireEvent.keyDown(bookmarksTab, { key: 'ArrowRight' })
    expect(historyTab.getAttribute('aria-selected')).toBe('true')
    expect(historyTab.tabIndex).toBe(0)
    expect(document.activeElement).toBe(historyTab)
    expect(panel.getAttribute('aria-labelledby')).toBe(historyTab.id)

    fireEvent.keyDown(historyTab, { key: 'ArrowLeft' })
    expect(bookmarksTab.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(bookmarksTab)
  })

  it('重命名书签输入框带可访问名称，Esc 只取消编辑并把焦点还给重命名按钮', () => {
    const { props } = renderModal()
    const rename = screen.getByRole('button', { name: '重命名: 智汇AI' })
    fireEvent.click(rename)
    const input = screen.getByRole('textbox', { name: '重命名: 智汇AI' }) as HTMLInputElement
    expect(document.activeElement).toBe(input)
    expect(input.getAttribute('data-dock-escape-local')).toBe('')

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: '重命名: 智汇AI' })).toBeNull()
    expect(props.onClose).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '重命名: 智汇AI' }))
  })

  it('回车保存名称，成功后退出编辑并把焦点还给同一行的重命名按钮', async () => {
    const { props } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: '重命名: 智汇AI' }))
    const input = screen.getByRole('textbox', { name: '重命名: 智汇AI' })
    fireEvent.change(input, { target: { value: '新标题' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() =>
      expect(props.onUpdateBookmark).toHaveBeenCalledWith('b1', '新标题', 'https://aizhs.top'),
    )
    await waitFor(() => {
      expect(screen.queryByRole('textbox', { name: '重命名: 智汇AI' })).toBeNull()
    })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '重命名: 智汇AI' }))
  })

  it('编辑书签时可同时修改网址，回车把新标题和新网址一起提交', async () => {
    const { props } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: '重命名: 智汇AI' }))
    const titleInput = screen.getByRole('textbox', { name: '重命名: 智汇AI' })
    const urlInput = screen.getByRole('textbox', { name: '书签网址' }) as HTMLInputElement
    expect(urlInput.value).toBe('https://aizhs.top')
    fireEvent.change(titleInput, { target: { value: '新标题' } })
    fireEvent.change(urlInput, { target: { value: 'https://new.example.com/docs' } })
    fireEvent.keyDown(urlInput, { key: 'Enter' })
    await waitFor(() =>
      expect(props.onUpdateBookmark).toHaveBeenCalledWith(
        'b1',
        '新标题',
        'https://new.example.com/docs',
      ),
    )
  })

  it('页脚提供 HTML 书签导入与导出按钮', () => {
    const { props } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: /导入 HTML/ }))
    fireEvent.click(screen.getByRole('button', { name: /导出书签/ }))
    expect(props.onImportHtml).toHaveBeenCalledTimes(1)
    expect(props.onExportHtml).toHaveBeenCalledTimes(1)
  })
})
