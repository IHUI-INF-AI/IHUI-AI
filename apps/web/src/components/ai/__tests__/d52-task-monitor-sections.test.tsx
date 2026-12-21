// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D52 任务监控分区面板(2026-09-24;2026-12-21 收进右侧抽屉)
// 覆盖:① 四区各有渲染断言(每区至少一个代表性 Tab 可达);② 非激活区默认收起;
// ③ 不再渲染展示方式切换/27 页签横排;④ 关闭按钮直接收起抽屉。
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, cleanup, screen, fireEvent, within } from '@testing-library/react'

/** 与共享注册表 AI_PANEL_TOOL_TABS 一致(抽屉默认不再一次铺出全部页签,只用于断言数量收敛) */
const ALL_TABS = [
  'goal',
  'memory',
  'plan',
  'tasks',
  'progress',
  'agents',
  'agentPlatform',
  'background',
  'swarm',
  'orchestration',
  'routines',
  'trace',
  'checkpoints',
  'tokens',
  'spec',
  'runtime',
  'bestof',
  'memorygraph',
  'atomicrollback',
  'worlds',
  'unified',
  'kanban',
  'hooks',
  'wiki',
  'integrations',
  'workspace',
  'inspector',
]

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

// 重面板子组件全部桩化(分区视图只断言挂载可达,面板内部行为各有自己的测试)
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

vi.mock('@/components/common', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return { ...actual, toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }
})

vi.mock('@/stores/chat', () => {
  const state = {
    messages: [],
    subAgentActivities: [],
    conversationId: null,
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

describe('D52 任务监控分区面板(右侧抽屉版)', () => {
  it('默认分区视图:四区齐渲染 + 只展开激活区,无展示方式切换/页签墙', () => {
    render(<AiSidePanelTools />)
    for (const zone of ['progress', 'activity', 'results', 'auxiliary']) {
      expect(screen.getByTestId('task-monitor-zone-' + zone)).toBeTruthy()
      expect(screen.getByTestId('task-monitor-zone-toggle-' + zone)).toBeTruthy()
    }
    expect(screen.getByTestId('ai-tools-drawer')).toBeTruthy()
    expect(screen.getByTestId('ai-tools-drawer-close')).toBeTruthy()
    expect(screen.queryByTestId('task-monitor-display-mode')).toBeNull()
    expect(screen.queryByTestId('task-monitor-mode-tabs')).toBeNull()
    expect(screen.getByTestId('task-monitor-zones')).toBeTruthy()
    // 当前工具 plan 在 progress 区 ⇒ 该区展开;results/auxiliary 初始收起
    expect(screen.getByTestId('ai-panel-content-plan')).toBeTruthy()
    expect(screen.queryByTestId('ai-panel-tab-tokens')).toBeNull()
    expect(screen.getAllByRole('tab').length).toBeLessThan(ALL_TABS.length)
  })

  it('四区各自代表性 Tab 可达并渲染内容面板', () => {
    render(<AiSidePanelTools />)
    const reps: Array<[string, string]> = [
      ['progress', 'goal'],
      ['activity', 'agents'],
      ['results', 'tokens'],
      ['auxiliary', 'workspace'],
    ]
    for (const [zone, tab] of reps) {
      const zoneEl = screen.getByTestId('task-monitor-zone-' + zone)
      if (!within(zoneEl).queryByTestId('ai-panel-tab-' + tab)) {
        fireEvent.click(within(zoneEl).getByTestId('task-monitor-zone-toggle-' + zone))
      }
      fireEvent.click(within(zoneEl).getByTestId('ai-panel-tab-' + tab))
      expect(screen.getByTestId('ai-panel-content-' + tab)).toBeTruthy()
    }
  })

  it('区可折叠:非激活区默认收起,点开恢复子导航,再点收起', () => {
    render(<AiSidePanelTools />)
    const toggle = screen.getByTestId('task-monitor-zone-toggle-results')
    expect(screen.queryByTestId('ai-panel-tab-tokens')).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByTestId('ai-panel-tab-tokens')).toBeTruthy()
    fireEvent.click(toggle)
    expect(screen.queryByTestId('ai-panel-tab-tokens')).toBeNull()
  })

  it('平铺页签墙与展示方式切换已移除,关闭按钮直接收起抽屉', () => {
    render(<AiSidePanelTools />)
    expect(screen.queryByTestId('task-monitor-display-mode')).toBeNull()
    expect(screen.queryByTestId('task-monitor-mode-tabs')).toBeNull()
    expect(screen.queryByTestId('task-monitor-mode-sections')).toBeNull()
    fireEvent.click(screen.getByTestId('ai-tools-drawer-close'))
    expect(useAiToolsPanelStore.getState().open).toBe(false)
    expect(screen.queryByTestId('ai-panel-content-plan')).toBeNull()
    expect(screen.queryByTestId('ai-tools-drawer')).toBeNull()
  })

  it('抽屉内页签/内容/分区头无多余底色,由抽屉统一承载实底', () => {
    render(<AiSidePanelTools />)
    expect(screen.getByTestId('ai-panel-tab-plan').className).not.toMatch(/\bbg-/)
    expect(screen.getByTestId('task-monitor-zone-toggle-results').className).not.toMatch(/\bbg-/)
    expect(screen.getByTestId('ai-panel-content-plan').className).not.toMatch(/\bbg-/)
    expect(screen.getByTestId('ai-tools-drawer').className).toContain('bg-shell-panel')
  })
})
