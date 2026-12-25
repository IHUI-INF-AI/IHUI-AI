// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 路由组管理面板（2026-12-21，对标 Magpie routing group 管理页）：
 * 列表 / 新建 / 编辑（成员、策略、stays、规则、分类器）/ 复制 / 删除。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Loader2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { useConfirm } from '@/hooks/use-confirm'
import { RoutingGroupEditorDialog } from './routing-group-editor-dialog'
import {
  ROUTING_GROUPS_ADMIN_KEY,
  ROUTING_GROUPS_VIEW_KEY,
  type EditorState,
  type RoutingGroupAdminRow,
} from './routing-group-types'

const CLOSED: EditorState = { open: false, mode: 'create', group: null }

export function RoutingGroupsAdminPanel() {
  const t = useTranslations('admin.routingGroupsAdmin')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [editor, setEditor] = React.useState<EditorState>(CLOSED)

  const q = useQuery({
    queryKey: ROUTING_GROUPS_ADMIN_KEY,
    queryFn: async () => {
      const r = await fetchApi<{ list: RoutingGroupAdminRow[] }>('/api/admin/relay/routing-groups')
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ROUTING_GROUPS_ADMIN_KEY })
    void qc.invalidateQueries({ queryKey: ROUTING_GROUPS_VIEW_KEY })
  }

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/routing-groups/${id}`, { method: 'DELETE' })
      if (!r.success) throw apiFailureToError(r)
    },
    onSuccess: () => {
      toast.success(t('deleted'))
      invalidate()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('deleteFailed')),
  })

  const groups = q.data ?? []

  const askDelete = async (group: RoutingGroupAdminRow) => {
    const ok = await confirm({
      title: t('deleteTitle'),
      description: t('deleteDesc', { slug: group.slug }),
      variant: 'destructive',
    })
    if (ok) deleteMut.mutate(group.id)
  }

  return (
    <div className="space-y-3">
      <ConfirmDialogRenderer />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-body font-medium">{t('title')}</h2>
          <p className="text-label text-muted-foreground">
            {t('descPrefix')}
            <code>group/&lt;slug&gt;</code>
            {t('descSuffix')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            <RefreshCw className={q.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden />
            {t('refresh')}
          </Button>
          <Button size="sm" onClick={() => setEditor({ open: true, mode: 'create', group: null })}>
            <Plus className="h-4 w-4" aria-hidden />
            {t('create')}
          </Button>
        </div>
      </div>

      {q.isLoading ? (
        <div className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('loading')}
        </div>
      ) : q.error ? (
        <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
      ) : groups.length === 0 ? (
        <Card>
          <CardContent className="min-[640px]:p-3 p-3 py-8 text-center text-label text-muted-foreground">
            {t('empty')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const members = g.members ?? []
            const enabledMembers = members.filter((m) => m.enabled !== false).length
            const ruleCount = Array.isArray(g.rules) ? g.rules.length : 0
            return (
              <Card key={g.id}>
                <CardContent className="min-[640px]:p-3 space-y-2 p-3 text-label">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-body font-medium">
                        {g.displayName || g.slug}
                      </div>
                      <div className="truncate text-muted-foreground">group/{g.slug}</div>
                    </div>
                    <span
                      className={
                        g.enabled === false
                          ? 'shrink-0 rounded-md bg-muted px-2 py-0.5 text-muted-foreground'
                          : 'shrink-0 rounded-md bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {g.enabled === false ? t('disabled') : t('enabled')}
                    </span>
                  </div>
                  <div className="space-y-0.5 text-muted-foreground">
                    <div>
                      {t('summary', {
                        strategy: g.strategy,
                        stays: g.stays ?? 'auto',
                        enabled: enabledMembers,
                        total: members.length,
                      })}
                    </div>
                    <div>
                      {t('rules', {
                        count: ruleCount,
                        classifier: g.classifier || t('unset'),
                        timeout: g.classifyTimeout ?? 15,
                      })}
                    </div>
                    {members.length > 0 ? (
                      <div
                        className="truncate"
                        data-tooltip={members.map((m) => m.model).join(' → ')}
                      >
                        {t('members', { members: members.map((m) => m.model).join(' → ') })}
                      </div>
                    ) : null}
                    {g.remark ? <div className="truncate">{g.remark}</div> : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setEditor({ open: true, mode: 'edit', group: g })}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                      {t('edit')}
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setEditor({ open: true, mode: 'copy', group: g })}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden />
                      {t('copy')}
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={deleteMut.isPending}
                      onClick={() => void askDelete(g)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      {t('del')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <RoutingGroupEditorDialog state={editor} onClose={() => setEditor(CLOSED)} />
    </div>
  )
}
