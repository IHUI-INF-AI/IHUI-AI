// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'

import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Alert } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'

import { paymentMethodLabelKey } from '../constants'

interface PaymentSummaryView {
  totalIncome: number
  paidStudentCount: number
  arrearsCount: number
  arrearsTotal: number
}

export interface PaymentRow {
  id: string
  studentName: string
  className: string
  feeName: string
  amount: number
  paymentDate: string
  paymentMethod: string
  status: string
  receiptNo: string
}

interface LegacyPaymentRow {
  payId: number
  userUuid: string
  courseId: number
  orderNo: string | null
  amount: number
  createTime: string | null
  status: number
  logs: { action: string; detail: string | null; createTime: string | null }[]
}

interface ClassOption {
  id: string
  name: string
}

const PAYMENT_STATUSES = [
  { value: 'paid', labelKey: 'statusPaid', color: 'bg-green-500' },
  { value: 'refunded', labelKey: 'statusRefunded', color: 'bg-gray-500' },
  { value: 'cancelled', labelKey: 'statusCancelled', color: 'bg-red-500' },
] as const

const PAYMENT_STATUS_KEYS = new Map<string, string>(
  PAYMENT_STATUSES.map((s) => [s.value, s.labelKey]),
)
const PAYMENT_STATUS_COLOR_MAP = new Map<string, string>(
  PAYMENT_STATUSES.map((s) => [s.value, s.color]),
)

/**
 * 缴费记录页签（2026-12-11 从财务页拆出）。
 *
 * 保留“无归属流水”警示条与遗留平台只读账段：这两块是财务对账的缺口，不是装饰。
 */
export function PaymentsTab({
  summary,
  classes,
  classFilter,
  onClassFilterChange,
  statusFilter,
  onStatusFilterChange,
  isLoading,
  isError,
  payments,
  unattributedCount,
  unattributedAmount,
  legacyPayments,
  legacyTotal,
  voidPending,
  onAdd,
  onVoid,
}: {
  summary: PaymentSummaryView | null | undefined
  classes: ClassOption[]
  classFilter: string
  onClassFilterChange: (v: string) => void
  statusFilter: string
  onStatusFilterChange: (v: string) => void
  isLoading: boolean
  isError: boolean
  payments: PaymentRow[]
  unattributedCount: number
  unattributedAmount: number
  legacyPayments: LegacyPaymentRow[]
  legacyTotal: number
  voidPending: boolean
  onAdd: () => void
  onVoid: (payment: PaymentRow) => void
}) {
  const t = useTranslations('eduFinance')
  const locale = useLocale()
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              {t('totalIncome')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-green-600">
              {summary?.totalIncome?.toLocaleString(locale) ?? '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              {t('paidStudents')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold">{summary?.paidStudentCount ?? '-'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              {t('arrearsStudents')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-orange-500">{summary?.arrearsCount ?? '-'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">
              {t('arrearsTotal')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-red-500">
              {summary?.arrearsTotal?.toLocaleString(locale) ?? '-'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <Select
            value={classFilter}
            onValueChange={(v) => onClassFilterChange(v === 'all' ? '' : v)}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder={t('allClasses')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allClasses')}</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={statusFilter}
            onValueChange={(v) => onStatusFilterChange(v === 'all' ? '' : v)}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder={t('allStatuses')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('allStatuses')}</SelectItem>
              {PAYMENT_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {t(s.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={onAdd}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t('addPayment')}
          </Button>
          {isLoading && (
            <div className="ml-auto flex items-center text-label text-muted-foreground">
              <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
              {t('loading')}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 无归属流水点名：N=0 不渲染；有则亮警示条给处置路径（重录或撤销）。 */}
      {unattributedCount > 0 && (
        <Alert
          variant="warning"
          title={t('unattributedTitle', {
            count: unattributedCount,
            amount: unattributedAmount.toLocaleString(locale),
          })}
          description={t('unattributedDesc')}
        />
      )}

      {isError ? (
        <ErrorState message={t('paymentLoadFailed')} dense />
      ) : isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loadingPayments')}
          </CardContent>
        </Card>
      ) : payments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            {t('noPayments')}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('student')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('classLabel')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colFeeName')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('amount')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colPaymentDate')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colPaymentMethod')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('status')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colReceiptNo')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('colActions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-label font-medium">{p.studentName}</td>
                      <td className="px-4 py-3 text-label">{p.className}</td>
                      <td className="px-4 py-3 text-label">{p.feeName}</td>
                      <td className="px-4 py-3 text-label font-medium">
                        {p.amount.toLocaleString(locale)}
                      </td>
                      <td className="px-4 py-3 text-label">{p.paymentDate}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {paymentMethodLabelKey(p.paymentMethod)
                          ? t(paymentMethodLabelKey(p.paymentMethod)!)
                          : p.paymentMethod}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-size-badge text-white',
                            PAYMENT_STATUS_COLOR_MAP.get(p.status) ?? 'bg-gray-500',
                          )}
                        >
                          {PAYMENT_STATUS_KEYS.get(p.status)
                            ? t(PAYMENT_STATUS_KEYS.get(p.status)!)
                            : p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.receiptNo || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          variant="bare"
                          size="auto"
                          type="button"
                          className="text-label text-red-600 hover:underline disabled:opacity-50 disabled:hover:no-underline"
                          disabled={voidPending}
                          onClick={() => onVoid(p)}
                        >
                          {t('void')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 遗留表历史账段：只读展示，不参与欠费与汇总口径。 */}
      {legacyPayments.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="bg-muted/40 px-4 py-3 text-label text-muted-foreground">
              {t('legacyHeading', { count: legacyTotal })}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColSource')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColUser')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColCourseId')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColOrderNo')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('amount')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColPayTime')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('status')}
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      {t('legacyColLogs')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {legacyPayments.map((p) => (
                    <tr key={p.payId} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className="text-size-badge bg-gray-500 text-white"
                        >
                          {t('legacyBadge')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-label">{p.userUuid}</td>
                      <td className="px-4 py-3 text-label">{p.courseId}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.orderNo || '-'}
                      </td>
                      <td className="px-4 py-3 text-label font-medium">
                        {p.amount.toLocaleString(locale)}
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.createTime ? p.createTime.slice(0, 19).replace('T', ' ') : '-'}
                      </td>
                      <td className="px-4 py-3 text-label">{p.status}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.logs.length === 0
                          ? '-'
                          : p.logs
                              .map(
                                (l) =>
                                  `${l.action}${l.detail ? `:${l.detail}` : ''}${
                                    l.createTime ? `@${l.createTime.slice(0, 10)}` : ''
                                  }`,
                              )
                              .join('；')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
