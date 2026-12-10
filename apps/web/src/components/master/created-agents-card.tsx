// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」列表卡片与空态（2026-12-10 O76 拆分）：
 * 从 MasterCreatedAgentsPanel.tsx 原样抽出；状态全部由 props 传入，
 * 本文件不持有列表、不做请求，行为与文案不变。
 */
'use client'

import {
  Bot,
  Copy,
  Loader2,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { masterLastRunLabel, masterRoleLabel } from './master-utils'
import { judgeAgentHealth } from './master-agent-health'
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

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-master-green-soft text-master-green',
  disabled: 'bg-master-soft text-master-ink-muted',
  deleted: 'bg-master-soft text-master-ink-muted',
}


const SCOPE_LABELS: Record<string, string> = {
  personal: '个人',
  team: '团队',
  system: '系统',
}

export function dateText(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

export function AgentDefinitionCard({
  item,
  busy,
  copying,
  deleted,
  selected,
  onToggleSelect,
  onToggle,
  onDelete,
  onRestore,
  onEdit,
  onCopy,
  onChat,
}: {
  item: AgentDefinitionView
  busy: boolean
  copying: boolean
  deleted: boolean
  selected: boolean
  onToggleSelect: () => void
  onToggle: () => void
  onDelete: () => void
  onRestore: () => void
  onEdit: () => void
  onCopy: () => void
  onChat: () => void
}) {
  const active = item.status === 'active'
  const runsTotal = item.stats?.runsTotal ?? 0
  const runs7d = item.stats?.runs7d ?? 0
  const lastRunAt = item.stats?.lastRunAt ?? ''
  const lastRunLabel = masterLastRunLabel(item.stats?.lastRunStatus)
  const name = item.displayName?.trim() || '未命名智能体'
  // 同一个判据（master-agent-health.ts），这一处是"在用的"列表：卡片描边 + 角标一起说。
  const health = judgeAgentHealth({
    runsTotal,
    runs7d,
    successRate: item.stats?.successRate,
    lastRunAt: item.stats?.lastRunAt ?? null,
  })
  return (
    <li
      className={`rounded-lg border bg-master-canvas px-4 py-3.5 transition hover:bg-master-surface ${
        selected
          ? 'border-master-gold-soft'
          : health
            ? health.borderClass
            : 'border-master-soft-4 hover:border-master-line-2'
      }`}
    >
      <div className="flex items-start gap-3">
        {!item.isBuiltin && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={`选择 ${name}`}
            className="mt-2 h-3.5 w-3.5 shrink-0 accent-master-gold"
          />
        )}
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-master-soft-3">
          <Bot className="h-4 w-4 text-master-gold" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-size-body font-semibold text-master-ink">{name}</h4>
            {health && (
              <TooltipProvider>
                <Tooltip content={health.hint}>
                  <span
                    aria-label={health.hint}
                    className={`rounded-md px-2 py-0.5 text-size-caption ${health.badgeClass}`}
                  >
                    {health.label}
                  </span>
                </Tooltip>
              </TooltipProvider>
            )}
            <span
              className={`rounded-md px-2 py-0.5 text-size-caption ${
                STATUS_STYLES[item.status] ?? 'bg-master-soft text-master-ink-muted'
              }`}
            >
              {item.status === 'active' ? '可用' : item.status === 'disabled' ? '已停用' : '不可用'}
            </span>
          </div>
          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-size-label leading-5 text-master-ink-muted">
              {item.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
            <span>{SCOPE_LABELS[item.scope] ?? '未知范围'}</span>
            <span>· {masterRoleLabel(item.role)}</span>
            <span>· v{item.version}</span>
            <span>· {item.tools.length} 个工具</span>
            {item.updatedAt && <span>· {dateText(item.updatedAt)} 更新</span>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-subtle">
            <span>{runsTotal > 0 ? `派过 ${runsTotal} 次` : '还没派过单'}</span>
            {runs7d > 0 && <span>· 近 7 天 {runs7d} 次</span>}
            {/* 全失败也要给 0%，不能被 successRate>0 挡掉。 */}
            {runs7d > 0 && item.stats && (
              <span>· 成功率 {Math.round(item.stats.successRate * 100)}%</span>
            )}
            {runsTotal > 0 && lastRunAt && <span>· 最近 {dateText(lastRunAt)}</span>}
            {lastRunLabel && <span>· {lastRunLabel}</span>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {deleted ? (
              <button
                type="button"
                onClick={onRestore}
                disabled={busy || item.isBuiltin}
                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                恢复
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onChat}
                  disabled={!active}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  对话
                </button>
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  编辑
                </button>
                <button
                  type="button"
                  onClick={onCopy}
                  disabled={copying}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  复制
                </button>
                <button
                  type="button"
                  onClick={onToggle}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : active ? (
                    <PauseCircle className="h-3.5 w-3.5" />
                  ) : (
                    <PlayCircle className="h-3.5 w-3.5" />
                  )}
                  {active ? '停用' : '启用'}
                </button>
                <button
                  type="button"
                  onClick={onDelete}
                  disabled={busy || item.isBuiltin}
                  className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2.5 py-1.5 text-size-caption text-master-red transition hover:bg-master-red-soft disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  删除
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}


export function EmptyState({ title, body, ctx }: { title: string; body: string; ctx?: AiAssistContext }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Sparkles className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
      {ctx ? (
        <div className="mt-4">
          <AiAssistButton ctx={ctx} />
        </div>
      ) : null}
    </div>
  )
}
