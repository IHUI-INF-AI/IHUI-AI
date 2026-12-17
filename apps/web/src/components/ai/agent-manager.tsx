// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Bot, Plus, Circle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

import { Button, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

export interface AgentItem {
  id: string
  name: string
  role: string
  status: 'idle' | 'running' | 'done' | 'error'
  model?: string
}

interface AgentManagerProps {
  agents: AgentItem[]
  onSelect?: (id: string) => void
  onCreate?: () => void
  selectedId?: string
}

const STATUS_META: Record<
  AgentItem['status'],
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  // idle 是域专属态保留 Circle;running/done/error 是 1:1 通用语义走真相源。
  idle: { icon: Circle, cls: 'text-muted-foreground' },
  running: { icon: semanticIconComponent('loading'), cls: 'text-primary' },
  done: { icon: semanticIconComponent('success'), cls: 'text-emerald-500' },
  error: { icon: semanticIconComponent('error'), cls: 'text-destructive' },
}

export function AgentManager({ agents, onSelect, onCreate, selectedId }: AgentManagerProps) {
  const t = useTranslations('ai.agentManager')
  const active = agents.filter((a) => a.status === 'running').length

  return (
    <div className="flex h-full flex-col overflow-hidden ui-card rounded-lg border border-stroke-default bg-card">
      <div className="flex items-center justify-between bg-muted/30 p-3">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          <h3 className="section-title-sm">{t('title')}</h3>
        </div>
        <Button variant="outline" size="sm" onClick={onCreate}>
          <Plus className="h-4 w-4" />
          {t('create')}
        </Button>
      </div>
      <div className="flex items-center gap-4 bg-muted/30 px-4 py-2.5 text-label">
        <span className="text-muted-foreground">
          {t('active')} <span className="font-semibold text-primary">{active}</span>
        </span>
        <span className="text-muted-foreground">
          {t('total')} <span className="font-semibold text-foreground">{agents.length}</span>
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {agents.length === 0 ? (
          <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
        ) : (
          <ul className="space-y-1">
            {agents.map((agent) => {
              const meta = STATUS_META[agent.status]
              const Icon = meta.icon
              const isSel = agent.id === selectedId
              return (
                <li key={agent.id}>
                  <TapTarget
                    type="button"
                    onClick={() => onSelect?.(agent.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors',
                      isSel ? 'bg-primary/10 ring-1 ring-stroke-focus/30' : 'hover:bg-muted/50',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        meta.cls,
                        agent.status === 'running' && 'animate-spin',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-body font-medium">{agent.name}</p>
                      <p className="break-words text-label text-muted-foreground">{agent.role}</p>
                    </div>
                    {agent.model && (
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-label font-medium text-muted-foreground">
                        {agent.model}
                      </span>
                    )}
                  </TapTarget>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

export default AgentManager
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
