'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'

export interface InstalledPluginItem {
  name: string
  path: string
  enabled: boolean
  options: Record<string, unknown>
  source?: string
}

interface PluginInstalledRowProps {
  item: InstalledPluginItem
  busy: string
  onToggle: (name: string, enabled: boolean) => Promise<void>
  onSaveOptions: (name: string, options: Record<string, unknown>) => Promise<boolean>
  onUpdate: (name: string) => Promise<void>
  onUninstall: (name: string) => Promise<void>
}

const FIELD_CLASS =
  'w-full rounded-md border border-line-container bg-surface-inputBg px-2 py-1 font-mono text-caption text-foreground outline-none focus:outline-none focus:ring-2 focus:ring-line-focus'

export function PluginInstalledRow({
  item,
  busy,
  onToggle,
  onSaveOptions,
  onUpdate,
  onUninstall,
}: PluginInstalledRowProps) {
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(() => JSON.stringify(item.options ?? {}, null, 2))
  const [err, setErr] = React.useState('')

  const save = async () => {
    setErr('')
    let parsed: unknown
    try {
      parsed = JSON.parse(draft)
    } catch {
      setErr('options 不是合法 JSON')
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setErr('options 必须是 JSON 对象')
      return
    }
    const ok = await onSaveOptions(item.name, parsed as Record<string, unknown>)
    if (ok) setEditing(false)
  }

  return (
    <div className="space-y-1.5 rounded-lg bg-surface-muted px-2 py-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-label font-medium">
            <span>{item.name}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-caption text-muted-foreground">
              {item.enabled ? '已启用' : '已停用'}
            </span>
          </div>
          <code className="text-caption text-muted-foreground">{item.path}</code>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void onToggle(item.name, !item.enabled)}
            disabled={busy === `toggle:${item.name}`}
          >
            {busy === `toggle:${item.name}` ? '保存中…' : item.enabled ? '停用' : '启用'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setDraft(JSON.stringify(item.options ?? {}, null, 2))
              setErr('')
              setEditing((v) => !v)
            }}
          >
            {editing ? '收起配置' : '配置'}
          </Button>
          {item.source ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onUpdate(item.name)}
              disabled={busy === `update:${item.name}`}
            >
              {busy === `update:${item.name}` ? '更新中…' : '更新'}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="outline"
            onClick={() => void onUninstall(item.name)}
            disabled={busy === `uninstall:${item.name}`}
          >
            {busy === `uninstall:${item.name}` ? '卸载中…' : '卸载'}
          </Button>
        </div>
      </div>
      {editing ? (
        <div className="space-y-1.5">
          <textarea
            rows={4}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
            aria-label={`${item.name} options JSON`}
            className={FIELD_CLASS}
          />
          {err ? <p className="text-label text-destructive">{err}</p> : null}
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => void save()} disabled={busy === `options:${item.name}`}>
              {busy === `options:${item.name}` ? '保存中…' : '保存配置'}
            </Button>
            <span className="text-caption text-muted-foreground">保存后经中间件 ctx.options 下发</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}