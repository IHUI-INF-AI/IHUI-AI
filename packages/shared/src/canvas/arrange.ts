// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { roundTo as roundCoord } from '../utils/number-format'
import { CANVAS_GRID_GAP } from './constants'
import { cloneCanvasData, createCanvasId } from './document'
import { chooseAutoLayoutColumns, measureCanvasGrid } from './grid'
import type { CanvasDocument, CanvasEdge, CanvasNode } from './types'

export type CanvasAlignMode = 'left' | 'center-x' | 'right' | 'top' | 'middle-y' | 'bottom'

export type CanvasDistributeAxis = 'horizontal' | 'vertical'

export type CanvasAutoLayoutMode = 'row' | 'column' | 'grid'

export interface CanvasAutoLayoutOptions {
  gap?: number
  columns?: number
}


interface CanvasPlacementRect {
  x: number
  y: number
  width: number
  height: number
}

function overlapsWithGap(
  candidate: CanvasPlacementRect,
  nodes: readonly CanvasPlacementRect[],
  gap: number,
): boolean {
  return nodes.some(
    (node) =>
      candidate.x < node.x + node.width + gap &&
      candidate.x + candidate.width + gap > node.x &&
      candidate.y < node.y + node.height + gap &&
      candidate.y + candidate.height + gap > node.y,
  )
}

function nearestCoordinates(values: Iterable<number>, target: number, limit: number): number[] {
  return [...new Set(values)]
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)
    .slice(0, limit)
}

/**
 * 为新增节点找落点：期望位置不压节点时原地落位；被占用时在期望位置附近
 * 沿已有节点四边的候选网格寻找最近空位，避免新节点被旧节点遮住半截。
 * 只服务交互式新增(store.addNode)，不改动已由用户摆放的既有节点。
 */
export function findCanvasNodePlacement(
  nodes: readonly CanvasNode[],
  desired: CanvasPlacementRect,
  gapInput = CANVAS_GRID_GAP,
): { x: number; y: number } {
  const gap = Math.max(0, Number.isFinite(gapInput) ? gapInput : CANVAS_GRID_GAP)
  if (!overlapsWithGap(desired, nodes, gap)) {
    return { x: roundCoord(desired.x), y: roundCoord(desired.y) }
  }
  const xs: number[] = [desired.x]
  const ys: number[] = [desired.y]
  for (const node of nodes) {
    xs.push(node.x - desired.width - gap, node.x + node.width + gap)
    ys.push(node.y - desired.height - gap, node.y + node.height + gap)
  }
  const xCandidates = nearestCoordinates(xs, desired.x, 32)
  const yCandidates = nearestCoordinates(ys, desired.y, 32)
  let best: { x: number; y: number } | null = null
  let bestScore = Number.POSITIVE_INFINITY
  for (const x of xCandidates) {
    for (const y of yCandidates) {
      if (x === desired.x && y === desired.y) continue
      const candidate = { x, y, width: desired.width, height: desired.height }
      if (overlapsWithGap(candidate, nodes, gap)) continue
      const dx = x - desired.x
      const dy = y - desired.y
      // 距离优先；距离相同时优先向右/向下展开，符合画布阅读顺序。
      const score = dx * dx + dy * dy + (dx < 0 ? 0.01 : 0) + (dy < 0 ? 0.01 : 0)
      if (score < bestScore) {
        bestScore = score
        best = { x: roundCoord(x), y: roundCoord(y) }
      }
    }
  }
  if (best) return best
  // 极端拥挤兜底：整体现有节点下方另起一行，必定无遮挡。
  const bottom = nodes.reduce(
    (max, node) => Math.max(max, node.y + node.height),
    desired.y + desired.height,
  )
  return { x: roundCoord(desired.x), y: roundCoord(bottom + gap) }
}

function applyPositions(
  document: CanvasDocument,
  positions: Map<string, { x: number; y: number }>,
): CanvasDocument {
  if (positions.size === 0) return document
  const now = new Date().toISOString()
  let changed = false
  const nodes = document.nodes.map((node) => {
    const next = positions.get(node.id)
    if (!next) return node
    if (next.x === node.x && next.y === node.y) return node
    changed = true
    return { ...node, x: next.x, y: next.y, updatedAt: now }
  })
  return changed ? { ...document, nodes } : document
}

function movableNodesOf(document: CanvasDocument, nodeIds?: readonly string[]): CanvasNode[] {
  const ids = nodeIds && nodeIds.length > 0 ? new Set(nodeIds) : null
  return document.nodes.filter((node) => !node.locked && (!ids || ids.has(node.id)))
}

function sortCanvasNodesForGrid(nodes: readonly CanvasNode[]): CanvasNode[] {
  return [...nodes].sort((a, b) => {
    if (a.y !== b.y) return a.y - b.y
    if (a.x !== b.x) return a.x - b.x
    return a.id.localeCompare(b.id)
  })
}

/**
 * 网格自动排版的目标节点(统一过滤锁定/多选口径,并按从上到下、从左到右的阅读顺序排列)。
 * 列数计算与真正落位共用同一份节点顺序,避免自适应列数和最终网格用两份口径。
 */
export function autoLayoutGridTargets(
  document: CanvasDocument,
  selectedNodeIds?: readonly string[],
): CanvasNode[] {
  const ids =
    selectedNodeIds && selectedNodeIds.length >= 2 ? selectedNodeIds : undefined
  return sortCanvasNodesForGrid(movableNodesOf(document, ids))
}

/** 对齐:以选中可移动节点的整体包围盒为基准,锁定节点保持不动 */
export function alignCanvasNodes(
  document: CanvasDocument,
  nodeIds: readonly string[],
  mode: CanvasAlignMode,
): CanvasDocument {
  const targets = movableNodesOf(document, nodeIds)
  if (targets.length < 2) return document
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of targets) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
  }
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  const positions = new Map<string, { x: number; y: number }>()
  for (const node of targets) {
    let x = node.x
    let y = node.y
    if (mode === 'left') x = minX
    else if (mode === 'center-x') x = centerX - node.width / 2
    else if (mode === 'right') x = maxX - node.width
    else if (mode === 'top') y = minY
    else if (mode === 'middle-y') y = centerY - node.height / 2
    else if (mode === 'bottom') y = maxY - node.height
    positions.set(node.id, { x: roundCoord(x), y: roundCoord(y) })
  }
  return applyPositions(document, positions)
}

/** 等距分布:首尾节点保持原位,中间节点按主轴等间距排开(至少 3 个可移动节点) */
export function distributeCanvasNodes(
  document: CanvasDocument,
  nodeIds: readonly string[],
  axis: CanvasDistributeAxis,
): CanvasDocument {
  const targets = movableNodesOf(document, nodeIds)
  if (targets.length < 3) return document
  const horizontal = axis === 'horizontal'
  const sorted = [...targets].sort((a, b) => {
    const aStart = horizontal ? a.x : a.y
    const bStart = horizontal ? b.x : b.y
    if (aStart !== bStart) return aStart - bStart
    const aCross = horizontal ? a.y : a.x
    const bCross = horizontal ? b.y : b.x
    if (aCross !== bCross) return aCross - bCross
    return a.id.localeCompare(b.id)
  })
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const firstStart = horizontal ? first.x : first.y
  const lastEnd = horizontal ? last.x + last.width : last.y + last.height
  const totalSize = sorted.reduce((sum, node) => sum + (horizontal ? node.width : node.height), 0)
  const gap = (lastEnd - firstStart - totalSize) / (sorted.length - 1)
  const positions = new Map<string, { x: number; y: number }>()
  let cursor = firstStart
  for (const node of sorted) {
    positions.set(
      node.id,
      horizontal ? { x: roundCoord(cursor), y: node.y } : { x: node.x, y: roundCoord(cursor) },
    )
    cursor += (horizontal ? node.width : node.height) + gap
  }
  return applyPositions(document, positions)
}

/**
 * 自动排版:按当前视觉阅读顺序(先 X 后 Y)重排为横向一行/纵向一列/网格。
 * 传入 nodeIds 时只排这些节点,否则排全部可移动节点;锁定节点不参与重排。
 */
export function autoLayoutCanvasNodes(
  document: CanvasDocument,
  nodeIds?: readonly string[],
  mode: CanvasAutoLayoutMode = 'grid',
  options: CanvasAutoLayoutOptions = {},
): CanvasDocument {
  const targets = movableNodesOf(document, nodeIds)
  if (targets.length < 2) return document
  const gap = Math.max(0, Number.isFinite(options.gap) ? (options.gap as number) : CANVAS_GRID_GAP)
  const sorted =
    mode === 'grid'
      ? sortCanvasNodesForGrid(targets)
      : [...targets].sort((a, b) => {
          // 横排/竖列按主方向优先;网格按从左到右、从上到下的阅读顺序排
          if (a.x !== b.x) return a.x - b.x
          if (a.y !== b.y) return a.y - b.y
          return a.id.localeCompare(b.id)
        })
  const originX = Math.min(...sorted.map((node) => node.x))
  const originY = Math.min(...sorted.map((node) => node.y))
  const positions = new Map<string, { x: number; y: number }>()

  if (mode === 'row') {
    let cursor = originX
    for (const node of sorted) {
      positions.set(node.id, { x: roundCoord(cursor), y: originY })
      cursor += node.width + gap
    }
    return applyPositions(document, positions)
  }
  if (mode === 'column') {
    let cursor = originY
    for (const node of sorted) {
      positions.set(node.id, { x: originX, y: roundCoord(cursor) })
      cursor += node.height + gap
    }
    return applyPositions(document, positions)
  }

  const columns = Math.min(
    sorted.length,
    Math.max(
      1,
      Math.floor(options.columns ?? chooseAutoLayoutColumns(sorted, { gap })) || 1,
    ),
  )
  const layout = measureCanvasGrid(sorted, columns, gap)
  sorted.forEach((node, index) => {
    const col = index % columns
    const row = Math.floor(index / columns)
    positions.set(node.id, {
      x: roundCoord(originX + layout.columnOffsets[col]!),
      y: roundCoord(originY + layout.rowOffsets[row]!),
    })
  })
  return applyPositions(document, positions)
}

/** 批量锁定/解锁节点 */
export function setCanvasNodesLocked(
  document: CanvasDocument,
  nodeIds: readonly string[],
  locked: boolean,
): CanvasDocument {
  const ids = new Set(nodeIds)
  if (ids.size === 0) return document
  let changed = false
  const now = new Date().toISOString()
  const nodes = document.nodes.map((node) => {
    if (!ids.has(node.id)) return node
    if (Boolean(node.locked) === locked) return node
    changed = true
    return { ...node, locked, updatedAt: now }
  })
  return changed ? { ...document, nodes } : document
}

/** 批量复制节点:副本整体偏移,并复制选中节点之间的连线 */
export function duplicateCanvasNodes(
  document: CanvasDocument,
  nodeIds: readonly string[],
  offset = 36,
): { document: CanvasDocument; nodes: CanvasNode[] } {
  const ids = new Set(nodeIds)
  const sources = document.nodes.filter((node) => ids.has(node.id))
  if (sources.length === 0) return { document, nodes: [] }
  const topZ = document.nodes.reduce((max, node) => Math.max(max, node.z), 0)
  const now = new Date().toISOString()
  const idMap = new Map<string, string>()
  const copies: CanvasNode[] = sources.map((source, index) => {
    const id = createCanvasId('node')
    idMap.set(source.id, id)
    return {
      ...cloneCanvasData(source),
      id,
      title: `${source.title} 副本`,
      x: source.x + offset,
      y: source.y + offset,
      z: topZ + 1 + index,
      createdAt: now,
      updatedAt: now,
    }
  })
  const copiedEdges: CanvasEdge[] = []
  for (const edge of document.edges) {
    const source = idMap.get(edge.source)
    const target = idMap.get(edge.target)
    if (!source || !target) continue
    copiedEdges.push({
      ...cloneCanvasData(edge),
      id: createCanvasId('edge'),
      source,
      target,
      createdAt: now,
    })
  }
  return {
    document: {
      ...document,
      nodes: [...document.nodes, ...copies],
      edges: [...document.edges, ...copiedEdges],
    },
    nodes: copies,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
