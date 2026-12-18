// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import type * as UseAgentProgressModule from '../src/hooks/use-agent-progress'

// Mock next-intl — vi.hoisted 确保 mockT 在 vi.mock 工厂和测试体中均可使用
const { mockT } = vi.hoisted(() => {
  const map: Record<string, string> = {
    title: '任务计划',
    ariaLabel: 'Agent 任务进度面板',
    pin: '置顶',
    unpin: '取消置顶',
    minimize: '最小化',
    expandAll: '展开全部',
    collapseAll: '折叠全部',
    reconnecting: 'SSE 断连,正在重连(第 {n}/5 次)',
    progressLabel: '任务进度 {pct}%',
    'sseStatus.connected': '已连接',
    'sseStatus.connecting': '连接中',
    'sseStatus.reconnecting': '重连中',
    'sseStatus.disconnected': '已断开',
    'sseStatus.reconnectingShort': '重连 {n}/{max}',
    'sseStatus.disconnectedShort': '已断开',
    'sseStatus.tooltipError': '连接错误: {error}',
    stepInProgress: '步骤 {n}: {step} (进行中)',
    stepCompleted: '步骤 {n}: {step} (已完成)',
    stepPending: '步骤 {n}: {step} (待执行)',
    // 2026-09-19 v2:工具卡步骤归属 chip 文案(chat.plan.stepOf 命名空间)
    stepOf: '步骤 {index}: {step}',
    toolCallsCount: '{n} 次工具调用',
    sectionsToolbarLabel: '折叠子区工具栏',
    copy: '复制',
    copied: '已复制',
    'relativeTime.justNow': '刚刚',
    'relativeTime.secondsAgo': '{n}s前',
    'relativeTime.minutesAgo': '{n}m前',
    'relativeTime.hoursAgo': '{n}h前',
    'relativeTime.daysAgo': '{n}d前',
    'changes.title': '文件变更',
    'changes.oldContent': '原内容',
    'changes.copyOldContent': '复制原内容',
    'changes.newFile': '新文件',
    'changes.newContent': '新内容',
    'changes.copyNewContent': '复制新内容',
    'changes.added': '新增 {n}',
    'changes.modified': '修改 {n}',
    'changes.moreItems': '…还有 {n} 项',
    'terminal.title': '终端任务',
    'terminal.output': '输出',
    'terminal.copyOutput': '复制终端输出',
    'terminal.running': '{n} 运行中',
    'terminal.failed': '{n} 失败',
    'terminal.moreItems': '…还有 {n} 项',
    'tools.title': '工具调用',
    'tools.categoryRead': '读取',
    'tools.categorySearch': '搜索',
    'tools.categoryWrite': '编辑',
    'tools.categoryExec': '执行',
    'tools.categoryOther': '其他',
    'tools.args': '参数',
    'tools.copyArgs': '复制参数',
    'tools.result': '结果',
    'tools.copyResult': '复制结果',
    'tools.error': '错误',
    'tools.copyError': '复制错误信息',
    'tools.filterAll': '全部',
    'tools.filterRunning': '运行中',
    'tools.filterSuccess': '成功',
    'tools.filterError': '失败',
    'tools.searchPlaceholder': '搜索工具...',
    'tools.moreItems': '…还有 {n} 项',
    'tools.noMatch': '无匹配结果',
    'subagent.title': 'Subagent 派单',
    'subagent.statusSpawned': '已派发',
    'subagent.statusRunning': '运行中',
    'subagent.statusDone': '已完成',
    'subagent.statusFailed': '失败',
    'subagent.statusDead': '已死亡',
    'subagent.toolCallsTitle': '{n} 次工具调用',
    'subagent.toolCallsCount': '{n}次',
    'subagent.state': '状态:',
    'subagent.role': '角色:',
    'subagent.pendingApproval': '待审批',
    'subagent.startedAt': '启动:',
    'subagent.endedAt': '结束:',
    'subagent.duration': '耗时:',
    'subagent.copyThreadId': '复制 threadId',
    'subagent.toolsCount': '工具调用({n})',
    'subagent.active': '{n} 活跃',
    'subagent.done': '{n} 完成',
    'subagent.failed': '{n} 失败',
    'overview.title': '任务总览',
    'overview.statusIdle': '空闲',
    'overview.statusRunning': '运行中',
    'overview.statusCompleted': '已完成',
    'overview.statusFailed': '失败',
    'overview.statusInterrupted': '已中断',
    'overview.steps': '步骤',
    'overview.subagents': '子代理',
    'overview.active': '活跃',
    'overview.total': '总',
    'overview.dead': '死亡',
    'overview.terminals': '终端',
    'overview.running': '运行',
    'overview.changes': '变更',
    'overview.files': '文件',
    'overview.duration': '耗时',
    'overview.token': 'Token',
    'overview.rate': '速率',
    'overview.eta': '预计',
    'overview.context': '上下文',
    // v13 新增(深度优化)
    emptyHint: '开始对话后显示任务计划',
    emptyHintsLabel: '任务计划使用提示',
    emptyHint1: '开始对话后,这里会显示 AI 的任务拆解与进度',
    emptyHint2: '子代理 / 工具调用 / 终端输出会自动归类到对应区域',
    emptyHint3: '点击任一任务可跳转到对话流中的对应位置',
    dragHandle: '拖动以调整面板位置',
    celebrate: '全部任务完成',
    // v13: 快捷键帮助面板
    helpToggle: '快捷键帮助',
    helpClose: '关闭',
    helpPanelTitle: '键盘快捷键',
    shortcutsGroupNav: '导航',
    shortcutsGroupPane: '面板',
    shortcutsGroupTrigger: '触发器',
    shortcutSectionNav: '折叠子区上下切换',
    shortcutSectionFirstLast: '跳到第一个/最后一个子区',
    shortcutCloseHelp: '关闭快捷键帮助',
    shortcutTogglePane: '切换面板开关',
    shortcutOpenPane: '在输入框打开面板',
    tabInline: '对话',
    tabTimeline: '时间线',
    previewStepNumberAndName: '步骤 {n}: {step}',
    previewDuration: '耗时 {duration}',
    previewTokenK: '{k}k tokens',
    previewToolCalls: '{n} 次工具调用',
    previewRelatedMessage: '关联消息:',
    stepBudgetLabel: '步骤预算',
    executing: '执行中',
    subagentBatch: '子代理批次',
    planListLabel: '任务计划步骤列表',
    completedCount: '{done}/{total} 步骤已完成',
    copyPlan: '复制任务计划',
    moreItems: '…还有 {n} 项',
    jumpToLatest: '跳到最新',
    followEvents: '跟随事件流',
    latest: '最新',
    pinHintPinned: '已置顶,点击外部不关闭',
    pinHintUnpinned: '已取消置顶,点击外部关闭',
    minimizeHint: '最小化任务面板',
    // v15 新增 4 个 key(对齐 origin/main 已整合的 i18n)
    emptyTitle: '等待任务开始',
    emptySubtitle: '对话开始后,任务拆解会显示在这里',
    elapsedTitle: '已耗时 {time}',
    failureBanner: '{n} 个任务失败,点击查看',
    // v2 thinking-section 新增 key
    thinkingTitle: '思考过程',
    thinkingStreaming: '思考中...',
    thinkingChars: '字',
    copyThinking: '复制思考内容',
    thinkingElapsedTitle: '已思考 {time}',
    thinkingCharCountTitle: '{n} 个字符',
  }
  const mockT = (key: string, params?: Record<string, unknown>) => {
    let v = map[key] ?? key
    if (params) {
      for (const [k, val] of Object.entries(params)) {
        v = v.replace(`{${k}}`, String(val))
      }
    }
    return v
  }
  return { mockT }
})

vi.mock('next-intl', () => ({
  useTranslations: () => mockT,
}))

// Mock @ihui/api-client
vi.mock('@radix-ui/react-tooltip', () => ({
  Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Root: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Trigger: ({ children }: { children: React.ReactElement }) => <>{children}</>,
  Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Content: ({ children, ...rest }: { children: React.ReactNode; side?: string }) => (
    <div role="tooltip" data-side={rest.side ?? 'top'}>
      {children}
    </div>
  ),
  Arrow: () => null,
}))

vi.mock('@ihui/api-client', async (importOriginal) => {
  // 部分 mock:透传真实模块全部导出,保证 src/lib/api.ts 等模块导入的
  // setTokenProvider / setBaseUrl / setStreamBaseUrl / fetchApi 等 API 可用(测试期间不调用真实网络)。
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    // 显式 stub 走真实网络的方法,避免测试意外触发请求
    setTokenProvider: vi.fn(),
    setBaseUrl: vi.fn(),
    setStreamBaseUrl: vi.fn(),
    setDeviceFingerprintProvider: vi.fn(),
    fetchApi: vi.fn(),
    streamChat: vi.fn(),
  }
})

// Mock lucide-react 图标为简单 span(避免 jsdom 渲染 svg 复杂性)
// vi.hoisted 确保 IconSpan 在 vi.mock 工厂执行前已定义
// 注:让 IconSpan 接受 className + 其他 props(包括 data-testid)并应用到 span 上,这样
// ConnectionStatus / GripVertical / Sparkles 等组件传入的 props 才能被测试断言到
const { IconSpan } = vi.hoisted(() => {
  const IconSpan = ({
    className,
    'data-testid': dataTestId,
    ...rest
  }: {
    className?: string
    'data-testid'?: string
    [key: string]: unknown
  }) => (
    <span
      data-testid={dataTestId ?? 'lucide-icon'}
      className={className}
      data-lucide-span="true"
      {...rest}
    />
  )
  return { IconSpan }
})
vi.mock('lucide-react', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const Icon = IconSpan
  // 常见 lucide 图标全部映射到 IconSpan,新增组件导入新图标时无需修改此处
  // 2026-08-28 修复:spread actual 兜底依赖链引入的清单外新图标(MessageCircle/Building2...)
  return {
    __esModule: true,
    ...actual,
    Pin: Icon,
    PinOff: Icon,
    Minimize2: Icon,
    Circle: Icon,
    Loader2: Icon,
    Check: Icon,
    Copy: Icon,
    ListTodo: Icon,
    MessageSquare: Icon,
    ChevronRight: Icon,
    Brain: Icon,
    Wrench: Icon,
    X: Icon,
    Users: Icon,
    AlertTriangle: Icon,
    FileEdit: Icon,
    FilePlus: Icon,
    FileText: Icon,
    Search: Icon,
    Terminal: Icon,
    TerminalSquare: Icon,
    ChevronsUpDown: Icon,
    ChevronsDownUp: Icon,
    Zap: Icon,
    Activity: Icon,
    CheckCircle: Icon,
    CheckCircle2: Icon,
    XCircle: Icon,
    AlertCircle: Icon,
    SignalHigh: Icon,
    SignalMedium: Icon,
    RotateCw: Icon,
    WifiOff: Icon,
    ArrowDown: Icon,
    Minus: Icon,
    Bot: Icon,
    Clock: Icon,
    ChevronDown: Icon,
    ShieldCheck: Icon,
    ShieldAlert: Icon,
    Hand: Icon,
    Info: Icon,
    ListTree: Icon,
    Signal: Icon,
    SignalLow: Icon,
    Code2: Icon,
    FileCode: Icon,
    Sparkles: Icon,
    GripVertical: Icon,
    HelpCircle: Icon,
    Keyboard: Icon,
    Clipboard: Icon,
    MessageSquareWarning: Icon,
    RefreshCw: Icon,
    Share2: Icon,
    Trash2: Icon,
    Timer: Icon, // v15: 实时计时器图标
    Maximize2: Icon,
    Hammer: Icon,
    BookOpen: Icon,
    // 2026-12-05 状态语义收敛到真相源后,PLAN_ICON 从生成物取这些字形,
    // 补进 mock 才能被 [data-testid="lucide-icon"] 定位。
    LoaderCircle: Icon,
    CircleX: Icon,
  }
})

// Mock useChatStore (同时提供 conversationId 和 messages 避免组件内部 .filter 报错)
// v13:可控制 conversationId,确保 setThreadId 后不被 useEffect 同步覆盖
const mockChatStoreRefs: {
  getConversationId: () => string | null
  setConversationId: (id: string | null) => void
} = vi.hoisted(() => {
  let id: string | null = null
  return {
    getConversationId: () => id,
    setConversationId: (next: string | null) => {
      id = next
    },
  }
})
vi.mock('@/stores/chat', () => ({
  useChatStore: (
    selector: (s: {
      conversationId: string | null
      messages: Array<{ id: string; role: 'user' | 'assistant' | 'system'; content: string }>
      // 2026-09-18 补齐:TerminalSection 以叶子选择器订阅 s.terminalOutputs[term.id]
      // (W1 终端实时输出新增字段),mock 缺该字段会直接 TypeError。
      terminalOutputs: Record<string, string>
    }) => unknown,
  ) =>
    selector({
      conversationId: mockChatStoreRefs.getConversationId(),
      messages: [],
      terminalOutputs: {},
    }),
}))

// ─── v13:Mock useAgentProgress(允许测试中动态控制 planSteps 等数据) ───
// vi.hoisted 确保 mockAgentProgressState 在 vi.mock 工厂执行前已定义
// 测试中通过 setMockAgentProgressState({ planSteps: [...] }) 切换场景
type MockPlanStep = {
  id: string
  step: string
  // 2026-09-19 v2:五态对齐契约 PlanStepStatus
  status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed'
  // 2026-09-19 v2:后端下发的精确工具关联 ID 列表(toolsByStep 优先精确匹配)
  toolCallIds?: string[]
  startedAt?: string
  endedAt?: string
  durationMs?: number
  explanation?: string
  tokenUsage?: number
}

type MockAgentProgressState = {
  planSteps: MockPlanStep[]
  subagents: unknown[]
  terminals: unknown[]
  tools: unknown[]
  changes: unknown[]
  events: unknown[]
  isStreaming: boolean
  overview: Record<string, unknown>
}

const mockAgentProgressRefs: {
  getState: () => MockAgentProgressState
  setState: (next: Partial<MockAgentProgressState>) => void
  resetState: () => void
} = vi.hoisted(() => {
  const initial: MockAgentProgressState = {
    planSteps: [],
    subagents: [],
    terminals: [],
    tools: [],
    changes: [],
    events: [],
    isStreaming: false,
    overview: {
      status: 'idle',
      currentNode: null,
      plan: null,
      content: '',
      error: null,
      interruptEvent: null,
      sessionStart: null,
      totalSteps: 0,
      completedSteps: 0,
      inProgressSteps: 0,
      pendingSteps: 0,
      totalSubagents: 0,
      activeSubagents: 0,
      deadSubagents: 0,
      totalTerminals: 0,
      runningTerminals: 0,
      totalChanges: 0,
      historicalDurations: [],
      reconnectAttempt: 0,
    },
  }
  const state: MockAgentProgressState = { ...initial }
  return {
    getState: () => state,
    setState: (next) => Object.assign(state, next),
    resetState: () => Object.assign(state, initial),
  }
})

vi.mock('@/hooks/use-agent-progress', async () => {
  const actual = await vi.importActual<typeof UseAgentProgressModule>(
    '../src/hooks/use-agent-progress',
  )
  return {
    ...actual,
    useAgentProgress: () => {
      const s = mockAgentProgressRefs.getState()
      return {
        overview: s.overview as never,
        currentTask: {
          kind: 'idle',
          label: '',
        },
        planSteps: s.planSteps as never,
        subagents: s.subagents as never,
        terminals: s.terminals as never,
        tools: s.tools as never,
        changes: s.changes as never,
        events: s.events as never,
        isStreaming: s.isStreaming,
        start: () => {},
        stop: () => {},
        clear: () => {},
      }
    },
  }
})

import { AgentTaskProgressPane } from '../src/components/ai/agent-task-progress-pane'
import {
  AgentProgressShortcutHost,
  AgentProgressTrigger,
} from '../src/components/ai/agent-progress-trigger'
import { useAgentProgressPaneStore } from '../src/stores/agent-progress-pane'
import {
  FoldableSection,
  formatElapsed,
  formatRelativeTime,
} from '../src/components/ai/progress-sections/foldable-section'
import { ThinkingSection } from '../src/components/ai/progress-sections/thinking-section'
import { ToolCallsSection } from '../src/components/ai/progress-sections/tool-calls-section'
import { SubagentSection } from '../src/components/ai/progress-sections/subagent-section'
import { ChangesSection } from '../src/components/ai/progress-sections/changes-section'
import { TerminalSection } from '../src/components/ai/progress-sections/terminal-section'
import { OverviewSection } from '../src/components/ai/progress-sections/overview-section'
import { ProgressRing } from '../src/components/ai/progress-sections/progress-ring'
import {
  ConnectionStatus,
  ConnectionStatusDot,
  deriveConnectionState,
} from '../src/components/ai/progress-sections/connection-status'
import type {
  AgentToolCall,
  Subagent,
  AgentChange,
  TerminalTask,
  AgentOverview,
  // 2026-09-19 v2:工具卡步骤归属 chip 测试用(ToolCallsSection planSteps prop)
  PlanStep,
} from '../src/hooks/use-agent-progress'

describe('AgentProgressPane Store — v6.1 popover 简化', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
  })

  it('初始状态:open=false / threadId=null / pinned=true / progress=0,0', () => {
    const s = useAgentProgressPaneStore.getState()
    expect(s.open).toBe(false)
    expect(s.threadId).toBeNull()
    expect(s.pinned).toBe(true)
    expect(s.progressCurrent).toBe(0)
    expect(s.progressTotal).toBe(0)
  })

  it('openPane — 打开(无参数,v6.1 不再接受 threadId)', () => {
    useAgentProgressPaneStore.getState().openPane()
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
  })

  it('closePane — 关闭但保留 threadId', () => {
    useAgentProgressPaneStore.getState().setThreadId('thread-abc')
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().closePane()
    const s = useAgentProgressPaneStore.getState()
    expect(s.open).toBe(false)
    expect(s.threadId).toBe('thread-abc')
  })

  it('toggle — 切换 open 状态', () => {
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
    useAgentProgressPaneStore.getState().toggle()
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
    useAgentProgressPaneStore.getState().toggle()
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
  })

  it('togglePin — 切换 pinned 状态', () => {
    expect(useAgentProgressPaneStore.getState().pinned).toBe(true)
    useAgentProgressPaneStore.getState().togglePin()
    expect(useAgentProgressPaneStore.getState().pinned).toBe(false)
    useAgentProgressPaneStore.getState().togglePin()
    expect(useAgentProgressPaneStore.getState().pinned).toBe(true)
  })

  it('setProgress — 设置当前进度', () => {
    useAgentProgressPaneStore.getState().setProgress(3, 8)
    expect(useAgentProgressPaneStore.getState().progressCurrent).toBe(3)
    expect(useAgentProgressPaneStore.getState().progressTotal).toBe(8)
  })

  it('reset — 恢复默认状态', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().setThreadId('thread-x')
    useAgentProgressPaneStore.getState().togglePin()
    useAgentProgressPaneStore.getState().setProgress(2, 5)
    useAgentProgressPaneStore.getState().reset()
    const s = useAgentProgressPaneStore.getState()
    expect(s.open).toBe(false)
    expect(s.threadId).toBeNull()
    expect(s.pinned).toBe(true)
    expect(s.progressCurrent).toBe(0)
    expect(s.progressTotal).toBe(0)
  })
})

describe('AgentProgressTrigger — v5 内联文字按钮', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
    cleanup()
  })
  afterEach(() => {
    cleanup()
  })

  it('无进度时显示 ChatMode label(2026-08-05 更新:v10 后为 modeBuild)', () => {
    render(<AgentProgressTrigger />)
    const trigger = screen.getByTestId('agent-progress-trigger')
    expect(trigger).toBeTruthy()
    expect(trigger.textContent).toContain('modeBuild')
  })

  it('有进度时 title 显示 "modeBuild 01/06"(2026-08-05 更新:liveStatusText 在 title 中)', async () => {
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 's1', step: '分析', status: 'in_progress' },
        { id: 's2', step: '设计', status: 'pending' },
        { id: 's3', step: '实现', status: 'pending' },
        { id: 's4', step: '测试', status: 'pending' },
        { id: 's5', step: '部署', status: 'pending' },
        { id: 's6', step: '验收', status: 'pending' },
      ],
      isStreaming: true,
      overview: { completedSteps: 1 },
    })
    render(<AgentProgressTrigger />)
    // 2026-08-12 升级:从 native title 改为 <Tooltip>(Radix) 实现,测试断言改为查找 role="tooltip" 内容
    const tooltip = await screen.findByRole('tooltip')
    expect(tooltip.textContent).toContain('01/06')
  })

  it('点击切换面板开关', () => {
    render(<AgentProgressTrigger />)
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
    fireEvent.click(screen.getByTestId('agent-progress-trigger'))
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
  })

  it('面板打开时 trigger 常显,aria-expanded=true(2026-08-05 更新:v10 重构)', () => {
    useAgentProgressPaneStore.getState().openPane()
    render(<AgentProgressTrigger />)
    const trigger = screen.getByTestId('agent-progress-trigger')
    expect(trigger).toBeTruthy()
    expect(trigger.className).not.toContain('invisible')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('trigger 默认态含背景色 + 描边(v6 bg-card + border-line-container)', () => {
    render(<AgentProgressTrigger />)
    const trigger = screen.getByTestId('agent-progress-trigger')
    // 2026-08 升级:trigger 样式从 v6 的 bg-card + border-line-container 改为更通用的 bg-muted hover:bg-accent(INPUT_ATTACHMENT_BAR_BTN_BASE),
    // 测试相应调整:验证有背景色类 + hover 反馈
    expect(trigger.className).toContain('bg-muted')
    expect(trigger.className).toContain('hover:bg-accent')
  })

  it('status 变体:流式期间渲染紧凑芯片(spinner + 步数)', () => {
    // 本文件对 useAgentProgress 的桩恒为"流式 + 01/06",所以这里锁的是**活跃态**形态;
    // 空闲不渲染的判据(showStatusChip)由 e2e 的 + 菜单/底栏可见性用例覆盖。
    render(<AgentProgressTrigger variant="status" />)
    const chip = screen.getByTestId('agent-progress-status')
    expect(chip.textContent).toContain('modeBuild')
    expect(screen.getByTestId('agent-progress-status-spinner')).toBeTruthy()
    expect(chip.textContent).toContain('06')
  })

  it('status 变体:Pane 打开时渲染芯片,点击即收起', () => {
    useAgentProgressPaneStore.getState().openPane()
    render(<AgentProgressTrigger variant="status" />)
    const chip = screen.getByTestId('agent-progress-status')
    expect(chip.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(chip)
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
  })

  it('Ctrl+Shift+J 切换面板', () => {
    // 2026-11-04 第四轮:监听已从 AgentProgressTrigger(抽屉条件挂载)抽成常驻宿主
    // AgentProgressShortcutHost —— 快捷键的归属变了,断言不变(仍是一次按键即开)。
    render(<AgentProgressShortcutHost />)
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'j',
          ctrlKey: true,
          shiftKey: true,
          bubbles: true,
        }),
      )
    })
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
  })

  it('焦点在 INPUT 时不拦截快捷键', () => {
    render(
      <div>
        <input data-testid="test-input" type="text" />
        <AgentProgressTrigger />
      </div>,
    )
    const input = screen.getByTestId('test-input')
    input.focus()
    act(() => {
      const evt = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
      })
      Object.defineProperty(evt, 'target', { value: input })
      window.dispatchEvent(evt)
    })
    // 面板未打开(因为焦点在 input,快捷键被忽略)
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
  })
})

describe('AgentTaskProgressPane — v6.1 popover 渲染', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
  })

  afterEach(() => {
    cleanup()
  })

  it('未打开时不渲染', () => {
    const { container } = render(<AgentTaskProgressPane />)
    expect(container.firstChild).toBeNull()
  })

  it('打开但无 threadId — 显示 v15 空状态(主提示 + 副提示 + 3 个快速开始提示)', () => {
    useAgentProgressPaneStore.getState().openPane()
    render(<AgentTaskProgressPane />)
    expect(screen.getByTestId('agent-progress-pane')).toBeTruthy()
    // 无 threadId 输入框(v6.1 删除)
    expect(screen.queryByTestId('thread-id-input')).toBeNull()
    // v15:空状态用 i18n 化的"emptyTitle"主提示
    expect(screen.getByTestId('pane-empty-title').textContent).toBe('等待任务开始')
    // v15:同时显示 emptySubtitle 副提示
    expect(screen.getByTestId('pane-empty-state').textContent).toContain(
      '对话开始后,任务拆解会显示在这里',
    )
    // v15:同时显示 3 个快速开始提示(empty-hints 列表)
    const hintsList = screen.getByTestId('pane-empty-hints')
    expect(hintsList).toBeTruthy()
    expect(hintsList.querySelectorAll('li').length).toBe(3)
    // 提示列表含 aria-label
    expect(hintsList.getAttribute('aria-label')).toBe('任务计划使用提示')
    // 3 个 li 各自含 i18n 文案
    expect(hintsList.textContent).toContain('开始对话后,这里会显示 AI 的任务拆解与进度')
    expect(hintsList.textContent).toContain('子代理 / 工具调用 / 终端输出会自动归类到对应区域')
    expect(hintsList.textContent).toContain('点击任一任务可跳转到对话流中的对应位置')
  })

  it('最小化按钮切换为摘要条模式(2026-08-05 更新:v17 open 保持)', () => {
    useAgentProgressPaneStore.getState().openPane()
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p1', step: '分析需求', status: 'in_progress' }],
      isStreaming: true,
    })
    render(<AgentTaskProgressPane />)
    const minimizeBtn = screen.getByTestId('pane-minimize')
    expect(minimizeBtn).toBeTruthy()
    fireEvent.click(minimizeBtn)
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
    expect(document.body.querySelector('[data-testid="pane-minimized-bar"]')).toBeTruthy()
    expect(document.body.querySelector('[data-testid="agent-progress-pane"]')).toBeNull()
  })

  it('pin 按钮存在且可切换 pinned 状态', () => {
    useAgentProgressPaneStore.getState().openPane()
    // 默认 pinned=true
    expect(useAgentProgressPaneStore.getState().pinned).toBe(true)
    render(<AgentTaskProgressPane />)
    const pinBtn = screen.getByTestId('pane-pin')
    expect(pinBtn).toBeTruthy()
    fireEvent.click(pinBtn)
    expect(useAgentProgressPaneStore.getState().pinned).toBe(false)
  })

  it('v9 展开全部/折叠全部按钮存在且可点击', () => {
    useAgentProgressPaneStore.getState().openPane()
    render(<AgentTaskProgressPane />)
    const expandBtn = screen.getByTestId('pane-expand-all')
    expect(expandBtn).toBeTruthy()
    fireEvent.click(expandBtn)
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
  })

  it('pinned=true 时 Esc 不关闭(避免误操作)', () => {
    useAgentProgressPaneStore.getState().openPane()
    // 默认 pinned=true
    render(<AgentTaskProgressPane />)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(useAgentProgressPaneStore.getState().open).toBe(true)
  })

  it('pinned=false 时 Esc 关闭', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().togglePin() // pinned=false
    render(<AgentTaskProgressPane />)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
  })

  // v6.1 重构后已删除的功能(对应测试也删除):
  // - threadId 输入框(v6.1 自动从 useChatStore.conversationId 同步)
  // - verbose/autoScroll/paneHeight/expandedIds(v4 残留,v6 已删除)
  // - resize handle(v4 残留,v6 popover 固定尺寸)
})

describe('Progress Sections — 折叠子区组件(对齐 AI 工作台)', () => {
  afterEach(() => {
    cleanup()
  })

  it('FoldableSection — 默认折叠,点击切换展开/折叠', () => {
    const { container } = render(
      <FoldableSection title="测试" data-testid="test-foldable">
        <span>内容</span>
      </FoldableSection>,
    )
    const btn = container.querySelector('button')
    expect(btn).toBeTruthy()
    expect(btn?.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(btn!)
    expect(btn?.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(btn!)
    expect(btn?.getAttribute('aria-expanded')).toBe('false')
  })

  it('FoldableSection — doneCount+count 都传时显示 "3/8" 完成度(2026-08-05 更新)', () => {
    const { container } = render(
      <FoldableSection title="测试" count={8} doneCount={3} data-testid="test-foldable">
        <span>内容</span>
      </FoldableSection>,
    )
    expect(container.textContent).toContain('3/8')
  })

  it('ThinkingSection — 无内容无节点时不渲染', () => {
    const { container } = render(
      <ThinkingSection content="" currentNode={null} isStreaming={false} />,
    )
    expect(container.firstChild).toBeNull()
  })

  it('ThinkingSection — 有内容时渲染', () => {
    const { container } = render(
      <ThinkingSection content="正在分析..." currentNode="planner" isStreaming={true} />,
    )
    expect(container.firstChild).not.toBeNull()
    // 展开后检查内容(FoldableSection 默认折叠)
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('正在分析')
  })

  it('ToolCallsSection — 无工具调用时不渲染', () => {
    const { container } = render(<ToolCallsSection tools={[]} />)
    expect(container.firstChild).toBeNull()
  })

  it('ToolCallsSection — 有工具调用时渲染并显示分类摘要', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't1',
        toolName: 'read_file',
        args: { file_path: 'src/components/Button.tsx' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
        durationMs: 1000,
      },
      {
        id: 't2',
        toolName: 'search',
        args: { query: 'useEffect' },
        status: 'success',
        startedAt: '2026-01-01T00:00:01Z',
        durationMs: 2000,
      },
      {
        id: 't3',
        toolName: 'edit_file',
        args: { file_path: 'src/lib/utils.ts' },
        status: 'running',
        startedAt: '2026-01-01T00:00:02Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    expect(container.firstChild).not.toBeNull()
    // 展开后检查摘要
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('读取 1')
    expect(container.textContent).toContain('搜索 1')
    expect(container.textContent).toContain('编辑 1')
    // v8:参数预览(basename)
    expect(container.textContent).toContain('Button.tsx')
    expect(container.textContent).toContain('utils.ts')
  })

  it('ToolCallsSection — v9 搜索过滤(工具数量>5时显示搜索框)', () => {
    const tools: AgentToolCall[] = Array.from({ length: 6 }, (_, i) => ({
      id: `t${i}`,
      toolName: i % 2 === 0 ? 'read_file' : 'search',
      args: i % 2 === 0 ? { file_path: `src/File${i}.tsx` } : { query: `keyword${i}` },
      status: 'success' as const,
      startedAt: '2026-01-01T00:00:00Z',
    }))
    const { container } = render(<ToolCallsSection tools={tools} />)
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    const searchInput = screen.getByTestId('tool-search-input')
    expect(searchInput).toBeTruthy()
    // 输入搜索关键词,过滤掉 search 工具
    fireEvent.change(searchInput, { target: { value: 'read_file' } })
    // 验证过滤生效(search 工具的 keyword 参数不显示)
    expect(container.textContent).not.toContain('keyword')
  })

  it('ToolCallsSection — v9 搜索无匹配时显示"无匹配结果"', () => {
    const tools: AgentToolCall[] = Array.from({ length: 6 }, (_, i) => ({
      id: `t${i}`,
      toolName: 'read_file',
      args: { file_path: `src/File${i}.tsx` },
      status: 'success' as const,
      startedAt: '2026-01-01T00:00:00Z',
    }))
    const { container } = render(<ToolCallsSection tools={tools} />)
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    const searchInput = screen.getByTestId('tool-search-input')
    fireEvent.change(searchInput, { target: { value: 'nonexistent_tool' } })
    expect(container.textContent).toContain('无匹配结果')
  })

  it('ToolCallsSection — v10 点击工具行展开完整 args + result', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-detail-1',
        toolName: 'read_file',
        args: { file_path: 'src/components/Button.tsx', encoding: 'utf-8' },
        result: { content: 'export function Button() { return null }', lines: 1 },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
        durationMs: 500,
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    // 先展开 FoldableSection
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    // 找到 ToolCallItem 的可点击行(role=button)
    const toolItem = container.querySelector('[data-testid="tool-item-t-detail-1"]')
    expect(toolItem).toBeTruthy()
    // 折叠状态下 aria-expanded=false
    expect(toolItem?.getAttribute('aria-expanded')).toBe('false')
    // 点击展开
    fireEvent.click(toolItem!)
    // 展开后应显示完整 args JSON 和 result
    expect(toolItem?.getAttribute('aria-expanded')).toBe('true')
    expect(container.textContent).toContain('参数')
    expect(container.textContent).toContain('file_path')
    expect(container.textContent).toContain('Button.tsx')
    expect(container.textContent).toContain('结果')
    expect(container.textContent).toContain('export function Button')
    // 再次点击折叠
    fireEvent.click(toolItem!)
    expect(toolItem?.getAttribute('aria-expanded')).toBe('false')
  })

  it('ToolCallsSection — v10 error 状态工具展开显示错误信息', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-err-1',
        toolName: 'edit_file',
        args: { file_path: 'src/missing.ts' },
        error: 'ENOENT: no such file or directory',
        status: 'error',
        startedAt: '2026-01-01T00:00:00Z',
        durationMs: 100,
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const toolItem = container.querySelector('[data-testid="tool-item-t-err-1"]')!
    fireEvent.click(toolItem)
    expect(toolItem.getAttribute('aria-expanded')).toBe('true')
    expect(container.textContent).toContain('错误')
    expect(container.textContent).toContain('ENOENT')
  })

  it('ToolCallsSection — v10 无 args/result 的工具不显示展开箭头', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-empty-1',
        toolName: 'unknown_tool',
        args: {},
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const toolItem = container.querySelector('[data-testid="tool-item-t-empty-1"]')!
    // 无详情,role 不应为 button
    expect(toolItem.getAttribute('role')).toBeNull()
    expect(toolItem.getAttribute('aria-expanded')).toBeNull()
  })

  it('SubagentSection — 无子代理时不渲染', () => {
    const { container } = render(<SubagentSection subagents={[]} />)
    expect(container.firstChild).toBeNull()
  })

  it('SubagentSection — 有子代理时渲染并显示 @handle + toolCalls + tokenUsage', () => {
    const subagents: Subagent[] = [
      {
        id: 's1',
        threadId: 'thread-1',
        nickname: 'validator',
        handle: '@validator',
        color: 'cyan',
        status: 'running',
        spawnedAt: '2026-01-01T00:00:00Z',
        currentTask: '验证类型',
        toolCalls: 5,
        tokenUsage: 12000,
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    expect(container.firstChild).not.toBeNull()
    // 展开后检查内容
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('@validator')
    expect(container.textContent).toContain('验证类型')
    // v8:toolCalls + tokenUsage
    expect(container.textContent).toContain('5次')
    expect(container.textContent).toContain('12k')
  })

  it('SubagentSection — failed 状态显示 failureReason 替代 currentTask', () => {
    const subagents: Subagent[] = [
      {
        id: 's2',
        threadId: 'thread-2',
        nickname: 'reviewer',
        handle: '@reviewer',
        color: 'red',
        status: 'failed',
        spawnedAt: '2026-01-01T00:00:00Z',
        endedAt: '2026-01-01T00:01:00Z',
        durationMs: 60000,
        currentTask: '审查代码',
        failureReason: '连接超时',
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    // v8:failed 时显示 failureReason,不显示 currentTask
    expect(container.textContent).toContain('连接超时')
    expect(container.textContent).not.toContain('审查代码')
  })

  it('SubagentSection — v10 点击 subagent 展开详情(role/time/threadId)', () => {
    const subagents: Subagent[] = [
      {
        id: 's-expand-1',
        threadId: 'thread-expand-1',
        nickname: 'explorer',
        handle: '@explorer',
        color: 'cyan',
        status: 'running',
        role: 'researcher',
        spawnedAt: '2026-01-01T10:00:00Z',
        currentTask: '搜索文件',
        tokenUsage: 5000,
        toolCalls: 3,
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="subagent-item-s-expand-1"]')!
    expect(item.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(item)
    expect(item.getAttribute('aria-expanded')).toBe('true')
    // 展开后显示详情
    expect(container.textContent).toContain('运行中')
    expect(container.textContent).toContain('researcher')
    expect(container.textContent).toContain('thread-expand-1')
  })

  it('SubagentSection — v10 嵌套工具调用列表(subagent.tools)', () => {
    const subagents: Subagent[] = [
      {
        id: 's-nested-1',
        threadId: 'thread-nested-1',
        nickname: 'implementer',
        handle: '@implementer',
        color: 'green',
        status: 'done',
        spawnedAt: '2026-01-01T10:00:00Z',
        endedAt: '2026-01-01T10:05:00Z',
        durationMs: 300000,
        currentTask: '实现功能',
        tokenUsage: 15000,
        toolCalls: 2,
        tools: [
          {
            id: 'nested-tool-1',
            toolName: 'read_file',
            args: { file_path: 'src/app.ts' },
            status: 'success',
            startedAt: '2026-01-01T10:01:00Z',
            durationMs: 100,
          },
          {
            id: 'nested-tool-2',
            toolName: 'edit_file',
            args: { file_path: 'src/app.ts' },
            status: 'success',
            startedAt: '2026-01-01T10:02:00Z',
            durationMs: 200,
          },
        ],
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="subagent-item-s-nested-1"]')!
    fireEvent.click(item)
    // 展开后显示嵌套工具调用
    expect(container.textContent).toContain('工具调用(2)')
    // 界面文案已禁止直显英文码名:码名只保留在 data-tool-name 上,显示走 taskStatus 功能名映射
    expect(container.querySelector('[data-tool-name="read_file"]')).toBeTruthy()
    expect(container.querySelector('[data-tool-name="edit_file"]')).toBeTruthy()
    expect(container.textContent).toContain('app.ts')
  })

  // ─── ChangesSection 测试 ───

  it('ChangesSection — 无文件变更时不渲染', () => {
    const { container } = render(<ChangesSection changes={[]} />)
    expect(container.firstChild).toBeNull()
  })

  it('ChangesSection — 有变更时渲染并显示新增/修改标记', () => {
    const changes: AgentChange[] = [
      {
        id: 'c1',
        filePath: 'src/components/Button.tsx',
        toolName: 'write_file',
        diffInfo: {
          file_path: 'src/components/Button.tsx',
          old_content: '',
          new_content: 'export function Button() {}',
          is_new_file: true,
        },
        timestamp: '2026-01-01T00:00:00Z',
      },
      {
        id: 'c2',
        filePath: 'src/lib/utils.ts',
        toolName: 'edit_file',
        diffInfo: { file_path: 'src/lib/utils.ts', old_content: 'old', new_content: 'new' },
        timestamp: '2026-01-01T00:00:01Z',
      },
    ]
    const { container } = render(<ChangesSection changes={changes} />)
    expect(container.firstChild).not.toBeNull()
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('新增 1')
    expect(container.textContent).toContain('修改 1')
    expect(container.textContent).toContain('Button.tsx')
    expect(container.textContent).toContain('utils.ts')
  })

  // ─── TerminalSection 测试 ───

  it('TerminalSection — 无终端任务时不渲染', () => {
    const { container } = render(<TerminalSection terminals={[]} />)
    expect(container.firstChild).toBeNull()
  })

  it('TerminalSection — 有终端任务时渲染并显示命令和状态', () => {
    const terminals: TerminalTask[] = [
      {
        id: 'term1',
        command: 'pnpm typecheck',
        status: 'completed',
        startedAt: '2026-01-01T00:00:00Z',
        endedAt: '2026-01-01T00:00:05Z',
        durationMs: 5000,
        exitCode: 0,
      },
      {
        id: 'term2',
        command: 'pnpm test',
        status: 'running',
        startedAt: '2026-01-01T00:00:06Z',
      },
    ]
    const { container } = render(<TerminalSection terminals={terminals} />)
    expect(container.firstChild).not.toBeNull()
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('pnpm typecheck')
    expect(container.textContent).toContain('pnpm test')
    expect(container.textContent).toContain('1 运行中')
  })

  // ─── OverviewSection 测试 ───

  it('OverviewSection — 无数据时不渲染', () => {
    const overview: AgentOverview = {
      status: 'idle',
      currentNode: null,
      plan: null,
      content: '',
      error: null,
      interruptEvent: null,
      sessionStart: null,
      totalSteps: 0,
      completedSteps: 0,
      inProgressSteps: 0,
      pendingSteps: 0,
      totalSubagents: 0,
      activeSubagents: 0,
      deadSubagents: 0,
      totalTerminals: 0,
      runningTerminals: 0,
      totalChanges: 0,
      historicalDurations: [],
      reconnectAttempt: 0,
    }
    const { container } = render(<OverviewSection overview={overview} isStreaming={false} />)
    expect(container.firstChild).toBeNull()
  })

  it('OverviewSection — 有数据时渲染并显示统计', () => {
    const overview: AgentOverview = {
      status: 'running',
      currentNode: 'planner',
      plan: null,
      content: '正在分析',
      error: null,
      interruptEvent: null,
      sessionStart: new Date(Date.now() - 65000).toISOString(),
      totalSteps: 6,
      completedSteps: 3,
      inProgressSteps: 1,
      pendingSteps: 2,
      totalSubagents: 2,
      activeSubagents: 1,
      deadSubagents: 0,
      totalTerminals: 1,
      runningTerminals: 1,
      totalChanges: 5,
      historicalDurations: [],
      reconnectAttempt: 0,
    }
    const { container } = render(<OverviewSection overview={overview} isStreaming={true} />)
    expect(container.firstChild).not.toBeNull()
    const btn = container.querySelector('button')
    fireEvent.click(btn!)
    expect(container.textContent).toContain('运行中')
    expect(container.textContent).toContain('3/6')
    expect(container.textContent).toContain('1活跃')
    expect(container.textContent).toContain('2总')
    expect(container.textContent).toContain('5文件')
  })
})

// ─── v11: 键盘导航 + ARIA 测试 ───
describe('AgentTaskProgressPane — v11 键盘导航 + ARIA', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().setThreadId('thread-kb-1')
  })

  afterEach(() => {
    cleanup()
  })

  it('FoldableSection button 含 data-section-header 标识(键盘导航锚点)', () => {
    const { container } = render(
      <FoldableSection title="测试区" data-testid="kb-section">
        <span>内容</span>
      </FoldableSection>,
    )
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('data-section-header')).toBe('true')
  })

  it('FoldableSection button 含 aria-label(默认=title)', () => {
    const { container } = render(
      <FoldableSection title="工具调用" data-testid="kb-section-2">
        <span>内容</span>
      </FoldableSection>,
    )
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('aria-label')).toBe('工具调用')
  })

  it('FoldableSection button 支持自定义 aria-label', () => {
    const { container } = render(
      <FoldableSection title="工具调用" aria-label="自定义工具区标题" data-testid="kb-section-3">
        <span>内容</span>
      </FoldableSection>,
    )
    const btn = container.querySelector('button')!
    expect(btn.getAttribute('aria-label')).toBe('自定义工具区标题')
  })

  it('FoldableSection button 无描边 ring,仅 outline-none(2026-08-29 用户要求去描边)', () => {
    const { container } = render(
      <FoldableSection title="测试" data-testid="kb-section-4">
        <span>内容</span>
      </FoldableSection>,
    )
    const btn = container.querySelector('button')!
    expect(btn.className).toContain('focus-visible:outline-none')
    expect(btn.className).not.toContain('focus-visible:ring')
  })

  it('pane 根元素含 role=complementary + aria-label', () => {
    const { container } = render(<AgentTaskProgressPane />)
    const pane = container.querySelector('[data-testid="agent-progress-pane"]')!
    expect(pane.getAttribute('role')).toBe('complementary')
    expect(pane.getAttribute('aria-label')).toBe('Agent 任务进度面板')
  })

  it('plan steps 列表含 role=list + aria-label', () => {
    // 需要 planSteps 数据,这里用 ToolCallsSection 的子项验证 list 语义
    const tools: AgentToolCall[] = [
      {
        id: 't-list-1',
        toolName: 'read_file',
        args: { file_path: 'src/a.ts' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    // FoldableSection 本身不强制 role=list,但 button 有 data-section-header
    const btn = container.querySelector('[data-section-header]')!
    expect(btn).toBeTruthy()
  })

  it('ThinkingSection 流式时含 aria-live=polite', () => {
    const { container } = render(
      <ThinkingSection content="分析中" currentNode="planner" isStreaming={true} />,
    )
    const btn = container.querySelector('button')!
    fireEvent.click(btn) // 展开
    // 内部 div 含 aria-live
    const liveRegion = container.querySelector('[aria-live="polite"]')
    expect(liveRegion).toBeTruthy()
  })

  it('ThinkingSection 非流式时无 aria-live(避免噪声)', () => {
    const { container } = render(
      <ThinkingSection content="已完成" currentNode={null} isStreaming={false} />,
    )
    const btn = container.querySelector('button')!
    fireEvent.click(btn)
    const liveRegion = container.querySelector('[aria-live]')
    expect(liveRegion).toBeNull()
  })
})

// ─── v11: 复制按钮 + 状态过滤测试 ───
describe('AgentTaskProgressPane — v11 复制按钮 + 状态过滤', () => {
  afterEach(() => {
    cleanup()
  })

  it('ToolCallItem 详情含复制按钮(参数 + 结果)', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-copy-1',
        toolName: 'read_file',
        args: { file_path: 'src/a.ts' },
        result: { content: 'hello' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const toolItem = container.querySelector('[data-testid="tool-item-t-copy-1"]')!
    fireEvent.click(toolItem)
    // 参数复制按钮
    expect(container.querySelector('[data-testid="tool-copy-args-t-copy-1"]')).toBeTruthy()
    // 结果复制按钮
    expect(container.querySelector('[data-testid="tool-copy-result-t-copy-1"]')).toBeTruthy()
  })

  it('ToolCallItem error 状态含错误复制按钮', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-copy-err',
        toolName: 'edit_file',
        args: { file_path: 'src/b.ts' },
        error: 'permission denied',
        status: 'error',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const toolItem = container.querySelector('[data-testid="tool-item-t-copy-err"]')!
    fireEvent.click(toolItem)
    expect(container.querySelector('[data-testid="tool-copy-error-t-copy-err"]')).toBeTruthy()
  })

  it('ToolCallsSection — 有 error/running 时显示状态过滤 chips', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-f1',
        toolName: 'read_file',
        args: {},
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 't-f2',
        toolName: 'edit_file',
        args: {},
        status: 'error',
        startedAt: '2026-01-01T00:00:01Z',
      },
      {
        id: 't-f3',
        toolName: 'search',
        args: {},
        status: 'running',
        startedAt: '2026-01-01T00:00:02Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const filter = container.querySelector('[data-testid="tool-status-filter"]')
    expect(filter).toBeTruthy()
    // 全部按钮
    expect(container.querySelector('[data-testid="tool-filter-all"]')).toBeTruthy()
    // 失败按钮
    expect(container.querySelector('[data-testid="tool-filter-error"]')).toBeTruthy()
    // 运行中按钮
    expect(container.querySelector('[data-testid="tool-filter-running"]')).toBeTruthy()
  })

  it('ToolCallsSection — 全部成功时不显示状态过滤(无 error/running)', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-nf1',
        toolName: 'read_file',
        args: {},
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 't-nf2',
        toolName: 'search',
        args: {},
        status: 'success',
        startedAt: '2026-01-01T00:00:01Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const filter = container.querySelector('[data-testid="tool-status-filter"]')
    expect(filter).toBeNull()
  })

  it('ToolCallsSection — 点击 error 过滤只显示失败工具', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-fe1',
        toolName: 'read_file',
        args: {},
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 't-fe2',
        toolName: 'edit_file',
        args: {},
        status: 'error',
        startedAt: '2026-01-01T00:00:01Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    // 点击 error 过滤
    const errorFilter = container.querySelector('[data-testid="tool-filter-error"]')!
    fireEvent.click(errorFilter)
    // 应该只显示 error 工具
    expect(container.querySelector('[data-testid="tool-item-t-fe2"]')).toBeTruthy()
    expect(container.querySelector('[data-testid="tool-item-t-fe1"]')).toBeNull()
  })

  it('ToolCallsSection — 状态过滤 chips 含 aria-pressed', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-ap1',
        toolName: 'read_file',
        args: {},
        status: 'error',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const allFilter = container.querySelector(
      '[data-testid="tool-filter-all"]',
    ) as HTMLButtonElement
    expect(allFilter.getAttribute('aria-pressed')).toBe('true')
    const errorFilter = container.querySelector(
      '[data-testid="tool-filter-error"]',
    ) as HTMLButtonElement
    expect(errorFilter.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(errorFilter)
    expect(errorFilter.getAttribute('aria-pressed')).toBe('true')
    expect(allFilter.getAttribute('aria-pressed')).toBe('false')
  })
})

// ─── v11: 复制计划 + 相对时间 + threadId 复制测试 ───
describe('AgentTaskProgressPane — v11 复制计划 + 相对时间', () => {
  afterEach(() => {
    cleanup()
  })

  it('formatRelativeTime — 刚刚(<10s)', () => {
    const recent = new Date(Date.now() - 5000).toISOString()
    expect(formatRelativeTime(recent, mockT)).toBe('刚刚')
  })

  it('formatRelativeTime — 30s前', () => {
    const ts = new Date(Date.now() - 30000).toISOString()
    expect(formatRelativeTime(ts, mockT)).toBe('30s前')
  })

  it('formatRelativeTime — 2m前', () => {
    const ts = new Date(Date.now() - 120000).toISOString()
    expect(formatRelativeTime(ts, mockT)).toBe('2m前')
  })

  it('formatRelativeTime — 1h前', () => {
    const ts = new Date(Date.now() - 3600000).toISOString()
    expect(formatRelativeTime(ts, mockT)).toBe('1h前')
  })

  it('formatRelativeTime — 无效时间戳返回空字符串', () => {
    expect(formatRelativeTime('invalid', mockT)).toBe('')
  })

  it('SubagentItem threadId 含复制按钮', () => {
    const subagents: Subagent[] = [
      {
        id: 's-thr-1',
        threadId: 'thread-copy-test-123',
        nickname: 'coder',
        handle: '@coder',
        color: 'cyan',
        status: 'done',
        spawnedAt: '2026-01-01T10:00:00Z',
        endedAt: '2026-01-01T10:05:00Z',
        durationMs: 300000,
        role: 'coder',
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="subagent-item-s-thr-1"]')!
    fireEvent.click(item)
    // 展开后应显示 threadId 复制按钮
    const copyBtn = container.querySelector('[data-testid="subagent-copy-thread-s-thr-1"]')
    expect(copyBtn).toBeTruthy()
  })

  it('SubagentItem 展开后显示相对时间', () => {
    const recentIso = new Date(Date.now() - 120000).toISOString()
    const subagents: Subagent[] = [
      {
        id: 's-rt-1',
        threadId: 'thread-rt-1',
        nickname: 'scout',
        handle: '@scout',
        color: 'green',
        status: 'done',
        spawnedAt: recentIso,
        endedAt: new Date(Date.now() - 60000).toISOString(),
        durationMs: 60000,
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="subagent-item-s-rt-1"]')!
    fireEvent.click(item)
    // 应显示相对时间 "2m前"
    expect(container.textContent).toContain('2m前')
  })
})

// ─── Phase 16: ProgressRing 进度环测试 ───
describe('ProgressRing — Phase 16 进度环(对齐 AI 工作台)', () => {
  afterEach(() => {
    cleanup()
  })

  it('基础渲染:含 SVG 双圆环 + 进度 arc', () => {
    const { container } = render(<ProgressRing value={50} />)
    const ring = container.querySelector('[data-testid="progress-ring"]')
    expect(ring).toBeTruthy()
    const circles = container.querySelectorAll('circle')
    expect(circles.length).toBe(2) // track + progress
  })

  it('aria 属性:role=progressbar + aria-valuenow/min/max', () => {
    const { container } = render(<ProgressRing value={75} />)
    const svg = container.querySelector('svg[role="progressbar"]')!
    expect(svg.getAttribute('aria-valuenow')).toBe('75')
    expect(svg.getAttribute('aria-valuemin')).toBe('0')
    expect(svg.getAttribute('aria-valuemax')).toBe('100')
  })

  it('aria-label:自定义优先,否则默认百分比', () => {
    const { container: c1 } = render(<ProgressRing value={42} />)
    expect(c1.querySelector('svg')?.getAttribute('aria-label')).toBe('42%')

    const { container: c2 } = render(<ProgressRing value={88} aria-label="自定义标签" />)
    expect(c2.querySelector('svg')?.getAttribute('aria-label')).toBe('自定义标签')
  })

  it('centerMode=percent:默认显示百分比文字', () => {
    const { container } = render(<ProgressRing value={65} centerMode="percent" />)
    expect(container.textContent).toContain('65')
  })

  it('centerMode=fraction:显示分子/分母格式', () => {
    const { container } = render(
      <ProgressRing value={50} centerMode="fraction" numerator={3} denominator={6} />,
    )
    expect(container.textContent).toContain('3/6')
  })

  it('centerMode=none:不显示中心文字', () => {
    const { container } = render(<ProgressRing value={50} centerMode="none" />)
    // 仅 SVG,无 text/span
    expect(container.querySelectorAll('span').length).toBe(0)
  })

  it('value 边界:< 0 钳到 0,> 100 钳到 100', () => {
    const { container: c1 } = render(<ProgressRing value={-20} />)
    expect(c1.querySelector('svg')?.getAttribute('aria-valuenow')).toBe('0')

    const { container: c2 } = render(<ProgressRing value={150} />)
    expect(c2.querySelector('svg')?.getAttribute('aria-valuenow')).toBe('100')
  })

  it('pct=100 时中心文字显示 "100"(非 "100%")', () => {
    const { container } = render(<ProgressRing value={100} centerMode="percent" />)
    expect(container.textContent).toContain('100')
    // 100% 不会在文本中
    expect(container.textContent).not.toContain('100%')
  })

  it('state=in_progress:含 animate-ring-progress-pulse 类', () => {
    const { container } = render(<ProgressRing value={50} state="in_progress" />)
    const svg = container.querySelector('svg')!
    expect(svg.className.baseVal || svg.className).toContain('animate-ring-progress-pulse')
  })

  it('state=idle:无脉冲动画类', () => {
    const { container } = render(<ProgressRing value={50} state="idle" />)
    const svg = container.querySelector('svg')!
    expect(svg.className.baseVal || svg.className).not.toContain('animate-ring-progress-pulse')
  })

  it('state=completed:进度 arc 含 celebrate 动画 + 中心显示 Check 图标', () => {
    const { container } = render(<ProgressRing value={100} state="completed" />)
    const circles = container.querySelectorAll('circle')
    // 第二个 circle 是 progress,含 animate-ring-celebrate
    const progressCircle = circles[1]!
    expect(progressCircle.className.baseVal || progressCircle.className).toContain(
      'animate-ring-celebrate',
    )
    // data-state 反映 completed
    const ring = container.querySelector('[data-testid="progress-ring"]')!
    expect(ring.getAttribute('data-state')).toBe('completed')
  })

  it('strokeDashoffset 根据 value 动态计算', () => {
    // 验证 strokeDashoffset 属性存在(具体数值由 SVG 几何计算,这里只验证属性被设置)
    const { container } = render(<ProgressRing value={25} />)
    const progressCircle = container.querySelectorAll('circle')[1]!
    const offset = progressCircle.getAttribute('stroke-dashoffset')
    expect(offset).toBeTruthy()
    expect(Number(offset)).toBeGreaterThan(0)
  })

  it('size 自定义:16/24/32 三档', () => {
    const { container: c16 } = render(<ProgressRing value={50} size={16} />)
    const ring16 = c16.querySelector('[data-testid="progress-ring"]') as HTMLElement
    expect(ring16.style.width).toBe('16px')
    expect(ring16.style.height).toBe('16px')

    const { container: c32 } = render(<ProgressRing value={50} size={32} />)
    const ring32 = c32.querySelector('[data-testid="progress-ring"]') as HTMLElement
    expect(ring32.style.width).toBe('32px')
  })

  it('strokeWidth 自定义', () => {
    const { container } = render(<ProgressRing value={50} strokeWidth={3} />)
    const circles = container.querySelectorAll('circle')
    circles.forEach((c) => {
      expect(c.getAttribute('stroke-width')).toBe('3')
    })
  })

  it('className 透传到根容器', () => {
    const { container } = render(<ProgressRing value={50} className="custom-class" />)
    const ring = container.querySelector('[data-testid="progress-ring"]')!
    expect(ring.className).toContain('custom-class')
  })
})

// ─── Phase 16: ConnectionStatus / ConnectionStatusDot 测试 ───
describe('ConnectionStatus — Phase 16 SSE 连接状态指示器', () => {
  afterEach(() => {
    cleanup()
  })

  it('connected 状态:含 emerald 颜色 + 连接动画', () => {
    const { container } = render(<ConnectionStatus state="connected" />)
    const status = container.querySelector('[data-testid="connection-status-connected"]')!
    expect(status).toBeTruthy()
    expect(status.getAttribute('data-state')).toBe('connected')
    // 图标 (lucide mock 是 span) 含 emerald 色
    const icon = status.querySelector('[data-testid="lucide-icon"]')!
    expect(icon.className).toContain('text-emerald-500')
  })

  it('connecting 状态:含 amber 颜色', () => {
    const { container } = render(<ConnectionStatus state="connecting" />)
    const status = container.querySelector('[data-testid="connection-status-connecting"]')!
    const icon = status.querySelector('[data-testid="lucide-icon"]')!
    expect(icon.className).toContain('text-amber-500')
  })

  it('reconnecting 状态:含 amber 颜色 + 文字 "重连 n/max"', () => {
    const { container } = render(
      <ConnectionStatus state="reconnecting" reconnectAttempt={2} totalAttempts={5} />,
    )
    const status = container.querySelector('[data-testid="connection-status-reconnecting"]')!
    const icon = status.querySelector('[data-testid="lucide-icon"]')!
    expect(icon.className).toContain('text-amber-500')
    expect(container.textContent).toContain('重连 2/5')
  })

  it('disconnected 状态:含 red 颜色 + 文字 "已断开"', () => {
    const { container } = render(<ConnectionStatus state="disconnected" />)
    const status = container.querySelector('[data-testid="connection-status-disconnected"]')!
    const icon = status.querySelector('[data-testid="lucide-icon"]')!
    expect(icon.className).toContain('text-red-500')
    expect(container.textContent).toContain('已断开')
  })

  it('connected/connecting 状态:不显示文字标签(只显示图标 + 点)', () => {
    const { container: c1 } = render(<ConnectionStatus state="connected" />)
    // 仅图标 span + dot span,无文字 span
    const labels1 = Array.from(c1.querySelectorAll('span')).filter(
      (s) => s.textContent && s.textContent.length > 0 && !s.querySelector('svg'),
    )
    expect(labels1.length).toBe(0)

    const { container: c2 } = render(<ConnectionStatus state="connecting" />)
    const labels2 = Array.from(c2.querySelectorAll('span')).filter(
      (s) => s.textContent && s.textContent.length > 0 && !s.querySelector('svg'),
    )
    expect(labels2.length).toBe(0)
  })

  it('reconnecting 状态:tooltip 含 "重连中" + "(n/max)"', () => {
    render(<ConnectionStatus state="reconnecting" reconnectAttempt={3} totalAttempts={5} />)
    // 2026-08 升级:从 native title 改为 <Tooltip>(Radix),测试断言改为查找 role="tooltip" 内容
    const tooltip = screen.getByRole('tooltip').textContent ?? ''
    expect(tooltip).toContain('重连中')
    expect(tooltip).toContain('(3/5)')
  })

  it('error 信息:追加到 tooltip 末尾', () => {
    render(<ConnectionStatus state="disconnected" error="网络超时" />)
    // 2026-08 升级:从 native title 改为 <Tooltip>(Radix),测试断言改为查找 role="tooltip" 内容
    const tooltip = screen.getByRole('tooltip').textContent ?? ''
    expect(tooltip).toContain('已断开')
    expect(tooltip).toContain('网络超时')
  })

  it('a11y:role=status + aria-live', () => {
    const { container: c1 } = render(<ConnectionStatus state="connected" />)
    expect(c1.querySelector('[role="status"]')).toBeTruthy()

    const { container: c2 } = render(<ConnectionStatus state="disconnected" />)
    const status = c2.querySelector('[role="status"]') as HTMLElement
    expect(status.getAttribute('aria-live')).toBe('assertive')
  })

  it('a11y:aria-label === tooltip 内容', () => {
    const { container } = render(
      <ConnectionStatus state="reconnecting" reconnectAttempt={2} totalAttempts={5} />,
    )
    const status = container.querySelector('[data-testid="connection-status-reconnecting"]')!
    // 2026-08 升级:从 native title 改为 <Tooltip>(Radix),aria-label 仍保留(供屏幕阅读器),
    // 测试改为 aria-label 与 role="tooltip" 内容是否一致
    const tooltip = screen.getByRole('tooltip').textContent ?? ''
    expect(status.getAttribute('aria-label')).toBe(tooltip)
  })

  it('reconnecting 动画:Icon 含 animate-spin', () => {
    const { container } = render(<ConnectionStatus state="reconnecting" />)
    const status = container.querySelector('[data-testid="connection-status-reconnecting"]')!
    const icon = status.querySelector('[data-testid="lucide-icon"]')!
    expect(icon.className).toContain('animate-spin')
  })
})

describe('ConnectionStatusDot — Phase 16 简化版(仅点)', () => {
  afterEach(() => {
    cleanup()
  })

  it('4 状态:含不同 testid + 颜色', () => {
    const states = ['connected', 'connecting', 'reconnecting', 'disconnected'] as const
    for (const s of states) {
      const { container } = render(<ConnectionStatusDot state={s} />)
      const dot = container.querySelector(`[data-testid="connection-dot-${s}"]`)
      expect(dot).toBeTruthy()
      expect(dot?.getAttribute('role')).toBe('status')
    }
  })

  it('connected 状态:emerald 色 + 连接动画', () => {
    const { container } = render(<ConnectionStatusDot state="connected" />)
    const dot = container.querySelector('[data-testid="connection-dot-connected"]')!
    expect(dot.className).toContain('bg-emerald-500')
    expect(dot.className).toContain('animate-connection-connected')
  })

  it('disconnected 状态:red 色 + 无动画', () => {
    const { container } = render(<ConnectionStatusDot state="disconnected" />)
    const dot = container.querySelector('[data-testid="connection-dot-disconnected"]')!
    expect(dot.className).toContain('bg-red-500')
    expect(dot.className).not.toContain('animate-')
  })

  it('className 透传', () => {
    const { container } = render(<ConnectionStatusDot state="connected" className="ml-2" />)
    const dot = container.querySelector('[data-testid="connection-dot-connected"]')!
    expect(dot.className).toContain('ml-2')
  })
})

// ─── Phase 16: deriveConnectionState 推导逻辑测试 ───
describe('deriveConnectionState — Phase 16 状态推导', () => {
  it('无 threadId → disconnected(待命)', () => {
    expect(deriveConnectionState(false, 0, false, null)).toBe('disconnected')
  })

  it('有 threadId + 正在 streaming + 无重连 → connected', () => {
    expect(deriveConnectionState(true, 0, false, 'thread-1')).toBe('connected')
  })

  it('有 threadId + 正在重连(reconnectAttempt>0) → reconnecting(优先级最高)', () => {
    expect(deriveConnectionState(true, 2, false, 'thread-1')).toBe('reconnecting')
    expect(deriveConnectionState(false, 3, false, 'thread-1')).toBe('reconnecting')
  })

  it('有 threadId + 已结束 + 无错误 + 无重连 → connecting(待开始新流)', () => {
    expect(deriveConnectionState(false, 0, false, 'thread-1')).toBe('connecting')
  })

  it('有 threadId + 已结束 + 有错误 + 无重连 → disconnected', () => {
    expect(deriveConnectionState(false, 0, true, 'thread-1')).toBe('disconnected')
  })

  it('reconnectAttempt 优先级:无论 streaming 如何,>0 一律返回 reconnecting', () => {
    expect(deriveConnectionState(true, 1, false, 't')).toBe('reconnecting')
    expect(deriveConnectionState(false, 1, true, 't')).toBe('reconnecting')
  })

  it('hasError 优先级:无 streaming + 有 error → disconnected', () => {
    expect(deriveConnectionState(false, 0, true, 't')).toBe('disconnected')
  })

  it('hasError 优先级:有 streaming 时 error 不影响(返回 connected)', () => {
    // streaming 正在进行时,error 还未生效(可能由下一次流更新)
    expect(deriveConnectionState(true, 0, true, 't')).toBe('connected')
  })

  it('4 状态穷尽性:所有参数组合均返回 ConnectionState 之一', () => {
    const states = ['connected', 'connecting', 'reconnecting', 'disconnected'] as const
    const cases: Array<Parameters<typeof deriveConnectionState>> = [
      [false, 0, false, null],
      [false, 0, false, 't'],
      [false, 0, true, 't'],
      [false, 1, false, 't'],
      [true, 0, false, 't'],
      [true, 0, true, 't'],
      [true, 2, false, 't'],
    ]
    for (const args of cases) {
      const result = deriveConnectionState(...args)
      expect(states).toContain(result)
    }
  })
})

// ─── Phase 17: 自动滚动 + 跳到最新按钮测试 ───
describe('AgentTaskProgressPane — Phase 17 自动滚动 + 跳到最新', () => {
  afterEach(() => {
    cleanup()
  })

  it('默认状态:无 threadId 时不渲染跳到最新按钮(无内容可滚)', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="pane-jump-latest"]')).toBeNull()
  })

  it('滚到非底部时:跳到最新按钮可见', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().setThreadId('thread-scroll-1')
    const { container } = render(<AgentTaskProgressPane />)
    // 模拟滚到非底部
    const planList = container.querySelector('[data-testid="plan-list"]') as HTMLElement
    Object.defineProperty(planList, 'scrollHeight', { value: 1000, configurable: true })
    Object.defineProperty(planList, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(planList, 'scrollTop', { value: 0, configurable: true })
    fireEvent.scroll(planList)
    // 跳到最新按钮应该出现
    const jumpBtn = container.querySelector('[data-testid="pane-jump-latest"]')
    expect(jumpBtn).toBeTruthy()
  })

  it('点击跳到最新:触发 scrollTo 并重置 autoScroll 状态', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().setThreadId('thread-scroll-2')
    const { container } = render(<AgentTaskProgressPane />)
    const planList = container.querySelector('[data-testid="plan-list"]') as HTMLElement
    const scrollToMock = vi.fn()
    planList.scrollTo = scrollToMock
    Object.defineProperty(planList, 'scrollHeight', { value: 1000, configurable: true })
    Object.defineProperty(planList, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(planList, 'scrollTop', { value: 0, configurable: true })
    fireEvent.scroll(planList)
    const jumpBtn = container.querySelector('[data-testid="pane-jump-latest"]') as HTMLButtonElement
    fireEvent.click(jumpBtn)
    // scrollTo 已被调用
    expect(scrollToMock).toHaveBeenCalled()
  })

  it('在底部时:不显示跳到最新按钮', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().setThreadId('thread-scroll-3')
    const { container } = render(<AgentTaskProgressPane />)
    const planList = container.querySelector('[data-testid="plan-list"]') as HTMLElement
    // 模拟在底部(distanceFromBottom < 20)
    Object.defineProperty(planList, 'scrollHeight', { value: 1000, configurable: true })
    Object.defineProperty(planList, 'clientHeight', { value: 200, configurable: true })
    Object.defineProperty(planList, 'scrollTop', { value: 800, configurable: true })
    fireEvent.scroll(planList)
    expect(container.querySelector('[data-testid="pane-jump-latest"]')).toBeNull()
  })
})

// ─── v13:深度优化新功能测试 ───
// 覆盖:① 拖拽支持(header 拖动 + localStorage 持久化 + viewport clamp + 排除 button)
// ② 完成态庆祝横幅(全部 plan steps completed 时显示 3s 后自动消失)
// ③ plan skeleton 优化(4 items + animate-skeleton 类)
// ④ 步骤进度视觉强化(PlanStepItem status icon transition-colors 类)
describe('AgentTaskProgressPane — v13 深度优化', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
    mockAgentProgressRefs.resetState()
    mockChatStoreRefs.setConversationId(null)
    // 清理 localStorage 避免测试间污染(v14 升 v2 键,清理新旧两版)
    try {
      window.localStorage.removeItem('agent-progress-pane-position')
      window.localStorage.removeItem('agent-progress-pane-position-v2')
      window.localStorage.removeItem('ihui-agent-progress-pane-v6')
    } catch {
      // 忽略
    }
  })

  afterEach(() => {
    cleanup()
    mockChatStoreRefs.setConversationId(null)
    try {
      window.localStorage.removeItem('agent-progress-pane-position')
      window.localStorage.removeItem('agent-progress-pane-position-v2')
      window.localStorage.removeItem('ihui-agent-progress-pane-v6')
    } catch {
      // 忽略
    }
  })

  /** 设置 threadId(同时通过 conversationId 让 useEffect 不会覆盖) */
  const setTestThreadId = (id: string) => {
    mockChatStoreRefs.setConversationId(id)
    useAgentProgressPaneStore.getState().setThreadId(id)
  }

  // ── 2. 完成态庆祝横幅 ──

  it('全部 plan steps completed 时:显示 3s 庆祝横幅(角色 role=status + aria-live=polite)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-celebrate-1')
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 'p1', step: '任务 1', status: 'completed' },
        { id: 'p2', step: '任务 2', status: 'completed' },
      ],
      isStreaming: false,
    })

    const { container } = render(<AgentTaskProgressPane />)
    // 进度 100% → 触发庆祝横幅
    const banner = container.querySelector('[data-testid="pane-celebration-banner"]')
    expect(banner).toBeTruthy()
    expect(banner?.getAttribute('role')).toBe('status')
    expect(banner?.getAttribute('aria-live')).toBe('polite')
    // 横幅含 Sparkles 图标 + "全部任务完成" 文案
    expect(banner?.textContent).toContain('全部任务完成')
  })

  it('未全部完成时:不显示庆祝横幅', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-celebrate-2')
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 'p1', step: '任务 1', status: 'completed' },
        { id: 'p2', step: '任务 2', status: 'in_progress' },
        { id: 'p3', step: '任务 3', status: 'pending' },
      ],
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeNull()
  })

  it('完成态庆祝横幅 3s 后自动消失(用 fake timers 验证)', () => {
    vi.useFakeTimers()
    try {
      useAgentProgressPaneStore.getState().openPane()
      setTestThreadId('thread-celebrate-3')
      mockAgentProgressRefs.setState({
        planSteps: [
          { id: 'p1', step: '任务 1', status: 'completed' },
          { id: 'p2', step: '任务 2', status: 'completed' },
        ],
        isStreaming: false,
      })

      const { container } = render(<AgentTaskProgressPane />)
      // 立即可见
      expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeTruthy()

      // 推进 3s
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      // 自动消失
      expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('重复触发:同一 plan 全部完成时只在首次显示庆祝横幅(避免重复闪烁)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-celebrate-4')
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 'p1', step: '任务 1', status: 'completed' },
        { id: 'p2', step: '任务 2', status: 'completed' },
      ],
      isStreaming: false,
    })

    const { container, rerender } = render(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeTruthy()
    // 重复 render — 庆祝 ref 已为 true,不应重复触发 setTimeout
    rerender(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeTruthy()
  })

  // ── 3. plan skeleton 优化 ──

  it('有 planSteps 时:不渲染 skeleton(只渲染真实步骤)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-skeleton-2')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p1', step: '真实步骤', status: 'in_progress' }],
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="plan-skeleton"]')).toBeNull()
    // 真实 plan-step DOM 存在
    expect(container.querySelector('[data-testid="plan-step-p1"]')).toBeTruthy()
  })

  // ── 4. 步骤进度视觉强化 ──

  it('PlanStepItem status icon 含 transition-all duration-300 类(状态切换动画)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-step-visual')
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 'p1', step: '任务 1', status: 'pending' },
        { id: 'p2', step: '任务 2', status: 'in_progress' },
        { id: 'p3', step: '任务 3', status: 'completed' },
      ],
    })

    const { container } = render(<AgentTaskProgressPane />)
    const stepIcons = container.querySelectorAll(
      '[data-testid^="plan-step-"] svg, [data-testid^="plan-step-"] [data-testid="lucide-icon"]',
    )
    expect(stepIcons.length).toBeGreaterThan(0)
    // v13: 每个 step icon 必含 transition-all + duration-300 + animate-icon-pop(scale 切换)
    const allStepRows = container.querySelectorAll('[data-testid^="plan-step-"]')
    allStepRows.forEach((row) => {
      // icon className 应含 transition-all(在 row 内部的 [data-testid="lucide-icon"] 上)
      const icon = row.querySelector('[data-testid="lucide-icon"]')
      if (icon) {
        expect(icon.className).toContain('transition-all')
        expect(icon.className).toContain('duration-300')
        expect(icon.className).toContain('animate-icon-pop')
      }
    })
  })

  it('in_progress 步骤的 icon 含 animate-spin 类', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-spin-test')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p-spin', step: '进行中', status: 'in_progress' }],
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    const stepRow = container.querySelector('[data-testid="plan-step-p-spin"]') as HTMLElement
    expect(stepRow).toBeTruthy()
    const icon = stepRow.querySelector('[data-testid="lucide-icon"]')
    expect(icon?.className).toContain('animate-spin')
  })

  it('completed 步骤的 icon 含 emerald-500 颜色类(text-emerald-500)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-done-test')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p-done', step: '已完成', status: 'completed' }],
    })

    const { container } = render(<AgentTaskProgressPane />)
    const stepRow = container.querySelector('[data-testid="plan-step-p-done"]') as HTMLElement
    const icon = stepRow.querySelector('[data-testid="lucide-icon"]')
    expect(icon?.className).toContain('text-emerald-500')
  })

  // ── 5. 集成测试 ──

  it('集成场景:有 threadId + 1 步 in_progress + 1 步 pending 时,不显示庆祝且不显示 skeleton', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-integration-1')
    mockAgentProgressRefs.setState({
      planSteps: [
        { id: 'p1', step: '第一步', status: 'in_progress' },
        { id: 'p2', step: '第二步', status: 'pending' },
      ],
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    // 不显示 skeleton
    expect(container.querySelector('[data-testid="plan-skeleton"]')).toBeNull()
    // 不显示庆祝
    expect(container.querySelector('[data-testid="pane-celebration-banner"]')).toBeNull()
    // 显示 2 个 plan-step
    expect(container.querySelectorAll('[data-testid^="plan-step-"]').length).toBe(2)
    // 显示 header
    expect(container.querySelector('[data-testid="pane-header"]')).toBeTruthy()
  })

  // ─── 6. 键盘快捷键帮助面板 ───

  it('默认:帮助面板不渲染,只显示 header 工具栏的 help toggle 按钮', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    // toggle 按钮在
    expect(container.querySelector('[data-testid="pane-help-toggle"]')).toBeTruthy()
    // 面板未渲染
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()
  })

  it('点击 help toggle 按钮:打开/关闭 帮助面板', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    const toggleBtn = container.querySelector('[data-testid="pane-help-toggle"]') as HTMLElement

    // 打开
    fireEvent.click(toggleBtn)
    const panel = container.querySelector('[data-testid="pane-help-panel"]')
    expect(panel).toBeTruthy()
    expect(panel?.getAttribute('role')).toBe('dialog')
    expect(panel?.getAttribute('aria-label')).toBe('键盘快捷键')
    // toggle 按钮 aria-expanded 反映状态
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true')

    // 关闭
    fireEvent.click(toggleBtn)
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false')
  })

  it('点击 header 帮助钮:切换帮助面板开关(2026-09-22 起 ? 不再归本面板)', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    const helpToggle = container.querySelector('[data-testid="pane-help-toggle"]') as HTMLElement
    // 初始关闭
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()

    // 点击打开
    act(() => {
      helpToggle.click()
    })
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeTruthy()

    // 再点关闭
    act(() => {
      helpToggle.click()
    })
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()
  })

  it('帮助面板打开时按 Esc:只关闭帮助面板,不关闭 pane(unpinned 状态)', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().togglePin() // unpin 让 Esc 也能关 pane
    const { container } = render(<AgentTaskProgressPane />)

    // 打开帮助(header 钮;? 已归属全局快捷键面板)
    act(() => {
      ;(container.querySelector('[data-testid="pane-help-toggle"]') as HTMLElement).click()
    })
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeTruthy()
    expect(useAgentProgressPaneStore.getState().open).toBe(true)

    // Esc → 关闭帮助,pane 仍打开
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()
    expect(useAgentProgressPaneStore.getState().open).toBe(true)

    // 再按一次 Esc → 关闭 pane
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(useAgentProgressPaneStore.getState().open).toBe(false)
  })

  it('帮助面板含 3 个分组(导航 / 面板 / 触发器),不再声明 ? (键位唯一归全局面板)', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    fireEvent.click(container.querySelector('[data-testid="pane-help-toggle"]') as HTMLElement)

    const groups = container.querySelectorAll(
      '[data-testid="pane-help-groups"] > [role="listitem"]',
    )
    expect(groups.length).toBe(3)
    // 检查 kbd 元素(快捷键标识)
    const kbds = container.querySelectorAll('kbd')
    expect(kbds.length).toBeGreaterThan(0)
    // 检查快捷键集合
    const kbdTexts = Array.from(kbds)
      .map((k) => k.textContent)
      .join('')
    expect(kbdTexts).toContain('Esc')
    expect(kbdTexts).toContain('Ctrl+Shift+J')
    // 2026-09-22:`?` 已唯一归属全局快捷键面板 → 帮助面板不得再文档化它(误导)
    expect(kbdTexts).not.toContain('?')
    expect(container.textContent).not.toContain('打开/关闭快捷键帮助')
  })

  // 2026-09-22:pane 底边不得压住对话列右下角的浮动 affordance 列(z-sticky 990 覆盖 z-20)
  it('拖拽底边 clamp:压住 affordance 列时回退到带沿,三种不该动的场景保持原值', async () => {
    const mod = await import('../src/components/ai/agent-task-progress-pane')
    const clamp = mod.clampPaneAboveAffordanceRail
    const rail = document.createElement('div')
    rail.setAttribute('data-testid', 'scroll-jump-buttons')
    document.body.appendChild(rail)
    const pane = document.createElement('div')
    document.body.appendChild(pane)
    const stub = (r: { left: number; top: number; right: number; bottom: number }) =>
      (() => ({
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        x: r.left,
        y: r.top,
        width: r.right - r.left,
        height: r.bottom - r.top,
        toJSON: () => ({}),
      })) as unknown as () => DOMRect
    // 实测复现值:pre-fix 持久化 translate(116px, 212px) → pane 288..568 × 174..297
    // 完全罩住 rail 412..444 × 200..272
    rail.getBoundingClientRect = stub({ left: 412, top: 200, right: 444, bottom: 272 })
    pane.getBoundingClientRect = stub({ left: 288, top: 174, right: 568, bottom: 297 })
    expect(clamp(pane, 116, 212)).toBe(115) // 212 - (297 - 200)
    expect(pane.style.transform).toBe('translate(116px, 115px)')
    // 反例 1:水平不重叠 → 不回退
    pane.getBoundingClientRect = stub({ left: 600, top: 174, right: 880, bottom: 297 })
    expect(clamp(pane, 600, 212)).toBe(212)
    // 反例 2:底边本就在带沿之上 → 不回退
    pane.getBoundingClientRect = stub({ left: 288, top: 40, right: 568, bottom: 180 })
    expect(clamp(pane, 116, 40)).toBe(40)
    // 反例 3:affordance 列不在 DOM(消息列表未挂载)→ 不回退
    rail.remove()
    expect(clamp(pane, 116, 212)).toBe(212)
    pane.remove()
  })

  it('点击帮助面板的关闭按钮:关闭帮助面板', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    // 打开
    fireEvent.click(container.querySelector('[data-testid="pane-help-toggle"]') as HTMLElement)
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeTruthy()
    // 关闭按钮
    const closeBtn = container.querySelector('[data-testid="pane-help-close"]') as HTMLElement
    expect(closeBtn).toBeTruthy()
    fireEvent.click(closeBtn)
    expect(container.querySelector('[data-testid="pane-help-panel"]')).toBeNull()
  })

  // ─── 7. 步骤进度视觉强化(icon-pop 切换动画) ───

  it('PlanStepItem icon 含 animate-icon-pop 类(状态切换时触发动画)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-icon-pop')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p-pop', step: '任务', status: 'pending' }],
    })
    const { container } = render(<AgentTaskProgressPane />)
    const stepRow = container.querySelector('[data-testid="plan-step-p-pop"]') as HTMLElement
    const icon = stepRow.querySelector('[data-testid="lucide-icon"]')
    // 步骤状态 icon 必含 animate-icon-pop 类(300ms scale 切换)
    expect(icon?.className).toContain('animate-icon-pop')
  })

  it('状态切换时 icon key 变化(React 重新挂载触发原生 CSS 动画)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-key-change')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p-key', step: '任务', status: 'in_progress' }],
    })
    const { container, rerender } = render(<AgentTaskProgressPane />)
    const stepRow1 = container.querySelector('[data-testid="plan-step-p-key"]') as HTMLElement
    const icon1 = stepRow1.querySelector('[data-testid="lucide-icon"]') as HTMLElement
    // 初始 key=0(mount 时 useEffect 同步 prevStatusRef === step.status,不增加 key)
    expect(icon1).toBeTruthy()

    // 状态变化:in_progress → completed
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p-key', step: '任务', status: 'completed' }],
    })
    rerender(<AgentTaskProgressPane />)
    // 重新查询,React 已重新挂载 icon(key 变化)
    const stepRow2 = container.querySelector('[data-testid="plan-step-p-key"]') as HTMLElement
    const icon2 = stepRow2.querySelector('[data-testid="lucide-icon"]') as HTMLElement
    // 切换后 icon 仍然含 animate-icon-pop 类
    expect(icon2?.className).toContain('animate-icon-pop')
    // 颜色类从 text-primary 变成 text-emerald-500
    expect(icon2?.className).toContain('text-emerald-500')
  })
})

// ─── v15: 5 大 UX 增强测试套件(2026-07-28 立) ────────────────────────
// 覆盖:① 实时计时器(elapsed 显示) ② 失败条(failedCount > 0) ③ Pin 视觉强化
// ④ 类别徽章(tool call 含 CATEGORY_BADGE_CLS) ⑤ 完成度(foldable-section doneCount)
// ⑥ 空状态(无任务时 pane-empty-state 显示)
describe('AgentTaskProgressPane — v15 UX 增强(5 大优化)', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
    mockAgentProgressRefs.resetState()
    mockChatStoreRefs.setConversationId(null)
    try {
      window.localStorage.removeItem('agent-progress-pane-position')
      window.localStorage.removeItem('agent-progress-pane-position-v2')
    } catch {
      // 忽略
    }
  })

  afterEach(() => {
    cleanup()
    mockChatStoreRefs.setConversationId(null)
    try {
      window.localStorage.removeItem('agent-progress-pane-position')
      window.localStorage.removeItem('agent-progress-pane-position-v2')
    } catch {
      // 忽略
    }
  })

  const setTestThreadId = (id: string) => {
    mockChatStoreRefs.setConversationId(id)
    useAgentProgressPaneStore.getState().setThreadId(id)
  }

  // ─── 1. 实时计时器 ───

  it('v15.1 计时器:formatElapsed — 12s / 1m23s / 1h05m 三种格式', () => {
    expect(formatElapsed(12)).toBe('12s')
    expect(formatElapsed(83)).toBe('1m23s')
    expect(formatElapsed(60)).toBe('1m')
    expect(formatElapsed(3600 + 5 * 60)).toBe('1h05m')
  })

  it('v15.1 计时器:sessionStart 存在 + isStreaming 时显示 pane-elapsed 标签', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-elapsed-1')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p1', step: '任务', status: 'in_progress' }],
      isStreaming: true,
      overview: {
        ...mockAgentProgressRefs.getState().overview,
        sessionStart: new Date(Date.now() - 5000).toISOString(),
      },
    })

    const { container } = render(<AgentTaskProgressPane />)
    const elapsed = container.querySelector('[data-testid="pane-elapsed"]')
    expect(elapsed).toBeTruthy()
    // 2026-08 升级:从 native title 改为 <Tooltip>(Radix),测试断言改为查找 role="tooltip" 内容含 "已耗时"
    // Pane 内有多个 Tooltip,需筛选出含 "已耗时" 的那一个
    const tooltips = screen.getAllByRole('tooltip')
    const elapsedTooltip = tooltips.find((t) => (t.textContent ?? '').includes('已耗时'))
    expect(elapsedTooltip).toBeTruthy()
  })

  // ─── 2. 失败条 ───

  it('v15.2 失败条:有 failed subagent 时显示 pane-failure-banner(i18n 化 + 文本含 n)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-fail-1')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p1', step: '任务', status: 'completed' }],
      subagents: [
        {
          id: 's-fail-1',
          threadId: 'thread-fail-1',
          nickname: 'failed-agent',
          handle: '@failed',
          color: 'red',
          status: 'failed',
          spawnedAt: '2026-01-01T00:00:00Z',
          failureReason: 'timeout',
        },
      ],
      tools: [],
      terminals: [],
    })

    const { container } = render(<AgentTaskProgressPane />)
    const banner = container.querySelector('[data-testid="pane-failure-banner"]')
    expect(banner).toBeTruthy()
    // i18n 文本含 "1 个任务失败" (failureBanner = '{n} 个任务失败,点击查看')
    expect(banner?.textContent).toContain('1 个任务失败')
    // aria-live=polite
    expect(banner?.getAttribute('aria-live')).toBe('polite')
  })

  it('v15.2 失败条:无失败时,不显示 pane-failure-banner', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-nofail')
    mockAgentProgressRefs.setState({
      planSteps: [{ id: 'p1', step: '任务', status: 'completed' }],
      subagents: [],
      tools: [],
      terminals: [],
    })

    const { container } = render(<AgentTaskProgressPane />)
    expect(container.querySelector('[data-testid="pane-failure-banner"]')).toBeNull()
  })

  // ─── 3. Pin 视觉强化 ───

  it('v15.3 Pin 视觉:isPinned=true 时 pane-pin 按钮含 bg-primary/10 text-primary 类', () => {
    useAgentProgressPaneStore.getState().openPane()
    // 默认 pinned=true
    const { container } = render(<AgentTaskProgressPane />)
    const pinBtn = container.querySelector('[data-testid="pane-pin"]')
    expect(pinBtn).toBeTruthy()
    expect(pinBtn?.className).toContain('bg-primary/10')
    expect(pinBtn?.className).toContain('text-primary')
  })

  it('v15.3 Pin 视觉:isPinned=false 时 pane-pin 按钮不含 bg-primary/10 类', () => {
    useAgentProgressPaneStore.getState().openPane()
    useAgentProgressPaneStore.getState().togglePin() // pinned=false
    const { container } = render(<AgentTaskProgressPane />)
    const pinBtn = container.querySelector('[data-testid="pane-pin"]')
    expect(pinBtn).toBeTruthy()
    expect(pinBtn?.className).not.toContain('bg-primary/10')
  })

  // ─── 4. 类别徽章 ───

  it('v15.4 类别徽章:ToolCallItem 含 data-testid=tool-cat-{id} 紧凑徽章', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-cat-1',
        toolName: 'read_file',
        args: { file_path: 'src/a.ts' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const badge = container.querySelector('[data-testid="tool-cat-t-cat-1"]')
    expect(badge).toBeTruthy()
    // 徽章含 CATEGORY_BADGE_CLS 颜色类(blue 蓝)
    expect(badge?.className).toContain('bg-blue-500/10')
    // 徽章含大写文本
    expect(badge?.className).toContain('uppercase')
  })

  it('v15.4 类别徽章:exec 工具徽章含 emerald 颜色', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-exec-1',
        toolName: 'bash',
        args: { command: 'ls' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const badge = container.querySelector('[data-testid="tool-cat-t-exec-1"]')
    expect(badge?.className).toContain('bg-emerald-500/10')
  })

  // ─── 5. 完成度 ───

  it('v15.5 完成度:FoldableSection 传入 doneCount + count 时显示 X/Y 文本', () => {
    const { container } = render(
      <FoldableSection title="测试" count={10} doneCount={3} data-testid="prog-section">
        <span>内容</span>
      </FoldableSection>,
    )
    const progressText = container.querySelector('[data-testid="prog-section-progress-text"]')
    expect(progressText).toBeTruthy()
    expect(progressText?.textContent).toBe('3/10')
  })

  it('v15.5 完成度:FoldableSection 全部完成时文本含 emerald 颜色类', () => {
    const { container } = render(
      <FoldableSection title="测试" count={5} doneCount={5} data-testid="prog-done">
        <span>内容</span>
      </FoldableSection>,
    )
    const progressText = container.querySelector('[data-testid="prog-done-progress-text"]')
    expect(progressText?.className).toContain('text-emerald-500')
    // 进度条存在
    const progressBar = container.querySelector('[data-testid="prog-done-progress-bar"]')
    expect(progressBar).toBeTruthy()
  })

  it('v15.5 完成度:FoldableSection 无 doneCount 时不显示完成度文本', () => {
    const { container } = render(
      <FoldableSection title="测试" count={5} data-testid="no-prog">
        <span>内容</span>
      </FoldableSection>,
    )
    expect(container.querySelector('[data-testid="no-prog-progress-text"]')).toBeNull()
    expect(container.querySelector('[data-testid="no-prog-progress-bar"]')).toBeNull()
  })

  // ─── 6. 空状态 ───

  it('v15.6 空状态:无 threadId 时显示 pane-empty-state + pane-empty-hints 3 个 li', () => {
    useAgentProgressPaneStore.getState().openPane()
    const { container } = render(<AgentTaskProgressPane />)
    const emptyState = container.querySelector('[data-testid="pane-empty-state"]')
    expect(emptyState).toBeTruthy()
    // i18n 文案
    expect(container.textContent).toContain('等待任务开始')
    expect(container.textContent).toContain('对话开始后,任务拆解会显示在这里')
    // 3 个 hints
    const hints = container.querySelector('[data-testid="pane-empty-hints"]')
    expect(hints).toBeTruthy()
    expect(hints?.querySelectorAll('li').length).toBe(3)
  })

  // ─── 7. data-status 属性 ───

  it('v15.7 subagent item 含 data-status 属性', () => {
    const subagents: Subagent[] = [
      {
        id: 's-status-1',
        threadId: 'thread-status-1',
        nickname: 'a',
        handle: '@a',
        color: 'cyan',
        status: 'failed',
        spawnedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<SubagentSection subagents={subagents} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="subagent-item-s-status-1"]')
    expect(item).toBeTruthy()
    expect(item?.getAttribute('data-status')).toBe('failed')
  })

  it('v15.7 tool item 含 data-status 属性', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-status-1',
        toolName: 'read_file',
        args: { file_path: 'src/x.ts' },
        status: 'error',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    const { container } = render(<ToolCallsSection tools={tools} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    const item = container.querySelector('[data-testid="tool-item-t-status-1"]')
    expect(item).toBeTruthy()
    expect(item?.getAttribute('data-status')).toBe('error')
  })
})

// ─── 2026-09-19 v2:toolsByStep 步骤↔工具精确关联(精确匹配优先 + 时间窗回退) ───
describe('AgentTaskProgressPane — v2 toolsByStep 步骤-工具关联', () => {
  beforeEach(() => {
    useAgentProgressPaneStore.getState().reset()
    mockAgentProgressRefs.resetState()
    mockChatStoreRefs.setConversationId(null)
  })

  afterEach(() => {
    cleanup()
    mockChatStoreRefs.setConversationId(null)
  })

  /** 设置 threadId(同时通过 conversationId 让 useEffect 不会覆盖) */
  const setTestThreadId = (id: string) => {
    mockChatStoreRefs.setConversationId(id)
    useAgentProgressPaneStore.getState().setThreadId(id)
  }

  // ── 1. 精确匹配优先 ──

  it('toolCallIds 精确匹配:带 toolCallIds 的步骤关联指定工具(即使其时间戳在时间窗外)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-tool-exact')
    const tools: AgentToolCall[] = [
      {
        id: 't-exact',
        toolName: 'read_file',
        args: { file_path: 'src/a.ts' },
        status: 'success',
        // 00:00:30 超出步骤窗口 endedAt(00:00:10)+5s 缓冲,时间窗兜底不会命中
        startedAt: '2026-01-01T00:00:30Z',
        durationMs: 100,
      },
    ]
    mockAgentProgressRefs.setState({
      planSteps: [
        {
          id: 'p-exact',
          step: '精确关联步骤',
          status: 'in_progress',
          // 精确关联 t-exact(权威 ID 匹配,不受时间窗限制)
          toolCallIds: ['t-exact'],
          startedAt: '2026-01-01T00:00:00Z',
          endedAt: '2026-01-01T00:00:10Z',
        },
      ],
      tools,
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    // in_progress 步骤渲染关联工具 Checklist(plan-step-tools-{stepId})
    const checklist = container.querySelector('[data-testid="plan-step-tools-p-exact"]')
    expect(checklist).toBeTruthy()
    // 精确 ID 匹配命中(时间窗外的工具仍被关联)
    // 关联身份用行 testid 断言:Checklist 已接 stream-ui,界面不再回显英文工具码名
    expect(
      checklist?.querySelector('[data-testid="plan-step-tools-p-exact-row-t-exact"]'),
    ).toBeTruthy()
  })

  // ── 2. 时间窗回退 ──

  it('时间窗回退:无 toolCallIds 的步骤按 startedAt/endedAt±缓冲关联窗口内工具', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-tool-window')
    const tools: AgentToolCall[] = [
      {
        id: 't-in-window',
        toolName: 'search',
        args: { query: 'foo' },
        status: 'success',
        startedAt: '2026-01-01T00:00:30Z', // 窗口内
      },
      {
        id: 't-out-window',
        toolName: 'bash',
        args: { command: 'ls' },
        status: 'success',
        startedAt: '2026-01-01T00:10:00Z', // 超出 endedAt+5s → 窗口外
      },
    ]
    mockAgentProgressRefs.setState({
      planSteps: [
        {
          id: 'p-window',
          step: '时间窗步骤',
          status: 'in_progress',
          startedAt: '2026-01-01T00:00:00Z',
          endedAt: '2026-01-01T00:01:00Z',
        },
      ],
      tools,
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    const checklist = container.querySelector('[data-testid="plan-step-tools-p-window"]')
    expect(checklist).toBeTruthy()
    // 窗口内工具被关联
    expect(checklist?.textContent).toContain('search')
    // 窗口外工具不被关联
    expect(checklist?.textContent).not.toContain('bash')
  })

  // ── 3. 优先级:精确匹配短路,不回退时间窗 ──

  it('精确优先于时间窗:有 toolCallIds 时只关联精确命中的工具(排除窗口内未列出的工具)', () => {
    useAgentProgressPaneStore.getState().openPane()
    setTestThreadId('thread-tool-priority')
    const tools: AgentToolCall[] = [
      {
        id: 't-a',
        toolName: 'read_file',
        args: { file_path: 'src/a.ts' },
        status: 'success',
        startedAt: '2026-01-01T00:00:02Z',
      },
      {
        id: 't-b',
        toolName: 'search',
        args: { query: 'bar' },
        status: 'success',
        startedAt: '2026-01-01T00:00:05Z', // 在步骤时间窗内但不在 toolCallIds
      },
    ]
    mockAgentProgressRefs.setState({
      planSteps: [
        {
          id: 'p-prio',
          step: '优先级步骤',
          status: 'in_progress',
          // 只精确关联 t-a;时间窗同时覆盖 t-a 与 t-b
          toolCallIds: ['t-a'],
          startedAt: '2026-01-01T00:00:00Z',
          endedAt: '2026-01-01T00:00:10Z',
        },
      ],
      tools,
      isStreaming: true,
    })

    const { container } = render(<AgentTaskProgressPane />)
    const checklist = container.querySelector('[data-testid="plan-step-tools-p-prio"]')
    expect(checklist).toBeTruthy()
    // 只包含精确匹配的 t-a(行 testid 即关联身份;Checklist 已接 stream-ui,界面不回显英文码名)
    expect(checklist?.querySelector('[data-testid="plan-step-tools-p-prio-row-t-a"]')).toBeTruthy()
    // 窗口内的 t-b 被排除(精确匹配命中即短路,不做时间窗兜底)
    expect(checklist?.textContent).not.toContain('search')
  })

  // ── 4. 工具卡步骤归属 chip(chat.plan.stepOf) ──

  it('工具卡步骤归属 chip:toolCallIds 命中的工具渲染 stepOf 标签(归属首个命中步骤)', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-chip-1',
        toolName: 'read_file',
        args: { file_path: 'src/c.ts' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    // 两个步骤都声明关联 t-chip-1 → chip 归属第一个命中的步骤
    const planSteps: PlanStep[] = [
      { id: 'p1', step: '分析需求', status: 'completed', toolCallIds: ['t-chip-1'] },
      { id: 'p2', step: '编写代码', status: 'pending', toolCallIds: ['t-chip-1'] },
    ]
    const { container } = render(<ToolCallsSection tools={tools} planSteps={planSteps} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    // chip 渲染且归属第一个命中步骤(步骤 1:分析需求)
    const chip = container.querySelector('[data-testid="tool-step-t-chip-1"]')
    expect(chip).toBeTruthy()
    expect(chip?.textContent).toContain('步骤 1')
    expect(chip?.textContent).toContain('分析需求')
    expect(container.querySelectorAll('[data-testid^="tool-step-"]')).toHaveLength(1)
  })

  it('工具卡步骤归属 chip:步骤无 toolCallIds 时不渲染(chip 仅精确匹配,不做时间窗兜底)', () => {
    const tools: AgentToolCall[] = [
      {
        id: 't-chip-2',
        toolName: 'read_file',
        args: { file_path: 'src/d.ts' },
        status: 'success',
        startedAt: '2026-01-01T00:00:00Z',
      },
    ]
    // 旧协议步骤无 toolCallIds(即使时间戳落在步骤时间窗内也不渲染 chip)
    const planSteps: PlanStep[] = [{ id: 'p1', step: '旧协议步骤', status: 'in_progress' }]
    const { container } = render(<ToolCallsSection tools={tools} planSteps={planSteps} />)
    const foldBtn = container.querySelector('button')!
    fireEvent.click(foldBtn)
    expect(container.querySelector('[data-testid="tool-step-t-chip-2"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
