// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { TapTarget, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { ChatEmptyState } from '@/components/chat/ChatEmptyState'
import { CanvasOverlay } from '@/components/chat/canvas-overlay'
import { useToolApprovalPending } from '@/components/ai/tool-approval-helpers'
import { cn } from '@/lib/utils'
import { useKeyedCopyFeedback } from '@/hooks/use-copy-feedback'

// 工具审批弹窗体量大且只在有待审批请求时出现，按需加载（P1C：与经典 MessageList 同款，画布模式不再丢弹窗）
const ToolApprovalDialog = dynamic(
  () => import('@/components/ai/tool-approval-dialog').then((m) => m.ToolApprovalDialog),
  { ssr: false },
)
import {
  WORLD_MAX_WIDTH,
  WORLD_MIN_WIDTH,
  FLOW_DIRECTORY_FILTERS,
  FLOW_VISIBLE_STEP,
  MIN_SCALE,
  MAX_SCALE,
  clamp,
  buildFlowNodes,
  flowConversationMarkdown,
  flowHighlightSegments,
  flowNodeCollapsible,
  flowNodeSnippet,
  flowSearchNodeFocus,
  lastFlowOutputNodeId,
  searchFlowNodes,
  stepFlowSearchIndex,
} from './chat-flow-canvas-model'
import type {
  FlowDirectoryOrder,
  FlowNode,
  FlowNodeKindFilter,
  FlowTransform,
  ChatFlowCanvasProps,
  FlowBuildCache,
} from './chat-flow-canvas-model'
import { FlowNodeCard } from './chat-flow-node-card'
import { usePaneChatStore, useOptionalPaneId } from '@/stores/chat-pane-context'
import { useMessageActionBridge } from '@/components/chat/message-shared/use-message-action-bridge'

const KIND_KEY: Record<FlowNode['kind'], string> = {
  user: 'flow.kindUser',
  reasoning: 'flow.kindReasoning',
  tool: 'flow.kindTool',
  output: 'flow.kindOutput',
  pending: 'flow.kindPending',
  error: 'flow.kindError',
}

/** 占位符只用来定位 i18n 模板里的摘要槽位,渲染时切成前后两段加高亮片段 */
const OUTLINE_EXCERPT_SLOT = '\uE000'

export { splitFlowContentBlocks, buildFlowNodes } from './chat-flow-canvas-model'
export type { ChatFlowCanvasProps, FlowBuildCache } from './chat-flow-canvas-model'

/**
 * ChatFlowCanvas — 对话「流式无限画布」渲染器(2026-12-17 立)。
 *
 * 把一条会话从「一列死消息」改造成一张可平移/缩放的无限画布:
 *  - 用户每次输入 = 一个输入框节点;
 *  - 助手思考、每个工具调用、每段输出各自成框,沿中轴自上而下排布;
 *  - 流式期间随着内容增长不断追加新框,最后一个框内文字实时刷新;
 *  - 自动跟随最新输出(用户手动平移/缩放后暂停跟随,可点「跟随最新」恢复);
 *  - 画布底层为点阵网格,支持滚轮平移、Ctrl/⌘ + 滚轮缩放、拖拽平移、双击适应。
 *
 * 本组件只消费消息数据与选中回调,不持有会话状态;发送/停止仍由宿主
 * (AISidePanel 的 MessageInput 或画布对话节点内的输入框)负责。
 */

/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 自定义无限画布本体需要可聚焦并接收指针/键盘手势,已声明 role="application" 与 aria-label;节点多选/右键菜单亦属画布手势层 */
export function ChatFlowCanvas({
  messages,
  isStreaming,
  className,
  compact = false,
  conversationKey,
  isLoading,
  loadingLabel,
  emptyTitle,
  emptyHint,
  emptyExtra,
  emptyKind,
  onTemplateSelect,
  hasMoreHistory,
  loadingMoreHistory,
  onLoadMoreHistory,
  onApplyDiff,
  onRejectDiff,
  onQuote,
  onRetry,
  versionInfoByMessageId,
  onSelectMessageVersion,
}: ChatFlowCanvasProps) {
  const t = useTranslations('chat')
  const tCommon = useTranslations('common')
  // 画布气泡上的编辑/重新生成等按钮派发 ihui:* 事件，由这里挂的共享事件桥接住（与经典消息流同一套闭环）
  const actionChatStore = usePaneChatStore()
  const actionPaneId = useOptionalPaneId()
  useMessageActionBridge(actionChatStore, actionPaneId)
  const toolApprovalPending = useToolApprovalPending()

  const flowCacheRef = React.useRef<FlowBuildCache>({ byMessageId: new Map() })
  const nodes = React.useMemo(
    () => buildFlowNodes(messages, isStreaming, flowCacheRef.current),
    [messages, isStreaming],
  )
  const latestOutputNodeId = React.useMemo(() => lastFlowOutputNodeId(nodes), [nodes])
  // P1A-1 底座：画布节点只存投影文本；气泡上的反馈/编辑/更多等动作要读完整消息对象，按 messageId 建索引
  const messageById = React.useMemo(() => {
    const map = new Map<string, (typeof messages)[number]>()
    for (const item of messages) {
      if (item?.id) map.set(item.id, item)
    }
    return map
  }, [messages])
  // 正在流式的那条消息每个 token 都会换对象：不把它传给已落成的节点，避免整条消息的旧节点跟着重渲染
  // （动作栏在流式期间本就禁用反馈/编辑/重新生成，等流式结束再挂上完整消息）
  const streamingMessageId = isStreaming ? messages[messages.length - 1]?.id : undefined

  const viewportRef = React.useRef<HTMLDivElement | null>(null)
  const worldRef = React.useRef<HTMLDivElement | null>(null)
  const [viewportSize, setViewportSize] = React.useState({ w: 0, h: 0 })
  const viewportSizeRef = React.useRef(viewportSize)
  viewportSizeRef.current = viewportSize
  const worldHeightRef = React.useRef(0)
  const followRafRef = React.useRef<number | null>(null)
  const [transform, setTransform] = React.useState<FlowTransform>({ x: 0, y: 16, scale: 1 })
  const transformRef = React.useRef(transform)
  transformRef.current = transform
  const [follow, setFollow] = React.useState(true)
  const followRef = React.useRef(true)
  const { copiedKey: copiedId, copy: copyKey } = useKeyedCopyFeedback<string>(1600)
  const [outlineOpen, setOutlineOpen] = React.useState(false)
  const [outlineQuery, setOutlineQuery] = React.useState('')
  const [outlineKind, setOutlineKind] = React.useState<FlowNodeKindFilter>('all')
  const [outlineOrder, setOutlineOrder] = React.useState<FlowDirectoryOrder>('newest')
  const [searchNav, setSearchNav] = React.useState<{
    query: string
    ids: string[]
    index: number
    kind: FlowNodeKindFilter
    order: FlowDirectoryOrder
  } | null>(null)
  const outlineListRef = React.useRef<HTMLDivElement | null>(null)
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set())
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null)
  const [highlightQuery, setHighlightQuery] = React.useState('')
  // P1B-6 右键菜单 + 多选：Ctrl/⌘ 点击多选节点；右键节点弹出批量操作菜单
  const [selectedNodeIds, setSelectedNodeIds] = React.useState<Set<string>>(() => new Set())
  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number } | null>(null)
  const highlightTimerRef = React.useRef<number | null>(null)

  const outlineHits = React.useMemo(
    () => searchFlowNodes(nodes, outlineQuery, { kind: outlineKind, order: outlineOrder }),
    [nodes, outlineQuery, outlineKind, outlineOrder],
  )
  const outlineFiltered = outlineQuery.trim().length > 0 || outlineKind !== 'all'
  const activeSearchNodeId = searchNav?.ids[searchNav.index] ?? null
  React.useEffect(() => {
    const container = outlineListRef.current
    if (!container) return
    const activeRow =
      outlineOpen && activeSearchNodeId
        ? container.querySelector<HTMLElement>(
            `[data-testid="flow-directory-item-${activeSearchNodeId}"]`,
          )
        : null
    if (activeRow) {
      const rowRect = activeRow.getBoundingClientRect()
      const boxRect = container.getBoundingClientRect()
      if (rowRect.top < boxRect.top) container.scrollTop += rowRect.top - boxRect.top - 8
      else if (rowRect.bottom > boxRect.bottom)
        container.scrollTop += rowRect.bottom - boxRect.bottom + 8
      return
    }
    container.scrollTop = 0
  }, [outlineOpen, outlineQuery, outlineKind, outlineOrder, activeSearchNodeId])
  const copyAllText = React.useMemo(() => flowConversationMarkdown(nodes), [nodes])
  const copiedAll = copiedId === '__flow_all__'

  const resetKey = conversationKey ?? messages[0]?.id ?? ''
  /** 超长会话只铺开最近的窗口,往上可一键展开更早的节点(避免几百个框同时挂载卡顿)。
   * 初始值直接按当前节点数收口 —— 旧写法先挂满全量节点再由 effect 裁到 80,首帧白白大卡一次。 */
  const [visibleFloor, setVisibleFloor] = React.useState(() =>
    Math.max(0, nodes.length - FLOW_VISIBLE_STEP),
  )
  const [floorResetKey, setFloorResetKey] = React.useState(resetKey)
  if (floorResetKey !== resetKey) {
    // 切换会话/首条消息落地:窗口从最新 80 个框重新起算(render 期收敛,避免多渲染一帧全量)
    setFloorResetKey(resetKey)
    setVisibleFloor(Math.max(0, nodes.length - FLOW_VISIBLE_STEP))
  }
  const effectiveFloor = Math.max(0, Math.min(visibleFloor, nodes.length - 1))
  const visibleNodes = effectiveFloor > 0 ? nodes.slice(effectiveFloor) : nodes
  const hiddenNodeCount = effectiveFloor

  const worldWidth =
    viewportSize.w > 0
      ? Math.max(WORLD_MIN_WIDTH, Math.min(WORLD_MAX_WIDTH, viewportSize.w - 16))
      : WORLD_MIN_WIDTH
  const worldWidthRef = React.useRef(worldWidth)
  worldWidthRef.current = worldWidth
  const hasNodes = nodes.length > 0

  /**
   * 把视口滚到最新节点底部(跟随流式输出)。
   * 性能(2026-12-17 对标 Chrome):高度取 ResizeObserver 缓存的 worldHeightRef,
   * 不再每帧读 world.offsetHeight 强制同步布局;视口尺寸取 ref 缓存值。
   */
  const applyFollow = React.useCallback((contentHeight?: number) => {
    if (!followRef.current) return
    const { w: vw, h: vh } = viewportSizeRef.current
    if (vh <= 0 || vw <= 0) return
    const worldW = worldWidthRef.current
    const measured = contentHeight ?? worldHeightRef.current
    setTransform((prev) => {
      const scaledHeight = measured * prev.scale
      const nextY = scaledHeight + 24 > vh ? vh - 24 - scaledHeight : 16
      const nextX = (vw - worldW * prev.scale) / 2
      if (Math.abs(prev.y - nextY) < 0.5 && Math.abs(prev.x - nextX) < 0.5) return prev
      return { ...prev, x: nextX, y: nextY }
    })
  }, [])

  /** 同一个 rAF 内只跟随一次:流式每帧多次内容变更(ResizeObserver / 尺寸 effect)合并成一次写入 */
  const scheduleFollow = React.useCallback(() => {
    if (!followRef.current) return
    if (followRafRef.current !== null) return
    let ran = false
    const id = requestAnimationFrame(() => {
      ran = true
      followRafRef.current = null
      applyFollow()
    })
    if (!ran) followRafRef.current = id
  }, [applyFollow])

  React.useEffect(
    () => () => {
      if (followRafRef.current !== null) cancelAnimationFrame(followRafRef.current)
      followRafRef.current = null
    },
    [],
  )

  // 视口尺寸观测(同值不 setState,避免每次观察回调都触发重渲染)
  React.useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const apply = () => {
      const next = { w: el.clientWidth, h: el.clientHeight }
      viewportSizeRef.current = next
      setViewportSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next))
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasNodes])

  // 切换会话或首次出现消息:回到画布顶部并重新开启跟随(窗口已在 render 期按 resetKey 重置)
  const prevResetKeyRef = React.useRef('')
  React.useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return
    prevResetKeyRef.current = resetKey
    followRef.current = true
    setFollow(true)
    setTransform({ x: 0, y: 16, scale: 1 })
    setOutlineOpen(false)
    setOutlineQuery('')
    setOutlineKind('all')
    setOutlineOrder('newest')
    setSearchNav(null)
    setExpandedIds(new Set())
    setSelectedNodeIds(new Set())
    setContextMenu(null)
    setHighlightQuery('')
    scheduleFollow()
  }, [resetKey, scheduleFollow])

  // 内容高度变化由 ResizeObserver 驱动跟随:不再每条增量都跑 useLayoutEffect + 读 offsetHeight
  // (那只会在每个 token 上强制一次同步布局,并多排一轮 setState)。
  React.useEffect(() => {
    const world = worldRef.current
    if (!world) return
    worldHeightRef.current = world.offsetHeight
    const ro = new ResizeObserver((entries) => {
      const entry = entries?.[0]
      const borderBox = entry?.borderBoxSize?.[0]
      const height = borderBox ? borderBox.blockSize : entry?.contentRect.height
      if (typeof height === 'number' && height > 0) worldHeightRef.current = height
      scheduleFollow()
    })
    ro.observe(world)
    return () => ro.disconnect()
  }, [hasNodes, scheduleFollow])

  // 视口宽度变化时保持画布水平居中(用户未缩放/拖拽时)
  React.useEffect(() => {
    if (!viewportSize.w) return
    if (!followRef.current) return
    scheduleFollow()
  }, [viewportSize.w, viewportSize.h, worldWidth, scheduleFollow])

  const zoomBy = React.useCallback((factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current
    if (!viewport) return
    const rect = viewport.getBoundingClientRect()
    const localX = clientX !== undefined ? clientX - rect.left : rect.width / 2
    const localY = clientY !== undefined ? clientY - rect.top : rect.height / 2
    followRef.current = false
    setFollow(false)
    setTransform((prev) => {
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE)
      if (Math.abs(nextScale - prev.scale) < 0.0001) return prev
      const worldX = (localX - prev.x) / prev.scale
      const worldY = (localY - prev.y) / prev.scale
      return {
        scale: nextScale,
        x: localX - worldX * nextScale,
        y: localY - worldY * nextScale,
      }
    })
  }, [])

  const fitView = React.useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    followRef.current = true
    setFollow(true)
    const vw = viewport.clientWidth
    const worldW = worldWidthRef.current
    setTransform({ scale: 1, x: (vw - worldW) / 2, y: 16 })
    scheduleFollow()
  }, [scheduleFollow])

  /** 恢复自动跟随并滚到最新输出(工具栏、底部悬浮按钮共用) */
  const resumeFollow = React.useCallback(() => {
    followRef.current = true
    setFollow(true)
    scheduleFollow()
  }, [scheduleFollow])

  /** 一键恢复 100% 并保持水平居中(工具栏百分比按钮与快捷键 0 共用) */
  const resetZoom = React.useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    followRef.current = false
    setFollow(false)
    setTransform((prev) => ({
      scale: 1,
      x: (viewport.clientWidth - worldWidthRef.current) / 2,
      y: prev.y,
    }))
  }, [])

  /** 节点目录跳转:把目标框移到视口中央并短暂高亮;搜索跳转时自动展开长节点并标出命中片段 */
  const jumpToNode = React.useCallback(
    (nodeId: string, matchQuery = '') => {
      const world = worldRef.current
      const viewport = viewportRef.current
      if (!world || !viewport) return
      const escaped =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(nodeId)
          : nodeId.replace(/"/g, '\\"')
      const el = world.querySelector<HTMLElement>(`[data-flow-node="${escaped}"]`)
      if (!el) {
        // 目标节点还在折叠的早期窗口里:先展开到它,下一帧再定位
        const index = nodes.findIndex((node) => node.id === nodeId)
        if (index >= 0) {
          setVisibleFloor(index)
          window.setTimeout(() => jumpToNode(nodeId, matchQuery), 80)
        }
        return
      }
      const node = nodes.find((item) => item.id === nodeId)
      const shouldExpand = Boolean(node && flowNodeCollapsible(node) && !expandedIds.has(nodeId))
      if (shouldExpand) {
        setExpandedIds((prev) => {
          const next = new Set(prev)
          next.add(nodeId)
          return next
        })
      }
      const scale = transformRef.current.scale
      const worldRect = world.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      const relTop = (rect.top - worldRect.top) / scale
      const relHeight = rect.height / scale
      const nextX = (viewport.clientWidth - worldWidthRef.current * scale) / 2
      const nextY = shouldExpand
        ? Math.max(24, viewport.clientHeight * 0.12) - relTop * scale
        : viewport.clientHeight / 2 - (relTop + relHeight / 2) * scale
      followRef.current = false
      setFollow(false)
      setTransform((prev) => ({ ...prev, x: nextX, y: nextY }))
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
      setHighlightedId(nodeId)
      setHighlightQuery(matchQuery.trim())
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlightedId(null)
        setHighlightQuery('')
      }, 1800)
    },
    [nodes, expandedIds],
  )

  /** 从目录搜索结果跳转:多命中时保留搜索结果导航条,不用重开目录就能逐个看 */
  const jumpFromOutline = React.useCallback(
    (nodeId: string) => {
      const rawQuery = outlineQuery
      const query = rawQuery.trim()
      if (query && outlineHits.length > 1) {
        const index = outlineHits.findIndex((hit) => hit.node.id === nodeId)
        if (index >= 0) {
          setSearchNav({
            query,
            ids: outlineHits.map((hit) => hit.node.id),
            index,
            kind: outlineKind,
            order: outlineOrder,
          })
        } else {
          setSearchNav(null)
        }
      } else {
        setSearchNav(null)
      }
      setOutlineOpen(false)
      setOutlineQuery('')
      jumpToNode(nodeId, rawQuery)
    },
    [outlineQuery, outlineHits, outlineKind, outlineOrder, jumpToNode],
  )

  const reopenSearchResults = React.useCallback(() => {
    if (!searchNav) return
    setOutlineQuery(searchNav.query)
    setOutlineKind(searchNav.kind)
    setOutlineOrder(searchNav.order)
    setOutlineOpen(true)
  }, [searchNav])

  const stepSearchNav = React.useCallback(
    (delta: number) => {
      if (!searchNav || searchNav.ids.length < 2) return
      const index = stepFlowSearchIndex(searchNav.index, searchNav.ids.length, delta)
      const nodeId = searchNav.ids[index]
      if (!nodeId) return
      setSearchNav({ ...searchNav, index })
      jumpToNode(nodeId, searchNav.query)
    },
    [searchNav, jumpToNode],
  )

  /** 退出搜索逐条查看:同时收掉一次性跳转高亮,避免关闭后仍残留描边 */
  const closeSearchNav = React.useCallback(() => {
    setSearchNav(null)
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current)
      highlightTimerRef.current = null
    }
    setHighlightedId(null)
    setHighlightQuery('')
  }, [])

  // 流式开始 → 自动恢复跟随最新,并收起上一轮的搜索结果导航(两端同判据),
  // 避免用户搜完旧节点后发新问题,画面停在旧位置或旧搜索条挡住正在生成的回答。
  const prevStreamingRef = React.useRef(isStreaming)
  React.useEffect(() => {
    if (isStreaming && !prevStreamingRef.current) {
      followRef.current = true
      setFollow(true)
      closeSearchNav()
    }
    prevStreamingRef.current = isStreaming
  }, [isStreaming, closeSearchNav])

  // 搜索逐条查看的键盘快捷操作:Esc 退出、回车/↓ 下一个、Shift+回车/↑ 上一个。
  // 输入框内不劫持按键(目录搜索框自己处理回车/Esc);聚焦按钮时回车保留原生点击行为。
  React.useEffect(() => {
    if (!searchNav) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input,textarea,select,[contenteditable="true"]')) return
      if (event.key === 'Escape') {
        if (outlineOpen) return
        event.preventDefault()
        closeSearchNav()
        return
      }
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const interactive = Boolean(target?.closest('button,a,[role="button"]'))
      const next =
        event.key === 'ArrowDown' || (event.key === 'Enter' && !event.shiftKey && !interactive)
      const prev =
        event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey && !interactive)
      if (!next && !prev) return
      event.preventDefault()
      stepSearchNav(next ? 1 : -1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [searchNav, outlineOpen, stepSearchNav, closeSearchNav])

  /** 画布聚焦时的键盘快捷键:+ / - 缩放、0 重置 100%、F 或 End 回到最新输出 */
  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        target !== viewportRef.current &&
        target.closest('button,a,input,textarea,select,[contenteditable="true"]')
      ) {
        return
      }
      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        zoomBy(1.2)
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        zoomBy(1 / 1.2)
      } else if (event.key === '0') {
        event.preventDefault()
        resetZoom()
      } else if (event.key === 'f' || event.key === 'F' || event.key === 'End') {
        event.preventDefault()
        resumeFollow()
      }
    },
    [zoomBy, resetZoom, resumeFollow],
  )

  // 滚轮:普通滚轮平移画布,Ctrl/⌘ + 滚轮以光标为中心缩放
  React.useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const handleWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('[data-flow-scroll="true"]')) return
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        const factor = Math.exp(-event.deltaY * 0.0015)
        zoomBy(factor, event.clientX, event.clientY)
        return
      }
      event.preventDefault()
      if (event.deltaX === 0 && event.deltaY === 0) return
      followRef.current = false
      setFollow(false)
      setTransform((prev) => ({
        ...prev,
        x: prev.x - event.deltaX,
        y: prev.y - event.deltaY,
      }))
    }
    viewport.addEventListener('wheel', handleWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', handleWheel)
  }, [zoomBy, hasNodes])

  // 指针拖拽平移 + 触屏双指捏合缩放(输入控件、可选中文本与按钮不触发)
  const dragRef = React.useRef<{
    pointerId: number
    startX: number
    startY: number
    startTx: number
    startTy: number
  } | null>(null)
  const pointersRef = React.useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchRef = React.useRef<{
    dist: number
    scale: number
    worldX: number
    worldY: number
    midX: number
    midY: number
  } | null>(null)
  const handlePointerDown = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const target = event.target as HTMLElement | null
    if (
      target?.closest(
        'button,a,input,textarea,select,[contenteditable="true"],[data-flow-no-pan],[data-flow-selectable="true"]',
      )
    ) {
      return
    }
    const viewport = viewportRef.current
    if (!viewport) return
    setOutlineOpen(false)
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    try {
      viewport.setPointerCapture(event.pointerId)
    } catch {
      // 捕获失败不阻断拖拽
    }
    if (pointersRef.current.size >= 2) {
      const points = Array.from(pointersRef.current.values()).slice(0, 2)
      const rect = viewport.getBoundingClientRect()
      const midX = (points[0]!.x + points[1]!.x) / 2 - rect.left
      const midY = (points[0]!.y + points[1]!.y) / 2 - rect.top
      const dist = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y)
      const current = transformRef.current
      pinchRef.current = {
        dist: Math.max(dist, 1),
        scale: current.scale,
        worldX: (midX - current.x) / current.scale,
        worldY: (midY - current.y) / current.scale,
        midX,
        midY,
      }
      dragRef.current = null
      followRef.current = false
      setFollow(false)
      return
    }
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTx: transformRef.current.x,
      startTy: transformRef.current.y,
    }
    followRef.current = false
    setFollow(false)
  }, [])

  const handlePointerMove = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    const pinch = pinchRef.current
    if (pinch && pointersRef.current.size >= 2) {
      const viewport = viewportRef.current
      if (!viewport) return
      const points = Array.from(pointersRef.current.values()).slice(0, 2)
      const rect = viewport.getBoundingClientRect()
      const midX = (points[0]!.x + points[1]!.x) / 2 - rect.left
      const midY = (points[0]!.y + points[1]!.y) / 2 - rect.top
      const dist = Math.hypot(points[0]!.x - points[1]!.x, points[0]!.y - points[1]!.y)
      const nextScale = clamp(pinch.scale * (dist / pinch.dist), MIN_SCALE, MAX_SCALE)
      setTransform({
        scale: nextScale,
        x: midX - pinch.worldX * nextScale,
        y: midY - pinch.worldY * nextScale,
      })
      return
    }
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    setTransform((prev) => ({
      ...prev,
      x: drag.startTx + dx,
      y: drag.startTy + dy,
    }))
  }, [])

  const endDrag = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    const drag = dragRef.current
    if (drag && drag.pointerId === event.pointerId) dragRef.current = null
    try {
      viewportRef.current?.releasePointerCapture(event.pointerId)
    } catch {
      // 已释放则忽略
    }
  }, [])

  const handleCopy = React.useCallback(
    (node: FlowNode) => {
      if (!node.text) return
      void copyKey(node.id, node.text)
    },
    [copyKey],
  )

  const handleCopyAll = React.useCallback(() => {
    if (!copyAllText) return
    void copyKey('__flow_all__', copyAllText)
  }, [copyAllText, copyKey])

  // ── P1B-6 多选 + 右键菜单 ────────────────────────────────────────────────
  const selectedNodes = React.useMemo(
    () => nodes.filter((node) => selectedNodeIds.has(node.id)),
    [nodes, selectedNodeIds],
  )
  const selectedPlainText = React.useMemo(
    () =>
      selectedNodes
        .map((node) => node.text)
        .filter(Boolean)
        .join('\n\n'),
    [selectedNodes],
  )
  const handleNodeClick = React.useCallback((event: React.MouseEvent, nodeId: string) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('button,a,input,textarea,select,[data-flow-no-pan]')) return
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      setSelectedNodeIds((prev) => {
        const next = new Set(prev)
        if (next.has(nodeId)) next.delete(nodeId)
        else next.add(nodeId)
        return next
      })
      return
    }
    setSelectedNodeIds((prev) => (prev.size > 0 ? new Set() : prev))
    setContextMenu(null)
  }, [])
  const handleNodeContextMenu = React.useCallback((event: React.MouseEvent, nodeId: string) => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedNodeIds((prev) => (prev.has(nodeId) ? prev : new Set([nodeId])))
    const maxX = Math.max(8, window.innerWidth - 208)
    const maxY = Math.max(8, window.innerHeight - 256)
    setContextMenu({ x: Math.min(event.clientX, maxX), y: Math.min(event.clientY, maxY) })
  }, [])
  React.useEffect(() => {
    if (!contextMenu) return
    const close = (event?: Event) => {
      const target = event?.target as HTMLElement | null
      if (target?.closest?.('[data-testid="flow-context-menu"]')) return
      setContextMenu(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setContextMenu(null)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', onKey)
    }
  }, [contextMenu])
  const handleCopySelected = React.useCallback(() => {
    if (selectedPlainText) void copyKey('__flow_selected__', selectedPlainText)
    setContextMenu(null)
  }, [selectedPlainText, copyKey])
  const handleQuoteSelected = React.useCallback(() => {
    if (selectedPlainText && onQuote) onQuote(selectedPlainText)
    setContextMenu(null)
  }, [selectedPlainText, onQuote])
  const handleSelectAllNodes = React.useCallback(() => {
    setSelectedNodeIds(new Set(visibleNodes.map((node) => node.id)))
    setContextMenu(null)
  }, [visibleNodes])
  const handleClearSelection = React.useCallback(() => {
    setSelectedNodeIds(new Set())
    setContextMenu(null)
  }, [])
  const handleDeleteSelected = React.useCallback(() => {
    const messageIds = new Set(
      selectedNodes.map((node) => node.messageId).filter((id): id is string => Boolean(id)),
    )
    if (messageIds.size > 0) {
      const store = actionChatStore.getState()
      const next = store.messages.filter((m) => !messageIds.has(m.id))
      if (next.length !== store.messages.length) actionChatStore.setState({ messages: next })
    }
    setSelectedNodeIds(new Set())
    setContextMenu(null)
  }, [selectedNodes, actionChatStore])

  const closeOutline = React.useCallback(() => {
    setOutlineOpen(false)
    setOutlineQuery('')
    setOutlineKind('all')
    setOutlineOrder('newest')
  }, [])

  /** 目录项内直接引用:内容写回输入框后收起目录,不用先跳过去再找引用按钮 */
  const quoteFromOutline = React.useCallback(
    (node: FlowNode) => {
      if (!onQuote || !node.text.trim()) return
      onQuote(node.text)
      closeOutline()
    },
    [closeOutline, onQuote],
  )

  const toggleNodeCollapsed = React.useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId)
      else next.add(nodeId)
      return next
    })
  }, [])

  React.useEffect(
    () => () => {
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
    },
    [],
  )

  const hasContent = hasNodes

  if (!hasContent && !isStreaming) {
    if (compact) {
      return (
        <div
          className={cn(
            'relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-md p-4 text-center',
            className,
          )}
        >
          <p className="max-w-[260px] text-size-caption leading-relaxed text-muted-foreground">
            {isLoading ? (loadingLabel ?? t('loading')) : t('flow.compactHint')}
          </p>
        </div>
      )
    }
    return (
      <div
        // 空态透明:面板 aside 已铺纯白/纯黑画布底与连续点阵,空态不再自带背景色块。
        className={cn('relative h-full min-h-0 w-full overflow-hidden', className)}
        data-testid="chat-flow-canvas-empty"
      >
        <ChatEmptyState
          isLoading={isLoading}
          loadingLabel={loadingLabel ?? t('loading')}
          emptyTitle={emptyTitle ?? t('empty')}
          emptyHint={emptyHint ?? t('emptyHint')}
          extra={emptyExtra}
          onTemplateSelect={emptyKind === 'anchor-unresolved' ? undefined : onTemplateSelect}
          brandSlogan={emptyKind === 'welcome' ? tCommon('brandSlogan') : undefined}
          t={t}
        />
      </div>
    )
  }

  return (
    <TapTarget asChild><div
      ref={viewportRef}
      data-testid="chat-flow-canvas"
      data-flow-scale={transform.scale.toFixed(2)}
      data-flow-node-count={nodes.length}
      data-flow-visible-count={visibleNodes.length}
      tabIndex={0}
      role="application"
      aria-label={t('flow.canvasAria')}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={(event) => {
        const target = event.target as HTMLElement | null
        if (
          target?.closest(
            'button,a,input,textarea,select,[contenteditable="true"],[data-flow-no-pan],[data-flow-selectable="true"]',
          )
        ) {
          return
        }
        fitView()
      }}
      className={cn(
        // 透明画布:底色与点阵统一由 AI 面板 aside 铺,画布自己不再叠第二层背景色与点阵。
        'relative h-full min-h-0 w-full touch-none select-none overflow-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-line-focus',
        className,
      )}
      style={{ cursor: 'grab' }}
    >
      <div
        ref={worldRef}
        data-testid="chat-flow-world"
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{
          width: worldWidth,
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
        }}
      >
        <div
          className={cn(
            'relative flex flex-col gap-6 px-1 pb-8',
            compact ? 'pt-16' : 'pt-[calc(var(--spacing-6xl)_+_var(--spacing-3xl))]',
          )}
        >
          {hasMoreHistory && onLoadMoreHistory && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={Boolean(loadingMoreHistory)}
                onClick={() => {
                  setVisibleFloor(0)
                  onLoadMoreHistory()
                }}
              >
                {loadingMoreHistory ? t('flow.loadHistoryLoading') : t('flow.loadEarlier')}
              </Button>
            </div>
          )}

          {hiddenNodeCount > 0 && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setVisibleFloor((prev) => Math.max(0, prev - FLOW_VISIBLE_STEP))}
              >
                {t('flow.showEarlier', {
                  show: Math.min(hiddenNodeCount, FLOW_VISIBLE_STEP),
                  total: hiddenNodeCount,
                })}
              </Button>
            </div>
          )}

          {visibleNodes.map((node, index) => {
            // 思考框与 Qoder 对齐:默认折叠成「深度思考 ›」一行,点开才显示正文;
            // 超长节点(用户/输出)沿用原有「默认折叠为摘要」的规则。
            const collapsible =
              flowNodeCollapsible(node) ||
              (node.kind === 'reasoning' && node.text.trim().length > 0)
            const collapsed = collapsible && !expandedIds.has(node.id)
            const focus = flowSearchNodeFocus(
              node.id,
              highlightedId,
              highlightQuery,
              activeSearchNodeId,
              searchNav?.query ?? '',
            )
            // P1C-2：业务表单卡等「消息后挂件」只挂在一条消息的最后一个节点上，避免多块输出重复挂
            const nextVisible = visibleNodes[index + 1]
            const isLastOfMessage = !nextVisible || nextVisible.messageId !== node.messageId
            return (
              <div
                key={node.id}
                className="relative"
                data-flow-node-selected={selectedNodeIds.has(node.id) ? '1' : undefined}
                onClick={(event) => handleNodeClick(event, node.id)}
                onContextMenu={(event) => handleNodeContextMenu(event, node.id)}
              >
                {(index > 0 || hiddenNodeCount > 0) && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-6 left-1/2 h-6 -translate-x-1/2"
                  />
                )}
                <FlowNodeCard
                  node={node}
                  message={
                    node.messageId && node.messageId !== streamingMessageId
                      ? messageById.get(node.messageId)
                      : undefined
                  }
                  streaming={isStreaming}
                  isLastOfMessage={isLastOfMessage}
                  copied={copiedId === node.id}
                  highlighted={focus.highlighted || selectedNodeIds.has(node.id)}
                  collapsed={collapsed}
                  collapsible={collapsible}
                  matchQuery={focus.matchQuery}
                  onToggleCollapse={toggleNodeCollapsed}
                  onCopy={handleCopy}
                  onQuote={onQuote}
                  onRetry={
                    isStreaming || !onRetry
                      ? undefined
                      : node.kind === 'error' || node.id === latestOutputNodeId
                        ? onRetry
                        : undefined
                  }
                  versionInfo={
                    node.kind === 'output' && node.id === `${node.messageId}-c-0`
                      ? versionInfoByMessageId?.get(node.messageId ?? '')
                      : undefined
                  }
                  onSelectMessageVersion={onSelectMessageVersion}
                  onApplyDiff={onApplyDiff}
                  onRejectDiff={onRejectDiff}
                />
              </div>
            )
          })}

          {isStreaming && (
            <div className="flex justify-center pb-1">
              <span className="inline-flex items-center gap-1.5 text-size-caption text-muted-foreground">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                {t('flow.streamingHint')}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-1.5 p-2">
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-line-divider bg-background px-2 py-0.5"
          data-flow-no-pan
        >
          {!compact && (
            <span className="text-size-badge font-medium text-muted-foreground">
              {t('flow.canvasTitle')}
            </span>
          )}
          <span className="text-size-badge tabular-nums text-muted-foreground">
            {t('flow.nodeCount', { count: nodes.length })}
          </span>
          {isStreaming && (
            <span className="inline-flex items-center gap-1 text-size-badge text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              {t('flow.liveStreaming')}
            </span>
          )}
          <Button
            type="button"
            size="xs"
            variant={outlineOpen ? 'default' : 'ghost'}
            aria-label={t('flow.outlineAria')}
            aria-expanded={outlineOpen}
            onClick={() => {
              if (outlineOpen) closeOutline()
              else setOutlineOpen(true)
            }}
          >
            {t('flow.outlineShort')}
          </Button>
        </div>
        <div
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-line-divider bg-background px-1 py-0.5"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => zoomBy(1 / 1.2)}
            aria-label={t('flow.zoomOutAria')}
          >
            {t('flow.zoomOut')}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="min-w-10 tabular-nums"
            onClick={resetZoom}
            aria-label={t('flow.resetZoomAria')}
          >
            {Math.round(transform.scale * 100)}%
          </Button>
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => zoomBy(1.2)}
            aria-label={t('flow.zoomInAria')}
          >
            {t('flow.zoomIn')}
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={fitView}>
            {t('flow.fit')}
          </Button>
        </div>
      </div>

      {outlineOpen && (
        <div
          className="pointer-events-auto absolute left-2 top-12 z-30 flex max-h-72 w-64 max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-lg border border-line-container bg-card shadow-elevation-md"
          data-flow-no-pan
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
            <span className="text-size-caption font-medium text-foreground">
              {outlineFiltered
                ? t('flow.searchMatches', { count: outlineHits.length })
                : t('flow.outlineTitle')}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="ghost"
                data-testid="flow-directory-order"
                onClick={() => setOutlineOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
              >
                {outlineOrder === 'newest' ? t('flow.orderNewest') : t('flow.orderOldest')}
              </Button>
              {copyAllText && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label={copiedAll ? t('flow.copyAllDone') : t('flow.copyAll')}
                  onClick={handleCopyAll}
                >
                  {copiedAll ? t('flow.copyAllDone') : t('flow.copyAll')}
                </Button>
              )}
              <span className="text-size-badge tabular-nums text-muted-foreground">
                {t('flow.outlineTotal', { count: nodes.length })}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1.5">
            <SearchInput
              value={outlineQuery}
              onChange={(event) => setOutlineQuery(event.target.value)}
              placeholder={t('flow.searchPlaceholder')}
              aria-label={t('flow.searchPlaceholder')}
              wrapperClassName="min-w-0 flex-1"
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  const first = outlineHits[0]
                  if (!first) return
                  event.preventDefault()
                  jumpFromOutline(first.node.id)
                } else if (event.key === 'Escape' && outlineQuery) {
                  event.preventDefault()
                  event.stopPropagation()
                  setOutlineQuery('')
                }
              }}
            />
            {outlineQuery && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="shrink-0 font-normal"
                aria-label={t('flow.clearSearch')}
                data-testid="flow-directory-search-clear"
                onClick={() => setOutlineQuery('')}
              >
                ×
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-1 p-1.5" data-flow-no-pan>
            {FLOW_DIRECTORY_FILTERS.map((kind) => {
              const active = outlineKind === kind
              return (
                <Button
                  key={kind}
                  type="button"
                  size="xs"
                  variant={active ? 'default' : 'ghost'}
                  aria-pressed={active}
                  onClick={() => setOutlineKind(kind)}
                >
                  {kind === 'all' ? t('voiceNote.groupAll') : t(KIND_KEY[kind])}
                </Button>
              )
            })}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1" ref={outlineListRef}>
            {outlineHits.length === 0 ? (
              <div className="px-2 py-4 text-center">
                <p className="text-size-caption text-muted-foreground">{t('flow.searchEmpty')}</p>
                {outlineFiltered && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    className="mt-2"
                    data-testid="flow-directory-empty-reset"
                    onClick={() => {
                      setOutlineQuery('')
                      setOutlineKind('all')
                    }}
                  >
                    {outlineQuery.trim() ? t('flow.clearSearch') : t('voiceNote.groupAll')}
                  </Button>
                )}
              </div>
            ) : (
              outlineHits.map(({ node, index }) => {
                const copied = copiedId === node.id
                const current = activeSearchNodeId === node.id
                const canQuote =
                  Boolean(onQuote) &&
                  node.text.trim().length > 0 &&
                  (node.kind === 'user' || node.kind === 'output' || node.kind === 'reasoning')
                const excerpt = flowNodeSnippet(node, outlineQuery)
                const kindLabel = t(KIND_KEY[node.kind])
                const lineTemplate = t('flow.outlineItem', {
                  index: index + 1,
                  kind: kindLabel,
                  excerpt: OUTLINE_EXCERPT_SLOT,
                })
                const slotAt = lineTemplate.indexOf(OUTLINE_EXCERPT_SLOT)
                const lineLead = slotAt >= 0 ? lineTemplate.slice(0, slotAt) : ''
                const lineTail = slotAt >= 0 ? lineTemplate.slice(slotAt + 1) : lineTemplate
                const excerptSegments = flowHighlightSegments(excerpt, outlineQuery)
                return (
                  <div key={node.id} className="flex min-w-0 items-center">
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="min-w-0 flex-1 justify-start overflow-hidden text-left"
                      aria-label={t('flow.jumpToAria', {
                        index: index + 1,
                        kind: kindLabel,
                        excerpt,
                      })}
                      data-testid={`flow-directory-item-${node.id}`}
                      onClick={() => jumpFromOutline(node.id)}
                    >
                      <span className="min-w-0 truncate">
                        {lineLead}
                        {excerptSegments.map((segment, segmentIndex) =>
                          segment.match ? (
                            <mark
                              key={`flow-hit-${segmentIndex}`}
                              className="rounded-md bg-secondary px-0.5 text-foreground"
                            >
                              {segment.text}
                            </mark>
                          ) : (
                            <React.Fragment key={`flow-text-${segmentIndex}`}>
                              {segment.text}
                            </React.Fragment>
                          ),
                        )}
                        {lineTail}
                      </span>
                    </Button>
                    {current && (
                      <span
                        className="ml-1 shrink-0 rounded-md bg-secondary px-1 text-size-badge text-foreground"
                        data-testid={`flow-directory-current-${node.id}`}
                      >
                        {t('flow.searchCurrent')}
                      </span>
                    )}
                    {canQuote && (
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        aria-label={t('flow.quoteAria')}
                        data-testid={`flow-directory-quote-${node.id}`}
                        onClick={() => quoteFromOutline(node)}
                      >
                        {t('flow.quote')}
                      </Button>
                    )}
                    {node.text.trim() && (
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        aria-label={copied ? t('flow.copied') : t('flow.copy')}
                        data-testid={`flow-directory-copy-${node.id}`}
                        onClick={() => handleCopy(node)}
                      >
                        {copied ? t('flow.copied') : t('flow.copy')}
                      </Button>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {searchNav && (
        <div
          className="pointer-events-none absolute inset-x-0 top-12 z-30 flex justify-center"
          data-flow-no-pan
        >
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-line-container bg-card px-2 py-1 shadow-elevation-md">
            <Button
              size="xs"
              variant="ghost"
              type="button"
              className="cursor-pointer text-size-caption tabular-nums"
              data-testid="flow-search-position"
              aria-label={t('flow.searchRecenter')}
              data-tooltip={t('flow.searchRecenter')}
              onClick={() => {
                if (activeSearchNodeId) jumpToNode(activeSearchNodeId, searchNav.query)
              }}
            >
              {t('flow.searchPosition', {
                current: searchNav.index + 1,
                total: searchNav.ids.length,
              })}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              data-testid="flow-search-results"
              onClick={reopenSearchResults}
            >
              {t('flow.searchResults')}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              data-testid="flow-search-prev"
              onClick={() => stepSearchNav(-1)}
            >
              {t('flow.searchPrev')}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              data-testid="flow-search-next"
              onClick={() => stepSearchNav(1)}
            >
              {t('flow.searchNext')}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-label={tCommon('close')}
              data-testid="flow-search-close"
              onClick={closeSearchNav}
            >
              ×
            </Button>
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          role="menu"
          tabIndex={-1}
          aria-label={t('flow.contextMenuAria')}
          data-testid="flow-context-menu"
          data-flow-no-pan
          className="fixed z-50 w-48 rounded-xl border border-line-container-strong bg-popover p-1 shadow-elevation-lg"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          <div className="px-2 py-1 text-size-badge text-muted-foreground">
            {t('flow.contextMenuAria')} · {selectedNodes.length}
          </div>
          <button
            type="button"
            role="menuitem"
            data-testid="flow-context-copy"
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            disabled={selectedNodes.length === 0}
            onClick={handleCopySelected}
          >
            {t('flow.contextCopySelected')}
          </button>
          {onQuote && (
            <button
              type="button"
              role="menuitem"
              data-testid="flow-context-quote"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              disabled={selectedNodes.length === 0}
              onClick={handleQuoteSelected}
            >
              {t('flow.contextQuoteSelected')}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            data-testid="flow-context-select-all"
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={handleSelectAllNodes}
          >
            {t('flow.contextSelectAll')}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="flow-context-clear"
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={handleClearSelection}
          >
            {t('flow.contextClearSelection')}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="flow-context-delete"
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none hover:text-destructive focus-visible:text-destructive disabled:cursor-not-allowed disabled:opacity-40"
            disabled={!selectedNodes.some((node) => node.messageId)}
            onClick={handleDeleteSelected}
          >
            {t('flow.contextDeleteSelected')}
          </button>
        </div>
      )}

      {!follow && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="xs"
            variant="default"
            className="pointer-events-auto shadow-elevation-md"
            onClick={resumeFollow}
          >
            {t('flow.backToLatest')}
          </Button>
        </div>
      )}
      {/* 工具调用审批弹窗：全局单实例（P1C 补齐，画布模式下此前没有挂载点） */}
      {toolApprovalPending ? <ToolApprovalDialog /> : null}
      {/* 全屏画布 overlay（代码块「在画布打开」/ 产物卡最大化，P1C 补齐） */}
      <CanvasOverlay />
    </div></TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
