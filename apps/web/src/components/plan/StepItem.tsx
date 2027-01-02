// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronUp, ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'
import { TapTarget, Button, NativeSelect } from '@ihui/ui-react'
import type { PlanStep, PlanStepStatus, PlanPriority } from '@ihui/shared/plan/index'
import { PLAN_STEP_STATUS_OPTIONS, PLAN_PRIORITY_OPTIONS } from '@ihui/shared/plan/index'

interface StepItemProps {
  step: PlanStep
  index: number
  total: number
  onStatusChange: (status: PlanStepStatus) => void
  onPriorityChange: (priority: PlanPriority) => void
  onMoveUp: () => void
  onMoveDown: () => void
  onRemove: () => void
  draggable?: boolean
  onDragStart?: () => void
  onDragOver?: (e: React.DragEvent) => void
  onDrop?: () => void
  onDragEnd?: () => void
  isDragging?: boolean
  isDragOver?: boolean
}

export function StepItem({
  step,
  index,
  total,
  onStatusChange,
  onPriorityChange,
  onMoveUp,
  onMoveDown,
  onRemove,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragging = false,
  isDragOver = false,
}: StepItemProps) {
  const t = useTranslations('plan')
  const statusOption = PLAN_STEP_STATUS_OPTIONS.find((o) => o.value === step.status)
  const priorityOption = PLAN_PRIORITY_OPTIONS.find((o) => o.value === step.priority)

  return (
    <TapTarget asChild><div
      className={cn(
        'group flex items-start gap-2 rounded-md border border-line-container bg-card p-2.5 transition-colors hover:bg-accent/40',
        isDragging && 'opacity-40',
        isDragOver && 'ring-2 ring-line-focus',
      )}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
    >
      {draggable && (
        <span
          className="mt-0.5 hidden cursor-grab text-muted-foreground/40 hover:text-muted-foreground min-[640px]:block"
          aria-hidden
        >
          <GripVertical className="h-4 w-4" />
        </span>
      )}
      <span className="mt-0.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-md bg-muted px-1 text-label font-medium text-muted-foreground tabular-nums">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-body font-medium leading-snug">{step.title}</p>
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <Button
              size="icon"
              variant="ghost"
              onClick={onMoveUp}
              disabled={index === 0}
              aria-label={t('form.moveUp')}
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={onMoveDown}
              disabled={index === total - 1}
              aria-label={t('form.moveDown')}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            <RowDeleteButton
              size="icon"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              onClick={onRemove}
              aria-label={t('form.removeStep')}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            />
          </div>
        </div>
        {step.description && (
          <p className="line-clamp-2 text-label text-muted-foreground">{step.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <NativeSelect
            value={step.status}
            onChange={(e) => onStatusChange(e.target.value as PlanStepStatus)}
            className={cn(
              'h-6 cursor-pointer rounded-md border-0 px-2 text-label font-medium outline-none',
              statusOption?.color,
            )}
            aria-label={t('stepStatusAria')}
          >
            {PLAN_STEP_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            value={step.priority}
            onChange={(e) => onPriorityChange(e.target.value as PlanPriority)}
            className={cn(
              'h-6 cursor-pointer rounded-md border-0 px-2 text-label font-medium outline-none',
              priorityOption?.color,
            )}
            aria-label={t('stepPriorityAria')}
          >
            {PLAN_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {t(opt.labelKey)}
              </option>
            ))}
          </NativeSelect>
          {step.estimatedMinutes !== undefined && step.estimatedMinutes > 0 && (
            <span className="text-label text-muted-foreground">
              {t('estimatedMinutes', { count: step.estimatedMinutes })}
            </span>
          )}
        </div>
      </div>
    </div></TapTarget>
  )
}

export default StepItem
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠