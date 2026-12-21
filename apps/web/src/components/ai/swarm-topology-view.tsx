// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { formatDurationCompactMs } from '@ihui/shared/utils/format-duration'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useSwarmTopology } from '@/hooks/use-subagent-dispatch'
import { cn } from '@/lib/utils'
import { PortalPanel } from '@/components/feedback/portal-panel'
import { TOOLTIP_SURFACE_CLASS } from '@ihui/ui-react/tooltip'
import {
  CHART_TEXT_LIGHT,
  CHART_RED,
  CHART_GREEN,
  CHART_ORANGE,
  CHART_BLUE,
  rnRadius,
  TYPE_STEPS,
} from '@ihui/design-tokens'
import type {
  SwarmTopologyV2,
  TopologyNode,
  TopologyEdge,
  TopologyNodeStatus,
  TopologyEdgeType,
} from '@ihui/shared/subagents'

/**
 * SwarmTopologyView - Swarm mesh 拓扑可视化(2026-07-22 立,2026-07-22 深化 v2,2026-07-23 超越 v3)。
 *
 * 渲染:
 *  - SVG 画布(w-full h-72,viewBox 自适应)
 *  - 节点:rect rounded-md 居中首字 + 状态色
 *  - 边:带箭头 + label + 类型色
 *  - 自动布局:环形 / DAG 层级
 *  - arbiter 节点(debate/vote/critique 中心):稍大 + 紫色边框
 *  - DAG 节点:方形 + 条件标签
 *  - communication 边:蓝虚线 + 动画流动
 *
 * 深化 v2:
 *  - 7 种节点状态色(pending/running/completed/failed/cancelled/preempted/quota_exceeded)
 *  - DAG 模式:层级布局 + 条件标签
 *  - critique 模式:环形 + 仲裁中心
 *  - with_communication 模式:环形 + 动画通信边
 *  - 节点点击详情面板(agent + 状态 + 耗时 + token + DAG 节点状态)
 *
 * 超越 v3(新增 3 个导出组件):
 *  - CollaborationStream:协作消息流(SVG 时间轴,9 种协作类型颜色区分)
 *  - TopologyRecommendation:拓扑推荐视图(LLM 推荐编排方案可视化)
 *  - EvolutionTimeline:演化时间轴(agent prompt 版本演进)
 *
 * AGENTS.md §4 UI 约束:
 *  - 禁 rounded-full(用 rounded-md rect)
 *  - 禁蓝色发光边框
 *  - 禁 divide-y
 *  - 紧凑 w-full h-72 rounded-md border border-line-container bg-card
 */

/** 扩展 dispatch 状态(增加 preempted / quota_exceeded) */
type ExtendedDispatchStatus =
  'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'preempted' | 'quota_exceeded'

/** 扩展拓扑节点(后端 RichTopologyNode 的前端镜像) */
interface RichTopologyNode extends TopologyNode {
  dispatchStatus?: ExtendedDispatchStatus
  durationMs?: number
  tokenUsage?: number
  isArbiter?: boolean
  isDagNode?: boolean
  dagNodeStatus?: ExtendedDispatchStatus
}

/** dispatch 状态 → 颜色 + 是否脉冲(label 走 i18n,见组件内 dispatchStatusLabel) */
const DISPATCH_STATUS_STYLE: Record<
  ExtendedDispatchStatus,
  { fill: string; stroke: string; pulse: boolean }
> = {
  pending: {
    fill: 'fill-muted',
    stroke: 'stroke-muted-foreground/40',
    pulse: false,
  },
  running: { fill: 'fill-blue-500/20', stroke: 'stroke-blue-500', pulse: true },
  completed: {
    fill: 'fill-green-500/20',
    stroke: 'stroke-green-500',
    pulse: false,
  },
  failed: { fill: 'fill-red-500/20', stroke: 'stroke-red-500', pulse: false },
  cancelled: {
    fill: 'fill-yellow-500/20',
    stroke: 'stroke-yellow-500',
    pulse: false,
  },
  preempted: {
    fill: 'fill-orange-500/20',
    stroke: 'stroke-orange-500',
    pulse: false,
  },
  quota_exceeded: {
    fill: 'fill-purple-500/20',
    stroke: 'stroke-purple-500',
    pulse: false,
  },
}

/** 节点状态 → 颜色(回退,当无 dispatchStatus 时用;label 走 i18n,见组件内 nodeStatusLabel) */
const NODE_STATUS_STYLE: Record<
  TopologyNodeStatus,
  { fill: string; stroke: string; pulse: boolean }
> = {
  idle: { fill: 'fill-muted', stroke: 'stroke-muted-foreground/40', pulse: false },
  running: { fill: 'fill-blue-500/20', stroke: 'stroke-blue-500', pulse: true },
  waiting: {
    fill: 'fill-muted',
    stroke: 'stroke-muted-foreground/40',
    pulse: false,
  },
  completed: {
    fill: 'fill-green-500/20',
    stroke: 'stroke-green-500',
    pulse: false,
  },
  failed: { fill: 'fill-red-500/20', stroke: 'stroke-red-500', pulse: false },
}

/** 边类型 → 颜色 + 线型 + 是否动画 */
const EDGE_TYPE_STYLE: Record<
  TopologyEdgeType,
  { stroke: string; dash: string; animate: boolean }
> = {
  pipeline: { stroke: CHART_TEXT_LIGHT, dash: 'none', animate: false },
  parallel: { stroke: CHART_TEXT_LIGHT, dash: '4 3', animate: false },
  debate: { stroke: CHART_RED, dash: 'none', animate: false },
  vote: { stroke: CHART_GREEN, dash: 'none', animate: false },
  critique: { stroke: CHART_ORANGE, dash: 'none', animate: false },
  communication: { stroke: CHART_BLUE, dash: '4 3', animate: true },
}

/** 获取节点样式(优先 dispatchStatus,回退 TopologyNodeStatus;label 走组件内 helper) */
function getNodeStyle(node: RichTopologyNode): {
  fill: string
  stroke: string
  pulse: boolean
} {
  if (node.dispatchStatus) {
    return DISPATCH_STATUS_STYLE[node.dispatchStatus]
  }
  return NODE_STATUS_STYLE[node.status]
}

function formatDuration(ms?: number): string {
  return formatDurationCompactMs(ms, { empty: '-' })
}

function formatTokens(tokens?: number): string {
  if (tokens === undefined || tokens === null) return '-'
  if (tokens < 1000) return `${tokens}`
  return `${(tokens / 1000).toFixed(1)}k`
}

/** 检测节点是否为 DAG 节点(按 ID 包含冒号 + 非 arbiter) */
function isDagNodeGroup(node: RichTopologyNode): boolean {
  return !!node.isDagNode
}

/** 环形布局:arbiter 居中,其他环绕;DAG 节点层级布局 */
function layoutNodes(nodes: RichTopologyNode[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>()
  const n = nodes.length
  if (n === 0) return positions

  const centerX = 200
  const centerY = 130

  if (n === 1) {
    positions.set(nodes[0]!.id, { x: centerX, y: centerY })
    return positions
  }

  // 分离 arbiter / DAG / 普通节点
  const arbiters = nodes.filter((node) => node.isArbiter)
  const dagNodes = nodes.filter((node) => isDagNodeGroup(node))
  const regular = nodes.filter((node) => !node.isArbiter && !isDagNodeGroup(node))

  // 有 arbiter 的情况:arbiter 居中,其他环绕
  if (arbiters.length === 1 && (regular.length > 0 || dagNodes.length > 0)) {
    positions.set(arbiters[0]!.id, { x: centerX, y: centerY })
    const others = [...regular, ...dagNodes]
    const radius = Math.max(80, Math.min(140, others.length * 22 + 50))
    for (let i = 0; i < others.length; i++) {
      const angle = (i / others.length) * Math.PI * 2 - Math.PI / 2
      positions.set(others[i]!.id, {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      })
    }
    return positions
  }

  // DAG 节点组:按 ID 分组,同 dispatch 的节点用层级布局
  if (dagNodes.length > 0) {
    // 简化:所有 DAG 节点环形布局(层级布局需要 edges 信息,这里用环形近似)
    const radius = Math.max(80, Math.min(140, (n - 1) * 25 + 60))
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 - Math.PI / 2
      positions.set(nodes[i]!.id, {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      })
    }
    return positions
  }

  // 无 arbiter 或多个 arbiter:所有节点环形布局
  const radius = Math.max(80, Math.min(140, (n - 1) * 25 + 60))
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2
    positions.set(nodes[i]!.id, {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    })
  }
  return positions
}

interface SwarmTopologyViewProps {
  topology?: SwarmTopologyV2
  className?: string
}

export function SwarmTopologyView({
  topology: injectedTopology,
  className,
}: SwarmTopologyViewProps) {
  const query = useSwarmTopology()
  const t = useTranslations('swarmTopology')
  const topology = injectedTopology ?? query.data ?? { nodes: [], edges: [] }

  const richNodes: RichTopologyNode[] = topology.nodes as RichTopologyNode[]

  const [hoveredNodeId, setHoveredNodeId] = React.useState<string | null>(null)
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null)

  // 节点 tooltip 锚点(SVG <g> 元素,PortalPanel 支持 Element 锚点):
  // 原 hover/详情 tooltip 用 absolute 就地渲染,被容器 overflow-hidden 裁剪
  // (2026-09-15 修复:portal 到 body + fixed 定位,统一走 PortalPanel)。
  const hoverAnchorRef = React.useRef<SVGGElement | null>(null)
  const selectedAnchorRef = React.useRef<SVGGElement | null>(null)

  const positions = React.useMemo(() => layoutNodes(richNodes), [richNodes])

  // dispatch/节点状态 → 中文 label(i18n,替代原模块级硬编码 label 字段)
  const dispatchStatusLabel = React.useMemo<Record<ExtendedDispatchStatus, string>>(
    () => ({
      pending: t('dispatchStatus.pending'),
      running: t('dispatchStatus.running'),
      completed: t('dispatchStatus.completed'),
      failed: t('dispatchStatus.failed'),
      cancelled: t('dispatchStatus.cancelled'),
      preempted: t('dispatchStatus.preempted'),
      quota_exceeded: t('dispatchStatus.quota_exceeded'),
    }),
    [t],
  )
  const nodeStatusLabel = React.useMemo<Record<TopologyNodeStatus, string>>(
    () => ({
      idle: t('nodeStatus.idle'),
      running: t('nodeStatus.running'),
      waiting: t('nodeStatus.waiting'),
      completed: t('nodeStatus.completed'),
      failed: t('nodeStatus.failed'),
    }),
    [t],
  )
  // 节点显示 label(优先 dispatchStatus,回退 nodeStatus)
  const getNodeDisplayLabel = React.useCallback(
    (node: RichTopologyNode): string => {
      if (node.dispatchStatus) {
        return dispatchStatusLabel[node.dispatchStatus] ?? node.dispatchStatus
      }
      return nodeStatusLabel[node.status] ?? node.status
    },
    [dispatchStatusLabel, nodeStatusLabel],
  )

  const highlightNodeId = selectedNodeId ?? hoveredNodeId
  const highlightedEdgeKeys = React.useMemo(() => {
    if (!highlightNodeId) return new Set<string>()
    return new Set(
      topology.edges
        .filter((e: TopologyEdge) => e.from === highlightNodeId || e.to === highlightNodeId)
        .map((e: TopologyEdge) => `${e.from}->${e.to}`),
    )
  }, [topology.edges, highlightNodeId])

  const isEmpty = richNodes.length === 0

  const selectedNode = selectedNodeId ? richNodes.find((n) => n.id === selectedNodeId) : null

  // 统计各状态节点数(图例用)
  const statusCounts = React.useMemo(() => {
    const counts = new Map<ExtendedDispatchStatus, number>()
    for (const node of richNodes) {
      const status = node.dispatchStatus ?? 'pending'
      counts.set(status, (counts.get(status) ?? 0) + 1)
    }
    return counts
  }, [richNodes])

  return (
    <div
      className={cn(
        'relative w-full h-72 overflow-hidden rounded-md border border-line-container bg-card',
        className,
      )}
    >
      {isEmpty ? (
        <div className="flex h-full items-center justify-center text-label text-muted-foreground">
          {t('emptyState')}
        </div>
      ) : (
        <>
          <svg viewBox="0 0 400 260" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
            <defs>
              <marker
                id="topo-arrow-default"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" className="fill-slate-400" />
              </marker>
              <marker
                id="topo-arrow-highlight"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" className="fill-blue-500" />
              </marker>
            </defs>

            {/* 渲染边 */}
            {topology.edges.map((edge: TopologyEdge, i: number) => {
              const from = positions.get(edge.from)
              const to = positions.get(edge.to)
              if (!from || !to) return null
              const key = `${edge.from}->${edge.to}`
              const isHighlighted = highlightedEdgeKeys.has(key)
              const style = EDGE_TYPE_STYLE[edge.type] ?? {
                stroke: CHART_TEXT_LIGHT,
                dash: 'none',
                animate: false,
              }
              const dx = to.x - from.x
              const dy = to.y - from.y
              const dist = Math.sqrt(dx * dx + dy * dy) || 1
              const offset = 22
              const x1 = from.x + (dx / dist) * offset
              const y1 = from.y + (dy / dist) * offset
              const x2 = to.x - (dx / dist) * offset
              const y2 = to.y - (dy / dist) * offset
              const midX = (x1 + x2) / 2
              const midY = (y1 + y2) / 2
              return (
                <g key={`edge-${i}`}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={isHighlighted ? CHART_BLUE : style.stroke}
                    strokeWidth={isHighlighted ? 2 : 1.2}
                    strokeDasharray={style.dash === 'none' ? undefined : style.dash}
                    markerEnd={`url(#${isHighlighted ? 'topo-arrow-highlight' : 'topo-arrow-default'})`}
                    opacity={highlightNodeId && !isHighlighted ? 0.25 : 1}
                    className={style.animate ? 'topo-comm-flow' : undefined}
                  />
                  {edge.label && (
                    <text
                      x={midX}
                      y={midY - 4}
                      textAnchor="middle"
                      className="fill-muted-foreground"
                      style={{ fontSize: 'var(--text-badge)' }}
                    >
                      {edge.label.length > 12 ? edge.label.slice(0, 11) + '…' : edge.label}
                    </text>
                  )}
                </g>
              )
            })}

            {/* 渲染节点 */}
            {richNodes.map((node: RichTopologyNode) => {
              const pos = positions.get(node.id)
              if (!pos) return null
              const style = getNodeStyle(node)
              const isSelected = selectedNodeId === node.id
              const isHovered = hoveredNodeId === node.id
              const isDimmed = highlightNodeId && highlightNodeId !== node.id
              const nodeSize = node.isArbiter ? 48 : 40
              const halfSize = nodeSize / 2
              const rx = pos.x - halfSize
              const ry = pos.y - halfSize
              const arbiterStroke = node.isArbiter ? 'stroke-purple-500' : style.stroke
              const arbiterStrokeWidth = node.isArbiter ? 2 : 1.2
              const dagStroke = node.isDagNode ? 'stroke-cyan-500' : arbiterStroke
              return (
                <g
                  key={node.id}
                  transform={`translate(${rx}, ${ry})`}
                  className="cursor-pointer"
                  onMouseEnter={(e) => {
                    hoverAnchorRef.current = e.currentTarget
                    setHoveredNodeId(node.id)
                  }}
                  onMouseLeave={() => {
                    hoverAnchorRef.current = null
                    setHoveredNodeId(null)
                  }}
                  onClick={(e) => {
                    const isSame = selectedNodeId === node.id
                    selectedAnchorRef.current = isSame ? null : e.currentTarget
                    setSelectedNodeId(isSame ? null : node.id)
                  }}
                >
                  {style.pulse && (
                    <rect
                      x="-3"
                      y="-3"
                      width={nodeSize + 6}
                      height={nodeSize + 6}
                      rx={rnRadius.lg}
                      className="fill-blue-500/10 stroke-blue-500/30"
                      style={{
                        animation: 'topo-pulse 1.6s ease-in-out infinite',
                      }}
                    />
                  )}
                  <rect
                    x="0"
                    y="0"
                    width={nodeSize}
                    height={nodeSize}
                    rx={rnRadius.md}
                    ry={rnRadius.md}
                    className={cn(style.fill, dagStroke)}
                    strokeWidth={isSelected || isHovered ? 2.5 : arbiterStrokeWidth}
                    opacity={isDimmed ? 0.4 : 1}
                  />
                  {node.isArbiter && (
                    <circle cx={halfSize} cy={halfSize - 8} r="2" className="fill-purple-500" />
                  )}
                  {node.isDagNode && (
                    <circle cx={halfSize} cy={halfSize - 8} r="2" className="fill-cyan-500" />
                  )}
                  <text
                    x={halfSize}
                    y={halfSize}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-foreground"
                    style={{
                      fontSize: node.isArbiter ? TYPE_STEPS.bodySm.size : TYPE_STEPS.caption.size,
                      fontWeight: 'var(--font-weight-semibold)',
                    }}
                    opacity={isDimmed ? 0.4 : 1}
                  >
                    {node.label.charAt(0)}
                  </text>
                  <text
                    x={halfSize}
                    y={nodeSize + 12}
                    textAnchor="middle"
                    className="fill-muted-foreground"
                    style={{ fontSize: 'var(--text-badge)' }}
                  >
                    {node.label.length > 8 ? node.label.slice(0, 7) + '…' : node.label}
                  </text>
                </g>
              )
            })}
          </svg>

          {/* 图例(右上角,显示状态色 + 计数) */}
          {statusCounts.size > 0 && (
            <div className="absolute right-1 top-1 flex flex-col gap-0.5 rounded-md border border-line-container-strong bg-popover px-1.5 py-1 text-size-badge">
              {Array.from(statusCounts.entries()).map(([status, count]) => {
                const s = DISPATCH_STATUS_STYLE[status]
                return (
                  <div key={status} className="flex items-center gap-1">
                    <span className={cn('inline-block h-2 w-2 rounded-md', s.fill, s.stroke)} />
                    <span className="text-muted-foreground">
                      {dispatchStatusLabel[status] ?? status}({count})
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Hover Tooltip(简略)— PortalPanel 统一浮层(原 absolute 就地渲染被容器
          overflow-hidden 裁剪,现 portal 到 body + fixed 定位,pointer-events-none
          避免挡住节点 hover) */}
      {(() => {
        const node =
          hoveredNodeId && !selectedNodeId
            ? richNodes.find((n: RichTopologyNode) => n.id === hoveredNodeId)
            : null
        if (!node || !hoverAnchorRef.current) return null
        return (
          <PortalPanel
            open
            anchorRef={hoverAnchorRef}
            side="top"
            align="start"
            gap={4}
            role="tooltip"
            className={cn(
              // 外观复用全站 Tooltip 统一表面（拓扑图节点用 PortalPanel 自绘锚点定位），
              // 此处只追加宽度差，禁止再另写一套气泡外观。
              'pointer-events-none w-max max-w-[220px]',
              TOOLTIP_SURFACE_CLASS,
            )}
          >
            <div className="font-medium text-foreground">
              {node.label}
              {node.isArbiter && <span className="ml-1 text-purple-500">{t('arbiter')}</span>}
              {node.isDagNode && <span className="ml-1 text-cyan-500">DAG</span>}
            </div>
            <div className="text-muted-foreground">
              {t('roleLabel')}
              {node.role} · {getNodeDisplayLabel(node)}
            </div>
          </PortalPanel>
        )
      })()}

      {/* Click Detail Tooltip(详细:角色 + 状态 + 耗时 + token + DAG 状态)
          — PortalPanel 统一浮层;外点/Escape 关闭选中(与"点击空白取消"文案一致) */}
      {selectedNode && (
        <PortalPanel
          open
          anchorRef={selectedAnchorRef}
          side="bottom"
          align="start"
          gap={4}
          onClose={() => setSelectedNodeId(null)}
          className="w-48 rounded-xl border border-line-container-strong bg-popover px-2.5 py-2 text-size-badge shadow-elevation-lg"
        >
          <div className="mb-1 flex items-center gap-1 font-medium text-foreground">
            <span>{selectedNode.label}</span>
            {selectedNode.isArbiter && (
              <span className="rounded-md bg-purple-500/10 px-1 text-size-badge text-purple-600">
                {t('arbiterBadge')}
              </span>
            )}
            {selectedNode.isDagNode && (
              <span className="rounded-md bg-cyan-500/10 px-1 text-size-badge text-cyan-600">
                {t('dagBadge')}
              </span>
            )}
          </div>
          <div className="space-y-0.5 text-muted-foreground">
            <div>
              {t('roleLabel')}
              {selectedNode.role}
            </div>
            <div>
              {t('statusLabel')}
              <span
                className={cn(
                  'ml-1 font-medium',
                  selectedNode.dispatchStatus === 'completed' && 'text-green-600',
                  selectedNode.dispatchStatus === 'running' && 'text-blue-600',
                  selectedNode.dispatchStatus === 'failed' && 'text-red-600',
                  selectedNode.dispatchStatus === 'cancelled' && 'text-yellow-600',
                  selectedNode.dispatchStatus === 'preempted' && 'text-orange-600',
                  selectedNode.dispatchStatus === 'quota_exceeded' && 'text-purple-600',
                  selectedNode.dispatchStatus === 'pending' && 'text-muted-foreground',
                )}
              >
                {getNodeDisplayLabel(selectedNode)}
              </span>
            </div>
            <div>{`${t('durationLabel')}${formatDuration(selectedNode.durationMs)}`}</div>
            <div>Token:{formatTokens(selectedNode.tokenUsage)}</div>
            {selectedNode.isDagNode && selectedNode.dagNodeStatus && (
              <div>
                {t('dagStatusLabel')}
                <span className="ml-1 text-cyan-600">
                  {dispatchStatusLabel[selectedNode.dagNodeStatus] ?? selectedNode.dagNodeStatus}
                </span>
              </div>
            )}
          </div>
          <div className="mt-1 text-size-badge text-muted-foreground/60">{t('clickToCancel')}</div>
        </PortalPanel>
      )}

      {/* 选中状态提示 */}
      {selectedNodeId && !selectedNode && (
        <div className="absolute bottom-1 left-2 text-size-badge text-muted-foreground">
          {t('selectedNodeHint')}
        </div>
      )}

      {/* 动画 keyframes(脉冲 + 通信流动) */}
      <style>{`
        @keyframes topo-pulse { 0%,100%{opacity:0.6;transform:scale(1)} 50%{opacity:0.2;transform:scale(1.08)} }
        @keyframes topo-flow { 0%{stroke-dashoffset:0} 100%{stroke-dashoffset:-14} }
        .topo-comm-flow { animation: topo-flow 1s linear infinite; }
      `}</style>
    </div>
  )
}

export default SwarmTopologyView
export {
  CollaborationStream,
  TopologyRecommendation,
  EvolutionTimeline,
} from './swarm-topology-extras'
