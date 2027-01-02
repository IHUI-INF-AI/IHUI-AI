// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * TaskStatusBar 组件测试(2026-09-21 立)。
 *
 * 这条状态条是输入框上方唯一的实时信息位。这里钉住四件事:
 * ① 空闲必须整体不挂载(否则每次对话都多一条空壳);
 * ② 步骤/文件/增删行的数值与推导一致;
 * ③ 展开态与 aria 语义(无障碍与自动化都靠它);
 * ④ 会话中断时不得因步骤残留 in_progress 而永久转圈(共享层修过的真实缺陷)。
 *
 * 断言一律用原生 DOM API:本仓库未安装 @testing-library/jest-dom,
 * 自定义 matcher(toHaveAttribute / toBeInTheDocument 等)在这里会静默失效。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import type { PlanStep } from '@ihui/types/ai'

const { mockT, progress, chat } = vi.hoisted(() => {
  const map: Record<string, string> = {
    steps: '步骤 {current}/{total}',
    stepsProgress: '步骤 {completed} / {total}',
    taskCurrent: '第 {current} / {total} 个任务：{title}',
    allTasksDone: '全部 {total} 个任务已完成，正在整理回答',
    stepsScrollHint: '共 {total} 步 · 上下滚动查看全部',
    stepDetails: '步骤详情',
    addedCount: '+{n}',
    removedCount: '-{n}',
    stepPending: '待开始',
    statusRunning: '执行中',
    statusSuccess: '已完成',
    statusPartial: '部分完成',
    statusFailed: '执行失败',
    statusSkipped: '已跳过',
    filesChanged: '{n} 个文件已修改',
    expandDetail: '展开任务明细',
    collapseDetail: '收起任务明细',
    waiting: '等待任务开始',
    idle: '空闲',
    activityTool: '调用 {tool}',
    activityMcp: '调用 {mcp} MCP',
    activityPlugin: '调用 {plugin} 插件',
    activitySubagent: '子代理 {name}',
    activityTerminal: '执行终端命令',
    activityPlanning: '规划进度',
    activityRunning: '执行中',
    toolReadFile: '读取文件内容',
    toolEditFile: '编辑文件',
  }
  const t = (key: string, params?: Record<string, unknown>) => {
    let v = map[key] ?? key
    if (params) {
      for (const [k, val] of Object.entries(params)) v = v.replace(`{${k}}`, String(val))
    }
    return v
  }
  return {
    mockT: t,
    progress: {
      planSteps: [] as PlanStep[],
      changes: [] as Array<{
        id: string
        filePath: string
        toolName: string
        timestamp: string
        diffInfo: { file_path: string; old_content: string; new_content: string }
      }>,
      currentTask: { kind: 'idle', label: '' } as Record<string, unknown>,
      isStreaming: false,
      overviewStatus: 'idle' as string,
    },
    // 普通对话路径:plan_updated 写在 assistant 消息上,而非会话级 progress
    chat: {
      isStreaming: false,
      messages: [] as Array<Record<string, unknown>>,
    },
  }
})

vi.mock('next-intl', () => ({ useTranslations: () => mockT }))

vi.mock('../src/hooks/use-agent-progress', () => ({
  useAgentProgress: () => ({
    overview: { status: progress.overviewStatus, completedSteps: 0 },
    planSteps: progress.planSteps,
    subagents: [],
    terminals: [],
    tools: [],
    changes: progress.changes,
    currentTask: progress.currentTask,
    events: [],
    isStreaming: progress.isStreaming,
    start: vi.fn(),
    stop: vi.fn(),
    clear: vi.fn(),
  }),
}))

vi.mock('../src/stores/chat', () => ({
  useChatStore: (
    selector: (s: {
      conversationId: string | null
      isStreaming: boolean
      messages: Array<Record<string, unknown>>
    }) => unknown,
  ) =>
    selector({
      conversationId: 'conv-test',
      isStreaming: chat.isStreaming,
      messages: chat.messages,
    }),
}))

import { TaskStatusBar } from '../src/components/ai/task-status-bar'

function step(over: Partial<PlanStep> & { step: string }): PlanStep {
  return { id: over.id ?? over.step, status: 'pending', ...over }
}

function resetProgress(): void {
  progress.planSteps = []
  progress.changes = []
  progress.currentTask = { kind: 'idle', label: '' }
  progress.isStreaming = false
  progress.overviewStatus = 'idle'
  chat.isStreaming = false
  chat.messages = []
}

const bar = (): HTMLElement => screen.getByTestId('task-status-bar')
const toggleButton = (): HTMLElement => screen.getByRole('button')
const spinningIcon = (): Element | null => document.querySelector('[class*="animate-spin"]')

describe('TaskStatusBar - 空态门槛', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('空闲且无步骤无变更 → 完全不挂载', () => {
    const { container } = render(<TaskStatusBar />)
    expect(container.innerHTML).toBe('')
  })

  it('流式开始但还没有步骤 → 挂载并显示活动文案', () => {
    progress.isStreaming = true
    progress.currentTask = { kind: 'planning', label: '规划进度' }
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('running')
    expect(screen.getByText('规划进度')).toBeTruthy()
  })

  it('普通对话(非 agent 线程)流式 → 标题为"执行中",不得显示空闲态文案"等待任务开始"', () => {
    // 模拟普通对话:chat 流式开启,agent 线程完全空闲
    chat.isStreaming = true
    progress.isStreaming = false
    progress.currentTask = { kind: 'idle', label: '' }
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('running')
    expect(screen.getByText('执行中')).toBeTruthy()
    expect(screen.queryByText('等待任务开始')).toBeNull()
  })

  it('无步骤流式 → 不渲染步骤计数,不得出现"空闲"矛盾文案', () => {
    progress.isStreaming = true
    progress.currentTask = { kind: 'idle', label: '' }
    render(<TaskStatusBar />)
    expect(screen.queryByText('空闲')).toBeNull()
    expect(screen.queryByText(/步骤 \d+ \/ \d+/)).toBeNull()
  })
})

describe('TaskStatusBar - 数值与文案', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('正在执行时摘要行报「第几个任务 + 任务名」,并带文件增删行', () => {
    progress.isStreaming = true
    progress.currentTask = { kind: 'tool', label: '调用 edit_file', toolName: 'edit_file' }
    progress.planSteps = [
      step({ step: '读代码', status: 'completed' }),
      step({ step: '改代码', status: 'in_progress' }),
      step({ step: '跑测试', status: 'pending' }),
    ]
    progress.changes = [
      {
        id: 'c1',
        filePath: 'apps/web/src/a.ts',
        toolName: 'edit_file',
        timestamp: '2026-09-21T00:00:00Z',
        diffInfo: {
          file_path: 'apps/web/src/a.ts',
          old_content: 'l1\nl2',
          new_content: 'l1\nl2\nl3',
        },
      },
    ]
    render(<TaskStatusBar />)
    // 摘要行报当前第 2 / 3 个任务与任务名,不再拿「编辑文件」这种活动词顶替
    expect(screen.getByText('第 2 / 3 个任务：改代码')).toBeTruthy()
    expect(screen.queryByText('编辑文件')).toBeNull()
    // 摘要行已带序号与总数,不再并排显示「步骤 1 / 3」完成度计数
    expect(screen.queryByText('步骤 1 / 3')).toBeNull()
    expect(screen.getByText('1 个文件已修改')).toBeTruthy()
    expect(screen.getByText('+3')).toBeTruthy()
    expect(screen.getByText('-2')).toBeTruthy()
  })

  it('计划了 10 个任务:摘要行随进度报「第 N / 10 个任务:任务名」', () => {
    progress.isStreaming = true
    progress.planSteps = Array.from({ length: 10 }, (_, i) =>
      step({
        id: `s${i + 1}`,
        step: `任务${i + 1}`,
        status: i < 2 ? 'completed' : i === 2 ? 'in_progress' : 'pending',
      }),
    )
    render(<TaskStatusBar />)
    expect(screen.getByText('第 3 / 10 个任务：任务3')).toBeTruthy()
    expect(screen.queryByText(/^步骤 \d+ \/ \d+$/)).toBeNull()

    // 全部跑完(收尾态)回到态势词 + 完成度计数,不再挂着「第 N 个任务」
    progress.isStreaming = false
    progress.planSteps = progress.planSteps.map((s) => ({ ...s, status: 'completed' as const }))
    cleanup()
    render(<TaskStatusBar />)
    expect(screen.getByText('已完成')).toBeTruthy()
    expect(screen.getByText('步骤 10 / 10')).toBeTruthy()
  })

  it('有步骤但拿不到 currentTask 文案时,摘要行仍报「第 N / M 个任务:标题」', () => {
    progress.isStreaming = true
    progress.planSteps = [step({ step: '唯一在跑的步骤', status: 'in_progress' })]
    render(<TaskStatusBar />)
    expect(screen.getByText('第 1 / 1 个任务：唯一在跑的步骤')).toBeTruthy()
  })

  it('全部步骤已完成但流式还在收尾 → 摘要行报「全部 N 个任务已完成，正在整理回答」', () => {
    progress.isStreaming = true
    progress.planSteps = Array.from({ length: 10 }, (_, i) =>
      step({ id: `d${i + 1}`, step: `任务${i + 1}`, status: 'completed' }),
    )
    render(<TaskStatusBar />)
    expect(screen.getByText('全部 10 个任务已完成，正在整理回答')).toBeTruthy()
    expect(screen.queryByText('执行中')).toBeNull()
    // 摘要行已表达完成度,不再并排显示「步骤 10 / 10」
    expect(screen.queryByText('步骤 10 / 10')).toBeNull()
  })

  it('工具码名显示为功能名而非英文代码名(如 read_file → 读取文件内容)', () => {
    progress.isStreaming = true
    progress.currentTask = { kind: 'tool', label: 'x', toolName: 'read_file' }
    const { unmount } = render(<TaskStatusBar />)
    expect(screen.getByText('读取文件内容')).toBeTruthy()
    unmount()
    progress.currentTask = { kind: 'tool', label: 'x', toolName: 'totally_unknown_tool' }
    render(<TaskStatusBar />)
    expect(screen.getByText('调用 totally_unknown_tool')).toBeTruthy()
  })

  it('MCP / 插件活动各自走专属文案', () => {
    progress.isStreaming = true
    progress.currentTask = { kind: 'tool', label: 'x', mcpName: 'context7' }
    const { unmount } = render(<TaskStatusBar />)
    expect(screen.getByText('调用 context7 MCP')).toBeTruthy()
    unmount()
    progress.currentTask = { kind: 'tool', label: 'x', pluginName: 'browser' }
    render(<TaskStatusBar />)
    expect(screen.getByText('调用 browser 插件')).toBeTruthy()
  })
})

describe('TaskStatusBar - 展开与无障碍', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('流式中默认展开,可手动收起', () => {
    progress.isStreaming = true
    progress.planSteps = [step({ step: '第一步', status: 'in_progress' })]
    render(<TaskStatusBar />)
    const toggle = toggleButton()
    const rows = (): NodeListOf<Element> =>
      bar().querySelectorAll('[data-testid^="task-status-bar-step-"]')
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    // 摘要行报「第 1 / 1 个任务：第一步」,展开区列出步骤行
    expect(screen.getByText('第 1 / 1 个任务：第一步')).toBeTruthy()
    expect(rows()).toHaveLength(1)
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(rows()).toHaveLength(0)
  })

  it('非流式默认收起,点击展开后列出全部步骤并切换 aria', () => {
    progress.planSteps = [
      step({ step: '甲', status: 'completed' }),
      step({ step: '乙', status: 'pending' }),
    ]
    render(<TaskStatusBar />)
    const toggle = toggleButton()
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.getAttribute('aria-label')).toBe('展开任务明细')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.getAttribute('aria-label')).toBe('收起任务明细')
    // 展开后最后一个图标(右侧箭头)带 rotate-90(向下);不能拿行首状态图标充当箭头
    const icons = toggle.querySelectorAll('svg')
    expect(icons[icons.length - 1]?.getAttribute('class') ?? '').toContain('rotate-90')
    // 明细列表按步骤顺序渲染(标题区可能重复展示待执行步骤,故只断言步骤行集合)
    const rows = Array.from(bar().querySelectorAll('[data-testid^="task-status-bar-step-"]'))
    expect(rows).toHaveLength(2)
    expect(rows[0]?.textContent).toContain('甲')
    expect(rows[1]?.textContent).toContain('乙')
  })
})

describe('TaskStatusBar - 普通对话路径(回归,2026-09-21 双数据源修复)', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('agent 线程无数据时,取消息级 planSteps 并由工具调用折叠文件变更', () => {
    chat.isStreaming = true
    chat.messages = [
      { id: 'u1', role: 'user', content: 'hi' },
      {
        id: 'a1',
        role: 'assistant',
        planSteps: [
          step({ step: '读代码', status: 'completed' }),
          step({ step: '改代码', status: 'in_progress' }),
        ],
        toolCalls: [
          {
            id: 't1',
            toolName: 'write_file',
            status: 'success',
            args: { path: 'apps/web/src/a.ts', content: 'l1\nl2\nl3' },
          },
        ],
      },
    ]
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('running')
    expect(screen.getByText('第 2 / 2 个任务：改代码')).toBeTruthy()
    expect(screen.getByText('1 个文件已修改')).toBeTruthy()
    expect(screen.getByText('+3')).toBeTruthy()
  })

  it('agent 线程有数据时优先生效,不被消息级旧数据压住', () => {
    progress.planSteps = [step({ step: '会话级步骤', status: 'in_progress' })]
    progress.isStreaming = true
    chat.messages = [
      {
        id: 'a0',
        role: 'assistant',
        planSteps: [step({ step: '旧消息步骤', status: 'completed' })],
      },
    ]
    render(<TaskStatusBar />)
    expect(screen.getByText('第 1 / 1 个任务：会话级步骤')).toBeTruthy()
    expect(screen.queryByText('旧消息步骤')).toBeNull()
  })

  it('消息级 planSteps 存在但流式已结束 → 显示已完成(变更需被看到)', () => {
    chat.messages = [
      { id: 'a1', role: 'assistant', planSteps: [step({ step: '甲', status: 'completed' })] },
    ]
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('completed')
  })
})

describe('TaskStatusBar - 终态优先级(回归)', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('会话已中断而步骤残留 in_progress → 不得显示运行中、不得转圈', () => {
    progress.overviewStatus = 'interrupted'
    progress.planSteps = [step({ step: '卡住的步骤', status: 'in_progress' })]
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('interrupted')
    expect(spinningIcon()).toBeNull()
  })

  it('全部完成 → completed 态且计数收口', () => {
    progress.planSteps = [
      step({ step: '甲', status: 'completed' }),
      step({ step: '乙', status: 'completed' }),
    ]
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('completed')
    expect(screen.getByText('步骤 2 / 2')).toBeTruthy()
  })

  it('有步骤被跳过没跑完 → partial 态,摘要报「部分完成」不冒充「已完成」', () => {
    progress.planSteps = [
      step({ step: '甲', status: 'completed' }),
      step({ step: '乙', status: 'completed' }),
      step({ step: '丙', status: 'skipped' }),
    ]
    render(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('partial')
    expect(screen.getByText('部分完成')).toBeTruthy()
    expect(screen.queryByText('已完成')).toBeNull()
    expect(screen.getByText('步骤 2 / 3')).toBeTruthy()
  })
})

describe('TaskStatusBar - 收尾态势如实(2027-01-02 v5)', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('流式结束时若有步骤被跳过,收尾留存视图仍报「部分完成」+ 步骤 1 / 2', () => {
    chat.isStreaming = true
    chat.messages = [
      {
        id: 'a1',
        role: 'assistant',
        toolCalls: [
          { id: 'c1', toolName: 'web_search', args: { query: '北京天气' }, status: 'success' },
          { id: 'c2', toolName: 'web_search', args: { query: '天津天气' }, status: 'cancelled' },
        ],
      },
    ]
    const { rerender } = render(<TaskStatusBar />)
    // 流结束且客户端 toolCalls 被收口清空,靠收尾留存视图继续显示
    chat.isStreaming = false
    chat.messages = [{ id: 'a2', role: 'assistant', content: '完了' }]
    rerender(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('partial')
    expect(screen.getByText('部分完成')).toBeTruthy()
    expect(screen.queryByText('已完成')).toBeNull()
    expect(screen.getByText('步骤 1 / 2')).toBeTruthy()
  })

  it('个别工具步骤失败但已有完成步骤 → 报「部分完成」,不许把整轮显示成「执行失败」', () => {
    chat.isStreaming = true
    chat.messages = [
      {
        id: 'a1',
        role: 'assistant',
        toolCalls: [
          { id: 'c1', toolName: 'web_search', args: { query: '北京天气' }, status: 'success' },
          {
            id: 'c2',
            toolName: 'web_search',
            args: { query: '上海天气' },
            status: 'error',
            isError: true,
          },
          { id: 'c3', toolName: 'web_search', args: { query: '广州天气' }, status: 'success' },
        ],
      },
    ]
    const { rerender } = render(<TaskStatusBar />)
    chat.isStreaming = false
    chat.messages = [{ id: 'a2', role: 'assistant', content: '最终回答' }]
    rerender(<TaskStatusBar />)
    expect(bar().getAttribute('data-kind')).toBe('partial')
    expect(screen.getByText('部分完成')).toBeTruthy()
    expect(screen.queryByText('执行失败')).toBeNull()
    expect(screen.getByText('步骤 2 / 3')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('TaskStatusBar - 步骤标题功能名化(humanizeToolText)', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('后端 step 标题含英文工具码名 → 渲染为功能中文名', () => {
    progress.isStreaming = true
    progress.planSteps = [
      step({ step: 'read_file: packages/types/package.json', status: 'in_progress' }),
    ]
    render(<TaskStatusBar />)
    expect(
      screen.getByText('第 1 / 1 个任务：读取文件内容: packages/types/package.json'),
    ).toBeTruthy()
    expect(screen.queryByText(/read_file/)).toBeNull()
  })

  it('headline 同步功能名化', () => {
    progress.isStreaming = true
    progress.planSteps = [step({ step: 'edit_file 修改配置', status: 'in_progress' })]
    render(<TaskStatusBar />)
    expect(screen.getByText('第 1 / 1 个任务：编辑文件 修改配置')).toBeTruthy()
  })
})

describe('TaskStatusBar - 步骤详情形态(2027-01-02 对齐 Qoder 步骤列表)', () => {
  beforeEach(resetProgress)
  afterEach(cleanup)

  it('流式但无步骤 → 只有一行状态,不出现钩子摘要卡', () => {
    chat.isStreaming = true
    render(<TaskStatusBar />)
    expect(screen.getByText('执行中')).toBeTruthy()
    expect(screen.queryByTestId('hook-summary-card')).toBeNull()
  })

  it('展开的步骤详情逐行带状态词', () => {
    progress.planSteps = [
      step({ step: '甲', status: 'completed' }),
      step({ step: '乙', status: 'in_progress' }),
    ]
    render(<TaskStatusBar />)
    fireEvent.click(toggleButton())
    const rows = bar().querySelectorAll('[data-testid^="task-status-bar-step-"]')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.textContent).toContain('已完成')
    expect(rows[1]?.textContent).toContain('执行中')
    // 步骤没超上限(8 步)不出滚动提示
    expect(bar().querySelector('[data-testid="task-status-bar-scroll-hint"]')).toBeNull()
  })

  it('10 个任务:清单限高在内部滚动,当前步带 aria-current,有耗时就显示', () => {
    progress.isStreaming = true
    progress.planSteps = Array.from({ length: 10 }, (_, i) =>
      step({
        id: `s${i + 1}`,
        step: `任务${i + 1}`,
        status: i < 2 ? 'completed' : i === 2 ? 'in_progress' : 'pending',
        durationMs: i === 0 ? 1200 : undefined,
      }),
    )
    render(<TaskStatusBar />)
    const list = bar().querySelector('ul')
    expect(list?.className).toContain('max-h-48')
    expect(list?.className).toContain('overflow-y-auto')
    const rows = bar().querySelectorAll('[data-testid^="task-status-bar-step-"]')
    expect(rows).toHaveLength(10)
    // 已完成步骤带耗时(1200ms → 1.2s),没有耗时的步骤不出现 0 占位
    expect(rows[0]?.textContent).toContain('1.2s')
    // 当前执行中的步骤:aria-current="step";其余步骤不带
    const currentLi = rows[2]?.closest('li')
    expect(currentLi?.getAttribute('aria-current')).toBe('step')
    expect(rows[0]?.closest('li')?.getAttribute('aria-current')).toBeNull()
    // 超过 8 行出「滚动查看全部」提示(否则展开只看 8 条会误以为只有这些)
    expect(screen.getByTestId('task-status-bar-scroll-hint').textContent).toBe(
      '共 10 步 · 上下滚动查看全部',
    )
  })
})
