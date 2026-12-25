// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock, toastErrorMock, toastSuccessMock } = vi.hoisted(() => ({
  fetchApiMock: vi.fn(),
  toastErrorMock: vi.fn(),
  toastSuccessMock: vi.fn(),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, fetchApi: fetchApiMock }
})

vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}))

vi.mock('@/lib/download', () => ({ downloadBlob: vi.fn() }))

vi.mock('next-intl', async () => {
  const messages = (await import('../../../../../../packages/i18n/messages/web/zh-CN.json'))
    .default as { docEdit: Record<string, string> }
  const translator = (key: string, vars?: Record<string, unknown>): string =>
    (messages.docEdit[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) =>
      vars && name in vars ? String(vars[name]) : match,
    )
  return { useTranslations: () => translator }
})

vi.mock('@/components/editor/RichTextEditor', async () => {
  const React = await import('react')
  interface MockProps {
    value?: string
    onChange?: (html: string) => void
  }
  interface MockHandle {
    getHTML: () => string
    focus: () => void
    getTextSelection: () => { from: number; to: number; text: string } | null
    replaceTextRange: (from: number, to: number, expected: string, text: string) => boolean
  }
  return {
    RichTextEditor: React.forwardRef<MockHandle, MockProps>(
      function MockRichTextEditor(props, ref) {
        const value = props.value ?? ''
        const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
        React.useImperativeHandle(ref, () => ({
          getHTML: () => value,
          focus: () => textareaRef.current?.focus(),
          getTextSelection: () => {
            const el = textareaRef.current
            if (!el || el.selectionStart === el.selectionEnd) return null
            const text = value.slice(el.selectionStart, el.selectionEnd)
            return text.trim() ? { from: el.selectionStart, to: el.selectionEnd, text } : null
          },
          replaceTextRange: (from, to, expected, text) => {
            if (value.slice(from, to) !== expected) return false
            props.onChange?.(value.slice(0, from) + text + value.slice(to))
            return true
          },
        }))
        return React.createElement('textarea', {
          ref: textareaRef,
          value,
          'aria-label': '文档正文',
          onChange: (event: { target: { value: string } }) => props.onChange?.(event.target.value),
        })
      },
    ),
  }
})

import { DocEditPanel } from '../doc-edit-panel'
import { makeDocx } from '@/lib/__tests__/fixtures/make-docx'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function docxBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type: DOCX_MIME })
}

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
  toastErrorMock.mockReset()
  toastSuccessMock.mockReset()
})

describe('DocEditPanel 选区 AI 改写', () => {
  it('读取选中文字调用改写接口，确认后才替换正文', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { action: 'polish', content: '新方案更清晰。' },
    })
    const bytes = await makeDocx(['旧方案需要改写。'])
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="方案.docx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )

    const editor = (await screen.findByLabelText('文档正文')) as HTMLTextAreaElement
    fireEvent.change(editor, { target: { value: '旧方案其实还行' } })
    editor.focus()
    editor.setSelectionRange(0, 3)

    fireEvent.click(screen.getByTestId('doc-edit-ai-toggle'))
    fireEvent.click(screen.getByTestId('doc-edit-ai-polish'))

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchApiMock.mock.calls[0]!
    expect(url).toBe('/api/office/transform')
    expect(JSON.parse(String(init.body))).toEqual({ text: '旧方案', action: 'polish' })
    expect(await screen.findByTestId('doc-edit-ai-result')).toBeTruthy()
    expect(editor.value).toBe('旧方案其实还行')

    fireEvent.click(screen.getByTestId('doc-edit-ai-apply'))
    await waitFor(() => expect(editor.value).toBe('新方案更清晰。其实还行'))
    expect(toastSuccessMock).toHaveBeenCalledWith('已替换选中文字')
  })

  it('没有选区时提示先选中文字，不调用模型', async () => {
    const bytes = await makeDocx(['正文'])
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="方案.docx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )

    await screen.findByLabelText('文档正文')
    fireEvent.click(screen.getByTestId('doc-edit-ai-toggle'))
    fireEvent.click(screen.getByTestId('doc-edit-ai-shorten'))

    expect(fetchApiMock).not.toHaveBeenCalled()
    expect(toastErrorMock).toHaveBeenCalledWith('请先在正文中选中要处理的文字')
  })

  it('自定义要求为空时不发起请求，填写后带要求调用接口', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { action: 'custom', content: '两条要点' },
    })
    const bytes = await makeDocx(['正文'])
    render(
      <DocEditPanel
        file={docxBlob(bytes)}
        name="方案.docx"
        onClose={() => {}}
        onSaved={() => {}}
      />,
    )

    const editor = (await screen.findByLabelText('文档正文')) as HTMLTextAreaElement
    fireEvent.change(editor, { target: { value: '一段原文' } })
    editor.focus()
    editor.setSelectionRange(0, 4)
    fireEvent.click(screen.getByTestId('doc-edit-ai-toggle'))

    const customButton = screen.getByTestId('doc-edit-ai-custom') as HTMLButtonElement
    expect(customButton.disabled).toBe(true)
    fireEvent.change(screen.getByTestId('doc-edit-ai-instruction'), {
      target: { value: '改成两条要点' },
    })
    expect(customButton.disabled).toBe(false)
    fireEvent.click(customButton)

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    expect(JSON.parse(String(fetchApiMock.mock.calls[0]![1].body))).toEqual({
      text: '一段原文',
      action: 'custom',
      instruction: '改成两条要点',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
