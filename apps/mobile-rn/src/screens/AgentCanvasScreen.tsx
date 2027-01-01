// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentCanvasScreen — RN 原生无限画布(LibTV 风格节点画布)。
 *
 * 与 Web `/agent-canvas` 共用 `@ihui/shared/canvas` 核心与云端项目接口:
 * - 单指拖动空白平移、双指捏合缩放(共享 touchMetrics / viewportForPinch)
 * - 节点单指拖动、点按选中、底部操作条连接/复制/置顶/删除、属性面板编辑
 * - 物料库含 5 类创作节点与全部 AI 面板组件(对话 + 27 个工具面板)
 * - 顶部「整理」按共享自动排版算法把画布节点排成网格并适配视野
 * - 云端项目列表/自动保存/冲突处理/轮询同步;旧 DAG 整图运行保留为次级面板
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CommonActions, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AppState, PanResponder, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { GestureResponderEvent, LayoutChangeEvent } from 'react-native'
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { callCanvasSiteCapabilityTool, fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import { Button, cardSurface, cardSurfaceRaised, Input, openExternal } from '@ihui/ui-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import {
  CANVAS_GRID_GAP,
  CANVAS_SITE_CAPABILITY_NODE_TYPE,
  CANVAS_STYLE_NODE_TYPE,
  CANVAS_SURFACE_NODE_TYPE,
  CanvasSyncController,
  aiPanelTabOfNodeType,
  autoLayoutGridTargets,
  bezierEdgePath,
  canvasCapabilityNodeSeed,
  canvasContentKindLabelOf,
  canvasEdgeArrowPath,
  canvasEdgeToneHexes,
  canvasNodeRunLabelOf,
  canvasSiteCapabilityInvocationLabelOf,
  canvasSiteCapabilityInvocationOf,
  canvasSiteCapabilityOpenTargetOf,
  canvasStylePresetOfDocument,
  canvasSurfaceTargetOf,
  centerOnWorldPoint,
  chooseAutoLayoutColumns,
  clampZoom,
  computeFitViewport,
  createAiPanelBoardDocument,
  createCanvasStore,
  createStarterCanvasDocument,
  getCanvasCapability,
  getCanvasNodeSpec,
  isAiPanelNodeType,
  isCanvasContentNodeType,
  isCanvasNodeContextType,
  isCanvasRunnableNode,
  nodeInputPoint,
  nodeOutputPoint,
  screenToWorld,
  touchMetrics,
  useCanvasStoreState,
  useCanvasSyncState,
  viewportForPinch,
} from '@ihui/shared/canvas'
import type {
  CanvasDocument,
  CanvasPoint,
  CanvasSyncStatus,
  CanvasViewport,
} from '@ihui/shared/canvas'
import { useTheme } from '../context/ThemeContext'
import { WEB_BASE_URL } from '../lib/config'
import { toAbsoluteUrl } from '../lib/external-url'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rnCanvasSyncAdapter } from '../components/canvas/rn-canvas-adapter'
import { CanvasNodeCard } from '../components/canvas/CanvasNodeCard'
import { CanvasSheet } from '../components/canvas/CanvasSheet'
import { CanvasPaletteSheet } from '../components/canvas/CanvasPaletteSheet'
import { CanvasProjectsSheet } from '../components/canvas/CanvasProjectsSheet'
import { CanvasNodeEditorSheet } from '../components/canvas/CanvasNodeEditorSheet'
import { aiPanelNativeScreenOf } from '../components/canvas/canvas-ai-panel-screens'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type AppTokens = ReturnType<typeof getTokens>
type SheetKind = 'none' | 'projects' | 'palette' | 'editor' | 'dag'

const SAMPLE_DAG = JSON.stringify(
  {
    version: 1,
    nodes: [
      {
        id: 'n1',
        type: 'agent',
        name: '规划',
        params: { prompt: '拆解任务为可执行步骤' },
        position: { x: 0, y: 0 },
      },
      {
        id: 'n2',
        type: 'tool',
        name: '检索',
        params: { tool: 'file_search' },
        position: { x: 240, y: 0 },
      },
    ],
    edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
  },
  null,
  2,
)

interface CanvasDagShape {
  version: 1
  nodes: Array<{
    id: string
    type: string
    name: string
    params: Record<string, unknown>
    position: { x: number; y: number }
  }>
  edges: Array<{ id: string; source: string; target: string }>
}

function parseDag(text: string): CanvasDagShape {
  const parsed: unknown = JSON.parse(text)
  if (!parsed || typeof parsed !== 'object') throw new Error('DAG 必须是 JSON 对象')
  const dag = parsed as Partial<CanvasDagShape>
  if (!Array.isArray(dag.nodes) || dag.nodes.length === 0) throw new Error('nodes 不能为空')
  if (!Array.isArray(dag.edges)) throw new Error('edges 必须是数组')
  const ids = new Set<string>()
  for (const node of dag.nodes) {
    if (!node?.id || !node?.type) throw new Error('每个节点都要有 id 与 type')
    if (ids.has(node.id)) throw new Error(`节点 id 重复:${node.id}`)
    ids.add(node.id)
  }
  for (const edge of dag.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) throw new Error('边引用了不存在的节点')
  }
  return dag as CanvasDagShape
}

function isDefaultViewport(viewport: CanvasViewport): boolean {
  return (
    Math.abs(viewport.x) < 0.5 && Math.abs(viewport.y) < 0.5 && Math.abs(viewport.zoom - 1) < 0.001
  )
}

/**
 * 手机竖屏首屏视野:整图适配后若缩放低于可读线(320dp 宽下整条 5 节点模板只有 16%),
 * 改为按可读缩放聚焦模板左上角,其余节点继续向右/向下延伸,单指平移即可看到。
 * 「适配」按钮仍保持整图适配。
 */
const MOBILE_INITIAL_MIN_ZOOM = 0.38

function initialMobileViewport(
  nodes: CanvasDocument['nodes'],
  width: number,
  height: number,
): CanvasViewport {
  const fitted = computeFitViewport(nodes, width, height, 48)
  if (fitted.zoom >= MOBILE_INITIAL_MIN_ZOOM || nodes.length === 0) return fitted
  let minX = nodes[0]!.x
  let minY = nodes[0]!.y
  for (const node of nodes) {
    if (node.x < minX) minX = node.x
    if (node.y < minY) minY = node.y
  }
  const zoom = MOBILE_INITIAL_MIN_ZOOM
  return {
    zoom,
    x: rnSpacing.lg - minX * zoom,
    y: rnSpacing.lg - minY * zoom,
  }
}

function touchListOf(
  event: GestureResponderEvent,
): ReadonlyArray<{ pageX: number; pageY: number }> {
  const touches = event.nativeEvent.touches
  if (touches && touches.length > 0) {
    return touches.map((touch) => ({ pageX: touch.pageX, pageY: touch.pageY }))
  }
  return [{ pageX: event.nativeEvent.pageX, pageY: event.nativeEvent.pageY }]
}

function syncStatusLabel(status: CanvasSyncStatus, dirty: boolean): string {
  if (status === 'saved' && dirty) return '有修改,即将自动保存'
  switch (status) {
    case 'loading':
      return '载入中…'
    case 'saving':
      return '保存中…'
    case 'saved':
      return '已同步云端'
    case 'conflict':
      return '云端有新版本'
    case 'error':
      return '同步失败'
    default:
      return '本地草稿(未上云)'
  }
}

interface GestureState {
  mode: 'pan' | 'pinch'
  startVp: CanvasViewport
  startCenter: CanvasPoint
  startDistance: number
  lastPage: CanvasPoint
  startPage: CanvasPoint
  startLocal: CanvasPoint
  moved: boolean
}

export function AgentCanvasScreen({ onClose }: { onClose?: () => void } = {}) {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const styles = useMemo(() => makeStyles(tk), [tk])

  const store = useMemo(() => createCanvasStore(createStarterCanvasDocument('新的画布')), [])
  const controller = useMemo(() => new CanvasSyncController(store, rnCanvasSyncAdapter), [store])
  const state = useCanvasStoreState(store)
  const sync = useCanvasSyncState(controller)
  const { doc, selectedNodeIds, selectedEdgeId, canUndo, canRedo } = state
  const stylePreset = useMemo(() => canvasStylePresetOfDocument(doc), [doc])

  const [sheet, setSheet] = useState<SheetKind>('none')
  const [connectFromId, setConnectFromIdState] = useState<string | null>(null)
  const connectFromRef = useRef<string | null>(null)
  const setConnectFrom = useCallback((id: string | null) => {
    connectFromRef.current = id
    setConnectFromIdState(id)
  }, [])

  const [canvasSize, setCanvasSize] = useState<{ width: number; height: number }>({
    width: rnSpacing.none,
    height: rnSpacing.none,
  })
  const canvasSizeRef = useRef(canvasSize)
  canvasSizeRef.current = canvasSize
  const canvasRef = useRef<View>(null)
  const originRef = useRef({ x: 0, y: 0 })
  const didAutoFitRef = useRef(false)

  const selectedNode = useMemo(() => {
    if (selectedNodeIds.length === 0) return null
    return doc.nodes.find((node) => node.id === selectedNodeIds[0]) ?? null
  }, [doc.nodes, selectedNodeIds])

  const selectedNativeScreen = useMemo(
    () =>
      selectedNode && isAiPanelNodeType(selectedNode.type)
        ? aiPanelNativeScreenOf(aiPanelTabOfNodeType(selectedNode.type))
        : undefined,
    [selectedNode],
  )
  const selectedSurfaceTarget = useMemo(() => canvasSurfaceTargetOf(selectedNode), [selectedNode])
  const selectedSiteInvocation = useMemo(
    () =>
      selectedNode?.type === CANVAS_SITE_CAPABILITY_NODE_TYPE
        ? canvasSiteCapabilityInvocationOf(selectedNode.data.capability, selectedNode.data.args)
        : null,
    [selectedNode],
  )
  const selectedSiteOpenTarget = useMemo(
    () => canvasSiteCapabilityOpenTargetOf(selectedNode),
    [selectedNode],
  )
  // 节点运行回执(与 Web 端 canvas-work-node-body 的 runSummary/run-status 同源):
  // 全站能力真实调用、界面/样式/内容上下文输出后,在选中操作条里把结果直接展示给用户。
  const selectedRunSummary =
    typeof selectedNode?.data.runSummary === 'string' ? selectedNode.data.runSummary.trim() : ''
  const selectedRunFailed = selectedNode?.data.runStatus === 'error'

  const selectedNodeSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds])
  const nodeById = useMemo(() => new Map(doc.nodes.map((node) => [node.id, node])), [doc.nodes])
  const connectSource = connectFromId ? (nodeById.get(connectFromId) ?? null) : null

  const edgePaths = useMemo(() => {
    const viewport = doc.viewport
    // 节点卡片按 zoom 缩放,而连线/箭头画在屏幕坐标系里;两者必须同倍率缩放,
    // 否则缩到 38% 时箭头仍保持 13dp 原尺寸,看起来像压在节点之间的大蓝箭头。
    const edgeScale = Math.max(0.5, Math.min(2, viewport.zoom))
    return doc.edges.flatMap((edge) => {
      const source = nodeById.get(edge.source)
      const target = nodeById.get(edge.target)
      if (!source || !target) return []
      const p1 = nodeOutputPoint(source, viewport)
      const p2 = nodeInputPoint(target, viewport)
      const tones = canvasEdgeToneHexes(source, target)
      return [
        {
          id: edge.id,
          gradientId: `canvas-edge-grad-${edge.id.replace(/[^a-zA-Z0-9_-]/g, '')}`,
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          d: bezierEdgePath(p1.x, p1.y, p2.x, p2.y, edgeScale),
          arrowD: canvasEdgeArrowPath(p2.x, p2.y, 'left', edgeScale),
          fromHex: tones.from,
          toHex: tones.to,
          scale: edgeScale,
          active:
            selectedNodeSet.has(edge.source) ||
            selectedNodeSet.has(edge.target) ||
            selectedEdgeId === edge.id,
        },
      ]
    })
  }, [doc.edges, doc.viewport, nodeById, selectedEdgeId, selectedNodeSet])

  const gridLines = useMemo(() => {
    const { width, height } = canvasSize
    const vertical: number[] = []
    const horizontal: number[] = []
    if (width <= 0 || height <= 0) return { vertical, horizontal }
    const step = 100 * doc.viewport.zoom
    if (step < 18) return { vertical, horizontal }
    const mod = (value: number, m: number) => ((value % m) + m) % m
    const startX = mod(doc.viewport.x, step)
    const startY = mod(doc.viewport.y, step)
    for (let x = startX; x < width && vertical.length < 80; x += step) vertical.push(x)
    for (let y = startY; y < height && horizontal.length < 100; y += step) horizontal.push(y)
    return { vertical, horizontal }
  }, [canvasSize, doc.viewport.x, doc.viewport.y, doc.viewport.zoom])

  // ─── 云端同步启动与前台拉取 ───
  useEffect(() => {
    let cancelled = false
    controller.start({ autoRefresh: false })
    const boot = async () => {
      const projects = await controller.refreshProjects()
      if (cancelled) return
      const first = projects[0]
      if (first) await controller.openProject(first.id)
    }
    void boot()
    return () => {
      cancelled = true
      controller.dispose()
    }
  }, [controller])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void controller.handleFocus()
    })
    return () => subscription.remove()
  }, [controller])

  // ─── 画布尺寸与初始适配视图 ───
  const handleCanvasLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout
      setCanvasSize({ width, height })
      canvasRef.current?.measureInWindow((x, y) => {
        originRef.current = { x, y }
      })
      if (!didAutoFitRef.current && width > 0 && height > 0) {
        const viewport = store.getState().doc.viewport
        if (!controller.getState().currentProjectId || isDefaultViewport(viewport)) {
          didAutoFitRef.current = true
          store.setViewport(initialMobileViewport(store.getState().doc.nodes, width, height))
          store.markClean()
        }
      }
    },
    [controller, store],
  )

  const handleFit = useCallback(() => {
    const { width, height } = canvasSizeRef.current
    if (width <= 0 || height <= 0) return
    store.setViewport(computeFitViewport(store.getState().doc.nodes, width, height, 48))
  }, [store])

  const handleZoomBy = useCallback(
    (factor: number) => {
      const { width, height } = canvasSizeRef.current
      if (width <= 0 || height <= 0) return
      const viewport = store.getState().doc.viewport
      const center = { x: width / 2, y: height / 2 }
      const zoom = clampZoom(viewport.zoom * factor)
      const world = screenToWorld(center, viewport)
      store.setViewport({
        zoom,
        x: center.x - world.x * zoom,
        y: center.y - world.y * zoom,
      })
    },
    [store],
  )

  // ─── 新增节点 ───
  const addNodeAt = useCallback(
    (
      type: string,
      worldPoint?: CanvasPoint,
      overrides?: { title?: string; data?: Record<string, unknown> },
    ) => {
      const { width, height } = canvasSizeRef.current
      const viewport = store.getState().doc.viewport
      const spec = getCanvasNodeSpec(type)
      const cascade = store.getState().doc.nodes.length % 8
      const center = worldPoint ?? screenToWorld({ x: width / 2, y: height / 2 }, viewport)
      const target = worldPoint
        ? worldPoint
        : { x: center.x + cascade * 24, y: center.y + cascade * 24 }
      const node = store.addNode(
        type,
        centerOnWorldPoint(target, spec.defaultWidth, spec.defaultHeight),
        overrides,
      )
      if (node) setConnectFrom(null)
    },
    [setConnectFrom, store],
  )

  const handlePaletteAdd = useCallback(
    (type: string) => {
      addNodeAt(type)
      setSheet('none')
    },
    [addNodeAt],
  )

  const handlePaletteAddCapability = useCallback(
    (capabilityId: string) => {
      const capability = getCanvasCapability(capabilityId)
      if (!capability) return
      const seed = canvasCapabilityNodeSeed(capability)
      addNodeAt(seed.type, undefined, { title: seed.title, data: seed.data })
      setSheet('none')
    },
    [addNodeAt],
  )

  const handleDoubleTapLocal = useCallback(
    (localPoint: CanvasPoint) => {
      const viewport = store.getState().doc.viewport
      addNodeAt('text', screenToWorld(localPoint, viewport))
    },
    [addNodeAt, store],
  )

  const handleNodeTap = useCallback(
    (nodeId: string) => {
      const from = connectFromRef.current
      if (from) {
        if (from !== nodeId) store.connect(from, nodeId)
        setConnectFrom(null)
        store.selectNode(nodeId)
        return
      }
      store.selectNode(nodeId)
    },
    [setConnectFrom, store],
  )

  const startConnectFromSelected = useCallback(() => {
    if (!selectedNode) return
    setConnectFrom(selectedNode.id)
    store.clearSelection()
  }, [selectedNode, setConnectFrom, store])

  // ─── 云同步动作 ───
  const handleSave = useCallback(async () => {
    const current = controller.getState()
    if (current.currentProjectId) {
      await controller.saveNow()
      return
    }
    const docNow = store.getState().doc
    try {
      await controller.createProject(docNow.title, docNow)
    } catch {
      // 失败原因由 sync.error 展示在顶部错误条
    }
  }, [controller, store])

  const createFromDocument = useCallback(
    async (documentToCreate: CanvasDocument, title?: string) => {
      const current = controller.getState()
      if (current.currentProjectId && store.getState().dirty) {
        const saved = await controller.saveNow()
        if (!saved) return null
      }
      try {
        const record = await controller.createProject(
          title ?? documentToCreate.title,
          documentToCreate,
        )
        setSheet('none')
        setConnectFrom(null)
        const { width, height } = canvasSizeRef.current
        if (width > 0 && height > 0) {
          store.setViewport(computeFitViewport(store.getState().doc.nodes, width, height, 48))
          store.markClean()
          void controller.saveNow()
        }
        return record
      } catch {
        return null
      }
    },
    [controller, setConnectFrom, store],
  )

  const handleOpenProject = useCallback(
    async (projectId: string) => {
      setConnectFrom(null)
      if (controller.getState().currentProjectId && store.getState().dirty) {
        const saved = await controller.saveNow()
        if (!saved) return
      }
      const record = await controller.openProject(projectId)
      if (!record) return
      setSheet('none')
      const { width, height } = canvasSizeRef.current
      if (width > 0 && height > 0 && isDefaultViewport(store.getState().doc.viewport)) {
        store.setViewport(computeFitViewport(store.getState().doc.nodes, width, height, 48))
        store.markClean()
      }
    },
    [controller, setConnectFrom, store],
  )

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const wasCurrent = controller.getState().currentProjectId === projectId
      const ok = await controller.deleteProject(projectId)
      if (!ok || !wasCurrent) return
      setConnectFrom(null)
      store.replaceDocument(createStarterCanvasDocument('新的画布'), {
        markClean: true,
        resetHistory: true,
      })
      const { width, height } = canvasSizeRef.current
      if (width > 0 && height > 0) {
        store.setViewport(computeFitViewport(store.getState().doc.nodes, width, height, 48))
        store.markClean()
      }
    },
    [controller, setConnectFrom, store],
  )

  const handleImportAiPanel = useCallback(() => {
    const added = store.importAiPanelComponents()
    setSheet('none')
    setConnectFrom(null)
    if (added === 0) return
    const { width, height } = canvasSizeRef.current
    if (width > 0 && height > 0) {
      // 28 个 AI 面板节点整板适配在手机上只有约 15% 缩放，节点小到无法点选；改为停在可读缩放并聚焦首个 AI 面板节点，整图总览用「适配」按钮。
      const aiNodes = store.getState().doc.nodes.filter((node) => isAiPanelNodeType(node.type))
      store.setViewport(initialMobileViewport(aiNodes, width, height))
    }
    if (controller.getState().currentProjectId) void controller.saveNow()
  }, [controller, setConnectFrom, store])

  // ─── 根画布手势:单指平移、双指捏合、双击空白加文本节点 ───
  const gestureRef = useRef<GestureState | null>(null)
  const lastTapRef = useRef<{ x: number; y: number; time: number } | null>(null)

  const panResponder = useMemo(() => {
    const readPagePoint = (
      touches: ReadonlyArray<{ pageX: number; pageY: number }>,
    ): CanvasPoint => {
      const first = touches[0]
      return { x: first ? first.pageX : 0, y: first ? first.pageY : 0 }
    }
    const toLocal = (page: CanvasPoint): CanvasPoint => ({
      x: page.x - originRef.current.x,
      y: page.y - originRef.current.y,
    })
    const rebase = (
      gesture: GestureState,
      touches: ReadonlyArray<{ pageX: number; pageY: number }>,
      mode: 'pan' | 'pinch',
    ) => {
      const viewport = store.getState().doc.viewport
      const metrics = touchMetrics(touches)
      const page = readPagePoint(touches)
      gesture.mode = mode
      gesture.startVp = viewport
      gesture.startCenter = toLocal(metrics.center)
      gesture.startDistance = metrics.distance > 0 ? metrics.distance : 1
      gesture.lastPage = page
      gesture.startPage = page
      gesture.startLocal = toLocal(page)
    }

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (event) => event.nativeEvent.touches.length >= 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const touches = touchListOf(event)
        const viewport = store.getState().doc.viewport
        const metrics = touchMetrics(touches)
        const page = readPagePoint(touches)
        gestureRef.current = {
          mode: touches.length >= 2 ? 'pinch' : 'pan',
          startVp: viewport,
          startCenter: toLocal(metrics.center),
          startDistance: metrics.distance > 0 ? metrics.distance : 1,
          lastPage: page,
          startPage: page,
          startLocal: toLocal(page),
          moved: touches.length >= 2,
        }
      },
      onPanResponderMove: (event) => {
        const gesture = gestureRef.current
        if (!gesture) return
        const touches = touchListOf(event)
        const nextMode: 'pan' | 'pinch' = touches.length >= 2 ? 'pinch' : 'pan'
        if (nextMode !== gesture.mode) {
          rebase(gesture, touches, nextMode)
          gesture.moved = nextMode === 'pinch'
          return
        }
        if (nextMode === 'pinch') {
          if (touches.length < 2) return
          const metrics = touchMetrics(touches)
          const factor = metrics.distance > 0 ? metrics.distance / gesture.startDistance : 1
          gesture.moved = true
          store.setViewport(
            viewportForPinch(gesture.startVp, gesture.startCenter, toLocal(metrics.center), factor),
          )
          return
        }
        const page = readPagePoint(touches)
        if (!gesture.moved) {
          const dist = Math.hypot(page.x - gesture.startPage.x, page.y - gesture.startPage.y)
          if (dist <= 4) return
          gesture.moved = true
        }
        const dx = page.x - gesture.lastPage.x
        const dy = page.y - gesture.lastPage.y
        gesture.lastPage = page
        if (dx === 0 && dy === 0) return
        const viewport = store.getState().doc.viewport
        store.setViewport({ x: viewport.x + dx, y: viewport.y + dy, zoom: viewport.zoom })
      },
      onPanResponderRelease: (_event, gestureState) => {
        const gesture = gestureRef.current
        gestureRef.current = null
        if (!gesture) return
        const moved =
          gesture.moved || Math.abs(gestureState.dx) > 6 || Math.abs(gestureState.dy) > 6
        if (moved || gesture.mode === 'pinch') return
        const local = gesture.startLocal
        const now = Date.now()
        const last = lastTapRef.current
        if (last && now - last.time < 300 && Math.hypot(local.x - last.x, local.y - last.y) < 32) {
          lastTapRef.current = null
          handleDoubleTapLocal(local)
          return
        }
        lastTapRef.current = { x: local.x, y: local.y, time: now }
        setConnectFrom(null)
        store.clearSelection()
      },
      onPanResponderTerminate: () => {
        gestureRef.current = null
      },
    })
  }, [handleDoubleTapLocal, setConnectFrom, store])

  // ─── 旧 DAG 整图运行(保留为次级面板) ───
  const [dagText, setDagText] = useState(SAMPLE_DAG)
  const [dagInput, setDagInput] = useState('')
  const [dagRunId, setDagRunId] = useState<string | null>(null)
  const [dagError, setDagError] = useState<string | null>(null)
  const [dagBusy, setDagBusy] = useState(false)

  const runDag = useCallback(async () => {
    setDagBusy(true)
    setDagError(null)
    setDagRunId(null)
    try {
      const dag = parseDag(dagText)
      const res = await fetchApi<{ runId: string }>('/api/agent-canvas/run', {
        method: 'POST',
        body: JSON.stringify({ dag, input: dagInput.trim() || undefined }),
      })
      if (!res.success) throw new Error(res.error || '运行失败')
      if (!res.data?.runId) throw new Error('服务端没有返回 runId')
      setDagRunId(res.data.runId)
    } catch (error) {
      setDagError(toFriendlyOr(error, '运行失败'))
    } finally {
      setDagBusy(false)
    }
  }, [dagInput, dagText])

  const errorBannerText =
    sync.status !== 'conflict' &&
    (sync.status === 'error' || (!sync.currentProjectId && sync.status === 'idle'))
      ? sync.error
      : null

  const { width: surfaceWidth, height: surfaceHeight } = canvasSize

  return (
    <PageShell
      title="无限画布"
      onBack={() => {
        if (onClose) onClose()
        else navigation.goBack()
      }}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <View style={styles.root}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.toolbar, cardSurface(tk)]}
          contentContainerStyle={styles.toolbarContent}
        >
          <Button variant="ghost" size="sm" onPress={() => setSheet('projects')}>
            项目
          </Button>
          <Button variant="ghost" size="sm" onPress={() => setSheet('palette')}>
            添加
          </Button>
          <View style={[styles.toolbarDivider, {}]} />
          <Button variant="ghost" size="sm" onPress={() => handleZoomBy(1 / 1.2)}>
            −
          </Button>
          <Text style={styles.zoomText}>{`${Math.round(doc.viewport.zoom * 100)}%`}</Text>
          <Button variant="ghost" size="sm" onPress={() => handleZoomBy(1.2)}>
            +
          </Button>
          <Button variant="ghost" size="sm" onPress={handleFit}>
            适配
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => {
              const state = store.getState()
              const targets = autoLayoutGridTargets(state.doc, state.selectedNodeIds)
              const { width, height } = canvasSizeRef.current
              const columns = chooseAutoLayoutColumns(targets, {
                gap: CANVAS_GRID_GAP,
                viewportWidth: width,
                viewportHeight: height,
              })
              store.autoLayoutNodes('grid', { columns, gap: CANVAS_GRID_GAP })
              handleFit()
            }}
          >
            整理
          </Button>
          <View style={[styles.toolbarDivider, {}]} />
          <Button variant="ghost" size="sm" disabled={!canUndo} onPress={() => store.undo()}>
            撤销
          </Button>
          <Button variant="ghost" size="sm" disabled={!canRedo} onPress={() => store.redo()}>
            重做
          </Button>
          <View style={[styles.toolbarDivider, {}]} />
          <Button variant="secondary" size="sm" onPress={handleImportAiPanel}>
            导入 AI 面板
          </Button>
          <Button variant="ghost" size="sm" onPress={() => setSheet('dag')}>
            DAG 运行
          </Button>
          <Button variant="default" size="sm" onPress={() => void handleSave()}>
            保存
          </Button>
        </ScrollView>

        <View style={styles.statusRow}>
          <Text style={styles.statusTitle} numberOfLines={1}>
            {doc.title}
          </Text>
          <Text
            style={[
              styles.statusText,
              sync.status === 'error' || sync.status === 'conflict'
                ? { color: tk.danger.deepText }
                : null,
            ]}
          >
            {syncStatusLabel(sync.status, state.dirty)}
          </Text>
        </View>

        {sync.status === 'conflict' ? (
          <View style={styles.bannerColumn}>
            <Text style={styles.bannerDangerText}>
              {sync.error ?? '云端画布已有更新版本,请选择保留本地或采用云端版本'}
            </Text>
            <View style={styles.bannerRow}>
              <Button variant="outline" size="sm" onPress={() => void controller.overwriteRemote()}>
                保留本地并覆盖云端
              </Button>
              <Button variant="default" size="sm" onPress={() => void controller.adoptRemote()}>
                采用云端版本
              </Button>
            </View>
          </View>
        ) : null}

        {errorBannerText ? (
          <View style={styles.banner}>
            <Text style={styles.bannerDangerText}>{errorBannerText}</Text>
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                if (controller.getState().currentProjectId) void controller.saveNow()
                else void controller.refreshProjects()
              }}
            >
              重试
            </Button>
          </View>
        ) : null}

        {connectSource ? (
          <View style={styles.bannerAccent}>
            <Text style={styles.bannerText} numberOfLines={1}>
              {`点选目标节点,把「${connectSource.title.trim() || getCanvasNodeSpec(connectSource.type).label}」连过去`}
            </Text>
            <Button variant="outline" size="sm" onPress={() => setConnectFrom(null)}>
              取消连线
            </Button>
          </View>
        ) : null}

        <View style={styles.canvasHost}>
          <View
            ref={canvasRef}
            style={styles.canvasSurface}
            onLayout={handleCanvasLayout}
            {...panResponder.panHandlers}
          >
            <Svg
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
              width={surfaceWidth}
              height={surfaceHeight}
            >
              {gridLines.vertical.map((x) => (
                <Line
                  key={`grid-v-${Math.round(x)}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={surfaceHeight}
                  stroke={tk.line.divider}
                  strokeWidth={1}
                />
              ))}
              {gridLines.horizontal.map((y) => (
                <Line
                  key={`grid-h-${Math.round(y)}`}
                  x1={0}
                  y1={y}
                  x2={surfaceWidth}
                  y2={y}
                  stroke={tk.line.divider}
                  strokeWidth={1}
                />
              ))}
              <Defs>
                {edgePaths.map((edge) => (
                  <LinearGradient
                    key={edge.gradientId}
                    id={edge.gradientId}
                    gradientUnits="userSpaceOnUse"
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                  >
                    <Stop offset="0" stopColor={edge.fromHex} />
                    <Stop offset="1" stopColor={edge.toHex} />
                  </LinearGradient>
                ))}
              </Defs>
              {edgePaths.map((edge) => (
                <Fragment key={edge.id}>
                  <Path
                    d={edge.d}
                    stroke={`url(#${edge.gradientId})`}
                    strokeOpacity={edge.active ? 0.2 : 0.08}
                    strokeWidth={(edge.active ? 10 : 7) * edge.scale}
                    strokeLinecap="round"
                    fill="none"
                  />
                  <Path
                    d={edge.d}
                    stroke={`url(#${edge.gradientId})`}
                    strokeOpacity={edge.active ? 1 : 0.86}
                    strokeWidth={(edge.active ? 2.4 : 1.6) * edge.scale}
                    strokeLinecap="round"
                    fill="none"
                  />
                  <Path
                    d={edge.arrowD}
                    stroke={`url(#${edge.gradientId})`}
                    strokeWidth={(edge.active ? 2.4 : 1.8) * edge.scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Fragment>
              ))}
            </Svg>

            {doc.nodes.map((node) => (
              <CanvasNodeCard
                key={node.id}
                node={node}
                viewport={doc.viewport}
                selected={selectedNodeSet.has(node.id)}
                store={store}
                nodeRadius={stylePreset.nodeRadius}
                onTap={handleNodeTap}
              />
            ))}

            {doc.nodes.length === 0 ? (
              <View pointerEvents="none" style={styles.hintOverlay}>
                <Text style={styles.hintText}>
                  双击画布空白处添加文本节点,或点上方「添加」选择节点类型
                </Text>
              </View>
            ) : null}
          </View>

          {selectedNode ? (
            <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
              <View style={styles.selectionBar}>
                <View style={styles.selectionHeader}>
                  <Text style={styles.selectionTitle} numberOfLines={1}>
                    {selectedNode.title.trim() || getCanvasNodeSpec(selectedNode.type).label}
                  </Text>
                  {selectedSiteInvocation ? (
                    <Text style={styles.selectionReadiness}>
                      {canvasSiteCapabilityInvocationLabelOf(selectedSiteInvocation.state)}
                    </Text>
                  ) : null}
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.selectionActions}
                >
                  {selectedNativeScreen ? (
                    <Button
                      variant="default"
                      size="sm"
                      onPress={() =>
                        navigation.dispatch(CommonActions.navigate(selectedNativeScreen.route))
                      }
                    >
                      {`打开${selectedNativeScreen.label}`}
                    </Button>
                  ) : null}
                  {selectedSurfaceTarget ? (
                    <Button
                      variant="default"
                      size="sm"
                      onPress={() =>
                        navigation.dispatch(CommonActions.navigate(selectedSurfaceTarget.route))
                      }
                    >
                      {`打开${selectedSurfaceTarget.label}`}
                    </Button>
                  ) : null}
                  {selectedSiteOpenTarget ? (
                    <Button
                      variant="default"
                      size="sm"
                      onPress={() => {
                        if (selectedSiteOpenTarget.route) {
                          navigation.dispatch(CommonActions.navigate(selectedSiteOpenTarget.route))
                        } else {
                          void openExternal(
                            toAbsoluteUrl(selectedSiteOpenTarget.path, WEB_BASE_URL),
                          )
                        }
                      }}
                    >
                      {`打开${selectedSiteOpenTarget.label || '功能页面'}`}
                    </Button>
                  ) : null}
                  {isCanvasContentNodeType(selectedNode.type) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => store.runContentNode(selectedNode.id)}
                    >
                      {`输出${canvasContentKindLabelOf(selectedNode.type)}上下文`}
                    </Button>
                  ) : null}
                  {selectedNode.type === CANVAS_SURFACE_NODE_TYPE ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => store.runSurfaceNode(selectedNode.id)}
                    >
                      输出界面上下文
                    </Button>
                  ) : null}
                  {selectedNode.type === CANVAS_STYLE_NODE_TYPE ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => store.runStyleNode(selectedNode.id)}
                    >
                      输出样式上下文
                    </Button>
                  ) : null}
                  {isCanvasNodeContextType(selectedNode.type) &&
                  (!selectedSiteInvocation || selectedSiteInvocation.callable) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => {
                        if (selectedNode.type === CANVAS_SITE_CAPABILITY_NODE_TYPE) {
                          void store.invokeSiteCapabilityNode(
                            selectedNode.id,
                            callCanvasSiteCapabilityTool,
                          )
                        } else {
                          store.runNodeContext(selectedNode.id)
                        }
                      }}
                    >
                      {canvasNodeRunLabelOf(selectedNode)}
                    </Button>
                  ) : null}
                  {isCanvasRunnableNode(selectedNode) &&
                  (!selectedSiteInvocation || selectedSiteInvocation.callable) ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => {
                        void store.runNodeChainWithCapabilities(
                          [selectedNode.id],
                          callCanvasSiteCapabilityTool,
                        )
                      }}
                    >
                      运行链路
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" onPress={() => setSheet('editor')}>
                    编辑
                  </Button>
                  <Button variant="outline" size="sm" onPress={startConnectFromSelected}>
                    连接
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      store.duplicateNode(selectedNode.id)
                    }}
                  >
                    复制
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => store.bringNodeToFront(selectedNode.id)}
                  >
                    置顶
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onPress={() => {
                      store.removeNodes([selectedNode.id])
                      setSheet('none')
                    }}
                  >
                    删除
                  </Button>
                  <Button variant="outline" size="sm" onPress={() => store.clearSelection()}>
                    取消
                  </Button>
                </ScrollView>
                {selectedRunSummary ? (
                  <Text
                    style={[
                      styles.selectionRunSummary,
                      selectedRunFailed ? { color: tk.danger.deepText } : null,
                    ]}
                    numberOfLines={3}
                  >
                    {selectedRunSummary}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        {sheet === 'projects' ? (
          <CanvasProjectsSheet
            sync={sync}
            currentProjectId={sync.currentProjectId}
            onClose={() => setSheet('none')}
            onOpenProject={(id) => handleOpenProject(id)}
            onCreateProject={() => {
              void createFromDocument(createStarterCanvasDocument('新的画布'))
            }}
            onCreateAiBoard={() => {
              void createFromDocument(createAiPanelBoardDocument())
            }}
            onDeleteProject={(id) => handleDeleteProject(id)}
            onRefresh={async () => {
              await controller.refreshProjects()
            }}
          />
        ) : null}

        {sheet === 'palette' ? (
          <CanvasPaletteSheet
            onClose={() => setSheet('none')}
            onAddNode={handlePaletteAdd}
            onAddCapability={handlePaletteAddCapability}
            onImportAiPanel={handleImportAiPanel}
          />
        ) : null}

        {sheet === 'editor' && selectedNode ? (
          <CanvasNodeEditorSheet
            node={selectedNode}
            allNodes={doc.nodes}
            edges={doc.edges}
            store={store}
            onClose={() => setSheet('none')}
            onOpenNativeScreen={(target) =>
              navigation.dispatch(CommonActions.navigate(target.route))
            }
            onOpenSurfaceRoute={(target) => {
              setSheet('none')
              navigation.dispatch(CommonActions.navigate(target.route))
            }}
          />
        ) : null}

        {sheet === 'dag' ? (
          <CanvasSheet title="DAG 运行" onClose={() => setSheet('none')}>
            <Text style={styles.dagLead}>
              提交同一份 DAG(version / nodes / edges)执行,拿到 runId 后去任务进度看结果。
            </Text>
            <View style={styles.bannerRow}>
              <Button variant="outline" size="sm" onPress={() => setDagText(SAMPLE_DAG)}>
                插入示例
              </Button>
              <Button variant="default" size="sm" disabled={dagBusy} onPress={() => void runDag()}>
                {dagBusy ? '运行中…' : '运行'}
              </Button>
            </View>
            <Text style={styles.dagLabel}>DAG JSON</Text>
            <Input
              multiline
              value={dagText}
              onChangeText={setDagText}
              autoCapitalize="none"
              autoCorrect={false}

              style={[styles.dagFieldTall, styles.dagMono]}
            />
            <Text style={styles.dagLabel}>初始输入(可选)</Text>
            <Input
              multiline
              value={dagInput}
              onChangeText={setDagInput}
              placeholder="整图执行的输入文本"

              style={styles.dagInputTall}
            />
            {dagError ? (
              <View style={styles.bannerColumn}>
                <Text style={styles.bannerDangerText}>{dagError}</Text>
              </View>
            ) : null}
            {dagRunId ? (
              <View style={styles.runCard}>
                <Text style={styles.runTitle}>已提交运行</Text>
                <Text selectable style={styles.runText}>
                  {`runId:${dagRunId}`}
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => navigation.navigate('AgentPlanProgress')}
                >
                  去看任务进度
                </Button>
              </View>
            ) : null}
          </CanvasSheet>
        ) : null}
      </View>
    </PageShell>
  )
}

function makeStyles(tk: AppTokens) {
  return StyleSheet.create({
    root: {
      flex: 1,
      gap: rnSpacing.sm,
      position: 'relative',
    },
    toolbar: {
      flexGrow: 0,
      flexShrink: 0,
    },
    toolbarContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
      paddingRight: rnSpacing.md,
    },
    toolbarDivider: {
      width: STROKE_WIDTH.base,
      height: rnSpacing.lg,
      alignSelf: 'center',
    },
    zoomText: {
      ...rnType.caption,
      color: tk.text.secondary,
      minWidth: rnSpacing['2xs'] * 18,
      textAlign: 'center',
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    statusTitle: {
      ...rnType.bodySm,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
      flexShrink: 1,
    },
    statusText: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.card,
    },
    bannerAccent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.selected,
      backgroundColor: tk.surface.card,
    },
    bannerColumn: {
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.danger,
      backgroundColor: tk.surface.card,
    },
    bannerRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    bannerText: {
      ...rnType.bodySm,
      color: tk.text.primary,
      flexShrink: 1,
    },
    bannerDangerText: {
      ...rnType.bodySm,
      color: tk.danger.deepText,
    },
    canvasHost: {
      flex: 1,
      minHeight: rnSpacing['2xs'] * 160,
      position: 'relative',
    },
    canvasSurface: {
      ...cardSurface(tk),
      flex: 1,
      position: 'relative',
      overflow: 'hidden',
    },
    hintOverlay: {
      position: 'absolute',
      left: rnSpacing.lg,
      right: rnSpacing.lg,
      top: '42%',
      alignItems: 'center',
    },
    hintText: {
      ...rnType.bodySm,
      color: tk.text.tertiary,
      textAlign: 'center',
    },
    selectionBar: {
      ...cardSurfaceRaised(tk),
      position: 'absolute',
      left: rnSpacing.sm,
      right: rnSpacing.sm,
      bottom: rnSpacing.sm,
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
    },
    selectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    selectionTitle: {
      ...rnType.caption,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
      flexShrink: 1,
    },
    selectionReadiness: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    selectionActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingRight: rnSpacing.sm,
    },
    selectionRunSummary: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    dagLead: {
      ...rnType.bodySm,
      color: tk.text.secondary,
    },
    dagLabel: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
    dagFieldTall: {
      minHeight: rnSpacing['2xs'] * 70,
      textAlignVertical: 'top',
    },
    dagInputTall: {
      minHeight: rnSpacing['2xs'] * 40,
      textAlignVertical: 'top',
    },
    dagMono: {
      fontFamily: RN_FONT_FAMILIES.mono,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
    },
    runCard: {
      ...cardSurfaceRaised(tk),
      gap: rnSpacing.xs,
      padding: rnSpacing.sm,
    },
    runTitle: {
      ...rnType.bodySm,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    runText: {
      ...rnType.caption,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
