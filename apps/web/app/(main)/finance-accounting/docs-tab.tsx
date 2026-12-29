// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, RefreshCw, Save, FileUp, Link2 } from 'lucide-react'

import { Button, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { formatMoney } from '@ihui/shared/utils/format'
import { api, rowsOf, FIN_RESOURCE, type FinLedger } from './types'
import { Card, Empty, StatusBadge, field } from './tabs'
import { ReconCard } from './recon-card'
import { DataTable, type Column } from '@/components/data/DataTable'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
const MagicIcon = semanticIconComponent('aiMagic')

interface FinInvoice {
  id: string
  invoiceNo: string
  invoiceDate: string
  direction: string
  amountExclTax: string
  taxAmount: string
  totalAmount: string
  status: string
  checkPeriod: string | null
}

interface FinStatement {
  id: string
  txnDate: string
  direction: string
  amount: string
  summary: string | null
  counterparty: string | null
  matchStatus: string
}

interface FinBankAccount {
  id: string
  bankName: string
  accountNo: string
  accountName: string | null
  isDefault: boolean
}

/** 票据与对账(2026-11-23 补):发票台账 / 银行账户与流水 / 自动匹配。 */
export function DocsTab({
  ledgers,
  initialLedgerId,
}: {
  ledgers: FinLedger[]
  initialLedgerId?: string
}) {
  const t = useTranslations('finAccounting')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [ledgerId, setLedgerId] = React.useState(initialLedgerId ?? '')
  const ledger = ledgers.find((l) => l.id === ledgerId)
  const period = ledger?.currentPeriod ?? ''

  // ---------- 发票 ----------
  const [invDirection, setInvDirection] = React.useState<'output' | 'input'>('output')
  const [invNo, setInvNo] = React.useState('')
  const [invDate, setInvDate] = React.useState(new Date().toISOString().slice(0, 10))
  const [invAmount, setInvAmount] = React.useState('')
  const [invRate, setInvRate] = React.useState('0.13')

  const invoicesQ = useQuery({
    queryKey: ['fin', 'invoices', ledgerId, period],
    queryFn: () =>
      api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/invoices?period=${period}&limit=100`),
    enabled: !!ledgerId && !!period,
  })
  const invoices = rowsOf<FinInvoice>(invoicesQ.data)

  const invStats = React.useMemo(() => {
    let output = 0
    let input = 0
    let deductible = 0
    for (const r of invoices) {
      const total = Number(r.totalAmount ?? 0)
      if (r.direction === 'output') output += total
      else {
        input += total
        if (r.status === 'certified') deductible += Number(r.taxAmount ?? 0)
      }
    }
    return { output, input, deductible }
  }, [invoices])

  const addInvoice = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/invoices`, {
        method: 'POST',
        body: JSON.stringify({
          direction: invDirection,
          invoiceNo: invNo.trim(),
          invoiceDate: invDate,
          period,
          amountExclTax: invAmount,
          taxRate: invRate,
        }),
      }),
    onSuccess: () => {
      toast.success(t('invoiceAdded'))
      setInvNo('')
      setInvAmount('')
      qc.invalidateQueries({ queryKey: ['fin', 'invoices', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const setInvoiceStatus = useMutation({
    mutationFn: (p: { id: string; status: string }) =>
      api(`${FIN_RESOURCE}/invoices/${p.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: p.status, checkPeriod: period }),
      }),
    onSuccess: () => {
      toast.success(t('actionDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'invoices', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 银行账户 ----------
  const [bankName, setBankName] = React.useState('')
  const [bankNo, setBankNo] = React.useState('')

  const accountsQ = useQuery({
    queryKey: ['fin', 'bank-accounts', ledgerId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/bank-accounts`),
    enabled: !!ledgerId,
  })
  const bankAccounts = rowsOf<FinBankAccount>(accountsQ.data)
  const [accountId, setAccountId] = React.useState('')

  const addBankAccount = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/bank-accounts`, {
        method: 'POST',
        body: JSON.stringify({ bankName: bankName.trim(), accountNo: bankNo.trim() }),
      }),
    onSuccess: () => {
      toast.success(t('actionDone'))
      setBankName('')
      setBankNo('')
      qc.invalidateQueries({ queryKey: ['fin', 'bank-accounts', ledgerId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 银行流水 ----------
  const [stDate, setStDate] = React.useState(new Date().toISOString().slice(0, 10))
  const [stDirection, setStDirection] = React.useState<'in' | 'out'>('in')
  const [stAmount, setStAmount] = React.useState('')
  const [stSummary, setStSummary] = React.useState('')

  const statementsQ = useQuery({
    queryKey: ['fin', 'statements', ledgerId, period],
    queryFn: () =>
      api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/statements?period=${period}&limit=100`),
    enabled: !!ledgerId && !!period,
  })
  const statements = rowsOf<FinStatement>(statementsQ.data)

  const stStats = React.useMemo(() => {
    let matched = 0
    let unmatched = 0
    let ignored = 0
    for (const s of statements) {
      if (s.matchStatus === 'matched') matched += 1
      else if (s.matchStatus === 'ignored') ignored += 1
      else unmatched += 1
    }
    return { matched, unmatched, ignored }
  }, [statements])

  const importStatement = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/bank-accounts/${accountId}/statements/import`, {
        method: 'POST',
        body: JSON.stringify({
          statements: [
            {
              txnDate: stDate,
              direction: stDirection,
              amount: stAmount,
              summary: stSummary.trim() || undefined,
            },
          ],
        }),
      }),
    onSuccess: () => {
      toast.success(t('statementImported'))
      setStAmount('')
      setStSummary('')
      qc.invalidateQueries({ queryKey: ['fin', 'statements', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const autoMatch = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/statements/auto-match`, {
        method: 'POST',
        body: JSON.stringify({ period }),
      }),
    onSuccess: () => {
      toast.success(t('autoMatchDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'statements', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 票据补全(2026-11-23):导入 / 后端口径汇总 / 关联凭证 / 删除 ----------
  const [invImportText, setInvImportText] = React.useState('')
  const [linkTarget, setLinkTarget] = React.useState<{
    kind: 'invoice' | 'statement'
    id: string
  } | null>(null)
  const [linkVoucherId, setLinkVoucherId] = React.useState('')

  interface InvoiceSummary {
    outputCount: number
    outputAmount: string
    outputTax: string
    inputCount: number
    inputAmount: string
    inputTax: string
    deductibleCount: number
  }
  const invSummaryQ = useQuery({
    queryKey: ['fin', 'invoice-summary', ledgerId, period],
    queryFn: () =>
      api<InvoiceSummary>(`${FIN_RESOURCE}/ledgers/${ledgerId}/invoices/summary?period=${period}`),
    enabled: !!ledgerId && !!period,
  })

  const vouchersQ = useQuery({
    queryKey: ['fin', 'vouchers-link', ledgerId, period],
    queryFn: () =>
      api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/vouchers?period=${period}&limit=100`),
    enabled: !!ledgerId && !!period,
  })
  const linkVouchers = rowsOf<{ id: string; voucherNo: string; summary: string | null }>(
    vouchersQ.data,
  )

  const importInvoices = useMutation({
    mutationFn: () => {
      let parsed: unknown
      try {
        parsed = JSON.parse(invImportText)
      } catch {
        throw new Error(t('jsonBad'))
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error(t('jsonBad'))
      return api(`${FIN_RESOURCE}/ledgers/${ledgerId}/invoices/import`, {
        method: 'POST',
        body: JSON.stringify({
          invoices: parsed.map((v) => ({ period, ...(v as Record<string, unknown>) })),
        }),
      })
    },
    onSuccess: () => {
      toast.success(t('imported'))
      setInvImportText('')
      qc.invalidateQueries({ queryKey: ['fin', 'invoices', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const linkInvoiceMut = useMutation({
    mutationFn: (p: { id: string; voucherId: string }) =>
      api(`${FIN_RESOURCE}/invoices/${p.id}/link-voucher`, {
        method: 'POST',
        body: JSON.stringify({ voucherId: p.voucherId }),
      }),
    onSuccess: () => {
      toast.success(t('linked'))
      setLinkTarget(null)
      setLinkVoucherId('')
      qc.invalidateQueries({ queryKey: ['fin', 'invoices', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const deleteInvoiceMut = useMutation({
    mutationFn: (id: string) => api(`${FIN_RESOURCE}/invoices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('removed'))
      qc.invalidateQueries({ queryKey: ['fin', 'invoices', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const matchStatementMut = useMutation({
    mutationFn: (p: { id: string; voucherId: string }) =>
      api(`${FIN_RESOURCE}/statements/${p.id}/match`, {
        method: 'POST',
        body: JSON.stringify({ voucherId: p.voucherId }),
      }),
    onSuccess: () => {
      toast.success(t('matchedDone'))
      setLinkTarget(null)
      setLinkVoucherId('')
      qc.invalidateQueries({ queryKey: ['fin', 'statements', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const unmatchStatementMut = useMutation({
    mutationFn: (id: string) => api(`${FIN_RESOURCE}/statements/${id}/unmatch`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('unmatchedDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'statements', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const ignoreStatementMut = useMutation({
    mutationFn: (id: string) =>
      api(`${FIN_RESOURCE}/statements/${id}/ignore`, {
        method: 'POST',
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      toast.success(t('ignoredDone'))
      qc.invalidateQueries({ queryKey: ['fin', 'statements', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const invoiceColumns: Column<FinInvoice>[] = [
    {
      key: 'invoiceNo',
      title: t('invoiceNo'),
      render: (r) => <span className="font-mono">{r.invoiceNo}</span>,
    },
    { key: 'invoiceDate', title: t('vDate'), render: (r) => r.invoiceDate },
    {
      key: 'direction',
      title: t('direction'),
      render: (r) => (r.direction === 'output' ? t('invOutput') : t('invInput')),
    },
    {
      key: 'amountExclTax',
      title: t('amountExclTax'),
      render: (r) => <span className="tabular-nums">{formatMoney(Number(r.amountExclTax))}</span>,
    },
    {
      key: 'taxAmount',
      title: t('taxAmount'),
      render: (r) => <span className="tabular-nums">{formatMoney(Number(r.taxAmount))}</span>,
    },
    {
      key: 'totalAmount',
      title: t('totalAmount'),
      render: (r) => <span className="tabular-nums">{formatMoney(Number(r.totalAmount))}</span>,
    },
    { key: 'status', title: t('status'), render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      title: t('actions'),
      render: (r) => (
        <div className="flex flex-wrap items-center gap-2">
          {r.status === 'unchecked' && (
            <Button
              variant="bare"
              size="auto"
              className="text-size-caption underline"
              onClick={() => setInvoiceStatus.mutate({ id: r.id, status: 'checked' })}
            >
              {t('invCheck')}
            </Button>
          )}
          {r.status === 'checked' && r.direction === 'input' && (
            <Button
              variant="bare"
              size="auto"
              className="text-size-caption underline"
              onClick={() => setInvoiceStatus.mutate({ id: r.id, status: 'certified' })}
            >
              {t('invCertify')}
            </Button>
          )}
          {r.status !== 'voided' && (
            <Button
              variant="bare"
              size="auto"
              className="text-size-caption text-destructive underline"
              onClick={() => setInvoiceStatus.mutate({ id: r.id, status: 'voided' })}
            >
              {t('invVoid')}
            </Button>
          )}
          {r.status !== 'voided' && (
            <Button
              variant="bare"
              size="auto"
              className="inline-flex items-center gap-0.5 text-size-caption underline"
              onClick={() => {
                setLinkTarget({ kind: 'invoice', id: r.id })
                setLinkVoucherId('')
              }}
            >
              <Link2 className="h-3 w-3" />
              {t('linkVoucher')}
            </Button>
          )}
          <IconDeleteButton
            className="inline-flex items-center gap-0.5 text-size-caption text-destructive underline"
            onClick={() => {
              void confirmDialog({
                title: t('remove'),
                content: tc('confirmIrreversibleDesc'),
                confirmText: t('remove'),
                variant: 'danger',
              }).then((ok) => {
                if (ok) deleteInvoiceMut.mutate(r.id)
              })
            }}
            iconClassName={'h-3 w-3'}
          >
            {t('remove')}
          </IconDeleteButton>
        </div>
      ),
    },
  ]

  const bankColumns: Column<FinBankAccount>[] = [
    { key: 'bankName', title: t('bankName'), render: (a) => a.bankName },
    {
      key: 'accountNo',
      title: t('accountNo'),
      render: (a) => <span className="font-mono">{a.accountNo}</span>,
    },
    { key: 'accountName', title: t('accountName'), render: (a) => a.accountName ?? '-' },
  ]

  const statementColumns: Column<FinStatement>[] = [
    { key: 'txnDate', title: t('txnDate'), render: (s) => s.txnDate },
    {
      key: 'direction',
      title: t('direction'),
      render: (s) => (s.direction === 'in' ? t('moneyIn') : t('moneyOut')),
    },
    {
      key: 'amount',
      title: t('amount'),
      render: (s) => <span className="tabular-nums">{formatMoney(Number(s.amount))}</span>,
    },
    { key: 'counterparty', title: t('counterparty'), render: (s) => s.counterparty ?? '-' },
    { key: 'summary', title: t('vSummary'), render: (s) => s.summary ?? '-' },
    {
      key: 'matchStatus',
      title: t('matchStatus'),
      render: (s) => <StatusBadge status={s.matchStatus} />,
    },
    {
      key: 'actions',
      title: t('actions'),
      render: (s) =>
        s.matchStatus === 'matched' ? (
          <Button
            variant="bare"
            size="auto"
            className="text-size-caption underline"
            onClick={() => unmatchStatementMut.mutate(s.id)}
          >
            {t('unmatch')}
          </Button>
        ) : s.matchStatus === 'ignored' ? null : (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Button
              variant="bare"
              size="auto"
              className="inline-flex items-center gap-0.5 text-size-caption underline"
              onClick={() => {
                setLinkTarget({ kind: 'statement', id: s.id })
                setLinkVoucherId('')
              }}
            >
              <Link2 className="h-3 w-3" />
              {t('match')}
            </Button>
            <Button
              variant="bare"
              size="auto"
              className="text-size-caption underline"
              onClick={() => ignoreStatementMut.mutate(s.id)}
            >
              {t('ignore')}
            </Button>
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
          onClick={() => {
            invoicesQ.refetch()
            statementsQ.refetch()
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {t('refresh')}
        </Button>
      </div>

      {!ledgerId ? (
        <Empty text={t('needLedger')} />
      ) : (
        <>
          <Card
            title={t('invoicesTitle')}
            actions={
              <span className="text-size-caption text-muted-foreground tabular-nums">
                {t('invOutput')}{' '}
                {formatMoney(
                  invSummaryQ.data ? Number(invSummaryQ.data.outputAmount) : invStats.output,
                )}{' '}
                · {t('invInput')}{' '}
                {formatMoney(
                  invSummaryQ.data ? Number(invSummaryQ.data.inputAmount) : invStats.input,
                )}{' '}
                · {t('invCertify')} {formatMoney(invStats.deductible)}
              </span>
            }
          >
            <DataTable<FinInvoice>
              columns={invoiceColumns}
              data={invoices}
              rowKey={(r) => r.id}
              emptyState={<Empty text={t('noInvoices')} />}
              rowClassName="even:bg-muted/30"
              maxHeight={288}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <NativeSelect
                className={field}
                value={invDirection}
                onChange={(e) => setInvDirection(e.target.value as 'output' | 'input')}
              >
                <option value="output">{t('invOutput')}</option>
                <option value="input">{t('invInput')}</option>
              </NativeSelect>
              <Input
                className={`${field} w-28 h-auto`}
                placeholder={t('invoiceNo')}
                value={invNo}
                onChange={(e) => setInvNo(e.target.value)}
              />
              <Input
                className={`${field} w-32 h-auto`}
                value={invDate}
                onChange={(e) => setInvDate(e.target.value)}
              />
              <Input
                className={`${field} w-24 h-auto`}
                placeholder={t('amountExclTax')}
                value={invAmount}
                onChange={(e) => setInvAmount(e.target.value)}
              />
              <Input
                className={`${field} w-16 h-auto`}
                placeholder="0.13"
                value={invRate}
                onChange={(e) => setInvRate(e.target.value)}
              />
              <Button
                size="sm"
                disabled={!invNo.trim() || !invAmount || addInvoice.isPending}
                onClick={() => addInvoice.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('addInvoice')}
              </Button>
            </div>
            <div className="mt-2 space-y-1">
              <Textarea
                className={`${field} h-16 w-full`}
                placeholder={t('invImportHint')}
                value={invImportText}
                onChange={(e) => setInvImportText(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!invImportText.trim() || importInvoices.isPending}
                onClick={() => importInvoices.mutate()}
              >
                <FileUp className="h-3.5 w-3.5" />
                {t('importInvoices')}
              </Button>
            </div>
          </Card>

          <Card title={t('bankTitle')}>
            <DataTable<FinBankAccount>
              columns={bankColumns}
              data={bankAccounts}
              rowKey={(a) => a.id}
              rowClassName="even:bg-muted/30"
              className="mb-2"
            />
            {bankAccounts.length === 0 ? (
              <Empty text={t('noBankAccounts')} />
            ) : (
              <div className="mb-2 flex flex-wrap items-center gap-1">
                <span className="text-size-caption text-muted-foreground">{t('pickAccount')}</span>
                <NativeSelect
                  className={field}
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  <option value="">-</option>
                  {bankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.bankName}({a.accountNo})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1">
              <Input
                className={`${field} w-40 h-auto`}
                placeholder={t('bankName')}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
              <Input
                className={`${field} w-44 h-auto`}
                placeholder={t('accountNo')}
                value={bankNo}
                onChange={(e) => setBankNo(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!bankName.trim() || !bankNo.trim() || addBankAccount.isPending}
                onClick={() => addBankAccount.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('addBankAccount')}
              </Button>
            </div>
          </Card>

          <Card
            title={t('statementsTitle')}
            actions={
              <div className="flex items-center gap-2">
                <span className="text-size-caption text-muted-foreground tabular-nums">
                  {t('matched')} {stStats.matched} · {t('unmatched')} {stStats.unmatched} ·{' '}
                  {t('ignored')} {stStats.ignored}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={autoMatch.isPending || !period}
                  onClick={() => autoMatch.mutate()}
                >
                  <MagicIcon className="h-3.5 w-3.5" />
                  {t('autoMatch')}
                </Button>
              </div>
            }
          >
            <DataTable<FinStatement>
              columns={statementColumns}
              data={statements}
              rowKey={(s) => s.id}
              emptyState={<Empty text={t('noStatements')} />}
              rowClassName="even:bg-muted/30"
              maxHeight={288}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <Input
                className={`${field} w-32 h-auto`}
                value={stDate}
                onChange={(e) => setStDate(e.target.value)}
              />
              <NativeSelect
                className={field}
                value={stDirection}
                onChange={(e) => setStDirection(e.target.value as 'in' | 'out')}
              >
                <option value="in">{t('moneyIn')}</option>
                <option value="out">{t('moneyOut')}</option>
              </NativeSelect>
              <Input
                className={`${field} w-24 h-auto`}
                placeholder="0.00"
                value={stAmount}
                onChange={(e) => setStAmount(e.target.value)}
              />
              <Input
                className={`${field} w-48 h-auto`}
                placeholder={t('vSummary')}
                value={stSummary}
                onChange={(e) => setStSummary(e.target.value)}
              />
              <Button
                size="sm"
                disabled={!accountId || !stAmount || importStatement.isPending}
                onClick={() => importStatement.mutate()}
              >
                <Save className="h-3.5 w-3.5" />
                {t('importStatement')}
              </Button>
            </div>
          </Card>

          <ReconCard ledgerId={ledgerId} period={period} />

          {linkTarget && (
            <Card title={t('linkPanelTitle')}>
              <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-label">
                <span className="text-muted-foreground">
                  {linkTarget.kind === 'invoice' ? t('linkInvoiceHint') : t('matchStatementHint')}
                </span>
                <NativeSelect
                  className={field}
                  value={linkVoucherId}
                  onChange={(e) => setLinkVoucherId(e.target.value)}
                >
                  <option value="">{t('selectVoucher')}</option>
                  {linkVouchers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.voucherNo}
                      {v.summary ? ` · ${v.summary}` : ''}
                    </option>
                  ))}
                </NativeSelect>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!linkVoucherId}
                  onClick={() => {
                    if (!linkTarget) return
                    if (linkTarget.kind === 'invoice')
                      linkInvoiceMut.mutate({ id: linkTarget.id, voucherId: linkVoucherId })
                    else matchStatementMut.mutate({ id: linkTarget.id, voucherId: linkVoucherId })
                  }}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {t('linkConfirm')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setLinkTarget(null)
                    setLinkVoucherId('')
                  }}
                >
                  {t('cancel')}
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
