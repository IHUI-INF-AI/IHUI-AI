// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { memo } from 'react'
import { useTranslations } from 'next-intl'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Search, Code2, CheckCircle2, Compass, Bug, type LucideIcon } from 'lucide-react'
import type { AgentRole } from '@ihui/shared/subagents/index'

/** DAG 自定义节点 data 契约(DagGraph 映射时注入) */
export interface DagNodeData {
  agentRole: AgentRole
  task: string
  /** 节点逻辑 id(用于展示,与 ReactFlow Node.id 一致) */
  nodeId: string
  [key: string]: unknown
}

const ROLE_ICON: Record<AgentRole, LucideIcon> = {
  researcher: Search,
  coder: Code2,
  reviewer: CheckCircle2,
  architect: Compass,
  debugger: Bug,
}

const ROLE_LABEL_KEY: Record<AgentRole, string> = {
  researcher: 'roleResearcher',
  coder: 'roleCoder',
  reviewer: 'roleReviewer',
  architect: 'roleArchitect',
  debugger: 'roleDebugger',
}

/** 角色 accent 配色(text + bg tint + border),subtle 不发光 */
const ROLE_ACCENT: Record<AgentRole, { text: string; bg: string; border: string }> = {
  researcher: { text: 'text-indigo-600', bg: 'bg-indigo-50', border: '' },
  coder: { text: 'text-emerald-600', bg: 'bg-emerald-50', border: '' },
  reviewer: { text: 'text-amber-600', bg: 'bg-amber-50', border: '' },
  architect: { text: 'text-violet-600', bg: 'bg-violet-50', border: '' },
  debugger: { text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-line-danger' },
}

function DagNodeComponent({ data }: NodeProps) {
  const t = useTranslations('subagentTopology')
  const role = (data as DagNodeData).agentRole
  const task = (data as DagNodeData).task ?? ''
  const nodeId = (data as DagNodeData).nodeId ?? ''
  const Icon = ROLE_ICON[role] ?? Search
  const accent = ROLE_ACCENT[role] ?? ROLE_ACCENT.researcher
  const label = t(ROLE_LABEL_KEY[role] ?? 'roleResearcher')

  return (
    // stroke-exempt: 流程图画布节点卡,描边色由 accent.border 按节点状态动态给
    <div
      className={`group relative w-[180px] ui-control rounded-md border border-line-container bg-card p-3 shadow-elevation-sm transition-colors hover:bg-accent ${accent.border}`}
    >
      {/* 入边连接点(左) */}
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !ring-2 !ring-background !bg-muted-foreground"
      />
      {/* 出边连接点(右) */}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !ring-2 !ring-background !bg-muted-foreground"
      />

      <div className="flex items-center gap-2">
        <span
          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${accent.bg} ${accent.text}`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span className="truncate text-label font-semibold text-foreground">{nodeId}</span>
            <span className={`shrink-0 text-size-badge font-medium ${accent.text}`}>{label}</span>
          </div>
        </div>
      </div>

      {/* task 文本,截断 2 行 */}
      <p className="font-[weight:inherit] mt-2 line-clamp-2 text-label leading-snug text-muted-foreground">
        {task}
      </p>
    </div>
  )
}

export const DagNode = memo(DagNodeComponent)

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠