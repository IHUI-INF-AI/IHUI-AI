// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 员工自助查本人工资单(HR-5,2026-11-13 立)。
 * 仅需登录(requireAuth):后端按登录 userId → 绑定员工 → 只返回本人工资条,绝不越权。
 * 与 admin/hr-attendance 的薪资管理页分离:那是 HR 管理面,这里是员工自助面。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Wallet, Calculator, TriangleAlert, MailCheck } from 'lucide-react'

import { Loading, Card, CardContent, Button, Input } from '@ihui/ui-react'
import { apiOrThrow as api } from '@/lib/api'
import { AuthGatePrompt, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface MyPayrollRow {
  periodMonth: string
  employeeNo: string | null
  employeeName: string | null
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

/** 工资条发放记录(hr_payslip:generated/pushed/acknowledged) */
interface SlipRow {
  id: string
  periodMonth: string
  status: string
  pushedAt: string | null
  acknowledgedAt: string | null
}

// 列定义:[breakdown.stepKey, 表头 i18n key]。供明细展开逐项回溯。
// 键名对齐 admin payroll-tabs.tsx 的 BREAKDOWN_STEPS(单一真相源,两页共用同一套列名)。
const BREAKDOWN_STEPS: Array<
  [
    string,
    (
      | 'colDailyRate'
      | 'colBasePay'
      | 'colOtAmount'
      | 'colAbsenceDeduction'
      | 'colGrossPay'
      | 'colInsurance'
      | 'colFund'
      | 'colSpecialDeduction'
      | 'colTaxableIncome'
      | 'colIncomeTax'
      | 'colNetPay'
    ),
  ]
> = [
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

export default function MyPayrollPage() {
  const t = useTranslations('myPayroll')
  const th = useTranslations('hrAttendance')
  const tc = useTranslations('common')
  const locale = useLocale()
  const [month, setMonth] = React.useState('')
  const [expandedMonth, setExpandedMonth] = React.useState<string | null>(null)

  // 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['hr', 'my-payroll', month],
    queryFn: () => {
      const qs = month ? `?periodMonth=${month}` : ''
      return api<{ periodMonth: string | null; count: number; rows: MyPayrollRow[] }>(
        `/api/hr-payroll/mine${qs}`,
      )
    },
    enabled: allow,
  })

  const rows = data?.rows ?? []

  // 工资条发放记录:HR 推没推、我签没签(以前这层状态只有 HR 看得到)
  const qc = useQueryClient()
  const slipsQuery = useQuery({
    queryKey: ['hr', 'payout', 'my-payslips'],
    queryFn: () =>
      api<{ employeeId: string | null; list: SlipRow[] }>('/api/hr-payout/my-payslips'),
    enabled: allow,
  })
  const slips = slipsQuery.data?.list ?? []
  const slipsError = slipsQuery.error
  const refetchSlips = slipsQuery.refetch
  const ackMut = useMutation({
    mutationFn: (id: string) =>
      api(`/api/hr-payout/my-payslips/${id}/acknowledge`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(t('slipAckedOk'))
      void qc.invalidateQueries({ queryKey: ['hr', 'payout', 'my-payslips'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('actionFailed')),
  })

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「人事部」返回 chip(取 hrHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={Wallet} domain="hr">
      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : (
        <>
          {/* 工资条发放记录:HR 推到哪一步、我签没签 */}
          {slipsError ? (
            <ErrorState
              dense
              message={t('slipLoadFailed')}
              hint={toUserFriendlyMessage(slipsError)}
              onRetry={() => void refetchSlips()}
              retryLabel={tc('retry')}
            />
          ) : slips.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-label font-semibold text-muted-foreground">{t('slipTitle')}</h2>
              <div className="table-shell">
                <table className="w-full text-body">
                  <thead className="bg-muted text-label text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{th('colMonth')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('slipStatus')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('slipPushedAt')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('slipAction')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slips.map((s) => (
                      <tr key={s.id} className="even:bg-muted-soft">
                        <td className="px-3 py-2">{s.periodMonth}</td>
                        <td className="px-3 py-2">
                          {s.status === 'acknowledged'
                            ? t('slipStatusAcked')
                            : s.status === 'pushed'
                              ? t('slipStatusPushed')
                              : t('slipStatusGenerated')}
                        </td>
                        <td className="px-3 py-2">
                          {s.pushedAt
                            ? new Date(s.pushedAt).toLocaleDateString(locale, {
                                timeZone: 'Asia/Shanghai',
                              })
                            : '-'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {s.status === 'acknowledged' ? (
                            <span className="inline-flex items-center gap-1 text-success">
                              <MailCheck className="h-3.5 w-3.5" />
                              {s.acknowledgedAt
                                ? new Date(s.acknowledgedAt).toLocaleDateString(locale, {
                                    timeZone: 'Asia/Shanghai',
                                  })
                                : ''}
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={ackMut.isPending}
                              onClick={() => ackMut.mutate(s.id)}
                            >
                              {t('slipAck')}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* 月份筛选(留空 = 全部月份) */}
          <div className="flex flex-wrap items-end gap-2">
            <label className="font-[weight:inherit] text-body">
              {th('colMonth')}
              <Input
                className="font-[weight:inherit] rounded-md border border-line-container bg-background px-2 py-1 text-body focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-line-focus h-auto w-auto"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>
            {month && (
              <Button size="sm" variant="outline" onClick={() => setMonth('')}>
                {th('none')}
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {th('loading')}
            </div>
          ) : error ? (
            <ErrorState
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
            />
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
              <Wallet className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">{t('empty')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((r) => {
                const expanded = expandedMonth === r.periodMonth
                return (
                  <Card key={r.periodMonth} className="transition-colors hover:bg-accent">
                    <CardContent className="space-y-2 p-3 min-[640px]:p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-medium">{r.periodMonth}</h3>
                          <p className="text-label text-muted-foreground">
                            {r.employeeNo ?? '-'} · {r.employeeName ?? '-'}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-label text-muted-foreground">{th('colNetPay')}</div>
                          <div className="font-semibold text-primary">¥{r.netPay}</div>
                        </div>
                      </div>

                      {/* 摘要:实发 + 应发 + 个税 */}
                      <div className="font-[weight:inherit] flex flex-wrap gap-4 rounded-md bg-muted-soft px-3 py-2 text-body">
                        <span>
                          {th('colGrossPay')}: <strong>{r.grossPay}</strong>
                        </span>
                        <span>
                          {th('colInsurance')}: {r.insurancePersonal}
                        </span>
                        <span>
                          {th('colFund')}: {r.housingFundPersonal}
                        </span>
                        <span>
                          {th('colIncomeTax')}: {r.incomeTax}
                        </span>
                      </div>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpandedMonth(expanded ? null : r.periodMonth)}
                      >
                        <Calculator className="mr-1 h-3 w-3" />
                        {expanded ? th('hideDetail') : th('showDetail')}
                      </Button>

                      {expanded && r.breakdown?.steps && (
                        <div className="space-y-1 rounded-md bg-muted-soft px-3 py-2">
                          <div className="text-label font-medium text-muted-foreground">
                            {th('breakdownTitle')}
                          </div>
                          <div className="font-[weight:inherit] grid grid-cols-2 gap-x-6 gap-y-0.5 text-label md:grid-cols-4">
                            {BREAKDOWN_STEPS.map(([stepKey, labelKey]) => {
                              const v = r.breakdown?.steps?.[stepKey]
                              return (
                                <div key={stepKey} className="flex justify-between">
                                  <span className="text-muted-foreground">{th(labelKey)}:</span>
                                  <span className="font-mono">
                                    {typeof v === 'number' ? v.toFixed(2) : '-'}
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                          {r.breakdown?.warnings && r.breakdown.warnings.length > 0 && (
                            <div className="font-[weight:inherit] mt-1 space-y-0.5 text-label text-destructive">
                              {r.breakdown.warnings.map((w, i) => (
                                <div key={i} className="flex items-start gap-1">
                                  <TriangleAlert
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>{w}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
