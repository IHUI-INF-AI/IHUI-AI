// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Play, Square, Pause, Copy } from 'lucide-react'
import { Badge, Card, CardContent, cn, TapTarget } from '@ihui/ui-react'
import { IconDeleteButton } from '@/components/common/row-delete-button'

type AgentStatus = 'running' | 'paused' | 'stopped' | 'error'

interface AgentInfo {
  id: string
  name: string
  role: string
  model: string
  status: AgentStatus
  lastActiveAt: string
}

export interface Agent extends AgentInfo {
  tools?: string[]
  permissionMode?: string
  maxIterations?: number
  systemPrompt?: string
}

export interface RawAgent {
  id?: string
  agentId?: string
  name?: string
  role?: string
  model?: string
  status?: string
  lastActiveAt?: string
  updatedAt?: string
  createdAt?: string
  tools?: string[]
  permissionMode?: string
  maxIterations?: number
  systemPrompt?: string
}

/** role → i18n 键(全路径字面量,供静态扫描/清单对账可见) */
const ROLE_LABEL_KEYS: Record<string, string> = {
  researcher: 'card.roleResearcher',
  coder: 'card.roleCoder',
  reviewer: 'card.roleReviewer',
  tester: 'card.roleTester',
  custom: 'card.roleCustom',
}

/** 状态徽章 labelKey 复用页面筛选键(agentWorkbench.filter*,同词同键,不造第二套) */
const STATUS_BADGE: Record<AgentStatus, { labelKey: string; className: string }> = {
  running: {
    labelKey: 'filterRunning',
    // 2026-11-28:运行中=amber(非终态,不用成功绿);emerald 留给终态成功,与全站约定对齐
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  },
  paused: {
    labelKey: 'filterPaused',
    className: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  },
  stopped: { labelKey: 'filterStopped', className: 'bg-muted text-muted-foreground' },
  error: { labelKey: 'filterError', className: 'bg-destructive/10 text-destructive' },
}

const dateFmt = createDateFormatter('zh-CN', 'monthDayTime')

export function normalizeAgent(a: RawAgent): Agent {
  return {
    id: a.id ?? a.agentId ?? '',
    name: a.name ?? '',
    role: a.role ?? 'custom',
    model: a.model ?? 'default',
    status: (a.status ?? 'stopped') as AgentStatus,
    lastActiveAt: a.lastActiveAt ?? a.updatedAt ?? a.createdAt ?? new Date().toISOString(),
    tools: a.tools,
    permissionMode: a.permissionMode,
    maxIterations: a.maxIterations,
    systemPrompt: a.systemPrompt,
  }
}

type Action = 'start' | 'stop' | 'pause' | 'copy' | 'delete'

interface CardProps {
  agent: AgentInfo
  selected: boolean
  onSelect: () => void
  onAction: (action: Action) => void
}

export function AgentCard({ agent, selected, onSelect, onAction }: CardProps) {
  const t = useTranslations('agentWorkbench')
  const tc = useTranslations('common')
  const badge = STATUS_BADGE[agent.status] ?? STATUS_BADGE.stopped
  const roleKey = ROLE_LABEL_KEYS[agent.role]
  const roleLabel = roleKey ? t(roleKey) : agent.role
  const fmt = makeDateFormatter(dateFmt)
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation()
    fn()
  }

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        'cursor-pointer transition-colors hover:bg-accent/40',
        selected && 'bg-accent/60 ring-1 ring-line-selected',
      )}
    >
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="truncate text-body font-medium">{agent.name || t('card.unnamed')}</h3>
            <p className="truncate text-label text-muted-foreground">
              {roleLabel} · {agent.model}
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              'h-auto border-transparent hover:bg-transparent',
              cn(
                'inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-label font-medium',
                badge.className,
              ),
            )}
          >
            {t(badge.labelKey)}
          </Badge>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-label text-muted-foreground">
            {t('card.lastActive', { time: fmt(agent.lastActiveAt) })}
          </span>
          <div className="flex items-center gap-0.5">
            {agent.status !== 'running' && (
              <ActionButton label={t('card.actionStart')} onClick={stop(() => onAction('start'))}>
                <Play className="h-3.5 w-3.5" />
              </ActionButton>
            )}
            {agent.status === 'running' && (
              <ActionButton label={t('card.actionPause')} onClick={stop(() => onAction('pause'))}>
                <Pause className="h-3.5 w-3.5" />
              </ActionButton>
            )}
            {(agent.status === 'running' || agent.status === 'paused') && (
              <ActionButton label={t('card.actionStop')} onClick={stop(() => onAction('stop'))}>
                <Square className="h-3.5 w-3.5" />
              </ActionButton>
            )}
            <ActionButton label={t('card.actionCopyConfig')} onClick={stop(() => onAction('copy'))}>
              <Copy className="h-3.5 w-3.5" />
            </ActionButton>
            <IconDeleteButton
              as="tap"
              aria-label={tc('delete')}
              onClick={stop(() => onAction('delete'))}
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
                'hover:bg-destructive/10 hover:text-destructive',
              )}
              iconClassName="h-3.5 w-3.5"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface DetailProps {
  agent: Agent
}

export function AgentDetailCard({ agent }: DetailProps) {
  const t = useTranslations('agentWorkbench')
  const roleKey = ROLE_LABEL_KEYS[agent.role]
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h2 className="truncate section-title">{agent.name || t('card.unnamed')}</h2>
            <p className="text-label text-muted-foreground">
              {roleKey ? t(roleKey) : agent.role} · {agent.model}
            </p>
          </div>
          <span className="shrink-0 text-label text-muted-foreground">
            {dateFmt.format(new Date(agent.lastActiveAt))}
          </span>
        </div>
        {agent.tools && agent.tools.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {agent.tools.map((tool) => (
              <span
                key={tool}
                className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-size-badge text-muted-foreground"
              >
                {tool}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 text-label min-[768px]:grid-cols-2">
          <div className="rounded-md p-2">
            <div className="text-muted-foreground">{t('card.permissionMode')}</div>
            <div className="mt-0.5 font-medium">{agent.permissionMode ?? 'default'}</div>
          </div>
          <div className="rounded-md p-2">
            <div className="text-muted-foreground">{t('card.maxIterations')}</div>
            <div className="mt-0.5 font-medium">{agent.maxIterations ?? 25}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface ActionButtonProps {
  label: string
  onClick: (e: React.MouseEvent) => void
  danger?: boolean
  children: React.ReactNode
}

function ActionButton({ label, onClick, danger, children }: ActionButtonProps) {
  return (
    <TapTarget
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
        danger && 'hover:bg-destructive/10 hover:text-destructive',
      )}
    >
      {children}
    </TapTarget>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
