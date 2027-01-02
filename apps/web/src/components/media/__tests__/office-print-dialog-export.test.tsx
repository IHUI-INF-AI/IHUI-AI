import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/components/common', () => ({ toast: toastMock }))
vi.mock('@/lib/office-print', () => ({
  fetchLocalPrinters: vi.fn().mockResolvedValue({ supported: false, printers: [] }),
  preferredPrinterName: vi.fn(() => ''),
  readRememberedPrinter: vi.fn(() => ''),
  rememberPrinter: vi.fn(),
  submitLocalPrintJob: vi.fn(),
}))
vi.mock('@/lib/print-pages', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/print-pages')>()
  return {
    ...actual,
    renderDocxElementToPageImages: vi.fn().mockResolvedValue({
      pages: [
        { dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', width: 800, height: 600 },
        { dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', width: 800, height: 600 },
      ],
      suggestedOrientation: 'portrait',
    }),
  }
})
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    },
  }
})

import { OfficePrintDialog } from '../office-print-dialog'

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
  toastMock.success.mockReset()
  toastMock.error.mockReset()
})

describe('OfficePrintDialog 导出 PDF', () => {
  it('把打印页渲染结果合成为 PDF 下载', async () => {
    const body = document.createElement('div')
    body.setAttribute('data-testid', 'docx-body')
    document.body.appendChild(body)
    try {
      render(
        <OfficePrintDialog
          open
          onClose={() => undefined}
          source={{ kind: 'docx', fileName: '合同.docx', blob: new Blob(['docx']) }}
        />,
      )
      const button = await screen.findByTestId('office-print-export-pdf')
      await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
      fireEvent.click(button)
      await waitFor(() => expect(downloadBlobMock).toHaveBeenCalledTimes(1))
      expect(downloadBlobMock.mock.calls[0]![1]).toBe('合同.pdf')
      const blob = downloadBlobMock.mock.calls[0]![0] as Blob
      expect(blob.type).toBe('application/pdf')
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const text = new TextDecoder('latin1').decode(bytes)
      expect(text.startsWith('%PDF-1.4')).toBe(true)
      expect(text).toContain('/Count 2')
      expect(text).toContain('/Filter /DCTDecode')
      expect(toastMock.success).toHaveBeenCalled()
    } finally {
      body.remove()
    }
  })
})
