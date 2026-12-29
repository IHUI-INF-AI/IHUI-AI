// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

/**
 * 网关 Key MCP 白名单编辑器（2026-12-27 P14 批次 A1）。
 * 管理端 `magpie-mcp-whitelist-panel.tsx` 与用户端 `/developer/relay/keys` 共用同一份，
 * 只负责输入/快捷选择/保存按钮的纯展示，接口与权限由调用方注入。
 */
import * as React from 'react'
import { Save } from 'lucide-react'
import { Button, Input, Label, Loading } from '@ihui/ui-react'

export interface GatewayKeyMcpServer {
  name: string
  title: string
  tools?: string[]
  own?: boolean
}

export interface GatewayKeyMcpEditorLabels {
  mcpLabel: string
  mcpPlaceholder: string
  save: string
  configured: string
}

export interface GatewayKeyMcpEditorProps {
  keyId: string
  mcp: string[]
  servers: GatewayKeyMcpServer[]
  labels: GatewayKeyMcpEditorLabels
  saving?: boolean
  onSave: (id: string, mcp: string[] | null) => void
}

export function parseGatewayKeyMcpText(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function GatewayKeyMcpEditor({
  keyId,
  mcp,
  servers,
  labels,
  saving = false,
  onSave,
}: GatewayKeyMcpEditorProps) {
  const savedText = mcp.join(', ')
  const [draft, setDraft] = React.useState(savedText)

  React.useEffect(() => {
    setDraft(savedText)
  }, [keyId, savedText])

  const parsedDraft = parseGatewayKeyMcpText(draft)
  const dirty = parsedDraft.join(', ') !== savedText

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1 space-y-1">
          <Label htmlFor={`mcp-${keyId}`}>{labels.mcpLabel}</Label>
          <Input
            id={`mcp-${keyId}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={labels.mcpPlaceholder}
          />
        </div>
        <Button
          size="sm"
          disabled={saving || !dirty}
          onClick={() => onSave(keyId, parsedDraft.length > 0 ? parsedDraft : null)}
        >
          {saving ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Save className="h-4 w-4" aria-hidden />
          )}
          {labels.save}
        </Button>
      </div>
      {servers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-label">
          <span className="text-muted-foreground">{labels.configured}</span>
          {servers.map((s) => (
            <Button
              variant="bare"
              key={s.name}
              type="button"
              className="rounded-md bg-background px-2 py-0.5 text-label text-muted-foreground hover:text-foreground"
              onClick={() => setDraft(Array.from(new Set([...parsedDraft, s.name])).join(', '))}
            >
              + {s.title || s.name}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
