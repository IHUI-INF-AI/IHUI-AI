// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 定时发布卡片(从 new/page.tsx 抽出)
 *
 * 立即/定时切换 + datetime-local 输入。
 *
 * AGENTS.md §4:rounded-md(禁 rounded-full)/ 无分割线 / subtle hover
 */

import { useTranslations } from 'next-intl'
import { Clock, Zap } from 'lucide-react'
import { Card, CardContent, Label, Input, Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'

export type ScheduleMode = 'now' | 'schedule'

export interface ScheduleCardProps {
  readonly scheduleMode: ScheduleMode
  readonly onScheduleModeChange: (v: ScheduleMode) => void
  readonly scheduledAt: string
  readonly onScheduledAtChange: (v: string) => void
}

export function ScheduleCard({
  scheduleMode,
  onScheduleModeChange,
  scheduledAt,
  onScheduledAtChange,
}: ScheduleCardProps) {
  const t = useTranslations('publish')

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <Label>{t('new.schedule')}</Label>
        <div className="flex gap-2">
          <Button
            variant="bare"
            type="button"
            onClick={() => onScheduleModeChange('now')}
            className={cn(
              'h-auto',
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-stroke-default px-3 py-2 text-body transition-colors',
              scheduleMode === 'now'
                ? 'border-stroke-selected bg-primary/5 text-foreground'
                : 'border-stroke-default text-muted-foreground hover:bg-accent',
            )}
          >
            <Zap className="h-4 w-4" />
            {t('new.submitNow')}
          </Button>
          <Button
            variant="bare"
            type="button"
            onClick={() => onScheduleModeChange('schedule')}
            className={cn(
              'h-auto',
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-stroke-default px-3 py-2 text-body transition-colors',
              scheduleMode === 'schedule'
                ? 'border-stroke-selected bg-primary/5 text-foreground'
                : 'border-stroke-default text-muted-foreground hover:bg-accent',
            )}
          >
            <Clock className="h-4 w-4" />
            {t('new.submitSchedule')}
          </Button>
        </div>
        {scheduleMode === 'schedule' && (
          <Input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => onScheduledAtChange(e.target.value)}
          />
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
