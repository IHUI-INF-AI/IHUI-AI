// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  addBitableView,
  createBitableDoc,
  parseBitable,
  serializeBitable,
  updateBitableView,
} from '../bitable-model'

describe('多维表格表单封面', () => {
  it('表单配置可设置封面地址并在序列化往返后保留', () => {
    let doc = createBitableDoc('表单封面')
    const tableId = doc.tables[0]!.id
    doc = addBitableView(doc, tableId, 'form')
    const view = doc.tables[0]!.views.at(-1)!
    expect(view.type).toBe('form')
    expect(view.formConfig?.cover).toBeUndefined()

    doc = updateBitableView(doc, tableId, view.id, {
      formConfig: { ...view.formConfig!, cover: 'https://example.com/cover.png' },
    })
    const configured = doc.tables[0]!.views.find((item) => item.id === view.id)!
    expect(configured.formConfig?.cover).toBe('https://example.com/cover.png')

    const roundTrip = parseBitable(serializeBitable(doc))
    const persisted = roundTrip.tables[0]!.views.find((item) => item.id === view.id)!
    expect(persisted.formConfig?.cover).toBe('https://example.com/cover.png')
  })

  it('拒绝非 http(s)/相对路径的封面地址，并支持站内相对路径', () => {
    let doc = createBitableDoc('表单封面校验')
    const tableId = doc.tables[0]!.id
    doc = addBitableView(doc, tableId, 'form')
    const view = doc.tables[0]!.views.at(-1)!

    doc = updateBitableView(doc, tableId, view.id, {
      formConfig: { ...view.formConfig!, cover: 'javascript:alert(1)' },
    })
    let current = doc.tables[0]!.views.find((item) => item.id === view.id)!
    expect(current.formConfig?.cover).toBeUndefined()

    doc = updateBitableView(doc, tableId, view.id, {
      formConfig: { ...current.formConfig!, cover: '/images/form-cover.png' },
    })
    current = doc.tables[0]!.views.find((item) => item.id === view.id)!
    expect(current.formConfig?.cover).toBe('/images/form-cover.png')
  })
})
