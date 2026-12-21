// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D52 任务监控分区面板收口(2026-12-21)
// 工具面板的 26 个监控页签不再盖在对话上；对话侧只保留「任务中心」聚焦视图，
// 各监控组件继续通过无限画布节点(embeddedTab)与独立功能页使用。
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, cleanup, screen, fireEvent } from '@testing-library/react'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

function mockPanel(exportName: string, testid: string) {
  return async () => {
    const mod = await import('react')
    return { [exportName]: () => mod.createElement('div', { 'data-testid': testid }) }
  }
}
vi.mock('@/components/ai/plan-review-panel', () =>
  mockPanel('PlanReviewPanel', 'stub-plan-review')(),
)
vi.mock('@/components/ai/goal-card', () => mockPanel('GoalCard', 'stub-goal-card')())
vi.mock('@/components/ai/agent-pill', () => mockPanel('AgentPill', 'stub-agent-pill')())
vi.mock('@/components/ai/workspace-folder-selector', () =>
  mockPanel('WorkspaceFolderSelector', 'stub-workspace-folder-selector')(),
)
vi.mock('@/components/ai/dispatch-subagent-dialog', () =>
  mockPanel('DispatchSubagentDialog', 'stub-dispatch-dialog')(),
)
vi.mock('@/components/agent-tasks/task-center-panel', () => ({
  TaskCenterPanel: () => <div data-testid="stub-task-center" />,
}))

vi.mock('@/components/common', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }
})

vi.mock('@/stores/chat', () => {
  const state = {
    messages: [
      {
        id: 'plan-1',
        role: 'assistant',
        content: '',
        createdAt: 1,
        planSteps: [{ id: 's1', step: '测试步骤', status: 'in_progress' }],
      },
    ],
    subAgentActivities: [],
    conversationId: 'conv-test',
    isStreaming: false,
    currentModel: null,
    addMessage: vi.fn(),
  }
  const useChatStore = (sel: (s: typeof state) => unknown) => sel(state)
  return { useChatStore: Object.assign(useChatStore, { getState: () => state, setState: vi.fn() }) }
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

import { AiSidePanelTools } from '../ai-side-panel-tools'
import { useAiToolsPanelStore } from '@/stores/ai-tools-panel'

beforeEach(() => {
  window.localStorage.clear()
  useAiToolsPanelStore.setState({ open: true, activeTab: 'plan' })
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  useAiToolsPanelStore.setState({ open: false, activeTab: 'plan' })
})

describe('对话侧工具面板收口', () => {
  it('旧的 26 页签抽屉/分区视图/页签墙全部不再渲染', () => {
    render(<AiSidePanelTools />)
    expect(screen.queryByTestId('ai-tools-drawer')).toBeNull()
    expect(screen.queryByTestId('task-monitor-zones')).toBeNull()
    expect(screen.queryByRole('tab')).toBeNull()
    expect(screen.queryByTestId('ai-panel-content-plan')).toBeNull()
  })

  it('任务中心是对话侧唯一保留的聚焦视图：标题 + 内容 + 关闭', () => {
    useAiToolsPanelStore.setState({ open: true, activeTab: 'unified' })
    render(<AiSidePanelTools />)
    expect(screen.getByTestId('task-center-overlay')).toBeTruthy()
    expect(screen.getByTestId('task-center-focus')).toBeTruthy()
    expect(screen.getByTestId('stub-task-center')).toBeTruthy()
    expect(screen.getByText('panelTitle')).toBeTruthy()
    expect(screen.queryByTestId('task-center-back-to-tools')).toBeNull()
    expect(screen.queryByTestId('ai-tools-drawer')).toBeNull()

    fireEvent.click(screen.getByTestId('task-center-close'))
    expect(useAiToolsPanelStore.getState().open).toBe(false)
    expect(screen.queryByTestId('task-center-overlay')).toBeNull()
  })

  it('无限画布节点内嵌单个组件时仍直接渲染内容，不包抽屉外壳', () => {
    useAiToolsPanelStore.setState({ open: false, activeTab: 'plan' })
    render(<AiSidePanelTools embeddedTab="plan" />)
    expect(screen.getByTestId('ai-panel-embedded-plan')).toBeTruthy()
    expect(screen.getByTestId('ai-panel-embedded-content-plan')).toBeTruthy()
    expect(screen.getByTestId('stub-plan-review')).toBeTruthy()
    expect(screen.queryByTestId('ai-tools-drawer')).toBeNull()
    expect(screen.queryByRole('tab')).toBeNull()
  })
})
