// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const downloadBlobMock = vi.fn()
vi.mock('@/lib/download', () => ({
  downloadBlob: (...args: unknown[]) => downloadBlobMock(...args),
}))
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/components/common', () => ({
  toast: toastMock,
}))
vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    const localFallback: Record<string, string> = {
      'xlsxEdit.pivotSheetName': '透视表',
      'xlsxEdit.pivotTotal': '总计',
    }
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return localFallback[`${ns}.${key}`] ?? `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : (localFallback[`${ns}.${key}`] ?? `${ns}.${key}`)
  }
  const cache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  return {
    useTranslations: (ns: string) => {
      let cached = cache.get(ns)
      if (!cached) {
        cached = (key: string, values?: Record<string, unknown>) => {
          const tpl = lookup(ns, key)
          return values
            ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
            : tpl
        }
        ;(cached as unknown as { raw: (key: string) => string }).raw = (key: string) =>
          lookup(ns, key)
        cache.set(ns, cached)
      }
      return cached
    },
  }
})

import { XlsxEditPanel } from '../xlsx-edit-panel'


async function makeStaleFormulaWorkbook(): Promise<Uint8Array<ArrayBuffer>> {
  const zip = await JSZip.loadAsync(await makeValidationWorkbook())
  const sheetEntry = zip.file('xl/worksheets/sheet1.xml')
  if (!sheetEntry) throw new Error('sheet1 missing')
  const xml = await sheetEntry.async('string')
  const next = xml.replace(
    '<c r="B2"><v>100</v></c>',
    '<c r="B2"><f>10+20</f><v>999</v></c>',
  )
  if (next === xml) throw new Error('B2 cell anchor missing')
  zip.file('xl/worksheets/sheet1.xml', next)
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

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
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:C4"/><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>月份</t></is></c><c r="B1" t="inlineStr"><is><t>销量</t></is></c><c r="C1" t="inlineStr"><is><t>利润</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>一月</t></is></c><c r="B2"><v>100</v></c><c r="C2"><v>30</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>二月</t></is></c><c r="B3"><v>200</v></c><c r="C3"><v>50</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>三月</t></is></c><c r="B4"><v>150</v></c><c r="C4"><v>40</v></c></row></sheetData></worksheet>`,
  )
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

async function makeValidationWorkbook(): Promise<Uint8Array<ArrayBuffer>> {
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
    `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><dimension ref="A1:D4"/><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>月份</t></is></c><c r="B1" t="inlineStr"><is><t>销量</t></is></c><c r="C1" t="inlineStr"><is><t>利润</t></is></c><c r="D1" t="inlineStr"><is><t>日期</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>一月</t></is></c><c r="B2"><v>100</v></c><c r="C2"><v>30</v></c><c r="D2" t="inlineStr"><is><t>2024-05-01</t></is></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>二月</t></is></c><c r="B3"><v>200</v></c><c r="C3"><v>50</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>三月</t></is></c><c r="B4"><v>150</v></c><c r="C4"><v>40</v></c></row></sheetData><dataValidations count="3"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="A2:A4"><formula1>"是,否"</formula1></dataValidation><dataValidation type="whole" operator="between" allowBlank="1" showErrorMessage="1" sqref="B2:B4"><formula1>0</formula1><formula2>100</formula2></dataValidation><dataValidation type="date" operator="between" allowBlank="1" showErrorMessage="1" sqref="D2:D4"><formula1>2024-01-01</formula1><formula2>2024-12-31</formula2></dataValidation></dataValidations></worksheet>`,
  )
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

async function makeMultiSortWorkbook(): Promise<Uint8Array<ArrayBuffer>> {
  const zip = await JSZip.loadAsync(await makeWorkbook())
  const entry = zip.file('xl/worksheets/sheet1.xml')
  if (!entry) throw new Error('sheet1 missing')
  let xml = await entry.async('string')
  xml = xml.replace('<dimension ref="A1:C4"/>', '<dimension ref="A1:C5"/>')
  const cell = (ref: string, text: string): string =>
    `<c r="${ref}" t="inlineStr"><is><t>${text}</t></is></c>`
  const row = (n: number, cells: string): string => `<row r="${n}">${cells}</row>`
  const sheetData =
    '<sheetData>' +
    row(1, cell('A1', '组别') + cell('B1', '姓名') + '<c r="C1" t="inlineStr"><is><t>分数</t></is></c>') +
    row(2, cell('A2', '甲') + cell('B2', '张三') + '<c r="C2"><v>70</v></c>') +
    row(3, cell('A3', '乙') + cell('B3', '李四') + '<c r="C3"><v>80</v></c>') +
    row(4, cell('A4', '甲') + cell('B4', '王五') + '<c r="C4"><v>90</v></c>') +
    row(5, cell('A5', '甲') + cell('B5', '赵六') + '<c r="C5"><v>60</v></c>') +
    '</sheetData>'
  const next = xml.replace(/<sheetData>[\s\S]*?<\/sheetData>/, sheetData)
  if (next === xml) throw new Error('sheetData anchor missing')
  zip.file('xl/worksheets/sheet1.xml', next)
  return (await zip.generateAsync({ type: 'uint8array' })) as unknown as Uint8Array<ArrayBuffer>
}

afterEach(() => {
  cleanup()
  downloadBlobMock.mockReset()
  toastMock.success.mockReset()
  toastMock.error.mockReset()
  toastMock.warning.mockReset()
})

describe('XlsxEditPanel 图表插入', () => {
  it('数据透视表按选区汇总并生成可保存的新工作表', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-pivot-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    const preview = await screen.findByTestId('xlsx-edit-pivot-preview')
    expect(preview.textContent).toContain('120')
    fireEvent.click(screen.getByTestId('xlsx-edit-pivot-insert'))
    await waitFor(() => expect(screen.queryByTestId('xlsx-edit-pivot-panel')).toBeNull())
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const workbookXml = await zip.file('xl/workbook.xml')!.async('string')
    expect(workbookXml).toContain('透视表')
    const pivotSheet = await zip.file('xl/worksheets/sheet2.xml')!.async('string')
    expect(pivotSheet).toContain('总计')
    expect(pivotSheet).toContain('120')
    expect(pivotSheet).toContain('>30<')
  })

  it('原生透视表入口在保存时生成真实透视表对象', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-pivot-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    await screen.findByTestId('xlsx-edit-pivot-preview')
    fireEvent.click(screen.getByTestId('xlsx-edit-pivot-native-insert'))
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(zip.file('xl/pivotTables/pivotTable1.xml')).toBeTruthy()
    expect(zip.file('xl/pivotCache/pivotCacheDefinition1.xml')).toBeTruthy()
  })

  it('按选区插入单元格迷你图并在保存时写回 x14 扩展', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-sparkline-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    const cell = (ref: string): HTMLElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"]`) as HTMLElement
    fireEvent.mouseDown(cell('B2'))
    fireEvent.mouseEnter(cell('B4'))
    fireEvent.click(toggle)
    fireEvent.change(await screen.findByTestId('xlsx-edit-sparkline-target'), {
      target: { value: 'E2' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-sparkline-apply'))
    expect(await screen.findByTestId('xlsx-edit-sparkline')).toBeTruthy()
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    expect(sheetXml).toContain('x14:sparklineGroups')
    expect(sheetXml).toContain('B2:B4')
    expect(sheetXml).toContain('<xm:sqref>E2</xm:sqref>')
  })

  it('插入图表并在保存编辑稿时写回图表部件', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-chart-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    fireEvent.change(await screen.findByTestId('xlsx-edit-chart-title-input'), {
      target: { value: '季度销量' },
    })
    fireEvent.change(screen.getByTestId('xlsx-edit-chart-range-input'), {
      target: { value: 'A1:B4' },
    })
    fireEvent.change(screen.getByTestId('xlsx-edit-chart-anchor-input'), {
      target: { value: 'E2' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-chart-insert'))
    expect(await screen.findByTestId('xlsx-chart-preview')).toBeTruthy()
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('季度销量')
    expect(chartXml).toContain('&apos;销售表&apos;!$B$2:$B$4')
    expect(await zip.file('xl/drawings/drawing1.xml')!.async('string')).toContain(
      '<xdr:col>4</xdr:col>',
    )
  })

  it('选择环形图插入并在保存编辑稿时写入 doughnutChart 部件', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-chart-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    fireEvent.change(await screen.findByTestId('xlsx-edit-chart-type'), {
      target: { value: 'doughnut' },
    })
    fireEvent.change(screen.getByTestId('xlsx-edit-chart-title-input'), {
      target: { value: '销量占比' },
    })
    fireEvent.change(screen.getByTestId('xlsx-edit-chart-range-input'), {
      target: { value: 'A1:B4' },
    })
    fireEvent.click(screen.getByTestId('xlsx-edit-chart-insert'))
    expect(await screen.findByTestId('xlsx-chart-preview')).toBeTruthy()
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const chartXml = await zip.file('xl/charts/chart1.xml')!.async('string')
    expect(chartXml).toContain('<c:doughnutChart>')
    expect(chartXml).toContain('<c:holeSize val="50"/>')
  })

  it('Ctrl+S 快捷键触发保存编辑稿', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-pivot-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    fireEvent.click(await screen.findByTestId('xlsx-edit-pivot-insert'))
    await waitFor(() => expect(screen.queryByTestId('xlsx-edit-pivot-panel')).toBeNull())
    fireEvent.keyDown(screen.getByTestId('xlsx-edit-table'), { key: 's', ctrlKey: true })
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
  })

  it('交给查看器的保存句柄：初始未修改，插入透视表后 isDirty 为真，save() 真实写回并回调 onSaved', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const saved: { blob: Blob; name: string }[] = []
    const box: { handle: { isDirty: () => boolean; save: () => Promise<boolean> } | null } = {
      handle: null,
    }
    render(
      <XlsxEditPanel
        file={file}
        name="销售.xlsx"
        onClose={() => undefined}
        onSaved={(blob, name) => saved.push({ blob, name })}
        registerSaveHandle={(next) => {
          box.handle = next
        }}
      />,
    )
    const toggle = await screen.findByTestId('xlsx-edit-pivot-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    await waitFor(() => expect(box.handle?.isDirty()).toBe(false))
    fireEvent.click(toggle)
    fireEvent.click(await screen.findByTestId('xlsx-edit-pivot-insert'))
    await waitFor(() => expect(screen.queryByTestId('xlsx-edit-pivot-panel')).toBeNull())
    await waitFor(() => expect(box.handle?.isDirty()).toBe(true))
    const ok = await box.handle?.save()
    expect(ok).toBe(true)
    expect(saved).toHaveLength(1)
    const zip = await JSZip.loadAsync(await saved[0]!.blob.arrayBuffer())
    expect(await zip.file('xl/workbook.xml')!.async('string')).toContain('透视表')
  })

  it('查找面板自动聚焦输入框并支持 Esc 关闭', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    const toggle = await screen.findByTestId('xlsx-edit-find-toggle')
    await waitFor(() => expect((toggle as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(toggle)
    const input = await screen.findByTestId('xlsx-edit-find-input')
    await waitFor(() => expect(document.activeElement).toBe(input))
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByTestId('xlsx-edit-find-input')).toBeNull())
    fireEvent.keyDown(screen.getByTestId('xlsx-edit-table'), { key: 'f', ctrlKey: true })
    const reopened = await screen.findByTestId('xlsx-edit-find-input')
    await waitFor(() => expect(document.activeElement).toBe(reopened))
    ;(reopened as HTMLInputElement).blur()
    fireEvent.keyDown(reopened, { key: 'f', ctrlKey: true })
    await waitFor(() => expect(document.activeElement).toBe(reopened))
  })

  it('数据验证：列表与整数规则拦截不符合的录入并提示，合规值可写入', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement

    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!A2"]')!)
    // 列表规则单元格渲染为下拉选择：只能从规则选项里选
    const listSelect = await waitFor(() => {
      const el = document.querySelector('[data-cell-ref$="!A2"] select') as HTMLSelectElement | null
      expect(el).toBeTruthy()
      return el!
    })
    fireEvent.change(listSelect, { target: { value: '是' } })
    await waitFor(() =>
      expect(
        (document.querySelector('[data-cell-ref$="!A2"] select') as HTMLSelectElement).value,
      ).toBe('是'),
    )
    expect(toastMock.error).not.toHaveBeenCalled()

    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!B2"]')!)
    await waitFor(() => expect(cellInput('B2')).toBeTruthy())
    fireEvent.change(cellInput('B2'), { target: { value: 'abc' } })
    expect(toastMock.error).toHaveBeenCalledTimes(1)
    expect(cellInput('B2').value).toBe('100')
    fireEvent.change(cellInput('B2'), { target: { value: '80' } })
    expect(cellInput('B2').value).toBe('80')
  })

  it('数据验证：日期规则拦截区间外与不可解析录入并提示，合规日期可写入', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement

    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!D2"]')!)
    await waitFor(() => expect(cellInput('D2')).toBeTruthy())
    fireEvent.change(cellInput('D2'), { target: { value: '2023-12-31' } })
    expect(toastMock.error).toHaveBeenCalled()
    expect(cellInput('D2').value).toBe('2024-05-01')
    fireEvent.change(cellInput('D2'), { target: { value: '随便填' } })
    expect(cellInput('D2').value).toBe('2024-05-01')
    fireEvent.change(cellInput('D2'), { target: { value: '2024-06-10' } })
    expect(cellInput('D2').value).toBe('2024-06-10')
  })

  it('数据验证：列表规则的单元格改用下拉选择，选中选项即写入', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!A2"]')!)
    const select = await waitFor(() => {
      const el = document.querySelector('[data-cell-ref$="!A2"] select') as HTMLSelectElement | null
      expect(el).toBeTruthy()
      return el!
    })
    const optionTexts = Array.from(select.options).map((item) => item.textContent)
    expect(optionTexts).toEqual(['请选择', '是', '否'])
    fireEvent.change(select, { target: { value: '否' } })
    await waitFor(() =>
      expect(
        (document.querySelector('[data-cell-ref$="!A2"] select') as HTMLSelectElement).value,
      ).toBe('否'),
    )
    expect(toastMock.error).not.toHaveBeenCalled()
  })

  it('数据验证：警告级别对不合规录入只提示不拦截，录入照常写入', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement
    // 选中没有既有规则的 C2，打开数据验证面板，新增一条「警告」级别的整数规则（0~100）
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    fireEvent.click(screen.getByTestId('xlsx-edit-data-validation'))
    const styleSelect = (await screen.findByLabelText('错误级别')) as HTMLSelectElement
    fireEvent.change(styleSelect, { target: { value: 'warning' } })
    fireEvent.change(screen.getByLabelText('验证类型'), { target: { value: 'whole' } })
    const panelInputs = Array.from(
      screen.getByTestId('xlsx-edit-validation-panel').querySelectorAll('input'),
    ).filter((item) => (item as HTMLInputElement).type !== 'checkbox')
    fireEvent.change(panelInputs[0]!, { target: { value: '0' } })
    fireEvent.change(panelInputs[1]!, { target: { value: '100' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-validation-apply'))
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    await waitFor(() => expect(cellInput('C2')).toBeTruthy())
    fireEvent.change(cellInput('C2'), { target: { value: 'abc' } })
    expect(toastMock.warning).toHaveBeenCalled()
    expect(toastMock.error).not.toHaveBeenCalled()
    expect(cellInput('C2').value).toBe('abc')
  })

  it('数据验证：运算符可选「不等于」，等于阈值的录入被拦截、其它值可写入', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    fireEvent.click(screen.getByTestId('xlsx-edit-data-validation'))
    fireEvent.change(screen.getByLabelText('验证类型'), { target: { value: 'whole' } })
    const operatorSelect = screen.getByLabelText('比较方式') as HTMLSelectElement
    expect(Array.from(operatorSelect.options).map((item) => item.textContent)).toContain('不等于')
    fireEvent.change(operatorSelect, { target: { value: 'notEqual' } })
    const panelInputs = Array.from(
      screen.getByTestId('xlsx-edit-validation-panel').querySelectorAll('input'),
    ).filter((item) => (item as HTMLInputElement).type !== 'checkbox')
    fireEvent.change(panelInputs[0]!, { target: { value: '5' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-validation-apply'))
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    await waitFor(() => expect(cellInput('C2')).toBeTruthy())
    fireEvent.change(cellInput('C2'), { target: { value: '5' } })
    expect(toastMock.error).toHaveBeenCalled()
    expect(cellInput('C2').value).toBe('30')
    fireEvent.change(cellInput('C2'), { target: { value: '6' } })
    expect(cellInput('C2').value).toBe('6')
  })

  it('数据验证：取消勾选「允许留空」后清空单元格被拦截，勾选后可留空', async () => {
    const bytes = await makeValidationWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    fireEvent.click(screen.getByTestId('xlsx-edit-data-validation'))
    fireEvent.change(screen.getByLabelText('验证类型'), { target: { value: 'whole' } })
    fireEvent.click(screen.getByRole('checkbox'))
    const panelInputs = Array.from(
      screen.getByTestId('xlsx-edit-validation-panel').querySelectorAll('input'),
    ).filter((item) => (item as HTMLInputElement).type !== 'checkbox')
    fireEvent.change(panelInputs[0]!, { target: { value: '0' } })
    fireEvent.change(panelInputs[1]!, { target: { value: '100' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-validation-apply'))
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    await waitFor(() => expect(cellInput('C2')).toBeTruthy())
    fireEvent.change(cellInput('C2'), { target: { value: '' } })
    expect(toastMock.error).toHaveBeenCalled()
    expect(cellInput('C2').value).toBe('30')
    fireEvent.change(cellInput('C2'), { target: { value: '50' } })
    expect(cellInput('C2').value).toBe('50')
  })

  it('打开含公式的工作簿时按当前数据重算显示结果，不沿用文件里的过期缓存值', async () => {
    const bytes = await makeStaleFormulaWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-pivot-toggle')
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!A1"]')!)
    await waitFor(() => {
      const cell = document.querySelector('[data-cell-ref$="!B2"]')
      expect(cell).toBeTruthy()
      expect(cell!.textContent ?? '').toContain('30')
    })
    const cell = document.querySelector('[data-cell-ref$="!B2"]')
    expect(cell!.textContent ?? '').not.toContain('999')
  })


  it('多列排序按主列与次列依次生效并写回', async () => {
    const bytes = await makeMultiSortWorkbook()
    const file = new File([bytes], '多列排序.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="多列排序.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-table')
    const cellOf = (ref: string): HTMLElement => {
      const node = document.querySelector(`[data-cell-ref$="!${ref}"]`)
      if (!node) throw new Error(`cell ${ref} missing`)
      return node as HTMLElement
    }
    fireEvent.mouseDown(cellOf('A2'), { button: 0 })
    fireEvent.mouseEnter(cellOf('C5'))
    fireEvent.click(screen.getByTestId('xlsx-edit-multi-sort'))
    await screen.findByTestId('xlsx-edit-multi-sort-panel')
    fireEvent.change(screen.getByLabelText('主排序列'), { target: { value: '0' } })
    fireEvent.change(screen.getByLabelText('主排序列顺序'), { target: { value: 'asc' } })
    fireEvent.change(screen.getByLabelText('次排序列'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('次排序列顺序'), { target: { value: 'desc' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-multi-sort-apply'))
    await waitFor(() =>
      expect(screen.queryByTestId('xlsx-edit-multi-sort-panel')).toBeNull(),
    )
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const blob = downloadBlobMock.mock.calls[0]![0] as Blob
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const positions = ['王五', '张三', '赵六', '李四'].map((name) => xml.indexOf(name))
    expect(positions.every((value) => value >= 0)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })


  it('打印区域与重复标题行写回工作簿并在重新打开时读回', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-table')
    fireEvent.click(screen.getByTestId('xlsx-edit-print'))
    const rangeInput = (await screen.findByTestId('office-print-range')) as HTMLInputElement
    fireEvent.change(rangeInput, { target: { value: 'A1:C3' } })
    fireEvent.change(screen.getByTestId('office-print-repeat-header'), { target: { value: '1' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-save'))
    await waitFor(() => expect(downloadBlobMock).toHaveBeenCalled())
    const savedBlob = downloadBlobMock.mock.calls[0]![0] as Blob
    const savedZip = await JSZip.loadAsync(await savedBlob.arrayBuffer())
    const workbookXml = await savedZip.file('xl/workbook.xml')!.async('string')
    expect(workbookXml).toContain('_xlnm.Print_Area')
    expect(workbookXml).toContain('_xlnm.Print_Titles')
    expect(workbookXml).toContain("'销售表'!$A$1:$C$3")
    expect(workbookXml).toContain("'销售表'!$1:$1")
    cleanup()
    downloadBlobMock.mockReset()

    const reopened = new File([await savedBlob.arrayBuffer()], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={reopened} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-table')
    fireEvent.click(screen.getByTestId('xlsx-edit-print'))
    const reopenedRange = (await screen.findByTestId('office-print-range')) as HTMLInputElement
    await waitFor(() => expect(reopenedRange.value).toBe('A1:C3'))
    expect(
      (screen.getByTestId('office-print-repeat-header') as HTMLSelectElement).value,
    ).toBe('1')
  })


  it('数据验证：自定义公式验证规则按当前单元格求值，合规才可写入', async () => {
    const bytes = await makeWorkbook()
    const file = new File([bytes], '销售.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    render(<XlsxEditPanel file={file} name="销售.xlsx" onClose={() => undefined} />)
    await screen.findByTestId('xlsx-edit-table')
    const cellInput = (ref: string): HTMLInputElement =>
      document.querySelector(`[data-cell-ref$="!${ref}"] input`) as HTMLInputElement
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    fireEvent.click(screen.getByTestId('xlsx-edit-data-validation'))
    fireEvent.change(screen.getByLabelText('验证类型'), { target: { value: 'custom' } })
    expect(screen.queryByLabelText('比较方式')).toBeNull()
    const panelInputs = Array.from(
      screen.getByTestId('xlsx-edit-validation-panel').querySelectorAll('input'),
    ).filter((item) => (item as HTMLInputElement).type !== 'checkbox')
    fireEvent.change(panelInputs[0]!, { target: { value: '=C2>10' } })
    fireEvent.click(screen.getByTestId('xlsx-edit-validation-apply'))
    fireEvent.mouseDown(document.querySelector('[data-cell-ref$="!C2"]')!)
    await waitFor(() => expect(cellInput('C2')).toBeTruthy())
    fireEvent.change(cellInput('C2'), { target: { value: '5' } })
    expect(toastMock.error).toHaveBeenCalled()
    expect(cellInput('C2').value).toBe('30')
    fireEvent.change(cellInput('C2'), { target: { value: '20' } })
    expect(cellInput('C2').value).toBe('20')
  })

})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
