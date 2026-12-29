// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableView,
  buildBitableDashboard,
  createBitableDashboardWidget,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableView,
} from '../bitable-model'

describe('多维表格仪表盘文本块', () => {
  it('新建文本块组件、可改文本、序列化往返并在仪表盘结果中返回', () => {
    let doc = createBitableDoc('仪表盘文本')
    const tableId = doc.tables[0]!.id
    doc = addBitableView(doc, tableId, 'dashboard')
    const view = doc.tables[0]!.views.at(-1)!
    expect(view.type).toBe('dashboard')

    const textWidget = createBitableDashboardWidget(doc.tables[0]!.fields, 'text')
    expect(textWidget.chart).toBe('text')
    expect(textWidget.text).toBe('')

    doc = updateBitableView(doc, tableId, view.id, {
      dashboardWidgets: [{ ...textWidget, text: '本周重点：完成华东区交付' }],
    })
    const roundTrip = parseBitable(serializeBitable(doc))
    const table = roundTrip.tables[0]!
    const dashboard = table.views.find((item) => item.id === view.id)!
    expect(dashboard.dashboardWidgets).toHaveLength(1)
    expect(dashboard.dashboardWidgets![0]!.chart).toBe('text')
    expect(dashboard.dashboardWidgets![0]!.text).toBe('本周重点：完成华东区交付')

    const built = buildBitableDashboard(table, table.records, dashboard, roundTrip)
    expect(built).toHaveLength(1)
    expect(built[0]!.widget.chart).toBe('text')
    expect(built[0]!.value).toBe(0)
    expect(built[0]!.slices).toEqual([])
  })

  it('文本块超长截断到 2000 字，且不会因缺分组字段降级为指标卡', () => {
    let doc = createBitableDoc('文本上限')
    const tableId = doc.tables[0]!.id
    doc = addBitableView(doc, tableId, 'dashboard')
    const view = doc.tables[0]!.views.at(-1)!
    doc = updateBitableView(doc, tableId, view.id, {
      dashboardWidgets: [
        { id: 'w-text', chart: 'text', aggregation: 'count', text: '长'.repeat(2500) },
      ],
    })
    const roundTrip = parseBitable(serializeBitable(doc))
    const dashboard = roundTrip.tables[0]!.views.find((item) => item.id === view.id)!
    expect(dashboard.dashboardWidgets![0]!.chart).toBe('text')
    expect(dashboard.dashboardWidgets![0]!.text!.length).toBe(2000)
  })
})
