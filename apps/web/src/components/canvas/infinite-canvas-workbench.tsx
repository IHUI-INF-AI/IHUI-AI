// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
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
  CANVAS_AI_ACTIVITY_EVENT,
  CANVAS_AI_REFRESH_EVENT,
  CANVAS_GRID_GAP,
  CANVAS_MAX_ZOOM,
  CANVAS_MIN_ZOOM,
  CanvasSyncController,
  autoLayoutGridTargets,
  canvasCapabilityNodeSeed,
  canvasEdgeToneHexes,
  canvasAiActivityNodeBadges,
  canvasAiActivityTargetNodeIds,
  canvasStyleCssVars,
  canvasStylePresetOfDocument,
  chooseAutoLayoutColumns,
  computeCanvasAiFollowViewport,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasStore,
  createStarterCanvasDocument,
  createWorkflowCanvasDocument,
  describeCanvasAiActivity,
  getCanvasCapability,
  getCanvasNodeSpec,
  isCanvasPortConnectionAllowed,
  resolveCanvasAiCursor,
  screenToWorld,
  summarizeCanvasAiChanges,
  summarizeCanvasGeneratingNodes,
  useCanvasStoreState,
  useCanvasSyncState,
  viewportForPinch,
  type CanvasAiActivityDetail,
  type CanvasNode,
} from '@ihui/shared/canvas'
import { Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Loading, Button } from '@ihui/ui-react'
import { toast } from '@/components/common'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { CanvasAiCursor } from './canvas-ai-cursor'
import { CanvasWorkbenchContext, type CanvasWorkbenchContextValue } from './canvas-context'
import { CanvasEdge, type CanvasFlowEdge } from './canvas-edge'
import { CanvasNodeCard, type CanvasFlowNode } from './canvas-node-card'
import { CanvasSidebar } from './canvas-sidebar'
import { CanvasInspector } from './canvas-inspector'
import { CanvasMinimap } from './canvas-minimap'
import { CanvasViewDock } from './canvas-view-dock'
import { CanvasSelectionBar } from './canvas-selection-bar'
import { CanvasToolbar } from './canvas-toolbar'
import { createWebCanvasSyncAdapter } from './web-canvas-adapter'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { createDateFormatter } from '@/lib/date-format'

const nodeTypes: NodeTypes = { ihuiCanvasNode: CanvasNodeCard }
const edgeTypes: EdgeTypes = { canvasEdge: CanvasEdge }
const INFINITE_CANVAS_OVERLAY_ID = 'infinite-canvas-workbench'
const VIEWPORT_ANIMATION_MS = 160

interface CanvasViewportTarget {
  x: number
  y: number
  zoom: number
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

interface RfNodeCacheEntry {
  node: CanvasNode
  selected: boolean
  aiActive: boolean
  aiBadge: string | null
  rf: CanvasFlowNode
}

interface CanvasAiActivityState {
  label: string
  startedAt: number
  targetNodeIds: string[]
  nodeBadges: Record<string, string>
}

interface CanvasAiLogEntry {
  id: string
  text: string
  time: number
}

const AI_LOG_TIME_FORMAT = createDateFormatter('zh-CN', 'hourMinuteSecond24')

function formatElapsedLabel(
  ms: number,
  translate: (key: string, values: Record<string, string | number>) => string,
): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0
    ? translate('elapsedLongMinSec', { minutes, seconds: String(seconds).padStart(2, '0') })
    : translate('elapsedLongSec', { seconds })
}

function buildFlowNode(
  node: CanvasNode,
  selected: boolean,
  aiActive: boolean,
  aiBadge: string | null,
): CanvasFlowNode {
  return {
    id: node.id,
    type: 'ihuiCanvasNode',
    position: { x: node.x, y: node.y },
    width: node.width,
    height: node.height,
    style: { width: node.width, height: node.height },
    data: { node, aiActive, ...(aiBadge ? { aiBadge } : {}) },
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
  const t = useTranslations('canvasUi')
  const store = React.useMemo(() => createCanvasStore(createAiPanelBoardDocument()), [])
  const syncAdapter = React.useMemo(() => createWebCanvasSyncAdapter(t), [t])
  const controller = React.useMemo(
    () => new CanvasSyncController(store, syncAdapter, { pollIntervalMs: 2500 }),
    [store, syncAdapter],
  )
  const { doc, selectedNodeIds, selectedEdgeId, dirty, canUndo, canRedo } =
    useCanvasStoreState(store)
  const sync = useCanvasSyncState(controller)
  const chatStore = usePaneChatStore()
  const chatStreaming = chatStore((state) => state.isStreaming)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const workbenchRef = React.useRef<HTMLDivElement>(null)
  const rfNodeCacheRef = React.useRef(new Map<string, RfNodeCacheEntry>())
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [dockPanels, setDockPanels] = React.useState(false)
  const [aiActivity, setAiActivity] = React.useState<CanvasAiActivityState | null>(null)
  const [aiActivitySettled, setAiActivitySettled] = React.useState(false)
  const [aiActivityOutcome, setAiActivityOutcome] = React.useState<'done' | 'error'>('done')
  const [chatStartedAt, setChatStartedAt] = React.useState<number | null>(null)
  const [elapsedNow, setElapsedNow] = React.useState(() => Date.now())
  const [aiFlashNodeIds, setAiFlashNodeIds] = React.useState<ReadonlySet<string>>(
    () => new Set<string>(),
  )
  const [aiFlashNodeBadges, setAiFlashNodeBadges] = React.useState<Record<string, string>>({})
  const [aiFlashOutcome, setAiFlashOutcome] = React.useState<{
    nodeId: string
    state: 'done' | 'error'
  } | null>(null)
  const [aiFlashEdgeIds, setAiFlashEdgeIds] = React.useState<ReadonlySet<string>>(
    () => new Set<string>(),
  )
  const [aiLog, setAiLog] = React.useState<CanvasAiLogEntry[]>([])
  const aiActivityRef = React.useRef(false)
  const aiActivityStartedAtRef = React.useRef<number | null>(null)
  const aiRecentAtRef = React.useRef(0)
  const lastSyncVersionRef = React.useRef<number | null>(null)
  const chatStreamingRef = React.useRef(chatStreaming)
  const prevDocRef = React.useRef(doc)
  const aiIdleTimerRef = React.useRef<number | null>(null)
  const aiFlashTimerRef = React.useRef<number | null>(null)
  const aiLogClearTimerRef = React.useRef<number | null>(null)
  const viewportAnimRef = React.useRef<number | null>(null)
  const generatingSummary = React.useMemo(
    () => summarizeCanvasGeneratingNodes(doc.nodes),
    [doc.nodes],
  )
  // 画布宿主宽度足够时把侧栏与属性面板停靠在画布两侧,窄面板内才退回悬浮抽屉,
  // 避免宽屏下两层浮层一起压住节点。
  React.useEffect(() => {
    const el = workbenchRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = (width: number) => setDockPanels(width >= 1080)
    update(el.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) update(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  // 正在生成的占位节点、以及工具调用刚开始就点名的目标节点,都持续显示 AI 高亮与徽标。
  const aiActiveNodeIdSet = React.useMemo(() => {
    const ids = new Set<string>(aiActivity?.targetNodeIds ?? [])
    for (const node of doc.nodes) {
      if (String(node.data?.status ?? '') === 'generating') ids.add(node.id)
    }
    return ids
  }, [aiActivity, doc.nodes])
  const streamingStartedAt = chatStreaming && chatStartedAt !== null ? chatStartedAt : null
  const activeActivity = aiActivity
    ? {
        label: aiActivity.label,
        startedAt:
          streamingStartedAt !== null
            ? Math.min(streamingStartedAt, aiActivity.startedAt)
            : aiActivity.startedAt,
      }
    : generatingSummary
      ? {
          label: generatingSummary.label,
          startedAt: generatingSummary.startedAt ?? streamingStartedAt,
        }
      : streamingStartedAt !== null
        ? { label: t('aiThinking'), startedAt: streamingStartedAt }
        : null
  const activeLabel = activeActivity?.label ?? null
  const activeStartedAt = activeActivity?.startedAt ?? null
  const activeElapsed = activeStartedAt !== null ? Math.max(0, elapsedNow - activeStartedAt) : null
  const fastSyncing = Boolean(aiActivity) || chatStreaming
  const aiPolling = fastSyncing
  const activeHint =
    generatingSummary && !aiActivity && !chatStreaming
      ? t('syncHintBackend')
      : !aiActivity && chatStreaming && !generatingSummary
        ? t('syncHintThinking')
        : t('syncHintRealtime')

  React.useEffect(() => {
    chatStreamingRef.current = chatStreaming
    if (chatStreaming) {
      aiRecentAtRef.current = Date.now()
      setChatStartedAt((current) => current ?? Date.now())
      setAiFlashOutcome(null)
    } else {
      setChatStartedAt(null)
    }
  }, [chatStreaming])

  React.useEffect(() => {
    if (!activeLabel) return
    setElapsedNow(Date.now())
    const timer = window.setInterval(() => setElapsedNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeLabel, activeStartedAt])

  const beginEdit = React.useCallback(() => store.beginTransaction(), [store])
  const endEdit = React.useCallback(() => store.endTransaction(), [store])
  const animateViewportTo = React.useCallback(
    (target: CanvasViewportTarget) => {
      if (viewportAnimRef.current !== null) {
        window.cancelAnimationFrame(viewportAnimRef.current)
        viewportAnimRef.current = null
      }
      if (prefersReducedMotion()) {
        store.setViewport(target, { dirty: false })
        return
      }
      const start = store.getState().doc.viewport
      const startedAt = performance.now()
      const tick = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / VIEWPORT_ANIMATION_MS)
        const eased = 1 - Math.pow(1 - progress, 3)
        store.setViewport(
          {
            x: start.x + (target.x - start.x) * eased,
            y: start.y + (target.y - start.y) * eased,
            zoom: start.zoom + (target.zoom - start.zoom) * eased,
          },
          { dirty: false },
        )
        if (progress < 1) {
          viewportAnimRef.current = window.requestAnimationFrame(tick)
        } else {
          viewportAnimRef.current = null
        }
      }
      viewportAnimRef.current = window.requestAnimationFrame(tick)
    },
    [store],
  )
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
      animateViewportTo(
        computeFitViewport(store.getState().doc.nodes, el.clientWidth, el.clientHeight, 72),
      )
    }
  }, [animateViewportTo, store])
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
      const generating = String(node.data?.status ?? '') === 'generating'
      const activeBadge = generating
        ? t('aiGeneratingBadge')
        : (aiActivity?.nodeBadges[node.id] ??
          (aiActiveNodeIdSet.has(node.id) ? t('aiOperatingBadge') : null))
      const aiBadge = activeBadge ?? aiFlashNodeBadges[node.id] ?? null
      const aiActive = aiBadge !== null || aiFlashNodeIds.has(node.id)
      const cached = cache.get(node.id)
      if (
        cached &&
        cached.node === node &&
        cached.selected === selected &&
        cached.aiActive === aiActive &&
        cached.aiBadge === aiBadge
      ) {
        return cached.rf
      }
      const rf = buildFlowNode(node, selected, aiActive, aiBadge)
      cache.set(node.id, { node, selected, aiActive, aiBadge, rf })
      return rf
    })
    for (const key of cache.keys()) {
      if (!alive.has(key)) cache.delete(key)
    }
    return result
  }, [
    doc.nodes,
    selectedNodeIds,
    aiFlashNodeIds,
    aiFlashNodeBadges,
    aiActiveNodeIdSet,
    aiActivity,
    t,
  ])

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
        data: {
          fromToneHex: tones.from,
          toToneHex: tones.to,
          aiActive: aiFlashEdgeIds.has(edge.id),
        },
      }
      return flowEdge
    })
  }, [doc.edges, doc.nodes, selectedEdgeId, aiFlashEdgeIds])

  const addNodeAtLocalPoint = React.useCallback(
    (
      type: string,
      local: { x: number; y: number },
      overrides?: { title?: string; data?: Record<string, unknown> },
    ) => {
      const viewport = store.getState().doc.viewport
      const world = screenToWorld(local, viewport)
      const spec = getCanvasNodeSpec(type)
      const cascade = (store.getState().doc.nodes.length % 8) * 20
      store.addNode(
        type,
        {
          x: world.x - spec.defaultWidth / 2 + cascade,
          y: world.y - spec.defaultHeight / 2 + cascade,
        },
        overrides,
      )
    },
    [store],
  )

  const addCapabilityAtViewportCenter = React.useCallback(
    (capabilityId: string) => {
      const capability = getCanvasCapability(capabilityId)
      if (!capability) return
      const seed = canvasCapabilityNodeSeed(capability)
      const el = containerRef.current
      addNodeAtLocalPoint(
        seed.type,
        { x: (el?.clientWidth ?? 1000) / 2, y: (el?.clientHeight ?? 640) / 2 },
        { title: seed.title, data: seed.data },
      )
    },
    [addNodeAtLocalPoint],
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
    animateViewportTo(
      computeFitViewport(nodes, el?.clientWidth ?? 1200, el?.clientHeight ?? 700, 72),
    )
  }, [animateViewportTo, store])

  const handleZoomBy = React.useCallback(
    (factor: number) => {
      const el = containerRef.current
      const center = { x: (el?.clientWidth ?? 1000) / 2, y: (el?.clientHeight ?? 640) / 2 }
      animateViewportTo(
        viewportForPinch(store.getState().doc.viewport, center, center, factor),
      )
    },
    [animateViewportTo, store],
  )

  const handleSave = React.useCallback(async () => {
    if (controller.getState().status === 'conflict') {
      toast.info(t('chooseConflictFirst'))
      return
    }
    if (controller.getState().currentProjectId) {
      const saved = await controller.saveNow()
      if (saved) toast.success(t('canvasSaved'))
      return
    }
    try {
      await controller.createProject(store.getState().doc.title, store.getState().doc)
      toast.success(t('canvasSavedCloud'))
    } catch {
      /* 错误状态由同步状态条与底部提示条展示 */
    }
  }, [controller, store, t])

  // 首次进入:拉取「AI 面板画布」→ 打开并补齐全部 AI 面板组件;
  // 没有云端画布(或未登录/网络不可用)时以本地 AI 面板全量画布起步,不依赖 URL 参数与页面路由。
  React.useEffect(() => {
    controller.start({ autoRefresh: false })
    let cancelled = false
    const AI_BOARD_TITLE = t('aiBoardTitle')
    const boot = async () => {
      const projects = await controller.refreshProjects()
      if (cancelled) return
      const board = projects.find((project) => project.title === AI_BOARD_TITLE)
      if (board) {
        await controller.openProject(board.id)
        if (cancelled) return
        void syncAdapter.activateProject(board.id).catch(() => null)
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
          void syncAdapter.activateProject(created.id).catch(() => null)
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
  }, [controller, store, t])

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
        toast.error(t('portMismatch'))
        return
      }
      store.connect(connection.source, connection.target, { sourcePort, targetPort })
    },
    [store, t],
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
    const starter = createStarterCanvasDocument(t('newCanvasTitle'))
    try {
      const created = await controller.createProject(t('newCanvasTitle'), starter)
      if (created) void syncAdapter.activateProject(created.id).catch(() => null)
      toast.success(t('starterCreated'))
    } catch {
      store.replaceDocument(starter, { markClean: false, resetHistory: true })
    }
  }, [controller, store, t])

  const handleCreateWorkflow = React.useCallback(async () => {
    const workflow = createWorkflowCanvasDocument(t('workflowCanvasTitle'))
    try {
      const created = await controller.createProject(t('workflowCanvasTitle'), workflow)
      if (created) void syncAdapter.activateProject(created.id).catch(() => null)
      toast.success(t('workflowCreatedDetail'))
    } catch {
      store.replaceDocument(workflow, { markClean: false, resetHistory: true })
    }
  }, [controller, store, t])

  const handleCreateAiBoard = React.useCallback(async () => {
    const board = createAiPanelBoardDocument()
    try {
      const created = await controller.createProject(t('aiBoardTitle'), board)
      if (created) void syncAdapter.activateProject(created.id).catch(() => null)
      toast.success(t('aiBoardCreatedDetail'))
    } catch {
      store.replaceDocument(board, { markClean: false, resetHistory: true })
    }
  }, [controller, store, t])

  const handleOpenProject = React.useCallback(
    async (id: string) => {
      const currentId = controller.getState().currentProjectId
      if (currentId && currentId !== id && store.getState().dirty) {
        const saved = await controller.saveNow()
        if (!saved) {
          const status = controller.getState().status
          if (status === 'conflict' || status === 'error') {
            toast.error(t('switchCancelled'))
            return
          }
        }
      }
      const opened = await controller.openProject(id)
      if (opened) void syncAdapter.activateProject(id).catch(() => null)
    },
    [controller, store, t],
  )

  const syncInFlightRef = React.useRef(false)
  // 高频实时同步只拉当前画布版本,不再每 400ms 额外请求一次「当前画布 id」,
  // 避免两倍请求量拖慢单次刷新;活动切换由工具结束事件与 4 秒常规对齐负责。
  const refreshCurrentProject = React.useCallback(async () => {
    if (syncInFlightRef.current) return
    syncInFlightRef.current = true
    try {
      await controller.handleFocus()
    } finally {
      syncInFlightRef.current = false
    }
  }, [controller])
  const syncFromServer = React.useCallback(async () => {
    if (syncInFlightRef.current) return
    syncInFlightRef.current = true
    try {
      const activeId = await syncAdapter.getActiveProjectId().catch(() => null)
      const currentId = controller.getState().currentProjectId
      if (activeId && activeId !== currentId) {
        await handleOpenProject(activeId)
        return
      }
      await controller.handleFocus()
    } finally {
      syncInFlightRef.current = false
    }
  }, [controller, handleOpenProject])

  // AI 实时操作:工具开始/结束时由聊天流派发活动事件;活动期间画布进入 0.4 秒级同步,
  // 并把刚被 AI 新增/修改的节点、连线高亮约 2.6 秒,同时在左上角滚动展示 AI 做了什么。
  React.useEffect(() => {
    const onActivity = (event: Event) => {
      const detail = ((event as CustomEvent).detail ?? {}) as CanvasAiActivityDetail
      aiRecentAtRef.current = Date.now()
      if (aiIdleTimerRef.current !== null) {
        window.clearTimeout(aiIdleTimerRef.current)
        aiIdleTimerRef.current = null
      }
      if (detail.active) {
        if (!aiActivityRef.current) {
          setAiLog([])
          if (aiLogClearTimerRef.current !== null) {
            window.clearTimeout(aiLogClearTimerRef.current)
            aiLogClearTimerRef.current = null
          }
          aiActivityStartedAtRef.current = Date.now()
        }
        aiActivityRef.current = true
        setAiActivitySettled(false)
        setAiActivityOutcome('done')
        setAiFlashOutcome(null)
        const currentNodes = store.getState().doc.nodes
        const targetNodeIds = canvasAiActivityTargetNodeIds(detail)
        const nodeBadges = canvasAiActivityNodeBadges(detail)
        // 工具刚开始就点名了已有节点:先把镜头带过去并预高亮,不用等远端改动回来才看见 AI 动了谁。
        if (targetNodeIds.length > 0) {
          const el = containerRef.current
          if (el && el.clientWidth > 0 && el.clientHeight > 0) {
            const targetSet = new Set(targetNodeIds)
            const targetNodes = currentNodes.filter((node) => targetSet.has(node.id))
            const nextViewport = computeCanvasAiFollowViewport(
              store.getState().doc.viewport,
              targetNodes,
              el.clientWidth,
              el.clientHeight,
            )
            if (nextViewport) store.setViewport(nextViewport, { dirty: false })
          }
        }
        setAiActivity({
          label: describeCanvasAiActivity(detail, currentNodes),
          startedAt: aiActivityStartedAtRef.current ?? Date.now(),
          targetNodeIds,
          nodeBadges,
        })
        return
      }
      // 相邻工具调用之间留 800ms 宽限,进度面板不闪烁；这 800ms 内光标切到完成/失败态
      const outcome: 'done' | 'error' = detail.outcome === 'error' ? 'error' : 'done'
      const hadActive = aiActivityRef.current
      if (!hadActive && outcome === 'done') return
      if (!hadActive && outcome === 'error') {
        const chatAnchor =
          store.getState().doc.nodes.find((node) => node.type === 'ai-panel:chat') ?? null
        setAiActivity({
          label: t('aiRequestIncomplete'),
          startedAt: Date.now(),
          targetNodeIds: chatAnchor ? [chatAnchor.id] : [],
          nodeBadges: {},
        })
      }
      setAiActivityOutcome(outcome)
      if (outcome === 'error') {
        setAiActivity((current) =>
          current ? { ...current, label: t('aiRequestIncomplete') } : current,
        )
      }
      setAiActivitySettled(true)
      aiIdleTimerRef.current = window.setTimeout(
        () => {
          aiIdleTimerRef.current = null
          aiActivityRef.current = false
          aiActivityStartedAtRef.current = null
          setAiActivity(null)
          setAiActivitySettled(false)
          setAiActivityOutcome('done')
        },
        outcome === 'error' ? 1600 : 800,
      )
    }
    window.addEventListener(CANVAS_AI_ACTIVITY_EVENT, onActivity)
    return () => {
      window.removeEventListener(CANVAS_AI_ACTIVITY_EVENT, onActivity)
      if (aiIdleTimerRef.current !== null) window.clearTimeout(aiIdleTimerRef.current)
    }
  }, [store, t])

  // 常规 4 秒对齐活跃画布 + 事件即时刷新
  React.useEffect(() => {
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
  }, [syncFromServer])

  // AI 操作期间(工具调用或任意聊天流式输出中)切到 0.4 秒级实时同步:
  // 占位节点、逐步新增的节点/连线、生成完成回填都会在半秒内出现在画布上。
  React.useEffect(() => {
    if (!aiPolling) return
    void refreshCurrentProject()
    const timer = window.setInterval(() => {
      void refreshCurrentProject()
    }, 400)
    return () => window.clearInterval(timer)
  }, [aiPolling, refreshCurrentProject])

  // 文档变化差异 → 高亮刚被 AI 改动的节点/连线 + 记录「AI 实时操作」日志
  React.useEffect(() => {
    const previous = prevDocRef.current
    if (previous === doc) return
    prevDocRef.current = doc
    const now = Date.now()
    // 控制器自带的后台轮询也会把远端新版本刷进本地,不能只靠 syncFromServer 打时间戳。
    // 用「同步版本号比上次见到的大 + 本地干净」判定这是刚拉下来的远端改动,
    // 即使没收到聊天流事件也能高亮并让镜头跟随,避免画布已更新但用户看不到变化。
    const currentVersion = controller.getState().currentVersion
    const previousVersion = lastSyncVersionRef.current
    lastSyncVersionRef.current = currentVersion
    const remoteFresh =
      previousVersion !== null &&
      currentVersion !== null &&
      currentVersion > previousVersion &&
      !store.getState().dirty
    const aiRecent =
      aiActivityRef.current ||
      chatStreamingRef.current ||
      remoteFresh ||
      now - aiRecentAtRef.current < 15000
    if (!aiRecent) return
    const changes = summarizeCanvasAiChanges(previous, doc)
    if (
      changes.summaries.length === 0 &&
      changes.changedNodeIds.length === 0 &&
      changes.changedEdgeIds.length === 0
    ) {
      return
    }
    aiRecentAtRef.current = Date.now()
    if (changes.changedNodeIds.length > 0) {
      setAiFlashNodeIds(new Set(changes.changedNodeIds))
      const flashBadges: Record<string, string> = {}
      for (const [id, kind] of Object.entries(changes.nodeChangeKinds)) {
        flashBadges[id] =
          kind === 'added'
            ? t('flashAdded')
            : kind === 'completed'
              ? t('flashCompleted')
              : kind === 'failed'
                ? t('flashFailed')
                : t('flashModified')
      }
      setAiFlashNodeBadges(flashBadges)
      const aiLinked = aiActivityRef.current || chatStreamingRef.current || remoteFresh
      const fallbackId = changes.changedNodeIds[0]
      if (aiLinked && fallbackId) {
        const failedId = changes.changedNodeIds.find(
          (id) => changes.nodeChangeKinds[id] === 'failed',
        )
        setAiFlashOutcome({
          nodeId: failedId ?? fallbackId,
          state: failedId ? 'error' : 'done',
        })
      } else {
        setAiFlashOutcome(null)
      }
    }
    if (changes.changedEdgeIds.length > 0) setAiFlashEdgeIds(new Set(changes.changedEdgeIds))
    // AI 刚同步来的节点若在视口外(或当前缩放过小看不清),自动把镜头移过去,
    // 用户不用手动缩放拖拽也能第一时间看到 AI 正在做的节点。新增连线时跟随连线两端节点。
    if (
      (changes.changedNodeIds.length > 0 || changes.changedEdgeIds.length > 0) &&
      remoteFresh &&
      !store.getState().dirty
    ) {
      const el = containerRef.current
      if (el && el.clientWidth > 0 && el.clientHeight > 0) {
        const changedIds = new Set(changes.changedNodeIds)
        if (changes.changedEdgeIds.length > 0) {
          const changedEdgeIds = new Set(changes.changedEdgeIds)
          for (const edge of doc.edges) {
            if (changedEdgeIds.has(edge.id)) {
              changedIds.add(edge.source)
              changedIds.add(edge.target)
            }
          }
        }
        const changedNodes = doc.nodes.filter((node) => changedIds.has(node.id))
        const nextViewport = computeCanvasAiFollowViewport(
          store.getState().doc.viewport,
          changedNodes,
          el.clientWidth,
          el.clientHeight,
        )
        if (nextViewport) store.setViewport(nextViewport, { dirty: false })
      }
    }
    if (changes.changedNodeIds.length > 0 || changes.changedEdgeIds.length > 0) {
      if (aiFlashTimerRef.current !== null) window.clearTimeout(aiFlashTimerRef.current)
      aiFlashTimerRef.current = window.setTimeout(() => {
        aiFlashTimerRef.current = null
        setAiFlashNodeIds(new Set<string>())
        setAiFlashNodeBadges({})
        setAiFlashEdgeIds(new Set<string>())
        setAiFlashOutcome(null)
      }, 2600)
    }
    if (changes.summaries.length > 0) {
      const stamp = Date.now()
      setAiLog((current) =>
        [
          ...changes.summaries.map((text, index) => ({
            id: `${stamp}-${index}-${current.length}`,
            text,
            time: stamp,
          })),
          ...current,
        ].slice(0, 8),
      )
      if (aiLogClearTimerRef.current !== null) {
        window.clearTimeout(aiLogClearTimerRef.current)
      }
      aiLogClearTimerRef.current = window.setTimeout(() => {
        aiLogClearTimerRef.current = null
        setAiLog([])
        setAiFlashNodeIds(new Set<string>())
        setAiFlashNodeBadges({})
        setAiFlashEdgeIds(new Set<string>())
        setAiFlashOutcome(null)
      }, 30000)
    }
  }, [controller, doc, store, t])

  React.useEffect(
    () => () => {
      if (aiFlashTimerRef.current !== null) window.clearTimeout(aiFlashTimerRef.current)
      if (aiLogClearTimerRef.current !== null) window.clearTimeout(aiLogClearTimerRef.current)
      if (viewportAnimRef.current !== null) window.cancelAnimationFrame(viewportAnimRef.current)
    },
    [],
  )

  const handleDeleteProject = React.useCallback(
    async (id: string) => {
      const wasCurrent = controller.getState().currentProjectId === id
      const ok = await controller.deleteProject(id)
      if (!ok) {
        toast.error(t('deleteCanvasFailed'))
        return
      }
      if (wasCurrent) {
        store.replaceDocument(createAiPanelBoardDocument(), {
          markClean: true,
          resetHistory: true,
        })
      }
      toast.success(t('canvasDeleted'))
    },
    [controller, store, t],
  )

  const handleImportAiPanels = React.useCallback(() => {
    const added = store.importAiPanelComponents()
    if (added > 0) toast.success(t('importedPanels', { count: added }))
    else toast.info(t('allPanelsPresent'))
  }, [store, t])

  const aiCursor = React.useMemo(
    () =>
      resolveCanvasAiCursor({
        nodes: doc.nodes,
        activity: aiActivity,
        activitySettled: aiActivitySettled,
        activityOutcome: aiActivityOutcome,
        flashOutcome: aiFlashOutcome,
        chatStreaming,
      }),
    [aiActivity, aiActivityOutcome, aiActivitySettled, aiFlashOutcome, chatStreaming, doc.nodes],
  )
  const aiCursorPoint = aiCursor
    ? {
        left: aiCursor.node.x * doc.viewport.zoom + doc.viewport.x + 10,
        top: aiCursor.node.y * doc.viewport.zoom + doc.viewport.y + 10,
      }
    : null
  const selectedNode =
    selectedNodeIds.length === 1
      ? (doc.nodes.find((node) => node.id === selectedNodeIds[0]) ?? null)
      : null
  const hasProject = Boolean(sync.currentProjectId)
  // 画布样式由文档里的「画布样式」节点决定;节点改动后容器圆角与点阵立即跟着变。
  const stylePreset = canvasStylePresetOfDocument(doc)
  const activityLeft = paletteOpen && !dockPanels ? 260 : 12
  // 点阵比默认稍疏、用低对比中性灰:50% 视野下隐约可见,只做空间参照,不形成脏背景。
  const dotGap = Math.round(stylePreset.gridGap * 1.25)
  const dotSize = Math.max(1.25, stylePreset.gridSize * 1.5)
  const dotColor = 'color-mix(in srgb, var(--color-muted-foreground) 24%, transparent)'

  return (
    <CanvasWorkbenchContext.Provider value={ctx}>
      <div
        ref={workbenchRef}
        className="flex h-full min-h-0 flex-col gap-1.5 bg-shell-panel p-2"
        data-testid="ai-panel-infinite-canvas"
      >
        <CanvasToolbar
          title={doc.title}
          onTitleChange={(title) => store.setTitle(title)}
          onTitleEditStart={beginEdit}
          onTitleEditEnd={endEdit}
          paletteOpen={paletteOpen}
          onTogglePalette={() => setPaletteOpen((open) => !open)}
          onAutoLayout={autoLayoutGrid}
          onImportAiPanels={handleImportAiPanels}
          onSave={() => void handleSave()}
          dirty={dirty}
          hasProject={hasProject}
          sync={sync}
          compact
        />

        <div className="flex min-h-0 flex-1 gap-2">
          {paletteOpen && dockPanels && (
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
              onAddCapability={addCapabilityAtViewportCenter}
              onClose={() => setPaletteOpen(false)}
              docked
            />
          )}
          <div
            ref={containerRef}
            data-testid="infinite-canvas"
            data-canvas-style={stylePreset.id}
            style={canvasStyleCssVars(stylePreset)}
            data-canvas-sync={[
              sync.currentVersion ?? '0',
              doc.nodes.length,
              dirty ? 'dirty' : 'clean',
              doc.viewport.zoom.toFixed(2),
              Math.round(doc.viewport.x),
              Math.round(doc.viewport.y),
            ].join(':')}
            className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-line-container bg-shell-panel"
          >
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onlyRenderVisibleElements
              viewport={doc.viewport}
              onViewportChange={(viewport) => {
                const current = store.getState().doc.viewport
                if (
                  current.x === viewport.x &&
                  current.y === viewport.y &&
                  current.zoom === viewport.zoom
                ) {
                  return
                }
                store.setViewport(viewport, { dirty: false })
              }}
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
              className="bg-transparent [&_.react-flow__attribution]:!bg-transparent [&_.react-flow__pane]:cursor-grab [&_.react-flow__pane.dragging]:cursor-grabbing"
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={dotGap}
                size={dotSize}
                color={dotColor}
              />
              {!stylePreset.hideMiniMap && <CanvasMinimap />}
            </ReactFlow>

            <CanvasAiCursor point={aiCursorPoint} state={aiCursor?.state ?? 'acting'} />
            <CanvasViewDock
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={() => store.undo()}
              onRedo={() => store.redo()}
              zoomPercent={Math.round(doc.viewport.zoom * 100)}
              onZoomOut={() => handleZoomBy(1 / 1.2)}
              onZoomIn={() => handleZoomBy(1.2)}
              onFitView={handleFitView}
            />

            {(activeLabel || aiLog.length > 0 || generatingSummary) && (
              <div
                data-testid="canvas-ai-activity"
                data-ai-state={activeLabel ? 'active' : 'recent'}
                data-ai-kind={
                  aiActivity
                    ? 'tool'
                    : generatingSummary
                      ? 'generating'
                      : chatStreaming
                        ? 'thinking'
                        : 'recent'
                }
                role="status"
                aria-live="polite"
                style={{
                  left: activityLeft,
                  top: 12,
                  width: `min(300px, calc(100% - ${activityLeft + 12}px))`,
                }}
                className="pointer-events-none absolute z-20 rounded-lg border border-line-divider/70 bg-shell-panel/85 px-2.5 py-2 backdrop-blur-sm"
              >
                <div className="flex items-start gap-2 text-label font-medium text-foreground">
                  {activeLabel ? (
                    <Loading
                      iconOnly
                      size="md"
                      motionSafe
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    />
                  ) : (
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1 break-words leading-snug">
                    {activeLabel ?? t('aiRecent')}
                  </span>
                </div>
                {activeLabel && (
                  <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-size-caption text-muted-foreground">
                    <span className="shrink-0 tabular-nums" aria-hidden="true">
                      {activeElapsed !== null
                        ? t('elapsedPrefix', { elapsed: formatElapsedLabel(activeElapsed, t) })
                        : fastSyncing
                          ? t('syncingRealtime')
                          : t('syncingBackground')}
                    </span>
                    <span aria-hidden="true" className="shrink-0 opacity-50">
                      ·
                    </span>
                    <span className="min-w-0">{activeHint}</span>
                  </div>
                )}
                {aiLog.length > 0 && (
                  <ul className="mt-1.5 space-y-1">
                    {aiLog.slice(0, 5).map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start gap-1.5 text-size-caption text-muted-foreground"
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50" />
                        <span className="min-w-0 flex-1 break-words">{entry.text}</span>
                        <span className="shrink-0 tabular-nums opacity-70">
                          {AI_LOG_TIME_FORMAT.format(entry.time)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {activeLabel && (
                  <div
                    className="mt-2 h-0.5 overflow-hidden rounded-xs bg-muted-foreground/20"
                    aria-hidden="true"
                  >
                    <div className="h-full w-1/2 rounded-xs bg-muted-foreground/60 motion-safe:animate-pulse" />
                  </div>
                )}
              </div>
            )}

            {paletteOpen && !dockPanels && (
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
                onAddCapability={addCapabilityAtViewportCenter}
                onClose={() => setPaletteOpen(false)}
              />
            )}

            {selectedNode && !dockPanels && (
              <CanvasInspector
                node={selectedNode}
                onClose={() => store.clearSelection()}
                onDelete={() => store.removeNodes([selectedNode.id])}
                onDuplicate={() => store.duplicateNode(selectedNode.id)}
                onBringToFront={() => store.bringNodeToFront(selectedNode.id)}
              />
            )}

            <CanvasSelectionBar offsetLeft={paletteOpen && !dockPanels ? 260 : 0} />

            {doc.nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <p className="max-w-sm px-4 text-center text-size-caption text-muted-foreground/70">
                  {t('emptyCanvasHint')}
                </p>
              </div>
            )}

            {sync.status === 'conflict' && (
              <div className="absolute left-1/2 top-3 z-20 flex max-w-[92%] -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg border border-line-container/80 bg-card/95 px-2.5 py-1.5 shadow-elevation-sm backdrop-blur-sm">
                <span className="text-size-caption text-foreground">{sync.error ?? t('cloudNewer')}</span>
                <Button type="button" size="sm" onClick={() => void controller.overwriteRemote()}>
                  {t('keepLocalOverwrite')}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void controller.adoptRemote()}
                >
                  {t('adoptCloud')}
                </Button>
              </div>
            )}

            {sync.status === 'error' && (
              <div className="absolute left-1/2 top-3 z-20 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-lg border border-line-container/80 bg-card/95 px-2.5 py-1.5 shadow-elevation-sm backdrop-blur-sm">
                <span className="truncate text-size-caption text-destructive">
                  {sync.error ?? t('saveFailed')}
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
                  {t('retry')}
                </Button>
              </div>
            )}
          </div>
          {selectedNode && dockPanels && (
            <CanvasInspector
              node={selectedNode}
              onClose={() => store.clearSelection()}
              onDelete={() => store.removeNodes([selectedNode.id])}
              onDuplicate={() => store.duplicateNode(selectedNode.id)}
              onBringToFront={() => store.bringNodeToFront(selectedNode.id)}
              docked
            />
          )}
        </div>
      </div>
    </CanvasWorkbenchContext.Provider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
