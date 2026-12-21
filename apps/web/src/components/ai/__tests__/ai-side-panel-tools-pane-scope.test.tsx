// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 工具面板数据面按窗格读(2026-10-21 片3；2026-12-21 收口后面板只保留画布内嵌组件节点 + 任务中心)
// 成对:① 正向 = 窗格 A 的 embedded plan 只在 A 里可见、B 为空、根单例不外泄;
// ② 反证 = Provider 外仍读根单例;③ 任务中心 open 态按窗格分家。
// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('@/components/ai/plan-review-panel', () => ({
  PlanReviewPanel: () => <div data-testid="stub-plan-review" />,
}))
vi.mock('@/components/ai/task-list-panel', () => ({
  TaskListPanel: () => <div data-testid="stub-task-list" />,
}))
vi.mock('@/components/ai/dispatch-subagent-dialog', () => ({
  DispatchSubagentDialog: () => null,
}))
vi.mock('@/components/agent-tasks/task-center-panel', () => ({
  TaskCenterPanel: () => <div data-testid="stub-task-center" />,
}))
vi.mock('@/components/common', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }
})
vi.mock('@/hooks/use-subagent-dispatch', () => ({
  useActiveDispatches: () => ({ data: [], isFetching: false, refetch: vi.fn() }),
  useCancelDispatch: () => ({ mutate: vi.fn() }),
  useSwarmTopology: () => ({ data: null, isFetching: false, refetch: vi.fn() }),
}))
vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    getAgentTokenUsage: vi.fn(async () => ({
      totalTokens: 0,
      promptTokens: 0,
      completionTokens: 0,
    })),
    getModelPriceCny: vi.fn(async () => null),
  }
})
vi.mock('@/api/checkpoint-api', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    listCheckpoints: vi.fn(async () => ({ checkpoints: [] })),
    restoreCheckpoint: vi.fn(async () => ({})),
  }
})
vi.mock('@/stores/ide-workspace', () => ({
  useIDEWorkspace: (sel: (s: { fileTree: unknown[]; fetchFileTree: () => void }) => unknown) =>
    sel({ fileTree: [], fetchFileTree: vi.fn() }),
}))

import { AiSidePanelTools } from '@/components/ai/ai-side-panel-tools'
import { ChatPaneProvider } from '@/stores/chat-pane-context'
import { getChatStoreForPane, resetChatPaneStores } from '@/stores/chat-panes'
import {
  useAiToolsPanelStore,
  getAiToolsPanelStoreForPane,
  resetAiToolsPanelPaneStores,
} from '@/stores/ai-tools-panel'
import { useChatStore } from '@/stores/chat'
import type { ChatMessage } from '@/stores/chat'

function messageWithPlan(stepTitle: string): ChatMessage {
  return {
    id: `plan-${stepTitle}`,
    role: 'assistant',
    content: '',
    createdAt: 1,
    planSteps: [{ id: 's1', step: stepTitle, status: 'in_progress' }],
  }
}

beforeEach(() => {
  window.localStorage.clear()
  resetChatPaneStores()
  resetAiToolsPanelPaneStores()
  useAiToolsPanelStore.setState({ open: false, activeTab: 'plan' })
  useChatStore.setState({ messages: [], conversationId: null, subAgentActivities: [] })
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  resetChatPaneStores()
  resetAiToolsPanelPaneStores()
  useAiToolsPanelStore.setState({ open: false })
})

describe('AiSidePanelTools 数据面窗格化', () => {
  it('① 正向:embedded plan 只在本窗格可见', () => {
    getChatStoreForPane('pane-plan-a').setState({
      conversationId: 'conv-a',
      messages: [messageWithPlan('A 的计划')],
    })
    render(
      <ChatPaneProvider paneId="pane-plan-a">
        <AiSidePanelTools embeddedTab="plan" />
      </ChatPaneProvider>,
    )
    expect(screen.getByTestId('ai-panel-embedded-plan')).toBeTruthy()
    expect(screen.getByTestId('stub-plan-review')).toBeTruthy()
  })

  it('① 正向:另一窗格没看过 plan ⇒ 内容为空(不读别窗格/根单例)', () => {
    useChatStore.setState({ conversationId: 'conv-root', messages: [messageWithPlan('根的计划')] })
    getChatStoreForPane('pane-plan-b').setState({ conversationId: 'conv-b', messages: [] })
    render(
      <ChatPaneProvider paneId="pane-plan-b">
        <AiSidePanelTools embeddedTab="plan" />
      </ChatPaneProvider>,
    )
    expect(screen.getByTestId('ai-panel-embedded-plan')).toBeTruthy()
    expect(screen.queryByTestId('stub-plan-review')).toBeNull()
  })

  it('② 反证:Provider 外仍读根单例(单窗格调用面零变化)', () => {
    useChatStore.setState({ conversationId: 'conv-root', messages: [messageWithPlan('根的计划')] })
    render(<AiSidePanelTools embeddedTab="plan" />)
    expect(screen.getByTestId('stub-plan-review')).toBeTruthy()
  })

  it('③ 任务中心 open 态按窗格分家:A 打开、B 关闭 ⇒ 同一时刻只出一份', () => {
    render(
      <>
        <ChatPaneProvider paneId="pane-open-a">
          <AiSidePanelTools />
        </ChatPaneProvider>
        <ChatPaneProvider paneId="pane-open-b">
          <AiSidePanelTools />
        </ChatPaneProvider>
      </>,
    )
    act(() => {
      getAiToolsPanelStoreForPane('pane-open-a').getState().openTaskCenter()
    })
    expect(screen.getAllByTestId('task-center-overlay')).toHaveLength(1)
    expect(screen.getAllByTestId('stub-task-center')).toHaveLength(1)
  })

  it('④ 反证:全局单例打开任务中心点不亮窗格实例', () => {
    getAiToolsPanelStoreForPane('pane-open-c').setState({ open: false })
    render(
      <ChatPaneProvider paneId="pane-open-c">
        <AiSidePanelTools />
      </ChatPaneProvider>,
    )
    act(() => {
      useAiToolsPanelStore.getState().openTaskCenter()
    })
    expect(screen.queryByTestId('task-center-overlay')).toBeNull()
  })
})
