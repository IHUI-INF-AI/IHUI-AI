// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'

import { eduFeeSchedule, eduFeeScheduleGenerate } from '@ihui/api-client'
import {
  Loading,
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
interface SchedulePanelRoster {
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
  const t = useTranslations('eduFinance')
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
      return unwrapApiResult(r)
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
      return unwrapApiResult(r)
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
          ? t('sumMatch', { plan: res.planTotal.toFixed(2) })
          : t('sumMismatch', {
              plan: res.planTotal.toFixed(2),
              amount: res.amountTotal.toFixed(2),
            })
      toast.success(
        t('scheduleGenerated', {
          count: res.createdCount,
          replaced: res.replaced ? t('replacedSuffix') : '',
          tip: sumTip,
        }),
      )
    } catch (err) {
      toast.error(toFriendlyOr(err, t('scheduleGenerateFailed')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-body">{t('scheduleTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-1.5">
          <Label>{t('enrollmentLabel')}</Label>
          <Select value={enrollmentId} onValueChange={setEnrollmentId}>
            <SelectTrigger>
              <SelectValue placeholder={t('enrollmentPlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              {enrollments.map((e) => (
                <SelectItem key={e.enrollmentId} value={e.enrollmentId}>
                  {t('scheduleEnrollmentOption', {
                    student: e.studentName,
                    class: e.className,
                    total: e.totalFee,
                    due: e.dueAmount,
                  })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selected ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t('cycleLabel')}</Label>
              <Select value={cycle} onValueChange={(v) => setCycle(v as typeof cycle)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="once">{t('cycleOnce')}</SelectItem>
                  <SelectItem value="monthly">{t('cycleMonthly')}</SelectItem>
                  <SelectItem value="termly">{t('cycleTermly')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>{t('periodCount')}</Label>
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
              <Label>{t('firstDueDate')}</Label>
              <Input
                type="date"
                value={firstDueDate}
                onChange={(e) => setFirstDueDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>{t('graceDays')}</Label>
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
                <Label>{t('monthsPerPeriod')}</Label>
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
              {t('replaceSchedule')}
            </label>
          </div>
        ) : null}

        <Button size="sm" onClick={onGenerate} disabled={!canSubmit || busy}>
          {busy ? (
            <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
          ) : (
            <CalendarDays className="mr-1 h-3.5 w-3.5" />
          )}
          {t('generateSchedule')}
        </Button>

        {enrollmentId ? (
          listQuery.isLoading ? (
            <div className="flex items-center gap-2 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('reloading')}
            </div>
          ) : schedules.length === 0 ? (
            <div className="text-body text-muted-foreground">{t('noSchedules')}</div>
          ) : (
            <ul className="space-y-1">
              {schedules.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between text-label text-muted-foreground"
                >
                  <span>
                    {t('scheduleLine', {
                      period: s.periodLabel,
                      due: s.dueDate,
                      amount: s.amountDue,
                    })}
                  </span>
                  <span>
                    {t('schedulePaidLine', {
                      status: s.status,
                      paid: s.paidAmount,
                      refund: s.refundAmount
                        ? t('scheduleRefundPart', { amount: s.refundAmount })
                        : '',
                    })}
                  </span>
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