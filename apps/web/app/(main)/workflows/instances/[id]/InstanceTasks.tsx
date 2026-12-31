// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { ListChecks, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { STATUS_BADGE } from './helpers'
import { INSTANCE_STATUS_KEYS } from '../../helpers'
import type { Task } from './types'
import { Loading, TapTarget } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Props {
  tasks: Task[]
  isLoading: boolean
  error?: string | null
  onRetry?: () => void
}

export function InstanceTasks({ tasks, isLoading, error, onRetry }: Props) {
  const t = useTranslations('workflows')
  const tc = useTranslations('common')
  return (
    <div className="space-y-2">
      <h2 className="flex items-center gap-2 section-title-sm">
        <ListChecks className="h-4 w-4 text-primary" />
        {t('instanceDetail.tasks')}
      </h2>
      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          dense
          message={error || tc('loadFailed')}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : tasks.length === 0 ? (
        <Empty icon={ListChecks} title={t('instanceDetail.noTasks')} />
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  )
}

function TaskRow({ task }: { task: Task }) {
  const t = useTranslations('workflows')
  const [open, setOpen] = React.useState(false)
  return (
    <div className="rounded-lg bg-card">
      <TapTarget
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/30"
      >
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0" />
        )}
        <span className="w-8 shrink-0 text-label text-muted-foreground">#{task.step}</span>
        <span className="min-w-0 flex-1 break-words text-body font-medium">{task.name}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
          {task.type}
        </span>
        <span
          className={cn('rounded px-1.5 py-0.5 text-label font-medium', STATUS_BADGE[task.status])}
        >
          {t(INSTANCE_STATUS_KEYS[task.status] ?? 'instanceStatus.unknown')}
        </span>
      </TapTarget>
      {open && (
        <div className="space-y-2 px-4 py-2 text-label">
          {task.error && (
            <div className="rounded-md bg-destructive-soft p-2 text-destructive">
              <div className="mb-1 font-medium">{t('instanceDetail.error')}</div>
              <pre className="overflow-auto leading-relaxed">{task.error}</pre>
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2">
            <div>
              <div className="mb-1 font-medium text-muted-foreground">
                {t('instanceDetail.input')}
              </div>
              <pre className="overflow-auto rounded bg-muted p-2 leading-relaxed">
                {JSON.stringify(task.input ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <div className="mb-1 font-medium text-muted-foreground">
                {t('instanceDetail.output')}
              </div>
              <pre className="overflow-auto rounded bg-muted p-2 leading-relaxed">
                {JSON.stringify(task.output ?? null, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
