// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 上游错误透传规则管理页(2026-09-17 立,PROJECT_PLAN 4-3 条目 53 缺失的管理端补齐)。
 *
 * 背景:53 交付时后端 5 端点 + v1-public 两处接入已落地,但前端零消费,运营无法自助配置
 * 上游状态码 → 下游状态码/文案的映射规则(此前只能改库或改代码)。
 *
 * 数据源 /api/admin/relay/error-rules*(列表/新建/更新/删除 + coverage 覆盖度)。
 * 规则命中口径:上游返回 upstreamStatus(可叠加 keyword 子串)时,改写为 downstreamStatus +
 * messageTemplate;priority 高者先命中;exposeUpstreamMessage 决定是否把上游原文透给调用方。
 */
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { makeOpenFormHandler, openEditFormDialog } from '@/lib/form-dialog'
import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { AlertTriangle, Loader2, Plus, ShieldAlert } from 'lucide-react'

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { TruncatedText, AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { useConfirm } from '@/hooks/use-confirm'
import { finishMutationSave } from '@/lib/mutation-feedback'

interface ErrorRule {
  id: string
  upstreamStatus: number
  keyword: string | null
  downstreamStatus: number
  messageTemplate: string
  exposeUpstreamMessage: boolean
  priority: number
  enabled: boolean
  remark: string | null
}

interface CoverageGroup {
  upstreamStatus: number
  count: number
}

const baseForm = {
  upstreamStatus: '429',
  keyword: '',
  downstreamStatus: '429',
  messageTemplate: '',
  exposeUpstreamMessage: false,
  priority: 0,
  enabled: true,
  remark: '',
}

export default function ErrorRulesPage() {
  const t = useTranslations('admin.errorRulesPage')
  const emptyForm = React.useMemo(
    () => ({ ...baseForm, messageTemplate: t('defaultMessage') }),
    [t],
  )
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ErrorRule | null>(null)
  const [form, setForm] = React.useState(emptyForm)

  const rulesQ = useQuery({
    queryKey: ['admin', 'relay', 'error-rules'],
    queryFn: async () => {
      const r = await fetchApi<{ list: ErrorRule[]; total: number }>('/api/admin/relay/error-rules')
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })
  const coverageQ = useQuery({
    queryKey: ['admin', 'relay', 'error-rules', 'coverage'],
    queryFn: async () => {
      const r = await fetchApi<{ groups: CoverageGroup[] }>('/api/admin/relay/error-rules/coverage')
      if (!r.success) throw new Error(r.error)
      return r.data.groups
    },
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'error-rules'] })
  }

  const saveMut = useMutation({
    mutationFn: async () => {
      const upstream = Number(form.upstreamStatus)
      const downstream = Number(form.downstreamStatus)
      if (!Number.isInteger(upstream) || upstream < 100 || upstream > 599) {
        throw new Error(t('upstreamInvalid'))
      }
      if (!Number.isInteger(downstream) || downstream < 100 || downstream > 599) {
        throw new Error(t('downstreamInvalid'))
      }
      if (!form.messageTemplate.trim()) throw new Error(t('messageRequired'))
      const body = {
        upstreamStatus: upstream,
        keyword: form.keyword.trim() || null,
        downstreamStatus: downstream,
        messageTemplate: form.messageTemplate.trim(),
        exposeUpstreamMessage: form.exposeUpstreamMessage,
        priority: Number(form.priority) || 0,
        enabled: form.enabled,
        remark: form.remark.trim() || null,
      }
      const r = editing
        ? await fetchApi(`/api/admin/relay/error-rules/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await fetchApi('/api/admin/relay/error-rules', {
            method: 'POST',
            body: JSON.stringify(body),
          })
      return unwrapApiResult(r)
    },
    onSuccess: () =>
      finishMutationSave({
        invalidate,
        close: () => setDialogOpen(false),
        edited: Boolean(editing),
        toast,
        updatedText: t('updated'),
        createdText: t('created'),
      }),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi(`/api/admin/relay/error-rules/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      invalidate()
      toast.success(t('deleted'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const toggleMut = useMutation({
    mutationFn: async (p: { id: string; enabled: boolean }) => {
      const r = await fetchApi(`/api/admin/relay/error-rules/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: p.enabled }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const openCreate = makeOpenFormHandler({ setEditing, setForm, form: emptyForm, setOpen: setDialogOpen })
  const openEdit = (rule: ErrorRule) => {
    openEditFormDialog({
      item: rule,
      toForm: (rule) => ({
        upstreamStatus: String(rule.upstreamStatus),
        keyword: rule.keyword ?? '',
        downstreamStatus: String(rule.downstreamStatus),
        messageTemplate: rule.messageTemplate,
        exposeUpstreamMessage: rule.exposeUpstreamMessage,
        priority: rule.priority,
        enabled: rule.enabled,
        remark: rule.remark ?? '',
      }),
      setEditing,
      setForm,
      setOpen: setDialogOpen,
    })
  }

  const busy = saveMut.isPending || deleteMut.isPending || toggleMut.isPending
  const coverage = coverageQ.data ?? []

  const columns: Column<ErrorRule>[] = [
    {
      key: 'upstreamStatus',
      title: t('colUpstream'),
      render: (rule) => (
        <span className="flex items-center gap-1 tabular-nums">
          <AlertTriangle className="h-3 w-3 text-amber-600" aria-hidden />
          {rule.upstreamStatus}
        </span>
      ),
    },
    {
      key: 'keyword',
      title: t('colKeyword'),
      render: (rule) =>
        rule.keyword ? (
          <TruncatedText value={rule.keyword} />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'downstreamStatus',
      title: t('colDownstream'),
      render: (rule) => <span className="tabular-nums font-medium">{rule.downstreamStatus}</span>,
    },
    {
      key: 'messageTemplate',
      title: t('colMessage'),
      render: (rule) => <TruncatedText value={rule.messageTemplate} />,
    },
    {
      key: 'expose',
      title: t('colExpose'),
      render: (rule) => (rule.exposeUpstreamMessage ? t('yes') : t('no')),
    },
    {
      key: 'priority',
      title: t('colPriority'),
      render: (rule) => <span className="tabular-nums">{rule.priority}</span>,
    },
    {
      key: 'enabled',
      title: t('colEnabled'),
      render: (rule) => (
        <Switch
          checked={rule.enabled}
          onCheckedChange={(v) => toggleMut.mutate({ id: rule.id, enabled: v })}
          disabled={busy}
          aria-label={t('enableAria', { status: rule.upstreamStatus })}
        />
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      render: (rule) => (
        <div className="flex gap-1">
          <Button size="xs" variant="outline" onClick={() => openEdit(rule)}>
            <span>{t('edit')}</span>
          </Button>
          <RowDeleteButton
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => {
              void confirm({
                title: t('deleteTitle'),
                description: t('deleteDesc', { status: rule.upstreamStatus }),
                variant: 'destructive',
              }).then((ok) => {
                if (ok) deleteMut.mutate(rule.id)
              })
            }}
            tone="default"
            iconClassName="h-3 w-3"
            iconProps={{ 'aria-hidden': true }}
          />
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <AdminPageHeading
          icon={ShieldAlert}
          iconClassName="h-5 w-5"
          iconAriaHidden
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden />
          <span>{t('create')}</span>
        </Button>
      </div>

      {coverage.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg p-3">
          <span className="text-label text-muted-foreground">{t('coverageLabel')}</span>
          {coverage.map((g) => (
            <Badge key={g.upstreamStatus} variant="outline">
              {t('coverageItem', { status: g.upstreamStatus, count: g.count })}
            </Badge>
          ))}
        </div>
      )}

      <DataTable
        columns={columns}
        data={rulesQ.data ?? []}
        rowKey={(rule) => rule.id}
        loading={rulesQ.isLoading}
        loadingRows={6}
        emptyState={
          <span className="text-muted-foreground">{t('empty')}</span>
        }
      />
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="err-upstream">{t('upstreamLabel')}</Label>
                <Input
                  id="err-upstream"
                  inputMode="numeric"
                  value={form.upstreamStatus}
                  onChange={(e) => setForm((f) => ({ ...f, upstreamStatus: e.target.value }))}
                  placeholder="429"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="err-downstream">{t('downstreamLabel')}</Label>
                <Input
                  id="err-downstream"
                  inputMode="numeric"
                  value={form.downstreamStatus}
                  onChange={(e) => setForm((f) => ({ ...f, downstreamStatus: e.target.value }))}
                  placeholder="429"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="err-keyword">{t('keywordLabel')}</Label>
              <Input
                id="err-keyword"
                value={form.keyword}
                onChange={(e) => setForm((f) => ({ ...f, keyword: e.target.value }))}
                placeholder={t('keywordPlaceholder')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="err-message">{t('messageLabel')}</Label>
              <Input
                id="err-message"
                value={form.messageTemplate}
                onChange={(e) => setForm((f) => ({ ...f, messageTemplate: e.target.value }))}
                placeholder={t('defaultMessage')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="err-priority">{t('priorityLabel')}</Label>
                <Input
                  id="err-priority"
                  inputMode="numeric"
                  value={String(form.priority)}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="err-remark">{t('remarkLabel')}</Label>
                <Input
                  id="err-remark"
                  value={form.remark}
                  onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="err-expose">{t('exposeLabel')}</Label>
                <p className="text-label text-muted-foreground">
                  {t('exposeHint')}
                </p>
              </div>
              <Switch
                id="err-expose"
                checked={form.exposeUpstreamMessage}
                onCheckedChange={(v) => setForm((f) => ({ ...f, exposeUpstreamMessage: v }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="err-enabled">{t('enabledLabel')}</Label>
              <Switch
                id="err-enabled"
                checked={form.enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="tertiary"
              onClick={() => setDialogOpen(false)}
              disabled={saveMut.isPending}
            >
              <span>{t('cancel')}</span>
            </Button>
            <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
              {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              <span>{t('save')}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
      {rulesQ.isLoading && !dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/60">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
        </div>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠