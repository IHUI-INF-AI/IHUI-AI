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

import * as React from 'react'
import { toast } from 'sonner'
import { Download, RefreshCw, Upload, UserPlus } from 'lucide-react'

import { Button, Textarea, NativeSelect } from '@ihui/ui-react'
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
import type { EmployeeRow, Overview, TabKey, WageDeclarationRow, WageItem } from './unit-workbench-shared'
import { InlineRefInput } from './inline-ref-input'
import { DeclarePanel, VoucherPanel } from './unit-workbench-settle'
import { UnitOfficialPanel } from './unit-official-panel'

export function UnitWorkbench() {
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
      toast.error(err instanceof Error ? err.message : '业务台数据加载失败')
    } finally {
      setLoading(false)
    }
  }, [period])

  React.useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  return (
    <Card
      title="单位业务台"
      actions={
        <div className="flex items-center gap-2">
          <input
            type="month"
            className={`${field} h-8`}
            value={period}
            onChange={(e) => setPeriod(e.target.value || thisMonth())}
          />
          <Button size="sm" variant="ghost" onClick={() => void loadOverview()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      }
    >
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        <div>
          <p className="text-label text-muted-foreground">在职 / 停缴</p>
          <p className="text-title font-semibold">
            {overview?.activeCount ?? 0} / {overview?.stoppedCount ?? 0}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">本期申报</p>
          <p className="text-title font-semibold">
            {overview?.declarations[0]
              ? `¥ ${money(overview.declarations[0].totalAmount)}`
              : '未生成'}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">本期缴款</p>
          <p className="text-title font-semibold">
            {overview?.payments[0] ? overview.payments[0].statusLabel : '无'}
          </p>
        </div>
        <div>
          <p className="text-label text-muted-foreground">有效三方协议</p>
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
            {item.label}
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
      toast.error(err instanceof Error ? err.message : '职工档案加载失败')
    } finally {
      setLoading(false)
    }
  }, [keyword, status])

  React.useEffect(() => {
    void load()
  }, [load])

  const create = async () => {
    if (!form.name.trim()) {
      toast.error('请填写职工姓名')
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
      toast.success('已新增职工')
      setForm({ ...form, name: '', employeeNo: '', phone: '', wageBase: '' })
      await load()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '新增失败')
    }
  }

  const stop = async (id: string) => {
    try {
      await api(`${BASE}/employees/${id}/stop`, {
        method: 'POST',
        body: JSON.stringify({ leftMonth: thisMonth() }),
      })
      toast.success('已标记停缴')
      await load()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '停缴失败')
    }
  }

  const runImport = async () => {
    const lines = importText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) {
      toast.error('请先粘贴要导入的职工')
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
        `导入完成：新增 ${result.created}，更新 ${result.updated}，跳过 ${result.skipped}`,
      )
      setImportText('')
      setImportOpen(false)
      await load()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '导入失败')
    }
  }

  const exportRows = async () => {
    try {
      const token = useAuthStore.getState().token
      const res = await fetch(`${BASE}/employees/export`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      if (!res.ok) throw new Error('导出失败')
      const text = await res.text()
      downloadText(`职工参保档案-${thisMonth()}.tsv`, text, true)
      toast.success('已导出当前档案')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '导出失败')
    }
  }

  const columns: Column<EmployeeRow>[] = [
    { key: 'name', title: '姓名', render: (row) => row.name },
    { key: 'employeeNo', title: '人员编号', render: (row) => row.employeeNo || '—' },
    { key: 'groupName', title: '分组', render: (row) => row.groupName || '—' },
    {
      key: 'insuranceLabels',
      title: '险种',
      render: (row) => row.insuranceLabels.join('、') || '—',
    },
    { key: 'wageBase', title: '缴费工资', render: (row) => `¥ ${money(row.wageBase)}` },
    { key: 'status', title: '状态', render: (row) => <Badge status={row.statusLabel} /> },
    { key: 'joinedMonth', title: '参保月份', render: (row) => row.joinedMonth ?? '—' },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex gap-1">
          {row.status === 'active' ? (
            <button className={btnGhost} onClick={() => void stop(row.id)}>
              停缴
            </button>
          ) : (
            <span className="text-label text-muted-foreground">已停缴</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className={`${field} h-8 w-52`}
          placeholder="姓名 / 人员编号 / 手机号"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <NativeSelect
          className={`${field} h-8`}
          value={status}
          onChange={(e) => setStatus(e.target.value as '' | 'active' | 'stopped')}
        >
          <option value="">全部状态</option>
          <option value="active">参保中</option>
          <option value="stopped">停止缴费</option>
        </NativeSelect>
        <Button size="sm" variant="ghost" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setImportOpen((v) => !v)}>
          <Upload className="mr-1 h-3.5 w-3.5" />
          批量导入
        </Button>
        <Button size="sm" variant="outline" onClick={() => void exportRows()}>
          <Download className="mr-1 h-3.5 w-3.5" />
          导出
        </Button>
      </div>

      {importOpen ? (
        <div className="rounded-md bg-surface-muted p-2">
          <p className="text-label text-muted-foreground">
            每行一名职工，列顺序：姓名、人员编号、分组、手机号、缴费工资、险种（pension/medical
            等，可用顿号连接）。人员编号相同视为更新。
          </p>
          <Textarea
            className={`font-[weight:inherit] ${field} mt-1 h-24 w-full font-mono text-label`}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={'张三\t001\t总部\t13800000000\t6000\tpension、medical'}
          />
          <div className="mt-1 flex gap-2">
            <Button size="sm" onClick={() => void runImport()}>
              开始导入
            </Button>
            <Button size="sm" variant="outline" onClick={() => setImportOpen(false)}>
              取消
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-muted p-2">
        <label className="text-label">
          姓名
          <input
            className={`${field} mt-1 h-8 w-28`}
            value={form.name}
            onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
          />
        </label>
        <label className="text-label">
          人员编号
          <input
            className={`${field} mt-1 h-8 w-28`}
            value={form.employeeNo}
            onChange={(e) => setForm((s) => ({ ...s, employeeNo: e.target.value }))}
          />
        </label>
        <label className="text-label">
          分组
          <input
            className={`${field} mt-1 h-8 w-24`}
            value={form.groupName}
            onChange={(e) => setForm((s) => ({ ...s, groupName: e.target.value }))}
          />
        </label>
        <label className="text-label">
          手机号
          <input
            className={`${field} mt-1 h-8 w-32`}
            value={form.phone}
            onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
          />
        </label>
        <label className="text-label">
          缴费工资
          <input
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
                {option.label}
              </Button>
            )
          })}
        </div>
        <Button size="sm" onClick={() => void create()}>
          <UserPlus className="mr-1 h-3.5 w-3.5" />
          新增职工
        </Button>
      </div>

      <DataTable<EmployeeRow>
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        emptyState="还没有职工档案。可先新增一人，或把人事名册按模板批量导入。"
      />
    </div>
  )
}

/* ── 缴费工资申报 ────────────────────────────────────────── */

function WagePanel({ period, onChanged }: { period: string; onChanged: () => Promise<void> }) {
  const [rows, setRows] = React.useState<WageDeclarationRow[]>([])
  const [kind, setKind] = React.useState<'annual' | 'adjust' | 'monthly'>('annual')
  const [detail, setDetail] = React.useState<{ id: string; items: WageItem[] } | null>(null)
  const [savingId, setSavingId] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    try {
      const data = await api<WageDeclarationRow[]>(`${BASE}/wage-declarations?period=${period}`)
      setRows(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '申报单加载失败')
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
      toast.success('已按在职职工生成申报单')
      await load()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成失败')
    }
  }

  const openDetail = async (id: string) => {
    try {
      const data = await api<{ declaration: WageDeclarationRow; items: WageItem[] }>(
        `${BASE}/wage-declarations/${id}`,
      )
      setDetail({ id, items: data.items })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '明细加载失败')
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
      toast.success('已保存')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      setSavingId(null)
    }
  }

  const submit = async (id: string, officialRef: string) => {
    if (!officialRef.trim()) {
      toast.error('请填写官方受理编号')
      return
    }
    try {
      await api(`${BASE}/wage-declarations/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ officialRef }),
      })
      toast.success('已登记受理编号，工资基数写回职工档案')
      await load()
      await onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '登记失败')
    }
  }

  const columns: Column<WageDeclarationRow>[] = [
    { key: 'periodMonth', title: '账期', render: (row) => row.periodMonth },
    { key: 'kindLabel', title: '类型', render: (row) => row.kindLabel },
    { key: 'itemCount', title: '人数', render: (row) => row.itemCount },
    {
      key: 'status',
      title: '状态',
      render: (row) => <Badge status={row.status === 'submitted' ? '已提交' : '草稿'} />,
    },
    { key: 'officialRef', title: '官方受理编号', render: (row) => row.officialRef || '—' },
    {
      key: 'actions',
      title: '操作',
      render: (row) => (
        <div className="flex gap-1">
          <button className={btnGhost} onClick={() => void openDetail(row.id)}>
            查看明细
          </button>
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
              {item.label}
            </option>
          ))}
        </NativeSelect>
        <Button size="sm" onClick={() => void create()}>
          按在职职工生成申报单
        </Button>
        <span className="text-label text-muted-foreground">
          生成后逐人核对基数，再到电子税务局提交并回填受理编号。
        </span>
      </div>

      <DataTable<WageDeclarationRow>
        columns={columns}
        data={rows}
        rowKey={(row) => row.id}
        emptyState={`${period} 还没有工资申报单。年度申报一般在一月至二月办理。`}
      />

      {detail ? (
        <div className="rounded-md bg-surface-muted p-2">
          <div className="flex items-center justify-between">
            <p className="text-label font-medium">申报明细（{detail.items.length} 人）</p>
            <Button size="sm" variant="ghost" onClick={() => setDetail(null)}>
              收起
            </Button>
          </div>
          <div className="mt-1 max-h-72 overflow-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="px-2 py-1 text-left text-size-caption">姓名</th>
                  <th className="px-2 py-1 text-left text-size-caption">人员编号</th>
                  <th className="px-2 py-1 text-left text-size-caption">原基数</th>
                  <th className="px-2 py-1 text-left text-size-caption">申报基数</th>
                  <th className="px-2 py-1 text-left text-size-caption">操作</th>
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
  const [value, setValue] = React.useState(item.wageBase)
  return (
    <tr>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{item.employeeName}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{item.employeeNo || '—'}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">{money(item.previousWage)}</td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">
        <input
          className={`${field} h-7 w-28`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </td>
      <td className="font-[weight:inherit] px-2 py-1 text-label">
        <Button size="sm" variant="outline" disabled={saving} onClick={() => onSave(value)}>
          保存
        </Button>
      </td>
    </tr>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
