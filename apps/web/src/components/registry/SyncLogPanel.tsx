// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatMonthDayTime } from '@/lib/format'
import type { RegistrySyncLog, RegistrySyncStatus } from '@ihui/types'

const STATUS_STYLE: Record<RegistrySyncStatus, { labelKey: string; cls: string }> = {
  success: {
    labelKey: 'syncLogStatusSuccess',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  },
  fail: { labelKey: 'syncLogStatusFail', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
  skipped: {
    labelKey: 'syncLogStatusSkipped',
    cls: 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-400',
  },
  running: {
    labelKey: 'syncLogStatusRunning',
    cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  },
}

const TYPE_LABEL: Record<string, string> = { mcp: 'MCP', skill: 'Skill', plugin: 'Plugin' }

interface SyncLogPanelProps {
  logs: RegistrySyncLog[]
  loading?: boolean
}

export function SyncLogPanel({ logs, loading }: SyncLogPanelProps) {
  const t = useTranslations('registryPage')
  const [open, setOpen] = React.useState(false)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="w-auto rounded-md border border-line-container bg-background px-3 py-1.5 text-body font-medium shadow-elevation-sm hover:bg-accent hover:text-accent-foreground">
        {open ? t('syncLogCollapse') : t('syncLogExpand')}
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3">
        <div className="rounded-lg bg-card">
          {loading ? (
            <div className="font-[weight:inherit] p-3 text-body text-muted-foreground">{t('loading')}</div>
          ) : logs.length === 0 ? (
            <div className="font-[weight:inherit] p-3 text-body text-muted-foreground">
              {t('syncLogEmpty')}
            </div>
          ) : (
            <ul className="space-y-1 p-3">
              {logs.map((log) => {
                const st = STATUS_STYLE[log.status]
                return (
                  <li
                    key={log.id}
                    className="font-[weight:inherit] flex items-center gap-3 rounded-md px-2 py-1.5 text-label hover:bg-accent/30"
                  >
                    <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 font-medium', st.cls)}>
                      {t(st.labelKey)}
                    </span>
                    <span className="w-12 shrink-0 text-muted-foreground">
                      {TYPE_LABEL[log.sourceType] ?? log.sourceType}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{log.sourceName}</span>
                    {log.newVersion && (
                      <span className="shrink-0 text-muted-foreground">→ v{log.newVersion}</span>
                    )}
                    <span className="shrink-0 text-muted-foreground">{log.durationMs}ms</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatMonthDayTime(log.startedAt)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠