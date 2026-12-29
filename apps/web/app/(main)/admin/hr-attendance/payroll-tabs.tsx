// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 薪资 tab 组件集(2026-11-13 立,HR-5 端到端打通)。
 * 从 hr-attendance 主页面拆出,保持主页面 <600 行。
 * 三个面板:
 *   · MonthlyTab    月结生成 + 查询(前置:考勤数据已导入)
 *   · SalaryConfigTab 员工薪资 / 社保费率 / 个税扣除 配置入口
 *   · PayrollTab    一键算薪 + 工资单查看 + 状态推进
 */

import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { type useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { BookOpen, Calculator, Download, RotateCcw, Play, TriangleAlert } from 'lucide-react'

import { HasPermi } from '@/components/auth/HasPermi'
import { Button, Input, StatusPill } from '@ihui/ui-react'
import { apiOrThrow as api, fetchRaw } from '@/lib/api'
import { PERM } from './helpers'
import { DataTable } from '@/components/data/DataTable'

const HR_SETTLE = '/api/hr-settle'
const HR_PAYROLL = '/api/hr-payroll'
const HR_SAL_CFG = '/api/hr-salary-config'
const PAY_PERM = 'hr:payroll'

const inputCls =
  'rounded-md border border-line-container bg-background px-2 py-1 text-sm focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus'

type TFunc = ReturnType<typeof useTranslations>

// ---------------------------------------------------------------------------
// 月结生成
// ---------------------------------------------------------------------------

interface MonthlyResult {
  periodMonth: string
  employees: number
  inserted: number
  updated: number
  skippedSigned: number
}

export function MonthlyTab({ t }: { t: TFunc }) {
  const qc = useQueryClient()
  const [month, setMonth] = React.useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [overwriteSigned, setOverwriteSigned] = React.useState(false)
  const [result, setResult] = React.useState<MonthlyResult | null>(null)

  const buildMut = useMutation({
    mutationFn: () =>
      api<MonthlyResult>(`${HR_SETTLE}/monthly`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: month, overwriteSigned }),
      }),
    onSuccess: (d) => {
      setResult(d as MonthlyResult)
      toast.success(t('monthlyBuilt'))
      qc.invalidateQueries({ queryKey: ['hr', 'monthly'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 section-title">
        <Play className="h-4 w-4 text-primary" />
        {t('tabMonthly')}
      </h2>
      <p className="text-body text-muted-foreground">{t('monthlyHint')}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colMonth')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-1 text-body">
          <input
            type="checkbox"
            checked={overwriteSigned}
            onChange={(e) => setOverwriteSigned(e.target.checked)}
          />
          {t('overwriteSigned')}
        </label>
        <HasPermi code={`${PERM}:manage`}>
          <Button size="sm" disabled={buildMut.isPending} onClick={() => buildMut.mutate()}>
            {t('generateMonthly')}
          </Button>
        </HasPermi>
      </div>
      {result && (
        <div className="rounded-lg bg-muted/50 px-4 py-3 text-body">
          <div className="font-medium">{t('monthlyResult')}</div>
          <div className="font-[weight:inherit] mt-1 grid grid-cols-2 gap-x-6 gap-y-1 text-body">
            <span>{t('colPeriodMonth')}:</span>
            <span>{result.periodMonth}</span>
            <span>{t('colTotalEmployees')}:</span>
            <span>{result.employees}</span>
            <span>{t('colInserted')}:</span>
            <span>{result.inserted}</span>
            <span>{t('colUpdated')}:</span>
            <span>{result.updated}</span>
            <span>{t('colSkippedSigned')}:</span>
            <span>{result.skippedSigned}</span>
          </div>
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// 工资单
// ---------------------------------------------------------------------------

interface PayrollPeriod {
  id: string
  periodMonth: string
  status: string
}

interface PayrollItem {
  employeeName: string | null
  employeeNo: string | null
  baseSalary: string
  otAmount: string
  allowance: string
  attendanceDeduction: string
  grossPay: string
  insurancePersonal: string
  housingFundPersonal: string
  incomeTax: string
  netPay: string
  breakdown: {
    steps?: Record<string, number>
    warnings?: string[]
  } | null
}

export function PayrollTab({ t }: { t: TFunc }) {
  const qc = useQueryClient()
  const [month, setMonth] = React.useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [regionName, setRegionName] = React.useState('')
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  // 周期列表
  const periodsQuery = useQuery({
    queryKey: ['hr', 'payrollPeriods'],
    queryFn: () => api<PayrollPeriod[]>(`${HR_PAYROLL}/periods`),
  })

  // 工资单
  const itemsQuery = useQuery({
    queryKey: ['hr', 'payrollItems', month],
    enabled: Boolean(month),
    queryFn: () =>
      api<{ count: number; totalGross: number; totalNet: number; rows: PayrollItem[] }>(
        `${HR_PAYROLL}/items?periodMonth=${month}`,
      ),
  })

  const calcMut = useMutation({
    mutationFn: () =>
      api(`${HR_PAYROLL}/calculate`, {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: month,
          regionName: regionName || undefined,
        }),
      }),
    onSuccess: () => {
      toast.success(t('payrollCalculated'))
      qc.invalidateQueries({ queryKey: ['hr', 'payrollItems', month] })
      qc.invalidateQueries({ queryKey: ['hr', 'payrollPeriods'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const statusMut = useMutation({
    mutationFn: (nextStatus: string) =>
      api(`${HR_PAYROLL}/status`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: month, status: nextStatus }),
      }),
    onSuccess: () => {
      toast.success(t('statusUpdated'))
      qc.invalidateQueries({ queryKey: ['hr', 'payrollPeriods'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 财务交割:生成某月薪资的财务凭证(算薪→记账联动,纯产出不入账)
  const [handoff, setHandoff] = React.useState<{
    balanced: boolean
    headcount: number
    entries: Array<{ group: string; account: string; direction: string; amount: string }>
    totals: Record<string, string>
  } | null>(null)
  const handoffMut = useMutation({
    mutationFn: () =>
      api<{
        balanced: boolean
        headcount: number
        entries: Array<{ group: string; account: string; direction: string; amount: string }>
        totals: Record<string, string>
      }>(`${HR_PAYROLL}/handoff`, { method: 'POST', body: JSON.stringify({ periodMonth: month }) }),
    onSuccess: (v) => {
      setHandoff(v)
      if (v.balanced) {
        toast.success(t('handoffGenerated'))
      } else {
        toast.error(t('handoffUnbalanced'))
      }
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 交割凭证单导出(Excel):fetchRaw 拿 Blob(自动带鉴权),ObjectURL 触发下载
  const [exporting, setExporting] = React.useState(false)
  const exportHandoff = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const blob = await fetchRaw(`${HR_PAYROLL}/handoff/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodMonth: month }),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `payroll-handoff-${month}.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (e) {
      toast.error(toFriendlyOr(e, t('handoffExportFailed')))
    } finally {
      setExporting(false)
    }
  }

  const items = itemsQuery.data?.rows ?? []
  const totalGross = itemsQuery.data?.totalGross ?? 0
  const totalNet = itemsQuery.data?.totalNet ?? 0

  // 当月周期状态:驱动按钮守卫,避免无效点击撞后端 409/409 锁定
  const currentPeriod = (periodsQuery.data ?? []).find((p) => p.periodMonth === month)
  const status = currentPeriod?.status
  // draft/calculated 可算;approved 除非 overwriteApproved 否则拒绝;paid 完全锁定
  const canCalc = status !== 'paid' && status !== 'approved'
  // 只能从 calculated → approved(未算过先审批没意义;已 approved/paid 不可重复)
  const canApprove = status === 'calculated'
  // 只能 approved → paid(跳过审批直接发钱要拦住)
  const canMarkPaid = status === 'approved'
  // 交割点 = approved(财务已审账);paid 完全锁定但凭证仍可查(只读)
  const canHandoff = status === 'approved' || status === 'paid'
  // 撤销算薪只对 draft 周期成立(后端 also 拒绝 calculated 及以上)
  const canRevert = status === 'draft'
  const revertMut = useMutation({
    mutationFn: () =>
      api<{ skipped: boolean; deletedItems: number; reason?: string }>(`${HR_PAYROLL}/revert`, {
        method: 'POST',
        body: JSON.stringify({ periodMonth: month }),
      }),
    onSuccess: (v) => {
      toast.success(t('revertDone', { count: v.deletedItems }))
      qc.invalidateQueries({ queryKey: ['hr', 'payrollItems', month] })
      qc.invalidateQueries({ queryKey: ['hr', 'payrollPeriods'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  // 算薪前体检:社保/公积金费率配置缺一档,引擎就会整月拒绝出单
  const yearOfMonth = month.slice(0, 4)
  const readyQuery = useQuery({
    queryKey: ['hr', 'insuranceReady', yearOfMonth, regionName],
    queryFn: () =>
      api<{
        ready: boolean
        effectiveYear: number
        regionName: string | null
        issues: string[]
        advisories: string[]
        roster: Array<{ regionName: string; effectiveYear: number; enabled: boolean }>
      }>(
        `${HR_SAL_CFG}/insurance/ready?effectiveYear=${yearOfMonth}` +
          (regionName ? `&regionName=${encodeURIComponent(regionName)}` : ''),
      ),
  })

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 section-title">
        <Calculator className="h-4 w-4 text-primary" />
        {t('tabPayroll')}
      </h2>

      {/* 操作栏 */}
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-[weight:inherit] text-body">
          {t('colMonth')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <label className="font-[weight:inherit] text-body">
          {t('colRegion')}
          <Input
            className={`${inputCls} h-auto w-auto`}
            value={regionName}
            onChange={(e) => setRegionName(e.target.value)}
            placeholder={t('phRegionOptional')}
          />
        </label>
        <HasPermi code={`${PAY_PERM}:manage`}>
          <Button
            size="sm"
            disabled={!canCalc || calcMut.isPending}
            onClick={() => calcMut.mutate()}
          >
            <Calculator className="mr-1 h-3 w-3" />
            {t('calculatePayroll')}
          </Button>
        </HasPermi>
        <HasPermi code={`${PAY_PERM}:manage`}>
          <Button
            size="sm"
            variant="outline"
            disabled={!canApprove || statusMut.isPending}
            onClick={() => statusMut.mutate('approved')}
          >
            {t('approvePayroll')}
          </Button>
        </HasPermi>
        <HasPermi code={`${PAY_PERM}:manage`}>
          <Button
            size="sm"
            variant="outline"
            disabled={!canMarkPaid || statusMut.isPending}
            onClick={() => statusMut.mutate('paid')}
          >
            {t('markPaid')}
          </Button>
        </HasPermi>
        <HasPermi code={`${PAY_PERM}:manage`}>
          <Button
            size="sm"
            variant="outline"
            disabled={!canHandoff || handoffMut.isPending}
            onClick={() => handoffMut.mutate()}
          >
            <BookOpen className="mr-1 h-3 w-3" />
            {t('generateHandoff')}
          </Button>
        </HasPermi>
        <HasPermi code={`${PAY_PERM}:manage`}>
          <Button
            size="sm"
            variant="outline"
            disabled={!canRevert || revertMut.isPending}
            onClick={() => revertMut.mutate()}
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            {t('revertPayroll')}
          </Button>
        </HasPermi>
        {readyQuery.data && (
          <StatusPill
            className={`ml-2 rounded-md px-2 py-0.5 text-label ${
              readyQuery.data.ready
                ? 'bg-success/10 text-success'
                : 'bg-destructive/10 text-destructive'
            }`}
          >
            {readyQuery.data.ready
              ? t('insuranceReadyChip')
              : t('insuranceNotReadyChip', { count: readyQuery.data.issues.length })}
          </StatusPill>
        )}
        {status && (
          <StatusPill
            className={`font-[weight:inherit] ml-2 rounded-md px-2 py-0.5 text-label ${
              status === 'paid'
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : status === 'approved'
                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                  : 'bg-muted text-muted-foreground'
            }`}
          >
            {status}
          </StatusPill>
        )}
      </div>

      {/* 算薪前体检:缺哪档费率/哪些参保地歧义,先修配置再算,免得整月被拒 */}
      {readyQuery.data && !readyQuery.data.ready && (
        <div className="font-[weight:inherit] space-y-1 rounded-lg bg-destructive/5 p-3 text-label">
          <div className="flex items-center gap-1 font-medium text-destructive">
            <TriangleAlert className="h-3.5 w-3.5" />
            {t('insuranceIssuesTitle')}
          </div>
          {readyQuery.data.issues.map((s, i) => (
            <div key={`i${i}`}>{s}</div>
          ))}
          {readyQuery.data.advisories.map((s, i) => (
            <div key={`a${i}`} className="text-muted-foreground">
              {s}
            </div>
          ))}
          {readyQuery.data.roster.length > 0 && (
            <div className="text-muted-foreground">
              {t('insuranceRoster', { count: readyQuery.data.roster.length })}
            </div>
          )}
        </div>
      )}

      {/* 财务交割凭证(算薪→记账联动,纯产出不入账) */}
      {handoff && (
        <div className="space-y-2 rounded-lg bg-muted/30 p-4 text-body">
          <div className="flex items-center gap-2 section-title-sm">
            <BookOpen className="h-4 w-4 text-primary" />
            {t('handoffTitle', { month })}
            <StatusPill
              className={`font-[weight:inherit] rounded-md px-2 py-0.5 text-label ${
                handoff.balanced
                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                  : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
              }`}
            >
              {handoff.balanced ? t('handoffBalanced') : t('handoffUnbalanced')}
            </StatusPill>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              disabled={exporting}
              onClick={exportHandoff}
            >
              <Download className="mr-1 h-3 w-3" />
              {exporting ? t('handoffExporting') : t('handoffExportExcel')}
            </Button>
          </div>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('handoffHeadcount', { count: handoff.headcount })} · {t('handoffDisclaimer')}
          </p>
          <DataTable<(typeof handoff.entries)[number]>
            columns={[
              { key: 'group', title: t('handoffGroup'), render: (e) => e.group },
              { key: 'account', title: t('handoffAccount'), render: (e) => e.account },
              { key: 'direction', title: t('handoffDirection'), render: (e) => e.direction },
              {
                key: 'amount',
                title: t('handoffAmount'),
                align: 'right',
                render: (e) => <span className="font-medium">{e.amount}</span>,
              },
            ]}
            data={handoff.entries}
            rowKey={(_, i) => String(i)}
            rowClassName="even:bg-muted/30"
          />
          <div className="font-[weight:inherit] flex gap-4 pt-2 text-label text-muted-foreground">
            <span>
              {t('colTotalGross')}: ¥{handoff.totals.grossPay}
            </span>
            <span>
              {t('colTotalNet')}: ¥{handoff.totals.netPay}
            </span>
            <span>
              {t('colInsurance')}: ¥{handoff.totals.insurancePersonal}
            </span>
            <span>
              {t('colFund')}: ¥{handoff.totals.housingFundPersonal}
            </span>
            <span>
              {t('colIncomeTax')}: ¥{handoff.totals.incomeTax}
            </span>
          </div>
        </div>
      )}

      {/* 汇总 */}
      {items.length > 0 && (
        <div className="flex gap-4 rounded-lg bg-muted/50 px-4 py-2 text-body">
          <span>
            {t('colCount')}: <strong>{items.length}</strong>
          </span>
          <span>
            {t('colTotalGross')}: <strong className="text-primary">¥{totalGross.toFixed(2)}</strong>
          </span>
          <span>
            {t('colTotalNet')}: <strong className="text-primary">¥{totalNet.toFixed(2)}</strong>
          </span>
        </div>
      )}

      {/* 工资单表格 */}
      <DataTable<PayrollItem>
        columns={[
          { key: 'employeeNo', title: t('colEmployeeNo'), render: (r) => r.employeeNo ?? '-' },
          { key: 'employeeName', title: t('colName'), render: (r) => r.employeeName ?? '-' },
          { key: 'baseSalary', title: t('colBaseSalary'), render: (r) => r.baseSalary },
          { key: 'otAmount', title: t('colOtAmount'), render: (r) => r.otAmount },
          {
            key: 'grossPay',
            title: t('colGrossPay'),
            render: (r) => <span className="font-medium">{r.grossPay}</span>,
          },
          {
            key: 'insurancePersonal',
            title: t('colInsurance'),
            render: (r) => r.insurancePersonal,
          },
          {
            key: 'housingFundPersonal',
            title: t('colFund'),
            render: (r) => r.housingFundPersonal,
          },
          { key: 'incomeTax', title: t('colIncomeTax'), render: (r) => r.incomeTax },
          {
            key: 'netPay',
            title: t('colNetPay'),
            render: (r) => <span className="font-medium text-primary">{r.netPay}</span>,
          },
          {
            key: 'actions',
            title: t('colActions'),
            render: (r, i) => {
              const key = `${r.employeeNo ?? r.employeeName ?? i}`
              return (
                <Button
                  variant="bare"
                  size="auto"
                  className="text-primary hover:underline"
                  onClick={() => setExpandedId(expandedId === key ? null : key)}
                >
                  {expandedId === key ? t('hideDetail') : t('showDetail')}
                </Button>
              )
            },
          },
        ]}
        data={items}
        rowKey={(r, i) => `${r.employeeNo ?? r.employeeName ?? i}`}
        rowClassName="even:bg-muted/30"
        loading={itemsQuery.isLoading}
        emptyState={t('noPayrollHint')}
        expandedKeys={new Set(expandedId ? [expandedId] : [])}
        renderExpanded={(r) =>
          r.breakdown ? <BreakdownDetail breakdown={r.breakdown} t={t} /> : null
        }
      />

      {/* 周期列表 */}
      {(periodsQuery.data?.length ?? 0) > 0 && (
        <div className="space-y-1">
          <h3 className="text-body font-medium text-muted-foreground">{t('payrollPeriods')}</h3>
          <div className="flex flex-wrap gap-2">
            {(periodsQuery.data ?? []).map((p) => (
              <StatusPill
                key={p.id}
                className={`font-[weight:inherit] rounded-md px-2 py-0.5 text-label ${
                  p.status === 'paid'
                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                    : p.status === 'approved'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {p.periodMonth} · {p.status}
              </StatusPill>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function BreakdownDetail({ breakdown, t }: { breakdown: PayrollItem['breakdown']; t: TFunc }) {
  const steps = breakdown?.steps
  if (!steps) return null
  const stepLabels: Array<[string, string]> = [
    ['dailyRate', 'colDailyRate'],
    ['basePay', 'colBasePay'],
    ['otAmount', 'colOtAmount'],
    ['absenceDeduction', 'colAbsenceDeduction'],
    ['grossPay', 'colGrossPay'],
    ['insurancePersonal', 'colInsurance'],
    ['housingFundPersonal', 'colFund'],
    ['specialDeduction', 'colSpecialDeduction'],
    ['taxableIncome', 'colTaxableIncome'],
    ['incomeTax', 'colIncomeTax'],
    ['netPay', 'colNetPay'],
  ]
  return (
    <div className="space-y-1">
      <div className="text-label font-medium text-muted-foreground">{t('breakdownTitle')}</div>
      <div className="font-[weight:inherit] grid grid-cols-2 gap-x-6 gap-y-0.5 text-label md:grid-cols-4">
        {stepLabels.map(([k, labelKey]) => (
          <div key={k} className="flex justify-between">
            <span className="text-muted-foreground">{t(labelKey as 'colNetPay')}:</span>
            <span className="font-mono">
              {typeof steps[k] === 'number' ? (steps[k] as number).toFixed(2) : '-'}
            </span>
          </div>
        ))}
      </div>
      {breakdown?.warnings && breakdown.warnings.length > 0 && (
        <div className="font-[weight:inherit] mt-1 space-y-0.5 text-label text-destructive">
          {breakdown.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
