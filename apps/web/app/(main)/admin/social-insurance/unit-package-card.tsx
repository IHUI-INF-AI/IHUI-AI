// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单位社保办理包面板(2026-12-14)。
 *
 * 它把“申报前必须核对的事实”从接口搬到真实页面:
 * 在职人数、逐人基数、五险一金应缴、阻断项和导出底稿。
 * 页面不提供一键代报/代缴,避免把内部测算误当成官方申报。
 */
import * as React from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Download, RefreshCw, UserPlus } from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Card, Empty, downloadText, field } from '../hr-lifecycle/ui'
import { UnitReceiptCard } from './unit-receipt-card'
import { UnitOfficialCard } from './unit-official-card'

interface UnitAmounts {
  pensionEmployer: string
  pensionEmployee: string
  medicalEmployer: string
  medicalEmployee: string
  unemploymentEmployer: string
  unemploymentEmployee: string
  injuryEmployer: string
  fundEmployer: string
  fundEmployee: string
  employeeTotal: string
  employerTotal: string
  total: string
}

interface UnitEmployee {
  id: string
  employeeNo: string
  name: string
  idNumberMasked: string | null
  hireDate: string | null
  status: string
  changeType: string | null
  changeStatus: string | null
  regionName: string | null
  insuranceBase: string | null
  fundBase: string | null
  baseSource: 'change' | 'salary' | 'none'
  payable: boolean
  amounts: UnitAmounts | null
  issues: string[]
}

interface UnitPackage {
  period: string
  region: string | null
  rateYear: number
  generatedAt: string
  headcount: number
  employees: UnitEmployee[]
  changes: Array<{
    employeeId: string
    name: string
    employeeNo: string
    changeType: string
    status: string
    platformRef: string | null
  }>
  summary: {
    activeCount: number
    payableCount: number
    employeeTotal: string
    employerTotal: string
    total: string
    byInsurance: Record<string, { employee: string; employer: string }>
  }
  checks: Array<{
    code: string
    level: 'block' | 'warn'
    message: string
    employeeIds?: string[]
  }>
  capabilities: Array<{
    key: string
    label: string
    status: 'ready' | 'blocked' | 'manual'
    detail: string
  }>
  disclaimer: string
}

function currentMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`
}

function statusText(row: UnitEmployee): string {
  if (row.changeType === 'decrease') return '减员'
  if (row.changeType === 'increase') return '增员'
  if (row.payable && row.amounts) return '应缴'
  return '不计'
}

export function UnitPackageCard({
  defaultPeriod,
  region,
}: {
  defaultPeriod?: string
  region?: string | null
}) {
  const [period, setPeriod] = React.useState(defaultPeriod || currentMonth())
  const [data, setData] = React.useState<UnitPackage | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const requestId = React.useRef(0)

  const load = React.useCallback(
    async (nextPeriod: string) => {
      if (!nextPeriod) return
      const id = ++requestId.current
      setLoading(true)
      setError(null)
      try {
        const query = new URLSearchParams({ period: nextPeriod })
        if (region) query.set('region', region)
        const result = await api<UnitPackage>(
          `/api/social-insurance/unit/package?${query.toString()}`,
        )
        if (id === requestId.current) setData(result)
      } catch (err) {
        if (id === requestId.current) {
          const message = err instanceof Error ? err.message : '读取单位办理包失败'
          setError(message)
          setData(null)
          toast.error(message)
        }
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    },
    [region],
  )

  React.useEffect(() => {
    void load(period)
  }, [period, load])

  const exportCsv = () => {
    if (!data) return
    const header = [
      '工号',
      '姓名',
      '证件尾号',
      '参保地',
      '社保基数',
      '公积金基数',
      '单位应缴',
      '个人应缴',
      '合计',
      '状态',
      '问题',
    ]
    const lines = data.employees.map((row) => [
      row.employeeNo,
      row.name,
      row.idNumberMasked ?? '未录',
      row.regionName ?? data.region ?? '',
      row.insuranceBase ?? '',
      row.fundBase ?? '',
      row.amounts?.employerTotal ?? '',
      row.amounts?.employeeTotal ?? '',
      row.amounts?.total ?? '',
      statusText(row),
      row.issues.join('；'),
    ])
    const csv = [header, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n')
    downloadText(`单位社保办理包-${data.period}.csv`, csv, true)
    toast.success('办理包已导出')
  }

  const blocking = data?.checks.filter((check) => check.level === 'block') ?? []
  const warnings = data?.checks.filter((check) => check.level === 'warn') ?? []
  const visibleEmployees = data?.employees.slice(0, 200) ?? []

  const employeeColumns: Column<UnitEmployee>[] = [
    { key: 'employeeNo', title: '工号', render: (row) => row.employeeNo },
    { key: 'name', title: '姓名', render: (row) => row.name },
    { key: 'idNumberMasked', title: '证件尾号', render: (row) => row.idNumberMasked ?? '未录' },
    {
      key: 'regionName',
      title: '参保地',
      render: (row) => row.regionName ?? data?.region ?? '—',
    },
    { key: 'insuranceBase', title: '社保基数', render: (row) => row.insuranceBase ?? '—' },
    { key: 'fundBase', title: '公积金基数', render: (row) => row.fundBase ?? '—' },
    {
      key: 'employerTotal',
      title: '单位应缴',
      render: (row) => (row.amounts ? `¥ ${row.amounts.employerTotal}` : '—'),
    },
    {
      key: 'employeeTotal',
      title: '个人应缴',
      render: (row) => (row.amounts ? `¥ ${row.amounts.employeeTotal}` : '—'),
    },
    {
      key: 'total',
      title: '合计',
      render: (row) => (row.amounts ? `¥ ${row.amounts.total}` : '—'),
    },
    { key: 'status', title: '状态', render: (row) => statusText(row) },
    {
      key: 'issues',
      title: '问题',
      render: (row) => (row.issues.length ? row.issues.join('；') : '—'),
    },
  ]

  return (
    <Card
      title="单位办理包"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            className={field}
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
            aria-label="办理账期"
          />
          <Button size="sm" variant="ghost" onClick={() => void load(period)} disabled={loading}>
            <RefreshCw className={`mr-1 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
          <Button size="sm" variant="outline" onClick={exportCsv} disabled={!data}>
            <Download className="mr-1 h-3.5 w-3.5" />
            导出底稿
          </Button>
        </div>
      }
    >
      {loading && !data ? (
        <p className="py-4 text-center text-label text-muted-foreground">正在汇总员工与费率…</p>
      ) : error ? (
        <div className="rounded-md border border-stroke-danger/30 bg-destructive/10 p-3 text-label text-destructive">
          {error}
        </div>
      ) : !data ? (
        <Empty text="选择账期后读取单位办理包" />
      ) : (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-md border border-stroke-subtle p-2">
              <p className="text-label text-muted-foreground">在职人数</p>
              <p className="text-title font-semibold">{data.headcount} 人</p>
            </div>
            <div className="rounded-md border border-stroke-subtle p-2">
              <p className="text-label text-muted-foreground">应缴人数</p>
              <p className="text-title font-semibold">{data.summary.payableCount} 人</p>
            </div>
            <div className="rounded-md border border-stroke-subtle p-2">
              <p className="text-label text-muted-foreground">单位合计</p>
              <p className="text-title font-semibold">¥ {data.summary.employerTotal}</p>
            </div>
            <div className="rounded-md border border-stroke-subtle p-2">
              <p className="text-label text-muted-foreground">个人合计</p>
              <p className="text-title font-semibold">¥ {data.summary.employeeTotal}</p>
            </div>
            <div className="rounded-md border border-stroke-subtle p-2">
              <p className="text-label text-muted-foreground">单位+个人</p>
              <p className="text-title font-semibold">¥ {data.summary.total}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
            <span>
              账期 {data.period} · {data.region ?? '未配置参保地'} · {data.rateYear} 年费率
            </span>
            <span>本月增减员 {data.changes.length} 条</span>
            <span>
              待平台申报 {data.changes.filter((row) => row.status === 'pending').length} 条
            </span>
          </div>

          {blocking.length === 0 && warnings.length === 0 ? (
            <div className="flex items-center gap-1.5 rounded-md border border-stroke-success/30 bg-success/10 p-2 text-label text-success">
              <CheckCircle2 className="h-3.5 w-3.5" />
              申报前核对通过，可以生成官方申报底稿。
            </div>
          ) : (
            <div className="space-y-1">
              {[...blocking, ...warnings].map((check) => (
                <div
                  key={check.code}
                  className={`flex items-start gap-1.5 rounded-md border border-stroke-default p-2 text-label ${
                    check.level === 'block'
                      ? 'border-stroke-danger/30 bg-destructive/10 text-destructive'
                      : 'border-stroke-warning/30 bg-warning/10 text-warning'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {check.level === 'block' ? '阻断：' : '提醒：'}
                    {check.message}
                  </span>
                </div>
              ))}
            </div>
          )}

          <DataTable<UnitEmployee>
            columns={employeeColumns}
            data={visibleEmployees}
            rowKey={(row) => row.id}
            emptyState={
              <div className="py-2">
                <Empty text="账期内没有在职员工或增减员记录。" />
                <p className="mb-2 text-label text-muted-foreground">
                  办理包从人事员工主档和薪资配置取数，先在人事档案建员工并补社保基数。
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    window.open('/admin/hr-lifecycle', '_blank', 'noopener,noreferrer')
                  }
                >
                  <UserPlus className="mr-1 h-3.5 w-3.5" />
                  去人事档案建员工
                </Button>
              </div>
            }
          />
          {data.employees.length > visibleEmployees.length && (
            <p className="text-label text-muted-foreground">
              页面只展示前 200 人，导出底稿包含全部 {data.employees.length} 人。
            </p>
          )}

          <div className="grid gap-2 text-label text-muted-foreground sm:grid-cols-2 xl:grid-cols-3">
            {data.capabilities.map((cap) => (
              <p key={cap.key}>
                <span className="font-medium text-foreground">{cap.label}</span>
                {' · '}
                {cap.status === 'ready'
                  ? '已就绪'
                  : cap.status === 'blocked'
                    ? '待补齐'
                    : '官方办理'}
              </p>
            ))}
          </div>

          <p className="text-label text-muted-foreground">{data.disclaimer}</p>
        </div>
      )}
      <UnitOfficialCard period={period} />
      <UnitReceiptCard period={period} />
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
