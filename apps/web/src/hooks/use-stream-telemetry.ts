// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'

import { usePaneChatStore } from '@/stores/chat-pane-context'
import type { ChatMessage, ChatState } from '@/stores/chat'
import {
  applyUsageTruth,
  deriveStreamTelemetry,
  pushRateSample,
  reduceStreamClock,
  type StreamClock,
  type StreamTelemetrySnapshot,
} from '@/lib/stream-telemetry'
import { recordRumAiCompletion, startRumLongTaskWindow } from '@/lib/rum'

/** 遥测节拍:500ms。只驱动读数,不参与消息渲染(消息渲染另有 16ms 节流)。 */
const TELEMETRY_TICK_MS = 500

export interface StreamTelemetryView extends StreamTelemetrySnapshot {
  /** 本轮是否真的跑过(从未跑过时不渲染遥测条) */
  hasRun: boolean
  tokens: number | null
  toolCount: number
  failedTools: number
  /** 速率趋势采样(最近 24 拍,含 0 停顿样本;火花线数据源) */
  rateSamples: number[]
}

/**
 * 取"最后一条助手消息"作为计数源:流式期间它就是正在生长的消息,结束后仍是同一条
 * ⇒ 收尾瞬间读数不会归零。不按 streamingAssistantId 取 —— 该键在流结束的同一事务里
 * 被清空(RUN_SCOPED_RESET),按它取会把完成态读数一起清掉。
 */
function lastAssistantMessage(state: ChatState): ChatMessage | null {
  const { messages } = state
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (message?.role === 'assistant') return message
  }
  return null
}

function countTools(message: ChatMessage | null, status: string): number {
  if (!message?.toolCalls) return 0
  let count = 0
  for (const tool of message.toolCalls) {
    if (tool.status === status) count += 1
  }
  return count
}

interface StreamStatsSample {
  chars: number
  hasContent: boolean
  hasReasoning: boolean
  toolCount: number
  runningTools: number
  failedTools: number
  tokens: number | null
  usageTtftMs: number
  usageDurationMs: number
  messageId: string | null
}

/** 一次性读取全部读数(O(1) 倒序只看末条),替代旧实现的 10 个独立 selector。 */
function readStreamStats(state: ChatState): StreamStatsSample {
  const message = lastAssistantMessage(state)
  const usage = message ? state.usageByMessageId[message.id] : undefined
  return {
    chars: message ? message.content.length + (message.reasoning?.length ?? 0) : 0,
    hasContent: (message?.content.length ?? 0) > 0,
    hasReasoning: (message?.reasoning?.length ?? 0) > 0,
    toolCount: message?.toolCalls?.length ?? 0,
    runningTools: countTools(message, 'running'),
    failedTools: countTools(message, 'error'),
    tokens: usage ? usage.totalTokens : null,
    usageTtftMs: message ? (usage?.firstTokenMs ?? 0) : 0,
    usageDurationMs: message ? (usage?.durationMs ?? 0) : 0,
    messageId: message?.id ?? null,
  }
}

/**
 * 非流式「末条助手消息 + 用量」签名:返回原始字符串/Zustand 浅比较稳定;
 * 流式期间恒为 ''(常量),因此每来一个 token 不会触发本 hook 重渲染。
 * 非流式期间历史水合/最终用量帧落地会改变签名,立即刷新读数。
 */
function selectSettledStatsSignature(state: ChatState): string {
  if (state.isStreaming) return ''
  const message = lastAssistantMessage(state)
  if (!message) return 'none'
  const usage = state.usageByMessageId[message.id]
  return [
    message.id,
    message.content.length,
    message.reasoning?.length ?? 0,
    message.toolCalls?.length ?? 0,
    countTools(message, 'running'),
    countTools(message, 'error'),
    usage?.totalTokens ?? '',
    usage?.firstTokenMs ?? '',
    usage?.durationMs ?? '',
  ].join(':')
}

/**
 * 大屏指挥台的流式遥测数据源。
 *
 * 纯度边界:时间与状态采集在本 hook(React 生命周期),推导在 `lib/stream-telemetry`
 * 纯函数里(可测);本 hook 只负责"什么时候开始算、什么时候用后端权威值覆盖"。
 */
export function useStreamTelemetry(): StreamTelemetryView {
  // 窗格寻址出口:无 Provider 时是根单例,Provider 内是该窗格的独立 store。
  // 该 hook 本身不带 selector —— store 取出来之后由各订阅点自己选。
  const chatStore = usePaneChatStore()
  // 性能(2026-12-17 对标 Chrome):只保留 2 个高频稳定订阅(isStreaming/conversationId)
  // 与 1 个「非流式签名」;旧实现 10 个 selector 每来一个 token 全部重算并让遥测条逐 token
  // 重渲染 —— 而遥测条本身只按 500ms 节拍展示。读数统一在开流/收流边沿与 500ms 定时器里
  // 从 store.getState() 一次性采样。
  const isStreaming = chatStore((s) => s.isStreaming)
  const conversationId = chatStore((s) => s.conversationId)
  const settledStatsSignature = chatStore(selectSettledStatsSignature)
  const [stats, setStats] = React.useState<StreamStatsSample>(() =>
    readStreamStats(chatStore.getState()),
  )
  const {
    chars,
    hasContent,
    hasReasoning,
    toolCount,
    runningTools,
    failedTools,
    tokens,
    usageTtftMs,
    usageDurationMs,
    messageId,
  } = stats

  const rateSamplesRef = React.useRef<number[]>([])
  const lastSampleTickRef = React.useRef(0)
  const [samplesVersion, setSamplesVersion] = React.useState(0)
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const sample = () => setStats(readStreamStats(chatStore.getState()))
    // 开流/收流边沿、切会话与非流式历史/用量变化:立即同步一次精确读数
    sample()
    if (!isStreaming) return
    const timer = window.setInterval(() => {
      sample()
      setNow(Date.now())
    }, TELEMETRY_TICK_MS)
    return () => window.clearInterval(timer)
  }, [isStreaming, conversationId, settledStatsSignature, chatStore])

  // 初始 isStreaming 固定 false:挂载时若已在流,同一次渲染就记成开流沿,不靠 effect 补记。
  const [clock, setClock] = React.useState<StreamClock>(() => ({
    conversationId,
    isStreaming: false,
    startedAt: null,
    firstTokenAt: null,
    endedAt: null,
    epoch: 0,
  }))

  const eventNow = Date.now()
  const reduced = reduceStreamClock(clock, {
    conversationId,
    isStreaming,
    chars,
    now: eventNow,
  })
  if (reduced !== clock) {
    setClock(reduced)
  }
  // 开流/收流把节拍对齐到写进状态机的那一毫秒,耗时不再停在上一个 500ms tick。
  if (reduced.startedAt !== clock.startedAt || reduced.endedAt !== clock.endedAt) {
    setNow(reduced.endedAt ?? reduced.startedAt ?? eventNow)
  }

  const samplesEpochRef = React.useRef(reduced.epoch)
  if (samplesEpochRef.current !== reduced.epoch) {
    samplesEpochRef.current = reduced.epoch
    rateSamplesRef.current = []
    lastSampleTickRef.current = 0
  }

  const snapshot = React.useMemo(() => {
    const live = deriveStreamTelemetry({
      isStreaming,
      startedAt: reduced.startedAt,
      firstTokenAt: reduced.firstTokenAt,
      endedAt: reduced.endedAt,
      now,
      chars,
      tokens,
      runningTools,
      hasReasoning,
      hasContent,
    })
    if (isStreaming) return live
    return applyUsageTruth(
      live,
      usageTtftMs > 0 || usageDurationMs > 0
        ? {
            firstTokenMs: usageTtftMs,
            durationMs: usageDurationMs,
            totalTokens: tokens ?? 0,
          }
        : null,
    )
  }, [
    isStreaming,
    now,
    chars,
    tokens,
    runningTools,
    hasReasoning,
    hasContent,
    usageTtftMs,
    usageDurationMs,
    reduced.startedAt,
    reduced.firstTokenAt,
    reduced.endedAt,
  ])

  // 速率趋势按**节拍**采样(now 只在 500ms interval 变化),不随每个 delta 入样 ——
  // 否则火花线会变成"每来一个字一个点",既失真又白渲染。
  React.useEffect(() => {
    if (!isStreaming) return
    if (lastSampleTickRef.current === now) return
    lastSampleTickRef.current = now
    rateSamplesRef.current = pushRateSample(rateSamplesRef.current, snapshot.charsPerSec, 24)
    setSamplesVersion((v) => v + 1)
  }, [isStreaming, now, snapshot.charsPerSec])

  const rateSamples = React.useMemo(
    () => rateSamplesRef.current.slice(),
    // samplesVersion 是本次采样的版本闸;epoch 变了表示已在本次渲染清空采样环
    [samplesVersion, reduced.epoch],
  )

  // ── 客户端 RUM：AI 交互（真实接入点）──────────────────────────────────
  // 复用既有 usageByMessageId 的权威口径：firstTokenMs = 下发→首 token，
  // durationMs = 下发→完成；长任务数只统计流式窗口（开流沿挂 observer，收流沿取数）。
  // 未同意时 recordRumAiCompletion 内部直接丢弃，不产生任何网络请求。
  const longTaskWindowRef = React.useRef<{ stop(): number } | null>(null)
  const pendingLongTasksRef = React.useRef(0)
  const recordedMessageRef = React.useRef<string | null>(null)

  React.useEffect(() => {
    if (isStreaming) {
      longTaskWindowRef.current?.stop()
      longTaskWindowRef.current = startRumLongTaskWindow()
      pendingLongTasksRef.current = 0
      return
    }
    if (longTaskWindowRef.current) {
      pendingLongTasksRef.current = longTaskWindowRef.current.stop()
      longTaskWindowRef.current = null
    }
    if (!messageId || usageDurationMs <= 0) return
    if (recordedMessageRef.current === messageId) return
    recordedMessageRef.current = messageId
    recordRumAiCompletion({
      key: messageId,
      firstTokenMs: usageTtftMs > 0 ? usageTtftMs : null,
      durationMs: usageDurationMs,
      longTasks: pendingLongTasksRef.current,
    })
    pendingLongTasksRef.current = 0
  }, [isStreaming, messageId, usageTtftMs, usageDurationMs])

  React.useEffect(
    () => () => {
      longTaskWindowRef.current?.stop()
      longTaskWindowRef.current = null
    },
    [],
  )

  return {
    ...snapshot,
    hasRun: reduced.startedAt !== null,
    tokens,
    toolCount,
    failedTools,
    rateSamples,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
