// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDateTimeYmdHm } from '@/lib/format'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Video, RefreshCw, ChevronRight } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@ihui/ui-react'

import { VideoTaskStatusBadge } from './status-badge'
import { VideoTaskRowExpansion, VideoTaskRowLoading, type VideoTask } from './video-task-row'

interface ListData {
  list: VideoTask[]
  total: number
  page: number
  pageSize: number
}

interface DetailData {
  task: VideoTask
  warning?: string
}

export default function VideoTasksPage() {
  const locale = useLocale()
  const t = useTranslations('videoTasksPage')
  const tc = useTranslations('common')
  // 登录态门:任务列表是当前用户私有数据,未就绪/未登录不发注定 401 的查询(登录态门 campaign)
  const { ready, allow } = useAuthGate()
  const [expandedId, setExpandedId] = React.useState<number | null>(null)

  const listQuery = useQuery({
    queryKey: ['jimeng-video-tasks'],
    queryFn: () =>
      apiOrThrow<ListData>('/api/ai/jimeng4/video/tasks?page=1&pageSize=20', {
        fallbackError: t('loadFailed'),
      }),
    enabled: allow,
    refetchInterval: (q) => {
      const list = q.state.data?.list ?? []
      return list.some((t) => t.status === 'accepted' || t.status === 'running') ? 5000 : false
    },
  })

  const detailQuery = useQuery({
    queryKey: ['jimeng-video-task', expandedId],
    queryFn: () =>
      apiOrThrow<DetailData>(`/api/ai/jimeng4/video/tasks/${expandedId}`, {
        fallbackError: t('detailLoadFailed'),
      }),
    enabled: expandedId !== null,
    refetchInterval: (q) => {
      const task = q.state.data?.task
      if (!task) return false
      return task.status === 'accepted' || task.status === 'running' ? 5000 : false
    },
  })

  const tasks = listQuery.data?.list ?? []
  const expandedTask = detailQuery.data?.task

  const toggleExpand = (id: number) => {
    setExpandedId((cur) => (cur === id ? null : id))
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <header className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-title">
            <Video className="h-6 w-6 text-primary" />
            {t('title')}
          </h1>
          <p className="text-label text-muted-foreground">{t('description')}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => listQuery.refetch()}
          disabled={!allow || listQuery.isFetching}
        >
          <RefreshCw className={`mr-1 h-4 w-4 ${listQuery.isFetching ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('taskList')}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!ready ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('checkingAuth')}
            </div>
          ) : !allow ? (
            <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
          ) : listQuery.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              {t('loading')}
            </div>
          ) : listQuery.error ? (
            <div className="m-4">
              <ErrorState
                dense
                message={t('loadFailed')}
                hint={toUserFriendlyMessage(listQuery.error)}
                onRetry={() => void listQuery.refetch()}
                retryLabel={tc('retry')}
              />
            </div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
              <Video className="h-8 w-8 opacity-40" />
              <p className="text-body">{t('empty')}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead className="w-20">ID</TableHead>
                  <TableHead>{t('promptSummary')}</TableHead>
                  <TableHead className="w-24">{t('status')}</TableHead>
                  <TableHead className="w-40">{t('createdAt')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => {
                  const isExpanded = expandedId === task.id
                  return (
                    <React.Fragment key={task.id}>
                      <TableRow
                        className="cursor-pointer transition-colors hover:bg-accent/40"
                        onClick={() => toggleExpand(task.id)}
                      >
                        <TableCell>
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-label">#{task.id}</TableCell>
                        <TableCell className="max-w-md truncate text-body">
                          {task.message || '-'}
                        </TableCell>
                        <TableCell>
                          <VideoTaskStatusBadge status={task.status} />
                        </TableCell>
                        <TableCell className="text-label text-muted-foreground">
                          {formatDateTimeYmdHm(task.createdAt, locale)}
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell colSpan={5} className="p-3">
                            {detailQuery.isFetching && !expandedTask ? (
                              <VideoTaskRowLoading />
                            ) : detailQuery.error ? (
                              <ErrorState
                                dense
                                message={t('detailLoadFailed')}
                                hint={toUserFriendlyMessage(detailQuery.error)}
                                onRetry={() => void detailQuery.refetch()}
                                retryLabel={tc('retry')}
                              />
                            ) : expandedTask ? (
                              <VideoTaskRowExpansion
                                task={expandedTask}
                                warning={detailQuery.data?.warning}
                              />
                            ) : null}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
