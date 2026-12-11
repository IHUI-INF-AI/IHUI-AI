// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { eduFeeSchedule, eduFeeScheduleGenerate } from '@ihui/api-client'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'

/** 账期面板只依赖报名的展示字段，避免把整页的 RosterItem 类型拖进来。 */
export interface SchedulePanelRoster {
  enrollmentId: string
  studentName: string
  className: string
  totalFee: number
  dueAmount: number
}

interface ScheduleItem {
  id: string
  periodLabel: string
  dueDate: string
  amountDue: number
  paidAmount: number
  refundAmount: number
  status: string
}

interface GenerateScheduleBody {
  enrollmentId: string
  periodCount: number
  firstDueDate: string
  cycle: 'once' | 'monthly' | 'termly'
  monthsPerPeriod?: number
  graceDays: number
  replace: boolean
}

/**
 * 账期面板（2026-12-11 从财务页拆出）。
 *
 * 账期表没有业务入口时，到期分级、提前提醒、按账期摊派都会空转，所以这块是财务页主干。
 */
export function SchedulePanel({ enrollments }: { enrollments: SchedulePanelRoster[] }) {
  const queryClient = useQueryClient()
  const [enrollmentId, setEnrollmentId] = React.useState('')
  const [periodCount, setPeriodCount] = React.useState(2)
  const [cycle, setCycle] = React.useState<'once' | 'monthly' | 'termly'>('monthly')
  const [firstDueDate, setFirstDueDate] = React.useState('')
  const [monthsPerPeriod, setMonthsPerPeriod] = React.useState(6)
  const [graceDays, setGraceDays] = React.useState(0)
  const [replace, setReplace] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  const selected = enrollments.find((e) => e.enrollmentId === enrollmentId) ?? null

  const listQuery = useQuery({
    queryKey: ['edu-ai-management', 'fee-schedule', enrollmentId],
    enabled: !!enrollmentId,
    queryFn: async () => {
      const r = await eduFeeSchedule<{ list: ScheduleItem[]; total: number }>({ enrollmentId })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
  })
  const schedules = listQuery.data?.list ?? []

  const generate = useMutation({
    mutationFn: async (body: GenerateScheduleBody) => {
      const r = await eduFeeScheduleGenerate<{
        createdCount: number
        replaced: boolean
        planTotal: number
        amountTotal: number
        ledger: { arrears: number; nextDueDate: string | null } | null
      }>(body)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'fee-schedule'] })
      queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'student-roster'] })
      queryClient.invalidateQueries({ queryKey: ['edu-ai-management', 'payment-record'] })
    },
  })

  const canSubmit =
    !!enrollmentId &&
    !!firstDueDate &&
    periodCount >= 1 &&
    (cycle !== 'termly' || monthsPerPeriod >= 1)

  const onGenerate = async () => {
    if (!canSubmit) return
    setBusy(true)
    try {
      const res = await generate.mutateAsync({
        enrollmentId,
        periodCount,
        firstDueDate,
        cycle,
        ...(cycle === 'termly' ? { monthsPerPeriod } : {}),
        graceDays,
        replace,
      })
      // 摊派自证由后端算好回传：两者不等说明展开器算错，必须当场显示而不是静默
      const sumTip =
        Math.abs(res.planTotal - res.amountTotal) < 0.005
          ? `逐期相加 ${res.planTotal.toFixed(2)} 元与应缴一致`
          : `⚠️ 摊派不符：逐期合计 ${res.planTotal.toFixed(2)} ≠ 应缴 ${res.amountTotal.toFixed(2)}`
      toast.success(
        `已生成 ${res.createdCount} 期账期${res.replaced ? '（已替换旧账期）' : ''} · ${sumTip}`,
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '账期生成失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-body">账期 / 缴费计划</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-1.5">
          <Label>报名（期次）</Label>
          <Select value={enrollmentId} onValueChange={setEnrollmentId}>
            <SelectTrigger>
              <SelectValue placeholder="选择学员的某一期报名" />
            </SelectTrigger>
            <SelectContent>
              {enrollments.map((e) => (
                <SelectItem key={e.enrollmentId} value={e.enrollmentId}>
                  {`${e.studentName} · ${e.className} · 应缴 ${e.totalFee} 欠费 ${e.dueAmount}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selected ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>分期方式</Label>
              <Select value={cycle} onValueChange={(v) => setCycle(v as typeof cycle)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="once">一次缴清</SelectItem>
                  <SelectItem value="monthly">按月</SelectItem>
                  <SelectItem value="termly">按学期间隔</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>期数</Label>
              <Input
                type="number"
                min={1}
                max={36}
                disabled={cycle === 'once'}
                value={cycle === 'once' ? 1 : periodCount}
                onChange={(e) => setPeriodCount(Number(e.target.value))}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>首期到期日</Label>
              <Input
                type="date"
                value={firstDueDate}
                onChange={(e) => setFirstDueDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>逾期宽限（天）</Label>
              <Input
                type="number"
                min={0}
                max={90}
                value={graceDays}
                onChange={(e) => setGraceDays(Number(e.target.value))}
              />
            </div>
            {cycle === 'termly' ? (
              <div className="grid gap-1.5">
                <Label>每期间隔（月）</Label>
                <Input
                  type="number"
                  min={1}
                  max={24}
                  value={monthsPerPeriod}
                  onChange={(e) => setMonthsPerPeriod(Number(e.target.value))}
                />
              </div>
            ) : null}
            <label className="flex items-center gap-2 text-label text-muted-foreground">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
              />
              已有账期时替换（会断开旧账期上的缴费归属）
            </label>
          </div>
        ) : null}

        <Button size="sm" onClick={onGenerate} disabled={!canSubmit || busy}>
          {busy ? (
            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
          ) : (
            <CalendarDays className="mr-1 h-3.5 w-3.5" />
          )}
          生成账期
        </Button>

        {enrollmentId ? (
          listQuery.isLoading ? (
            <div className="flex items-center gap-2 text-body text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              加载中…
            </div>
          ) : schedules.length === 0 ? (
            <div className="text-body text-muted-foreground">该报名还没有账期</div>
          ) : (
            <ul className="space-y-1">
              {schedules.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between text-label text-muted-foreground"
                >
                  <span>{`${s.periodLabel} · ${s.dueDate} · 应缴 ${s.amountDue}`}</span>
                  <span>{`${s.status} 已缴 ${s.paidAmount}${s.refundAmount ? ` 退 ${s.refundAmount}` : ''}`}</span>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
