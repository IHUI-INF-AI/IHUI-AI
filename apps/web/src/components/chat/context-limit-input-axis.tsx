// 上下文档位选择条的挂载层 —— 与推理强度轴同住模型选择器顶部,并复用同一份会话级参数快照。
// 容量取模型选择器同一个目录出口(fetchChatModelCatalog)并回落到共享容量表,
// 不新建第四份容量表;选择结果写入 useSamplingParamsStore 的 contextLimit。

'use client'

import * as React from 'react'

import {
  DEFAULT_CONTEXT_CAPACITY,
  getModelContextCapacity,
  normalizeContextLength,
} from '@/lib/model-context-capacity'
import { fetchChatModelCatalog } from '@/lib/models-api'
import { resolveSamplingParams, useSamplingParamsStore } from '@/stores/sampling-params'
import { usePaneChatStore } from '@/stores/chat-pane-context'

import ContextLimitAxis from '@/components/chat/context-limit-axis'

export interface ContextLimitInputAxisProps {
  /** 当前选中的模型 ID */
  model: string
  /** auto 档下宿主解析出的实际模型 ID(只用来查容量,不改变 auto 语义) */
  resolvedModel?: string
  disabled?: boolean
}

export function ContextLimitInputAxis({
  model,
  resolvedModel,
  disabled,
}: ContextLimitInputAxisProps) {
  const chatStore = usePaneChatStore()
  const conversationId = chatStore((s) => s.conversationId)
  const defaults = useSamplingParamsStore((s) => s.defaults)
  const byConversation = useSamplingParamsStore((s) => s.byConversation)
  const setParam = useSamplingParamsStore((s) => s.setParam)

  const params = React.useMemo(
    () => resolveSamplingParams(defaults, byConversation, conversationId),
    [byConversation, conversationId, defaults],
  )

  const lookupId = model === 'auto' ? resolvedModel : model
  const fallbackCapacity = lookupId ? getModelContextCapacity(lookupId) : DEFAULT_CONTEXT_CAPACITY
  const [capacity, setCapacity] = React.useState<number>(fallbackCapacity)

  React.useEffect(() => {
    if (!lookupId) {
      setCapacity(DEFAULT_CONTEXT_CAPACITY)
      return
    }
    setCapacity(getModelContextCapacity(lookupId))
    let cancelled = false
    fetchChatModelCatalog()
      .then((catalog) => {
        if (cancelled) return
        const hit = catalog.models.find((m) => m.id === lookupId)
        const fromCatalog = normalizeContextLength(hit?.context_length)
        if (fromCatalog) setCapacity(fromCatalog)
      })
      .catch(() => {
        // 拉不到目录时保留共享容量表的兜底值,控件不消失
      })
    return () => {
      cancelled = true
    }
  }, [lookupId])

  return (
    <ContextLimitAxis
      value={params.contextLimit}
      capacity={capacity}
      disabled={disabled}
      onChange={(next?: number) => setParam(conversationId, 'contextLimit', next)}
    />
  )
}

export default ContextLimitInputAxis
