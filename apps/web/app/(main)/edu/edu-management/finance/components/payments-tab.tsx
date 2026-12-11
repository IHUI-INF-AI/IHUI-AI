// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, Plus } from 'lucide-react'

import {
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
import { AiAlert } from '@/components/ai/ai-assist'

import { paymentMethodLabel } from '../constants'

export interface PaymentSummaryView {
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

export interface LegacyPaymentRow {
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
  { value: 'paid', label: '已支付', color: 'bg-green-500' },
  { value: 'refunded', label: '已退款', color: 'bg-gray-500' },
  { value: 'cancelled', label: '已取消', color: 'bg-red-500' },
] as const

const PAYMENT_STATUS_MAP = new Map<string, string>(PAYMENT_STATUSES.map((s) => [s.value, s.label]))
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
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">总收入</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-green-600">
              {summary?.totalIncome?.toLocaleString() ?? '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">已缴费人数</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold">{summary?.paidStudentCount ?? '-'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">欠费人数</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-orange-500">
              {summary?.arrearsCount ?? '-'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body font-medium text-muted-foreground">欠费总额</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-display font-bold text-red-500">
              {summary?.arrearsTotal?.toLocaleString() ?? '-'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <Select value={classFilter} onValueChange={(v) => onClassFilterChange(v === 'all' ? '' : v)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="全部班级" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部班级</SelectItem>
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
              <SelectValue placeholder="全部状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              {PAYMENT_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button size="sm" onClick={onAdd}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            添加缴费
          </Button>
          {isLoading && (
            <div className="ml-auto flex items-center text-label text-muted-foreground">
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              加载中...
            </div>
          )}
        </CardContent>
      </Card>

      {/* 无归属流水点名：N=0 不渲染；有则亮警示条给处置路径（重录或撤销）。 */}
      {unattributedCount > 0 && (
        <Alert
          variant="warning"
          title={`有 ${unattributedCount} 笔缴费流水没有挂到期次（合计 ${unattributedAmount.toLocaleString()} 元）`}
          description="这些流水不计入任何期次的已缴额，也不会被催缴覆盖。请撤销错录的流水，或按正确期次重新登记缴费。"
        />
      )}

      {isError ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
          variant="danger"
          description="加载缴费记录失败，请稍后重试"
        />
      ) : isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            加载缴费记录...
          </CardContent>
        </Card>
      ) : payments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            暂无缴费记录
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">学员</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">班级</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      费用名称
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">金额</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      缴费日期
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      缴费方式
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">状态</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">收据号</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-label font-medium">{p.studentName}</td>
                      <td className="px-4 py-3 text-label">{p.className}</td>
                      <td className="px-4 py-3 text-label">{p.feeName}</td>
                      <td className="px-4 py-3 text-label font-medium">{p.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-label">{p.paymentDate}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {paymentMethodLabel(p.paymentMethod)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-size-badge text-white',
                            PAYMENT_STATUS_COLOR_MAP.get(p.status) ?? 'bg-gray-500',
                          )}
                        >
                          {PAYMENT_STATUS_MAP.get(p.status) ?? p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.receiptNo || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="text-label text-red-600 hover:underline disabled:opacity-50 disabled:hover:no-underline"
                          disabled={voidPending}
                          onClick={() => onVoid(p)}
                        >
                          撤销
                        </button>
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
              历史账 · 遗留课程平台（只读，共 {legacyTotal} 条；不参与欠费与汇总口径）
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead>
                  <tr className="bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">来源</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      旧平台用户
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      课程ID
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">单号</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">金额</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      支付时间
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">状态</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      操作日志
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {legacyPayments.map((p) => (
                    <tr key={p.payId} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="text-size-badge bg-gray-500 text-white">
                          遗留
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-label">{p.userUuid}</td>
                      <td className="px-4 py-3 text-label">{p.courseId}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {p.orderNo || '-'}
                      </td>
                      <td className="px-4 py-3 text-label font-medium">
                        {p.amount.toLocaleString()}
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
