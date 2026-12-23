// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { buildImagePrintHtml, paperSizeMm } from '../print-pages'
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
