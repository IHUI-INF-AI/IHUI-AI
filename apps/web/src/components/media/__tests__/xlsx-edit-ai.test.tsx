// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​‌​​​​‍‍‌​‌‌​‌‌‌‍‍‍​‌​​‌‌‌​‍​‌‌‌​‌​‌​‌‍​​‌​‌‌​‌‍‍‌​‌​​‌‌​​​​​‌‍‍‌​‌‌​‌‌‌‍​‌‌​‌‌​‍‍‌​‌‌​‌‌‌‍​​‌​‌‌​‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌‌​‌‌‌‌​‌‍​‌⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock, toastErrorMock, toastSuccessMock, downloadBlobMock } = vi.hoisted(() => ({
  fetchApiMock: vi.fn(),
  toastErrorMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  downloadBlobMock: vi.fn(),
}))

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return { ...actual, fetchApi: fetchApiMock }
})
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
vi.mock('@/components/common', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}))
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

import { XlsxEditPanel } from '../xlsx-edit-panel'

async function makeWorkbook(): Promise<Uint8Array<ArrayBuffer>> {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  )
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="销售表" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  )
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  )
  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:C4"/><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>月份</t></is></c><c r="B1" t="inlineStr"><is><t>销量</t></is></c><c r="C1" t="inlineStr"><is><t>利润</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>一月</t></is></c><c r="B2"><v>100</v></c><c r="C2"><v>30</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>二月</t></is></c><c r="B3"><v>200</v></c><c r="C3"><v>50</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>三月</t></is></c><c r="B4"><v>150</v></c><c r="C4"><v>40</v></c></row></sheetData></worksheet>`,
  )
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function cellByName(container: HTMLElement, suffix: string): HTMLElement {
  const el = container.querySelector(`[data-cell-ref$="!${suffix}"]`)
  if (!el) throw new Error(`cell ${suffix} not found`)
  return el as HTMLElement
}

async function renderPanel() {
  const bytes = await makeWorkbook()
  const file = new File([bytes], '销售.xlsx', { type: XLSX_MIME })
  const rendered = render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
  await screen.findAllByTestId('xlsx-edit-cell')
  return rendered
}

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
  toastErrorMock.mockReset()
  toastSuccessMock.mockReset()
  downloadBlobMock.mockReset()
})

describe('XlsxEditPanel AI 公式', () => {
  it('选单元格描述要求生成公式，确认后写入当前单元格', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        formula: '=IFERROR(C2/B2,0)',
        explanation: '用利润除以销量计算单件利润',
        cellRef: 'C2',
        rangeRef: 'C2',
      },
    })
    const { container } = await renderPanel()
    fireEvent.mouseDown(cellByName(container, 'C2'), { button: 0 })
    const formulaInput = (await screen.findByTestId('xlsx-edit-formula-input')) as HTMLInputElement
    await waitFor(() => expect(formulaInput.value).toBe('30'))

    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-toggle'))
    expect(await screen.findByTestId('xlsx-edit-ai-formula-panel')).toBeTruthy()
    fireEvent.change(screen.getByTestId('xlsx-edit-ai-formula-input'), {
      target: { value: '按利润除以销量计算单件利润' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-run'))

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchApiMock.mock.calls[0]!
    expect(url).toBe('/api/office/formula')
    const body = JSON.parse(String(init.body)) as {
      instruction: string
      sheetName: string
      cellRef: string
      rangeRef: string
      headers: string[]
      sampleRows: string[][]
    }
    expect(body.instruction).toBe('按利润除以销量计算单件利润')
    expect(body.sheetName).toBe('销售表')
    expect(body.cellRef).toBe('C2')
    expect(body.rangeRef).toBe('C2')
    expect(body.headers.slice(0, 3)).toEqual(['月份', '销量', '利润'])
    expect(body.sampleRows[0]?.slice(0, 3)).toEqual(['一月', '100', '30'])

    expect((await screen.findByTestId('xlsx-edit-ai-formula-code')).textContent).toContain(
      '=IFERROR(C2/B2,0)',
    )
    expect(formulaInput.value).toBe('30')
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-apply'))
    await waitFor(() => expect(formulaInput.value).toBe('=IFERROR(C2/B2,0)'))
    expect(toastSuccessMock).toHaveBeenCalledWith('已应用公式，保存编辑稿后生效。')
    expect(screen.queryByTestId('xlsx-edit-ai-formula-panel')).toBeNull()
  })

  it('选中区域时按相对引用逐格填充，公式未确认前不改动单元格', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        formula: '=C2/B2',
        explanation: '单件利润',
        cellRef: 'C2',
        rangeRef: 'C2:C3',
      },
    })
    const { container } = await renderPanel()
    fireEvent.mouseDown(cellByName(container, 'C2'), { button: 0 })
    fireEvent.mouseDown(cellByName(container, 'C3'), { button: 0, shiftKey: true })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-toggle'))
    fireEvent.change(screen.getByTestId('xlsx-edit-ai-formula-input'), {
      target: { value: '计算单件利润' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-run'))

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse(String(fetchApiMock.mock.calls[0]![1].body)) as {
      cellRef: string
      rangeRef: string
    }
    expect(body.cellRef).toBe('C2')
    expect(body.rangeRef).toBe('C2:C3')
    expect((await screen.findByTestId('xlsx-edit-ai-formula-code')).textContent).toContain('=C2/B2')
    expect(screen.getByText(/将填充 2 个单元格/)).toBeTruthy()

    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-apply'))
    await waitFor(() =>
      expect(toastSuccessMock).toHaveBeenCalledWith('已应用公式，保存编辑稿后生效。'),
    )
    expect(screen.queryByTestId('xlsx-edit-ai-formula-panel')).toBeNull()
    fireEvent.mouseDown(cellByName(container, 'C3'), { button: 0 })
    const formulaInput = (await screen.findByTestId('xlsx-edit-formula-input')) as HTMLInputElement
    await waitFor(() => expect(formulaInput.value).toBe('=C3/B3'))
  })

  it('生成后选区变化时拒绝写入并提示重新生成', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { formula: '=C2/B2', explanation: '单件利润', cellRef: 'C2', rangeRef: 'C2' },
    })
    const { container } = await renderPanel()
    fireEvent.mouseDown(cellByName(container, 'C2'), { button: 0 })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-toggle'))
    fireEvent.change(screen.getByTestId('xlsx-edit-ai-formula-input'), {
      target: { value: '计算单件利润' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-run'))
    await screen.findByTestId('xlsx-edit-ai-formula-code')

    fireEvent.mouseDown(cellByName(container, 'C3'), { button: 0 })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-apply'))
    await waitFor(() =>
      expect(toastErrorMock).toHaveBeenCalledWith('选区已变化，请重新生成公式后再应用。'),
    )
    const formulaInput = screen.getByTestId('xlsx-edit-formula-input') as HTMLInputElement
    expect(formulaInput.value).toBe('50')
  })
})

describe('XlsxEditPanel AI 分析', () => {
  it('读取当前工作表样本并展示总体结论、关键发现与建议', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        analysis: {
          title: '季度销售回顾',
          overview: '销量逐月上升，三月利润率偏低。',
          findings: ['二月销量最高（200）', '三月利润率约 26.7%'],
          suggestions: ['复盘三月成本结构', '延续二月的促销方式'],
        },
      },
    })
    await renderPanel()
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-toggle'))
    expect(await screen.findByTestId('xlsx-edit-ai-insights-panel')).toBeTruthy()

    fireEvent.change(screen.getByTestId('xlsx-edit-ai-insights-question'), {
      target: { value: '哪个月销量最高？' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-run'))

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchApiMock.mock.calls[0]!
    expect(url).toBe('/api/office/sheet-insights')
    const body = JSON.parse(String(init.body)) as {
      sheetName: string
      question?: string
      headers: string[]
      sampleRows: string[][]
    }
    expect(body.sheetName).toBe('销售表')
    expect(body.question).toBe('哪个月销量最高？')
    expect(body.headers).toEqual(['月份', '销量', '利润'])
    expect(body.sampleRows).toEqual([
      ['一月', '100', '30'],
      ['二月', '200', '50'],
      ['三月', '150', '40'],
    ])

    expect((await screen.findByTestId('xlsx-edit-ai-insights-title')).textContent).toContain(
      '季度销售回顾',
    )
    expect(screen.getByTestId('xlsx-edit-ai-insights-overview').textContent).toContain(
      '三月利润率偏低',
    )
    expect(screen.getByTestId('xlsx-edit-ai-insights-findings').textContent).toContain(
      '二月销量最高（200）',
    )
    expect(screen.getByTestId('xlsx-edit-ai-insights-suggestions').textContent).toContain(
      '复盘三月成本结构',
    )
    expect(toastSuccessMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-close'))
    expect(screen.queryByTestId('xlsx-edit-ai-insights-panel')).toBeNull()
  })

  it('不填问题也可以直接分析，失败时给出提示且不崩溃', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI 没有返回可用的表格分析，请重试',
      status: 502,
    })
    await renderPanel()
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-toggle'))
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-run'))

    await waitFor(() => expect(fetchApiMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse(String(fetchApiMock.mock.calls[0]![1].body)) as { question?: string }
    expect(body.question).toBeUndefined()
    expect((await screen.findByTestId('xlsx-edit-ai-insights-error')).textContent).toContain(
      'AI 没有返回可用的表格分析，请重试',
    )
    expect(screen.queryByTestId('xlsx-edit-ai-insights-result')).toBeNull()
  })

  it('与 AI 公式面板互斥显示，避免同时占满表格区域', async () => {
    const { container } = await renderPanel()
    fireEvent.mouseDown(cellByName(container, 'C2'), { button: 0 })
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-formula-toggle'))
    expect(await screen.findByTestId('xlsx-edit-ai-formula-panel')).toBeTruthy()
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-toggle'))
    expect(await screen.findByTestId('xlsx-edit-ai-insights-panel')).toBeTruthy()
    expect(screen.queryByTestId('xlsx-edit-ai-formula-panel')).toBeNull()
  })
})

describe('SheetAiInsightsPanel 空数据', () => {
  it('工作表没有样本行时直接提示，不调用接口', async () => {
    const { SheetAiInsightsPanel } = await import('../sheet-ai-insights-panel')
    render(
      <SheetAiInsightsPanel
        sheetKey="s1"
        sheetName="空表"
        getPayload={() => ({ sheetName: '空表', headers: ['月份'], sampleRows: [] })}
        onClose={() => undefined}
      />,
    )
    fireEvent.click(screen.getByTestId('xlsx-edit-ai-insights-run'))
    expect((await screen.findByTestId('xlsx-edit-ai-insights-error')).textContent).toContain(
      '当前工作表还没有可分析的数据',
    )
    expect(fetchApiMock).not.toHaveBeenCalled()
  })
})
