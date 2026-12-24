// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildImagePrintHtml,
  docxPrintSections,
  formatPageNumberLabel,
  mapPrintSectionsToCanvas,
  paperSizeMm,
  parsePrintPageRange,
  selectPrintPages,
  slideHandoutGrid,
  slideNotesPageLayout,
} from '../print-pages'
import { preferredPrinterName, type LocalPrinter } from '../office-print'

function printer(partial: Partial<LocalPrinter> & { name: string }): LocalPrinter {
  return {
    driver: partial.name,
    port: 'USB001',
    status: '3',
    statusLabel: '空闲',
    isDefault: false,
    isValid: true,
    isVirtual: false,
    workOffline: false,
    canDuplex: false,
    paperSizes: ['A4'],
    ...partial,
  }
}

describe('办公打印基础能力', () => {
  it('纸张尺寸随方向转换', () => {
    expect(paperSizeMm('A4', 'portrait')).toEqual({ widthMm: 210, heightMm: 297 })
    expect(paperSizeMm('A4', 'landscape')).toEqual({ widthMm: 297, heightMm: 210 })
    expect(paperSizeMm('A3', 'landscape')).toEqual({ widthMm: 420, heightMm: 297 })
  })

  it('默认打印机优先，其次实体打印机，跳过离线与虚拟设备', () => {
    const list = [
      printer({ name: 'Microsoft Print to PDF', isVirtual: true, isDefault: true }),
      printer({ name: 'EPSON L3250 Series', workOffline: true }),
      printer({ name: 'Lenovo LJ3303DN LJ3803DN Series' }),
    ]
    expect(preferredPrinterName(list)).toBe('Lenovo LJ3303DN LJ3803DN Series')
    expect(preferredPrinterName(list, 'Microsoft Print to PDF')).toBe(
      'Lenovo LJ3303DN LJ3803DN Series',
    )
  })

  it('记住的可用打印机优先于系统默认', () => {
    const list = [
      printer({ name: 'Lenovo LJ3303DN LJ3803DN Series', isDefault: true }),
      printer({ name: 'EPSON L3250 Series' }),
    ]
    expect(preferredPrinterName(list, 'EPSON L3250 Series')).toBe('EPSON L3250 Series')
  })

  it('系统打印窗口兜底稿按页拆分并转义标题', () => {
    const html = buildImagePrintHtml(
      [
        { dataUrl: 'data:image/jpeg;base64,aaa', width: 100, height: 140 },
        { dataUrl: 'data:image/jpeg;base64,bbb', width: 100, height: 140 },
      ],
      'A4',
      'landscape',
      '预算<2026>',
    )
    expect(html).toContain('@page{size:A4 landscape;margin:10mm;}')
    expect(html).toContain('预算&lt;2026&gt;')
    expect(html).toContain('src="data:image/jpeg;base64,aaa"')
    expect(html).toContain('page-break-after:always;')
    expect(html.match(/section class="print-page"/g)).toHaveLength(2)
  })

  it('打印页码支持四种显示文案与不显示', () => {
    expect(formatPageNumberLabel('none', 2, 5)).toBe('')
    expect(formatPageNumberLabel('page', 2, 5)).toBe('第 2 页')
    expect(formatPageNumberLabel('page-total', 2, 5)).toBe('第 2 页 / 共 5 页')
    expect(formatPageNumberLabel('slash-total', 2, 5)).toBe('2 / 5')
  })

  it('页码范围支持单页、区间、多段与中文逗号，并拒绝非法输入', () => {
    expect(parsePrintPageRange('1-3, 5', 8)).toEqual([1, 2, 3, 5])
    expect(parsePrintPageRange('7，2-4，4', 8)).toEqual([2, 3, 4, 7])
    expect(() => parsePrintPageRange('', 5)).toThrow('请输入要打印的页码范围')
    expect(() => parsePrintPageRange('0-2', 5)).toThrow('页码需要从 1 开始')
    expect(() => parsePrintPageRange('3-1', 5)).toThrow('起始页不能大于结束页')
    expect(() => parsePrintPageRange('1-9', 5)).toThrow('超出总页数')
    expect(() => parsePrintPageRange('1;3', 5)).toThrow('页码格式不正确')
  })

  it('Word 打印按独立页面区域分页并映射到截图坐标', () => {
    const host = document.createElement('div')
    const page = (top: number, height: number): HTMLElement => {
      const section = document.createElement('section')
      section.className = 'docx'
      section.getBoundingClientRect = () =>
        ({
          top,
          left: 0,
          right: 800,
          bottom: top + height,
          width: 800,
          height,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }) as DOMRect
      host.appendChild(section)
      return section
    }
    host.getBoundingClientRect = () =>
      ({
        top: 0,
        left: 0,
        right: 800,
        bottom: 2300,
        width: 800,
        height: 2300,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect
    Object.defineProperty(host, 'scrollTop', { value: 0, writable: true })
    page(24, 1100)
    page(1154, 1100)
    const sections = docxPrintSections(host)
    expect(sections).toEqual([
      { top: 24, bottom: 1124 },
      { top: 1154, bottom: 2254 },
    ])
    expect(mapPrintSectionsToCanvas(sections, 2300, 3680)).toEqual([
      { top: 38, bottom: 1799 },
      { top: 1846, bottom: 3607 },
    ])
    host.innerHTML = ''
    page(0, 1100)
    expect(docxPrintSections(host)).toEqual([])
  })

  it('按页码筛选打印页面时保持升序并自动去重', () => {
    const pages = [1, 2, 3, 4].map((value) => ({
      dataUrl: `data:image/jpeg;base64,page${value}`,
      width: 100,
      height: 140,
    }))
    expect(selectPrintPages(pages, [3, 1, 3]).map((page) => page.dataUrl)).toEqual([
      'data:image/jpeg;base64,page1',
      'data:image/jpeg;base64,page3',
    ])
    expect(selectPrintPages(pages, [9])).toEqual([])
  })

  it('演讲备注页按纸张方向计算页面画布尺寸与页边距', () => {
    const landscape = slideNotesPageLayout('A4', 'landscape')
    expect(landscape.width).toBe(1400)
    expect(landscape.height).toBe(990)
    expect(landscape.margin).toBe(Math.round(1400 * 0.04))
    const portrait = slideNotesPageLayout('A4', 'portrait')
    expect(portrait.width).toBe(1400)
    expect(portrait.height).toBe(1980)
    expect(portrait.height).toBeGreaterThan(portrait.width)
    expect(landscape.height).toBeLessThan(landscape.width)
  })

  it('讲义打印按每页张数排布网格', () => {
    expect(slideHandoutGrid(2)).toEqual({ columns: 1, rows: 2 })
    expect(slideHandoutGrid(4)).toEqual({ columns: 2, rows: 2 })
    expect(slideHandoutGrid(6)).toEqual({ columns: 2, rows: 3 })
    for (const slots of [2, 4, 6] as const) {
      const grid = slideHandoutGrid(slots)
      expect(grid.columns * grid.rows).toBe(slots)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
