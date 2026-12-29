// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  bitableResolvedText,
  buildBitableDashboard,
  queryBitableRecords,
  type BitableDoc,
} from '@ihui/shared/utils/bitable-model'

export interface ShareViewTable {
  name: string
  columns: string[]
  rows: string[][]
}

export interface ShareDashboardBlock {
  title: string
  chart: 'kpi' | 'bar' | 'pie' | 'text'
  value: number
  text?: string
  slices: Array<{ key: string; value: number }>
}

export interface ShareDashboard {
  name: string
  blocks: ShareDashboardBlock[]
}

const MAX_SHARE_VIEW_ROWS = 200

/**
 * 视图分享记录表：找到 viewId 所在数据表，按该视图的筛选/排序最多取 200 条记录，
 * 隐藏字段不展示，单元格文本走共享模型的解析文本（公式/查找引用等自动求值）。
 */
export function buildShareViewTable(doc: BitableDoc, viewId: string): ShareViewTable | undefined {
  for (const table of doc.tables) {
    const view = table.views.find((item) => item.id === viewId)
    if (!view || view.type === 'dashboard') continue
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

const DASHBOARD_DEFAULT_TITLES: Record<ShareDashboardBlock['chart'], string> = {
  kpi: '指标卡',
  bar: '条形图',
  pie: '饼图',
  text: '文本块',
}

/**
 * 仪表盘分享：按仪表盘视图的组件配置计算指标卡/条形/饼图/文本块摘要，
 * 复用共享模型 buildBitableDashboard 的统计口径。
 */
export function buildShareDashboard(doc: BitableDoc, viewId: string): ShareDashboard | undefined {
  for (const table of doc.tables) {
    const view = table.views.find((item) => item.id === viewId)
    if (!view || view.type !== 'dashboard') continue
    const results = buildBitableDashboard(table, table.records, view, doc)
    return {
      name: view.name || table.name,
      blocks: results.map(({ widget, value, slices }) => {
        const groupField = widget.groupBy
          ? table.fields.find((field) => field.id === widget.groupBy)
          : undefined
        const sliceLabel = (key: string): string => {
          if (groupField?.type === 'checkbox') return key === 'true' ? '已勾选' : '未勾选'
          return key || '未分组'
        }
        return {
          title: widget.title?.trim() || DASHBOARD_DEFAULT_TITLES[widget.chart],
          chart: widget.chart,
          value,
          ...(widget.chart === 'text' ? { text: widget.text ?? '' } : {}),
          slices:
            widget.chart === 'bar' || widget.chart === 'pie'
              ? slices.map((slice) => ({ key: sliceLabel(slice.key), value: slice.value }))
              : [],
        }
      }),
    }
  }
  return undefined
}
