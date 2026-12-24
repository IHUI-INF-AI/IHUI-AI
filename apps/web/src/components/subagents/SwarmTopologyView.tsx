// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import type { SwarmTopology, AgentRole, DispatchStatus } from '@ihui/shared/subagents/index'
import {
  SWARM_ROLE_FILL,
  SWARM_ROLE_STROKE,
  SWARM_ROLE_TEXT,
  CHART_TEXT_LIGHT,
  CHART_TEXT_DARK,
  CHART_BLUE,
  CHART_GREEN,
  CHART_ROSE,
  CHART_AMBER,
  rnRadius,
} from '@ihui/design-tokens'

const NODE_WIDTH = 160
const NODE_HEIGHT = 56
const GAP_X = 100
const GAP_Y = 40

const ROLE_LABEL_KEY: Record<AgentRole, string> = {
  researcher: 'roleResearcher',
  coder: 'roleCoder',
  reviewer: 'roleReviewer',
  architect: 'roleArchitect',
  debugger: 'roleDebugger',
}

const STATUS_DOT: Record<DispatchStatus, string> = {
  pending: CHART_TEXT_LIGHT,
  running: CHART_BLUE,
  completed: CHART_GREEN,
  failed: CHART_ROSE,
  cancelled: CHART_TEXT_LIGHT,
  paused: CHART_AMBER,
}
const STATUS_LABEL_KEY: Record<DispatchStatus, string> = {
  pending: 'statusPending',
  running: 'statusRunning',
  completed: 'statusCompleted',
  failed: 'statusFailed',
  cancelled: 'statusCancelled',
  paused: 'statusPaused',
}

interface SwarmTopologyViewProps {
  topology: SwarmTopology | undefined
  className?: string
}

/** Swarm 网格布局:按 agentRole 分列,每列垂直堆叠 */
function layout(topology: SwarmTopology): {
  positions: Map<string, { x: number; y: number }>
  width: number
  height: number
} {
  const { nodes } = topology
  const byRole = new Map<AgentRole, string[]>()
  for (const n of nodes) {
    if (!byRole.has(n.agentRole)) byRole.set(n.agentRole, [])
    byRole.get(n.agentRole)!.push(n.id)
  }
  const roleCount = byRole.size
  const positions = new Map<string, { x: number; y: number }>()
  let maxCol = 1
  Array.from(byRole.entries()).forEach(([, ids], roleIdx) => {
    maxCol = Math.max(maxCol, ids.length)
    ids.forEach((id, i) => {
      positions.set(id, {
        x: 30 + roleIdx * (NODE_WIDTH + GAP_X),
        y: 40 + i * (NODE_HEIGHT + GAP_Y),
      })
    })
  })
  return {
    positions,
    width: 30 + roleCount * (NODE_WIDTH + GAP_X),
    height: 40 + maxCol * (NODE_HEIGHT + GAP_Y),
  }
}

export function SwarmTopologyView({ topology, className }: SwarmTopologyViewProps) {
  const t = useTranslations('subagentTopology')
  if (!topology || topology.nodes.length === 0) {
    return (
      <div
        className={`font-[weight:inherit] flex items-center justify-center py-10 text-body text-muted-foreground ${className ?? ''}`}
      >
        {t('empty')}
      </div>
    )
  }

  const { positions, width, height } = layout(topology)

  return (
    <div
      className={`overflow-auto rounded-md border border-line-container bg-background ${className ?? ''}`}
    >
      <svg width={width} height={height} role="img" aria-label={t('aria')}>
        <defs>
          <marker
            id="swarm-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={CHART_TEXT_LIGHT} />
          </marker>
        </defs>

        {topology.edges.map((edge, i) => {
          const from = positions.get(edge.from)
          const to = positions.get(edge.to)
          if (!from || !to) return null
          const x1 = from.x + NODE_WIDTH
          const y1 = from.y + NODE_HEIGHT / 2
          const x2 = to.x
          const y2 = to.y + NODE_HEIGHT / 2
          const mx = (x1 + x2) / 2
          return (
            <g key={`edge-${i}`}>
              <path
                d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={CHART_TEXT_LIGHT}
                strokeWidth="1.5"
                markerEnd="url(#swarm-arrow)"
              />
              {edge.condition && (
                <text
                  x={mx}
                  y={(y1 + y2) / 2 - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill={CHART_TEXT_DARK}
                >
                  {edge.condition}
                </text>
              )}
            </g>
          )
        })}

        {topology.nodes.map((node) => {
          const pos = positions.get(node.id)
          if (!pos) return null
          const fill = SWARM_ROLE_FILL[node.agentRole]
          const stroke = SWARM_ROLE_STROKE[node.agentRole]
          const textColor = SWARM_ROLE_TEXT[node.agentRole]
          const dot = STATUS_DOT[node.status]
          return (
            <g key={node.id}>
              <rect
                x={pos.x}
                y={pos.y}
                width={NODE_WIDTH}
                height={NODE_HEIGHT}
                rx={rnRadius.lg}
                ry={rnRadius.lg}
                fill={fill}
                stroke={stroke}
                strokeWidth="1.5"
              />
              <circle cx={pos.x + 10} cy={pos.y + 12} r="3" fill={dot} />
              <text x={pos.x + 18} y={pos.y + 16} fontSize="11" fontWeight="600" fill={textColor}>
                {node.id}
              </text>
              <text x={pos.x + 8} y={pos.y + 32} fontSize="10" fill={textColor}>
                {t(ROLE_LABEL_KEY[node.agentRole])} · {t(STATUS_LABEL_KEY[node.status])}
              </text>
              <text x={pos.x + 8} y={pos.y + 46} fontSize="10" fill={textColor}>
                {node.task.length > 20 ? `${node.task.slice(0, 20)}…` : node.task}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export { ROLE_LABEL_KEY as SWARM_ROLE_LABEL, STATUS_LABEL_KEY as SWARM_STATUS_LABEL }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠