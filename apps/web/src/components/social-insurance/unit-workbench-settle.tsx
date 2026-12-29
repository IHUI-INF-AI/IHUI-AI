// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保业务台的申报缴款与证明协议分区(2026-12-14)。
 * 从 unit-workbench.tsx 拆出:单文件行数门要求新增文件小于 800 行。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { RefreshCw } from 'lucide-react'

import { Button, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Badge, btnGhost, field } from '../../../app/(main)/admin/hr-lifecycle/ui'

import { InlineRefInput } from './inline-ref-input'

import { BASE, money } from './unit-workbench-shared'
import type {
  AgreementRow,
  CertificateRow,
  DeclarationRow,
  Overview,
  PaymentRow,
} from './unit-workbench-shared'

/* ── 申报与缴款 ──────────────────────────────────────────── */

export function DeclarePanel({
  period,
  overview,
  onChanged,
}: {
  period: string
  overview: Overview | null
  onChanged: () => Promise<void>
}) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [busy, setBusy] = React.useState(false)
  const [serial, setSerial] = React.useState('')
  const [pendingPayId, setPendingPayId] = React.useState<string | null>(null)

  const refresh = async () => {
    setBusy(true)
    try {
      const result = await api<{ issues: string[] }>(`${BASE}/declarations/refresh`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: period, kind: 'daily' }),
      })
      if (result.issues.length > 0) {
        toast.warning(result.issues.slice(0, 3).join('；'))
      } else {
        toast.success(t('recalcDone'))
      }
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('recalcFail')))
    } finally {
      setBusy(false)
    }
  }

  const submit = async (id: string, ref: string) => {
    try {
      await api(`${BASE}/declarations/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ officialRef: ref }),
      })
      toast.success(t('declSubmitDone'))
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('registerFail')))
    }
  }

  const createPayment = async (declarationId: string, method: 'agreement' | 'bank') => {
    try {
      const row = await api<PaymentRow>(`${BASE}/payments`, {
        method: 'POST',
        body: JSON.stringify({ declarationId, method }),
      })
      setPendingPayId(row.id)
      toast.success(t('payCreated'))
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('payCreateFail')))
    }
  }

  const completePayment = async (id: string) => {
    if (!serial.trim()) {
      toast.error(t('serialRequired'))
      return
    }
    try {
      await api(`${BASE}/payments/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ serialNo: serial.trim() }),
      })
      toast.success(t('payCompleted'))
      setSerial('')
      setPendingPayId(null)
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('registerFail')))
    }
  }

  const voidOrder = async (id: string) => {
    try {
      await api(`${BASE}/declarations/${id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason: t('voidReason') }),
      })
      toast.success(t('voidDone'))
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('voidFail')))
    }
  }

  const columns: Column<DeclarationRow>[] = [
    { key: 'periodMonth', title: t('colPeriod'), render: (row) => row.periodMonth },
    { key: 'personCount', title: t('colCount'), render: (row) => row.personCount },
    {
      key: 'pensionAmount',
      title: t('insurancePension'),
      render: (row) => money(row.pensionAmount),
    },
    {
      key: 'medicalAmount',
      title: t('insuranceMedical'),
      render: (row) => money(row.medicalAmount),
    },
    { key: 'injuryAmount', title: t('insuranceInjury'), render: (row) => money(row.injuryAmount) },
    {
      key: 'unemploymentAmount',
      title: t('insuranceUnemployment'),
      render: (row) => money(row.unemploymentAmount),
    },
    { key: 'totalAmount', title: t('colTotal'), render: (row) => `¥ ${money(row.totalAmount)}` },
    { key: 'status', title: t('colStatus'), render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'officialRef', title: t('colOfficialRef'), render: (row) => row.officialRef || '—' },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.status === 'draft' ? (
            <InlineRefInput onSubmit={(ref) => void submit(row.id, ref)} />
          ) : null}
          {row.status === 'declared' ? (
            <>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => void createPayment(row.id, 'agreement')}
              >
                {t('agreementPay')}
              </Button>
              <Button
                variant="bare"
                size="auto"
                className={btnGhost}
                onClick={() => void createPayment(row.id, 'bank')}
              >
                {t('bankPay')}
              </Button>
            </>
          ) : null}
          {row.status !== 'paid' && row.status !== 'void' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => void voidOrder(row.id)}
            >
              {t('voidAction')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  const paymentColumns: Column<PaymentRow>[] = [
    { key: 'periodMonth', title: t('colPeriod'), render: (row) => row.periodMonth },
    { key: 'methodLabel', title: t('colMethod'), render: (row) => row.methodLabel },
    { key: 'amount', title: t('colAmount'), render: (row) => `¥ ${money(row.amount)}` },
    { key: 'status', title: t('colStatus'), render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'serialNo', title: t('colSerial'), render: (row) => row.serialNo || '—' },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) =>
        row.status === 'pending' ? (
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            onClick={() => setPendingPayId(row.id)}
          >
            {t('backfillAction')}
          </Button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void refresh()} disabled={busy}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          {t('recalcButton')}
        </Button>
        <span className="text-label text-muted-foreground">{t('declareHint')}</span>
      </div>

      <DataTable<DeclarationRow>
        columns={columns}
        data={overview?.declarations ?? []}
        rowKey={(row) => row.id}
        emptyState={t('declareEmpty', { period })}
      />

      {pendingPayId ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-muted p-2">
          <span className="text-label">{t('backfillTitle')}</span>
          <Input
            className={`${field} h-8 w-52`}
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            placeholder={t('serialPlaceholder')}
          />
          <Button size="sm" onClick={() => void completePayment(pendingPayId)}>
            {t('confirmPay')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPendingPayId(null)}>
            {t('later')}
          </Button>
        </div>
      ) : null}

      <div>
        <p className="mb-1 text-label font-medium">{t('paymentsTitle')}</p>
        <DataTable<PaymentRow>
          columns={paymentColumns}
          data={overview?.payments ?? []}
          rowKey={(row) => row.id}
          emptyState={t('paymentsEmpty')}
        />
      </div>
    </div>
  )
}

/* ── 证明与协议 ──────────────────────────────────────────── */

export function VoucherPanel({
  period,
  onChanged,
}: {
  period: string
  onChanged: () => Promise<void>
}) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [agreements, setAgreements] = React.useState<AgreementRow[]>([])
  const [form, setForm] = React.useState({
    bankName: '',
    accountName: '',
    accountNo: '',
    taxOrg: '',
  })

  const loadAgreements = React.useCallback(async () => {
    try {
      setAgreements(await api<AgreementRow[]>(`${BASE}/agreements`))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('agreementLoadFail')))
    }
  }, [])

  React.useEffect(() => {
    void loadAgreements()
  }, [loadAgreements])

  const createAgreement = async () => {
    if (!form.bankName.trim()) {
      toast.error(t('bankRequired'))
      return
    }
    try {
      await api(`${BASE}/agreements`, { method: 'POST', body: JSON.stringify(form) })
      toast.success(t('agreementCreated'))
      setForm({ bankName: '', accountName: '', accountNo: '', taxOrg: '' })
      await loadAgreements()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('registerFail')))
    }
  }

  const setStatus = async (id: string, status: 'active' | 'invalid') => {
    try {
      await api(`${BASE}/agreements/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })
      await loadAgreements()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('agreementUpdateFail')))
    }
  }

  const agreementColumns: Column<AgreementRow>[] = [
    { key: 'bankName', title: t('colBank'), render: (row) => row.bankName },
    { key: 'accountName', title: t('colAccountName'), render: (row) => row.accountName || '—' },
    {
      key: 'accountNo',
      title: t('colAccountNo'),
      render: (row) =>
        row.accountNo.length > 8
          ? `${row.accountNo.slice(0, 4)}****${row.accountNo.slice(-4)}`
          : row.accountNo || '—',
    },
    { key: 'taxOrg', title: t('colTaxOrg'), render: (row) => row.taxOrg || '—' },
    { key: 'status', title: t('colStatus'), render: (row) => <Badge status={row.statusLabel} /> },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex gap-1">
          {row.status !== 'active' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => void setStatus(row.id, 'active')}
            >
              {t('activateAction')}
            </Button>
          ) : null}
          {row.status !== 'invalid' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => void setStatus(row.id, 'invalid')}
            >
              {t('invalidateAction')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-label font-medium">{t('certificatesTitle')}</p>
        <CertificateList period={period} />
        <div className="mt-1">
          <DataTablePlaceholder />
        </div>
      </div>

      <div>
        <p className="mb-1 text-label font-medium">{t('agreementsTitle')}</p>
        <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-muted p-2">
          <label className="text-label">
            {t('colBank')}
            <Input
              className={`${field} mt-1 h-8 w-32`}
              value={form.bankName}
              onChange={(e) => setForm((s) => ({ ...s, bankName: e.target.value }))}
            />
          </label>
          <label className="text-label">
            {t('colAccountName')}
            <Input
              className={`${field} mt-1 h-8 w-32`}
              value={form.accountName}
              onChange={(e) => setForm((s) => ({ ...s, accountName: e.target.value }))}
            />
          </label>
          <label className="text-label">
            {t('colAccountNo')}
            <Input
              className={`${field} mt-1 h-8 w-40`}
              value={form.accountNo}
              onChange={(e) => setForm((s) => ({ ...s, accountNo: e.target.value }))}
            />
          </label>
          <label className="text-label">
            {t('colTaxOrg')}
            <Input
              className={`${field} mt-1 h-8 w-40`}
              value={form.taxOrg}
              onChange={(e) => setForm((s) => ({ ...s, taxOrg: e.target.value }))}
            />
          </label>
          <Button size="sm" onClick={() => void createAgreement()}>
            {t('registerAgreement')}
          </Button>
        </div>
        <div className="mt-2">
          <DataTable<AgreementRow>
            columns={agreementColumns}
            data={agreements}
            rowKey={(row) => row.id}
            emptyState={t('agreementsEmpty')}
          />
        </div>
      </div>
    </div>
  )
}

function CertificateList({ period }: { period: string }) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [rows, setRows] = React.useState<CertificateRow[]>([])

  React.useEffect(() => {
    let cancelled = false
    void api<CertificateRow[]>(`${BASE}/certificates?period=${period}`)
      .then((data) => {
        if (!cancelled) setRows(data)
      })
      .catch(() => {
        if (!cancelled) setRows([])
      })
    return () => {
      cancelled = true
    }
  }, [period])

  const columns: Column<CertificateRow>[] = [
    { key: 'periodMonth', title: t('colPeriod'), render: (row) => row.periodMonth || '—' },
    { key: 'kindLabel', title: t('colKind'), render: (row) => row.kindLabel },
    { key: 'sourceLabel', title: t('colSource'), render: (row) => row.sourceLabel },
    { key: 'employeeName', title: t('colEmployee'), render: (row) => row.employeeName || '—' },
    {
      key: 'sha256',
      title: t('colFingerprint'),
      render: (row) => (row.sha256 ? `${row.sha256.slice(0, 12)}…` : '—'),
    },
  ]

  return (
    <DataTable<CertificateRow>
      columns={columns}
      data={rows}
      rowKey={(row) => row.id}
      emptyState={t('certificatesEmpty')}
    />
  )
}

function DataTablePlaceholder() {
  const t = useTranslations('socialInsuranceWorkbench')
  return <p className="text-label text-muted-foreground">{t('certificatesHint')}</p>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
