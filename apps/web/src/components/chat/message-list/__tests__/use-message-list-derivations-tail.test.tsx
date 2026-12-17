// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ChatMessage, ToolCall } from '@/stores/chat'
import type { SubAgentActivity } from '@/components/ai/types'
import { useMessageListDerivations } from '@/components/chat/message-list/use-message-list-derivations'
import { useTimelineStore, type TimelineEvent } from '@/stores/timeline-store'
import { useProgressJumpStore } from '@/stores/progress-jump-store'

const dict: Record<string, string> = {
  stepThinking: '思考',
  stepAnswer: '回答',
  toolCallSkipped: '已跳过',
  timelineUserMessage: '用户消息',
  timelineAiReply: 'AI 回复',
}
const t = (key: string) => dict[key] ?? key

function userMsg(id: string, content = '问题'): ChatMessage {
  return { id, role: 'user', content, createdAt: 1000 }
}

function assistantMsg(id: string, overrides: Partial<ChatMessage> = {}): ChatMessage {
  return { id, role: 'assistant', content: '', createdAt: 2000, ...overrides }
}

function tool(id: string, status: ToolCall['status'] = 'success'): ToolCall {
  return { id, toolName: 'read_file', status, args: {}, duration: 12 }
}

function subAgent(id: string): SubAgentActivity {
  return {
    agentId: id,
    name: `子代理-${id}`,
    type: 'explorer',
    status: 'running',
    currentStep: '检索中',
    completedSteps: [],
  }
}

function resetStores(): void {
  useTimelineStore.setState({
    activeTab: 'inline',
    events: [],
    expandedEventIds: [],
    filterType: 'all',
  })
  useProgressJumpStore.getState().clearAllLinks()
}

const realSetEvents = useTimelineStore.getState().setEvents

/** 替换 setEvents 为记录桩:派生 effect 始终认为时间线为空,只观察它发射的数组。 */
function armTimelineCapture(): TimelineEvent[][] {
  const emitted: TimelineEvent[][] = []
  useTimelineStore.setState({
    events: [],
    setEvents: (events: TimelineEvent[]) => {
      emitted.push(events)
    },
  })
  return emitted
}

beforeEach(() => {
  useTimelineStore.setState({ events: [], setEvents: realSetEvents })
  useProgressJumpStore.getState().clearAllLinks()
})
afterEach(() => {
  cleanup()
  useTimelineStore.setState({ events: [], setEvents: realSetEvents })
  resetStores()
})

function makePrefix(): ChatMessage[] {
  const messages: ChatMessage[] = []
  for (let i = 0; i < 3; i += 1) {
    messages.push(userMsg(`u${i}`))
    messages.push(
      assistantMsg(`a${i}`, {
        content: `回答${i}`,
        reasoning: `思考${i}`,
        toolCalls: [tool(`tc${i}`)],
      }),
    )
  }
  return messages
}

const baseTail = assistantMsg('a-tail', {
  reasoning: '尾思考',
  toolCalls: [tool('tc-tail', 'running')],
  content: '',
})

describe('消息列表派生流式尾消息快路径', () => {
  it('planSteps 尾消息更新保留全部前缀步骤跳转联动,并补齐新出现的回答步骤', () => {
    const prefix = makePrefix()
    const first = [...prefix, baseTail]
    const hook = renderHook(
      (props: { messages: ChatMessage[]; isStreaming: boolean }) =>
        useMessageListDerivations({
          messages: props.messages,
          isStreaming: props.isStreaming,
          t,
        }),
      { initialProps: { messages: first, isStreaming: true } },
    )

    const links = () => useProgressJumpStore.getState().planStepToMessageId
    for (let i = 0; i < 3; i += 1) {
      expect(links()[`a${i}-reasoning`]).toBe(`a${i}`)
      expect(links()[`a${i}-answer`]).toBe(`a${i}`)
      expect(links()[`tc${i}`]).toBe(`a${i}`)
    }
    expect(links()['a-tail-reasoning']).toBe('a-tail')
    expect(links()['tc-tail']).toBe('a-tail')
    expect(links()['a-tail-answer']).toBeUndefined()

    // 清空映射后只让尾消息长出回答步骤:effect 重跑时必须仍带着全部前缀步骤
    useProgressJumpStore.getState().clearAllLinks()
    const nextTail = { ...baseTail, content: '开始回答' }
    hook.rerender({ messages: [...prefix, nextTail], isStreaming: true })

    expect(links()['a-tail-answer']).toBe('a-tail')
    expect(links()['a-tail-reasoning']).toBe('a-tail')
    for (let i = 0; i < 3; i += 1) {
      expect(links()[`a${i}-reasoning`]).toBe(`a${i}`)
      expect(links()[`a${i}-answer`]).toBe(`a${i}`)
      expect(links()[`tc${i}`]).toBe(`a${i}`)
    }
  })

  it('timeline 尾消息更新只替换末条事件块,前缀事件与子代理事件保持引用稳定', async () => {
    const prefix = makePrefix()
    const subAgents = [subAgent('s1')]
    const firstTail = assistantMsg('a-tail', { content: 'x'.repeat(80) })
    const emitted = armTimelineCapture()
    const hook = renderHook(
      (props: { messages: ChatMessage[]; subAgents: SubAgentActivity[] }) =>
        useMessageListDerivations({
          messages: props.messages,
          isStreaming: true,
          subAgentActivitiesProp: props.subAgents,
          t,
        }),
      { initialProps: { messages: [...prefix, firstTail], subAgents } },
    )

    const firstEvents = emitted[emitted.length - 1]!
    expect(firstEvents.map((e) => e.id)).toEqual([
      'msg-u0', 'msg-a0', 'tc-tc0',
      'msg-u1', 'msg-a1', 'tc-tc1',
      'msg-u2', 'msg-a2', 'tc-tc2',
      'msg-a-tail',
      'sub-s1',
    ])
    const prefixEventRefs = firstEvents.slice(0, 9)
    const subEvent = firstEvents[firstEvents.length - 1]!
    expect(subEvent.id).toBe('sub-s1')

    // 内容超过 80 字后继续流式：description 截断不变 ⇒ 整表复用,不发射新数组
    const beforeStable = emitted.length
    const sameDescTail = { ...firstTail, content: 'x'.repeat(80) + '追加' }
    hook.rerender({ messages: [...prefix, sameDescTail], subAgents })
    expect(emitted.length).toBe(beforeStable)

    // description 改变 ⇒ 仅末条消息事件换内容,前缀事件与子代理事件仍复用
    const changedTail = { ...firstTail, content: '短内容' }
    hook.rerender({ messages: [...prefix, changedTail], subAgents })
    await waitFor(() => {
      expect(emitted[emitted.length - 1]?.[9]?.description).toBe('短内容')
    })
    const changedEvents = emitted[emitted.length - 1]!
    expect(changedEvents.map((e) => e.id)).toEqual(firstEvents.map((e) => e.id))
    for (let i = 0; i < prefixEventRefs.length; i += 1) {
      expect(changedEvents[i]).toBe(prefixEventRefs[i])
    }
    expect(changedEvents[changedEvents.length - 2]!.description).toBe('短内容')
    expect(changedEvents[changedEvents.length - 1]!.timestamp).toBe(subEvent.timestamp)
    expect(changedEvents[changedEvents.length - 1]).toBe(subEvent)
  })

  it('子代理列表变化走全量路径后,继续流式尾更新仍保持事件完整', async () => {
    const prefix = makePrefix()
    const firstTail = assistantMsg('a-tail', { content: '第一段' })
    const emitted = armTimelineCapture()
    const hook = renderHook(
      (props: { messages: ChatMessage[]; subAgents: SubAgentActivity[] }) =>
        useMessageListDerivations({
          messages: props.messages,
          isStreaming: true,
          subAgentActivitiesProp: props.subAgents,
          t,
        }),
      { initialProps: { messages: [...prefix, firstTail], subAgents: [] as SubAgentActivity[] } },
    )
    expect(emitted[emitted.length - 1]!.map((e) => e.id)).not.toContain('sub-s2')

    const withSub = [subAgent('s2')]
    const secondTail = { ...firstTail, content: '第二段' }
    hook.rerender({ messages: [...prefix, secondTail], subAgents: withSub })
    await waitFor(() => {
      expect(emitted[emitted.length - 1]!.map((e) => e.id)).toContain('sub-s2')
    })
    let events = emitted[emitted.length - 1]!
    const sub = events[events.length - 1]!

    const thirdTail = { ...firstTail, content: '第三段' }
    hook.rerender({ messages: [...prefix, thirdTail], subAgents: withSub })
    await waitFor(() => {
      expect(emitted[emitted.length - 1]?.[9]?.description).toBe('第三段')
    })
    events = emitted[emitted.length - 1]!
    expect(events.map((e) => e.id)).toEqual([
      'msg-u0', 'msg-a0', 'tc-tc0',
      'msg-u1', 'msg-a1', 'tc-tc1',
      'msg-u2', 'msg-a2', 'tc-tc2',
      'msg-a-tail',
      'sub-s2',
    ])
    expect(events[events.length - 2]!.description).toBe('第三段')
    expect(events[events.length - 1]).toBe(sub)
  })
})
