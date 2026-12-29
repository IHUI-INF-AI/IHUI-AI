// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassCompactAuto } from '@/lib/form-styles'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { fetchApi } from '@/lib/api'
import {
  Activity,
  Button,
  CheckCircle2,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Loading,
  ScanLine,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  XCircle,
  Zap,
  Textarea,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { MagpieProvidersPanel } from '../insights/components/magpie-providers-panel'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { createDateFormatter } from '@/lib/date-format'

const PAGE_SIZE = 20

type DiscStatus = 'discovered' | 'pending' | 'approved' | 'rejected'

interface DiscoveryRow {
  id: number
  providerCode: string
  modelId: string
  modelName: string | null
  contextLength: number | null
  upstreamPrice: { input?: number; output?: number; currency?: string } | null
  capabilities: string[] | null
  description: string | null
  status: DiscStatus
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNote: string | null
  discoveredAt: string
}
interface ListData {
  list: DiscoveryRow[]
  total: number
  page: number
  pageSize: number
}

const STATUS_CLASS: Record<DiscStatus, string> = {
  discovered: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  rejected: 'bg-red-500/10 text-red-600 dark:text-red-400',
}
const STATUS_KEY: Record<DiscStatus, string> = {
  discovered: 'statusDiscovered',
  pending: 'statusPending',
  approved: 'statusApproved',
  rejected: 'statusRejected',
}

const EMPTY_SCAN = { providerCode: '', configId: '' }

export default function AdminRelayDiscoveryPage() {
  const locale = useLocale()
  const t = useTranslations('admin.relayDiscovery')
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [search, setSearch] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [status, setStatus] = React.useState<'all' | DiscStatus>('all')
  const [scanOpen, setScanOpen] = React.useState(false)
  const [scanForm, setScanForm] = React.useState(EMPTY_SCAN)
  const [rejectTarget, setRejectTarget] = React.useState<DiscoveryRow | null>(null)
  const [rejectNote, setRejectNote] = React.useState('')

  const qs = React.useMemo(() => {
    const p = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
    if (search) p.set('search', search)
    if (provider) p.set('provider', provider)
    if (status !== 'all') p.set('status', status)
    return p.toString()
  }, [page, search, provider, status])

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'discovery', qs],
    queryFn: async () => {
      const r = await fetchApi<ListData>(`/api/admin/relay/discovery/pending?${qs}`)
      return unwrapApiResult(r)
    },
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<DiscoveryRow>[] = [
    {
      key: 'model',
      title: t('colModel'),
      render: (d) => (
        <div>
          <div className="font-medium">{d.modelName ?? d.modelId}</div>
          <div className="text-label text-muted-foreground">{d.modelId}</div>
        </div>
      ),
    },
    {
      key: 'provider',
      title: t('colProvider'),
      render: (d) => <span className="text-label">{d.providerCode}</span>,
    },
    {
      key: 'context',
      title: t('colContext'),
      align: 'right',
      render: (d) => (
        <span className="tabular-nums">
          {d.contextLength ? (d.contextLength / 1000).toFixed(0) + 'K' : '-'}
        </span>
      ),
    },
    {
      key: 'capabilities',
      title: t('colCapabilities'),
      render: (d) => (
        <div className="flex flex-wrap gap-1">
          {(d.capabilities ?? []).slice(0, 3).map((c) => (
            <span
              key={c}
              className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground"
            >
              {c}
            </span>
          ))}
          {(d.capabilities?.length ?? 0) > 3 && (
            <span className="text-size-badge text-muted-foreground">
              +{d.capabilities!.length - 3}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (d) => (
        <StatusPill className={`    ${STATUS_CLASS[d.status]}`}>
          {t(STATUS_KEY[d.status])}
        </StatusPill>
      ),
    },
    {
      key: 'discoveredAt',
      title: t('colDiscoveredAt'),
      render: (d) => (
        <span className="text-label text-muted-foreground">
          {fmt.format(new Date(d.discoveredAt))}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('colActions'),
      align: 'right',
      render: (d) => (
        <div className="flex items-center justify-end gap-1">
          <Tooltip content={t('approveTooltip')}>
            <span className="inline-flex">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={
                  approveMutation.isPending || d.status === 'approved' || d.status === 'rejected'
                }
                onClick={() => approveMutation.mutate(d.id)}
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content={t('rejectTooltip')}>
            <span className="inline-flex">
              <Button
                size="icon-sm"
                variant="ghost"
                disabled={
                  rejectMutation.isPending || d.status === 'approved' || d.status === 'rejected'
                }
                onClick={() => {
                  setRejectTarget(d)
                  setRejectNote('')
                }}
              >
                <XCircle className="h-4 w-4 text-red-600" />
              </Button>
            </span>
          </Tooltip>
        </div>
      ),
    },
  ]
  const fmt = createDateFormatter(locale, 'shortDateTime')

  const scanMutation = useMutation({
    mutationFn: async (body: { providerCode: string; configId: number }) => {
      const r = await fetchApi('/api/admin/relay/discovery/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!r.success) throw new Error(r.error)
      return r.data as { scanned: number; newDiscovered: number }
    },
    onSuccess: (d) => {
      toast.success(t('scanDone', { scanned: d.scanned, newCount: d.newDiscovered }))
      setScanOpen(false)
      setScanForm(EMPTY_SCAN)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'discovery'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('scanFailed')),
  })

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetchApi(`/api/admin/relay/discovery/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('approvedToast'))
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'discovery'] })
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'models'] })
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'stats'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('approveFailed')),
  })

  const rejectMutation = useMutation({
    mutationFn: async (vars: { id: number; reviewNote: string }) => {
      const r = await fetchApi(`/api/admin/relay/discovery/${vars.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewNote: vars.reviewNote }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('rejectedToast'))
      setRejectTarget(null)
      setRejectNote('')
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'discovery'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('rejectFailed')),
  })

  const submitScan = (e: React.FormEvent) => {
    e.preventDefault()
    if (!scanForm.providerCode || !scanForm.configId) {
      toast.error(t('scanRequired'))
      return
    }
    scanMutation.mutate({
      providerCode: scanForm.providerCode,
      configId: Number(scanForm.configId),
    })
  }

  const submitReject = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectTarget || !rejectNote.trim()) {
      toast.error(t('rejectReasonRequired'))
      return
    }
    rejectMutation.mutate({ id: rejectTarget.id, reviewNote: rejectNote })
  }

  return (
    <AdminPageContainer>
      <div className="flex items-end justify-between">
        <AdminPageHeading
          icon={Activity}
          titleClassName="flex items-center gap-2"
          title={t('pageTitle')}
          subtitle={t('pageSubtitle')}
        />
        <Button onClick={() => setScanOpen(true)}>
          <ScanLine className="h-4 w-4" />
          {t('triggerScan')}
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
          value={status}
          onValueChange={(v) => {
            setPage(1)
            setStatus(v as 'all' | DiscStatus)
          }}
        >
          <SelectTrigger className={selectClassCompactAuto} aria-label={t('statusAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusAll')}</SelectItem>
            <SelectItem value="discovered">{t('statusDiscovered')}</SelectItem>
            <SelectItem value="pending">{t('statusPending')}</SelectItem>
            <SelectItem value="approved">{t('statusApproved')}</SelectItem>
            <SelectItem value="rejected">{t('statusRejected')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(d) => d.id}
        loading={isLoading}
        loadingRows={8}
        emptyState={<span className="text-muted-foreground">{t('empty')}</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      <Dialog open={scanOpen} onOpenChange={setScanOpen}>
        <DialogContent>
          <form onSubmit={submitScan} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                {t('scanTitle')}
              </DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="d-provider">{t('providerLabel')}</Label>
                <Input
                  id="d-provider"
                  value={scanForm.providerCode}
                  onChange={(e) => setScanForm({ ...scanForm, providerCode: e.target.value })}
                  placeholder="stepfun"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="d-config">{t('configLabel')}</Label>
                <Input
                  id="d-config"
                  type="number"
                  value={scanForm.configId}
                  onChange={(e) => setScanForm({ ...scanForm, configId: e.target.value })}
                  placeholder="1"
                  required
                />
              </div>
            </div>
            <p className="text-label text-muted-foreground">{t('scanHint')}</p>
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setScanOpen(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={scanMutation.isPending}>
                {scanMutation.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('startScan')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent>
          <form onSubmit={submitReject} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t('rejectTitle')}</DialogTitle>
            </DialogHeader>
            {rejectTarget && (
              <div className="rounded-md bg-muted/50 px-3 py-2 text-label text-muted-foreground">
                {rejectTarget.modelId} · {rejectTarget.providerCode}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="reject-note">{t('rejectReasonLabel')}</Label>
              <Textarea
                id="reject-note"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder={t('rejectPlaceholder')}
                rows={3}
                required
                className="w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="tertiary" onClick={() => setRejectTarget(null)}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={rejectMutation.isPending}>
                {rejectMutation.isPending && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('confirmReject')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
  <MagpieProvidersPanel />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
