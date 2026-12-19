// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { CANVAS_GRID_GAP } from './constants'

export interface CanvasGridItemSize {
  width: number
  height: number
}

export interface CanvasGridLayout {
  columns: number
  rows: number
  columnWidths: number[]
  rowHeights: number[]
  columnOffsets: number[]
  rowOffsets: number[]
  width: number
  height: number
}

export interface CanvasGridColumnOptions {
  gap?: number
  /** 当前画布容器宽高(像素);提供后按「适配全部节点时卡片最大」挑选列数 */
  viewportWidth?: number
  viewportHeight?: number
  /** 没有容器尺寸时的目标宽高比,仅用于默认初始化/无窗口场景 */
  targetAspectRatio?: number
  maxColumns?: number
}

function finitePositive(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/**
 * 单一网格度量实现:列宽取该列最宽节点、行高取该行最高节点,供自动排版与自适应列数共用。
 */
export function measureCanvasGrid(
  items: readonly CanvasGridItemSize[],
  columnsInput: number,
  gapInput = CANVAS_GRID_GAP,
): CanvasGridLayout {
  const count = items.length
  const columns = Math.max(1, Math.min(Math.max(1, count), Math.floor(columnsInput) || 1))
  const rows = Math.max(1, Math.ceil(count / columns))
  const gap = Math.max(0, Number.isFinite(gapInput) ? gapInput : CANVAS_GRID_GAP)
  const columnWidths = new Array<number>(columns).fill(0)
  const rowHeights = new Array<number>(rows).fill(0)
  for (let index = 0; index < count; index += 1) {
    const item = items[index]!
    const col = index % columns
    const row = Math.floor(index / columns)
    columnWidths[col] = Math.max(columnWidths[col]!, item.width)
    rowHeights[row] = Math.max(rowHeights[row]!, item.height)
  }
  const columnOffsets: number[] = []
  let xCursor = 0
  for (const width of columnWidths) {
    columnOffsets.push(xCursor)
    xCursor += width + gap
  }
  const rowOffsets: number[] = []
  let yCursor = 0
  for (const height of rowHeights) {
    rowOffsets.push(yCursor)
    yCursor += height + gap
  }
  return {
    columns,
    rows,
    columnWidths,
    rowHeights,
    columnOffsets,
    rowOffsets,
    width: count === 0 ? 0 : xCursor - gap,
    height: count === 0 ? 0 : yCursor - gap,
  }
}

/**
 * 自适应网格列数:不写死任何列数,按节点尺寸与当前容器宽高比计算。
 * - 有容器尺寸:枚举列数,选「适配全部节点」缩放比最大者(即卡片显示最大)
 * - 无容器尺寸:按目标宽高比(默认 1:1)选最接近的网格
 */
export function chooseAutoLayoutColumns(
  items: readonly CanvasGridItemSize[],
  options: CanvasGridColumnOptions = {},
): number {
  const count = items.length
  if (count <= 1) return 1
  const gap = Math.max(
    0,
    typeof options.gap === 'number' && Number.isFinite(options.gap) ? options.gap : CANVAS_GRID_GAP,
  )
  const rawMax = Math.floor(options.maxColumns ?? count)
  const maxColumns = Math.min(count, Math.max(1, Number.isFinite(rawMax) ? rawMax : count))
  const viewportWidth = finitePositive(options.viewportWidth)
  const viewportHeight = finitePositive(options.viewportHeight)
  const hasViewport = viewportWidth > 0 && viewportHeight > 0
  const targetAspectRatio = finitePositive(options.targetAspectRatio) || 1
  const referenceAspect = hasViewport ? viewportWidth / viewportHeight : targetAspectRatio

  let bestColumns = 1
  let bestScore = -Infinity
  let bestAspectDistance = Infinity
  for (let columns = 1; columns <= maxColumns; columns += 1) {
    const layout = measureCanvasGrid(items, columns, gap)
    const aspect = layout.width / Math.max(1, layout.height)
    const aspectDistance = Math.abs(Math.log(aspect / referenceAspect))
    const score = hasViewport
      ? Math.min(viewportWidth / Math.max(1, layout.width), viewportHeight / Math.max(1, layout.height))
      : -aspectDistance
    const clearlyBetter = score > bestScore + 1e-9
    const tied =
      Math.abs(score - bestScore) <= 1e-9 &&
      (aspectDistance < bestAspectDistance - 1e-9 ||
        (Math.abs(aspectDistance - bestAspectDistance) <= 1e-9 && columns > bestColumns))
    if (clearlyBetter || tied) {
      bestColumns = columns
      bestScore = score
      bestAspectDistance = aspectDistance
    }
  }
  return bestColumns
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
