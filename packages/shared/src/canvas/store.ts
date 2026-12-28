// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { CANVAS_HISTORY_LIMIT, CANVAS_MAX_TITLE_LENGTH } from './constants'
import {
  prepareCanvasSiteCapabilityInvocation,
  recordCanvasSiteCapabilityExecution,
  runCanvasActionNode,
  runCanvasContentNode,
  runCanvasNodeChain,
  runCanvasNodeChainWithCapabilities,
  runCanvasNodeContext,
  runCanvasStyleNode,
  runCanvasSurfaceNode,
  type CanvasActionNodeRunOutcome,
  type CanvasContentNodeRunOutcome,
  type CanvasNodeChainRunOutcome,
  type CanvasNodeContextRunOutcome,
  type CanvasSiteCapabilityRunOutcome,
  type CanvasStyleNodeRunOutcome,
  type CanvasSurfaceNodeRunOutcome,
} from './ai-ops'
import { invokeCanvasSiteCapability, type CanvasCapabilityToolInvoker } from './site-capability'
import {
  alignCanvasNodes,
  autoLayoutCanvasNodes,
  distributeCanvasNodes,
  duplicateCanvasNodes,
  findCanvasNodePlacement,
  setCanvasNodesLocked,
  type CanvasAlignMode,
  type CanvasAutoLayoutMode,
  type CanvasAutoLayoutOptions,
  type CanvasDistributeAxis,
} from './arrange'
import {
  addCanvasEdge,
  addCanvasNode,
  appendMissingAiPanelNodes,
  cloneCanvasData,
  createCanvasId,
  createCanvasNode,
  duplicateCanvasNode,
  moveCanvasNodesBy,
  normalizeCanvasDocument,
  removeCanvasEdge,
  removeCanvasNodes,
  serializeCanvasDocument,
  setCanvasViewport,
  updateCanvasNode,
  updateCanvasNodeData,
} from './document'
import type { CanvasDocument, CanvasEdge, CanvasNode, CanvasPoint, CanvasViewport } from './types'

export interface CanvasStoreState {
  doc: CanvasDocument
  selectedNodeIds: string[]
  selectedEdgeId: string | null
  dirty: boolean
  canUndo: boolean
  canRedo: boolean
  revision: number
}

interface CanvasMutationOptions {
  /** 是否进撤销栈,默认 true;拖拽/输入过程中传 false */
  history?: boolean
}

/**
 * 跨端画布状态仓库(框架无关,Web 与 RN 共用同一套编辑语义与撤销重做)。
 * 通过 useSyncExternalStore 绑定到各自框架。
 */
export class CanvasStore {
  private state: CanvasStoreState
  private listeners = new Set<() => void>()
  private past: CanvasDocument[] = []
  private future: CanvasDocument[] = []
  private txSnapshot: CanvasDocument | null = null
  private txStartJson: string | null = null
  private readonly historyLimit: number

  constructor(initial?: CanvasDocument, options: { historyLimit?: number } = {}) {
    this.historyLimit = options.historyLimit ?? CANVAS_HISTORY_LIMIT
    this.state = {
      doc: normalizeCanvasDocument(initial),
      selectedNodeIds: [],
      selectedEdgeId: null,
      dirty: false,
      canUndo: false,
      canRedo: false,
      revision: 0,
    }
  }

  getState = (): CanvasStoreState => this.state

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(): void {
    for (const listener of this.listeners) listener()
  }

  private emitState(patch: Partial<CanvasStoreState>, bumpRevision = true): void {
    this.state = {
      ...this.state,
      ...patch,
      revision: bumpRevision ? this.state.revision + 1 : this.state.revision,
    }
    this.emit()
  }

  private pushHistory(snapshot: CanvasDocument): void {
    this.past.push(snapshot)
    if (this.past.length > this.historyLimit) {
      this.past.splice(0, this.past.length - this.historyLimit)
    }
    this.future = []
  }

  private cleanSelection(
    doc: CanvasDocument,
    selectedNodeIds: string[],
    selectedEdgeId: string | null,
  ): {
    selectedNodeIds: string[]
    selectedEdgeId: string | null
  } {
    const nodeIds = new Set(doc.nodes.map((node) => node.id))
    const nextNodes = selectedNodeIds.filter((id) => nodeIds.has(id))
    const nextEdge =
      selectedEdgeId && doc.edges.some((edge) => edge.id === selectedEdgeId) ? selectedEdgeId : null
    return { selectedNodeIds: nextNodes, selectedEdgeId: nextEdge }
  }

  private commit(
    nextDocument: CanvasDocument,
    options: CanvasMutationOptions & { dirty?: boolean } = {},
  ): void {
    if (nextDocument === this.state.doc) return
    const history = options.history !== false
    if (history && !this.txSnapshot) {
      this.pushHistory(cloneCanvasData(this.state.doc))
    }
    const prevSelection = this.cleanSelection(
      nextDocument,
      this.state.selectedNodeIds,
      this.state.selectedEdgeId,
    )
    this.state = {
      ...this.state,
      doc: nextDocument,
      ...prevSelection,
      dirty: options.dirty === false ? this.state.dirty : true,
      canUndo: this.past.length > 0 || this.txSnapshot !== null,
      canRedo: this.future.length > 0,
      revision: this.state.revision + 1,
    }
    this.emit()
  }

  private mutate(
    updater: (doc: CanvasDocument) => CanvasDocument,
    options?: CanvasMutationOptions,
  ): boolean {
    const next = updater(this.state.doc)
    if (next === this.state.doc) return false
    this.commit(next, options)
    return true
  }

  // ─── 事务:拖拽/连续输入只产生一条撤销记录 ───
  beginTransaction(): void {
    if (this.txSnapshot) return
    this.txSnapshot = cloneCanvasData(this.state.doc)
    this.txStartJson = serializeCanvasDocument(this.state.doc)
  }

  endTransaction(): void {
    if (!this.txSnapshot) return
    const snapshot = this.txSnapshot
    const startJson = this.txStartJson
    this.txSnapshot = null
    this.txStartJson = null
    if (startJson !== serializeCanvasDocument(this.state.doc)) {
      this.pushHistory(snapshot)
      this.state = {
        ...this.state,
        dirty: true,
        canUndo: true,
        canRedo: false,
        revision: this.state.revision + 1,
      }
      this.emit()
    }
  }

  cancelTransaction(): void {
    if (!this.txSnapshot) return
    const snapshot = this.txSnapshot
    this.txSnapshot = null
    this.txStartJson = null
    this.commit(snapshot, { history: false, dirty: this.state.dirty })
  }

  // ─── 文档生命周期 ───
  replaceDocument(
    document: CanvasDocument | unknown,
    options: { markClean?: boolean; resetHistory?: boolean } = {},
  ): void {
    const normalized = normalizeCanvasDocument(document)
    if (options.resetHistory !== false) {
      this.past = []
      this.future = []
      this.txSnapshot = null
      this.txStartJson = null
    }
    const markClean = options.markClean !== false
    this.state = {
      doc: normalized,
      selectedNodeIds: [],
      selectedEdgeId: null,
      dirty: !markClean,
      canUndo: this.past.length > 0,
      canRedo: this.future.length > 0,
      revision: this.state.revision + 1,
    }
    this.emit()
  }

  markClean(): void {
    if (!this.state.dirty) return
    this.emitState({ dirty: false }, false)
  }

  undo(): void {
    if (this.txSnapshot) this.endTransaction()
    const previous = this.past.pop()
    if (!previous) return
    this.future.push(cloneCanvasData(this.state.doc))
    const selection = this.cleanSelection(
      previous,
      this.state.selectedNodeIds,
      this.state.selectedEdgeId,
    )
    this.state = {
      doc: previous,
      ...selection,
      dirty: true,
      canUndo: this.past.length > 0,
      canRedo: true,
      revision: this.state.revision + 1,
    }
    this.emit()
  }

  redo(): void {
    if (this.txSnapshot) this.endTransaction()
    const next = this.future.pop()
    if (!next) return
    this.past.push(cloneCanvasData(this.state.doc))
    const selection = this.cleanSelection(
      next,
      this.state.selectedNodeIds,
      this.state.selectedEdgeId,
    )
    this.state = {
      doc: next,
      ...selection,
      dirty: true,
      canUndo: true,
      canRedo: this.future.length > 0,
      revision: this.state.revision + 1,
    }
    this.emit()
  }

  // ─── 标题/视口 ───
  setTitle(title: string): void {
    const clean = title.trim().slice(0, CANVAS_MAX_TITLE_LENGTH) || '未命名画布'
    if (clean === this.state.doc.title) return
    this.commit({ ...this.state.doc, title: clean })
  }

  setViewport(viewport: CanvasViewport, options: { dirty?: boolean } = {}): void {
    this.commit(setCanvasViewport(this.state.doc, viewport), {
      history: false,
      dirty: options.dirty,
    })
  }

  // ─── 节点 ───
  addNode(
    type: string,
    point: CanvasPoint,
    overrides: Partial<Omit<CanvasNode, 'type' | 'x' | 'y'>> = {},
  ): CanvasNode | null {
    if (this.state.doc.nodes.length >= 600) return null
    const node = createCanvasNode(type, point, overrides)
    const placement = findCanvasNodePlacement(this.state.doc.nodes, {
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
    })
    const placedNode: CanvasNode =
      placement.x === node.x && placement.y === node.y
        ? node
        : { ...node, x: placement.x, y: placement.y }
    const nextDocument = addCanvasNode(this.state.doc, placedNode)
    if (nextDocument === this.state.doc) return null
    this.commit(nextDocument)
    this.emitState({ selectedNodeIds: [placedNode.id], selectedEdgeId: null })
    return placedNode
  }

  updateNode(
    nodeId: string,
    patch: Partial<
      Pick<CanvasNode, 'title' | 'x' | 'y' | 'width' | 'height' | 'data' | 'locked' | 'accent'>
    >,
    options?: CanvasMutationOptions,
  ): void {
    this.mutate((doc) => updateCanvasNode(doc, nodeId, patch), options)
  }

  moveNodeTo(nodeId: string, x: number, y: number, options?: CanvasMutationOptions): void {
    const node = this.state.doc.nodes.find((item) => item.id === nodeId)
    if (!node || node.locked) return
    this.mutate((doc) => updateCanvasNode(doc, nodeId, { x, y }), options)
  }

  moveNodesBy(
    nodeIds: readonly string[],
    dx: number,
    dy: number,
    options?: CanvasMutationOptions,
  ): void {
    const movable = nodeIds.filter((id) => {
      const node = this.state.doc.nodes.find((item) => item.id === id)
      return Boolean(node && !node.locked)
    })
    if (movable.length === 0) return
    this.mutate((doc) => moveCanvasNodesBy(doc, movable, dx, dy), options)
  }

  resizeNode(nodeId: string, width: number, height: number, options?: CanvasMutationOptions): void {
    const node = this.state.doc.nodes.find((item) => item.id === nodeId)
    if (!node || node.locked) return
    this.mutate((doc) => updateCanvasNode(doc, nodeId, { width, height }), options)
  }

  setNodeData(
    nodeId: string,
    dataPatch: Record<string, unknown>,
    options?: CanvasMutationOptions,
  ): void {
    this.mutate((doc) => updateCanvasNodeData(doc, nodeId, dataPatch), options)
  }

  /** 运行「功能调用」节点:结果写回节点并推给下游,整次运行只产生一条撤销记录 */
  runActionNode(nodeId: string): CanvasActionNodeRunOutcome {
    const outcome = runCanvasActionNode(this.state.doc, nodeId)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /** 输出「功能界面」节点的界面上下文:写回节点并推给下游,整次输出只产生一条撤销记录 */
  runSurfaceNode(nodeId: string): CanvasSurfaceNodeRunOutcome {
    const outcome = runCanvasSurfaceNode(this.state.doc, nodeId)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /** 输出「画布样式」节点的样式上下文:写回节点并推给下游,整次输出只产生一条撤销记录 */
  runStyleNode(nodeId: string): CanvasStyleNodeRunOutcome {
    const outcome = runCanvasStyleNode(this.state.doc, nodeId)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /** 输出通用工作节点或 AI 面板节点的上下文:写回节点并推给下游,整次输出只产生一条撤销记录 */
  runNodeContext(nodeId: string): CanvasNodeContextRunOutcome {
    const outcome = runCanvasNodeContext(this.state.doc, nodeId)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /**
   * 运行全站能力节点:参数就绪时真实调用对应 Agent 工具并把执行结果写回节点与下游,
   * 未就绪时回退输出能力上下文;执行中显示 running,整次调用(含执行中状态)只产生一条撤销记录。
   */
  async invokeSiteCapabilityNode(
    nodeId: string,
    invoke: CanvasCapabilityToolInvoker,
  ): Promise<CanvasSiteCapabilityRunOutcome> {
    const plan = prepareCanvasSiteCapabilityInvocation(this.state.doc, nodeId)
    if (!plan.ok) return this.runNodeContext(nodeId)
    this.beginTransaction()
    try {
      this.mutate(
        (doc) =>
          updateCanvasNodeData(doc, nodeId, {
            runStatus: 'running',
            runSummary: `正在调用能力：${plan.title}（${plan.tool}）`,
            runError: '',
            lastRunAt: new Date().toISOString(),
          }),
        { history: false },
      )
      const execution = await invokeCanvasSiteCapability(
        { tool: plan.tool, args: plan.args },
        invoke,
      )
      const outcome = recordCanvasSiteCapabilityExecution(this.state.doc, nodeId, execution)
      this.mutate(() => outcome.document, { history: false })
      return outcome
    } finally {
      this.endTransaction()
    }
  }

  /** 输出「文本/脚本/图片/视频/音频/文件」内容节点的上下文:写回节点并推给下游,整次输出只产生一条撤销记录 */
  runContentNode(nodeId: string): CanvasContentNodeRunOutcome {
    const outcome = runCanvasContentNode(this.state.doc, nodeId)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /** 一键运行节点链路:按上游→下游顺序运行所选节点及其可运行上游,整次只产生一条撤销记录 */
  runNodeChain(nodeIds?: readonly string[]): CanvasNodeChainRunOutcome {
    const outcome = runCanvasNodeChain(this.state.doc, nodeIds)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  /** 带全站能力真实调用的一键链路运行:就绪的 site:capability 节点会调用 Agent 工具并写回执行结果 */
  async runNodeChainWithCapabilities(
    nodeIds: readonly string[] | undefined,
    invoke: CanvasCapabilityToolInvoker,
  ): Promise<CanvasNodeChainRunOutcome> {
    const outcome = await runCanvasNodeChainWithCapabilities(this.state.doc, nodeIds, invoke)
    if (outcome.document !== this.state.doc) this.commit(outcome.document)
    return outcome
  }

  removeNodes(nodeIds: readonly string[]): void {
    if (nodeIds.length === 0) return
    this.mutate((doc) => removeCanvasNodes(doc, nodeIds))
  }

  duplicateNode(nodeId: string): CanvasNode | null {
    const result = duplicateCanvasNode(this.state.doc, nodeId)
    if (!result.node) return null
    this.commit(result.document)
    this.emitState({ selectedNodeIds: [result.node.id], selectedEdgeId: null })
    return result.node
  }

  bringNodeToFront(nodeId: string): void {
    const topZ = this.state.doc.nodes.reduce((max, node) => Math.max(max, node.z), 0)
    this.mutate((doc) => updateCanvasNode(doc, nodeId, { z: topZ + 1 }))
  }

  // ─── 批量整理(多选对齐/分布/自动排版/复制/锁定) ───
  alignSelected(mode: CanvasAlignMode): void {
    const ids = this.state.selectedNodeIds
    if (ids.length < 2) return
    this.mutate((doc) => alignCanvasNodes(doc, ids, mode))
  }

  distributeSelected(axis: CanvasDistributeAxis): void {
    const ids = this.state.selectedNodeIds
    if (ids.length < 3) return
    this.mutate((doc) => distributeCanvasNodes(doc, ids, axis))
  }

  /** 多选时整理选中节点,否则整理整张画布的可移动节点 */
  autoLayoutNodes(mode: CanvasAutoLayoutMode, options?: CanvasAutoLayoutOptions): void {
    const ids = this.state.selectedNodeIds.length >= 2 ? this.state.selectedNodeIds : undefined
    this.mutate((doc) => autoLayoutCanvasNodes(doc, ids, mode, options))
  }

  duplicateSelected(): CanvasNode[] {
    const ids = this.state.selectedNodeIds
    if (ids.length === 0) return []
    const result = duplicateCanvasNodes(this.state.doc, ids)
    if (result.nodes.length === 0) return []
    this.commit(result.document)
    this.emitState({
      selectedNodeIds: result.nodes.map((node) => node.id),
      selectedEdgeId: null,
    })
    return result.nodes
  }

  setSelectedLocked(locked: boolean): void {
    const ids = this.state.selectedNodeIds
    if (ids.length === 0) return
    this.mutate((doc) => setCanvasNodesLocked(doc, ids, locked))
  }

  /** 删除当前选择:优先删选中的节点(及其连线),没有节点时删选中的连线 */
  removeSelected(): void {
    const ids = this.state.selectedNodeIds
    if (ids.length > 0) {
      this.removeNodes(ids)
      return
    }
    if (this.state.selectedEdgeId) this.removeEdge(this.state.selectedEdgeId)
  }

  selectAllNodes(): void {
    this.selectNodes(this.state.doc.nodes.map((node) => node.id))
  }

  // ─── 连线 ───
  connect(
    source: string,
    target: string,
    options?: { sourcePort?: string; targetPort?: string },
  ): CanvasEdge | null {
    const result = addCanvasEdge(this.state.doc, source, target, options)
    if (!result.edge) return null
    this.commit(result.document)
    this.emitState({ selectedEdgeId: result.edge.id })
    return result.edge
  }

  removeEdge(edgeId: string): void {
    this.mutate((doc) => removeCanvasEdge(doc, edgeId))
  }

  // ─── 选择 ───
  selectNodes(nodeIds: readonly string[]): void {
    const valid = new Set(this.state.doc.nodes.map((node) => node.id))
    const next = Array.from(new Set(nodeIds.filter((id) => valid.has(id))))
    const same =
      next.length === this.state.selectedNodeIds.length &&
      next.every((id, index) => id === this.state.selectedNodeIds[index])
    if (same && this.state.selectedEdgeId === null) return
    this.emitState({ selectedNodeIds: next, selectedEdgeId: null }, false)
  }

  selectNode(nodeId: string | null, additive = false): void {
    if (!nodeId) {
      this.clearSelection()
      return
    }
    if (!additive) {
      this.selectNodes([nodeId])
      return
    }
    const exists = this.state.selectedNodeIds.includes(nodeId)
    this.selectNodes(
      exists
        ? this.state.selectedNodeIds.filter((id) => id !== nodeId)
        : [...this.state.selectedNodeIds, nodeId],
    )
  }

  selectEdge(edgeId: string | null): void {
    if (this.state.selectedEdgeId === edgeId && this.state.selectedNodeIds.length === 0) return
    this.emitState({ selectedEdgeId: edgeId, selectedNodeIds: [] }, false)
  }

  clearSelection(): void {
    if (this.state.selectedNodeIds.length === 0 && this.state.selectedEdgeId === null) return
    this.emitState({ selectedNodeIds: [], selectedEdgeId: null }, false)
  }

  // ─── AI 面板组件批量导入 ───
  importAiPanelComponents(): number {
    const result = appendMissingAiPanelNodes(this.state.doc)
    if (result.added === 0) return 0
    this.commit(result.document)
    return result.added
  }

  /** 供适配层恢复文档内容(保持当前撤销栈;直接替换 doc) */
  restoreDocument(document: CanvasDocument): void {
    this.commit(normalizeCanvasDocument(document), { history: true })
  }

  createEdgeId(): string {
    return createCanvasId('edge')
  }
}

export function createCanvasStore(initial?: CanvasDocument): CanvasStore {
  return new CanvasStore(initial)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
