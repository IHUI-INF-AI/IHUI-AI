// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  bitableResolvedText,
  queryBitableRecords,
  type BitableDoc,
} from '@ihui/shared/utils/bitable-model'

export interface ShareViewTable {
  name: string
  columns: string[]
  rows: string[][]
}

const MAX_SHARE_VIEW_ROWS = 200

/**
 * 视图分享记录表：找到 viewId 所在数据表，按该视图的筛选/排序最多取 200 条记录，
 * 隐藏字段不展示，单元格文本走共享模型的解析文本（公式/查找引用等自动求值）。
 */
export function buildShareViewTable(doc: BitableDoc, viewId: string): ShareViewTable | undefined {
  for (const table of doc.tables) {
    const view = table.views.find((item) => item.id === viewId)
    if (!view) continue
    const hidden = new Set(view.hiddenFieldIds ?? [])
    const visibleFields = table.fields.filter((field) => !hidden.has(field.id))
    const records = queryBitableRecords(table, view, '', doc).slice(0, MAX_SHARE_VIEW_ROWS)
    return {
      name: view.name || table.name,
      columns: visibleFields.map((field) => field.name),
      rows: records.map((record) =>
        visibleFields.map((field) => bitableResolvedText(table, field, record, doc)),
      ),
    }
  }
  return undefined
}
