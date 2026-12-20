// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把「服务端文档前后两份快照」翻译成画布上可读的 AI 实时操作摘要。
 * 纯函数,Web 画布宿主用于:高亮刚被 AI 新增/修改的节点与连线,并展示 AI 正在逐步做了什么。
 * 不依赖 React / DOM,便于跨端复用与单测。
 */

import { CANVAS_MAX_ZOOM, CANVAS_MIN_ZOOM } from './constants'
import type { CanvasDocument, CanvasEdge, CanvasNode, CanvasViewport } from './types'

export interface CanvasAiDocumentChanges {
  /** 新增或内容发生变化的节点 id(供画布做短时高亮) */
  changedNodeIds: string[]
  /** 新增的连线 id(供画布做短时高亮) */
  changedEdgeIds: string[]
  /** 给用户看的中文操作摘要,按发生顺序排列 */
  summaries: string[]
}

const MEDIA_TYPE_LABELS: Record<string, string> = {
  image: '图片',
  video: '视频',
  audio: '音频',
  text: '文本',
  script: '脚本',
}

function nodeLabel(node: CanvasNode): string {
  const title = node.title.trim() || '未命名'
  if (node.type.startsWith('ai-panel:')) return `AI 面板组件「${title}」`
  const typeLabel = MEDIA_TYPE_LABELS[node.type]
  return typeLabel ? `${typeLabel}「${title}」` : `节点「${title}」`
}

function nodeSignature(node: CanvasNode): string {
  return JSON.stringify(node)
}

function edgeLabel(edge: CanvasEdge, nodeById: Map<string, CanvasNode>): string {
  const source = nodeById.get(edge.source)
  const target = nodeById.get(edge.target)
  const sourceTitle = source?.title?.trim() || edge.source
  const targetTitle = target?.title?.trim() || edge.target
  return `「${sourceTitle}」→「${targetTitle}」`
}

function nodeTitle(node: CanvasNode): string {
  return `「${node.title.trim() || '未命名'}」`
}

function describeNodeUpdate(before: CanvasNode, after: CanvasNode): string {
  const beforeStatus = String(before.data?.status ?? '')
  const afterStatus = String(after.data?.status ?? '')
  const label = nodeLabel(after)
  if (afterStatus === 'generating' && beforeStatus !== 'generating') {
    return after.type === 'video'
      ? `${nodeTitle(after)}开始生成视频`
      : `${nodeTitle(after)}开始生成图片`
  }
  if (afterStatus === 'done' && beforeStatus !== 'done') {
    return after.type === 'video'
      ? `${nodeTitle(after)}视频生成完成`
      : `${nodeTitle(after)}图片生成完成`
  }
  if (afterStatus === 'failed' && beforeStatus !== 'failed') return `${nodeTitle(after)}生成失败`
  if (before.title !== after.title) return `${nodeLabel(after)}已重命名`
  if (
    before.x !== after.x ||
    before.y !== after.y ||
    before.width !== after.width ||
    before.height !== after.height
  ) {
    return `调整了${label}的位置或尺寸`
  }
  return `更新了${label}`
}

function emptyChanges(): CanvasAiDocumentChanges {
  return { changedNodeIds: [], changedEdgeIds: [], summaries: [] }
}

export function summarizeCanvasAiChanges(
  previous: CanvasDocument | null | undefined,
  next: CanvasDocument,
): CanvasAiDocumentChanges {
  if (!previous) return emptyChanges()
  const prevNodes = new Map(previous.nodes.map((node) => [node.id, node]))
  const nextNodes = new Map(next.nodes.map((node) => [node.id, node]))
  const prevEdges = new Map(previous.edges.map((edge) => [edge.id, edge]))
  const nextEdges = new Map(next.edges.map((edge) => [edge.id, edge]))

  const sharedNodeIds = next.nodes.filter((node) => prevNodes.has(node.id))
  if (previous.nodes.length > 0 && next.nodes.length > 0 && sharedNodeIds.length === 0) {
    // 整张画布被切换(例如 AI 新建并激活另一张画布):不做逐节点高亮,只报一句切换说明
    return {
      changedNodeIds: [],
      changedEdgeIds: [],
      summaries: [
        `已切换到画布「${next.title.trim() || '未命名画布'}」（共 ${next.nodes.length} 个节点）`,
      ],
    }
  }

  const changedNodeIds: string[] = []
  const changedEdgeIds: string[] = []
  const summaries: string[] = []

  if (previous.title !== next.title) {
    summaries.push(`画布标题改为「${next.title.trim() || '未命名画布'}」`)
  }

  const addedNodes: CanvasNode[] = []
  const updatedNodes: Array<{ before: CanvasNode; after: CanvasNode }> = []
  for (const node of next.nodes) {
    const before = prevNodes.get(node.id)
    if (!before) {
      addedNodes.push(node)
      changedNodeIds.push(node.id)
      continue
    }
    if (nodeSignature(before) !== nodeSignature(node)) {
      updatedNodes.push({ before, after: node })
      changedNodeIds.push(node.id)
    }
  }
  const removedNodes = previous.nodes.filter((node) => !nextNodes.has(node.id))

  if (addedNodes.length > 3) {
    summaries.push(
      `新增 ${addedNodes.length} 个节点：${addedNodes.slice(0, 3).map(nodeLabel).join('、')} 等`,
    )
  } else {
    for (const node of addedNodes) summaries.push(`新增${nodeLabel(node)}`)
  }

  if (removedNodes.length > 3) {
    summaries.push(`删除了 ${removedNodes.length} 个节点`)
  } else {
    for (const node of removedNodes) summaries.push(`删除${nodeLabel(node)}`)
  }

  if (updatedNodes.length > 3) {
    const special = updatedNodes.filter(({ before, after }) => {
      const bs = String(before.data?.status ?? '')
      const as = String(after.data?.status ?? '')
      return as !== bs && (as === 'done' || as === 'failed')
    })
    for (const { after } of special) {
      summaries.push(
        String(after.data?.status) === 'failed'
          ? `${nodeTitle(after)}生成失败`
          : after.type === 'video'
            ? `${nodeTitle(after)}视频生成完成`
            : `${nodeTitle(after)}图片生成完成`,
      )
    }
    summaries.push(`更新了 ${updatedNodes.length} 个节点`)
  } else {
    for (const { before, after } of updatedNodes) summaries.push(describeNodeUpdate(before, after))
  }

  const addedEdges: CanvasEdge[] = []
  for (const edge of next.edges) {
    if (!prevEdges.has(edge.id)) {
      addedEdges.push(edge)
      changedEdgeIds.push(edge.id)
    }
  }
  const removedEdges = previous.edges.filter((edge) => !nextEdges.has(edge.id))
  if (addedEdges.length > 3) {
    summaries.push(`新增 ${addedEdges.length} 条连线`)
  } else {
    for (const edge of addedEdges) summaries.push(`连线 ${edgeLabel(edge, nextNodes)}`)
  }
  if (removedEdges.length > 3) {
    summaries.push(`删除了 ${removedEdges.length} 条连线`)
  } else {
    for (const edge of removedEdges) summaries.push(`断开连线 ${edgeLabel(edge, prevNodes)}`)
  }

  return {
    changedNodeIds,
    changedEdgeIds,
    summaries: summaries.slice(0, 8),
  }
}

/** AI 操作镜头跟随:节点已全部可见且视角够大时不动;否则把改动节点带回视野中心。 */
export function computeCanvasAiFollowViewport(
  viewport: CanvasViewport,
  nodes: readonly CanvasNode[],
  viewportWidth: number,
  viewportHeight: number,
): CanvasViewport | null {
  if (nodes.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) return null
  const margin = 16
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let allVisible = true
  for (const node of nodes) {
    minX = Math.min(minX, node.x)
    minY = Math.min(minY, node.y)
    maxX = Math.max(maxX, node.x + node.width)
    maxY = Math.max(maxY, node.y + node.height)
    const left = node.x * viewport.zoom + viewport.x
    const top = node.y * viewport.zoom + viewport.y
    const right = (node.x + node.width) * viewport.zoom + viewport.x
    const bottom = (node.y + node.height) * viewport.zoom + viewport.y
    if (
      left < margin ||
      top < margin ||
      right > viewportWidth - margin ||
      bottom > viewportHeight - margin
    ) {
      allVisible = false
    }
  }
  // 已经完整可见且视角可读(>=35%)时不抢用户的镜头
  if (allVisible && viewport.zoom >= 0.35) return null
  const padding = 72
  const usableW = Math.max(40, viewportWidth - padding * 2)
  const usableH = Math.max(40, viewportHeight - padding * 2)
  const fitZoom = Math.min(
    usableW / Math.max(1, maxX - minX),
    usableH / Math.max(1, maxY - minY),
    1,
  )
  const desiredZoom = Math.max(viewport.zoom, 0.45)
  const zoom = Math.min(
    CANVAS_MAX_ZOOM,
    Math.max(CANVAS_MIN_ZOOM, Math.min(desiredZoom, fitZoom, 0.9)),
  )
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  return {
    x: viewportWidth / 2 - centerX * zoom,
    y: viewportHeight / 2 - centerY * zoom,
    zoom,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
