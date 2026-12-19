// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { CalendarClock, Repeat, Sunrise } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button, Input, Textarea } from '@ihui/ui-react'

import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import {
  SCHEDULE_FIELD_CLASS as FIELD_CLASS,
  type TriggerKind,
} from './master-schedule-composer-model'

const KINDS: Array<{ key: TriggerKind; label: string; icon: typeof Sunrise }> = [
  { key: 'always', label: '7×24 常驻', icon: Repeat },
  { key: 'daily', label: '每天', icon: Sunrise },
  { key: 'interval', label: '每隔一段', icon: Repeat },
  { key: 'once', label: '某个时刻一次', icon: CalendarClock },
]

/** 「什么时候」：触发方式四选一 + 对应时间输入。 */
export function ScheduleTriggerFields({
  kind,
  onKind,
  dailyAt,
  onDailyAt,
  minutes,
  onMinutes,
  at,
  onAt,
}: {
  kind: TriggerKind
  onKind: (kind: TriggerKind) => void
  dailyAt: string
  onDailyAt: (value: string) => void
  minutes: string
  onMinutes: (value: string) => void
  at: string
  onAt: (value: string) => void
}) {
  return (
    <div className="space-y-1">
      <span className="text-size-badge text-master-ink-subtle">什么时候</span>
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((item) => {
          const Icon = item.icon
          const active = kind === item.key
          return (
            <Button
              variant="bare"
              key={item.key}
              type="button"
              onClick={() => onKind(item.key)}
              aria-pressed={active}
              className={cn(
                'h-auto',
                'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-size-badge transition',
                active
                  ? 'bg-master-gold-soft text-master-gold'
                  : 'border-line-container bg-master-surface text-master-ink-muted hover:bg-master-soft',
              )}
            >
              <Icon className="h-3 w-3" aria-hidden />
              {item.label}
            </Button>
          )
        })}
      </div>
      <div className="pt-1">
        {kind === 'always' ? (
          <p className="text-size-label text-master-ink-muted">
            全天候不停，约每 {ALWAYS_ON_INTERVAL_MINUTES}{' '}
            分钟自动接一轮（上一轮没跑完不叠跑），建完马上先跑第一轮
          </p>
        ) : kind === 'daily' ? (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            每天
            <Input
              type="time"
              value={dailyAt}
              onChange={(event) => onDailyAt(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[104px]')} h-auto`}
              aria-label="每天几点"
            />
            提醒
          </label>
        ) : kind === 'interval' ? (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            每隔
            <Input
              type="number"
              min={5}
              max={1440}
              value={minutes}
              onChange={(event) => onMinutes(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[84px]')} h-auto`}
              aria-label="间隔分钟数"
            />
            分钟
          </label>
        ) : (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            在
            <Input
              type="datetime-local"
              value={at}
              onChange={(event) => onAt(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[196px]')} h-auto`}
              aria-label="具体时刻"
            />
            提醒一次
          </label>
        )}
      </div>
    </div>
  )
}

/** 「让谁到点干活」：自由输入 + 注册表智能体名 datalist 建议。 */
export function ScheduleAgentFields({
  kind,
  agent,
  onAgent,
  task,
  onTask,
  agentNames,
  editDispatchTarget,
}: {
  kind: TriggerKind
  agent: string
  onAgent: (value: string) => void
  task: string
  onTask: (value: string) => void
  agentNames: string[]
  /** 原本到点派给某个智能体、且正在编辑这一条时，展示原指派对象，供「清空改回只提醒」提示。 */
  editDispatchTarget?: string | null
}) {
  return (
    <div className="space-y-1">
      <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-agent">
        {kind === 'always'
          ? '让哪个智能体 7×24 常驻干活？'
          : '想让某个智能体到点干活？（留空就是只提醒你）'}
      </label>
      <Input
        id="schedule-agent"
        value={agent}
        onChange={(event) => onAgent(event.target.value)}
        maxLength={120}
        list="master-schedule-agent-options"
        placeholder="点开选一个，或直接输名字"
        className={`${FIELD_CLASS} h-auto`}
      />
      <datalist id="master-schedule-agent-options">
        {agentNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {agent.trim() ? (
        <Textarea
          value={task}
          onChange={(event) => onTask(event.target.value)}
          rows={2}
          maxLength={500}
          aria-label="让智能体做什么"
          placeholder="让它做什么？不填就用上面那句提醒当任务"
          className={cn(FIELD_CLASS, 'resize-none leading-5')}
        />
      ) : null}
      {editDispatchTarget ? (
        <p className="text-size-badge leading-4 text-master-ink-subtle">
          原来到点派给「{editDispatchTarget || '某个智能体'}」；把这个框清空，就改回只提醒你。
        </p>
      ) : null}
    </div>
  )
}
