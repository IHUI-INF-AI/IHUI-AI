// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Clock, Calendar, Play, Pause, Edit, Plus } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { Loading, Button, Card, CardHeader, CardTitle, CardContent, Switch } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { CronEditor } from '@/components/cron/CronEditor'
import { getNextRuns, describeCron } from '@/components/cron/cron-parser'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { AiAlert } from '@/components/ai/ai-assist'
import { createDateFormatter } from '@/lib/date-format'

interface ScheduleTask {
  id: string
  name: string
  cron: string
  enabled: boolean
  nextRunAt: string | null
}

export default function AdminSchedulePage() {
  const locale = useLocale()
  const tCron = useTranslations('cronEditor')
  const tPage = useTranslations('schedule')
  const [cron, setCron] = React.useState('0 9 * * 1-5')
  const [editingId, setEditingId] = React.useState<string | null>(null)

  const {
    data: list = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['admin', 'schedule'],
    queryFn: async () => {
      try {
        const d = await apiOrThrow<{ list?: ScheduleTask[] } | ScheduleTask[]>(
          '/api/admin/schedule',
        )
        return Array.isArray(d) ? d : (d.list ?? [])
      } catch {
        return []
      }
    },
  })

  const dtf = React.useMemo(() => createDateFormatter(locale, 'monthDayWeekdayShortTime'), [locale])
  const runs = React.useMemo(() => getNextRuns(cron, 5), [cron])

  function startEdit(t: ScheduleTask) {
    setEditingId(t.id)
    setCron(t.cron)
  }
  function startNew() {
    setEditingId(null)
    setCron('0 9 * * 1-5')
  }

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageHeading
          icon={Clock}
          titleClassName="flex items-center gap-2"
          title={tPage('cronTitle')}
          subtitle={tPage('cronSubtitle')}
        />
        <Button size="sm" onClick={startNew}>
          <Plus className="h-4 w-4" />
          {tPage('cronNew')}
        </Button>
      </div>

      {isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.admin.schedule.error' }}
          variant="danger"
          title={tPage('cronLoadFailed')}
          description={tPage('cronLoadFailedDesc')}
        />
      )}

      <div className="space-y-2">
        {isLoading ? (
          <div className="flex justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="h-5 w-5" />
          </div>
        ) : list.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-body text-muted-foreground">
              {tPage('cronEmpty')}
            </CardContent>
          </Card>
        ) : (
          list.map((t) => (
            <Card
              key={t.id}
              className={cn(
                'transition-colors hover:bg-muted/30',
                editingId === t.id && 'ring-1 ring-line-selected',
              )}
            >
              <CardContent className="flex items-center gap-3 py-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted">
                  {t.enabled ? (
                    <Play className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Pause className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{t.name}</span>
                    <span
                      className={cn(
                        'inline-flex rounded-md px-1.5 py-0.5 text-label',
                        t.enabled
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {t.enabled ? tPage('cronEnabled') : tPage('cronDisabled')}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-label text-muted-foreground">
                    <code className="font-mono">{t.cron}</code>
                    <span>·</span>
                    <span className="truncate">{describeCron(t.cron, tCron, locale)}</span>
                  </div>
                </div>
                <div className="hidden text-label text-muted-foreground min-[640px]:block">
                  {t.nextRunAt ? dtf.format(new Date(t.nextRunAt)) : '-'}
                </div>
                <Switch checked={t.enabled} disabled aria-label={tPage('cronTaskStatus')} />
                <Button size="sm" variant="ghost" onClick={() => startEdit(t)}>
                  <Edit className="h-3.5 w-3.5" />
                  {tPage('cronEdit')}
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <CronEditor value={cron} onChange={setCron} />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4 text-primary" />
            {tPage('cronNextPreview')}
            {editingId && (
              <span className="text-label font-normal text-muted-foreground">
                {tPage('cronEditing')}
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <p className="text-body text-muted-foreground">{tPage('cronInvalidHint')}</p>
          ) : (
            <ul className="space-y-1.5">
              {runs.map((d, i) => (
                <li key={i} className="flex items-center gap-2 text-body">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-primary/10 text-label font-medium text-primary">
                    {i + 1}
                  </span>
                  {dtf.format(d)}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠