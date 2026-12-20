// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type EdgeTypes,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  CANVAS_AI_REFRESH_EVENT,
  CANVAS_GRID_GAP,
  CANVAS_MAX_ZOOM,
  CANVAS_MIN_ZOOM,
  CanvasSyncController,
  autoLayoutGridTargets,
  canvasEdgeToneHexes,
  canvasToneHexOfNode,
  chooseAutoLayoutColumns,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasStore,
  createStarterCanvasDocument,
  createWorkflowCanvasDocument,
  getCanvasNodeSpec,
  isCanvasPortConnectionAllowed,
  screenToWorld,
  useCanvasStoreState,
  useCanvasSyncState,
  viewportForPinch,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { CanvasWorkbenchContext, type CanvasWorkbenchContextValue } from './canvas-context'
import { CanvasEdge, type CanvasFlowEdge } from './canvas-edge'
import { CanvasNodeCard, type CanvasFlowNode } from './canvas-node-card'
import { CanvasSidebar } from './canvas-sidebar'
import { CanvasInspector } from './canvas-inspector'
import { CanvasSelectionBar } from './canvas-selection-bar'
import { CanvasToolbar } from './canvas-toolbar'
import { webCanvasSyncAdapter } from './web-canvas-adapter'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const nodeTypes: NodeTypes = { ihuiCanvasNode: CanvasNodeCard }
const edgeTypes: EdgeTypes = { canvasEdge: CanvasEdge }
const INFINITE_CANVAS_OVERLAY_ID = 'infinite-canvas-workbench'

interface RfNodeCacheEntry {
  node: CanvasNode
  selected: boolean
  rf: CanvasFlowNode
}

function buildFlowNode(node: CanvasNode, selected: boolean): CanvasFlowNode {
  return {
    id: node.id,
    type: 'ihuiCanvasNode',
    position: { x: node.x, y: node.y },
    width: node.width,
    height: node.height,
    style: { width: node.width, height: node.height },
    data: { node },
    selected,
    zIndex: node.z,
    draggable: !node.locked,
    dragHandle: '.canvas-node-drag-handle',
  }
}

/**
 * AI 面板内嵌无限画布工作台(2026-12-19 李总定档:全项目唯一画布宿主在 AI 面板内,
 * 不再作为独立页面或右侧工作区出现)。与 RN 共用 shared/canvas 的文档模型与同步控制器。
 */
export function InfiniteCanvasWorkbench() {
  const store = React.useMemo(() => createCanvasStore(createAiPanelBoardDocument()), [])
  const controller = React.useMemo(
    () => new CanvasSyncController(store, webCanvasSyncAdapter, { pollIntervalMs: 2500 }),
    [store],
  )
  const { doc, selectedNodeIds, selectedEdgeId, dirty, canUndo, canRedo } =
    useCanvasStoreState(store)
  const sync = useCanvasSyncState(controller)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const rfNodeCacheRef = React.useRef(new Map<string, RfNodeCacheEntry>())
  const [paletteOpen, setPaletteOpen] = React.useState(false)

  const beginEdit = React.useCallback(() => store.beginTransaction(), [store])
  const endEdit = React.useCallback(() => store.endTransaction(), [store])
  const autoLayoutGrid = React.useCallback(() => {
    const state = store.getState()
    const targets = autoLayoutGridTargets(state.doc, state.selectedNodeIds)
    const el = containerRef.current
    const columns = chooseAutoLayoutColumns(targets, {
      gap: CANVAS_GRID_GAP,
      viewportWidth: el?.clientWidth,
      viewportHeight: el?.clientHeight,
    })
    store.autoLayoutNodes('grid', { columns, gap: CANVAS_GRID_GAP })
    if (el && el.clientWidth > 0 && el.clientHeight > 0) {
      store.setViewport(
        computeFitViewport(store.getState().doc.nodes, el.clientWidth, el.clientHeight, 72),
      )
    }
  }, [store])
  const ctx = React.useMemo<CanvasWorkbenchContextValue>(
    () => ({ store, beginEdit, endEdit, autoLayoutGrid }),
    [store, beginEdit, endEdit, autoLayoutGrid],
  )

  const rfNodes = React.useMemo<CanvasFlowNode[]>(() => {
    const cache = rfNodeCacheRef.current
    const alive = new Set<string>()
    const result = doc.nodes.map((node) => {
      alive.add(node.id)
      const selected = selectedNodeIds.includes(node.id)
      const cached = cache.get(node.id)
      if (cached && cached.node === node && cached.selected === selected) return cached.rf
      const rf = buildFlowNode(node, selected)
      cache.set(node.id, { node, selected, rf })
      return rf
    })
    for (const key of cache.keys()) {
      if (!alive.has(key)) cache.delete(key)
    }
    return result
  }, [doc.nodes, selectedNodeIds])

  const rfEdges = React.useMemo<Edge[]>(() => {
    const nodeById = new Map(doc.nodes.map((node) => [node.id, node]))
    return doc.edges.map((edge) => {
      const tones = canvasEdgeToneHexes(nodeById.get(edge.source), nodeById.get(edge.target))
      const flowEdge: CanvasFlowEdge = {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'canvasEdge',
        selected: selectedEdgeId === edge.id,
        data: { fromToneHex: tones.from, toToneHex: tones.to },
      }
      return flowEdge
    })
  }, [doc.edges, doc.nodes, selectedEdgeId])

  const addNodeAtLocalPoint = React.useCallback(
    (type: string, local: { x: number; y: number }) => {
      const viewport = store.getState().doc.viewport
      const world = screenToWorld(local, viewport)
      const spec = getCanvasNodeSpec(type)
      const cascade = (store.getState().doc.nodes.length % 8) * 20
      store.addNode(type, {
        x: world.x - spec.defaultWidth / 2 + cascade,
        y: world.y - spec.defaultHeight / 2 + cascade,
      })
    },
    [store],
  )

  const addNodeAtViewportCenter = React.useCallback(
    (type: string) => {
      const el = containerRef.current
      addNodeAtLocalPoint(type, {
        x: (el?.clientWidth ?? 1000) / 2,
        y: (el?.clientHeight ?? 640) / 2,
      })
    },
    [addNodeAtLocalPoint],
  )

  const handleFitView = React.useCallback(() => {
    const el = containerRef.current
    const nodes = store.getState().doc.nodes
    store.setViewport(
      computeFitViewport(nodes, el?.clientWidth ?? 1200, el?.clientHeight ?? 700, 72),
    )
  }, [store])

  const handleZoomBy = React.useCallback(
    (factor: number) => {
      const el = containerRef.current
      const center = { x: (el?.clientWidth ?? 1000) / 2, y: (el?.clientHeight ?? 640) / 2 }
      store.setViewport(viewportForPinch(store.getState().doc.viewport, center, center, factor))
    },
    [store],
  )

  const handleSave = React.useCallback(async () => {
    if (controller.getState().status === 'conflict') {
      toast.info('请先在画布下方选择保留本地或采用云端版本')
      return
    }
    if (controller.getState().currentProjectId) {
      const saved = await controller.saveNow()
      if (saved) toast.success('画布已保存')
      return
    }
    try {
      await controller.createProject(store.getState().doc.title, store.getState().doc)
      toast.success('画布已保存到云端')
    } catch {
      /* 错误状态由同步状态条与底部提示条展示 */
    }
  }, [controller, store])

  // 首次进入:拉取「AI 面板画布」→ 打开并补齐全部 AI 面板组件;
  // 没有云端画布(或未登录/网络不可用)时以本地 AI 面板全量画布起步,不依赖 URL 参数与页面路由。
  React.useEffect(() => {
    controller.start({ autoRefresh: false })
    let cancelled = false
    const AI_BOARD_TITLE = 'AI 面板画布'
    const boot = async () => {
      const projects = await controller.refreshProjects()
      if (cancelled) return
      const board = projects.find((project) => project.title === AI_BOARD_TITLE)
      if (board) {
        await controller.openProject(board.id)
        if (cancelled) return
        void webCanvasSyncAdapter.activateProject(board.id).catch(() => null)
        const added = store.importAiPanelComponents()
        if (added > 0) await controller.saveNow()
        return
      }
      // 先落本地全量画布,保证未登录/接口失败时画布也不空白
      store.replaceDocument(createAiPanelBoardDocument(), {
        markClean: false,
        resetHistory: true,
      })
      if (controller.getState().error) return
      try {
        const created = await controller.createProject(AI_BOARD_TITLE, store.getState().doc)
        if (created && !cancelled) {
          void webCanvasSyncAdapter.activateProject(created.id).catch(() => null)
        }
      } catch {
        /* 保持本地草稿,登录/网络恢复后可点保存 */
      }
    }
    void boot()
    const onFocus = () => {
      void controller.handleFocus()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void controller.handleFocus()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
      controller.dispose()
    }
  }, [controller, store])

  // 快捷键:Ctrl/⌘+Z 撤销、Shift+Ctrl/⌘+Z / Ctrl+Y 重做、Ctrl/⌘+S 保存、Esc 取消选择
  React.useEffect(() => {
    pushOverlay(INFINITE_CANVAS_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 'a') {
        event.preventDefault()
        window.getSelection()?.removeAllRanges()
        store.selectAllNodes()
      } else if (mod && key === 'd') {
        event.preventDefault()
        store.duplicateSelected()
      } else if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) store.redo()
        else store.undo()
      } else if (mod && key === 'y') {
        event.preventDefault()
        store.redo()
      } else if (mod && key === 's') {
        event.preventDefault()
        void handleSave()
      } else if (event.key === 'Escape') {
        if (!isTopOverlay(INFINITE_CANVAS_OVERLAY_ID)) return
        store.clearSelection()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      popOverlay(INFINITE_CANVAS_OVERLAY_ID)
    }
  }, [store, handleSave])

  const dragEditingRef = React.useRef(false)
  const handleNodeDragStart = React.useCallback(() => {
    if (dragEditingRef.current) return
    dragEditingRef.current = true
    store.beginTransaction()
  }, [store])
  const handleNodeDragStop = React.useCallback(() => {
    if (!dragEditingRef.current) return
    dragEditingRef.current = false
    window.setTimeout(() => store.endTransaction(), 0)
  }, [store])

  const handleNodesChange = React.useCallback(
    (changes: NodeChange<CanvasFlowNode>[]) => {
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          store.moveNodeTo(change.id, change.position.x, change.position.y, { history: false })
        } else if (change.type === 'remove') {
          store.removeNodes([change.id])
        }
      }
    },
    [store],
  )

  const handleEdgesChange = React.useCallback(
    (changes: EdgeChange[]) => {
      for (const change of changes) {
        if (change.type === 'remove') store.removeEdge(change.id)
      }
    },
    [store],
  )

  const handleConnect = React.useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return
      const sourcePort = connection.sourceHandle ?? 'out'
      const targetPort = connection.targetHandle ?? 'in'
      const current = store.getState().doc.nodes
      const sourceNode = current.find((node) => node.id === connection.source)
      const targetNode = current.find((node) => node.id === connection.target)
      if (
        sourceNode &&
        targetNode &&
        !isCanvasPortConnectionAllowed(sourceNode.type, sourcePort, targetNode.type, targetPort)
      ) {
        toast.error('端口类型不匹配，无法连接这两个节点')
        return
      }
      store.connect(connection.source, connection.target, { sourcePort, targetPort })
    },
    [store],
  )

  const handleNodeClick = React.useCallback(
    (event: React.MouseEvent, node: CanvasFlowNode) => {
      store.selectNode(node.id, event.shiftKey)
    },
    [store],
  )

  const handleEdgeClick = React.useCallback(
    (_event: React.MouseEvent, edge: Edge) => {
      store.selectEdge(edge.id)
    },
    [store],
  )

  const handlePaneClick = React.useCallback(
    (event: React.MouseEvent) => {
      if (event.detail === 2) {
        const rect = containerRef.current?.getBoundingClientRect()
        if (rect) {
          addNodeAtLocalPoint('text', { x: event.clientX - rect.left, y: event.clientY - rect.top })
          return
        }
      }
      store.clearSelection()
    },
    [store, addNodeAtLocalPoint],
  )

  const handleCreateStarter = React.useCallback(async () => {
    const starter = createStarterCanvasDocument('新的画布')
    try {
      const created = await controller.createProject('新的画布', starter)
      if (created) void webCanvasSyncAdapter.activateProject(created.id).catch(() => null)
      toast.success('已创建新画布')
    } catch {
      store.replaceDocument(starter, { markClean: false, resetHistory: true })
    }
  }, [controller, store])

  const handleCreateWorkflow = React.useCallback(async () => {
    const workflow = createWorkflowCanvasDocument('工作流画布')
    try {
      const created = await controller.createProject('工作流画布', workflow)
      if (created) void webCanvasSyncAdapter.activateProject(created.id).catch(() => null)
      toast.success('已创建工作流画布:来源、上下文、触发、智能体、文档与审批已连好')
    } catch {
      store.replaceDocument(workflow, { markClean: false, resetHistory: true })
    }
  }, [controller, store])

  const handleCreateAiBoard = React.useCallback(async () => {
    const board = createAiPanelBoardDocument()
    try {
      const created = await controller.createProject('AI 面板画布', board)
      if (created) void webCanvasSyncAdapter.activateProject(created.id).catch(() => null)
      toast.success('已创建 AI 面板画布:全部组件已放到画布上')
    } catch {
      store.replaceDocument(board, { markClean: false, resetHistory: true })
    }
  }, [controller, store])

  const handleOpenProject = React.useCallback(
    async (id: string) => {
      const currentId = controller.getState().currentProjectId
      if (currentId && currentId !== id && store.getState().dirty) {
        const saved = await controller.saveNow()
        if (!saved) {
          const status = controller.getState().status
          if (status === 'conflict' || status === 'error') {
            toast.error('当前画布尚未保存成功,已取消切换')
            return
          }
        }
      }
      const opened = await controller.openProject(id)
      if (opened) void webCanvasSyncAdapter.activateProject(id).catch(() => null)
    },
    [controller, store],
  )

  // AI 自动操作同步:监听画布对话节点完成事件立即刷新;并定期对齐服务端活跃画布,
  // 这样用户在对话里让 AI “新建一个画布”后,画布宿主会自动切到 AI 正在操作的那一张。
  React.useEffect(() => {
    let syncing = false
    const syncFromServer = async () => {
      if (syncing) return
      syncing = true
      try {
        const activeId = await webCanvasSyncAdapter.getActiveProjectId().catch(() => null)
        const currentId = controller.getState().currentProjectId
        if (activeId && activeId !== currentId) {
          await handleOpenProject(activeId)
          return
        }
        await controller.handleFocus()
      } finally {
        syncing = false
      }
    }
    const onAiRefresh = () => {
      void syncFromServer()
    }
    window.addEventListener(CANVAS_AI_REFRESH_EVENT, onAiRefresh)
    const timer = window.setInterval(() => {
      void syncFromServer()
    }, 4000)
    return () => {
      window.removeEventListener(CANVAS_AI_REFRESH_EVENT, onAiRefresh)
      window.clearInterval(timer)
    }
  }, [controller, handleOpenProject])

  const handleDeleteProject = React.useCallback(
    async (id: string) => {
      const wasCurrent = controller.getState().currentProjectId === id
      const ok = await controller.deleteProject(id)
      if (!ok) {
        toast.error('删除画布失败')
        return
      }
      if (wasCurrent) {
        store.replaceDocument(createAiPanelBoardDocument(), {
          markClean: true,
          resetHistory: true,
        })
      }
      toast.success('画布已删除')
    },
    [controller, store],
  )

  const handleImportAiPanels = React.useCallback(() => {
    const added = store.importAiPanelComponents()
    if (added > 0) toast.success(`已导入 ${added} 个 AI 面板组件`)
    else toast.info('AI 面板组件已经全部在画布中')
  }, [store])

  const selectedNode =
    selectedNodeIds.length === 1
      ? (doc.nodes.find((node) => node.id === selectedNodeIds[0]) ?? null)
      : null
  const hasProject = Boolean(sync.currentProjectId)

  return (
    <CanvasWorkbenchContext.Provider value={ctx}>
      <div
        className="flex h-full min-h-0 flex-col gap-2 px-2 pb-2 pt-1"
        data-testid="ai-panel-infinite-canvas"
      >
        <CanvasToolbar
          title={doc.title}
          onTitleChange={(title) => store.setTitle(title)}
          onTitleEditStart={beginEdit}
          onTitleEditEnd={endEdit}
          paletteOpen={paletteOpen}
          onTogglePalette={() => setPaletteOpen((open) => !open)}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={() => store.undo()}
          onRedo={() => store.redo()}
          zoomPercent={Math.round(doc.viewport.zoom * 100)}
          onZoomOut={() => handleZoomBy(1 / 1.2)}
          onZoomIn={() => handleZoomBy(1.2)}
          onFitView={handleFitView}
          onAutoLayout={autoLayoutGrid}
          onImportAiPanels={handleImportAiPanels}
          onSave={() => void handleSave()}
          dirty={dirty}
          hasProject={hasProject}
          sync={sync}
          compact
        />

        <div
          ref={containerRef}
          data-testid="infinite-canvas"
          className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-line-container bg-master-canvas"
        >
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onlyRenderVisibleElements
            viewport={doc.viewport}
            onViewportChange={(viewport) => store.setViewport(viewport)}
            onNodesChange={handleNodesChange}
            onEdgesChange={handleEdgesChange}
            onConnect={handleConnect}
            onNodeClick={handleNodeClick}
            onEdgeClick={handleEdgeClick}
            onPaneClick={handlePaneClick}
            onNodeDragStart={handleNodeDragStart}
            onNodeDragStop={handleNodeDragStop}
            connectionLineType={ConnectionLineType.Bezier}
            connectionLineStyle={{
              stroke: 'var(--color-line-selected)',
              strokeWidth: 2,
              strokeLinecap: 'round',
            }}
            connectionRadius={24}
            fitView={false}
            minZoom={CANVAS_MIN_ZOOM}
            maxZoom={CANVAS_MAX_ZOOM}
            deleteKeyCode={['Backspace', 'Delete']}
            multiSelectionKeyCode="Shift"
            zoomOnDoubleClick={false}
            proOptions={{ hideAttribution: true }}
            className="bg-master-canvas [&_.react-flow__attribution]:!bg-transparent"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1}
              color="var(--color-line-container)"
            />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) => {
                const data = node.data as { node?: CanvasNode } | undefined
                return data?.node ? canvasToneHexOfNode(data.node) : 'var(--color-muted-foreground)'
              }}
              nodeStrokeWidth={0}
              style={{ width: 84, height: 54 }}
              className="!rounded-lg !border !border-line-container !bg-card !opacity-90 !transition-opacity hover:!opacity-100"
              maskColor="rgba(127,127,127,0.12)"
            />
          </ReactFlow>

          {paletteOpen && (
            <CanvasSidebar
              projects={sync.projects}
              currentProjectId={sync.currentProjectId}
              onOpenProject={(id) => void handleOpenProject(id)}
              onCreateStarter={() => void handleCreateStarter()}
              onCreateWorkflow={() => void handleCreateWorkflow()}
              onCreateAiBoard={() => void handleCreateAiBoard()}
              onDeleteProject={(id) => void handleDeleteProject(id)}
              onImportAiPanels={handleImportAiPanels}
              onAddNode={addNodeAtViewportCenter}
              onClose={() => setPaletteOpen(false)}
            />
          )}

          {selectedNode && (
            <CanvasInspector
              node={selectedNode}
              onClose={() => store.clearSelection()}
              onDelete={() => store.removeNodes([selectedNode.id])}
              onDuplicate={() => store.duplicateNode(selectedNode.id)}
              onBringToFront={() => store.bringNodeToFront(selectedNode.id)}
            />
          )}

          <CanvasSelectionBar offsetLeft={paletteOpen ? 264 : 0} />

          {doc.nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="rounded-lg bg-card px-4 py-2 text-body text-muted-foreground shadow-elevation-sm">
                双击空白处添加文本节点,或从左侧物料库添加节点 / 工作流模板 / AI 面板组件
              </p>
            </div>
          )}

          {sync.status === 'conflict' && (
            <div className="absolute bottom-4 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg border border-line-container-strong bg-card px-3 py-2 shadow-elevation-md">
              <span className="text-label text-foreground">
                {sync.error ?? '云端画布已有更新版本'}
              </span>
              <Button type="button" size="sm" onClick={() => void controller.overwriteRemote()}>
                保留本地并覆盖云端
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void controller.adoptRemote()}
              >
                采用云端版本
              </Button>
            </div>
          )}

          {sync.status === 'error' && (
            <div className="absolute bottom-4 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-lg border border-line-container-strong bg-card px-3 py-2 shadow-elevation-md">
              <span className="truncate text-label text-destructive">
                {sync.error ?? '保存失败'}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (controller.getState().currentProjectId) void controller.saveNow()
                  else void handleSave()
                }}
              >
                重试
              </Button>
            </div>
          )}
        </div>
      </div>
    </CanvasWorkbenchContext.Provider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
