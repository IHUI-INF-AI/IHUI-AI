// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { RefreshCw, Save, Settings2 } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import {
  Loading,
  Card,
  CardContent,
  Button,
  Input,
  Label,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { createNumberFormatter } from '@/lib/format'
import { parseNonNegativeNumberInput as parseLimitInput } from '@/lib/parse-number-input'

interface ChannelQuota {
  id: string
  name: string
  providerCode: string
  dailyCallLimit: number | null
  monthlyCallLimit: number | null
  dailyTokenLimit: number | null
  monthlyTokenLimit: number | null
  dailyUsedCalls: number
  monthlyUsedCalls: number
  dailyUsedTokens: number
  monthlyUsedTokens: number
}

type EditableField = 'dailyCallLimit' | 'monthlyCallLimit' | 'dailyTokenLimit' | 'monthlyTokenLimit'

const fmt = (n: number): string => createNumberFormatter().format(n)
const usageRate = (used: number, limit: number | null): number =>
  limit !== null && limit > 0 ? Math.min(100, (used / limit) * 100) : 0

export default function AdminChannelQuotaPage() {
  const t = useTranslations('admin.channelQuota')
  const qc = useQueryClient()
  const [rows, setRows] = React.useState<ChannelQuota[]>([])
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [batchOpen, setBatchOpen] = React.useState(false)
  const [batchForm, setBatchForm] = React.useState({
    dailyCallLimit: '',
    monthlyCallLimit: '',
    dailyTokenLimit: '',
    monthlyTokenLimit: '',
  })

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'relay', 'channel-quota'],
    queryFn: async () => {
      const r = await fetchApi<{ list: ChannelQuota[] }>('/api/admin/relay/channels')
      if (!r.success) throw new Error(r.error)
      return r.data.list
    },
  })

  React.useEffect(() => {
    if (data) setRows(data)
  }, [data])

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'relay', 'channel-quota'] })
  const saveMut = useMutation({
    mutationFn: async (ch: ChannelQuota) => {
      const r = await fetchApi(`/api/admin/relay/channels/${ch.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyCallLimit: ch.dailyCallLimit,
          monthlyCallLimit: ch.monthlyCallLimit,
          dailyTokenLimit: ch.dailyTokenLimit,
          monthlyTokenLimit: ch.monthlyTokenLimit,
        }),
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('quotaUpdated'))
      invalidate()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const updateField = (id: string, field: EditableField, value: string) => {
    const num = parseLimitInput(value)
    setRows((r) =>
      r.map((c) => {
        if (c.id !== id) return c
        if (field === 'dailyCallLimit') return { ...c, dailyCallLimit: num }
        if (field === 'monthlyCallLimit') return { ...c, monthlyCallLimit: num }
        if (field === 'dailyTokenLimit') return { ...c, dailyTokenLimit: num }
        return { ...c, monthlyTokenLimit: num }
      }),
    )
  }

  const toggleSelect = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const toggleAll = () => {
    if (selected.size === rows.length) setSelected(new Set())
    else setSelected(new Set(rows.map((r) => r.id)))
  }

  const applyBatch = () => {
    const patch: Partial<Record<EditableField, number | null>> = {}
    if (batchForm.dailyCallLimit !== '')
      patch.dailyCallLimit = parseLimitInput(batchForm.dailyCallLimit)
    if (batchForm.monthlyCallLimit !== '')
      patch.monthlyCallLimit = parseLimitInput(batchForm.monthlyCallLimit)
    if (batchForm.dailyTokenLimit !== '')
      patch.dailyTokenLimit = parseLimitInput(batchForm.dailyTokenLimit)
    if (batchForm.monthlyTokenLimit !== '')
      patch.monthlyTokenLimit = parseLimitInput(batchForm.monthlyTokenLimit)
    setRows((r) => r.map((c) => (selected.has(c.id) ? { ...c, ...patch } : c)))
    setBatchOpen(false)
    setBatchForm({
      dailyCallLimit: '',
      monthlyCallLimit: '',
      dailyTokenLimit: '',
      monthlyTokenLimit: '',
    })
    toast.success(t('batchApplied', { count: selected.size }))
  }

  if (isLoading) {
    return (
      <AdminPageContainer>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </AdminPageContainer>
    )
  }

  if (error) {
    return (
      <AdminPageContainer>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-heading font-semibold">{t('title')}</h1>
            <p className="text-body text-muted-foreground">{t('subtitle')}</p>
          </div>
        </div>
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
        />
      </AdminPageContainer>
    )
  }

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: (
        <Checkbox
          checked={rows.length > 0 && selected.size === rows.length}
          onCheckedChange={toggleAll}
          aria-label={t('selectAll')}
        />
      ),
      render: (c) => (
        <>
          <Checkbox
            checked={selected.has(c.id)}
            onCheckedChange={() => toggleSelect(c.id)}
            aria-label={t('selectChannel', { name: c.name })}
          />
        </>
      ),
    },
    {
      key: 'c2',
      title: t('colChannel'),
      render: (c) => (
        <>
          <div className="font-medium">{c.name}</div>
          <div className="text-label text-muted-foreground font-mono">{c.providerCode}</div>
        </>
      ),
    },
    {
      key: 'c3',
      title: t('colDailyCalls'),
      render: (c) => (
        <>
          <Input
            type="number"
            min={0}
            value={c.dailyCallLimit ?? ''}
            onChange={(e) => updateField(c.id, 'dailyCallLimit', e.target.value)}
            className="h-8 w-24"
            placeholder={t('unlimited')}
          />
        </>
      ),
    },
    {
      key: 'c4',
      title: t('colMonthlyCalls'),
      render: (c) => (
        <>
          <Input
            type="number"
            min={0}
            value={c.monthlyCallLimit ?? ''}
            onChange={(e) => updateField(c.id, 'monthlyCallLimit', e.target.value)}
            className="h-8 w-24"
            placeholder={t('unlimited')}
          />
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colDailyToken'),
      render: (c) => (
        <>
          <Input
            type="number"
            min={0}
            value={c.dailyTokenLimit ?? ''}
            onChange={(e) => updateField(c.id, 'dailyTokenLimit', e.target.value)}
            className="h-8 w-28"
            placeholder={t('unlimited')}
          />
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colMonthlyToken'),
      render: (c) => (
        <>
          <Input
            type="number"
            min={0}
            value={c.monthlyTokenLimit ?? ''}
            onChange={(e) => updateField(c.id, 'monthlyTokenLimit', e.target.value)}
            className="h-8 w-28"
            placeholder={t('unlimited')}
          />
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colDailyUsage'),
      render: (c) => {
        const dayCallRate = usageRate(c.dailyUsedCalls, c.dailyCallLimit)
        return (
          <>
            <div className="space-y-1">
              <div className="text-label tabular-nums">
                {fmt(c.dailyUsedCalls)}
                {c.dailyCallLimit !== null ? ' / ' + fmt(c.dailyCallLimit) : ''}
              </div>
              <div className="text-label tabular-nums text-muted-foreground">
                {fmt(c.dailyUsedTokens)} tok
                {c.dailyTokenLimit !== null ? ' / ' + fmt(c.dailyTokenLimit) : ''}
              </div>
              <div className="h-2 w-20 rounded-xs bg-primary/20">
                <div className="h-2 rounded-xs bg-primary" style={{ width: dayCallRate + '%' }} />
              </div>
            </div>
          </>
        )
      },
    },
    {
      key: 'c8',
      title: t('colMonthlyUsage'),
      render: (c) => {
        const monCallRate = usageRate(c.monthlyUsedCalls, c.monthlyCallLimit)
        return (
          <>
            <div className="space-y-1">
              <div className="text-label tabular-nums">
                {fmt(c.monthlyUsedCalls)}
                {c.monthlyCallLimit !== null ? ' / ' + fmt(c.monthlyCallLimit) : ''}
              </div>
              <div className="text-label tabular-nums text-muted-foreground">
                {fmt(c.monthlyUsedTokens)} tok
                {c.monthlyTokenLimit !== null ? ' / ' + fmt(c.monthlyTokenLimit) : ''}
              </div>
              <div className="h-2 w-20 rounded-xs bg-primary/20">
                <div className="h-2 rounded-xs bg-primary" style={{ width: monCallRate + '%' }} />
              </div>
            </div>
          </>
        )
      },
    },
    {
      key: 'c9',
      title: t('colActions'),
      align: 'right',
      render: (c) => (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={saveMut.isPending}
            onClick={() => saveMut.mutate(c)}
          >
            {saveMut.isPending ? (
              <Loading iconOnly size="md" className="h-3 w-3" />
            ) : (
              <Save className="h-3 w-3" />
            )}
            {t('save')}
          </Button>
        </>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-heading font-semibold">{t('title')}</h1>
          <p className="text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <Button size="sm" variant="outline" onClick={() => setBatchOpen(true)}>
              <Settings2 className="h-3 w-3" /> {t('batchSet', { count: selected.size })}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-3 w-3" /> {t('refresh')}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <DataTable<(typeof rows)[number]>
              columns={columns}
              data={rows}
              rowKey={(c, index) => String(c.id ?? index)}
              emptyState={<>{t('noChannels')}</>}
              rowClassName="hover:bg-muted/30"
            />
          </div>
        </CardContent>
      </Card>
      <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('batchTitle')}</DialogTitle>
            <DialogDescription>{t('batchDesc', { count: selected.size })}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="b-dc">{t('batchDailyCall')}</Label>
              <Input
                id="b-dc"
                type="number"
                min={0}
                value={batchForm.dailyCallLimit}
                onChange={(e) => setBatchForm({ ...batchForm, dailyCallLimit: e.target.value })}
                placeholder={t('leaveBlank')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b-mc">{t('batchMonthlyCall')}</Label>
              <Input
                id="b-mc"
                type="number"
                min={0}
                value={batchForm.monthlyCallLimit}
                onChange={(e) => setBatchForm({ ...batchForm, monthlyCallLimit: e.target.value })}
                placeholder={t('leaveBlank')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b-dt">{t('batchDailyToken')}</Label>
              <Input
                id="b-dt"
                type="number"
                min={0}
                value={batchForm.dailyTokenLimit}
                onChange={(e) => setBatchForm({ ...batchForm, dailyTokenLimit: e.target.value })}
                placeholder={t('leaveBlank')}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="b-mt">{t('batchMonthlyToken')}</Label>
              <Input
                id="b-mt"
                type="number"
                min={0}
                value={batchForm.monthlyTokenLimit}
                onChange={(e) => setBatchForm({ ...batchForm, monthlyTokenLimit: e.target.value })}
                placeholder={t('leaveBlank')}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setBatchOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={applyBatch}>{t('applySelected')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠