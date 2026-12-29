// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保业务台(2026-12-14)。
 *
 * 把官方「社保费管理客户端」里企业日常要办的事搬到本页:
 * 职工参保档案、缴费工资申报、费款申报与缴款、证明与三方协议。
 * 真实提交仍走电子税务局;本页负责数据、计算、台账和官方编号登记。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { toast } from '@/components/common/Toaster'
import { Download, RefreshCw, Upload, UserPlus } from 'lucide-react'

import { Button, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useTranslations } from 'next-intl'
import { apiOrThrow as api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { DataTable, type Column } from '@/components/data/DataTable'
import {
  Badge,
  Card,
  btnGhost,
  downloadText,
  field,
} from '../../../app/(main)/admin/hr-lifecycle/ui'

import {
  BASE,
  INSURANCE_OPTIONS,
  TAB_ITEMS,
  WAGE_KINDS,
  money,
  thisMonth,
} from './unit-workbench-shared'
import type {
  EmployeeRow,
  Overview,
  TabKey,
  WageDeclarationRow,
  WageItem,
} from './unit-workbench-shared'
import { InlineRefInput } from './inline-ref-input'
import { DeclarePanel, VoucherPanel } from './unit-workbench-settle'
import { UnitOfficialPanel } from './unit-official-panel'

export function UnitWorkbench() {
  const t = useTranslations('socialInsuranceWorkbench')
  const [period, setPeriod] = React.useState(thisMonth())
  const [tab, setTab] = React.useState<TabKey>('employees')
  const [overview, setOverview] = React.useState<Overview | null>(null)
  const [loading, setLoading] = React.useState(false)

  const loadOverview = React.useCallback(async () => {
    setLoading(true)
    try {
      const data = await api<Overview>(`${BASE}/overview?period=${period}`)
      setOverview(data)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('overviewLoadFail')))
    } finally {
      setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  return (
    <Card
      title={t('workbenchTitle')}
      actions={
        <div className="flex items-center gap-2">
          <input
            type="month"
            className={`${field} h-8`}
            value={period}
            onChange={(e) => setPeriod(e.target.value || thisMonth())}
          />
          <Button
            aria-label={t('refreshOverview')}
            size="icon-sm"
            variant="ghost"
            onClick={() => void loadOverview()}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <p className="text-label text-muted-foreground">{t('activeStopped')}</p>
          <p className="text-title font-semibold">
            {overview?.activeCount ?? 0} / {overview?.stoppedCount ?? 0}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">{t('currentDeclare')}</p>
          <p className="text-title font-semibold">
            {overview?.declarations[0]
              ? `¥ ${money(overview.declarations[0].totalAmount)}`
              : t('notGenerated')}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">{t('currentPayment')}</p>
          <p className="text-title font-semibold">
            {overview?.payments[0] ? overview.payments[0].statusLabel : t('noneValue')}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">{t('activeAgreements')}</p>
          <p className="text-title font-semibold">{overview?.activeAgreementCount ?? 0}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {TAB_ITEMS.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={tab === item.key ? 'default' : 'outline'}
            onClick={() => setTab(item.key)}
          >
            {t(item.label)}
          </Button>
        ))}
      </div>

      <div className="mt-3">
        {tab === 'employees' ? <EmployeePanel onChanged={loadOverview} /> : null}
        {tab === 'wage' ? <WagePanel period={period} onChanged={loadOverview} /> : null}
        {tab === 'declare' ? (
          <DeclarePanel period={period} overview={overview} onChanged={loadOverview} />
        ) : null}
        {tab === 'vouchers' ? <VoucherPanel period={period} onChanged={loadOverview} /> : null}
        {tab === 'official' ? <UnitOfficialPanel period={period} onChanged={loadOverview} /> : null}
      </div>
    </Card>
  )
}

/* ── 职工参保 ────────────────────────────────────────────── */

function EmployeePanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [rows, setRows] = React.useState<EmployeeRow[]>([])
  const [keyword, setKeyword] = React.useState('')
  const [status, setStatus] = React.useState<'' | 'active' | 'stopped'>('')
  const [loading, setLoading] = React.useState(false)
  const [importOpen, setImportOpen] = React.useState(false)
  const [importText, setImportText] = React.useState('')
  const [form, setForm] = React.useState({
    name: '',
    employeeNo: '',
    groupName: '',
    phone: '',
    wageBase: '',
    insuranceTypes: ['pension', 'medical', 'injury', 'unemployment'] as string[],
  })

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const query = new URLSearchParams()
      if (keyword.trim()) query.set('q', keyword.trim())
      if (status) query.set('status', status)
      const data = await api<EmployeeRow[]>(`${BASE}/employees?${query.toString()}`)
      setRows(data)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('employeeLoadFail')))
    } finally {
      setLoading(false)
    }
  }, [keyword, status])

  React.useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    if (!form.name.trim()) {
      toast.error(t('nameRequired'))
      return
    }
    try {
      await api(`${BASE}/employees`, {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          employeeNo: form.employeeNo,
          groupName: form.groupName,
          phone: form.phone,
          wageBase: form.wageBase ? Number(form.wageBase) : 0,
          insuranceTypes: form.insuranceTypes,
        }),
      })
      toast.success(t('employeeAdded'))
      setForm({ ...form, name: '', employeeNo: '', phone: '', wageBase: '' })
      await load()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('addFail')))
    }
  }

  const stop = async (id: string) => {
    try {
      await api(`${BASE}/employees/${id}/stop`, {
        method: 'POST',
        body: JSON.stringify({ leftMonth: thisMonth() }),
      })
      toast.success(t('markedStopped'))
      await load()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('stopFail')))
    }
  }

  const runImport = async () => {
    const lines = importText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) {
      toast.error(t('pasteFirst'))
      return
    }
    const rowsPayload = lines.map((line) => {
      const [name, employeeNo, groupName, phone, wageBase, types] = line.split(/\t|,/)
      return {
        name: (name ?? '').trim(),
        employeeNo: (employeeNo ?? '').trim(),
        groupName: (groupName ?? '').trim(),
        phone: (phone ?? '').trim(),
        wageBase: Number((wageBase ?? '0').trim() || 0),
        insuranceTypes: (types ?? '')
          .split(/[、|/]/)
          .map((item) => item.trim())
          .filter((item) => INSURANCE_OPTIONS.some((option) => option.key === item)),
      }
    })
    try {
      const result = await api<{ created: number; updated: number; skipped: number }>(
        `${BASE}/employees/import`,
        { method: 'POST', body: JSON.stringify({ rows: rowsPayload }) },
      )
      toast.success(
        t('importDone', {
          created: result.created,
          updated: result.updated,
          skipped: result.skipped,
        }),
      )
      setImportText('')
      setImportOpen(false)
      await load()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('importFail')))
    }
  }

  const exportRows = async () => {
    try {
      const token = useAuthStore.getState().token
      const res = await fetch(`${BASE}/employees/export`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      if (!res.ok) throw new Error(t('exportFail'))
      const text = await res.text()
      downloadText(t('exportFile', { month: thisMonth() }), text, true)
      toast.success(t('exported'))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('exportFail')))
    }
  }

  const columns: Column<EmployeeRow>[] = [
    { key: 'name', title: t('colName'), render: (row) => row.name },
    { key: 'employeeNo', title: t('colEmployeeNo'), render: (row) => row.employeeNo || '—' },
    { key: 'groupName', title: t('colGroup'), render: (row) => row.groupName || '—' },
    {
      key: 'insuranceLabels',
      title: t('colInsurance'),
      render: (row) => row.insuranceLabels.join('、') || '—',
    },
    { key: 'wageBase', title: t('colWage'), render: (row) => `¥ ${money(row.wageBase)}` },
    { key: 'status', title: t('colStatus'), render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'joinedMonth', title: t('colJoinedMonth'), render: (row) => row.joinedMonth ?? '—' },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex gap-1">
          {row.status === 'active' ? (
            <Button
              variant="bare"
              size="auto"
              className={btnGhost}
              onClick={() => void stop(row.id)}
            >
              {t('stopAction')}
            </Button>
          ) : (
            <span className="text-label text-muted-foreground">{t('stoppedStatus')}</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          wrapperClassName="w-52 shrink-0"
        />
        <NativeSelect
          className={`${field} h-8`}
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | 'active' | 'stopped')}
        >
          <option value="">{t('allStatus')}</option>
          <option value="active">{t('statusActive')}</option>
          <option value="stopped">{t('statusStopped')}</option>
        </NativeSelect>
        <Button
          aria-label={t('refreshEmployees')}
          size="icon-sm"
          variant="ghost"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setImportOpen((v) => !v)}>
          <Upload className="mr-1 h-3.5 w-3.5" />
          {t('batchImport')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => void exportRows()}>
          <Download className="mr-1 h-3.5 w-3.5" />
          {t('exportBtn')}
        </Button>
      </div>

      {importOpen ? (
        <div className="rounded-md bg-surface-muted p-2">
          <p className="text-label text-muted-foreground">{t('importHint')}</p>
          <Textarea
            className={`font-[weight:inherit] ${field} mt-1 h-24 w-full font-mono text-label`}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={t('importPlaceholder')}
          />
          <div className="mt-1 flex gap-2">
            <Button size="sm" onClick={() => void runImport()}>
              {t('startImport')}
            </Button>
            <Button size="sm" variant="tertiary" onClick={() => setImportOpen(false)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-muted p-2">
        <label className="text-label">
          {t('colName')}
          <Input
            className={`${field} mt-1 h-8 w-28`}
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
          />
        </label>
        <label className="text-label">
          {t('colEmployeeNo')}
          <Input
            className={`${field} mt-1 h-8 w-28`}
            value={form.employeeNo}
            onChange={(e) => setForm((s) => ({ ...s, employeeNo: e.target.value }))}
          />
        </label>
        <label className="text-label">
          {t('colGroup')}
          <Input
            className={`${field} mt-1 h-8 w-24`}
            value={form.groupName}
            onChange={(e) => setForm((s) => ({ ...s, groupName: e.target.value }))}
          />
        </label>
        <label className="text-label">
          {t('fieldPhone')}
          <Input
            className={`${field} mt-1 h-8 w-32`}
            value={form.phone}
            onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
          />
        </label>
        <label className="text-label">
          {t('colWage')}
          <Input
            className={`${field} mt-1 h-8 w-28`}
            value={form.wageBase}
            onChange={(e) => setForm((s) => ({ ...s, wageBase: e.target.value }))}
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {INSURANCE_OPTIONS.map((option) => {
            const active = form.insuranceTypes.includes(option.key)
            return (
              <Button
                key={option.key}
                size="sm"
                variant={active ? 'default' : 'outline'}
                onClick={() =>
                  setForm((s) => ({
                    ...s,
                    insuranceTypes: active
                      ? s.insuranceTypes.filter((item) => item !== option.key)
                      : [...s.insuranceTypes, option.key],
                  }))
                }
              >
                {t(option.label)}
              </Button>
            )
          })}
        </div>
        <Button size="sm" onClick={() => void create()}>
          <UserPlus className="mr-1 h-3.5 w-3.5" />
          {t('addEmployee')}
        </Button>
      </div>

      <DataTable<EmployeeRow>
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        emptyState={t('employeeEmpty')}
      />
    </div>
  )
}

/* ── 缴费工资申报 ────────────────────────────────────────── */

function WagePanel({ period, onChanged }: { period: string; onChanged: () => Promise<void> }) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [rows, setRows] = React.useState<WageDeclarationRow[]>([])
  const [kind, setKind] = React.useState<'annual' | 'adjust' | 'monthly'>('annual')
  const [detail, setDetail] = React.useState<{ id: string; items: WageItem[] } | null>(null)
  const [savingId, setSavingId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const data = await api<WageDeclarationRow[]>(`${BASE}/wage-declarations?period=${period}`)
      setRows(data)
    } catch (err) {
      toast.error(toFriendlyOr(err, t('wageLoadFail')))
    }
  }, [period])

  React.useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    try {
      await api(`${BASE}/wage-declarations`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: period, kind }),
      })
      toast.success(t('wageGenerated'))
      await load()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('generateFail')))
    }
  }

  const openDetail = async (id: string) => {
    try {
      const data = await api<{ declaration: WageDeclarationRow; items: WageItem[] }>(
        `${BASE}/wage-declarations/${id}`,
      )
      setDetail({ id, items: data.items })
    } catch (err) {
      toast.error(toFriendlyOr(err, t('detailLoadFail')))
    }
  }

  const saveItem = async (item: WageItem, value: string) => {
    setSavingId(item.id)
    try {
      await api(`${BASE}/wage-items/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ wageBase: Number(value || 0) }),
      })
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((row) =>
                row.id === item.id ? { ...row, wageBase: money(value) } : row,
              ),
            }
          : prev,
      )
      toast.success(t('saved'))
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFail')))
    } finally {
      setSavingId(null)
    }
  }

  const submit = async (id: string, officialRef: string) => {
    if (!officialRef.trim()) {
      toast.error(t('refRequired'))
      return
    }
    try {
      await api(`${BASE}/wage-declarations/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ officialRef }),
      })
      toast.success(t('refRegistered'))
      await load()
      await onChanged()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('registerFail')))
    }
  }

  const columns: Column<WageDeclarationRow>[] = [
    { key: 'periodMonth', title: t('colPeriod'), render: (row) => row.periodMonth },
    { key: 'kindLabel', title: t('colKind'), render: (row) => row.kindLabel },
    { key: 'itemCount', title: t('colCount'), render: (row) => row.itemCount },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => (
        <Badge status={row.status === 'submitted' ? t('statusSubmitted') : t('statusDraft')} />
      ),
    },
    { key: 'officialRef', title: t('colOfficialRef'), render: (row) => row.officialRef || '—' },
    {
      key: 'actions',
      title: t('colActions'),
      render: (row) => (
        <div className="flex gap-1">
          <Button
            variant="bare"
            size="auto"
            className={btnGhost}
            onClick={() => void openDetail(row.id)}
          >
            {t('viewDetail')}
          </Button>
          {row.status !== 'submitted' ? (
            <InlineRefInput onSubmit={(ref) => void submit(row.id, ref)} />
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          className={`${field} h-8`}
          value={kind}
          onChange={(e) => setKind(e.target.value as 'annual' | 'adjust' | 'monthly')}
        >
          {WAGE_KINDS.map((item) => (
            <option key={item.key} value={item.key}>
              {t(item.label)}
            </option>
          ))}
        </NativeSelect>
        <Button size="sm" onClick={() => void create()}>
          {t('generateBtn')}
        </Button>
        <span className="text-label text-muted-foreground">{t('generateHint')}</span>
      </div>

      <DataTable<WageDeclarationRow>
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        emptyState={t('wageEmpty', { period })}
      />

      {detail ? (
        <div className="rounded-md bg-surface-muted p-2">
          <div className="flex items-center justify-between">
            <p className="text-label font-medium">
              {t('detailTitle', { count: detail.items.length })}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>
              {t('collapse')}
            </Button>
          </div>
          <div className="mt-1 max-h-72 overflow-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-size-caption">{t('colName')}</th>
                  <th className="px-2 py-1 text-left text-size-caption">{t('colEmployeeNo')}</th>
                  <th className="px-2 py-1 text-left text-size-caption">{t('colPrevWage')}</th>
                  <th className="px-2 py-1 text-left text-size-caption">{t('colDeclareWage')}</th>
                  <th className="px-2 py-1 text-left text-size-caption">{t('colActions')}</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <WageItemRow
                    key={item.id}
                    item={item}
                    saving={savingId === item.id}
                    onSave={(value) => void saveItem(item, value)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function WageItemRow({
  item,
  saving,
  onSave,
}: {
  item: WageItem
  saving: boolean
  onSave: (value: string) => void
}) {
  const t = useTranslations('socialInsuranceWorkbench')
  const [value, setValue] = React.useState(item.wageBase)
  return (
    <tr>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{item.employeeName}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{item.employeeNo || '—'}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{money(item.previousWage)}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">
        <Input
          className={`${field} h-7 w-28`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">
        <Button size="sm" variant="outline" disabled={saving} onClick={() => onSave(value)}>
          {t('saveBtn')}
        </Button>
      </td>
    </tr>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
