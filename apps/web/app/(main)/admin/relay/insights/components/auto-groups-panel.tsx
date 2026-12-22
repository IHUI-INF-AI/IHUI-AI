// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * auto/<model> 自动组隐藏 / 恢复面板（2026-12-21，对标 Magpie auto group hide/restore）。
 * 隐藏后网关不再把 auto/<model> 交回自动池，按未知模型处理；恢复即重新生效。
 */
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, Loader2, Plus } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

interface AutoGroupsView {
  available: string[]
  hidden: string[]
}

const AUTO_GROUPS_KEY = ['admin', 'relay', 'auto-groups'] as const

export function AutoGroupsPanel() {
  const qc = useQueryClient()
  const [manual, setManual] = React.useState('')

  const q = useQuery({
    queryKey: AUTO_GROUPS_KEY,
    queryFn: async () => {
      const r = await fetchApi<AutoGroupsView>('/api/admin/relay/auto-groups')
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const mutate = useMutation({
    mutationFn: async (input: { action: 'hide' | 'restore'; slug: string }) => {
      const r = await fetchApi<{ slug: string }>(`/api/admin/relay/auto-groups/${input.action}`, {
        method: 'POST',
        body: JSON.stringify({ slug: input.slug }),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data, input) => {
      toast.success(
        input.action === 'hide' ? `已隐藏 auto/${data.slug}` : `已恢复 auto/${data.slug}`,
      )
      setManual('')
      void qc.invalidateQueries({ queryKey: AUTO_GROUPS_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '操作失败'),
  })

  const busy = mutate.isPending
  const view = q.data

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-body font-medium">auto 组隐藏 / 恢复</h2>
        <p className="text-label text-muted-foreground">
          网关会把 <code>auto/&lt;模型名&gt;</code>{' '}
          当作同名模型自动池。不需要的自动组可隐藏，调用时按未知模型处理，随时可恢复。
        </p>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="手动输入模型名（例如 gpt-5.1-codex）"
              aria-label="要隐藏的模型名"
              className="max-w-xs"
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !manual.trim()}
              onClick={() => mutate.mutate({ action: 'hide', slug: manual.trim() })}
            >
              <Plus className="h-4 w-4" aria-hidden />
              隐藏
            </Button>
          </div>

          {q.isLoading ? (
            <div className="flex items-center gap-2 text-label text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              加载中...
            </div>
          ) : q.error ? (
            <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="text-label font-medium text-muted-foreground">
                  已隐藏（{view?.hidden.length ?? 0}）
                </div>
                {(view?.hidden.length ?? 0) === 0 ? (
                  <p className="text-label text-muted-foreground">没有隐藏的自动组。</p>
                ) : (
                  view?.hidden.map((slug) => (
                    <div
                      key={slug}
                      className="flex items-center justify-between gap-2 rounded-md bg-muted/40 p-2 text-label"
                    >
                      <span className="truncate">auto/{slug}</span>
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() => mutate.mutate({ action: 'restore', slug })}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden />
                        恢复
                      </Button>
                    </div>
                  ))
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-label font-medium text-muted-foreground">
                  可用（{view?.available.length ?? 0}）
                </div>
                {(view?.available.length ?? 0) === 0 ? (
                  <p className="text-label text-muted-foreground">
                    模型目录与路由组里暂无可用模型。
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {view?.available.map((slug) => (
                      <Button
                        key={slug}
                        size="xs"
                        variant="outline"
                        disabled={busy}
                        onClick={() => mutate.mutate({ action: 'hide', slug })}
                        title={`隐藏 auto/${slug}`}
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden />
                        {slug}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
