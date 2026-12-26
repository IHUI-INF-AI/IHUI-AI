// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Workflow } from '@ihui/database'
import { dispatchWorkflowInstance } from '../src/services/workflow-dispatch.js'
import {
  createInstance,
  createLog,
  createTasks,
  findInstanceById,
  updateInstanceStatus,
} from '../src/db/workflow-queries.js'

vi.mock('../src/db/workflow-queries.js', () => ({
  createInstance: vi.fn(),
  createTasks: vi.fn(),
  createLog: vi.fn(),
  findInstanceById: vi.fn(),
  updateInstanceStatus: vi.fn(),
}))

const mockedCreateInstance = vi.mocked(createInstance)
const mockedCreateTasks = vi.mocked(createTasks)
const mockedCreateLog = vi.mocked(createLog)
const mockedFindInstanceById = vi.mocked(findInstanceById)
const mockedUpdateInstanceStatus = vi.mocked(updateInstanceStatus)

beforeEach(() => {
  vi.clearAllMocks()
  mockedCreateInstance.mockResolvedValue({ id: 'inst-1', status: 'pending' } as never)
  mockedCreateTasks.mockImplementation(async (inputs) => inputs as never)
  mockedCreateLog.mockResolvedValue(undefined as never)
  mockedFindInstanceById.mockImplementation(async (id) => ({ id, status: 'pending' }) as never)
  mockedUpdateInstanceStatus.mockResolvedValue(undefined as never)
})

function workflowOf(steps: unknown[], triggerConfig: Record<string, unknown> = {}): Workflow {
  return {
    id: 'wf-1',
    name: '测试工作流',
    triggerType: 'manual',
    triggerConfig,
    steps,
    isActive: true,
  } as unknown as Workflow
}

describe('workflow-dispatch 复合步骤展开', () => {
  it('循环内的子步骤按次数展开成真实可执行任务，不再生成 loop 占位任务', async () => {
    await dispatchWorkflowInstance(
      workflowOf(
        [
          {
            name: '每日巡检',
            type: 'loop',
            count: 2,
            steps: [
              { name: '查待办', type: 'echo', input: 'todo' },
              {
                type: 'condition',
                condition: 'flag==go',
                thenSteps: [
                  {
                    name: '查公司总览',
                    type: 'tool',
                    input: { tool: 'company_ops', arguments: { action: 'overview' } },
                  },
                ],
                elseSteps: [{ name: '跳过', type: 'echo', input: 'skip' }],
              },
            ],
          },
        ],
        {},
      ),
      { context: { flag: 'go' } },
    )

    const inputs = mockedCreateTasks.mock.calls[0]![0]
    expect(inputs).toHaveLength(4)
    expect(inputs.map((t) => t.name)).toEqual([
      '每日巡检[0]-查待办',
      '每日巡检[0]-查公司总览',
      '每日巡检[1]-查待办',
      '每日巡检[1]-查公司总览',
    ])
    expect(inputs.map((t) => t.stepIndex)).toEqual([0, 1, 2, 3])
    expect(inputs.map((t) => t.type)).toEqual(['echo', 'tool', 'echo', 'tool'])
    expect(inputs.every((t) => t.type !== 'loop' && t.type !== 'condition')).toBe(true)
    expect(mockedCreateTasks.mock.calls[0]![0][1]!.input).toEqual({
      tool: 'company_ops',
      arguments: { action: 'overview' },
    })
  })

  it('条件分支内的并行与嵌套循环继续递归展开，未命中分支不落任务', async () => {
    await dispatchWorkflowInstance(
      workflowOf(
        [
          { name: '开场延迟', type: 'delay', duration: 100 },
          {
            name: '判断来源',
            type: 'condition',
            condition: 'triggerSource==schedule',
            thenSteps: [
              {
                name: '并行任务',
                type: 'parallel',
                steps: [
                  { name: '回显', type: 'echo', input: 'ok' },
                  {
                    name: '批量技能',
                    type: 'loop',
                    count: 2,
                    steps: [{ name: '调用技能', type: 'skill', skill: 'tax-check', input: '核对' }],
                  },
                ],
              },
            ],
            elseSteps: [{ name: '手动分支', type: 'echo', input: 'manual' }],
          },
        ],
        {},
      ),
      { trigger: 'schedule' },
    )

    const inputs = mockedCreateTasks.mock.calls[0]![0]
    expect(inputs.map((t) => t.name)).toEqual([
      '回显',
      '批量技能[0]-调用技能',
      '批量技能[1]-调用技能',
    ])
    expect(inputs.map((t) => t.type)).toEqual(['echo', 'skill', 'skill'])
    expect(inputs[1]!.input).toEqual({ skill: 'tax-check', input: '核对' })
    expect(inputs.some((t) => t.name === '手动分支')).toBe(false)
  })

  it('循环未配置子步骤时不生成任何会卡住的占位任务', async () => {
    await dispatchWorkflowInstance(
      workflowOf([
        { name: '空循环', type: 'loop', count: 3 },
        { name: '收尾', type: 'echo', input: 'done' },
      ]),
      {},
    )

    const inputs = mockedCreateTasks.mock.calls[0]![0]
    expect(inputs.map((t) => t.name)).toEqual(['收尾'])
  })

  it('超长循环按上限截断并记录告警日志', async () => {
    await dispatchWorkflowInstance(
      workflowOf([
        {
          name: '大批量',
          type: 'loop',
          count: 5000,
          steps: [{ name: '回显', type: 'echo', input: 'x' }],
        },
      ]),
      {},
    )

    const inputs = mockedCreateTasks.mock.calls[0]![0]
    expect(inputs).toHaveLength(200)
    expect(mockedCreateLog).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'warn', message: expect.stringContaining('超过上限') }),
    )
  })
})
