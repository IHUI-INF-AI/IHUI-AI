// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { formatWechatMonthDayTime } from './format-time'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Clock, Play, Save } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatDigestScheduleView } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { ErrorState } from '@/components/common/ErrorState'

export default function DigestPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatDigest')
  const [enabled, setEnabled] = React.useState(false)
  const [hour, setHour] = React.useState('9')
  const [minute, setMinute] = React.useState('0')
  const [timezone, setTimezone] = React.useState('Asia/Shanghai')
  const [target, setTarget] = React.useState('')
  const [last, setLast] = React.useState<WechatDigestScheduleView | null>(null)
  const queryClient = useQueryClient()

  const scheduleQuery = useQuery({
    queryKey: ['wechat-hub', 'digest-schedule', accountId],
    queryFn: () => wechatHubApi.digestSchedule(accountId),
  })

  React.useEffect(() => {
    const schedule = scheduleQuery.data
    if (!schedule) return
    setLast(schedule)
    setEnabled(schedule.enabled)
    setHour(String(schedule.hour))
    setMinute(String(schedule.minute))
    setTimezone(schedule.timezone)
    setTarget(schedule.target)
  }, [scheduleQuery.data])

  const saveMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.saveDigestSchedule(accountId, {
        enabled,
        hour: Number(hour) || 0,
        minute: Number(minute) || 0,
        timezone: timezone.trim() || 'Asia/Shanghai',
        target: target.trim(),
      }),
    onSuccess: (schedule) => {
      setLast(schedule)
      queryClient.setQueryData(['wechat-hub', 'digest-schedule', accountId], schedule)
      void scheduleQuery.refetch()
    },
  })
  const runMutation = useMutation({
    mutationFn: () => wechatHubApi.runDigest(accountId),
    onSuccess: (schedule) => {
      setLast(schedule)
      queryClient.setQueryData(['wechat-hub', 'digest-schedule', accountId], schedule)
      void scheduleQuery.refetch()
    },
  })

  const current = last ?? saveMutation.data ?? runMutation.data ?? scheduleQuery.data ?? null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <Clock className="h-4 w-4" />
          {t('title')}
        </CardTitle>
        <CardDescription>
          {t('desc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="wechat-digest-hour">{t('hour')}</Label>
            <Input
              id="wechat-digest-hour"
              type="number"
              min={0}
              max={23}
              value={hour}
              onChange={(event) => setHour(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-digest-minute">{t('minute')}</Label>
            <Input
              id="wechat-digest-minute"
              type="number"
              min={0}
              max={59}
              value={minute}
              onChange={(event) => setMinute(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-digest-timezone">{t('timezone')}</Label>
            <Input
              id="wechat-digest-timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              placeholder="Asia/Shanghai"
            />
          </div>
          <div className="flex items-end gap-2 pb-1">
            <Switch
              id="wechat-digest-enabled"
              checked={enabled}
              onCheckedChange={setEnabled}
              size="sm"
            />
            <Label htmlFor="wechat-digest-enabled">{t('enable')}</Label>
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="wechat-digest-target">{t('targetLabel')}</Label>
          <Input
            id="wechat-digest-target"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            placeholder={t('targetPlaceholder')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
            ) : (
              <Save className="mr-1 h-4 w-4" />
            )}
            {t('savePlan')}
          </Button>
          <Button
            variant="outline"
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending}
          >
            {runMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
            ) : (
              <Play className="mr-1 h-4 w-4" />
            )}
            {t('runNow')}
          </Button>
          {current?.lastRunAt ? (
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              {t('lastRun', { time: formatWechatMonthDayTime(current.lastRunAt, t('neverRun')), status: current.lastStatus ?? t('unknown') })}
            </span>
          ) : null}
        </div>
        {current ? (
          <div className="font-[weight:inherit] rounded-md bg-muted-soft px-3 py-2 text-label text-muted-foreground">
            {t('dailyAt', { hour: String(current.hour).padStart(2, '0'), minute: String(current.minute).padStart(2, '0'), timezone: current.timezone, state: current.enabled ? t('enabled') : t('disabled'), target: current.target ? t('pushTo', { target: current.target }) : t('targetEmpty') })}
          </div>
        ) : null}
        {saveMutation.isError ? (
          <ErrorState
            message={t('saveFailed')}
            hint={toFriendlyOr(saveMutation.error, t('unknownError'))}
            dense
          />
        ) : null}
        {runMutation.isError ? (
          <ErrorState
            message={t('runFailed')}
            hint={toFriendlyOr(runMutation.error, t('unknownError'))}
            dense
          />
        ) : null}
        {runMutation.isSuccess ? (
          <Alert
            variant="success"
            title={t('runSuccessTitle')}
            description={t('runStatus', { status: current?.lastStatus ?? 'success' })}
          />
        ) : null}
        {current?.lastError ? (
          <Alert variant="warning" title={t('lastErrorTitle')} description={current.lastError} />
        ) : null}
        {!scheduleQuery.isLoading && !current ? (
          <Alert
            variant="info"
            title={t('notSavedTitle')}
            description={t('notSavedDesc')}
          />
        ) : null}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠