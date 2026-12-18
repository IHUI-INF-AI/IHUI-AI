// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
  type NodeTypes,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  CANVAS_MAX_ZOOM,
  CANVAS_MIN_ZOOM,
  CanvasSyncController,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasStore,
  createStarterCanvasDocument,
  getCanvasNodeSpec,
  screenToWorld,
  useCanvasStoreState,
  useCanvasSyncState,
  viewportForPinch,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { CanvasWorkbenchContext, type CanvasWorkbenchContextValue } from './canvas-context'
import { CanvasNodeCard, type CanvasFlowNode } from './canvas-node-card'
import { CanvasSidebar } from './canvas-sidebar'
import { CanvasInspector } from './canvas-inspector'
import { CanvasToolbar } from './canvas-toolbar'
import { webCanvasSyncAdapter } from './web-canvas-adapter'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const nodeTypes: NodeTypes = { ihuiCanvasNode: CanvasNodeCard }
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
    dragHandle: '.canvas-node-drag-handle',
  }
}

/** Web 端 LibTV 风格无限画布工作台(与 RN 共用 shared/canvas 的文档模型与同步控制器) */
export function InfiniteCanvasWorkbench({ onSwitchToDag }: { onSwitchToDag: () => void }) {
  const t = useTranslations('canvasWorkbench')
  const tRef = React.useRef(t)
  tRef.current = t
  const store = React.useMemo(() => createCanvasStore(createStarterCanvasDocument()), [])
  const controller = React.useMemo(
    () => new CanvasSyncController(store, webCanvasSyncAdapter),
    [store],
  )
  const { doc, selectedNodeIds, selectedEdgeId, dirty, canUndo, canRedo } = useCanvasStoreState(store)
  const sync = useCanvasSyncState(controller)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const rfNodeCacheRef = React.useRef(new Map<string, RfNodeCacheEntry>())
  const [paletteOpen, setPaletteOpen] = React.useState(true)

  const beginEdit = React.useCallback(() => store.beginTransaction(), [store])
  const endEdit = React.useCallback(() => store.endTransaction(), [store])
  const ctx = React.useMemo<CanvasWorkbenchContextValue>(
    () => ({ store, beginEdit, endEdit }),
    [store, beginEdit, endEdit],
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

  const rfEdges = React.useMemo<Edge[]>(
    () =>
      doc.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        selected: selectedEdgeId === edge.id,
        animated: selectedEdgeId === edge.id,
        style: { strokeWidth: selectedEdgeId === edge.id ? 2.2 : 1.5 },
      })),
    [doc.edges, selectedEdgeId],
  )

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
      toast.info(tRef.current('conflictChooseFirst'))
      return
    }
    if (controller.getState().currentProjectId) {
      const saved = await controller.saveNow()
      if (saved) toast.success(tRef.current('saved'))
      return
    }
    try {
      await controller.createProject(store.getState().doc.title, store.getState().doc)
      toast.success(tRef.current('savedToCloud'))
    } catch {
      /* 错误状态由同步状态条与底部提示条展示 */
    }
  }, [controller, store])

  // 首次进入:拉取我的画布 → 打开最近一份;无画布且带 ?panel=all 时直接新建 AI 面板全量画布
  React.useEffect(() => {
    controller.start({ autoRefresh: false })
    let cancelled = false
    const boot = async () => {
      const projects = await controller.refreshProjects()
      if (cancelled) return
      const panel = new URLSearchParams(window.location.search).get('panel')
      const failed = Boolean(controller.getState().error) && projects.length === 0
      if (failed) {
        if (panel === 'all') {
          store.replaceDocument(createAiPanelBoardDocument(), { markClean: false, resetHistory: true })
        }
        return
      }
      if (projects.length > 0) {
        await controller.openProject(projects[0]!.id)
        if (cancelled) return
        if (panel === 'all') {
          const added = store.importAiPanelComponents()
          if (added > 0) await controller.saveNow()
        } else if (panel) {
          addNodeAtViewportCenter(`ai-panel:${panel}`)
          await controller.saveNow()
        }
        return
      }
      if (panel === 'all') {
        store.replaceDocument(createAiPanelBoardDocument(), { markClean: false, resetHistory: true })
        try {
          await controller.createProject(tRef.current('boardName'), store.getState().doc)
        } catch {
          /* 保持本地草稿,登录/网络恢复后可点保存 */
        }
      } else if (panel) {
        addNodeAtViewportCenter(`ai-panel:${panel}`)
        try {
          await controller.createProject(store.getState().doc.title, store.getState().doc)
        } catch {
          /* 保持本地草稿 */
        }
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
  }, [controller, store, addNodeAtViewportCenter])

  // 快捷键:Ctrl/⌘+Z 撤销、Shift+Ctrl/⌘+Z / Ctrl+Y 重做、Ctrl/⌘+S 保存、Esc 取消选择
  React.useEffect(() => {
    pushOverlay(INFINITE_CANVAS_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }
      const mod = event.metaKey || event.ctrlKey
      const key = event.key.toLowerCase()
      if (mod && key === 'z') {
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
      store.connect(connection.source, connection.target, {
        sourcePort: connection.sourceHandle ?? 'out',
        targetPort: connection.targetHandle ?? 'in',
      })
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
    const starter = createStarterCanvasDocument(tRef.current('starterName'))
    try {
      await controller.createProject(tRef.current('starterName'), starter)
      toast.success(tRef.current('createdStarter'))
    } catch {
      store.replaceDocument(starter, { markClean: false, resetHistory: true })
    }
  }, [controller, store])

  const handleCreateAiBoard = React.useCallback(async () => {
    const board = createAiPanelBoardDocument()
    try {
      await controller.createProject(tRef.current('boardName'), board)
      toast.success(tRef.current('createdBoard'))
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
            toast.error(tRef.current('switchCancelled'))
            return
          }
        }
      }
      await controller.openProject(id)
    },
    [controller, store],
  )

  const handleDeleteProject = React.useCallback(
    async (id: string) => {
      const wasCurrent = controller.getState().currentProjectId === id
      const ok = await controller.deleteProject(id)
      if (!ok) {
        toast.error(tRef.current('deleteFailed'))
        return
      }
      if (wasCurrent) {
        store.replaceDocument(createStarterCanvasDocument(), { markClean: true, resetHistory: true })
      }
      toast.success(tRef.current('deleted'))
    },
    [controller, store],
  )

  const handleImportAiPanels = React.useCallback(() => {
    const added = store.importAiPanelComponents()
    if (added > 0) toast.success(tRef.current('importedCount', { count: added }))
    else toast.info(tRef.current('allImported'))
  }, [store])

  const selectedNode =
    selectedNodeIds.length === 1
      ? (doc.nodes.find((node) => node.id === selectedNodeIds[0]) ?? null)
      : null
  const hasProject = Boolean(sync.currentProjectId)

  return (
    <CanvasWorkbenchContext.Provider value={ctx}>
      <div className="flex flex-col gap-3 px-4 py-4">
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
          onImportAiPanels={handleImportAiPanels}
          onSave={() => void handleSave()}
          dirty={dirty}
          hasProject={hasProject}
          sync={sync}
          onSwitchToDag={onSwitchToDag}
        />

        <div
          ref={containerRef}
          data-testid="infinite-canvas"
          className="relative h-[calc(100vh-210px)] min-h-[520px] overflow-hidden rounded-lg bg-card"
        >
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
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
            fitView={false}
            minZoom={CANVAS_MIN_ZOOM}
            maxZoom={CANVAS_MAX_ZOOM}
            deleteKeyCode={['Backspace', 'Delete']}
            multiSelectionKeyCode="Shift"
            zoomOnDoubleClick={false}
            proOptions={{ hideAttribution: true }}
            className="bg-background [&_.react-flow__attribution]:!bg-transparent"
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
              className="!rounded-lg !border !border-line-container !bg-card"
              maskColor="rgba(127,127,127,0.12)"
            />
          </ReactFlow>

          {paletteOpen && (
            <CanvasSidebar
              projects={sync.projects}
              currentProjectId={sync.currentProjectId}
              onOpenProject={(id) => void handleOpenProject(id)}
              onCreateStarter={() => void handleCreateStarter()}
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

          {doc.nodes.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <p className="rounded-lg bg-card px-4 py-2 text-body text-muted-foreground shadow-elevation-sm">
                {t('emptyHint')}
              </p>
            </div>
          )}

          {sync.status === 'conflict' && (
            <div className="absolute bottom-4 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg border border-line-container-strong bg-card px-3 py-2 shadow-elevation-md">
              <span className="text-label text-foreground">{sync.error ?? t('remoteUpdated')}</span>
              <Button type="button" size="sm" onClick={() => void controller.overwriteRemote()}>
                {t('overwriteRemote')}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void controller.adoptRemote()}>
                {t('adoptRemote')}
              </Button>
            </div>
          )}

          {sync.status === 'error' && (
            <div className="absolute bottom-4 left-1/2 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-lg border border-line-container-strong bg-card px-3 py-2 shadow-elevation-md">
              <span className="truncate text-label text-destructive">{sync.error ?? t('saveFailed')}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  if (controller.getState().currentProjectId) void controller.saveNow()
                  else void handleSave()
                }}
              >
                {t('retry')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </CanvasWorkbenchContext.Provider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
