// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 网关 Key MCP 白名单面板（2026-12-23 第 340 批，对标 Magpie mcp-key）。
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce:apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx
 * 平台独占：Web 管理端（桌面运维后台）；编辑器与用户端 `/developer/relay/keys` 共用
 * `gateway-key-mcp-editor.tsx`，本面板只保留管理员查询与保存接线。
=======
 * 2026-12-27 P14：改为开发者自助面板，走当前登录用户自己的网关 Key 端点，
 * 管理后台不再重复挂载；归属校验由后端统一完成。
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5:apps/web/src/components/developer/gateway-key-mcp-panel.tsx
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce:apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx
import { KeyRound } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Card, CardContent, Loading } from '@ihui/ui-react'
=======
import { KeyRound, Loader2, Save } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5:apps/web/src/components/developer/gateway-key-mcp-panel.tsx
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  GatewayKeyMcpEditor,
  type GatewayKeyMcpServer,
} from '@/components/developer/gateway-key-mcp-editor'

interface GatewayKeyView {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  modelCount: number
  mcp: string[]
  mcpAll: boolean
}

interface KeysView {
  keys: GatewayKeyView[]
  servers: GatewayKeyMcpServer[]
}

const KEYS_KEY = ['developer', 'relay', 'magpie-gateway-keys'] as const

<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce:apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx
export function MagpieMcpWhitelistPanel() {
=======
function parseMcpText(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function GatewayKeyMcpPanel() {
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5:apps/web/src/components/developer/gateway-key-mcp-panel.tsx
  const t = useTranslations('admin.magpieMcpWhitelist')
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: KEYS_KEY,
    queryFn: async () => {
      const r = await fetchApi<KeysView>('/api/developer/relay/magpie-gateway-keys')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const save = useMutation({
    mutationFn: async (input: { id: string; mcp: string[] | null }) => {
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce:apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx
      const r = await fetchApi<{ key: GatewayKeyView; servers: GatewayKeyMcpServer[] }>(
        `/api/admin/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`,
=======
      const r = await fetchApi<{ key: GatewayKeyView; servers: McpServerOption[] }>(
        `/api/developer/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`,
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5:apps/web/src/components/developer/gateway-key-mcp-panel.tsx
        { method: 'POST', body: JSON.stringify({ mcp: input.mcp }) },
      )
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data, input) => {
      qc.setQueryData<KeysView>(KEYS_KEY, (prev) =>
        prev
          ? {
              ...prev,
              keys: prev.keys.map((k) => (k.id === input.id ? data.key : k)),
              servers: data.servers,
            }
          : prev,
      )
      toast.success(input.mcp === null ? t('allowedAllToast') : t('savedToast'))
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
  })

  const keys = q.data?.keys ?? []
  const servers = q.data?.servers ?? []

  return (
    <div className="space-y-3" data-testid="magpie-mcp-whitelist-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-body font-medium">
            <KeyRound className="h-4 w-4" aria-hidden />
            {t('title')}
          </h2>
          <p className="text-label text-muted-foreground">
            {t('descPrefix')}
            <code className="mx-1">{t('serverName')}</code>
            {t('descOr')}
            <code className="mx-1">{t('serverToolName')}</code>。
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('loading')}
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : keys.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('noKeys')}</p>
          ) : (
<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce:apps/web/app/(main)/admin/relay/insights/components/magpie-mcp-whitelist-panel.tsx
            keys.map((k) => (
              <div key={k.id} className="space-y-2 rounded-md bg-muted/40 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-body font-medium">
                      <span>{k.name}</span>
                      <code className="text-label font-normal text-muted-foreground">
                        {k.keyMasked}
                      </code>
                      {!k.enabled && (
                        <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600">
                          {t('disabled')}
                        </span>
=======
            keys.map((k) => {
              const draft = drafts[k.id] ?? k.mcp.join(', ')
              const parsedDraft = parseMcpText(draft)
              const dirty = draft !== k.mcp.join(', ')
              return (
                <div key={k.id} className="space-y-2 rounded-md bg-muted/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-body font-medium">
                        <span>{k.name}</span>
                        <code className="text-label font-normal text-muted-foreground">
                          {k.keyMasked}
                        </code>
                        {!k.enabled && (
                          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-label font-normal text-amber-600">
                            {t('disabled')}
                          </span>
                        )}
                      </div>
                      <p className="text-label text-muted-foreground">
                        {t('summary', {
                          models: k.modelsUnrestricted
                            ? t('modelAll')
                            : t('modelCount', { count: k.modelCount }),
                          mcp: k.mcpAll ? t('mcpAll') : t('mcpWhitelist', { count: k.mcp.length }),
                        })}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-56 flex-1 space-y-1">
                      <Label htmlFor={`mcp-${k.id}`}>{t('mcpLabel')}</Label>
                      <Input
                        id={`mcp-${k.id}`}
                        value={draft}
                        onChange={(e) => setDrafts((prev) => ({ ...prev, [k.id]: e.target.value }))}
                        placeholder={t('mcpPlaceholder')}
                      />
                    </div>
                    <Button
                      size="sm"
                      disabled={save.isPending || !dirty}
                      onClick={() =>
                        save.mutate({
                          id: k.id,
                          mcp: parsedDraft.length > 0 ? parsedDraft : null,
                        })
                      }
                    >
                      {save.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Save className="h-4 w-4" aria-hidden />
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5:apps/web/src/components/developer/gateway-key-mcp-panel.tsx
                      )}
                    </div>
                    <p className="text-label text-muted-foreground">
                      {t('summary', {
                        models: k.modelsUnrestricted
                          ? t('modelAll')
                          : t('modelCount', { count: k.modelCount }),
                        mcp: k.mcpAll ? t('mcpAll') : t('mcpWhitelist', { count: k.mcp.length }),
                      })}
                    </p>
                  </div>
                </div>
                <GatewayKeyMcpEditor
                  keyId={k.id}
                  mcp={k.mcp}
                  servers={servers}
                  saving={save.isPending}
                  labels={{
                    mcpLabel: t('mcpLabel'),
                    mcpPlaceholder: t('mcpPlaceholder'),
                    save: t('save'),
                    configured: t('configured'),
                  }}
                  onSave={(id, mcp) => save.mutate({ id, mcp })}
                />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
