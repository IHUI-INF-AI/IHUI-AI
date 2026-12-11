// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { CheckCircle2, Loader2, Plus } from 'lucide-react'

import {
  Badge,
  Button,
  Card,
  CardContent,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TruncatedText } from '@/components/common'
import { AiAlert } from '@/components/ai/ai-assist'

import { paymentMethodLabel } from '../constants'

export interface RefundRow {
  id: string
  studentName: string
  className: string
  amount: number
  refundDate: string
  refundMethod: string
  reason: string
  status: string
}

const REFUND_STATUS_MAP = new Map<string, string>([
  ['pending', '待审批'],
  ['approved', '已通过'],
  ['rejected', '已驳回'],
  ['completed', '已完成'],
  ['cancelled', '已取消'],
])

const REFUND_STATUS_COLOR_MAP = new Map<string, string>([
  ['pending', 'bg-yellow-500'],
  ['approved', 'bg-green-500'],
  ['rejected', 'bg-red-500'],
  ['completed', 'bg-blue-500'],
  ['cancelled', 'bg-gray-500'],
])

/** 退费记录页签（2026-12-11 从财务页拆出）：只渲染列表，申请与审批回页面开弹窗。 */
export function RefundsTab({
  refunds,
  isLoading,
  isError,
  onApply,
  onApprove,
}: {
  refunds: RefundRow[]
  isLoading: boolean
  isError: boolean
  onApply: () => void
  onApprove: (refund: RefundRow) => void
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-wrap items-center gap-3 p-3">
          <Button size="sm" onClick={onApply}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            申请退费
          </Button>
          {isLoading && (
            <div className="ml-auto flex items-center text-label text-muted-foreground">
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              加载中...
            </div>
          )}
        </CardContent>
      </Card>

      {isError ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu-management.finance.error' }}
          variant="danger"
          description="加载退费记录失败，请稍后重试"
        />
      ) : isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            加载退费记录...
          </CardContent>
        </Card>
      ) : refunds.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-body text-muted-foreground">
            暂无退费记录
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
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">金额</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      退费日期
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                      退费方式
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">原因</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">状态</th>
                    <th className="px-4 py-3 text-right font-medium text-muted-foreground">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-label font-medium">{r.studentName}</td>
                      <td className="px-4 py-3 text-label">{r.className}</td>
                      <td className="px-4 py-3 text-label font-medium">
                        {r.amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-label">{r.refundDate}</td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        {paymentMethodLabel(r.refundMethod)}
                      </td>
                      <td className="px-4 py-3 text-label text-muted-foreground">
                        <TruncatedText value={r.reason} className="max-w-[120px]" />
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            'text-size-badge text-white',
                            REFUND_STATUS_COLOR_MAP.get(r.status) ?? 'bg-gray-500',
                          )}
                        >
                          {REFUND_STATUS_MAP.get(r.status) ?? r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.status === 'pending' && (
                          <Button
                            variant="outline"
                            size="xs"
                            className="text-label"
                            onClick={() => onApprove(r)}
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            审批
                          </Button>
                        )}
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
