// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { InlineEmpty as Empty } from '@/components/common/InlineEmpty'
import { SectionCard } from '@/components/common/section-card'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, RefreshCw, CheckCircle2 } from 'lucide-react'

import { Button, NativeSelect, Input } from '@ihui/ui-react'
import {
  api,
  rowsOf,
  FIN_RESOURCE,
  fetchAllFinClients,
  type FinClient,
  type FinLedger,
  type FinVoucher,
  type FinFilingTask,
} from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

export const field =
  'rounded-md border border-line-container bg-background px-2 py-1 text-sm focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus'

export const Card = SectionCard

export { Empty }

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'posted' || status === 'accepted' || status === 'matched'
      ? 'bg-success/10 text-success'
      : status === 'draft' || status === 'pending' || status === 'ignored'
        ? 'bg-muted text-muted-foreground'
        : status === 'failed' || status === 'voided'
          ? 'bg-destructive/10 text-destructive'
          : 'bg-warning/10 text-warning'
  return (
    <span className={`inline-flex rounded-md px-1.5 py-0.5 text-size-caption font-medium ${tone}`}>
      {status}
    </span>
  )
}

/** 客户 + 账套:新客户上线第一步(建客户 → 建账套自动带 63 科目模板) */
export function ClientsTab() {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [name, setName] = React.useState('')
  const [taxNo, setTaxNo] = React.useState('')
  const [taxpayerType, setTaxpayerType] = React.useState<'small' | 'general'>('small')

  const clientsQ = useQuery({
    queryKey: ['fin', 'clients'],
    queryFn: () => fetchAllFinClients(),
  })
  const ledgersQ = useQuery({
    queryKey: ['fin', 'ledgers'],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers?limit=50`),
  })
  const clients = rowsOf<FinClient>(clientsQ.data)
  const ledgers = rowsOf<FinLedger>(ledgersQ.data)

  const createMut = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/clients`, {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), taxNo: taxNo.trim() || undefined, taxpayerType }),
      }),
    onSuccess: () => {
      toast.success(t('created'))
      setName('')
      setTaxNo('')
      qc.invalidateQueries({ queryKey: ['fin', 'clients'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const createLedgerMut = useMutation({
    mutationFn: (clientId: string) =>
      api(`${FIN_RESOURCE}/ledgers`, {
        method: 'POST',
        body: JSON.stringify({ clientId, name: t('defaultLedgerName') }),
      }),
    onSuccess: () => {
      toast.success(t('created'))
      qc.invalidateQueries({ queryKey: ['fin', 'ledgers'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const clientColumns: Column<FinClient>[] = [
    { key: 'name', title: t('name'), render: (c) => c.name },
    { key: 'taxNo', title: t('taxNo'), render: (c) => c.taxNo ?? '-' },
    {
      key: 'taxpayerType',
      title: t('taxpayerType'),
      render: (c) => (c.taxpayerType === 'general' ? t('general') : t('small')),
    },
    { key: 'status', title: t('status'), render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (c) => (
        <Button
          variant="bare"
          size="auto"
          className="text-size-caption text-brand-accent-deep underline disabled:opacity-50"
          disabled={createLedgerMut.isPending}
          onClick={() => createLedgerMut.mutate(c.id)}
        >
          {t('createLedger')}
        </Button>
      ),
    },
  ]

  const ledgerColumns: Column<FinLedger>[] = [
    { key: 'name', title: t('ledgerName'), render: (l) => l.name },
    { key: 'currentPeriod', title: t('currentPeriod'), render: (l) => l.currentPeriod },
    {
      key: 'reviewRequired',
      title: t('reviewRequired'),
      render: (l) => (l.reviewRequired ? t('yes') : t('no')),
    },
    { key: 'status', title: t('status'), render: (l) => <StatusBadge status={l.status} /> },
  ]

  return (
    <div className="space-y-3">
      <Card title={t('clientsTitle')}>
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            className={`${field} h-auto w-auto`}
            placeholder={t('taxNo')}
            value={taxNo}
            onChange={(e) => setTaxNo(e.target.value)}
          />
          <NativeSelect
            className={field}
            value={taxpayerType}
            onChange={(e) => setTaxpayerType(e.target.value === 'general' ? 'general' : 'small')}
          >
            <option value="small">{t('small')}</option>
            <option value="general">{t('general')}</option>
          </NativeSelect>
          <Button
            size="sm"
            disabled={!name.trim() || createMut.isPending}
            onClick={() => createMut.mutate()}
          >
            <Plus className="h-3.5 w-3.5" />
            {t('create')}
          </Button>
        </div>
        <DataTable<FinClient>
          columns={clientColumns}
          data={clients}
          rowKey={(c) => c.id}
          loading={clientsQ.isLoading}
          emptyState={<Empty text={t('noClients')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>

      <Card title={t('ledgersTitle')}>
        <DataTable<FinLedger>
          columns={ledgerColumns}
          data={ledgers}
          rowKey={(l) => l.id}
          loading={ledgersQ.isLoading}
          emptyState={<Empty text={t('noLedgers')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>
    </div>
  )
}

/** 凭证与复核:复核需要的账套在列表里直接看复核队列 */
export function VouchersTab({
  ledgers,
  initialLedgerId,
}: {
  ledgers: FinLedger[]
  initialLedgerId?: string
}) {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [ledgerId, setLedgerId] = React.useState(initialLedgerId ?? '')

  const vouchersQ = useQuery({
    queryKey: ['fin', 'vouchers', ledgerId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/vouchers?limit=50`),
    enabled: !!ledgerId,
  })
  const queueQ = useQuery({
    queryKey: ['fin', 'review-queue', ledgerId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/review-queue`),
    enabled: !!ledgerId,
  })
  const vouchers = rowsOf<FinVoucher>(vouchersQ.data)
  const queue = rowsOf<FinVoucher>(queueQ.data)

  const act = useMutation({
    mutationFn: (p: {
      id: string
      kind: 'post' | 'submit' | 'approve' | 'reject'
      reason?: string
    }) => {
      const path =
        p.kind === 'post' ? `/vouchers/${p.id}/post` : `/vouchers/${p.id}/${p.kind}-review`
      return api(`${FIN_RESOURCE}${path}`, {
        method: 'POST',
        body: JSON.stringify(
          p.kind === 'reject' ? { comment: p.reason ?? t('defaultReject') } : {},
        ),
      })
    },
    onSuccess: () => {
      toast.success(t('actionDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'vouchers', ledgerId] })
      qc.invalidateQueries({ queryKey: ['fin', 'review-queue', ledgerId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const voucherColumns: Column<FinVoucher>[] = [
    {
      key: 'voucherNo',
      title: t('voucherNo'),
      render: (v) => <span className="font-mono">{v.voucherNo}</span>,
    },
    { key: 'voucherDate', title: t('vDate'), render: (v) => v.voucherDate },
    { key: 'summary', title: t('vSummary'), render: (v) => v.summary ?? '-' },
    {
      key: 'totalDebit',
      title: t('debit'),
      align: 'right',
      render: (v) => <span className="tabular-nums">{v.totalDebit}</span>,
    },
    {
      key: 'totalCredit',
      title: t('credit'),
      align: 'right',
      render: (v) => <span className="tabular-nums">{v.totalCredit}</span>,
    },
    { key: 'status', title: t('status'), render: (v) => <StatusBadge status={v.status} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (v) => (
        <div className="flex items-center gap-2">
          {v.status === 'draft' && (
            <>
              <Button
                variant="bare"
                size="auto"
                className="text-size-caption underline"
                onClick={() => act.mutate({ id: v.id, kind: 'submit' })}
              >
                {t('submitReview')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className="text-size-caption underline"
                onClick={() => act.mutate({ id: v.id, kind: 'post' })}
              >
                {t('post')}
              </Button>
            </>
          )}
          {v.status === 'posted' && (
            <span className="inline-flex items-center gap-1 text-size-caption text-success">
              <CheckCircle2 className="h-3 w-3" />
              {t('posted')}
            </span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={field}
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
        >
          <option value="">{t('selectLedger')}</option>
          {ledgers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}({l.currentPeriod})
            </option>
          ))}
        </NativeSelect>
        <Button
          size="sm"
          variant="outline"
          disabled={!ledgerId}
          onClick={() => vouchersQ.refetch()}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('refresh')}
        </Button>
      </div>

      {!ledgerId ? (
        <Empty text={t('needLedger')} />
      ) : (
        <>
          <Card title={t('reviewQueueTitle')}>
            {queue.length === 0 ? (
              <Empty text={t('noReviewQueue')} />
            ) : (
              <ul className="space-y-1">
                {queue.map((v) => (
                  <li
                    key={v.id}
                    className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label"
                  >
                    <span className="font-mono">{v.voucherNo}</span>
                    <span>{v.summary ?? '-'}</span>
                    <span className="text-muted-foreground">
                      {t('debit')} {v.totalDebit} / {t('credit')} {v.totalCredit}
                    </span>
                    <Button
                      variant="bare"
                      size="auto"
                      className="text-size-caption text-success underline"
                      onClick={() => act.mutate({ id: v.id, kind: 'approve' })}
                    >
                      {t('approve')}
                    </Button>
                    <Button
                      variant="bare"
                      size="auto"
                      className="text-size-caption text-destructive underline"
                      onClick={() => act.mutate({ id: v.id, kind: 'reject' })}
                    >
                      {t('reject')}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('vouchersTitle')}>
            <DataTable<FinVoucher>
              columns={voucherColumns}
              data={vouchers}
              rowKey={(v) => v.id}
              loading={vouchersQ.isLoading}
              emptyState={<Empty text={t('noVouchers')} />}
              rowClassName="even:bg-muted/30"
            />
          </Card>
        </>
      )}
    </div>
  )
}

interface BalanceSheet {
  period: string
  assets: Array<{ label: string; amount: string }>
  liabilities: Array<{ label: string; amount: string }>
  equity: Array<{ label: string; amount: string }>
  totalAssets: string
  totalLiabilities: string
  totalEquity: string
  equationDelta: string
  balanced: boolean
}

interface IncomeStatement {
  period: string
  current: {
    revenue: { label: string; amount: string }
    netProfit: string
    totalProfit: string
    operatingProfit: string
  }
  ytd: { netProfit: string }
}

/** 报表与结账:试算平衡 + 资产负债表 + 利润表 + 期末结账 */
export function ReportsTab({
  ledgers,
  initialLedgerId,
  initialPeriod,
}: {
  ledgers: FinLedger[]
  initialLedgerId?: string
  initialPeriod?: string
}) {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [ledgerId, setLedgerId] = React.useState(initialLedgerId ?? '')
  const ledger = ledgers.find((l) => l.id === ledgerId)
  const [period, setPeriod] = React.useState(initialPeriod ?? '')
  const effectivePeriod = period || ledger?.currentPeriod || ''
  const [confirmAction, setConfirmAction] = React.useState<'close' | 'reopen' | null>(null)

  React.useEffect(() => {
    setConfirmAction(null)
  }, [ledgerId, effectivePeriod])

  const tbQ = useQuery({
    queryKey: ['fin', 'tb', ledgerId, effectivePeriod],
    queryFn: () =>
      api<{
        period: string
        rows: unknown[]
        totalDebit: string
        totalCredit: string
        balanced: boolean
      }>(`${FIN_RESOURCE}/ledgers/${ledgerId}/trial-balance?period=${effectivePeriod}`),
    enabled: !!ledgerId && !!effectivePeriod,
  })
  const bsQ = useQuery({
    queryKey: ['fin', 'bs', ledgerId, effectivePeriod],
    queryFn: () =>
      api<BalanceSheet>(
        `${FIN_RESOURCE}/ledgers/${ledgerId}/balance-sheet?period=${effectivePeriod}`,
      ),
    enabled: !!ledgerId && !!effectivePeriod,
  })
  const isQ = useQuery({
    queryKey: ['fin', 'is', ledgerId, effectivePeriod],
    queryFn: () =>
      api<IncomeStatement>(
        `${FIN_RESOURCE}/ledgers/${ledgerId}/income-statement?period=${effectivePeriod}`,
      ),
    enabled: !!ledgerId && !!effectivePeriod,
  })

  const closeMut = useMutation({
    mutationFn: (kind: 'close' | 'reopen') =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/${kind}`, {
        method: 'POST',
        body: JSON.stringify({ period: effectivePeriod }),
      }),
    onSuccess: () => {
      toast.success(t('actionDone'))
      setConfirmAction(null)
      setPeriod('')
      qc.invalidateQueries({ queryKey: ['fin'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={field}
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
        >
          <option value="">{t('selectLedger')}</option>
          {ledgers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </NativeSelect>
        <Input
          className={`${field} h-auto w-auto`}
          placeholder={t('periodPlaceholder')}
          value={effectivePeriod}
          onChange={(e) => setPeriod(e.target.value)}
          disabled={!ledgerId}
        />
        <Button
          size="sm"
          variant="outline"
          disabled={!ledgerId || !effectivePeriod}
          onClick={() => setConfirmAction('close')}
        >
          {t('closePeriod')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!ledgerId || !effectivePeriod}
          onClick={() => setConfirmAction('reopen')}
        >
          {t('reopenPeriod')}
        </Button>
      </div>

      {confirmAction && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warning/40 bg-warning/5 px-3 py-2 text-label">
          <span className="min-w-0 flex-1 leading-relaxed">
            {confirmAction === 'close'
              ? `确认对「${ledger?.name ?? ''}」的 ${effectivePeriod} 期间结账？系统会生成损益结转凭证并推进到下一期间。`
              : `确认反结账「${ledger?.name ?? ''}」的 ${effectivePeriod} 期间？反结账会退回当前期间，可能影响已生成的报表和申报数据，请谨慎操作。`}
          </span>
          <Button
            size="sm"
            disabled={closeMut.isPending}
            onClick={() => closeMut.mutate(confirmAction)}
          >
            {confirmAction === 'close' ? '确认结账' : '确认反结账'}
          </Button>
          <Button
            size="sm"
            variant="tertiary"
            disabled={closeMut.isPending}
            onClick={() => setConfirmAction(null)}
          >
            取消
          </Button>
        </div>
      )}

      {!ledgerId ? (
        <Empty text={t('needLedger')} />
      ) : (
        <>
          <Card title={t('trialBalanceTitle')}>
            {tbQ.data ? (
              <div className="font-[weight:inherit] flex flex-wrap gap-4 text-label">
                <span>
                  {t('debit')}: <b>{tbQ.data.totalDebit}</b>
                </span>
                <span>
                  {t('credit')}: <b>{tbQ.data.totalCredit}</b>
                </span>
                <span className={tbQ.data.balanced ? 'text-success' : 'text-destructive'}>
                  {tbQ.data.balanced ? t('balanced') : t('unbalanced')}
                </span>
                <span className="text-muted-foreground">
                  {t('rowCount')} {tbQ.data.rows?.length ?? 0}
                </span>
              </div>
            ) : (
              <Empty text={t('loading')} />
            )}
          </Card>

          <Card title={t('balanceSheetTitle')}>
            {bsQ.data ? (
              <div className="font-[weight:inherit] space-y-2 text-label">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  <div>
                    <p className="mb-1 text-size-caption text-muted-foreground">{t('assets')}</p>
                    {(bsQ.data.assets ?? []).map((r) => (
                      <div key={r.label} className="flex justify-between gap-4">
                        <span>{r.label}</span>
                        <b>{r.amount}</b>
                      </div>
                    ))}
                    <div className="mt-1 flex justify-between gap-4 pt-1">
                      <span>{t('totalAssets')}</span>
                      <b>{bsQ.data.totalAssets}</b>
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-size-caption text-muted-foreground">
                      {t('liabilities')}
                    </p>
                    {(bsQ.data.liabilities ?? []).map((r) => (
                      <div key={r.label} className="flex justify-between gap-4">
                        <span>{r.label}</span>
                        <b>{r.amount}</b>
                      </div>
                    ))}
                    <div className="mt-1 flex justify-between gap-4 pt-1">
                      <span>{t('totalLiabilities')}</span>
                      <b>{bsQ.data.totalLiabilities}</b>
                    </div>
                    <p className="mb-1 mt-3 text-size-caption text-muted-foreground">
                      {t('equity')}
                    </p>
                    {(bsQ.data.equity ?? []).map((r) => (
                      <div key={r.label} className="flex justify-between gap-4">
                        <span>{r.label}</span>
                        <b>{r.amount}</b>
                      </div>
                    ))}
                  </div>
                </div>
                <div className={bsQ.data.balanced ? 'text-success' : 'text-destructive'}>
                  {bsQ.data.balanced
                    ? t('balanced')
                    : `${t('unbalanced')} Δ=${bsQ.data.equationDelta}`}
                </div>
              </div>
            ) : (
              <Empty text={t('loading')} />
            )}
          </Card>

          <Card title={t('incomeStatementTitle')}>
            {isQ.data ? (
              <div className="font-[weight:inherit] flex flex-wrap gap-4 text-label">
                <span>
                  {isQ.data.current.revenue.label}: <b>{isQ.data.current.revenue.amount}</b>
                </span>
                <span>
                  {t('operatingProfit')}: <b>{isQ.data.current.operatingProfit}</b>
                </span>
                <span>
                  {t('totalProfit')}: <b>{isQ.data.current.totalProfit}</b>
                </span>
                <span>
                  {t('netProfit')}: <b>{isQ.data.current.netProfit}</b>
                </span>
                <span className="text-muted-foreground">
                  {t('ytdNetProfit')}: {isQ.data.ytd.netProfit}
                </span>
              </div>
            ) : (
              <Empty text={t('loading')} />
            )}
          </Card>
        </>
      )}
    </div>
  )
}

/** 申报日历:按到期日排;状态推进按钮直达下一态 */
export function TaxTab({
  clients,
  initialClientId,
}: {
  clients: FinClient[]
  initialClientId?: string
}) {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [clientId, setClientId] = React.useState(initialClientId ?? '')
  const [status, setStatus] = React.useState('')

  const tasksQ = useQuery({
    queryKey: ['fin', 'filing', clientId, status],
    queryFn: () => {
      const p = new URLSearchParams()
      if (clientId) p.set('clientId', clientId)
      if (status) p.set('status', status)
      p.set('limit', '80')
      return api<unknown>(`${FIN_RESOURCE}/filing-tasks?${p.toString()}`)
    },
  })
  const tasks = rowsOf<FinFilingTask>(tasksQ.data)

  const advanceMut = useMutation({
    mutationFn: (p: { id: string; status: string }) =>
      api(`${FIN_RESOURCE}/filing-tasks/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: p.status }),
      }),
    onSuccess: () => {
      toast.success(t('actionDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'filing'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const nextStatus: Record<string, string> = {
    pending: 'computed',
    computed: 'drafted',
    drafted: 'submitted',
    submitted: 'accepted',
  }

  const filingColumns: Column<FinFilingTask>[] = [
    { key: 'taxType', title: t('taxType'), render: (task) => task.taxType },
    { key: 'period', title: t('tPeriod'), render: (task) => task.period },
    {
      key: 'dueDate',
      title: t('dueDate'),
      render: (task) => <span className="tabular-nums">{task.dueDate}</span>,
    },
    { key: 'taxAmount', title: t('tAmount'), render: (task) => task.taxAmount ?? '-' },
    {
      key: 'status',
      title: t('status'),
      render: (task) => <StatusBadge status={task.status} />,
    },
    {
      key: 'actions',
      title: t('actions'),
      render: (task) =>
        nextStatus[task.status] ? (
          <Button
            variant="bare"
            size="auto"
            className="text-size-caption underline"
            onClick={() => advanceMut.mutate({ id: task.id, status: nextStatus[task.status]! })}
          >
            → {nextStatus[task.status]}
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={field}
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
        >
          <option value="">{t('allClients')}</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('allStatus')}</option>
          {['pending', 'computed', 'drafted', 'submitted', 'accepted', 'failed'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </NativeSelect>
        <Button size="sm" variant="outline" onClick={() => tasksQ.refetch()}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('refresh')}
        </Button>
      </div>

      <Card title={t('taxTitle')}>
        <DataTable<FinFilingTask>
          columns={filingColumns}
          data={tasks}
          rowKey={(task) => task.id}
          loading={tasksQ.isLoading}
          emptyState={<Empty text={t('noFiling')} />}
          rowClassName="even:bg-muted/30"
        />
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
