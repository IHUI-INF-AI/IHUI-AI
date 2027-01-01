// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations, useLocale } from 'next-intl'
import { formatLocalDateTime } from '@/lib/date-utils'
import { Workflow, Zap, Clock, Play, Plus } from 'lucide-react'
import {
  TapTarget, Loading, Button, Card, CardHeader, CardTitle, CardDescription, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { TRIGGER_BADGE, STATUS_DOT, TRIGGER_KEYS, WF_STATUS_KEYS } from './helpers'
import type { WfStatus, WorkflowItem } from './types'

interface Props {
  wfs: WorkflowItem[]
  isLoading: boolean
  onItemClick: (id: string) => void
  /** 空态里的新建入口，避免用户空列表时找不到下一步 */
  onCreate?: () => void
}

export function WorkflowCardList({ wfs, isLoading, onItemClick, onCreate }: Props) {
  const t = useTranslations('workflows')
  const locale = useLocale()
  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (wfs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg py-10 text-center text-body text-muted-foreground">
        <p>{t('noData')}</p>
        {onCreate && (
          <Button size="sm" onClick={onCreate}>
            <Plus className="h-4 w-4" />
            {t('create.title')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
      {wfs.map((w) => {
        const stepCount = Array.isArray(w.steps) ? w.steps.length : 0
        const status: WfStatus = w.isActive ? 'active' : 'inactive'
        return (
          <TapTarget asChild><Card
            key={w.id}
            role="button"
            tabIndex={0}
            className="cursor-pointer transition-colors hover:bg-accent/40 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus"
            onClick={() => onItemClick(w.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onItemClick(w.id)
              }
            }}
          >
            <CardHeader className="space-y-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted-soft text-primary">
                  <Workflow className="h-5 w-5" />
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-label font-medium',
                    TRIGGER_BADGE[w.triggerType],
                  )}
                >
                  <Zap className="h-3 w-3" />
                  {t(TRIGGER_KEYS[w.triggerType]!)}
                </span>
              </div>
              <CardTitle className="text-base">{w.name}</CardTitle>
              <CardDescription className="line-clamp-2 break-words text-label">
                {w.description || '-'}
              </CardDescription>
            </CardHeader>
            <CardContent className="min-[640px]:p-3 flex items-center justify-between p-3 pt-0 text-label text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Play className="h-3 w-3" />
                {t('stepsCount', { count: stepCount })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[status])} />
                {t(WF_STATUS_KEYS[status]!)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatLocalDateTime(w.createdAt, locale)}
              </span>
            </CardContent>
          </Card></TapTarget>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
