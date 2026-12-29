// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassCompactAuto } from '@/lib/form-styles'

import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  KeyRound,
  Label,
  Loading,
  Plus,
  Power,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { PasswordInput } from '@/components/ui/password-input'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter } from '@/lib/date-format'

const PAGE_SIZE = 20

interface KeyRow {
  id: number
  providerCode: string
  name: string
  keyPrefix: string
  priority: number
  weight: number
  isEnabled: boolean
  healthStatus: string | null
  healthCheckedAt: string | null
  balanceCents: number | null
  remark: string | null
  updatedAt: string
}
interface ListData {
  list: KeyRow[]
  total: number
  page: number
  pageSize: number
}

const HEALTH_CLASS: Record<string, string> = {
  healthy: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  degraded: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  down: 'bg-red-500/10 text-red-600 dark:text-red-400',
}

const EMPTY_FORM = {
  providerCode: '',
  name: '',
  apiKey: '',
  priority: '0',
  weight: '1',
  isEnabled: true,
  remark: '',
}

export default function AdminRelayKeyPoolPage() {
  const locale = useLocale()
  const t = useTranslations('admin.relayKeyPool')
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [enabled, setEnabled] = React.useState<'all' | 'true' | 'false'>('all')
  const [addOpen, setAddOpen] = React.useState(false)
  const [form, setForm] = React.useState(EMPTY_FORM)

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search) p.set('search', search)
    if (provider) p.set('provider', provider)
    if (enabled !== 'all') p.set('enabled', enabled)
    return p.toString()
  }, [page, search, provider, enabled])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'key-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/key-pool?${qs}`)
      return unwrapApiResult(r)
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<KeyRow>[] = [
    {
      key: 'name',
      title: t('colName'),
      render: (k) => (
        <div>
          <div className="font-medium">{k.name}</div>
          {k.remark && <div className="text-label text-muted-foreground">{k.remark}</div>}
        </div>
      ),
    },
    {
      key: 'provider',
      title: t('colProvider'),
      render: (k) => <span className="text-label">{k.providerCode}</span>,
    },
    {
      key: 'keyPrefix',
      title: t('colKeyPrefix'),
      render: (k) => <span className="font-mono text-label">{k.keyPrefix}</span>,
    },
    {
      key: 'priority',
      title: t('colPriority'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.priority}</span>,
    },
    {
      key: 'weight',
      title: t('colWeight'),
      align: 'right',
      render: (k) => <span className="tabular-nums">{k.weight}</span>,
    },
    {
      key: 'isEnabled',
      title: t('colEnabled'),
      render: (k) => (
        <StatusPill
          className={`rounded-md px-2 py-0.5 text-label ${
            k.isEnabled
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {k.isEnabled ? t('enabledText') : t('disabledText')}
        </StatusPill>
      ),
    },
    {
      key: 'health',
      title: t('colHealth'),
      render: (k) => (
        <StatusPill
          className={`rounded-md px-2 py-0.5 text-label ${
            HEALTH_CLASS[k.healthStatus ?? 'unknown'] ?? 'bg-muted text-muted-foreground'
          }`}
        >
          {k.healthStatus ?? 'unknown'}
        </StatusPill>
      ),
    },
    {
      key: 'balance',
      title: t('colBalance'),
      align: 'right',
      render: (k) => (
        <span className="tabular-nums">
          {k.balanceCents !== null && k.balanceCents !== undefined
            ? (k.balanceCents / 100).toFixed(2)
            : '-'}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: t('colUpdated'),
      render: (k) => (
        <span className="text-label text-muted-foreground">
          {k.updatedAt ? fmt.format(new Date(k.updatedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      align: 'right',
      render: (k) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('healthCheck')}>
            <span className="inline-flex">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() =>
                  act.mutate({
                    url: `/api/admin/relay/key-pool/${k.id}/health`,
                    method: 'POST',
                  })
                }
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('toggleEnabled')}>
            <span className="inline-flex">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() =>
                  act.mutate({
                    url: `/api/admin/relay/key-pool/${k.id}/toggle`,
                    method: 'POST',
                  })
                }
              >
                <Power className="h-4 w-4" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('deleteTooltip')}>
            <span className="inline-flex">
              <RowDeleteButton
                size="sm"
                variant="ghost"
                disabled={act.isPending}
                onClick={() => {
                  void confirm({
                    title: t('deleteConfirm', { name: k.name }),
                    variant: 'destructive',
                  }).then((ok) => {
                    if (ok) {
                      act.mutate({
                        url: `/api/admin/relay/key-pool/${k.id}`,
                        method: 'DELETE',
                      })
                    }
                  })
                }}
                tone="default"
                iconClassName="h-4 w-4"
              />
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]
  const fmt = createDateFormatter(locale, 'shortDateTime')

  const act = useMutation({
    mutationFn: async (vars: { url: string; method: string }) => {
      const r = await fetchApi(vars.url, { method: vars.method })
      return unwrapApiResult(r)
    },
    onMutate: (vars) => {
      const action = vars.url.includes('/toggle')
        ? t('actionToggled')
        : vars.url.includes('/health')
          ? t('actionHealthChecked')
          : t('actionDeleted')
      return { action }
    },
    onSuccess: (_d, _v, ctx) => {
      toast.success(ctx?.action ?? t('actionSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'key-pool'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('actionFailed')),
  })

  const addMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi('/api/admin/relay/key-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('added'))
      setAddOpen(false)
      setForm(EMPTY_FORM)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'key-pool'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('addFailed')),
  })

  const submitAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.providerCode || !form.name || !form.apiKey) {
      toast.error(t('requiredFields'))
      return
    }
    addMutation.mutate({
      providerCode: form.providerCode,
      name: form.name,
      apiKey: form.apiKey,
      priority: Number(form.priority) || 0,
      weight: Number(form.weight) || 1,
      isEnabled: form.isEnabled,
      remark: form.remark || undefined,
    })
  }

  return (
    <AdminPageContainer>
      <div className="flex items-end justify-between">
        <AdminPageHeading
          icon={KeyRound}
          titleClassName="flex items-center gap-2"
          title={t('title')}
          subtitle={t('subtitle')}
        />
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('addKey')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="max-w-xs flex-1"
        />
        <Input
          value={provider}
          onChange={(e) => {
            setPage(1)
            setProvider(e.target.value)
          }}
          placeholder={t('providerPlaceholder')}
          className="h-8 w-36 text-label"
        />
        <Select
          value={enabled}
          onValueChange={(v) => {
            setPage(1)
            setEnabled(v as 'all' | 'true' | 'false')
          }}
        >
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('enabledAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('all')}</SelectItem>
            <SelectItem value="true">{t('enabledOnly')}</SelectItem>
            <SelectItem value="false">{t('disabledOnly')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(k) => k.id}
        loading={isLoading}
        loadingRows={8}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 新增 Key：按钮点了必须真能填能提交，不能只是一个设了 state 却没人渲染的假开关 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitAdd} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="key-provider">{t('providerLabel')}</Label>
              <Input
                id="key-provider"
                value={form.providerCode}
                onChange={(e) => setForm((f) => ({ ...f, providerCode: e.target.value }))}
                placeholder={t('providerPlaceholder')}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-name">{t('nameLabel')}</Label>
              <Input
                id="key-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t('namePlaceholder')}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-secret">{t('apiKeyLabel')}</Label>
              <PasswordInput
                id="key-secret"
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder="sk-..."
                autoComplete="new-password"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="key-priority">{t('priorityLabel')}</Label>
                <Input
                  id="key-priority"
                  type="number"
                  value={form.priority}
                  onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="key-weight">{t('weightLabel')}</Label>
                <Input
                  id="key-weight"
                  type="number"
                  min={1}
                  value={form.weight}
                  onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="key-enabled">{t('enabledLabel')}</Label>
              <Switch
                id="key-enabled"
                checked={form.isEnabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isEnabled: v }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="key-remark">{t('remarkLabel')}</Label>
              <Input
                id="key-remark"
                value={form.remark}
                onChange={(e) => setForm((f) => ({ ...f, remark: e.target.value }))}
                placeholder={t('remarkPlaceholder')}
              />
            </div>
            <DialogFooter className="pt-1">
              <Button type="button" variant="tertiary" size="sm" onClick={() => setAddOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" size="sm" disabled={addMutation.isPending}>
                {addMutation.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* useConfirm 的弹层必须挂到页面上，否则删除二次确认永远不出现 */}
      <ConfirmDialogRenderer />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
