// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import { unwrapApiResult } from '@/lib/api-result'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { fetchApi } from '@/lib/api'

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
  Loader2,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Plus,
} from '@ihui/ui-react'

import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { useConfirm } from '@/hooks/use-confirm'

import {
  PAGE_SIZE,
  selectClass,
  maskProxyDisplay,
  PROVIDER_OPTIONS,
  type ListEnvelope,
  type ProxyStatus,
  type ProxyPoolRow,
  type ModelCatalogRow,
  PROXY_STATUS_LABEL,
  PROXY_STATUS_CLASS,
  toProxyStatus,
  pickList,
  pickTotal,
} from './account-pool-shared'
import { createDateFormatter } from '@/lib/date-format'

export function ProxyPoolPanel() {
  const t = useTranslations('admin.proxyPoolPanel') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<'all' | ProxyStatus>('all')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({ proxyUrl: '', providerCode: '', boundAccountId: '' })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (status !== 'all') p.set('status', status)
    return p.toString()
  }, [page, status])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'proxy-pool', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ProxyPoolRow> | ProxyPoolRow[]>(
        `/api/admin/relay/proxy-pool?${qs}`,
      )
      return unwrapApiResult(r)
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(t('loadError', { msg: toFriendlyOr(error, t('unknownError')) }))
    }
  }, [isError, error])

  const rows = pickList(data)
  const total = pickTotal(data)
  const fmt = createDateFormatter(locale, 'shortDateTime')
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'proxy-pool'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ProxyPoolRow>('/api/admin/relay/proxy-pool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('proxyAdded'))
      setCreateOpen(false)
      setForm({ proxyUrl: '', providerCode: '', boundAccountId: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('addProxyFailed')),
  })

  const statusMut = useMutation({
    mutationFn: async (vars: { id: string; status: ProxyStatus }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: vars.status }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('proxyStatusUpdated'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('updateProxyStatusFailed')),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${id}`, { method: 'DELETE' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('proxyDeleted'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('deleteProxyFailed')),
  })

  const checkMut = useMutation({
    mutationFn: async (vars: { id: string; alive: boolean }) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/proxy-pool/${vars.id}/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alive: vars.alive }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.alive ? t('markedAlive') : t('markedDead'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('markFailed')),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const proxyUrl = form.proxyUrl.trim()
    if (!proxyUrl) {
      toast.error(t('proxyUrlRequired'))
      return
    }
    const body: Record<string, unknown> = { proxyUrl }
    if (form.providerCode) body.providerCode = form.providerCode
    const boundAccountId = form.boundAccountId.trim()
    if (boundAccountId) body.boundAccountId = boundAccountId
    createMut.mutate(body)
  }

  const proxyColumns: Column<ProxyPoolRow>[] = [
    {
      key: 'proxyUrl',
      title: t('colProxyUrl'),
      render: (p) => (
        <Tooltip content={p.proxyUrl ? maskProxyDisplay(p.proxyUrl) : undefined}>
          <span className="block max-w-[18rem] truncate font-mono text-label">
            {maskProxyDisplay(p.proxyUrl)}
          </span>
        </Tooltip>
      ),
    },
    {
      key: 'providerCode',
      title: t('colProvider'),
      render: (p) => <span className="text-label">{p.providerCode ?? '-'}</span>,
    },
    {
      key: 'boundAccountId',
      title: t('colBoundAccount'),
      render: (p) => (
        <Tooltip content={p.boundAccountId ?? undefined}>
          <span className="block max-w-[12rem] truncate font-mono text-label">
            {p.boundAccountId ?? '-'}
          </span>
        </Tooltip>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (p) => {
        const rowStatus = toProxyStatus(p.status)
        return (
          <Badge variant="outline" className={PROXY_STATUS_CLASS[rowStatus]}>
            {PROXY_STATUS_LABEL[rowStatus]}
          </Badge>
        )
      },
    },
    {
      key: 'failCount',
      title: t('colFailCount'),
      align: 'right',
      render: (p) => <span className="tabular-nums">{p.failCount ?? 0}</span>,
    },
    {
      key: 'lastPickedAt',
      title: t('colLastPicked'),
      render: (p) => (
        <span className="text-label text-muted-foreground">
          {p.lastPickedAt ? fmt.format(new Date(p.lastPickedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'lastCheckedAt',
      title: t('colLastChecked'),
      render: (p) => (
        <span className="text-label text-muted-foreground">
          {p.lastCheckedAt ? fmt.format(new Date(p.lastCheckedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: t('colActions'),
      align: 'right',
      render: (p) => {
        const rowStatus = toProxyStatus(p.status)
        return (
          <div className="flex flex-wrap items-center justify-end gap-1">
            <Select
              value={rowStatus}
              onValueChange={(v) => statusMut.mutate({ id: p.id, status: v as ProxyStatus })}
            >
              <SelectTrigger className={selectClass} aria-label={t('changeStatusAria')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">{t('statusActive')}</SelectItem>
                <SelectItem value="dead">{t('statusDead')}</SelectItem>
                <SelectItem value="exhausted">{t('statusExhausted')}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="xs"
              variant="ghost"
              className="px-2 text-label"
              disabled={checkMut.isPending}
              onClick={() => checkMut.mutate({ id: p.id, alive: true })}
            >
              {t('markAliveBtn')}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              className="px-2 text-label"
              disabled={checkMut.isPending}
              onClick={() => checkMut.mutate({ id: p.id, alive: false })}
            >
              {t('markDeadBtn')}
            </Button>
            <Tooltip content={t('deleteProxy')}>
              <span className="inline-flex">
                <RowDeleteButton
                  size="sm"
                  variant="ghost"
                  disabled={deleteMut.isPending}
                  onClick={() => {
                    void confirm({
                      title: t('deleteProxyTitle', { name: p.proxyUrl ?? p.id }),
                      variant: 'destructive',
                    }).then((ok) => {
                      if (ok) deleteMut.mutate(p.id)
                    })
                  }}
                  tone="default"
                  iconClassName="h-4 w-4"
                />
              </span>
            </Tooltip>
          </div>
        )
      },
    },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | ProxyStatus)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('proxyStatusAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allStatuses')}</SelectItem>
            <SelectItem value="active">{t('statusActive')}</SelectItem>
            <SelectItem value="dead">{t('statusDead')}</SelectItem>
            <SelectItem value="exhausted">{t('statusExhausted')}</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('addProxy')}
        </Button>
      </div>

      <DataTable<ProxyPoolRow>
        columns={proxyColumns}
        data={rows}
        rowKey={(p) => p.id}
        loading={isLoading}
        errorState={isError ? t('loadFailed', { msg: toFriendlyOr(error, t('unknownError')) }) : undefined}
        emptyState={t('empty')}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={(p) => setPage(p)}
      />

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('addProxy')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="p-url">{t('colProxyUrl')}</Label>
              <Input
                id="p-url"
                value={form.proxyUrl}
                onChange={(e) => setForm({ ...form, proxyUrl: e.target.value })}
                placeholder="http://127.0.0.1:7890"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-provider">{t('providerOptional')}</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => setForm({ ...form, providerCode: v === 'none' ? '' : v })}
              >
                <SelectTrigger id="p-provider" aria-label={t('providerAria')}>
                  <SelectValue placeholder={t('anyProvider')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('anyProvider')}</SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="p-bound">{t('boundAccountOptional')}</Label>
              <Input
                id="p-bound"
                value={form.boundAccountId}
                onChange={(e) => setForm({ ...form, boundAccountId: e.target.value })}
                placeholder={t('boundAccountPlaceholder')}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setCreateOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}

export function ModelCatalogPanel() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [provider, setProvider] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const [form, setForm] = React.useState({
    providerCode: '',
    alias: '',
    upstreamModel: '',
    displayName: '',
  })

  const qs = React.useMemo(() => {
    const p = new URLSearchParams()
    if (provider) p.set('provider', provider)
    return p.toString()
  }, [provider])

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'relay', 'model-catalog', qs],
    queryFn: async () => {
      const r = await fetchApi<ListEnvelope<ModelCatalogRow> | ModelCatalogRow[]>(
        `/api/admin/relay/model-catalog${qs ? `?${qs}` : ''}`,
      )
      return unwrapApiResult(r)
    },
  })

  React.useEffect(() => {
    if (isError && error) {
      toast.error(`模型目录加载失败:${toFriendlyOr(error, '未知错误')}`)
    }
  }, [isError, error])

  const rows = pickList(data)
  const fmt = createDateFormatter(locale, 'shortDateTime')
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'model-catalog'] })

  const createMut = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const r = await fetchApi<ModelCatalogRow>('/api/admin/relay/model-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('已新增模型别名')
      setCreateOpen(false)
      setForm({ providerCode: '', alias: '', upstreamModel: '', displayName: '' })
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '新增模型别名失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await fetchApi<unknown>(`/api/admin/relay/model-catalog/${id}`, {
        method: 'DELETE',
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success('已删除模型别名')
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || '删除模型别名失败'),
  })

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.providerCode) {
      toast.error('请选择平台')
      return
    }
    const alias = form.alias.trim()
    const upstreamModel = form.upstreamModel.trim()
    if (!alias || !upstreamModel) {
      toast.error('别名与上游模型必填')
      return
    }
    const body: Record<string, unknown> = {
      providerCode: form.providerCode,
      alias,
      upstreamModel,
    }
    const displayName = form.displayName.trim()
    if (displayName) body.displayName = displayName
    createMut.mutate(body)
  }

  const catalogColumns: Column<ModelCatalogRow>[] = [
    {
      key: 'providerCode',
      title: '平台',
      render: (m) => <span className="text-label">{m.providerCode ?? '-'}</span>,
    },
    {
      key: 'alias',
      title: '别名',
      render: (m) => (
        <Tooltip content={m.alias ?? undefined}>
          <span className="block max-w-[14rem] truncate font-mono text-label">
            {m.alias ?? '-'}
          </span>
        </Tooltip>
      ),
    },
    {
      key: 'upstreamModel',
      title: '上游模型',
      render: (m) => (
        <Tooltip content={m.upstreamModel ?? undefined}>
          <span className="block max-w-[16rem] truncate font-mono text-label">
            {m.upstreamModel ?? '-'}
          </span>
        </Tooltip>
      ),
    },
    {
      key: 'displayName',
      title: '显示名',
      render: (m) => (
        <Tooltip content={m.displayName ?? undefined}>
          <span className="block max-w-[14rem] truncate text-label">{m.displayName ?? '-'}</span>
        </Tooltip>
      ),
    },
    {
      key: 'enabled',
      title: '启用',
      render: (m) => (
        <Badge
          variant="outline"
          className={
            m.enabled === false
              ? 'border-transparent bg-muted text-muted-foreground'
              : 'border-transparent bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          }
        >
          {m.enabled === false ? '已停用' : '已启用'}
        </Badge>
      ),
    },
    {
      key: 'createdAt',
      title: '创建时间',
      render: (m) => (
        <span className="text-label text-muted-foreground">
          {m.createdAt ? fmt.format(new Date(m.createdAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (m) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content="删除别名">
            <span className="inline-flex">
              <RowDeleteButton
                size="sm"
                variant="ghost"
                disabled={deleteMut.isPending}
                onClick={() => {
                  void confirm({
                    title: `删除别名 "${m.alias ?? m.id}"?`,
                    variant: 'destructive',
                  }).then((ok) => {
                    if (ok) deleteMut.mutate(m.id)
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

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={provider || 'all'} onValueChange={(v) => setProvider(v === 'all' ? '' : v)}>
          <SelectTrigger className={selectClass} aria-label="平台">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部平台</SelectItem>
            {PROVIDER_OPTIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          新增别名
        </Button>
      </div>

      <DataTable<ModelCatalogRow>
        columns={catalogColumns}
        data={rows}
        rowKey={(m) => m.id}
        loading={isLoading}
        errorState={isError ? `加载失败:${toFriendlyOr(error, '未知错误')}` : undefined}
        emptyState="暂无模型别名"
      />

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <DialogContent>
          <form onSubmit={submitCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>新增模型别名</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label>平台</Label>
              <Select
                value={form.providerCode || 'none'}
                onValueChange={(v) => v !== 'none' && setForm({ ...form, providerCode: v })}
              >
                <SelectTrigger aria-label="模型平台">
                  <SelectValue placeholder="选择平台" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    选择平台
                  </SelectItem>
                  {PROVIDER_OPTIONS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="m-alias">对外别名</Label>
                <Input
                  id="m-alias"
                  value={form.alias}
                  onChange={(e) => setForm({ ...form, alias: e.target.value })}
                  placeholder="如 kimi-k2"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="m-upstream">上游模型</Label>
                <Input
                  id="m-upstream"
                  value={form.upstreamModel}
                  onChange={(e) => setForm({ ...form, upstreamModel: e.target.value })}
                  placeholder="如 kimi-k2-0905-preview"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="m-display">显示名(可选)</Label>
              <Input
                id="m-display"
                value={form.displayName}
                onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                placeholder="管理面/目录回显名称"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setCreateOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                {createMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                保存
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialogRenderer />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠