// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Plus, RefreshCw, Save } from 'lucide-react'

import { Button, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { FIN_ACCOUNT_CATEGORIES, type FinAccountCategory } from '@ihui/types'
import { api, rowsOf, FIN_RESOURCE, type FinLedger } from './types'
import { Card, Empty, field } from './tabs'
import { DataTable, type Column } from '@/components/data/DataTable'

/** 科目类别 → 文案键(const 字面量映射;守门 213/235 禁止渲染侧内联拼接 t(`cat_${x}`)) */
const CAT_KEY = {
  asset: 'cat_asset',
  liability: 'cat_liability',
  equity: 'cat_equity',
  revenue: 'cat_revenue',
  expense: 'cat_expense',
  cost: 'cat_cost',
} as const
const CAT_LIST: readonly FinAccountCategory[] = FIN_ACCOUNT_CATEGORIES
const catKey = (c: string) => CAT_KEY[c as keyof typeof CAT_KEY] ?? CAT_KEY.expense

interface FinAccount {
  code: string
  name: string
  category: string
  direction: string
  enabled: boolean
  level?: number
}

interface OpeningRow {
  accountCode: string
  debit?: string | number
  credit?: string | number
}

interface OpeningSummary {
  period?: string
  debitTotal?: string
  creditTotal?: string
  assets?: string
  liabilities?: string
  equity?: string
  pnl?: string
  equationDelta?: string
}

interface QuickLine {
  code: string
  amount: string
}

/** 账套基础数据(2026-11-23 补):科目表 / 期初余额 / 快速凭证录入。 */
export function LedgerTab({
  ledgers,
  initialLedgerId,
}: {
  ledgers: FinLedger[]
  initialLedgerId?: string
}) {
  const t = useTranslations('finAccounting')
  const qc = useQueryClient()
  const [ledgerId, setLedgerId] = React.useState(initialLedgerId ?? '')
  const ledger = ledgers.find((l) => l.id === ledgerId)
  const period = ledger?.currentPeriod ?? ''

  // ---------- 科目 ----------
  const [newCode, setNewCode] = React.useState('')
  const [newName, setNewName] = React.useState('')
  const [newCategory, setNewCategory] = React.useState('asset')
  const [newDirection, setNewDirection] = React.useState('debit')

  const accountsQ = useQuery({
    queryKey: ['fin', 'accounts', ledgerId],
    queryFn: () => api<unknown>(`${FIN_RESOURCE}/ledgers/${ledgerId}/accounts`),
    enabled: !!ledgerId,
  })
  const accounts = rowsOf<FinAccount>(accountsQ.data)

  const addAccount = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/accounts`, {
        method: 'POST',
        body: JSON.stringify({
          code: newCode.trim(),
          name: newName.trim(),
          category: newCategory,
          direction: newDirection,
        }),
      }),
    onSuccess: () => {
      toast.success(t('actionDone'))
      setNewCode('')
      setNewName('')
      qc.invalidateQueries({ queryKey: ['fin', 'accounts', ledgerId] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 期初余额 ----------
  const openingQ = useQuery({
    queryKey: ['fin', 'opening', ledgerId, period],
    queryFn: () =>
      api<OpeningSummary>(`${FIN_RESOURCE}/ledgers/${ledgerId}/opening/summary?period=${period}`),
    enabled: !!ledgerId && !!period,
  })
  const [openRows, setOpenRows] = React.useState<OpeningRow[]>([{ accountCode: '', debit: '' }])

  const saveOpening = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/opening`, {
        method: 'PUT',
        body: JSON.stringify({
          period,
          rows: openRows
            .filter((r) => r.accountCode.trim())
            .map((r) => ({
              accountCode: r.accountCode.trim(),
              debit: r.debit === '' ? undefined : r.debit,
              credit: r.credit === '' ? undefined : r.credit,
            })),
        }),
      }),
    onSuccess: () => {
      toast.success(t('openingSaved'))
      qc.invalidateQueries({ queryKey: ['fin', 'opening', ledgerId, period] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 快速凭证 ----------
  const today = new Date().toISOString().slice(0, 10)
  const [vDate, setVDate] = React.useState(today)
  const [vSummary, setVSummary] = React.useState('')
  const [debitLine, setDebitLine] = React.useState<QuickLine>({ code: '', amount: '' })
  const [creditLine, setCreditLine] = React.useState<QuickLine>({ code: '', amount: '' })
  const [postNow, setPostNow] = React.useState(false)

  const createVoucher = useMutation({
    mutationFn: () =>
      api(`${FIN_RESOURCE}/ledgers/${ledgerId}/vouchers`, {
        method: 'POST',
        body: JSON.stringify({
          period,
          voucherDate: vDate,
          summary: vSummary.trim() || undefined,
          post: postNow,
          lines: [
            {
              accountCode: debitLine.code.trim(),
              direction: 'debit',
              amount: debitLine.amount,
            },
            {
              accountCode: creditLine.code.trim(),
              direction: 'credit',
              amount: creditLine.amount,
            },
          ],
        }),
      }),
    onSuccess: () => {
      toast.success(t('voucherCreated'))
      setVSummary('')
      setDebitLine({ code: '', amount: '' })
      setCreditLine({ code: '', amount: '' })
      qc.invalidateQueries({ queryKey: ['fin', 'vouchers'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // ---------- 批量导入凭证 ----------
  const [rawJson, setRawJson] = React.useState('')
  const [importedCount, setImportedCount] = React.useState(0)

  const importVouchers = useMutation({
    mutationFn: () => {
      let parsed: unknown
      try {
        parsed = JSON.parse(rawJson)
      } catch {
        throw new Error(t('importBadFormat'))
      }
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error(t('importBadFormat'))
      return api<{ imported?: string[] }>(`${FIN_RESOURCE}/ledgers/${ledgerId}/vouchers/import`, {
        method: 'POST',
        body: JSON.stringify({
          vouchers: parsed.map((v, i) => {
            const row = v as Record<string, unknown>
            return {
              ...row,
              period,
              sourceRef:
                typeof row.sourceRef === 'string' && row.sourceRef.trim()
                  ? row.sourceRef
                  : `import-${period}-${i + 1}`,
            }
          }),
        }),
      })
    },
    onSuccess: (data) => {
      const n = data?.imported?.length ?? 0
      setImportedCount(n)
      toast.success(t('importOk'))
      setRawJson('')
      qc.invalidateQueries({ queryKey: ['fin', 'vouchers'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const canPost =
    !!ledgerId &&
    !!vDate &&
    !!debitLine.code.trim() &&
    !!creditLine.code.trim() &&
    Number(debitLine.amount) > 0 &&
    Number(creditLine.amount) > 0

  const accountColumns: Column<FinAccount>[] = [
    {
      key: 'code',
      title: t('accountCode'),
      render: (a) => <span className="font-mono">{a.code}</span>,
    },
    { key: 'name', title: t('accountName'), render: (a) => a.name },
    { key: 'category', title: t('category'), render: (a) => t(catKey(a.category)) },
    {
      key: 'direction',
      title: t('direction'),
      render: (a) => (a.direction === 'debit' ? t('debit') : t('credit')),
    },
    {
      key: 'status',
      title: t('status'),
      render: (a) =>
        a.enabled ? (
          <span className="text-success">{t('enabled')}</span>
        ) : (
          <span className="text-muted-foreground">{t('disabled')}</span>
        ),
    },
  ]

  const openingColumns: Column<OpeningRow>[] = [
    {
      key: 'accountCode',
      title: t('accountCode'),
      render: (row, idx) => (
        <NativeSelect
          className={`${field} w-52`}
          value={row.accountCode}
          onChange={(e) =>
            setOpenRows((prev) =>
              prev.map((r, i) => (i === idx ? { ...r, accountCode: e.target.value } : r)),
            )
          }
        >
          <option value="">{t('pickAccount')}</option>
          {accounts.map((a) => (
            <option key={a.code} value={a.code}>{`${a.code} ${a.name}`}</option>
          ))}
        </NativeSelect>
      ),
    },
    {
      key: 'debit',
      title: t('debit'),
      render: (row, idx) => (
        <Input
          className={`${field} w-24 h-auto`}
          value={row.debit ?? ''}
          onChange={(e) =>
            setOpenRows((prev) =>
              prev.map((r, i) => (i === idx ? { ...r, debit: e.target.value } : r)),
            )
          }
        />
      ),
    },
    {
      key: 'credit',
      title: t('credit'),
      render: (row, idx) => (
        <Input
          className={`${field} w-24 h-auto`}
          value={row.credit ?? ''}
          onChange={(e) =>
            setOpenRows((prev) =>
              prev.map((r, i) => (i === idx ? { ...r, credit: e.target.value } : r)),
            )
          }
        />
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
            accountsQ.refetch()
            openingQ.refetch()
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
            title={t('accountsTitle')}
            actions={
              <span className="text-size-caption text-muted-foreground">{accounts.length}</span>
            }
          >
            <DataTable<FinAccount>
              columns={accountColumns}
              data={accounts}
              rowKey={(a) => a.code}
              loading={accountsQ.isLoading}
              emptyState={<Empty text={t('noAccounts')} />}
              rowClassName="even:bg-muted/30"
              maxHeight={256}
            />
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <Input
                className={`${field} w-24 h-auto`}
                placeholder={t('accountCode')}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
              />
              <Input
                className={`${field} w-40 h-auto`}
                placeholder={t('accountName')}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <NativeSelect
                className={field}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              >
                {CAT_LIST.map((c) => (
                  <option key={c} value={c}>
                    {t(CAT_KEY[c])}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                className={field}
                value={newDirection}
                onChange={(e) => setNewDirection(e.target.value)}
              >
                <option value="debit">{t('debit')}</option>
                <option value="credit">{t('credit')}</option>
              </NativeSelect>
              <Button
                size="sm"
                disabled={!newCode.trim() || !newName.trim() || addAccount.isPending}
                onClick={() => addAccount.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('addAccount')}
              </Button>
            </div>
          </Card>

          <Card title={t('openingTitle')}>
            {!openingQ.data ? (
              <Empty text={t('loading')} />
            ) : (
              <div className="font-[weight:inherit] mb-2 space-y-1 text-label text-muted-foreground">
                <p>{t('openingHint')}</p>
                <p className="tabular-nums">
                  {openingQ.data.period ?? period} · {t('debit')}{' '}
                  {Number(openingQ.data.debitTotal ?? 0).toFixed(2)} · {t('credit')}{' '}
                  {Number(openingQ.data.creditTotal ?? 0).toFixed(2)} · {t('equationDelta')}{' '}
                  {Number(openingQ.data.equationDelta ?? 0).toFixed(2)}
                </p>
              </div>
            )}
            <DataTable<OpeningRow>
              columns={openingColumns}
              data={openRows}
              rowKey={(_, i) => i}
              emptyState={<Empty text={t('noAccounts')} />}
              rowClassName="even:bg-muted/30"
            />
            <div className="mt-2 flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpenRows((prev) => [...prev, { accountCode: '', debit: '' }])}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('addRow')}
              </Button>
              <Button
                size="sm"
                disabled={saveOpening.isPending}
                onClick={() => saveOpening.mutate()}
              >
                <Save className="h-3.5 w-3.5" />
                {t('saveOpening')}
              </Button>
            </div>
          </Card>

          <Card title={t('quickVoucher')}>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-size-caption text-muted-foreground">{period}</span>
              <Input
                className={`${field} w-32 h-auto`}
                value={vDate}
                onChange={(e) => setVDate(e.target.value)}
              />
              <Input
                className={`${field} w-64 h-auto`}
                placeholder={t('vSummary')}
                value={vSummary}
                onChange={(e) => setVSummary(e.target.value)}
              />
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-size-caption font-medium">{t('debit')}</p>
                <div className="flex gap-1">
                  <NativeSelect
                    className={`${field} w-52`}
                    value={debitLine.code}
                    onChange={(e) => setDebitLine({ ...debitLine, code: e.target.value })}
                  >
                    <option value="">{t('pickAccount')}</option>
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>{`${a.code} ${a.name}`}</option>
                    ))}
                  </NativeSelect>
                  <Input
                    className={`${field} w-28 h-auto`}
                    placeholder="0.00"
                    value={debitLine.amount}
                    onChange={(e) => setDebitLine({ ...debitLine, amount: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-size-caption font-medium">{t('credit')}</p>
                <div className="flex gap-1">
                  <NativeSelect
                    className={`${field} w-52`}
                    value={creditLine.code}
                    onChange={(e) => setCreditLine({ ...creditLine, code: e.target.value })}
                  >
                    <option value="">{t('pickAccount')}</option>
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>{`${a.code} ${a.name}`}</option>
                    ))}
                  </NativeSelect>
                  <Input
                    className={`${field} w-28 h-auto`}
                    placeholder="0.00"
                    value={creditLine.amount}
                    onChange={(e) => setCreditLine({ ...creditLine, amount: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <label className="flex items-center gap-1 text-size-caption text-muted-foreground">
                <input
                  type="checkbox"
                  checked={postNow}
                  onChange={(e) => setPostNow(e.target.checked)}
                />
                {t('postNow')}
              </label>
              <Button
                size="sm"
                disabled={!canPost || createVoucher.isPending}
                onClick={() => createVoucher.mutate()}
              >
                <Plus className="h-3.5 w-3.5" />
                {t('createVoucher')}
              </Button>
            </div>
          </Card>

          <Card title={t('importTitle')}>
            <p className="mb-2 text-size-caption text-muted-foreground">{t('importHint')}</p>
            <Textarea
              className={`${field} w-full font-mono text-size-caption`}
              rows={6}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
            />
            <div className="mt-2 flex items-center gap-2">
              <Button
                size="sm"
                disabled={!rawJson.trim() || importVouchers.isPending}
                onClick={() => importVouchers.mutate()}
              >
                <Save className="h-3.5 w-3.5" />
                {t('importRun')}
              </Button>
              {importedCount > 0 && (
                <span className="text-size-caption text-success">
                  {t('importOk')} {importedCount}
                </span>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
