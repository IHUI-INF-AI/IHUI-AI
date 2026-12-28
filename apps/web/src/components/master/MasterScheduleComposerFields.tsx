// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useTranslations } from 'next-intl'
import { CalendarClock, Repeat, Sunrise } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button, Input, Textarea } from '@ihui/ui-react'

import { ALWAYS_ON_INTERVAL_MINUTES } from './master-expand-kits'
import {
  SCHEDULE_FIELD_CLASS as FIELD_CLASS,
  type TriggerKind,
} from './master-schedule-composer-model'

const KINDS: Array<{ key: TriggerKind; labelKey: string; icon: typeof Sunrise }> = [
  { key: 'always', labelKey: 'kindAlways', icon: Repeat },
  { key: 'daily', labelKey: 'kindDaily', icon: Sunrise },
  { key: 'interval', labelKey: 'kindInterval', icon: Repeat },
  { key: 'once', labelKey: 'kindOnce', icon: CalendarClock },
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
  const t = useTranslations('masterSchedule')
  return (
    <div className="space-y-1">
      <span className="text-size-badge text-master-ink-subtle">{t('when')}</span>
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
              {t(item.labelKey)}
            </Button>
          )
        })}
      </div>
      <div className="pt-1">
        {kind === 'always' ? (
          <p className="text-size-label text-master-ink-muted">
            {t('alwaysHint', { minutes: ALWAYS_ON_INTERVAL_MINUTES })}
          </p>
        ) : kind === 'daily' ? (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            {t('dailyPrefix')}
            <Input
              type="time"
              value={dailyAt}
              onChange={(event) => onDailyAt(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[104px]')} h-auto`}
              aria-label={t('dailyAria')}
            />
            {t('dailySuffix')}
          </label>
        ) : kind === 'interval' ? (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            {t('intervalPrefix')}
            <Input
              type="number"
              min={5}
              max={1440}
              value={minutes}
              onChange={(event) => onMinutes(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[84px]')} h-auto`}
              aria-label={t('intervalAria')}
            />
            {t('intervalSuffix')}
          </label>
        ) : (
          <label className="inline-flex items-center gap-1.5 text-size-label text-master-ink-muted">
            {t('oncePrefix')}
            <Input
              type="datetime-local"
              value={at}
              onChange={(event) => onAt(event.target.value)}
              className={`${cn(FIELD_CLASS, 'w-[196px]')} h-auto`}
              aria-label={t('onceAria')}
            />
            {t('onceSuffix')}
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
  const t = useTranslations('masterSchedule')
  return (
    <div className="space-y-1">
      <label className="text-size-badge text-master-ink-subtle" htmlFor="schedule-agent">
        {kind === 'always' ? t('agentLabelAlways') : t('agentLabelRemind')}
      </label>
      <Input
        id="schedule-agent"
        value={agent}
        onChange={(event) => onAgent(event.target.value)}
        maxLength={120}
        list="master-schedule-agent-options"
        placeholder={t('agentPlaceholder')}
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
          aria-label={t('taskAria')}
          placeholder={t('taskPlaceholder')}
          className={cn(FIELD_CLASS, 'resize-none leading-5')}
        />
      ) : null}
      {editDispatchTarget ? (
        <p className="text-size-badge leading-4 text-master-ink-subtle">
          {t('dispatchNote', { target: editDispatchTarget || t('dispatchTargetFallback') })}
        </p>
      ) : null}
    </div>
  )
}