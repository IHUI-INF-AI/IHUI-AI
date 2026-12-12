// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」卡片的类型与空态（2026-12-10 O76 第五刀）：
 * 类型、状态/范围文案、日期格式化与空态从 created-agents-card.tsx 抽出，
 * 卡片本体与列表页共用，口径不变。
 */
'use client'

import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'

import { AiAssistButton } from '@/components/ai/ai-assist'
import type { AiAssistContext } from '@ihui/types/ai-assist'

export interface AgentDefinitionView {
  id: string
  name: string
  displayName: string
  description: string
  scope: string
  role: string
  status: string
  version: number
  tools: string[]
  isBuiltin: boolean
  updatedAt: string
  /** 软删时间与自动清理时间（2026-12-12）：回收站要能按条说清还剩几天可恢复。 */
  deletedAt?: string | null
  purgeAfter?: string | null
  /** 2026-12-04:列表页要回答"这个智能体到底干过活没有"。 */
  stats?: {
    runs7d: number
    runsTotal: number
    lastRunAt: string | null
    /** 最近一次运行的结局（2026-12-06 起随 stats 一起回）。 */
    lastRunStatus?: string | null
    successRate: number
    costPoints7d: string
  }
}

export const STATUS_STYLES: Record<string, string> = {
  active: 'bg-master-green-soft text-master-green',
  disabled: 'bg-master-soft text-master-ink-muted',
  deleted: 'bg-master-soft text-master-ink-muted',
}

export const SCOPE_LABELS: Record<string, string> = {
  personal: '个人',
  team: '团队',
  system: '系统',
}

export function dateText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

/**
 * 回收站每条还剩几天可恢复（2026-12-12）：只写「30 天内可恢复」是一句制度，
 * 条目多了看不出谁先到期；按 purgeAfter 现算，最后一天给「今天到期」。
 */
export function retentionText(purgeAfter?: string | null): string {
  if (!purgeAfter) return ''
  const end = new Date(purgeAfter)
  if (Number.isNaN(end.getTime())) return ''
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000)
  if (days <= 0) return '今天到期'
  return `剩 ${days} 天可恢复`
}

export function EmptyState({
  title,
  body,
  ctx,
  action,
}: {
  title: string
  body: string
  ctx?: AiAssistContext
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Sparkles className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
      {ctx ? (
        <div className="mt-3">
          <AiAssistButton ctx={ctx} />
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
