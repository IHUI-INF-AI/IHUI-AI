// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { Plus, Save, RefreshCw, Play, Pencil } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Loading,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Label,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Textarea,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { useConfirm } from '@/hooks/use-confirm'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { createDateFormatter } from '@/lib/date-format'

/** 后端 ParamOpRule 契约(简化版,ops 用 unknown[] 避免 any)。 */
interface ParamOpRule {
  id: string
  name: string
  enabled: boolean
  priority: number
  matchConditions: { model?: string; channelId?: string; global?: boolean }
  ops: unknown[]
  createdAt?: string
  updatedAt?: string
}

/** dry-run 响应契约。 */
interface DryRunResult {
  originalBody: Record<string, unknown>
  modifiedBody: Record<string, unknown>
  appliedRules: Array<{ id: string; name: string; priority: number }>
  modified: boolean
}

const fmtTime = (iso?: string): string => {
  if (!iso) return '-'
  try {
    return createDateFormatter('zh-CN', 'shortDateTime').format(new Date(iso))
  } catch {
    return iso
  }
}

export default function AdminRelayParamOpsPage() {
  const t = useTranslations('admin.relayParamOps')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const queryKey = ['admin', 'relay-param-ops']
  const [editOpen, setEditOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ParamOpRule | null>(null)
  const [form, setForm] = React.useState({
    name: '',
    priority: 0,
    enabled: true,
    model: '',
    channelId: '',
    global: false,
    opsText: '[]',
  })
  const [dryRunOpen, setDryRunOpen] = React.useState(false)
  const [dryRunRule, setDryRunRule] = React.useState<ParamOpRule | null>(null)
  const [sampleBody, setSampleBody] = React.useState('{\n  "model": "gpt-4",\n  "messages": []\n}')
  const [dryRunResult, setDryRunResult] = React.useState<DryRunResult | null>(null)

  const {
    data: rules,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: async () => {
      const r = await fetchApi<ParamOpRule[]>('/api/admin/relay-param-ops')
      return unwrapApiResult(r)
    },
  })

  const invalidate = () => qc.invalidateQueries({ queryKey })

  const saveMut = useMutation({
    mutationFn: async () => {
      let ops: unknown
      try {
        ops = JSON.parse(form.opsText)
      } catch (e) {
        throw new Error(t('opsParseFailed', { msg: toUserFriendlyMessage(e) }))
      }
      const payload = {
        name: form.name,
        enabled: form.enabled,
        priority: Number(form.priority) || 0,
        matchConditions: {
          ...(form.model ? { model: form.model } : {}),
          ...(form.channelId ? { channelId: form.channelId } : {}),
          ...(form.global ? { global: true } : {}),
        },
        ops,
      }
      const url = editing
        ? `/api/admin/relay-param-ops/${encodeURIComponent(editing.id)}`
        : '/api/admin/relay-param-ops'
      const r = await fetchApi<ParamOpRule>(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(editing ? t('updated') : t('created'))
      setEditOpen(false)
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<{ id: string }>(
        `/api/admin/relay-param-ops/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('deleted'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const dryRunMut = useMutation({
    mutationFn: async () => {
      if (!dryRunRule) throw new Error(t('noRuleSelected'))
      let body: Record<string, unknown>
      try {
        body = JSON.parse(sampleBody)
      } catch (e) {
        throw new Error(t('bodyParseFailed', { msg: toUserFriendlyMessage(e) }))
      }
      const r = await fetchApi<DryRunResult>(
        `/api/admin/relay-param-ops/${encodeURIComponent(dryRunRule.id)}/dry-run`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sampleBody: body }),
        },
      )
      return unwrapApiResult(r)
    },
    onSuccess: setDryRunResult,
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = () => {
    setEditing(null)
    setForm({
      name: '',
      priority: 0,
      enabled: true,
      model: '',
      channelId: '',
      global: false,
      opsText: '[]',
    })
    setEditOpen(true)
  }

  const openEdit = (rule: ParamOpRule) => {
    openEditFormDialog({
      item: rule,
      toForm: (rule) => ({
        name: rule.name,
        priority: rule.priority,
        enabled: rule.enabled,
        model: rule.matchConditions.model ?? '',
        channelId: rule.matchConditions.channelId ?? '',
        global: rule.matchConditions.global ?? false,
        opsText: JSON.stringify(rule.ops, null, 2),
      }),
      setEditing,
      setForm,
      setOpen: setEditOpen,
    })
  }

  const openDryRun = (rule: ParamOpRule) => {
    setDryRunRule(rule)
    setDryRunResult(null)
    setSampleBody('{\n  "model": "gpt-4",\n  "messages": []\n}')
    setDryRunOpen(true)
  }

  const matchLabel = (mc: ParamOpRule['matchConditions']): string => {
    if (mc.global) return t('matchGlobal')
    const parts: string[] = []
    if (mc.model) parts.push(`model=${mc.model}`)
    if (mc.channelId) parts.push(`channel=${mc.channelId}`)
    return parts.length > 0 ? parts.join(' / ') : t('matchUnset')
  }

  if (isLoading) {
    return (
      <AdminPageContainer>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </AdminPageContainer>
    )
  }

  if (error) {
    return (
      <AdminPageContainer>
        <div className="flex items-center justify-between">
          <AdminPageTitle>{t('title')}</AdminPageTitle>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3" /> {t('retry')}
          </Button>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="text-body text-muted-foreground">
              {toFriendlyOr(error, t('loadFailed'))}
            </div>
          </CardContent>
        </Card>
      </AdminPageContainer>
    )
  }

  const columns: Column<ParamOpRule>[] = [
    {
      key: 'c1',
      title: t('name'),
      render: (r) => <>{r.name}</>,
    },
    {
      key: 'c2',
      title: t('priority'),
      render: (r) => <>{r.priority}</>,
    },
    {
      key: 'c3',
      title: t('matchConditions'),
      render: (r) => (
        <>
          <Badge variant="outline">{matchLabel(r.matchConditions)}</Badge>
        </>
      ),
    },
    {
      key: 'c4',
      title: t('status'),
      render: (r) => (
        <>
          <Badge variant={r.enabled ? 'secondary' : 'destructive'}>
            {r.enabled ? t('enabled') : t('disabled')}
          </Badge>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('updatedAt'),
      render: (r) => <>{fmtTime(r.updatedAt ?? r.createdAt)}</>,
    },
    {
      key: 'c6',
      title: t('actions'),
      align: 'right',
      render: (r) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="default"
              className="px-3 text-label"
              onClick={() => openEdit(r)}
            >
              <Pencil className="h-3 w-3" /> {t('edit')}
            </Button>
            <Button
              variant="ghost"
              size="default"
              className="px-3 text-label"
              onClick={() => openDryRun(r)}
            >
              <Play className="h-3 w-3" /> {t('dryRun')}
            </Button>
            <RowDeleteButton
              size="icon-xs"
              onClick={() => {
                void confirm({
                  title: t('deleteConfirm', { name: r.name }),
                  variant: 'destructive',
                }).then((ok) => {
                  if (ok) deleteMut.mutate(r.id)
                })
              }}
              aria-label={t('delete')}
              iconClassName="h-3 w-3"
            />
          </div>
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageHeading
          title={t('title')}
          subtitle={t('subtitle')}
          subtitleClassName="text-body text-muted-foreground"
        />
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3" /> {t('refresh')}
          </Button>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-3 w-3" /> {t('new')}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('list')}</CardTitle>
          <CardDescription className="whitespace-nowrap">{t('listDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-line-container">
            <DataTable<ParamOpRule>
              columns={columns}
              data={rules ?? []}
              rowKey={(r, index) => String(r.id ?? index)}
              emptyState={<>{t('empty')}</>}
              rowClassName="hover:bg-muted/30"
            />
          </div>
        </CardContent>
      </Card>

      {/* 编辑/新建 Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
            <DialogDescription>{t('editDesc')}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-label">{t('nameLabel')}</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="GPT-4 temperature=0.2"
                  className="h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('priorityLabel')}</Label>
                <Input
                  type="number"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                  }
                  className="h-8"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-label">{t('modelLabel')}</Label>
                <Input
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  placeholder="gpt-4"
                  className="h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('channelIdLabel')}</Label>
                <Input
                  value={form.channelId}
                  onChange={(e) => setForm((f) => ({ ...f, channelId: e.target.value }))}
                  placeholder="channel id"
                  className="h-8"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('globalLabel')}</Label>
                <label className="flex h-8 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.global}
                    onChange={(e) => setForm((f) => ({ ...f, global: e.target.checked }))}
                    className="h-4 w-4"
                  />
                  <span className="text-label text-muted-foreground">{t('globalHint')}</span>
                </label>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t('enabledLabel')}</Label>
              <label className="flex h-8 items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                  className="h-4 w-4"
                />
                <span className="text-label text-muted-foreground">{t('enabledHint')}</span>
              </label>
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t.raw('opsLabel')}</Label>
              <Textarea
                value={form.opsText}
                onChange={(e) => setForm((f) => ({ ...f, opsText: e.target.value }))}
                rows={10}
                className="w-full rounded-md border border-line-container bg-background p-2 font-mono text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                placeholder='[{"op":"set","path":"temperature","value":0.2}]'
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setEditOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              onClick={() => saveMut.mutate()}
              disabled={saveMut.isPending || !form.name.trim()}
            >
              {saveMut.isPending ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* dry-run 预览 Dialog */}
      <Dialog open={dryRunOpen} onOpenChange={setDryRunOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t('dryRunTitle', { name: dryRunRule?.name ?? '' })}</DialogTitle>
            <DialogDescription>{t('dryRunDesc')}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-3 py-2">
            <div className="space-y-1">
              <Label className="text-label">{t('dryRunInput')}</Label>
              <Textarea
                value={sampleBody}
                onChange={(e) => setSampleBody(e.target.value)}
                rows={8}
                className="w-full rounded-md border border-line-container bg-background p-2 font-mono text-label focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
            <Button size="sm" onClick={() => dryRunMut.mutate()} disabled={dryRunMut.isPending}>
              {dryRunMut.isPending ? (
                <Loading iconOnly size="md" className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              {t('dryRunRun')}
            </Button>
            {dryRunResult && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-label">{t('dryRunOriginal')}</Label>
                  <pre className="max-h-64 overflow-auto rounded-md border border-line-container bg-muted/30 p-2 text-label">
                    {JSON.stringify(dryRunResult.originalBody, null, 2)}
                  </pre>
                </div>
                <div className="space-y-1">
                  <Label className="text-label">
                    {dryRunResult.modified ? t('dryRunModified') : t('dryRunNoChange')}
                  </Label>
                  <pre className="max-h-64 overflow-auto rounded-md border border-line-container bg-muted/30 p-2 text-label">
                    {JSON.stringify(dryRunResult.modifiedBody, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setDryRunOpen(false)}>
              {t('close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
