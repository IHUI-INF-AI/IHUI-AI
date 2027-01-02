// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 发布日历 — 月视图 + 任务颜色编码 + 点击展开 + 拖拽改期 + 快速创建。
 * 纯 SVG/CSS 实现,无图表库依赖。
 *
 * AGENTS.md §4:rounded-md / 无分割线 / 无渐变遮罩
 */

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { TapTarget, Button, Card, CardContent, Badge } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDateTimeFields } from '@/lib/format'
import { localDayKey } from '@/lib/date-utils'

type TaskStatus = 'scheduled' | 'published' | 'failed' | 'draft'

export interface ScheduledTask {
  readonly id: string
  readonly title: string
  readonly scheduledAt: string
  readonly status: TaskStatus
  readonly platform?: string
}

interface PublishCalendarProps {
  readonly tasks: ScheduledTask[]
  readonly onReschedule: (taskId: string, newDate: Date) => void
  readonly onCreateTask: (date: Date) => void
}

const STATUS_COLOR: Record<TaskStatus, string> = {
  published: 'bg-emerald-500',
  scheduled: 'bg-blue-500',
  failed: 'bg-rose-500',
  draft: 'bg-muted-foreground',
}

const STATUS_BADGE: Record<TaskStatus, string> = {
  published: 'text-emerald-700 dark:text-emerald-400',
  scheduled: 'text-blue-700 dark:text-blue-400',
  failed: 'text-rose-700 dark:text-rose-400',
  draft: 'text-muted-foreground',
}

function toDateString(d: Date): string {
  return localDayKey(d) ?? ''
}

function groupByDate(tasks: readonly ScheduledTask[]): Map<string, ScheduledTask[]> {
  const m = new Map<string, ScheduledTask[]>()
  for (const t of tasks) {
    const d = toDateString(new Date(t.scheduledAt))
    const arr = m.get(d) ?? []
    arr.push(t)
    m.set(d, arr)
  }
  return m
}

function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1)
  const startDay = first.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: Date[] = []
  // 上月填充
  for (let i = startDay - 1; i >= 0; i--) {
    cells.push(new Date(year, month, -i))
  }
  // 本月
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(year, month, d))
  }
  // 补齐到 42 格(6 行)
  while (cells.length < 42) {
    const last = cells[cells.length - 1]
    if (!last) break
    cells.push(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))
  }
  return cells
}

export function PublishCalendar({ tasks, onReschedule, onCreateTask }: PublishCalendarProps) {
  const t = useTranslations('publish')
  // 时间格式随用户语言,不写死 'zh-CN'(五语言界面上时间档本来就该各按本地习惯)
  const locale = useLocale()
  const today = new Date()
  const [cursor, setCursor] = React.useState({ year: today.getFullYear(), month: today.getMonth() })
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null)
  const [draggedId, setDraggedId] = React.useState<string | null>(null)

  const grouped = React.useMemo(() => groupByDate(tasks), [tasks])
  const grid = React.useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor])

  const monthLabel = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
  }).format(new Date(cursor.year, cursor.month, 1))
  const weekdays = t('calWeekdays').split(',')
  const todayStr = toDateString(today)

  function prevMonth() {
    setCursor((c) =>
      c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 },
    )
  }
  function nextMonth() {
    setCursor((c) =>
      c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 },
    )
  }

  function handleDrop(date: Date) {
    if (!draggedId) return
    // 拖拽改期只该改"哪一天"。格子里的 date 是本地零点(见 dayCell 的 new Date(year,month,d)),
    // 不补回原时刻 ⇒ 一条原定 10:00 的定时发布被拖一次就静默变成 00:00,
    // 而成功 toast 只播报日期不播报时间,用户不会发现。
    const src = tasks.find((x) => x.id === draggedId)
    if (src) {
      const orig = new Date(src.scheduledAt)
      if (!Number.isNaN(orig.getTime())) {
        date.setHours(orig.getHours(), orig.getMinutes(), orig.getSeconds(), orig.getMilliseconds())
      }
    }
    onReschedule(draggedId, date)
    setDraggedId(null)
  }

  const selectedTasks = selectedDate ? (grouped.get(selectedDate) ?? []) : []

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 p-3">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              aria-label={t('calPrev')}
              type="button"
              variant="ghost"
              size="icon"
              onClick={prevMonth}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="section-title-sm">{monthLabel}</span>
            <Button
              aria-label={t('calNext')}
              type="button"
              variant="ghost"
              size="icon"
              onClick={nextMonth}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2 text-size-badge text-muted-foreground">
            {(Object.keys(STATUS_COLOR) as TaskStatus[]).map((s) => (
              <span key={s} className="flex items-center gap-1">
                <span className={cn('h-2 w-2 rounded-md', STATUS_COLOR[s])} />
                {t(`calendar.${s}` as never)}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-size-badge text-muted-foreground">
          {weekdays.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {grid.map((date, i) => {
            const ds = toDateString(date)
            const dayTasks = grouped.get(ds) ?? []
            const isCurrentMonth = date.getMonth() === cursor.month
            const isToday = ds === todayStr
            const isSelected = ds === selectedDate
            return (
              <TapTarget asChild key={i}><div
                key={i}
                role="gridcell"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(date)}
                onClick={() => setSelectedDate(ds)}
                // 2026-08-06 修复:静态 div 带 onClick 需键盘等价(jsx-a11y),
                // Enter/Space 触发日期选择
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedDate(ds)
                  }
                }}
                className={cn(
                  'min-h-[64px] cursor-pointer rounded-md border border-line-container p-1 transition-colors',
                  isCurrentMonth ? 'bg-card' : 'bg-muted-soft text-muted-foreground',
                  isToday && 'border-line-selected',
                  isSelected && 'ring-1 ring-line-focus',
                  !isSelected && !isToday && 'border-line-divider hover:border-line-container',
                )}
              >
                <div className="text-right text-size-badge">{date.getDate()}</div>
                <div className="mt-0.5 space-y-0.5">
                  {dayTasks.slice(0, 3).map((task) => (
                    <TapTarget asChild key={task.id}><div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedId(task.id)}
                      className={cn(
                        'flex items-center gap-1 truncate rounded-md bg-muted-soft px-1 py-0.5 text-size-badge',
                        STATUS_BADGE[task.status],
                      )}
                    >
                      <span
                        className={cn('h-1.5 w-1.5 shrink-0 rounded-md', STATUS_COLOR[task.status])}
                      />
                      <span className="truncate">{task.title}</span>
                    </div></TapTarget>
                  ))}
                  {dayTasks.length > 3 && (
                    <div className="text-size-badge text-muted-foreground">
                      +{dayTasks.length - 3}
                    </div>
                  )}
                </div>
              </div></TapTarget>
            )
          })}
        </div>

        {selectedDate && (
          <div className="mt-3 space-y-2 rounded-md bg-muted-soft p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-label font-medium">
                {selectedDate} · {t('calendar.taskCount', { count: selectedTasks.length })}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-size-badge"
                onClick={() => onCreateTask(new Date(selectedDate))}
              >
                <Plus className="mr-1 h-3 w-3" />
                {t('calendar.createTask')}
              </Button>
            </div>
            {selectedTasks.length === 0 ? (
              <p className="text-size-caption text-muted-foreground">{t('calendar.noTasks')}</p>
            ) : (
              <div className="space-y-1">
                {selectedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="font-[weight:inherit] flex items-center gap-2 rounded-lg bg-card px-2 py-1 text-label"
                  >
                    <Badge
                      variant="secondary"
                      className={cn('h-1.5 w-1.5 rounded-md p-0', STATUS_COLOR[task.status])}
                    />
                    <span className="flex-1 truncate">{task.title}</span>
                    {task.platform && (
                      <span className="text-size-badge text-muted-foreground">{task.platform}</span>
                    )}
                    <span className="text-size-badge text-muted-foreground">
                      {formatDateTimeFields(
                        task.scheduledAt,
                        { hour: '2-digit', minute: '2-digit' },
                        { locale },
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <p className="mt-2 text-size-badge text-muted-foreground">{t('calendar.dragHint')}</p>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠