// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Pencil, Trash2 } from 'lucide-react'
import { Button, Switch } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type { LibraryMcpServer } from './agent-library-types'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function AgentLibraryMcpRow({
  server: s,
  onToggle,
  onEdit,
  onRemove,
}: {
  server: LibraryMcpServer
  onToggle: (server: LibraryMcpServer) => void
  onEdit: (server: LibraryMcpServer) => void
  onRemove: (name: string) => void
}) {
  const t = useTranslations('admin.agentLibraryMcpRow') as unknown as TFn
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 p-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body font-medium">{s.name}</span>
          <span className="rounded bg-background px-2 py-0.5 text-label text-muted-foreground">
            {(s.transport ?? (s.url ? 'http' : 'stdio')).toUpperCase()}
          </span>
          {s.enabled === false && (
            <span className="rounded bg-amber-500/10 px-2 py-0.5 text-label text-amber-600">
              {t('disabled')}
            </span>
          )}
        </div>
        <p className="truncate text-label text-muted-foreground">
          {s.url || [s.command, ...(s.args ?? [])].filter(Boolean).join(' ')}
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <Switch
          checked={s.enabled !== false}
          onCheckedChange={() => onToggle(s)}
          aria-label={t('enableAria', { name: s.name })}
        />
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => onEdit(s)}
          aria-label={t('editAria', { name: s.name })}
        >
          <Pencil className="h-4 w-4" aria-hidden />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => onRemove(s.name)}
          aria-label={t('deleteAria', { name: s.name })}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
