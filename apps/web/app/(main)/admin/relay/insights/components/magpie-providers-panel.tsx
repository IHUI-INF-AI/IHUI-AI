// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
'use client'

/**
 * 供应商自带搜索开关面板（2026-12-23 第 339 批，对标 Magpie provider search）。
 * 平台独占：Web 管理端（桌面运维后台）。
 */
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface ProviderSearchView {
  id: string
  name: string
  icon: string
  preset: string
  host: string
  off: boolean
  search: boolean
  modelCount: number
}

interface ProvidersView {
  providers: ProviderSearchView[]
}

const PROVIDERS_KEY = ['admin', 'relay', 'magpie-providers'] as const

export function MagpieProvidersPanel() {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: PROVIDERS_KEY,
    queryFn: async () => {
      const r = await fetchApi<ProvidersView>('/api/admin/relay/magpie-providers')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const toggle = useMutation({
    mutationFn: async (input: { id: string; search: boolean }) => {
      const r = await fetchApi<{
        provider: ProviderSearchView | null
        providers: ProviderSearchView[]
      }>(`/api/admin/relay/magpie-providers/${encodeURIComponent(input.id)}/search`, {
        method: 'POST',
        body: JSON.stringify({ search: input.search }),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data, input) => {
      qc.setQueryData<ProvidersView>(PROVIDERS_KEY, { providers: data.providers })
      toast.success(input.search ? '已开启供应商自带搜索' : '已关闭供应商自带搜索')
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '保存失败'),
  })

  const providers = q.data?.providers ?? []

  return (
    <div className="space-y-3" data-testid="magpie-providers-panel">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-body font-medium">
            <Search className="h-4 w-4" aria-hidden />
            供应商自带搜索
          </h2>
          <p className="text-label text-muted-foreground">
            开启后，搜索请求会优先转发给该供应商自带的 web 搜索能力，失败时自动回落本仓搜索。
          </p>
        </div>
        <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
          平台独占：Web 管理端
        </span>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载供应商中…
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : providers.length === 0 ? (
            <p className="text-label text-muted-foreground">还没有可配置的供应商。</p>
          ) : (
            providers.map((p) => {
              const pending = toggle.isPending && toggle.variables?.id === p.id
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 p-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-body font-medium">
                      <span className="truncate">{p.name || p.id}</span>
                      <code className="text-label font-normal text-muted-foreground">{p.id}</code>
                      {p.off && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-label font-normal text-muted-foreground">
                          已停用
                        </span>
                      )}
                    </div>
                    <p className="text-label text-muted-foreground">
                      {p.host || p.preset || '自定义供应商'} · 模型 {p.modelCount} 个 · 自带搜索
                      {p.search ? '已开启' : '未开启'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={p.search ? 'default' : 'outline'}
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate({ id: p.id, search: !p.search })}
                  >
                    {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    {p.search ? '关闭自带搜索' : '开启自带搜索'}
                  </Button>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
