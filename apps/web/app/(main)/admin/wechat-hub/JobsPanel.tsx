// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Play, Plus } from 'lucide-react'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'
import { Alert, confirmDialog } from '@/components/feedback'
import type { WechatJobView } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { formatWechatMonthDayTime } from './format-time'
import { AiAlert } from '@/components/ai/ai-assist'

const WEEKDAY_KEYS = ['day0', 'day1', 'day2', 'day3', 'day4', 'day5', 'day6', 'day7'] as const

export default function JobsPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatJobs')
  const tc = useTranslations('common')
  const describe = (job: WechatJobView): string => {
    const day = job.weekly === null ? t('day0') : (job.weekly >= 0 && job.weekly <= 6 ? t(WEEKDAY_KEYS[job.weekly]!) : t('weekFallback', { day: job.weekly }))
    const time = `${String(job.hour).padStart(2, '0')}:${String(job.minute).padStart(2, '0')}`
    if (job.kind === 'report') {
      const kindLabel = job.payload.reportKind === 'pair' ? t('reportPair') : job.payload.reportKind === 'group' ? t('reportGroup') : t('reportAnnual')
      return t('reportLine', { day, time, kind: kindLabel, target: job.payload.targets?.[0] ?? t('noTarget') })
    }
    if (job.kind === 'moment') return t('momentLine', { day, time, count: job.payload.mediaUrls?.length ?? 0 })
    if (job.kind === 'transcribe') return t('transcribeLine', { day, time, limit: job.payload.limit ?? 20 })
    const scope = job.payload.targets?.length ? t('scopeTargets', { count: job.payload.targets.length }) : job.payload.tags?.length ? t('scopeTags', { tags: job.payload.tags.join('、') }) : t('scopeAll')
    return t('broadcastLine', { day, time, scope })
  }
  const qc = useQueryClient()
  const [kind, setKind] = React.useState<'broadcast' | 'report' | 'moment' | 'transcribe'>(
    'broadcast',
  )
  const [hour, setHour] = React.useState('9')
  const [minute, setMinute] = React.useState('30')
  const [weekly, setWeekly] = React.useState('every')
  const [text, setText] = React.useState('')
  const [targets, setTargets] = React.useState('')
  const [mediaUrls, setMediaUrls] = React.useState('')
  const [batchLimit, setBatchLimit] = React.useState('20')
  const [reportKind, setReportKind] = React.useState<'annual' | 'pair' | 'group'>('annual')
  const [message, setMessage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const jobsQuery = useQuery({
    queryKey: ['wechat-hub', 'jobs', accountId],
    queryFn: () => wechatHubApi.jobs(accountId),
  })
  const jobs = jobsQuery.data ?? []

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['wechat-hub', 'jobs', accountId] })
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      const targetList = targets
        .split(/[\s,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
      const mediaList = mediaUrls
        .split(/[\s,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
      return wechatHubApi.saveJob(accountId, {
        kind,
        hour: Number(hour),
        minute: Number(minute),
        weekly: weekly === 'every' ? null : Number(weekly),
        payload:
          kind === 'report'
            ? { reportKind, targets: targetList }
            : kind === 'moment'
              ? { text, mediaUrls: mediaList }
              : kind === 'transcribe'
                ? { limit: Math.max(1, Math.min(50, Number(batchLimit) || 20)) }
                : { text, targets: targetList },
      })
    },
    onSuccess: (job) => {
      setMessage(t('saved', { desc: describe(job) }))
      setError(null)
      refresh()
    },
    onError: (e) => {
      setError(toFriendlyOr(e, t('saveFailed')))
      setMessage(null)
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (job: WechatJobView) => wechatHubApi.toggleJob(accountId, job.id, !job.enabled),
    onSuccess: () => refresh(),
    onError: (e) => setError(toFriendlyOr(e, t('toggleFailed'))),
  })

  const deleteMutation = useMutation({
    mutationFn: (jobId: string) => wechatHubApi.deleteJob(accountId, jobId),
    onSuccess: () => refresh(),
    onError: (e) => setError(toFriendlyOr(e, t('deleteFailed'))),
  })

  const runNowMutation = useMutation({
    mutationFn: () => wechatHubApi.runJobsNow(),
    onSuccess: (results) => {
      setMessage(
        results.length === 0
          ? t('noDueJobs')
          : results
              .map((item) => t('resultItem', { jobId: item.jobId, status: item.ok ? t('success') : t('failed'), detail: item.detail }))
              .join('；'),
      )
      setError(null)
      refresh()
    },
    onError: (e) => setError(toFriendlyOr(e, t('runFailed'))),
  })

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-body">
            <CalendarClock className="h-4 w-4 text-primary" />
            {t('cardTitle')}
          </CardTitle>
          <CardDescription>
            {t('cardDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
              variant="danger"
              title={t('opFailed')}
              description={error}
            />
          ) : null}
          {message ? <Alert variant="info" title={t('execResult')} description={message} /> : null}

          <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4">
            <div className="space-y-1">
              <Label>{t('taskType')}</Label>
              <Select
                value={kind}
                onValueChange={(value) =>
                  setKind(
                    value === 'report'
                      ? 'report'
                      : value === 'moment'
                        ? 'moment'
                        : value === 'transcribe'
                          ? 'transcribe'
                          : 'broadcast',
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="broadcast">{t('kindBroadcast')}</SelectItem>
                  <SelectItem value="report">{t('kindReport')}</SelectItem>
                  <SelectItem value="moment">{t('kindMoment')}</SelectItem>
                  <SelectItem value="transcribe">{t('kindTranscribe')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t('weekday')}</Label>
              <Select value={weekly} onValueChange={setWeekly}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {WEEKDAY_KEYS.map((labelKey, index) => (
                    <SelectItem key={labelKey} value={index === 0 ? 'every' : String(index - 1)}>
                      {t(labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t('hour')}</Label>
              <Input value={hour} onChange={(e) => setHour(e.target.value)} inputMode="numeric" />
            </div>
            <div className="space-y-1">
              <Label>{t('minute')}</Label>
              <Input
                value={minute}
                onChange={(e) => setMinute(e.target.value)}
                inputMode="numeric"
              />
            </div>
          </div>

          {kind === 'report' ? (
            <div className="space-y-1">
              <Label>{t('reportType')}</Label>
              <Select
                value={reportKind}
                onValueChange={(value) =>
                  setReportKind(value === 'pair' ? 'pair' : value === 'group' ? 'group' : 'annual')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="annual">{t('reportAnnual')}</SelectItem>
                  <SelectItem value="pair">{t('reportPair')}</SelectItem>
                  <SelectItem value="group">{t('reportGroup')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : kind === 'transcribe' ? (
            <div className="space-y-1">
              <Label>{t('batchLimitLabel')}</Label>
              <Input
                value={batchLimit}
                onChange={(e) => setBatchLimit(e.target.value)}
                inputMode="numeric"
                placeholder="20"
              />
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('batchLimitHint')}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <Label>{kind === 'moment' ? t('momentTextLabel') : t('broadcastTextLabel')}</Label>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                placeholder={
                  kind === 'moment' ? t('momentPlaceholder') : t('broadcastPlaceholder')
                }
              />
            </div>
          )}

          {kind === 'transcribe' ? null : (
            <div className="space-y-1">
              <Label>{t('targetsLabel')}</Label>
              <Input
                value={targets}
                onChange={(e) => setTargets(e.target.value)}
                placeholder={t('targetsPlaceholder')}
              />
            </div>
          )}

          {kind === 'moment' ? (
            <div className="space-y-1">
              <Label>{t('mediaLabel')}</Label>
              <Input
                value={mediaUrls}
                onChange={(e) => setMediaUrls(e.target.value)}
                placeholder={t('mediaPlaceholder')}
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <Plus className="mr-2 h-4 w-4" />
              )}
              {t('addTask')}
            </Button>
            <Button
              variant="outline"
              onClick={() => runNowMutation.mutate()}
              disabled={runNowMutation.isPending}
            >
              {runNowMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              {t('scanNow')}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">{t('jobsTitle', { count: jobs.length })}</CardTitle>
          <CardDescription>{t('jobsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {jobsQuery.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" /> {t('loading')}
            </div>
          ) : jobs.length === 0 ? (
            <div className="font-[weight:inherit] text-body text-muted-foreground">
              {t('empty')}
            </div>
          ) : (
            jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="text-body font-medium">
                    {job.kind === 'report' ? t('jobReport') : t('jobBroadcast')}
                    <span className="font-[weight:inherit] ml-2 text-label text-muted-foreground">
                      {describe(job)}
                    </span>
                  </div>
                  <div className="font-[weight:inherit] text-label text-muted-foreground">
                    {t('recentRun', { time: formatWechatMonthDayTime(job.lastRunAt, t('neverRun')) })}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => toggleMutation.mutate(job)}>
                    {job.enabled ? t('disable') : t('enable')}
                  </Button>
                  <RowDeleteButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void confirmDialog({
                        title: tc('delete'),
                        content: tc('confirmIrreversibleDesc'),
                        confirmText: tc('delete'),
                        variant: 'danger',
                      }).then((ok) => {
                        if (ok) deleteMutation.mutate(job.id)
                      })
                    }}
                    aria-label={t('deleteTask')}
                    tone="default"
                    iconClassName="h-4 w-4"
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠