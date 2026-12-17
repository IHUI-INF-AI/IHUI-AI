// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { ChatMessage } from '@/stores/chat'
import type { SubAgentActivity } from '@/components/ai/types'
import type { PlanStep } from '@/hooks/use-agent-progress'
import {
  stabilizeListItems,
  structurallyEqualIgnoringKeyOrder,
} from '@ihui/shared/ui/list-stabilization'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { usePaneTimelineStore, type TimelineEvent } from '@/stores/timeline-store'
import { useProgressJumpStoreForPane } from '@/stores/progress-jump-store'

interface PlanStepsTailCache {
  messages: readonly ChatMessage[]
  steps: PlanStep[]
  tailStart: number
  lastAssistantId: string
  tailGroupIndex: number
}

interface TimelineTailCache {
  t: (key: string) => string
  messages: readonly ChatMessage[]
  stable: TimelineEvent[]
  lastMessageStart: number
  lastMessageCount: number
  subAgents: readonly SubAgentActivity[]
  subAgentsStart: number
  subAgentsCount: number
}

/** 单条助手消息的 planSteps(真实 SSE 步骤优先,伪派生兜底)。 */
function buildPlanStepsForMessage(
  msg: ChatMessage,
  groupIndex: number,
  isLastAssistant: boolean,
  isStreaming: boolean,
  completedCache: Map<string, PlanStep[]>,
  t: (key: string) => string,
): PlanStep[] {
  if (msg.planSteps && msg.planSteps.length > 0) {
    completedCache.delete(msg.id)
    return msg.planSteps.map((s) => ({
      ...s,
      sourceMessageId: s.sourceMessageId ?? s.messageId ?? msg.id,
      groupIndex: s.groupIndex ?? groupIndex,
    }))
  }

  const isLast = isLastAssistant
  const isStreamingThis = isLast && isStreaming
  const isCompleted = !isLast || !isStreaming
  if (isCompleted) {
    const cached = completedCache.get(msg.id)
    if (cached) return cached
  }

  const msgSteps: PlanStep[] = []
  if (msg.reasoning && msg.reasoning.trim().length > 0) {
    msgSteps.push({
      id: `${msg.id}-reasoning`,
      step: t('stepThinking'),
      status: isStreamingThis && !msg.content ? 'in_progress' : 'completed',
      explanation: msg.reasoning,
      sourceMessageId: msg.id,
      groupIndex,
    })
  }
  if (msg.toolCalls?.length) {
    for (const tc of msg.toolCalls) {
      msgSteps.push({
        id: tc.id,
        step: tc.toolName,
        status: tc.status === 'running' ? 'in_progress' : 'completed',
        durationMs: tc.duration,
        error: tc.status === 'error',
        explanation: tc.error || (tc.repeated ? t('toolCallSkipped') : undefined),
        sourceMessageId: msg.id,
        groupIndex,
      })
    }
  }
  if (msg.content && msg.content.trim().length > 0) {
    msgSteps.push({
      id: `${msg.id}-answer`,
      step: t('stepAnswer'),
      status: isStreamingThis ? 'in_progress' : 'completed',
      sourceMessageId: msg.id,
      groupIndex,
    })
  }
  if (isCompleted) completedCache.set(msg.id, msgSteps)
  return msgSteps
}

/** 单条消息的 TimelineEvent(按消息对象引用在 WeakMap 里缓存)。 */
function messageTimelineEvents(
  m: ChatMessage,
  eventCache: WeakMap<ChatMessage, TimelineEvent[]>,
  t: (key: string) => string,
): TimelineEvent[] {
  let msgEvents = eventCache.get(m)
  if (!msgEvents) {
    const timestamp = new Date(m.createdAt).toISOString()
    msgEvents = [
      {
        id: `msg-${m.id}`,
        type: m.role === 'user' ? 'reference' : 'thinking',
        timestamp,
        title: m.role === 'user' ? t('timelineUserMessage') : t('timelineAiReply'),
        description: m.content.slice(0, 80),
        status: m.error ? 'failed' : 'done',
        messageId: m.id,
      },
    ]
    for (const tc of m.toolCalls ?? []) {
      msgEvents.push({
        id: `tc-${tc.id}`,
        type: 'tool',
        timestamp,
        title: tc.toolName,
        status: tc.status === 'success' ? 'done' : tc.status === 'error' ? 'failed' : 'running',
        messageId: m.id,
        toolCallId: tc.id,
      })
    }
    eventCache.set(m, msgEvents)
  }
  return msgEvents
}

function subAgentTimelineEvents(subAgentActivities: readonly SubAgentActivity[]): TimelineEvent[] {
  const timestamp = new Date().toISOString()
  return subAgentActivities.map((sa) => ({
    id: `sub-${sa.agentId}`,
    type: 'subagent',
    timestamp,
    title: sa.name,
    description: sa.currentStep,
    status: sa.status === 'completed' ? 'done' : sa.status === 'failed' ? 'failed' : 'running',
    meta: { agentId: sa.agentId },
  }))
}

export interface MessageListDerivationsOptions {
  messages: ChatMessage[]
  isStreaming: boolean
  subAgentActivitiesProp?: SubAgentActivity[]
  t: (key: string) => string
}

/** 派生 planSteps / timeline events(2026-07-28 ~ 2026-07-31 立)。
 *  - 不返回任何被 render 直接消费的值(planSteps 仅用于写入 ProgressJumpStore,
 *    timeline events 仅用于同步到 timeline store),故本 hook 无需返回值。
 *  - messages.length === 0 时清空 planSteps 缓存(避免旧会话条目累积)。 */
export function useMessageListDerivations({
  messages,
  isStreaming,
  subAgentActivitiesProp,
  t,
}: MessageListDerivationsOptions): void {
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  // TimelineStore:事件列表(2026-07-28 立;2026-07-31 立,移除 tab 切换,单一对话流视图)
  // - tab 切换已移除(对齐 主流 IDE 单一对话流),保留 events 供其他组件共享
  // 票60 普查批(2026-10-21):按窗格寻址 —— 本 hook 每窗格都跑,setEvents 又是整体替换,
  // 走根单例时 pane-1 切会话会把根窗格时间线顶掉;Provider 外仍回落根单例(单窗格形态不变)。
  const timelineStore = usePaneTimelineStore()
  const timelineEvents = timelineStore((s) => s.events)
  const setTimelineEvents = timelineStore((s) => s.setEvents)

  // ChatStore:subAgentActivities(2026-07-28 立)用于派生 TimelineEvent + SubAgentTaskTree
  // 优先用 prop 传入的 subAgentActivities(由 ai-side-panel 派生),
  // 兜底从 useChatStore 内部读取(独立使用 MessageList 的场景)
  const subAgentActivitiesFromStore = chatStore((s) => s.subAgentActivities)
  const subAgentActivities = subAgentActivitiesProp ?? subAgentActivitiesFromStore

  // 最后一条 assistant 消息 ID(用于 planSteps 状态判定 + subagent 关联)
  const lastAssistantMessageId = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m && m.role === 'assistant') return m.id
    }
    return null
  }, [messages])

  // P0 流式性能优化(2026-08-02):缓存"已完成" assistant 消息的 planSteps
  // - 每个 token 到达 → messages 引用变化 → planSteps useMemo 重算 + linkPlanStepToMessage effect 触发写 store
  // - 已完成消息(非最后一条 / 非流式中)的 planSteps 不会变,缓存命中跳过 O(stepsPerMessage) 重算
  // - key 用 msg.id,切换会话(messages.length===0)时清空(见下方 cleanup effect)
  // - 语言切换时 next-intl 返回新 t 引用 → 触发 useMemo 重算 → prevTRef 检测到变化清空缓存,避免旧翻译残留
  const completedPlanStepsRef = React.useRef<Map<string, PlanStep[]>>(new Map())
  const prevTRef = React.useRef<typeof t | null>(null)
  // 性能(2026-12-17 对标 Chrome):已完成消息的 TimelineEvent 按消息对象引用缓存。
  // 流式每个 token 只有最后一条消息是新的,旧消息对象引用不变 ⇒ 直接复用旧事件数组,
  // 不再每 token 对整段会话重复 new Date().toISOString() 与对象分配(O(N) Date 解析/帧)。
  const messageEventsCacheRef = React.useRef<WeakMap<ChatMessage, TimelineEvent[]>>(new WeakMap())
  // G-108(2026-10-18 立):两张派生列表各自记住上一帧那份数组 —— 内容逐元素结构等值时
  // 复用旧引用(整表等值则复用数组本身),否则每个 token 到达都换新引用,
  // 订阅方(ProgressJumpStore 链接效应 / timeline 消费组件)整列表重跑 = 「闪一下」那一型。
  const lastPlanStepsRef = React.useRef<PlanStep[]>([])
  const lastDerivedEventsRef = React.useRef<TimelineEvent[]>([])
  // 性能(2026-12-17 对标 Chrome):两条派生列表都做流式尾消息快路径 ——
  // 旧逻辑每个 token 都要 filter/遍历全部消息再跑一遍 O(N) 结构判等,
  // 现仅重算末条消息贡献的步骤/事件,前缀对象与数组按引用复用。
  const planStepsTailRef = React.useRef<PlanStepsTailCache | null>(null)
  const derivedEventsTailRef = React.useRef<TimelineTailCache | null>(null)
  const subAgentEventsCacheRef = React.useRef<WeakMap<readonly SubAgentActivity[], TimelineEvent[]>>(
    new WeakMap(),
  )

  // PlanStepsCard 数据源(2026-07-31 深度优化,遵循统一工程规范):
  // W1(2026-09-12 立):真实 SSE 事件优先,伪派生为兜底。
  //   - 优先级 1(真实):后端 plan_updated SSE 事件经 send-message.ts onPlanUpdate →
  //     useChatStore.setMessagePlanSteps 写入 msg.planSteps(权威快照,整体替换)。
  //     某条消息存在真实步骤时,直接透传该消息的真实步骤并跳过其全部伪派生
  //     (修复 bug D4:否则真实事件落地后会被下方伪派生结果覆盖)。
  //   - 优先级 2(兜底,以下原始逻辑):msg.planSteps 为空时(旧会话 / 未收到真实事件),
  //     仍基于 messages 伪派生,覆盖 3 类步骤:
  //       ① reasoning(推理模型思考过程)→ "思考" 步骤(完整保留 explanation,不截断)
  //       ② toolCalls(工具调用)→ 每个工具一个步骤(带 error 标记 + 完整 duration)
  //       ③ content(最终回答)→ "回答" 步骤
  // 历史背景:普通对话走 streamChat → /api/ai/chat/stream → /api/llm/complete/stream,
  // 不经过 LangGraph agent,因此 useAgentProgress.start() 即使接通也得不到 plan events
  // (且 graph 未注册时返回 503)。
  // 深度优化字段:
  //   - error: toolCalls status=error 时为 true,PlanStepsCard 显示红色错误样式
  //   - sourceMessageId: 关联消息 ID,用于点击步骤跳转消息 + hover 联动
  //   - groupIndex: 同一条 assistant 消息的步骤同组,组间视觉分隔
  const planSteps = React.useMemo<PlanStep[]>(() => {
    // 语言切换时清空缓存(避免缓存中保留旧翻译,t 加入 deps 确保 useMemo 在 t 变化时重算)
    if (prevTRef.current !== t) {
      completedPlanStepsRef.current.clear()
      messageEventsCacheRef.current = new WeakMap()
      prevTRef.current = t
      planStepsTailRef.current = null
    }
    const prevTail = planStepsTailRef.current
    if (
      prevTail &&
      messages.length > 0 &&
      messages.length === prevTail.messages.length &&
      lastAssistantMessageId === prevTail.lastAssistantId &&
      lastPlanStepsRef.current === prevTail.steps
    ) {
      let samePrefix = true
      for (let i = 0; i < messages.length - 1; i += 1) {
        if (messages[i] !== prevTail.messages[i]) {
          samePrefix = false
          break
        }
      }
      const last = messages[messages.length - 1]
      if (samePrefix && last && last.role === 'assistant' && last.id === prevTail.lastAssistantId) {
        const prevSteps = prevTail.steps
        const tailStart = prevTail.tailStart
        const prevTailLen = prevSteps.length - tailStart
        const newTail = buildPlanStepsForMessage(
          last,
          prevTail.tailGroupIndex,
          true,
          isStreaming,
          completedPlanStepsRef.current,
          t,
        )
        let sameTail = newTail.length === prevTailLen
        if (sameTail) {
          for (let i = 0; i < newTail.length; i += 1) {
            if (
              !structurallyEqualIgnoringKeyOrder(prevSteps[tailStart + i], newTail[i])
            ) {
              sameTail = false
              break
            }
          }
        }
        let nextSteps: PlanStep[]
        if (sameTail) {
          nextSteps = prevSteps
        } else {
          nextSteps = new Array<PlanStep>(tailStart + newTail.length)
          for (let i = 0; i < tailStart; i += 1) nextSteps[i] = prevSteps[i]!
          for (let i = 0; i < newTail.length; i += 1) {
            const oldStep = i < prevTailLen ? prevSteps[tailStart + i] : undefined
            nextSteps[tailStart + i] =
              oldStep !== undefined && structurallyEqualIgnoringKeyOrder(oldStep, newTail[i])
                ? oldStep
                : newTail[i]!
          }
        }
        lastPlanStepsRef.current = nextSteps
        planStepsTailRef.current = {
          messages,
          steps: nextSteps,
          tailStart,
          lastAssistantId: prevTail.lastAssistantId,
          tailGroupIndex: prevTail.tailGroupIndex,
        }
        return nextSteps
      }
    }

    const steps: PlanStep[] = []
    let assistantIndex = 0
    let tailStart = -1
    let tailGroupIndex = -1
    for (const msg of messages) {
      if (msg.role !== 'assistant') continue
      const groupIndex = assistantIndex
      assistantIndex += 1
      const isLast = msg.id === lastAssistantMessageId
      if (isLast) {
        tailStart = steps.length
        tailGroupIndex = groupIndex
      }
      const msgSteps = buildPlanStepsForMessage(
        msg,
        groupIndex,
        isLast,
        isStreaming,
        completedPlanStepsRef.current,
        t,
      )
      for (const step of msgSteps) steps.push(step)
    }
    const stableSteps = stabilizeListItems(lastPlanStepsRef.current, steps)
    lastPlanStepsRef.current = stableSteps
    planStepsTailRef.current =
      lastAssistantMessageId !== null && tailStart >= 0
        ? {
            messages,
            steps: stableSteps,
            tailStart,
            lastAssistantId: lastAssistantMessageId,
            tailGroupIndex,
          }
        : null
    return stableSteps
    // W1(2026-09-12 立):依赖数组中的 messages 即 msg.planSteps 的等价依赖 ——
    // setMessagePlanSteps 走 `s.messages.slice()` 生成新数组引用,真实事件落地后
    // messages 引用变化即触发本 useMemo 重算,无需额外依赖。
  }, [messages, lastAssistantMessageId, isStreaming, t])

  // Phase 19 集成(2026-07-31 立):把 planStep → message 映射写入 ProgressJumpStore
  // 供 PlanStepsCard 点击步骤跳转 + hover 联动 + message-list 反向高亮
  // 票60 残余(2026-10-21):映射按窗格寻址写入,别的窗格不再看到本窗格这套联动关系
  const jumpStore = useProgressJumpStoreForPane()
  const linkPlanStepToMessage = jumpStore((s) => s.linkPlanStepToMessage)
  React.useEffect(() => {
    for (const step of planSteps) {
      if (step.sourceMessageId) {
        linkPlanStepToMessage(step.id, step.sourceMessageId)
      }
    }
  }, [planSteps, linkPlanStepToMessage])

  // 从 messages + subAgentActivities 派生 TimelineEvent 列表
  // 上游没传 events 时,本地基于 messages 派生供右侧时间线 tab 渲染
  // P0 流式性能优化(2026-08-02):useDeferredValue 延迟 derivedEvents 的可见更新,
  // 流式 token 到达时(useMemo 仍重算,但 deferred 返回旧值)避免 effect 频繁写 store
  // → store 订阅组件(plan-steps-card / timeline-tab)不会每个 token 都 re-render
  const derivedEventsValue = React.useMemo<TimelineEvent[]>(() => {
    const eventCache = messageEventsCacheRef.current
    const prevTail = derivedEventsTailRef.current
    const prevStable = lastDerivedEventsRef.current
    if (
      prevTail &&
      prevTail.t === t &&
      prevTail.stable === prevStable &&
      messages.length > 0 &&
      messages.length === prevTail.messages.length &&
      subAgentActivities === prevTail.subAgents
    ) {
      let samePrefix = true
      for (let i = 0; i < messages.length - 1; i += 1) {
        if (messages[i] !== prevTail.messages[i]) {
          samePrefix = false
          break
        }
      }
      if (samePrefix) {
        const last = messages[messages.length - 1]!
        const prevLast = prevTail.messages[messages.length - 1]!
        if (last === prevLast) {
          derivedEventsTailRef.current = { ...prevTail, messages }
          return prevStable
        }
        const msgEvents = messageTimelineEvents(last, eventCache, t)
        if (
          msgEvents.length === prevTail.lastMessageCount &&
          prevTail.subAgentsStart === prevTail.lastMessageStart + prevTail.lastMessageCount &&
          prevStable.length === prevTail.subAgentsStart + prevTail.subAgentsCount
        ) {
          const base = prevTail.lastMessageStart
          const stableTail = new Array<TimelineEvent>(msgEvents.length)
          let allSame = true
          for (let i = 0; i < msgEvents.length; i += 1) {
            const prevEvent = prevStable[base + i]!
            const nextEvent = msgEvents[i]!
            if (structurallyEqualIgnoringKeyOrder(prevEvent, nextEvent)) {
              stableTail[i] = prevEvent
            } else {
              allSame = false
              stableTail[i] = nextEvent
            }
          }
          let stableEvents: TimelineEvent[]
          if (allSame) {
            stableEvents = prevStable
          } else {
            stableEvents = prevStable.slice()
            for (let i = 0; i < stableTail.length; i += 1) {
              stableEvents[base + i] = stableTail[i]!
            }
          }
          lastDerivedEventsRef.current = stableEvents
          derivedEventsTailRef.current = {
            ...prevTail,
            messages,
            stable: stableEvents,
            lastMessageCount: msgEvents.length,
            subAgentsStart: base + msgEvents.length,
          }
          return stableEvents
        }
      }
    }

    const events: TimelineEvent[] = []
    let lastMessageStart = 0
    let lastMessageCount = 0
    for (let i = 0; i < messages.length; i += 1) {
      const m = messages[i]!
      const msgEvents = messageTimelineEvents(m, eventCache, t)
      if (i === messages.length - 1) {
        lastMessageStart = events.length
        lastMessageCount = msgEvents.length
      }
      for (const event of msgEvents) events.push(event)
    }
    const subAgentsStart = events.length
    let subEvents = subAgentEventsCacheRef.current.get(subAgentActivities)
    if (!subEvents) {
      subEvents = subAgentTimelineEvents(subAgentActivities)
      subAgentEventsCacheRef.current.set(subAgentActivities, subEvents)
    }
    for (const event of subEvents) events.push(event)
    const stableEvents = stabilizeListItems(lastDerivedEventsRef.current, events)
    lastDerivedEventsRef.current = stableEvents
    derivedEventsTailRef.current =
      messages.length > 0
        ? {
            t,
            messages,
            stable: stableEvents,
            lastMessageStart,
            lastMessageCount,
            subAgents: subAgentActivities,
            subAgentsStart,
            subAgentsCount: subEvents.length,
          }
        : null
    return stableEvents
  }, [messages, subAgentActivities, t])
  // deferred 值:urgent render 返回旧值,空闲时再更新 → 减少 effect 写 store 频率
  const derivedEvents = React.useDeferredValue(derivedEventsValue)

  // 上游无 events 时,同步派生 events 到 store(供外部组件共享)
  React.useEffect(() => {
    if (timelineEvents.length === 0 && derivedEvents.length > 0) {
      setTimelineEvents(derivedEvents)
    }
  }, [derivedEvents, timelineEvents.length, setTimelineEvents])

  // 消息列表重置(切换会话)时清空 planSteps 缓存(避免旧会话条目累积)
  React.useEffect(() => {
    if (messages.length === 0) {
      completedPlanStepsRef.current.clear()
    }
  }, [messages.length])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
