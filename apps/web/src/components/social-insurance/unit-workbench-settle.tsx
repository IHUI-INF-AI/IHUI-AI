// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保业务台的申报缴款与证明协议分区(2026-12-14)。
 * 从 unit-workbench.tsx 拆出:单文件行数门要求新增文件小于 800 行。
 */

import * as React from 'react'
import { toast } from 'sonner'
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
        toast.success('已按职工档案重算本期应缴')
      }
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '重算失败')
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
      toast.success('已登记官方受理编号')
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登记失败')
    }
  }

  const createPayment = async (declarationId: string, method: 'agreement' | 'bank') => {
    try {
      const row = await api<PaymentRow>(`${BASE}/payments`, {
        method: 'POST',
        body: JSON.stringify({ declarationId, method }),
      })
      setPendingPayId(row.id)
      toast.success('已生成缴款单，缴款完成后回填流水号')
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '缴款单创建失败')
    }
  }

  const completePayment = async (id: string) => {
    if (!serial.trim()) {
      toast.error('请填写缴款流水号')
      return
    }
    try {
      await api(`${BASE}/payments/${id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ serialNo: serial.trim() }),
      })
      toast.success('缴款已登记')
      setSerial('')
      setPendingPayId(null)
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登记失败')
    }
  }

  const voidOrder = async (id: string) => {
    try {
      await api(`${BASE}/declarations/${id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason: '手工作废' }),
      })
      toast.success('已作废')
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '作废失败')
    }
  }

  const columns: Column<DeclarationRow>[] = [
    { key: 'periodMonth', title: '账期', render: (row) => row.periodMonth },
    { key: 'personCount', title: '人数', render: (row) => row.personCount },
    { key: 'pensionAmount', title: '养老', render: (row) => money(row.pensionAmount) },
    { key: 'medicalAmount', title: '医疗', render: (row) => money(row.medicalAmount) },
    { key: 'injuryAmount', title: '工伤', render: (row) => money(row.injuryAmount) },
    { key: 'unemploymentAmount', title: '失业', render: (row) => money(row.unemploymentAmount) },
    { key: 'totalAmount', title: '合计', render: (row) => `¥ ${money(row.totalAmount)}` },
    { key: 'status', title: '状态', render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'officialRef', title: '受理编号', render: (row) => row.officialRef || '—' },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.status === 'draft' ? (
            <InlineRefInput onSubmit={(ref) => void submit(row.id, ref)} />
          ) : null}
          {row.status === 'declared' ? (
            <>
              <button className={btnGhost} onClick={() => void createPayment(row.id, 'agreement')}>
                三方协议缴款
              </button>
              <button className={btnGhost} onClick={() => void createPayment(row.id, 'bank')}>
                银行端缴款
              </button>
            </>
          ) : null}
          {row.status !== 'paid' && row.status !== 'void' ? (
            <button className={btnGhost} onClick={() => void voidOrder(row.id)}>
              作废
            </button>
          ) : null}
        </div>
      ),
    },
  ]

  const paymentColumns: Column<PaymentRow>[] = [
    { key: 'periodMonth', title: '账期', render: (row) => row.periodMonth },
    { key: 'methodLabel', title: '方式', render: (row) => row.methodLabel },
    { key: 'amount', title: '金额', render: (row) => `¥ ${money(row.amount)}` },
    { key: 'status', title: '状态', render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'serialNo', title: '流水号', render: (row) => row.serialNo || '—' },
    {
      key: 'actions',
      title: '操作',
      render: (row) =>
        row.status === 'pending' ? (
          <button className={btnGhost} onClick={() => setPendingPayId(row.id)}>
            回填流水号
          </button>
        ) : null,
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => void refresh()} disabled={busy}>
          <RefreshCw className={`mr-1 h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          按职工档案重算应缴
        </Button>
        <span className="text-label text-muted-foreground">
          金额按职工缴费工资与当年费率计算；申报与缴款在电子税务局执行，这里登记结果。
        </span>
      </div>

      <DataTable<DeclarationRow>
        columns={columns}
        data={overview?.declarations ?? []}
        rowKey={(row) => row.id}
        emptyState={`${period} 还没有申报单。先重算应缴，确认金额后再去电子税务局申报。`}
      />

      {pendingPayId ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-muted p-2">
          <span className="text-label">回填缴款流水号</span>
          <Input
            className={`${field} h-8 w-52`}
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            placeholder="官方缴款流水号"
          />
          <Button size="sm" onClick={() => void completePayment(pendingPayId)}>
            确认缴款
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPendingPayId(null)}>
            稍后
          </Button>
        </div>
      ) : null}

      <div>
        <p className="mb-1 text-label font-medium">缴款单</p>
        <DataTable<PaymentRow>
          columns={paymentColumns}
          data={overview?.payments ?? []}
          rowKey={(row) => row.id}
          emptyState="本期还没有缴款单。申报完成后可发起三方协议缴款或银行端缴款。"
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
      toast.error(err instanceof Error ? err.message : '三方协议加载失败')
    }
  }, [])

  React.useEffect(() => {
    void loadAgreements()
  }, [loadAgreements])

  const createAgreement = async () => {
    if (!form.bankName.trim()) {
      toast.error('请填写开户银行')
      return
    }
    try {
      await api(`${BASE}/agreements`, { method: 'POST', body: JSON.stringify(form) })
      toast.success('已登记，待税局验证后置为有效')
      setForm({ bankName: '', accountName: '', accountNo: '', taxOrg: '' })
      await loadAgreements()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登记失败')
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
      toast.error(err instanceof Error ? err.message : '更新失败')
    }
  }

  const agreementColumns: Column<AgreementRow>[] = [
    { key: 'bankName', title: '开户银行', render: (row) => row.bankName },
    { key: 'accountName', title: '账户名称', render: (row) => row.accountName || '—' },
    {
      key: 'accountNo',
      title: '账号',
      render: (row) =>
        row.accountNo.length > 8
          ? `${row.accountNo.slice(0, 4)}****${row.accountNo.slice(-4)}`
          : row.accountNo || '—',
    },
    { key: 'taxOrg', title: '所属税务机关', render: (row) => row.taxOrg || '—' },
    { key: 'status', title: '状态', render: (row) => <Badge status={row.statusLabel} /> },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex gap-1">
          {row.status !== 'active' ? (
            <button className={btnGhost} onClick={() => void setStatus(row.id, 'active')}>
              置为有效
            </button>
          ) : null}
          {row.status !== 'invalid' ? (
            <button className={btnGhost} onClick={() => void setStatus(row.id, 'invalid')}>
              置为失效
            </button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-label font-medium">证明与缴费记录</p>
        <CertificateList period={period} />
        <div className="mt-1">
          <DataTablePlaceholder />
        </div>
      </div>

      <div>
        <p className="mb-1 text-label font-medium">单位三方协议</p>
        <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-muted p-2">
          <label className="text-label">
            开户银行
            <Input
              className={`${field} mt-1 h-8 w-32`}
              value={form.bankName}
              onChange={(e) => setForm((s) => ({ ...s, bankName: e.target.value }))}
            />
          </label>
          <label className="text-label">
            账户名称
            <Input
              className={`${field} mt-1 h-8 w-32`}
              value={form.accountName}
              onChange={(e) => setForm((s) => ({ ...s, accountName: e.target.value }))}
            />
          </label>
          <label className="text-label">
            账号
            <Input
              className={`${field} mt-1 h-8 w-40`}
              value={form.accountNo}
              onChange={(e) => setForm((s) => ({ ...s, accountNo: e.target.value }))}
            />
          </label>
          <label className="text-label">
            所属税务机关
            <Input
              className={`${field} mt-1 h-8 w-40`}
              value={form.taxOrg}
              onChange={(e) => setForm((s) => ({ ...s, taxOrg: e.target.value }))}
            />
          </label>
          <Button size="sm" onClick={() => void createAgreement()}>
            登记协议
          </Button>
        </div>
        <div className="mt-2">
          <DataTable<AgreementRow>
            columns={agreementColumns}
            data={agreements}
            rowKey={(row) => row.id}
            emptyState="还没有三方协议记录。签约仍在电子税务局办理，这里登记协议信息与状态。"
          />
        </div>
      </div>
    </div>
  )
}

function CertificateList({ period }: { period: string }) {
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
    { key: 'periodMonth', title: '账期', render: (row) => row.periodMonth || '—' },
    { key: 'kindLabel', title: '类型', render: (row) => row.kindLabel },
    { key: 'sourceLabel', title: '来源', render: (row) => row.sourceLabel },
    { key: 'employeeName', title: '职工', render: (row) => row.employeeName || '—' },
    {
      key: 'sha256',
      title: '指纹',
      render: (row) => (row.sha256 ? `${row.sha256.slice(0, 12)}…` : '—'),
    },
  ]

  return (
    <DataTable<CertificateRow>
      columns={columns}
      data={rows}
      rowKey={(row) => row.id}
      emptyState="本期还没有归档证明。用官方渠道代办取回完税证明后会自动登记。"
    />
  )
}

function DataTablePlaceholder() {
  return (
    <p className="text-label text-muted-foreground">
      完税证明与单位、职工缴费记录只收官方原件；索引用「官方渠道代办」里的「开具完税/缴费证明」。
    </p>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
