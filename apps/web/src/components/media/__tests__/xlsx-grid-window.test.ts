import { describe, expect, it } from 'vitest'
import { computeXlsxGridWindow, type XlsxGridAxisItem } from '../xlsx-grid-window'

function axis(count: number, size: number): XlsxGridAxisItem[] {
  return Array.from({ length: count }, (_, index) => ({ index, size }))
}

const BASE = {
  headerHeight: 28,
  rowHeaderWidth: 40,
  pinnedRows: 0,
  pinnedCols: 0,
}

describe('大表虚拟滚动窗口计算', () => {
  it('300×50 大表只渲染可视窗口内的行列，滚动占位保持总高度', () => {
    const result = computeXlsxGridWindow({
      ...BASE,
      rows: axis(300, 32),
      cols: axis(50, 96),
      viewportWidth: 900,
      viewportHeight: 600,
      scrollTop: 0,
      scrollLeft: 0,
    })
    expect(result.virtualized).toBe(true)
    expect(result.rowPositions.length).toBeLessThan(40)
    expect(result.colPositions.length).toBeLessThan(20)
    expect(result.renderedCells).toBeLessThan(700)
    expect(result.rowPositions[0]).toBe(0)
    expect(result.colPositions[0]).toBe(0)
    expect(result.topSpacer).toBe(0)
    expect(result.bottomSpacer + result.rowPositions.length * 32).toBe(300 * 32)
    expect(result.rightSpacer + result.colPositions.length * 96).toBe(50 * 96)
  })

  it('滚动到底部与右侧时窗口跟随，并保留首尾占位', () => {
    const result = computeXlsxGridWindow({
      ...BASE,
      rows: axis(300, 32),
      cols: axis(50, 96),
      viewportWidth: 900,
      viewportHeight: 600,
      scrollTop: 300 * 32 + 28 - 600,
      scrollLeft: 50 * 96 + 40 - 900,
    })
    expect(result.rowPositions).toContain(299)
    expect(result.colPositions).toContain(49)
    expect(result.topSpacer).toBeGreaterThan(0)
    expect(result.leftSpacer).toBeGreaterThan(0)
    expect(result.bottomSpacer).toBe(0)
    expect(result.rightSpacer).toBe(0)
  })

  it('冻结行列始终渲染，选区与编辑态行列强制保留', () => {
    const result = computeXlsxGridWindow({
      ...BASE,
      rows: axis(300, 32),
      cols: axis(50, 96),
      viewportWidth: 900,
      viewportHeight: 600,
      scrollTop: 5000,
      scrollLeft: 3000,
      pinnedRows: 2,
      pinnedCols: 1,
      keepRows: [120],
      keepCols: [30],
    })
    expect(result.rowPositions.slice(0, 2)).toEqual([0, 1])
    expect(result.rowPositions).toContain(120)
    expect(result.colPositions[0]).toBe(0)
    expect(result.colPositions).toContain(30)
    // 保持非连续扩展为连续窗口，行位置严格递增且无重复
    expect(new Set(result.rowPositions).size).toBe(result.rowPositions.length)
    expect([...result.rowPositions].sort((a, b) => a - b)).toEqual(result.rowPositions)
  })

  it('视口未测量时退回全量渲染，空表返回空窗口', () => {
    const result = computeXlsxGridWindow({
      ...BASE,
      rows: axis(20, 32),
      cols: axis(8, 96),
      viewportWidth: 0,
      viewportHeight: 0,
      scrollTop: 0,
      scrollLeft: 0,
    })
    expect(result.virtualized).toBe(false)
    expect(result.rowPositions).toHaveLength(20)
    expect(result.colPositions).toHaveLength(8)
    const empty = computeXlsxGridWindow({
      ...BASE,
      rows: [],
      cols: [],
      viewportWidth: 900,
      viewportHeight: 600,
      scrollTop: 0,
      scrollLeft: 0,
    })
    expect(empty.rowPositions).toEqual([])
    expect(empty.renderedCells).toBe(0)
  })

  it('大表性能基准：窗口计算单次均值远低于一帧预算（16ms），渲染单元格数有界', () => {
    const rows = axis(300, 32)
    const cols = axis(50, 96)
    const startedAt = performance.now()
    let renderedCells = 0
    for (let step = 0; step < 500; step += 1) {
      const result = computeXlsxGridWindow({
        ...BASE,
        rows,
        cols,
        viewportWidth: 1280,
        viewportHeight: 720,
        scrollTop: step * 15,
        scrollLeft: step * 9,
      })
      renderedCells = Math.max(renderedCells, result.renderedCells)
    }
    const averageMs = (performance.now() - startedAt) / 500
    expect(averageMs).toBeLessThan(2)
    expect(renderedCells).toBeLessThan(1200)
    expect(renderedCells).toBeLessThan(300 * 50)
  })
})
