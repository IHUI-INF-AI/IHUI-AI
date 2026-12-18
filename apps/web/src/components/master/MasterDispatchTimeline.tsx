// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单步骤时间轴(2026-12-07 立)。
 *
 * 「这条派单到底按什么顺序走了哪些步」此前只能靠翻消息列表自己拼;DAG 给的是
 * 拓扑不是时序。这里把「派单创建 + 每条真实消息」按时间排成一条竖轴,每个点都是
 * 真实发生的事件 —— 不编造状态变更时刻(数据面没有这个字段),没有时间戳的事件不画。
 *
 * buildTimelineEvents 是纯函数,判据钉在 __tests__/master-dispatch-timeline.test.ts。
 */
import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import {
  Flag,
  MessageSquare,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  type LucideIcon,
} from 'lucide-react'

import type { AgentMessage, SubagentDispatch } from '@ihui/shared/subagents'

/** 时间轴事件:每一条都能在数据面上找到出处 */
export interface TimelineEvent {
  id: string
  /** ISO 时刻;缺失或非法的事件不进轴 */
  at: string
  kind: 'dispatch' | AgentMessage['messageType']
  /** 事件主角,如「coder → reviewer」 */
  title: string
  /** 正文摘要(单行截断) */
  detail?: string
}

const MESSAGE_KIND_KEYS: Record<AgentMessage['messageType'], string> = {
  task: 'msgTask',
  review: 'msgReview',
  critique: 'msgCritique',
  vote: 'msgVote',
  result: 'msgResult',
}

/** 消息类型 → 时间轴点样式(色取 master 语义色板) */
const KIND_DOT: Record<TimelineEvent['kind'], string> = {
  dispatch: 'bg-master-gold text-master-gold-foreground',
  task: 'bg-master-blue text-master-blue-foreground',
  review: 'bg-master-violet text-master-violet-foreground',
  critique: 'bg-master-orange text-master-orange-foreground',
  vote: 'bg-master-green text-master-green-foreground',
  result: 'bg-master-green text-master-green-foreground',
}

const KIND_ICON: Record<TimelineEvent['kind'], LucideIcon> = {
  dispatch: Flag,
  task: MessageSquare,
  review: ShieldCheck,
  critique: ThumbsDown,
  vote: ThumbsUp,
  result: Trophy,
}

/**
 * 把派单与消息转成按时间升序的事件轴。
 * - 派单创建事件恒在(createdAt 非法时按「未判定」置顶且不冒充时间)
 * - 消息缺 timestamp / 时间非法的跳过(宁缺勿造)
 * - 同一时刻保持原序(稳定排序)
 */
export function buildTimelineEvents(
  dispatch: Pick<SubagentDispatch, 'id' | 'goal' | 'createdAt'>,
  messages: AgentMessage[],
  dispatchTitle = '',
): TimelineEvent[] {
  const events: TimelineEvent[] = []
  const created = Date.parse(dispatch.createdAt)
  if (!Number.isNaN(created)) {
    events.push({
      id: `dispatch-${dispatch.id}`,
      at: new Date(created).toISOString(),
      kind: 'dispatch',
      title: dispatchTitle,
      detail: dispatch.goal?.trim() || undefined,
    })
  }
  for (const message of messages) {
    const at = Date.parse(message.timestamp)
    if (Number.isNaN(at)) continue
    events.push({
      id: message.id,
      at: new Date(at).toISOString(),
      kind: message.messageType,
      title: `${message.fromAgent} → ${message.toAgent}`,
      detail: message.content?.trim() || undefined,
    })
  }
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

function clockText(iso: string, locale: string, unknownLabel: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return unknownLabel
  return date.toLocaleString(locale, {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

interface DispatchTimelineProps {
  dispatch: SubagentDispatch
  messages: AgentMessage[]
  isLoading: boolean
}

export function DispatchTimeline({ dispatch, messages, isLoading }: DispatchTimelineProps) {
  const t = useTranslations('masterDispatch')
  const locale = useLocale()
  const events = useMemo(
    () => buildTimelineEvents(dispatch, messages, t('eventDispatch')),
    [dispatch, messages, t],
  )

  if (isLoading) {
    return <p className="py-8 text-center text-size-caption text-master-ink-faint">{t('loading')}</p>
  }
  if (events.length <= 1) {
    return (
      <p className="py-8 text-center text-size-caption text-master-ink-faint">
        {t('timelineEmpty')}
      </p>
    )
  }

  return (
    <ol className="relative space-y-0" data-testid="dispatch-timeline">
      {events.map((event, index) => {
        const Icon = KIND_ICON[event.kind]
        const isLast = index === events.length - 1
        return (
          <li key={event.id} className="relative flex gap-3 pb-4">
            {/* 竖线(最后一条不画下半段) */}
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[11px] top-6 bottom-0 w-px bg-master-line-3"
              />
            )}
            <span
              className={`relative z-10 mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${KIND_DOT[event.kind]}`}
            >
              <Icon className="h-3 w-3" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="text-size-label font-semibold text-master-ink">{event.title}</span>
                <span className="text-size-badge text-master-ink-faint">
                  {event.kind === 'dispatch' ? t('eventDispatchBadge') : t(MESSAGE_KIND_KEYS[event.kind])}
                </span>
                <span className="ml-auto shrink-0 text-size-badge tabular-nums text-master-ink-faint">
                  {clockText(event.at, locale, t('clockUnknown'))}
                </span>
              </div>
              {event.detail && (
                <p className="mt-0.5 line-clamp-2 break-words text-size-caption leading-5 text-master-ink-muted">
                  {event.detail}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
