// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 表格编辑面板大表虚拟滚动窗口计算（2027-01-02）。
 * 纯函数、无 React / DOM 依赖：按滚动位置与视口尺寸计算需要渲染的行列窗口，
 * 用上下/左右占位保持滚动条总高度（宽度），冻结行列与选区/编辑态单元格始终保留。
 */
export interface XlsxGridAxisItem {
  readonly index: number
  readonly size: number
}

export interface XlsxGridWindowInput {
  readonly rows: readonly XlsxGridAxisItem[]
  readonly cols: readonly XlsxGridAxisItem[]
  readonly viewportWidth: number
  readonly viewportHeight: number
  readonly scrollTop: number
  readonly scrollLeft: number
  readonly headerHeight: number
  readonly rowHeaderWidth: number
  readonly pinnedRows: number
  readonly pinnedCols: number
  /** 需要强制保留渲染的行列位置（数组下标），如选区端点、合并单元格起点。 */
  readonly keepRows?: readonly number[]
  readonly keepCols?: readonly number[]
  readonly overscanRows?: number
  readonly overscanCols?: number
}

export interface XlsxGridWindowResult {
  readonly rowPositions: readonly number[]
  readonly colPositions: readonly number[]
  readonly topSpacer: number
  readonly bottomSpacer: number
  readonly leftSpacer: number
  readonly rightSpacer: number
  /** 是否启用窗口化（视口未测量或全部行列都在视口内时为 false，调用方按全量渲染）。 */
  readonly virtualized: boolean
  /** 本次窗口实际渲染的单元格数量（行数 × 列数）。 */
  readonly renderedCells: number
}

const DEFAULT_OVERSCAN_ROWS = 6
const DEFAULT_OVERSCAN_COLS = 2

interface AxisWindow {
  readonly positions: readonly number[]
  readonly before: number
  readonly after: number
  readonly virtualized: boolean
}

function computeAxisWindow(
  items: readonly XlsxGridAxisItem[],
  viewport: number,
  scroll: number,
  headerOffset: number,
  pinned: number,
  keep: readonly number[] | undefined,
  overscan: number,
): AxisWindow {
  const count = items.length
  if (count === 0) return { positions: [], before: 0, after: 0, virtualized: false }
  const sizes = items.map((item) => Math.max(0, item.size))
  if (!(viewport > 0)) {
    return {
      positions: sizes.map((_, position) => position),
      before: 0,
      after: 0,
      virtualized: false,
    }
  }
  const pinnedCount = Math.max(0, Math.min(count, Math.trunc(pinned)))
  let cursor = headerOffset
  const starts: number[] = new Array(count)
  for (let position = 0; position < count; position += 1) {
    starts[position] = cursor
    cursor += sizes[position]!
  }
  const viewStart = scroll + headerOffset
  const viewEnd = scroll + viewport
  let windowStart = -1
  let windowEnd = -1
  for (let position = pinnedCount; position < count; position += 1) {
    const start = starts[position]!
    const end = start + sizes[position]!
    if (end <= viewStart || start >= viewEnd) continue
    if (windowStart < 0) windowStart = position
    windowEnd = position
  }
  if (windowStart < 0) {
    windowStart = scroll <= headerOffset ? pinnedCount : Math.max(pinnedCount, count - 1)
    windowEnd = windowStart
  }
  windowStart = Math.max(pinnedCount, windowStart - overscan)
  windowEnd = Math.min(count - 1, windowEnd + overscan)
  for (const position of keep ?? []) {
    if (!Number.isInteger(position) || position < pinnedCount || position >= count) continue
    windowStart = Math.min(windowStart, position)
    windowEnd = Math.max(windowEnd, position)
  }
  windowStart = Math.max(pinnedCount, Math.min(windowStart, count - 1))
  windowEnd = Math.max(windowStart, Math.min(windowEnd, count - 1))
  const positions: number[] = []
  for (let position = 0; position < pinnedCount; position += 1) positions.push(position)
  for (let position = windowStart; position <= windowEnd; position += 1) {
    if (positions[positions.length - 1] !== position) positions.push(position)
  }
  let before = 0
  for (let position = pinnedCount; position < windowStart; position += 1) before += sizes[position]!
  let after = 0
  for (let position = windowEnd + 1; position < count; position += 1) after += sizes[position]!
  return { positions, before, after, virtualized: positions.length < count }
}

export function computeXlsxGridWindow(input: XlsxGridWindowInput): XlsxGridWindowResult {
  const rows = computeAxisWindow(
    input.rows,
    input.viewportHeight,
    input.scrollTop,
    input.headerHeight,
    input.pinnedRows,
    input.keepRows,
    input.overscanRows ?? DEFAULT_OVERSCAN_ROWS,
  )
  const cols = computeAxisWindow(
    input.cols,
    input.viewportWidth,
    input.scrollLeft,
    input.rowHeaderWidth,
    input.pinnedCols,
    input.keepCols,
    input.overscanCols ?? DEFAULT_OVERSCAN_COLS,
  )
  return {
    rowPositions: rows.positions,
    colPositions: cols.positions,
    topSpacer: rows.before,
    bottomSpacer: rows.after,
    leftSpacer: cols.before,
    rightSpacer: cols.after,
    virtualized: rows.virtualized || cols.virtualized,
    renderedCells: rows.positions.length * cols.positions.length,
  }
}
