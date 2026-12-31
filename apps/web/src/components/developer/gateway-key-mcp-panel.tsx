// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 网关 Key MCP 白名单面板（2026-12-23 第 340 批，对标 Magpie mcp-key）。
 * 2026-12-27 P14：改为开发者自助面板，走当前登录用户自己的网关 Key 端点，
 * 管理后台不再重复挂载；归属校验由后端统一完成。
 */
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Card, CardContent } from '@ihui/ui-react'
import { GatewayKeyMcpEditor } from '@/components/developer/gateway-key-mcp-editor'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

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

interface McpServerOption {
  name: string
  title: string
  tools: string[]
  own: boolean
}

interface KeysView {
  keys: GatewayKeyView[]
  servers: McpServerOption[]
}

const KEYS_KEY = ['developer', 'relay', 'magpie-gateway-keys'] as const

export function GatewayKeyMcpPanel() {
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
      const r = await fetchApi<{ key: GatewayKeyView; servers: McpServerOption[] }>(
        `/api/developer/relay/magpie-gateway-keys/${encodeURIComponent(input.id)}/mcp`,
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
            keys.map((k) => (
              <div key={k.id} className="space-y-2 rounded-md bg-muted-soft p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-body font-medium">
                      <span>{k.name}</span>
                      <code className="text-label font-normal text-muted-foreground">
                        {k.keyMasked}
                      </code>
                      {!k.enabled && (
                        <span className="rounded bg-warning-tint px-1.5 py-0.5 text-label font-normal text-amber-600">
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
                  labels={{
                    mcpLabel: t('mcpLabel'),
                    mcpPlaceholder: t('mcpPlaceholder'),
                    save: t('save'),
                    configured: t('configured'),
                  }}
                  saving={save.isPending && save.variables?.id === k.id}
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
