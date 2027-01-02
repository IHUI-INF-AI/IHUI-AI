// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 任务进度状态条派生层测试(2026-09-21 立)。
 *
 * 这条状态条是各端聊天输入框上方的"唯一实时信息位",一旦推导错误,用户看到的就是
 * 错误的进度(步骤数虚高、行数算错、空闲时留一条空壳占位)。因此空态与边界与正向
 * 用例同等重要 —— 特别是"什么时候必须返回 null"。
 */
import { describe, it, expect } from 'vitest'
import type { PlanStep } from '@ihui/types/ai'
import type { ToolCall } from '@ihui/types/chat'
import {
  computeFileChanges,
  computeFileChangesFromDiff,
  deriveTaskStatusBar,
  fileBasename,
  pickFilePath,
  planStepsFromToolCalls,
  summarizeFileChanges,
} from '../../src/chat/task-status'

function step(over: Partial<PlanStep> & { step: string }): PlanStep {
  return { id: over.id ?? over.step, status: 'pending', ...over }
}

function toolCall(over: Partial<ToolCall> & { toolName: string }): ToolCall {
  return { id: over.id ?? over.toolName, status: 'success', args: {}, ...over }
}

describe('fileBasename / pickFilePath', () => {
  it('统一 Windows 反斜杠后取末段', () => {
    expect(fileBasename('D:\\IHUI-AI\\apps\\web\\src\\a.ts')).toBe('a.ts')
    expect(fileBasename('apps/web/src/a.ts')).toBe('a.ts')
    expect(fileBasename('a.ts')).toBe('a.ts')
  })

  it('多键名兼容,空白值不算命中', () => {
    expect(pickFilePath({ file_path: 'x/y.ts' })).toBe('x/y.ts')
    expect(pickFilePath({ filename: ' z.ts ' })).toBe('z.ts')
    expect(pickFilePath({ path: '   ' })).toBe('')
    expect(pickFilePath(undefined)).toBe('')
  })
})

describe('computeFileChanges - 从工具调用折叠', () => {
  it('只统计写类工具的成功调用', () => {
    const out = computeFileChanges([
      toolCall({ toolName: 'read_file', args: { path: 'a.ts' } }),
      toolCall({ toolName: 'write_file', args: { path: 'b.ts', content: 'l1\nl2\nl3' } }),
      toolCall({ toolName: 'edit_file', args: { path: 'c.ts' }, status: 'error', error: 'boom' }),
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ path: 'b.ts', name: 'b.ts', added: 3 })
  })

  it('同一路径多次写入只保留首次', () => {
    const out = computeFileChanges([
      toolCall({ toolName: 'write_file', args: { path: 'd.ts', content: 'x\ny' } }),
      toolCall({ toolName: 'edit_file', args: { path: 'd.ts', content: 'x' } }),
    ])
    expect(out).toHaveLength(1)
    expect(out[0]?.added).toBe(2)
  })

  it('无内容时从 result 的 unified diff 取增删行,并排除 +++/--- 文件头', () => {
    const diff = [
      '--- a/e.ts',
      '+++ b/e.ts',
      '@@ -1,2 +1,3 @@',
      ' ctx',
      '-gone',
      '+one',
      '+two',
    ].join('\n')
    const out = computeFileChanges([
      toolCall({ toolName: 'apply_diff', args: { path: 'e.ts' }, result: diff }),
    ])
    expect(out[0]).toMatchObject({ added: 2, removed: 1 })
  })

  it('既无内容也无 diff → 行数记 -1(未知),不得当成 0', () => {
    const out = computeFileChanges([toolCall({ toolName: 'patch', args: { path: 'f.ts' } })])
    expect(out[0]).toMatchObject({ added: -1, removed: -1 })
  })

  it('undefined 入参返回空数组', () => {
    expect(computeFileChanges(undefined)).toEqual([])
  })
})

describe('computeFileChangesFromDiff / summarizeFileChanges', () => {
  it('按新旧内容行数统计并去重', () => {
    const out = computeFileChangesFromDiff([
      { path: 'g.ts', oldContent: 'a\nb', newContent: 'a\nb\nc' },
      { path: 'g.ts', oldContent: 'a', newContent: 'a' },
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ added: 3, removed: 2 })
  })

  it('全部行数未知时 linesKnown=false', () => {
    const summary = summarizeFileChanges([{ path: 'h', name: 'h', added: -1, removed: -1 }])
    expect(summary).toEqual({ files: 1, added: 0, removed: 0, linesKnown: false })
  })

  it('部分已知时只累加已知项', () => {
    const summary = summarizeFileChanges([
      { path: 'i', name: 'i', added: 5, removed: 2 },
      { path: 'j', name: 'j', added: -1, removed: -1 },
    ])
    expect(summary).toEqual({ files: 2, added: 5, removed: 2, linesKnown: true })
  })
})

describe('deriveTaskStatusBar - 空态门槛', () => {
  it('无步骤、无变更、非流式 → null(输入框上方零占位)', () => {
    expect(deriveTaskStatusBar({ planSteps: [], isStreaming: false })).toBeNull()
  })

  it('空闲但已有历史变更 → 仍显示(结果需要被看到)', () => {
    const view = deriveTaskStatusBar({
      planSteps: [],
      isStreaming: false,
      fileChanges: [{ path: 'k.ts', name: 'k.ts', added: 1, removed: 0 }],
    })
    expect(view).not.toBeNull()
    expect(view?.changedFiles).toBe(1)
    expect(view?.active).toBe(false)
  })

  it('流式中但还没有任何步骤 → 显示活动态空壳', () => {
    const view = deriveTaskStatusBar({ planSteps: [], isStreaming: true })
    expect(view?.kind).toBe('running')
    expect(view?.stepTotal).toBe(0)
    expect(view?.hasDetail).toBe(false)
  })
})

describe('deriveTaskStatusBar - 进度推导', () => {
  const steps: PlanStep[] = [
    step({ step: '读代码', status: 'completed' }),
    step({ step: '改代码', status: 'in_progress' }),
    step({ step: '跑测试', status: 'pending' }),
  ]

  it('stepCurrent 取 in_progress 序号,percent 按完成数', () => {
    const view = deriveTaskStatusBar({ planSteps: steps, isStreaming: true })
    expect(view?.stepCurrent).toBe(2)
    expect(view?.stepTotal).toBe(3)
    expect(view?.stepCompleted).toBe(1)
    expect(view?.percent).toBe(33)
    expect(view?.headline).toBe('改代码')
  })

  it('currentStepIndex/Title 报「当前第几个任务、任务名」:有 in_progress 取它,否则取下一步待开始的', () => {
    const running = deriveTaskStatusBar({ planSteps: steps, isStreaming: true })
    expect(running?.currentStepIndex).toBe(2)
    expect(running?.currentStepTitle).toBe('改代码')

    // 计划刚建好、还没开始跑:下一步待开始的是第 1 个
    const planned = steps.map((s) => ({ ...s, status: 'pending' as const }))
    const waiting = deriveTaskStatusBar({ planSteps: planned, isStreaming: true })
    expect(waiting?.currentStepIndex).toBe(1)
    expect(waiting?.currentStepTitle).toBe('读代码')

    // 前面有完成、下一步是 pending:序号 = 该 pending 步的 1 起下标
    const midway = [
      step({ step: '查资料', status: 'completed' }),
      step({ step: '写报告', status: 'completed' }),
      step({ step: '自检', status: 'pending' }),
    ]
    const next = deriveTaskStatusBar({ planSteps: midway, isStreaming: true })
    expect(next?.currentStepIndex).toBe(3)
    expect(next?.currentStepTitle).toBe('自检')
  })

  it('全部完成或没有步骤 → 没有当前任务(0 / 空串)', () => {
    const done = steps.map((s) => ({ ...s, status: 'completed' as const }))
    const view = deriveTaskStatusBar({ planSteps: done, isStreaming: true })
    expect(view?.currentStepIndex).toBe(0)
    expect(view?.currentStepTitle).toBe('')
    const empty = deriveTaskStatusBar({ planSteps: [], isStreaming: true })
    expect(empty?.currentStepIndex).toBe(0)
    expect(empty?.currentStepTitle).toBe('')
  })

  it('currentTaskLabel 优先于步骤标题作为主标题', () => {
    const view = deriveTaskStatusBar({
      planSteps: steps,
      isStreaming: true,
      currentTaskLabel: '调用 web_search',
    })
    expect(view?.headline).toBe('调用 web_search')
  })

  it('全部完成 → completed,stepCurrent 等于总数', () => {
    const done = steps.map((s) => ({ ...s, status: 'completed' as const }))
    const view = deriveTaskStatusBar({ planSteps: done, isStreaming: false })
    expect(view?.kind).toBe('completed')
    expect(view?.stepCurrent).toBe(3)
    expect(view?.percent).toBe(100)
  })

  it('还有步骤被跳过没跑完 → partial,不冒充 completed(2027-01-02 v5)', () => {
    const partialSteps = [
      step({ id: 'p1', step: 'a', status: 'completed' }),
      step({ id: 'p2', step: 'b', status: 'completed' }),
      step({ id: 'p3', step: 'c', status: 'skipped' }),
    ]
    const view = deriveTaskStatusBar({ planSteps: partialSteps, isStreaming: false })
    expect(view?.kind).toBe('partial')
    expect(view?.stepCompleted).toBe(2)
    expect(view?.stepTotal).toBe(3)
    expect(view?.percent).toBe(67)
  })

  it('error 标记视同失败态:一步都没成且有失败步骤才算整轮失败(后端旧事件兼容)', () => {
    const withError = [
      step({ step: 'a', status: 'failed' }),
      step({ step: 'b', status: 'failed', error: true }),
    ]
    const view = deriveTaskStatusBar({ planSteps: withError, isStreaming: false })
    expect(view?.kind).toBe('failed')
  })

  it('个别步骤失败但已有完成步骤 → partial,不把可恢复的步骤失败放大成整轮执行失败', () => {
    const mixed = [
      step({ id: 'm1', step: 'a', status: 'completed' }),
      step({ id: 'm2', step: 'b', status: 'failed', error: true }),
      step({ id: 'm3', step: 'c', status: 'completed' }),
    ]
    const view = deriveTaskStatusBar({ planSteps: mixed, isStreaming: false })
    expect(view?.kind).toBe('partial')
    expect(view?.stepCompleted).toBe(2)
    expect(view?.stepTotal).toBe(3)
  })

  it('overviewStatus 优先于本地推断', () => {
    const view = deriveTaskStatusBar({
      planSteps: steps,
      isStreaming: false,
      overviewStatus: 'interrupted',
    })
    expect(view?.kind).toBe('interrupted')
  })

  it('新一轮流式开始时,不被上一轮遗留的 completed 终态压住', () => {
    const view = deriveTaskStatusBar({
      planSteps: steps,
      isStreaming: true,
      overviewStatus: 'completed',
    })
    expect(view?.kind).toBe('running')
  })

  it('steps 视图项带 1 起序号与稳定 id', () => {
    const view = deriveTaskStatusBar({ planSteps: steps, isStreaming: true })
    expect(view?.steps[1]).toMatchObject({ index: 2, title: '改代码', status: 'in_progress' })
  })

  it('steps 透传耗时 durationMs(有就透传、未知不带该字段)', () => {
    const withDuration = [
      step({ id: 'd1', step: '查资料', status: 'completed', durationMs: 1200 }),
      step({ id: 'd2', step: '写报告', status: 'in_progress' }),
    ]
    const view = deriveTaskStatusBar({ planSteps: withDuration, isStreaming: true })
    expect(view?.steps[0]?.durationMs).toBe(1200)
    expect(view?.steps[1]).not.toHaveProperty('durationMs')
  })
})

describe('planStepsFromToolCalls - 无 plan_updated 链路的步骤兜底', () => {
  it('每次工具调用折成一步,标题 = 码名: 关键参数摘要(与后端快照同形)', () => {
    const steps = planStepsFromToolCalls([
      toolCall({ id: 'c1', toolName: 'web_search', args: { query: '长春天气' } }),
      toolCall({ id: 'c2', toolName: 'read_file', args: { path: 'apps/web/a.ts' } }),
    ])
    expect(steps.map((s) => s.step)).toEqual(['web_search: 长春天气', 'read_file: apps/web/a.ts'])
  })

  it('没有可摘参数时只留码名;超长参数截到 80 字', () => {
    const long = 'x'.repeat(120)
    const steps = planStepsFromToolCalls([
      toolCall({ id: 'c1', toolName: 'ping', args: { foo: 'bar' } }),
      toolCall({ id: 'c2', toolName: 'web_search', args: { query: long } }),
    ])
    expect(steps[0]?.step).toBe('ping')
    expect(steps[1]?.step).toBe(`web_search: ${'x'.repeat(80)}`)
  })

  it('状态映射:running→in_progress / success→completed / error→failed / cancelled→skipped', () => {
    const steps = planStepsFromToolCalls([
      toolCall({ id: 'a', toolName: 't1', status: 'running' }),
      toolCall({ id: 'b', toolName: 't2', status: 'success' }),
      toolCall({ id: 'c', toolName: 't3', status: 'error', isError: true }),
      toolCall({ id: 'd', toolName: 't4', status: 'cancelled' }),
    ])
    expect(steps.map((s) => s.status)).toEqual(['in_progress', 'completed', 'failed', 'skipped'])
    expect(steps[2]?.error).toBe(true)
  })

  it('历史回放没带 status 的号池调用:有结果算完成,isError 算失败', () => {
    const persisted = { id: 'p1', toolName: 'web_search', args: { query: 'q' }, result: 'ok' }
    const failed = { ...persisted, id: 'p2', isError: true }
    const steps = planStepsFromToolCalls([
      persisted as unknown as ToolCall,
      failed as unknown as ToolCall,
    ])
    expect(steps.map((s) => s.status)).toEqual(['completed', 'failed'])
  })

  it('历史落库形状(name + args JSON 串):标题照常长出,不再产出 undefined 标题', () => {
    const legacy = [
      {
        id: 'l1',
        name: 'search_web',
        args: '{"query":"长沙今天天气 气温"}',
        result: 'ok',
        isError: false,
      },
      { id: 'l2', name: 'read_file', args: '{"path":"a.ts"}', result: 'x', isError: false },
    ] as unknown as ToolCall[]
    const steps = planStepsFromToolCalls(legacy)
    expect(steps.map((s) => s.step)).toEqual(['search_web: 长沙今天天气 气温', 'read_file: a.ts'])
    expect(steps.every((s) => s.status === 'completed')).toBe(true)
  })

  it('缺工具名的脏条目直接跳过,不产出空标题步骤', () => {
    const dirty = [
      { id: 'x', args: '{"query":"a"}' },
      { id: 'y' },
      { id: 'ok', name: 'ping', args: '' },
    ] as unknown as ToolCall[]
    const steps = planStepsFromToolCalls(dirty)
    expect(steps.map((s) => s.step)).toEqual(['ping'])
    const view = deriveTaskStatusBar({ planSteps: [], toolCalls: dirty, isStreaming: false })
    expect(view?.steps.every((s) => typeof s.title === 'string' && s.title.length > 0)).toBe(true)
  })

  it('历史写类工具(name + args JSON 串)也能折叠文件变更', () => {
    const legacy = [
      {
        id: 'w1',
        name: 'write_file',
        args: '{"path":"a.ts","content":"l1\\nl2"}',
        result: null,
        isError: false,
      },
    ] as unknown as ToolCall[]
    const out = computeFileChanges(legacy)
    expect(out[0]).toMatchObject({ path: 'a.ts', added: 2 })
  })

  it('deriveTaskStatusBar:planSteps 为空时从 toolCalls 长出步骤与「已完成/总数」', () => {
    const view = deriveTaskStatusBar({
      planSteps: [],
      isStreaming: true,
      toolCalls: [
        toolCall({
          id: 'c1',
          toolName: 'web_search',
          args: { query: '长春天气' },
          status: 'success',
        }),
        toolCall({
          id: 'c2',
          toolName: 'web_search',
          args: { query: '穿衣建议' },
          status: 'running',
        }),
      ],
    })
    expect(view?.stepTotal).toBe(2)
    expect(view?.stepCompleted).toBe(1)
    expect(view?.stepCurrent).toBe(2)
    expect(view?.headline).toBe('web_search: 穿衣建议')
    expect(view?.steps.map((s) => s.title)).toEqual([
      'web_search: 长春天气',
      'web_search: 穿衣建议',
    ])
  })

  it('planSteps 有权威快照时不被 toolCalls 覆盖', () => {
    const view = deriveTaskStatusBar({
      planSteps: [step({ step: '读代码', status: 'completed' })],
      isStreaming: true,
      toolCalls: [toolCall({ id: 'c1', toolName: 'web_search', args: { query: 'q' } })],
    })
    expect(view?.stepTotal).toBe(1)
    expect(view?.steps[0]?.title).toBe('读代码')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
