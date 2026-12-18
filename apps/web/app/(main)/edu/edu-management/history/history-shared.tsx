// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { Badge, Card, CardContent } from '@ihui/ui-react'

export interface Overview {
  sourceCount: number
  physicalRows: number
  nonemptyRows: number
  students: number
  enrollments: number
  paymentFacts: number
  acceptedAmount: number
  pendingAmount: number
  pendingCount: number
  paymentRecords: number
  paymentRecordAmount: number
  attendanceFacts: number
  attendanceRecords: number
  mealTemplates: number
  openIssues: number
  ignoredIssues: number
  classes: Array<{
    class_name: string
    enrollments: number
    total_fee: string
    paid_amount: string
  }>
  categories: Array<{
    category: string
    sources: number
    physical_rows: number
    nonempty_rows: number
  }>
  latestBatch: {
    id: string
    status: string
    finished_at: string | null
    normalization_stats: Record<string, unknown>
  } | null
}

export interface ClassRow {
  id: string
  name: string
  businessLine: string
}

export interface StudentRow {
  student_id: string
  student_name: string
  phone: string | null
  class_id: string
  class_name: string
  enrollment_id: string
  enroll_date: string | null
  total_fee: string
  paid_amount: string
  status: string
  attendance_total: number
  attendance_present: number
  attendanceRate: number | null
}

export interface PaymentRow {
  id: string
  student_name: string
  class_name: string
  fee_category: string
  fee_item: string
  amount: string
  occurred_on: string | null
  date_precision: string
  raw_date_text: string | null
  raw_amount_text: string | null
  confidence: string
  review_status: string
  source_sheet: string
  source_row_no: number
  remark: string | null
}

export interface AttendanceRow {
  id: string
  student_name: string
  class_name: string
  date: string
  status: string
  raw_status: string
  remark: string | null
  source_sheet: string
  source_row_no: number
}

export interface SourceRow {
  id: string
  category: string
  workbook_title: string
  sheet_name: string
  is_hidden: boolean
  actual_range: string
  physical_rows: number
  col_count: number
  nonempty_rows: number
  source_url?: string | null
}

export interface IssueRow {
  id: string
  source_sheet: string | null
  source_row_no: number | null
  entity: string
  severity: string
  code: string
  message: string
  payload: Record<string, unknown>
  status: string
  resolved_at: string | null
}

export interface MealWeek {
  weekIndex: number
  days: Array<{ dayOfWeek: number; meals: Record<string, string[]> }>
}

export const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const MEAL_NAMES: Record<string, string> = {
  breakfast: '早餐',
  snack: '间点',
  lunch: '午餐',
  afternoon_snack: '午点',
  dinner: '晚餐',
}

export const CATEGORY_NAMES: Record<string, string> = {
  leads: '招生线索',
  payments: '缴费',
  attendance: '出勤',
  meals: '食谱',
}

export function money(value: unknown): string {
  const n = Number(value ?? 0)
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

export function dateText(value: unknown): string {
  if (!value) return '—'
  return String(value).slice(0, 10)
}

export function StatusBadge({ status }: { status: string }) {
  if (status === 'accepted') return <Badge className="bg-emerald-600">已确认</Badge>
  if (status === 'needs_review') return <Badge className="bg-amber-500">待复核</Badge>
  if (status === 'rejected') return <Badge className="bg-rose-600">已驳回</Badge>
  return <Badge variant="secondary">{status || '未知'}</Badge>
}

export function AttendanceBadge({ status }: { status: string }) {
  if (status === 'present') return <Badge className="bg-emerald-600">出勤</Badge>
  if (status === 'absent') return <Badge className="bg-rose-600">缺勤</Badge>
  if (status === 'leave') return <Badge className="bg-amber-500">请假</Badge>
  if (status === 'late') return <Badge className="bg-sky-600">迟到</Badge>
  if (status === 'early') return <Badge className="bg-violet-600">早退</Badge>
  return <Badge variant="secondary">{status}</Badge>
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string
  value: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-4">
        <div>
          <p className="font-[weight:inherit] text-body text-muted-foreground">{label}</p>
          <p className="mt-1 text-display font-semibold tabular-nums">{value}</p>
          {hint ? (
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        <div className="rounded-lg bg-muted p-2">
          <Icon className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  )
}

export function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number
  totalPages: number
  onChange: (p: number) => void
}) {
  if (totalPages <= 1) return null
  return (
    <ListPager
      summary=""
      page={page}
      totalPages={totalPages}
      pageLabel={`${page} / ${totalPages}`}
      prevLabel="上一页"
      nextLabel="下一页"
      onPrev={() => onChange(page - 1)}
      onNext={() => onChange(page + 1)}
    />
  )
}

export function TableShell({ children }: { children: React.ReactNode }) {
  return <div className="table-shell">{children}</div>
}
