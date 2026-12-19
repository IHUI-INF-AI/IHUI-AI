// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { EmptyState } from '@/components/chat/message-list/EmptyState'
import { cn } from '@/lib/utils'
import {
  WORLD_MAX_WIDTH,
  WORLD_MIN_WIDTH,
  FLOW_VISIBLE_STEP,
  MIN_SCALE,
  MAX_SCALE,
  clamp,
  buildFlowNodes,
  KIND_LABEL,
  flowNodeExcerpt,
} from './chat-flow-canvas-model'
import type {
  FlowNode,
  FlowTransform,
  ChatFlowCanvasProps,
  FlowBuildCache,
} from './chat-flow-canvas-model'
import { FlowNodeCard } from './chat-flow-node-card'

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

/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions -- 自定义无限画布本体需要可聚焦并接收指针/键盘手势,已声明 role="application" 与 aria-label */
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
}: ChatFlowCanvasProps) {
  const t = useTranslations('chat')
  const tCommon = useTranslations('common')

  const flowCacheRef = React.useRef<FlowBuildCache>({ byMessageId: new Map() })
  const nodes = React.useMemo(
    () => buildFlowNodes(messages, isStreaming, flowCacheRef.current),
    [messages, isStreaming],
  )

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
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const copyTimerRef = React.useRef<number | null>(null)
  const [outlineOpen, setOutlineOpen] = React.useState(false)
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null)
  const highlightTimerRef = React.useRef<number | null>(null)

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
    scheduleFollow()
  }, [resetKey, scheduleFollow])

  // 流式开始 → 自动恢复跟随最新
  const prevStreamingRef = React.useRef(isStreaming)
  React.useEffect(() => {
    if (isStreaming && !prevStreamingRef.current) {
      followRef.current = true
      setFollow(true)
    }
    prevStreamingRef.current = isStreaming
  }, [isStreaming])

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

  /** 节点目录跳转:把目标框移到视口中央并短暂高亮 */
  const jumpToNode = React.useCallback(
    (nodeId: string) => {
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
          window.setTimeout(() => jumpToNode(nodeId), 80)
        }
        return
      }
      const scale = transformRef.current.scale
      const worldRect = world.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      const relTop = (rect.top - worldRect.top) / scale
      const relHeight = rect.height / scale
      const nextX = (viewport.clientWidth - worldWidthRef.current * scale) / 2
      const nextY = viewport.clientHeight / 2 - (relTop + relHeight / 2) * scale
      followRef.current = false
      setFollow(false)
      setTransform((prev) => ({ ...prev, x: nextX, y: nextY }))
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
      setHighlightedId(nodeId)
      highlightTimerRef.current = window.setTimeout(() => setHighlightedId(null), 1800)
    },
    [nodes],
  )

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

  const handleCopy = React.useCallback((node: FlowNode) => {
    if (!node.text) return
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined
    if (!clipboard) return
    void clipboard
      .writeText(node.text)
      .then(() => {
        setCopiedId(node.id)
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600)
      })
      .catch(() => undefined)
  }, [])

  React.useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current)
    },
    [],
  )

  const gridSize = 24 * transform.scale
  const hasContent = hasNodes

  if (!hasContent && !isStreaming) {
    if (compact) {
      return (
        <div
          className={cn(
            'relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-md bg-background p-4 text-center',
            className,
          )}
          style={{
            backgroundImage:
              'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <p className="max-w-[260px] text-size-caption leading-relaxed text-muted-foreground">
            {isLoading
              ? (loadingLabel ?? t('loading'))
              : '在下方输入框输入指令，AI 输出会以一个个节点框在这张无限画布上向下流式生成。'}
          </p>
        </div>
      )
    }
    return (
      <div
        className={cn('relative h-full min-h-0 w-full overflow-hidden bg-background', className)}
        data-testid="chat-flow-canvas-empty"
        style={{
          backgroundImage:
            'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <EmptyState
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
    <div
      ref={viewportRef}
      data-testid="chat-flow-canvas"
      data-flow-scale={transform.scale.toFixed(2)}
      data-flow-node-count={nodes.length}
      data-flow-visible-count={visibleNodes.length}
      tabIndex={0}
      role="application"
      aria-label="对话无限画布"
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
        'relative h-full min-h-0 w-full touch-none select-none overflow-hidden bg-background focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-line-focus',
        className,
      )}
      style={{
        backgroundImage:
          'radial-gradient(circle, var(--color-line-container) 1px, transparent 1px)',
        backgroundSize: `${gridSize}px ${gridSize}px`,
        backgroundPosition: `${transform.x}px ${transform.y}px`,
        cursor: 'grab',
      }}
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
        <div className={cn('relative flex flex-col gap-6 px-1 pb-8', compact ? 'pt-16' : 'pt-24')}>
          {hasMoreHistory && onLoadMoreHistory && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="2xs"
                variant="outline"
                disabled={Boolean(loadingMoreHistory)}
                onClick={() => {
                  setVisibleFloor(0)
                  onLoadMoreHistory()
                }}
              >
                {loadingMoreHistory ? '加载历史中…' : '加载更早的对话'}
              </Button>
            </div>
          )}

          {hiddenNodeCount > 0 && (
            <div className="flex justify-center" data-flow-no-pan>
              <Button
                type="button"
                size="2xs"
                variant="outline"
                onClick={() => setVisibleFloor((prev) => Math.max(0, prev - FLOW_VISIBLE_STEP))}
              >
                {`显示更早的 ${Math.min(hiddenNodeCount, FLOW_VISIBLE_STEP)} 个框（还有 ${hiddenNodeCount} 个）`}
              </Button>
            </div>
          )}

          {visibleNodes.map((node, index) => (
            <div key={node.id} className="relative">
              {(index > 0 || hiddenNodeCount > 0) && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-6 left-1/2 h-6 w-px -translate-x-1/2 bg-line-container-strong"
                />
              )}
              <FlowNodeCard
                node={node}
                copied={copiedId === node.id}
                highlighted={highlightedId === node.id}
                onCopy={handleCopy}
                onQuote={onQuote}
                onApplyDiff={onApplyDiff}
                onRejectDiff={onRejectDiff}
              />
            </div>
          ))}

          {isStreaming && (
            <div className="flex justify-center pb-1">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line-container bg-card px-2.5 py-1 text-size-caption text-muted-foreground shadow-elevation-sm">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                流式输出中，新内容会继续落成下方的框
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-1.5 p-2">
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-card px-2 py-1 shadow-elevation-sm"
          data-flow-no-pan
        >
          {!compact && (
            <span className="text-size-caption font-medium text-foreground">无限画布</span>
          )}
          <span className="text-size-badge tabular-nums text-muted-foreground">
            {nodes.length} 个框
          </span>
          {isStreaming && (
            <span className="inline-flex items-center gap-1 text-size-badge text-primary">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
              实时流式
            </span>
          )}
          <Button
            type="button"
            size="2xs"
            variant={outlineOpen ? 'default' : 'ghost'}
            aria-label="节点目录"
            aria-expanded={outlineOpen}
            onClick={() => setOutlineOpen((open) => !open)}
          >
            目录
          </Button>
        </div>
        <div
          className="pointer-events-auto flex items-center gap-1 rounded-lg bg-card px-1.5 py-1 shadow-elevation-sm"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            onClick={() => zoomBy(1 / 1.2)}
            aria-label="缩小画布"
          >
            缩小
          </Button>
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            className="min-w-10 tabular-nums"
            onClick={resetZoom}
            aria-label="重置缩放为百分之百"
          >
            {Math.round(transform.scale * 100)}%
          </Button>
          <Button
            type="button"
            size="2xs"
            variant="ghost"
            onClick={() => zoomBy(1.2)}
            aria-label="放大画布"
          >
            放大
          </Button>
          <Button type="button" size="2xs" variant="outline" onClick={fitView}>
            适应
          </Button>
        </div>
      </div>

      {outlineOpen && (
        <div
          className="pointer-events-auto absolute left-2 top-12 z-30 flex max-h-72 w-64 max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-lg border border-line-container bg-card shadow-elevation-md"
          data-flow-no-pan
        >
          <div className="flex items-center justify-between gap-2 border-b border-line-divider px-2.5 py-1.5">
            <span className="text-size-caption font-medium text-foreground">节点目录</span>
            <span className="text-size-badge tabular-nums text-muted-foreground">
              共 {nodes.length} 个框
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-1">
            {nodes.map((node, index) => (
              <div key={node.id} className="flex min-w-0">
                <Button
                  type="button"
                  size="2xs"
                  variant="ghost"
                  className="min-w-0 flex-1 justify-start overflow-hidden text-left"
                  aria-label={`跳转到第 ${index + 1} 个框：${KIND_LABEL[node.kind]} ${flowNodeExcerpt(node)}`}
                  onClick={() => {
                    setOutlineOpen(false)
                    jumpToNode(node.id)
                  }}
                >
                  <span className="min-w-0 truncate">
                    {`${index + 1}. [${KIND_LABEL[node.kind]}] ${flowNodeExcerpt(node)}`}
                  </span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!follow && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center"
          data-flow-no-pan
        >
          <Button
            type="button"
            size="2xs"
            variant="default"
            className="pointer-events-auto rounded-md shadow-elevation-md"
            onClick={resumeFollow}
          >
            回到最新输出
          </Button>
        </div>
      )}
    </div>
  )
}
