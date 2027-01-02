// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeDocxPresetZoom } from './docx-zoom-bar'

vi.mock('next-intl', () => ({
  // 打印弹窗的表格分支会调 t.raw（next-intl 的真实 API），mock 也要带 raw 才能渲染表格打印设置。
  useTranslations: () => {
    const t = (key: string) => key
    Object.assign(t, { raw: (key: string) => key })
    return t
  },
}))

const confirmDialogMock = vi.hoisted(() => vi.fn())
vi.mock('@/components/feedback', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/feedback')>()
  return { ...actual, confirmDialog: confirmDialogMock }
})

vi.mock('@/lib/api', () => ({
  fetchRaw: vi.fn(),
  fetchApi: vi.fn(),
  getToken: () => 'test-token',
  getBaseUrl: () => '',
}))

vi.mock('./universal-file-preview', () => ({
  UniversalFilePreview: ({
    name,
    officeChrome,
    officeView,
    docxZoom,
    className,
  }: {
    name: string
    officeChrome?: string
    officeView?: string
    docxZoom?: number
    className?: string
  }) => (
    <div
      data-testid="universal-preview"
      data-office-chrome={officeChrome ?? ''}
      data-office-view={officeView ?? ''}
      data-docx-zoom={docxZoom == null ? '' : String(docxZoom)}
      data-preview-class={className ?? ''}
    >
      {name}
      {name.endsWith('.docx') ? (
        <div data-testid="docx-body">
          <section className="docx">正文</section>
        </div>
      ) : null}
    </div>
  ),
}))

vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

const docEditMock = vi.hoisted(() => ({ dirty: false, saveCalls: 0, failSave: false }))
const xlsxEditMock = vi.hoisted(() => ({ dirty: false, saveCalls: 0, failSave: false }))

vi.mock('./doc-edit-panel', () => {
  const editedBlob = () =>
    new Blob(['edited'], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
  return {
    DocEditPanel: ({
      onSaved,
      registerSaveHandle,
      skipDownloadOnSave,
    }: {
      onSaved?: (blob: Blob) => void
      skipDownloadOnSave?: boolean
      registerSaveHandle?: (
        handle: {
          isDirty: () => boolean
          save: () => Promise<boolean>
        } | null,
      ) => void
    }) => {
      React.useEffect(() => {
        registerSaveHandle?.({
          isDirty: () => docEditMock.dirty,
          save: async () => {
            docEditMock.saveCalls += 1
            if (docEditMock.failSave) return false
            onSaved?.(editedBlob())
            return true
          },
        })
        return () => registerSaveHandle?.(null)
      }, [onSaved, registerSaveHandle])
      return (
        <button
          type="button"
          data-skip-download={String(!!skipDownloadOnSave)}
          onClick={() => onSaved?.(editedBlob())}
        >
          doc-edit-save
        </button>
      )
    },
  }
})

vi.mock('./xlsx-edit-panel', () => {
  const editedBlob = () =>
    new Blob(['xlsx-edited'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
  return {
    XlsxEditPanel: ({
      onSaved,
      registerSaveHandle,
    }: {
      onSaved?: (blob: Blob) => void
      registerSaveHandle?: (
        handle: {
          isDirty: () => boolean
          save: () => Promise<boolean>
        } | null,
      ) => void
    }) => {
      React.useEffect(() => {
        registerSaveHandle?.({
          isDirty: () => xlsxEditMock.dirty,
          save: async () => {
            xlsxEditMock.saveCalls += 1
            if (xlsxEditMock.failSave) return false
            onSaved?.(editedBlob())
            return true
          },
        })
        return () => registerSaveHandle?.(null)
      }, [onSaved, registerSaveHandle])
      return (
        <button type="button" onClick={() => onSaved?.(editedBlob())}>
          xlsx-edit-save
        </button>
      )
    },
  }
})

// xlsb 打印分支走 readSpreadsheetModel：测试只钉「点了打印会进表格打印弹窗」，不真解析二进制。
vi.mock('@/lib/spreadsheet-workbook', async (importOriginal) => {
  const actual = await importOriginal<typeof SpreadsheetWorkbookModule>()
  return {
    ...actual,
    readSpreadsheetModel: vi.fn(async () => ({
      book: {},
      sheets: [
        {
          name: 'Sheet1',
          rows: [['A', 'B']],
          startRow: 0,
          startCol: 0,
          merges: [],
          styles: {},
          colWidths: {},
          truncated: false,
        },
      ],
    })),
  }
})

import type * as SpreadsheetWorkbookModule from '@/lib/spreadsheet-workbook'
import { fetchApi, fetchRaw } from '@/lib/api'
import { toast } from '@/components/common'
import { useFileHandoffStore } from '@/stores/file-handoff'
import { FileViewerDialog } from './file-viewer-dialog'

/**
 * 统一查看器接线锁:字节只从 `fetchRaw(src)` 取(带鉴权),取到后才渲染预览;
 * 失败要给重试入口,工具栏下载按钮只在有 blob 时可用。
 */

beforeEach(() => {
  confirmDialogMock.mockReset()
  docEditMock.dirty = false
  docEditMock.saveCalls = 0
  docEditMock.failSave = false
  xlsxEditMock.dirty = false
  xlsxEditMock.saveCalls = 0
  xlsxEditMock.failSave = false
  useFileHandoffStore.getState().clear()
  // AI 面板优先走原生 fetch 的 SSE;测试环境没有真实同源代理,
  // 显式置空让它走 JSON 回退,避免连接 127.0.0.1:3000 的噪音。
  vi.stubGlobal('fetch', undefined)
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:preview'),
    revokeObjectURL: vi.fn(),
  })
  vi.mocked(fetchApi).mockResolvedValue({
    success: true,
    data: {
      answer: '**总结**：已读取文档。',
      mode: 'summary',
      model: 'test-model',
      usage: null,
      extractedChars: 12,
      truncated: false,
    },
  })
})

afterEach(() => {
  cleanup()
  useFileHandoffStore.getState().clear()
  vi.mocked(fetchRaw).mockReset()
  vi.mocked(fetchApi).mockReset()
  vi.unstubAllGlobals()
})

describe('FileViewerDialog', () => {
  it('取到字节后渲染预览,并给出下载入口', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['hello'], { type: 'text/plain' }))

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/1', subtitle: '项目A · 12 KB' }}
        onClose={() => {}}
      />,
    )

    expect(await screen.findByTestId('universal-preview')).toBeTruthy()
    expect(screen.getAllByText('季度报告.docx').length).toBeGreaterThan(0)
    expect(screen.getByText('项目A · 12 KB')).toBeTruthy()
    expect(screen.getByLabelText('download')).toBeTruthy()
    expect(fetchRaw).toHaveBeenCalledWith('/api/files/1')
  })

  it('标题栏是单行工具栏：标题与元信息可截断，动作区不换行，按钮按容器宽度露字/收图标', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )

    render(
      <FileViewerDialog
        variant="workspace"
        target={{
          name: 'verify-print-ui.docx',
          src: '/api/files/header-row',
          subtitle: '项目A · 12 KB',
        }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    const header = document.querySelector<HTMLElement>('[data-file-viewer-header]')
    expect(header).toBeTruthy()
    // 2026-12-31 回归：标题栏曾被长路径撑宽，动作按钮 flex-wrap 叠成三层。
    expect(header?.className).toContain('flex-row')
    expect(header?.className).toContain('@container')
    expect(header?.className).not.toContain('flex-wrap')
    // 2026-12-31 方案 A：标题栏定高 44px 单行，文件信息一行内联（细线图标 + 文件名 + 类型/大小）。
    expect(header?.className).toContain('h-11')
    expect(header?.textContent).toContain('DOCX')
    expect(header?.textContent).toContain('项目A · 12 KB')
    expect(screen.getByTestId('file-viewer-print').querySelector('span')?.className).toContain(
      '@[560px]:inline',
    )
    expect(screen.getByLabelText('aiAnalyze').querySelector('span')?.className).toContain(
      '@[860px]:inline',
    )
  })

  it('取件失败给出重试,重试后再次取件', async () => {
    vi.mocked(fetchRaw)
      .mockRejectedValueOnce(new Error('401'))
      .mockResolvedValueOnce(new Blob(['ok'], { type: 'text/plain' }))

    render(<FileViewerDialog target={{ name: 'a.pdf', src: '/api/files/2' }} onClose={() => {}} />)

    expect(await screen.findByText('previewFailed')).toBeTruthy()
    fireEvent.click(screen.getByText('retry'))
    expect(await screen.findByTestId('universal-preview')).toBeTruthy()
    expect(fetchRaw).toHaveBeenCalledTimes(2)
  })

  it('给了 load 时不再走 URL 取件', async () => {
    const load = vi.fn(async () => new Blob(['ide'], { type: 'text/plain' }))

    render(<FileViewerDialog target={{ name: 'main.ts', load }} onClose={() => {}} />)

    expect(await screen.findByTestId('universal-preview')).toBeTruthy()
    expect(load).toHaveBeenCalledTimes(1)
    expect(fetchRaw).not.toHaveBeenCalled()
  })

  it('文档类文件提供 AI 解读入口,并把原始字节交给 AI 面板', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['hello'], { type: 'text/plain' }))

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/9' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('aiAnalyze'))

    expect(await screen.findByText('aiTitle')).toBeTruthy()
    // 布局回归:查看器曾把 `max-h-[60vh]` 传给面板,真实浏览器里算出 max-height:0,
    // 面板只剩 2px 高(答案已在 DOM 里但看起来空白)。面板高度必须交给网格自然拉伸,
    // 只保底 min-h,不得再挂会塌成 0 的 max-h 约束。
    const panel = screen.getByLabelText('aiTitle')
    expect(panel.className).toContain('min-h-[360px]')
    expect(panel.className).not.toContain('max-h-[60vh]')
    await waitFor(() =>
      expect(fetchApi).toHaveBeenCalledWith(
        expect.stringContaining('/api/office/analyze?mode=summary'),
        expect.objectContaining({ method: 'POST' }),
      ),
    )
  })

  it('「在对话中继续」把当前字节排进主对话交接队列并关闭查看器', async () => {
    const onClose = vi.fn()
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['hello'], { type: 'text/plain' }))

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/10' }}
        onClose={onClose}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('aiContinueChat'))

    const pending = useFileHandoffStore.getState().pending
    expect(pending).toHaveLength(1)
    expect(pending[0]?.file.name).toBe('季度报告.docx')
    expect(pending[0]?.prompt).toBe('aiContinuePrompt')
    expect(onClose).toHaveBeenCalled()
  })

  it('HTML 交接主对话时改用 .txt 安全载体,避免上传白名单拒收', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['<html><body>报告正文</body></html>'], { type: 'text/html' }),
    )

    render(
      <FileViewerDialog
        target={{ name: '报告.html', src: '/api/files/html-report' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('aiContinueChat'))

    const pending = useFileHandoffStore.getState().pending
    expect(pending).toHaveLength(1)
    expect(pending[0]?.file.name).toBe('报告.html.txt')
    expect(pending[0]?.file.type).toBe('text/plain')
  })

  it('工作区编辑保存遇并发冲突自动重试并提示新版本', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi)
      .mockResolvedValueOnce({ success: true, data: { list: [] } })
      .mockResolvedValueOnce({ success: false, error: { code: 'CONFLICT', message: '版本冲突' } } as unknown as Awaited<ReturnType<typeof fetchApi>>)
      .mockResolvedValueOnce({ success: false, error: { code: 'CONFLICT', message: '版本冲突' } } as unknown as Awaited<ReturnType<typeof fetchApi>>)
      .mockResolvedValueOnce({ success: true, data: { version: { version: 7 } } })

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/workspace/files/f1/raw', fileId: 'f1' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    fireEvent.click(await screen.findByText('doc-edit-save'))

    await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(4), { timeout: 3000 })
    expect(vi.mocked(fetchApi).mock.calls[1]?.[0]).toBe('/api/workspace/files/f1/versions')
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('savedToWorkspace'))
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('未显式传版本号的入口进入编辑时自动捕获版本号并在冲突时提示', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi)
      .mockResolvedValueOnce({ success: true, data: { list: [{ version: 5 }, { version: 6 }] } })
      .mockResolvedValueOnce({
        success: false,
        status: 409,
        error: '他人已保存新版本，请先同步后再保存',
      })
    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/workspace/files/f3/raw', fileId: 'f3' }}
        onClose={() => {}}
      />,
    )
    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    const save = await screen.findByText('doc-edit-save')
    await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(1))
    fireEvent.click(save)
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('saveToWorkspaceConflict'))
    expect(fetchApi).toHaveBeenCalledTimes(2)
    const form = vi.mocked(fetchApi).mock.calls[1]?.[1]?.body as FormData
    expect(form.get('baseVersion')).toBe('6')
  })

  it('携带基线版本保存遇他人新版本时不再静默重试并保留本地稿', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValueOnce({
      success: false,
      status: 409,
      error: '他人已保存新版本，请先同步后再保存',
    })
    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/workspace/files/f1/raw', fileId: 'f1', version: 6 }}
        onClose={() => {}}
      />,
    )
    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    fireEvent.click(await screen.findByText('doc-edit-save'))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('saveToWorkspaceConflict'))
    expect(fetchApi).toHaveBeenCalledTimes(1)
    const form = vi.mocked(fetchApi).mock.calls[0]?.[1]?.body as FormData
    expect(form.get('baseVersion')).toBe('6')
  })

  it('工作区编辑保存连续失败保留本地稿并提示失败', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValue({
      success: false,
      error: { code: 'CONFLICT', message: '版本冲突' },
    } as unknown as Awaited<ReturnType<typeof fetchApi>>)

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/workspace/files/f2/raw', fileId: 'f2' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    fireEvent.click(await screen.findByText('doc-edit-save'))

    await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(4), { timeout: 3000 })
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('saveToWorkspaceFailed'), {
      timeout: 3000,
    })
    expect(screen.getByTestId('universal-preview')).toBeTruthy()
  })
  it('Office 文档预览不再自带占行工具条：标题栏接管「源码/预览」切换，并给预览传 chrome=none', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/docx-office-chrome' }}
        onClose={() => {}}
      />,
    )

    const preview = await screen.findByTestId('universal-preview')
    expect(preview.getAttribute('data-office-chrome')).toBe('none')
    expect(preview.getAttribute('data-office-view')).toBe('preview')
    fireEvent.click(screen.getByTestId('file-viewer-source-toggle'))
    await waitFor(() => expect(preview.getAttribute('data-office-view')).toBe('source'))
    fireEvent.click(screen.getByTestId('file-viewer-source-toggle'))
    await waitFor(() => expect(preview.getAttribute('data-office-view')).toBe('preview'))
  })

  it('工作区 DOCX 按文档设置的纸张尺寸呈现：保留 A4 宽高与页边距，白纸居中放在深色画布上', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.docx', src: '/api/files/docx-a4' }}
        onClose={() => {}}
      />,
    )

    const preview = await screen.findByTestId('universal-preview')
    const cls = preview.getAttribute('data-preview-class') ?? ''
    expect(cls).toContain('[&_section.docx]:!bg-white')
    expect(cls).toContain('[&_section.docx]:!rounded-md')
    expect(cls).toContain('[&_section.docx]:!shadow-elevation-xl')
    expect(cls).toContain('[&_section.docx]:!ring-line-inverse')
    expect(cls).toContain('[&_[data-testid=docx-body]]:!min-h-[calc(100dvh_-_102px)]')
    expect(cls).toContain('[&_[data-testid=docx-body]]:!justify-center')
    expect(cls).toContain('[&_[data-testid=docx-body]]:!pb-16')
    expect(cls).not.toContain('mx-auto')
    expect(cls).toContain('!overflow-visible')
    expect(cls).toContain('!bg-muted')
    expect(cls).not.toContain('[&_section]:!w-full')
    expect(cls).not.toContain('[&_section]:!min-h-0')
    expect(preview.getAttribute('data-docx-zoom')).toBe('1')
    expect(document.querySelector('[data-file-viewer-content]')?.className).toContain('p-0')
    expect(screen.getByTestId('docx-zoom-bar')).toBeTruthy()
    expect(screen.getByTestId('docx-zoom-bar').className).toContain('rounded-md')
    expect(screen.getByTestId('docx-zoom-bar').className).not.toContain('rounded-full')
  })

  it('工作区全屏按钮真实铺满窗口，Esc 先退出全屏而不关闭文件查看器', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    const onClose = vi.fn()
    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.docx', src: '/api/files/docx-fullscreen' }}
        onClose={onClose}
      />,
    )

    const dialog = await screen.findByTestId('desktop-file-workspace')
    await screen.findByTestId('universal-preview')
    expect(dialog.getAttribute('data-workspace-fullscreen')).toBeNull()
    fireEvent.click(screen.getByTestId('file-viewer-fullscreen'))
    await waitFor(() => expect(dialog.getAttribute('data-workspace-fullscreen')).toBe('1'))
    expect(dialog.style.zIndex).toBe('1200')
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(dialog.getAttribute('data-workspace-fullscreen')).toBeNull())
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByTestId('file-viewer-fullscreen'))
    await waitFor(() => expect(dialog.getAttribute('data-workspace-fullscreen')).toBe('1'))
    fireEvent.click(screen.getByTestId('file-viewer-fullscreen'))
    await waitFor(() => expect(dialog.getAttribute('data-workspace-fullscreen')).toBeNull())
  })

  it('工作区 DOCX 缩放条可拖动整体同比例缩放，并支持加减与点击百分比复位', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.docx', src: '/api/files/docx-zoom' }}
        onClose={() => {}}
      />,
    )

    const preview = await screen.findByTestId('universal-preview')
    const slider = screen.getByTestId('docx-zoom-slider')
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1.1'))
    fireEvent.click(screen.getByLabelText('zoomIn'))
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1.2'))
    fireEvent.click(screen.getByText('120%'))
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))

    // 拖动滑轨(200px 宽)：按下最左=40%，拖到中点=120%，松手保持
    Object.defineProperty(slider, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 0,
        top: 0,
        right: 200,
        bottom: 20,
        width: 200,
        height: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    })
    fireEvent.pointerDown(slider, { pointerId: 2, button: 2, clientX: 100 })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))
    fireEvent.pointerUp(slider, { pointerId: 2, button: 2, clientX: 100 })
    fireEvent.pointerDown(slider, { pointerId: 1, clientX: 0 })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('0.4'))
    fireEvent.pointerMove(slider, { pointerId: 1, clientX: 100 })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1.2'))
    fireEvent.pointerUp(slider, { pointerId: 1, clientX: 100 })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1.2'))
    fireEvent.keyDown(slider, { key: 'End' })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('2'))
    fireEvent.keyDown(slider, { key: 'Home' })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('0.4'))
    // 键盘快捷键：Ctrl/⌘ + 0 复位、Ctrl/⌘ + = 放大、Ctrl/⌘ + - 缩小
    fireEvent.keyDown(window, { key: '0', ctrlKey: true })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))
    fireEvent.keyDown(window, { key: '=', ctrlKey: true })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1.1'))
    fireEvent.keyDown(window, { key: '-', ctrlKey: true })
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))
  })

  it('工作区 DOCX 缩放条支持整页、适应宽度与实际大小快捷预设', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.docx', src: '/api/files/docx-zoom-preset' }}
        onClose={() => {}}
      />,
    )

    const preview = await screen.findByTestId('universal-preview')
    const page = document.querySelector('section.docx') as HTMLElement
    const host = page.parentElement as HTMLElement
    const content = document.querySelector('[data-file-viewer-content]') as HTMLElement
    host.style.width = '794px'
    Object.defineProperty(page, 'scrollWidth', { configurable: true, value: 794 })
    Object.defineProperty(page, 'scrollHeight', { configurable: true, value: 1123 })
    Object.defineProperty(content, 'clientWidth', { configurable: true, value: 818 })
    Object.defineProperty(content, 'clientHeight', { configurable: true, value: 614 })

    fireEvent.click(screen.getByTestId('docx-zoom-fit-page'))
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('0.46'))
    fireEvent.click(screen.getByTestId('docx-zoom-fit-width'))
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))
    fireEvent.click(screen.getByTestId('docx-zoom-actual-size'))
    await waitFor(() => expect(preview.getAttribute('data-docx-zoom')).toBe('1'))
    expect(
      computeDocxPresetZoom('actual', {
        naturalWidth: 794,
        naturalHeight: 1123,
        renderedWidth: 397,
        currentZoom: 1,
        availableWidth: 800,
        availableHeight: 500,
      }),
    ).toBe(2)
  })

  it('音频文件提供会议纪要入口，不走文档 AI 解读', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['audio'], { type: 'audio/mp4' }))

    render(
      <FileViewerDialog
        target={{ name: '周会录音.m4a', src: '/api/files/audio-1' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    expect(screen.getByTestId('file-viewer-minutes')).toBeTruthy()
    expect(screen.queryByLabelText('aiAnalyze')).toBeNull()
  })

  it('关闭时回调 onClose', async () => {
    const onClose = vi.fn()
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['x']))

    render(<FileViewerDialog target={{ name: 'x.txt', src: '/x' }} onClose={onClose} />)

    await waitFor(() => expect(screen.getByTestId('universal-preview')).toBeTruthy())
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('工作区预览里点「打印」打开打印弹窗时不会把查看器关掉', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }))
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })
    const onClose = vi.fn()

    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.pdf', src: '/api/files/print-1' }}
        onClose={onClose}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByTestId('file-viewer-print'))
    expect(await screen.findByTestId('office-print-dialog')).toBeTruthy()
    await waitFor(() => expect(onClose).not.toHaveBeenCalled())
  })

  it('xlsb 工作簿点「打印」也会打开表格打印弹窗（此前落空毫无反应）', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['xlsb'], { type: 'application/octet-stream' }))
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })

    render(
      <FileViewerDialog
        target={{ name: '财务报表.xlsb', src: '/api/files/xlsb-1' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByTestId('file-viewer-print'))
    expect(await screen.findByTestId('spreadsheet-print-dialog')).toBeTruthy()
  })

  it('编辑面板开着时点「打印」：先切回预览并等文档渲染就位，再开打印弹窗', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/docx-print-edit' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    expect(screen.getByTestId('docx-body')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('editDocument'))
    await waitFor(() => expect(screen.queryByTestId('docx-body')).toBeNull())

    fireEvent.click(screen.getByTestId('file-viewer-print'))
    expect(await screen.findByTestId('office-print-dialog')).toBeTruthy()
    expect(await screen.findByTestId('docx-body')).toBeTruthy()
  })

  it('编辑面板有未保存改稿时点「打印」：先自动保存改稿，再切回预览并开打印弹窗', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })
    docEditMock.dirty = true

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/docx-print-unsaved' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    await waitFor(() => expect(screen.queryByTestId('docx-body')).toBeNull())

    fireEvent.click(screen.getByTestId('file-viewer-print'))
    expect(await screen.findByTestId('office-print-dialog')).toBeTruthy()
    expect(docEditMock.saveCalls).toBe(1)
    expect(await screen.findByTestId('docx-body')).toBeTruthy()
  })

  it('编辑面板自动保存失败时：留在编辑面板、不打开打印弹窗，改稿不丢', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })
    docEditMock.dirty = true
    docEditMock.failSave = true

    render(
      <FileViewerDialog
        target={{ name: '季度报告.docx', src: '/api/files/docx-print-savefail' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editDocument'))
    await waitFor(() => expect(screen.queryByTestId('docx-body')).toBeNull())

    fireEvent.click(screen.getByTestId('file-viewer-print'))
    await waitFor(() => expect(docEditMock.saveCalls).toBe(1))
    expect(screen.queryByTestId('office-print-dialog')).toBeNull()
    // 仍在编辑面板（预览 DOM 未回来，说明没切走、未保存的改稿没被丢掉）
    expect(screen.queryByTestId('docx-body')).toBeNull()
    expect(screen.getByText('doc-edit-save')).toBeTruthy()
  })

  it('工作区预览里打开子弹窗（如 Word 审阅对比）抢焦点或点它里面的按钮，不会把查看器关掉', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    const onClose = vi.fn()

    render(
      <FileViewerDialog
        variant="workspace"
        target={{ name: '季度报告.docx', src: '/api/files/subdialog-1' }}
        onClose={onClose}
      />,
    )

    await screen.findByTestId('universal-preview')
    // 模拟从查看器内部打开的另一个 Radix 弹窗：Portal 到 body，role=dialog。
    const overlay = document.createElement('div')
    overlay.innerHTML = '<div role="dialog"><button type="button">确定</button></div>'
    document.body.appendChild(overlay)
    const button = overlay.querySelector('button') as HTMLButtonElement
    button.focus()
    button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(onClose).not.toHaveBeenCalled()
    overlay.remove()
  })

  it('表格编辑面板有未保存改稿时点「打印」：先自动保存，再用新字节打开表格打印弹窗', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['xlsx'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    vi.mocked(fetchApi).mockResolvedValue({
      success: true,
      data: { supported: false, printers: [] },
    })
    xlsxEditMock.dirty = true

    render(
      <FileViewerDialog
        target={{ name: '销售报表.xlsx', src: '/api/files/xlsx-print-unsaved' }}
        onClose={() => {}}
      />,
    )

    await screen.findByTestId('universal-preview')
    fireEvent.click(screen.getByLabelText('editSpreadsheet'))
    await screen.findByText('xlsx-edit-save')

    fireEvent.click(screen.getByTestId('file-viewer-print'))
    expect(await screen.findByTestId('spreadsheet-print-dialog')).toBeTruthy()
    expect(xlsxEditMock.saveCalls).toBe(1)
  })

  it('系统文件关联双击打开可编辑文档时直接进入编辑面板', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '双击打开.docx', src: '/api/files/docx-auto-edit' }}
        onClose={() => {}}
      />,
    )
    expect(await screen.findByText('doc-edit-save')).toBeTruthy()
  })

  it('系统文件关联双击打开表格时直接进入表格编辑面板', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['xlsx'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    )
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '双击打开.xlsx', src: '/api/files/xlsx-auto-edit' }}
        onClose={() => {}}
      />,
    )
    expect(await screen.findByText('xlsx-edit-save')).toBeTruthy()
  })

  it('系统文件关联双击打开不可编辑格式时仍停留在预览', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(new Blob(['doc'], { type: 'application/msword' }))
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '旧版文档.doc', src: '/api/files/doc-auto-edit' }}
        onClose={() => {}}
      />,
    )
    await screen.findByTestId('universal-preview')
    expect(screen.queryByText('doc-edit-save')).toBeNull()
    expect(screen.getByTestId('file-viewer-readonly-badge')).toBeTruthy()
  })

  it('系统文件关联双击打开的本地文件编辑保存后写回原文件', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    const saveLocal = vi.fn().mockResolvedValue(undefined)
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '本地文档.docx', src: '/api/files/local-save', saveLocal }}
        onClose={() => {}}
      />,
    )
    const saveButton = await screen.findByText('doc-edit-save')
    expect(saveButton.getAttribute('data-skip-download')).toBe('true')
    fireEvent.click(saveButton)
    await waitFor(() => expect(saveLocal).toHaveBeenCalledTimes(1))
    expect(saveLocal.mock.calls[0]![0]).toBeInstanceOf(Blob)
  })

  it('编辑面板有未保存修改时退出编辑先确认，取消后留在编辑面板', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    docEditMock.dirty = true
    confirmDialogMock.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '未保存确认.docx', src: '/api/files/doc-unsaved-guard' }}
        onClose={() => {}}
      />,
    )
    await screen.findByText('doc-edit-save')
    fireEvent.click(screen.getByLabelText('editDocument'))
    await waitFor(() => expect(confirmDialogMock).toHaveBeenCalledTimes(1))
    expect(screen.getByText('doc-edit-save')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('editDocument'))
    await waitFor(() => expect(confirmDialogMock).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.getByTestId('universal-preview')).toBeTruthy())
    expect(screen.queryByText('doc-edit-save')).toBeNull()
  })
  it('查看器弹层约束单列宽度，宽面板在窄视口不横向溢出', async () => {
    vi.mocked(fetchRaw).mockResolvedValue(
      new Blob(['docx'], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    )
    render(
      <FileViewerDialog
        autoEdit
        variant="workspace"
        target={{ name: '溢出约束.docx', src: '/api/files/docx-overflow-guard' }}
        onClose={() => {}}
      />,
    )
    await screen.findByText('doc-edit-save')
    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.className).toContain('grid-cols-[minmax(0,1fr)]')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
