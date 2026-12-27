// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
'use client'

/**
 * 网关 Key MCP 白名单面板（2026-12-23 第 340 批，对标 Magpie mcp-key）。
 * 平台独占：Web 管理端（桌面运维后台）；编辑器与用户端 `/developer/relay/keys` 共用
 * `gateway-key-mcp-editor.tsx`，本面板只保留管理员查询与保存接线。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Card, CardContent, Loading } from '@ihui/ui-react'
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

const KEYS_KEY = ['admin', 'relay', 'magpie-gateway-keys'] as const

export function MagpieMcpWhitelistPanel() {
  const t = useTranslations('admin.magpieMcpWhitelist')
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: KEYS_KEY,
    queryFn: async () => {
      const r = await fetchApi<KeysView>('/api/admin/relay/magpie-gateway-keys')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const save = useMutation({
    mutationFn: async (input: { id: string; mcp: string[] | null }) => {
      const r = await fetchApi<{ key: GatewayKeyView; servers: GatewayKeyMcpServer[] }>(
        `/api/admin/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`,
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
        <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
          {t('platformOnly')}
        </span>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : keys.length === 0 ? (
            <p className="text-label text-muted-foreground">{t('noKeys')}</p>
          ) : (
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
