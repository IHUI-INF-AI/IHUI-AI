import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as XLSX from 'xlsx'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/download', () => ({
  downloadBlob: vi.fn(),
}))
vi.mock('@/components/common', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur) cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`)) : tpl
    },
  }
})

import { XlsxEditPanel } from '../xlsx-edit-panel'

function makeLargeWorkbook(): File {
  const rows: (string | number)[][] = []
  for (let r = 1; r <= 120; r += 1) {
    const row: (string | number)[] = []
    for (let c = 0; c < 20; c += 1) row.push(r * 100 + c)
    rows.push(row)
  }
  const sheet = XLSX.utils.aoa_to_sheet(rows)
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, '大表')
  const bytes = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new File([bytes], '大表.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

describe('XlsxEditPanel 大表虚拟滚动', () => {
  const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')

  afterEach(() => {
    cleanup()
    if (originalWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalWidth)
    if (originalHeight) Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalHeight)
  })

  function mockGridViewport(width: number, height: number): void {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('role') === 'grid' ? width : 0
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('role') === 'grid' ? height : 0
      },
    })
  }

  it('120×20 大表首屏只渲染视口窗口内的单元格，滚动后窗口跟随到底部且占位仍在', async () => {
    mockGridViewport(560, 360)
    render(<XlsxEditPanel file={makeLargeWorkbook()} name="大表.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-table')
    await waitFor(() =>
      expect(screen.queryAllByTestId('xlsx-edit-row-spacer').length).toBeGreaterThan(0),
    )
    const initialCells = screen.getAllByTestId('xlsx-edit-cell')
    expect(initialCells.length).toBeGreaterThan(0)
    expect(initialCells.length).toBeLessThan(260)
    expect(document.querySelector('[data-cell-ref$="!A120"]')).toBeNull()

    const grid = screen.getByRole('grid')
    Object.defineProperty(grid, 'scrollTop', {
      value: 120 * 32 + 28,
      writable: true,
      configurable: true,
    })
    fireEvent.scroll(grid)
    await waitFor(() => expect(document.querySelector('[data-cell-ref$="!A120"]')).not.toBeNull())
    expect(screen.getAllByTestId('xlsx-edit-cell').length).toBeLessThan(260)
  })
})
