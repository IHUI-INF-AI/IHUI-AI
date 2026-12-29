// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'

import { useDebouncedSearch } from '@/hooks/use-debounce'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Clock, CalendarClock, PlayCircle, CheckCircle2, XCircle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, StatusPill } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { FeaturePageShell } from '@/components/layout'
import { formatDate } from '@/lib/date-utils'

interface ScheduleTask {
  id: string
  name: string
  description: string | null
  cronExpression: string
  targetService: string | null
  targetMethod: string | null
  priority: number
  enabled: boolean
  lastRunTime: string | null
  lastRunStatus: string | null
  createdAt: string
}
interface TasksData {
  list: ScheduleTask[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

export default function SchedulePage() {
  const t = useTranslations('schedule')
  const tc = useTranslations('common')
  // 2026-10-15 登录态门(与 settings/notifications 同型):未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()

  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['schedule', 'tasks', debounced, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (debounced) qs.set('name', debounced)
      return apiOrThrow<TasksData>(`/api/schedule/tasks?${qs.toString()}`)
    },
    enabled: allow,
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const tasks = data?.list ?? []

  const statusIcon = (status: string | null) => {
    if (!status) return <Clock className="h-3.5 w-3.5 text-muted-foreground" />
    if (status === 'success') return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
    if (status === 'failed' || status === 'timeout')
      return <XCircle className="h-3.5 w-3.5 text-destructive" />
    return <PlayCircle className="h-3.5 w-3.5 text-primary" />
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={CalendarClock}
      domain="edu"
    >
      <div className="flex items-center justify-between">
        <h2 className="section-title">{t('taskList')}</h2>
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchTask')}
          aria-label={t('searchTask')}
          wrapperClassName="w-full max-w-xs"
        />
      </div>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <CalendarClock className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {tasks.map((task) => (
            <Card key={task.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{task.name}</CardTitle>
                  <StatusPill
                    className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-label ${
                      task.enabled
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {task.enabled ? t('enabled') : t('disabled')}
                  </StatusPill>
                </div>
              </CardHeader>
              <CardContent className="flex-1 min-w-0 space-y-2 text-body">
                {task.description && <p className="text-muted-foreground">{task.description}</p>}
                <div className="flex items-center gap-1.5 font-mono text-label">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{task.cronExpression}</span>
                </div>
                {task.targetService && (
                  <p className="text-label text-muted-foreground">
                    {task.targetService}
                    {task.targetMethod ? `.${task.targetMethod}` : ''}
                  </p>
                )}
                <div className="flex items-center justify-between mt-2 pt-2 text-label text-muted-foreground">
                  <span className="flex items-center gap-1">
                    {statusIcon(task.lastRunStatus)}
                    {task.lastRunStatus ?? t('neverRun')}
                  </span>
                  <span>{t('priority', { priority: task.priority })}</span>
                </div>
                {task.lastRunTime && (
                  <p className="text-label text-muted-foreground">{formatDate(task.lastRunTime)}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <ListPager
          summary={t('total', { total })}
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
