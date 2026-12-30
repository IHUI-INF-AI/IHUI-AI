// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MasterHierarchyView, MasterRunStep, MasterRunView } from '@ihui/shared'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

import { WebMasterTasksPanel } from '../WebMasterTasksPanel'
import { createMasterTasksT } from '../shared-master-tasks-texts'

const t = createMasterTasksT('zh-CN')

function run(status: string): MasterRunView {
  return {
    id: 'run-1',
    definitionName: '数据助手',
    goal: '整理销售数据并出图',
    status,
    mode: 'single',
    createdAt: '2026-12-22T01:00:00.000Z',
    artifactCount: 0,
    errorMessage: null,
  } as MasterRunView
}

afterEach(cleanup)

describe('WebMasterTasksPanel 拆分后的交互接线', () => {
  it('宿主没接控制/对话回调时不出暂停、停止与对话按钮', () => {
    render(<WebMasterTasksPanel t={t} runs={[run('running')]} showStats={false} />)
    expect(screen.queryByRole('button', { name: t('masterTasks.pause') })).toBeNull()
    expect(screen.queryByRole('button', { name: t('masterTasks.stop') })).toBeNull()
    expect(screen.queryByRole('button', { name: t('masterTasks.talk') })).toBeNull()
  })

  it('接了控制回调后按钮出现，点暂停把 runId 与 pause 交回宿主', () => {
    const onControlRun = vi.fn()
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('running')]}
        showStats={false}
        onControlRun={onControlRun}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: t('masterTasks.pause') }))
    expect(onControlRun).toHaveBeenCalledWith('run-1', 'pause')
  })

  it('点展开通过 onLoadSteps 取步骤并画出时间线', async () => {
    const onLoadSteps = vi.fn(async (): Promise<MasterRunStep[]> => [
      {
        id: 'step-1',
        agent: '数据助手',
        status: 'succeeded',
        durationMs: 1000,
      } as MasterRunStep,
    ])
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('succeeded')]}
        showStats={false}
        onLoadSteps={onLoadSteps}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: t('masterTasks.expand') }))
    await waitFor(() => expect(onLoadSteps).toHaveBeenCalledWith('run-1'))
    expect(await screen.findByTestId('master-run-step-timeline')).toBeTruthy()
  })

  it('搜索无结果时就地给出「看全部」，点击清空关键字恢复任务列表', () => {
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('succeeded')]}
        showStats={false}
        searchable
        showAllLabel="看全部"
      />,
    )
    const input = screen.getByPlaceholderText(
      t('masterTasks.searchPlaceholder'),
    ) as HTMLInputElement
    fireEvent.change(input, { target: { value: '不存在的任务' } })
    expect(screen.getByText(t('masterTasks.noMatch'))).toBeTruthy()
    expect(screen.queryByText('整理销售数据并出图')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '看全部' }))
    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(screen.getByText('整理销售数据并出图')).toBeTruthy()
  })

  it('搜索任务时先收起不匹配的「总管派发 · 任务分解」层级卡，清空后恢复', () => {
    const hierarchy: MasterHierarchyView = {
      parent: run('running'),
      children: [],
    }
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('succeeded')]}
        hierarchy={hierarchy}
        showStats={false}
        searchable
        showAllLabel="看全部"
      />,
    )
    expect(screen.getByText(t('masterTasks.hierarchyTitle'))).toBeTruthy()

    const input = screen.getByPlaceholderText(t('masterTasks.searchPlaceholder'))
    fireEvent.change(input, { target: { value: '不存在的任务' } })
    expect(screen.queryByText(t('masterTasks.hierarchyTitle'))).toBeNull()
    expect(screen.getByText(t('masterTasks.noMatch'))).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '看全部' }))
    expect(screen.getByText(t('masterTasks.hierarchyTitle'))).toBeTruthy()
  })

  it('按状态组筛选时收起层级卡，只按筛选口径展示层级内匹配任务', () => {
    const parent = { ...run('succeeded'), goal: '已成功的总管父任务' }
    const child = {
      ...run('running'),
      id: 'run-child',
      parentRunId: parent.id,
      goal: '正在跑的层级子任务',
    }
    const hierarchy: MasterHierarchyView = {
      parent,
      children: [{ run: child, steps: [] }],
    }
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[parent, child]}
        hierarchy={hierarchy}
        statusGroup="active"
        showStats={false}
      />,
    )

    expect(screen.queryByText(t('masterTasks.hierarchyTitle'))).toBeNull()
    expect(screen.getByText('正在跑的层级子任务')).toBeTruthy()
    expect(screen.queryByText('已成功的总管父任务')).toBeNull()
  })

  it('按状态筛选为空时给空态「看全部」按钮，点击清掉筛选', () => {
    const onClearStatusGroup = vi.fn()
    render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('succeeded')]}
        statusGroup="active"
        filteredHint="没有「在跑」的任务"
        showStats={false}
        showAllLabel="看全部"
        onClearStatusGroup={onClearStatusGroup}
      />,
    )

    expect(screen.getByText('没有「在跑」的任务')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '看全部' }))
    expect(onClearStatusGroup).toHaveBeenCalledTimes(1)
  })

  it('点击统计条直接切换状态筛选，再点一次或点总计回到全部', () => {
    const onSelectStatusGroup = vi.fn()
    const succeededRun = { ...run('succeeded'), id: 'run-2' }
    const { rerender } = render(
      <WebMasterTasksPanel
        t={t}
        runs={[run('running'), succeededRun]}
        statusGroup={null}
        showStats
        onSelectStatusGroup={onSelectStatusGroup}
      />,
    )

    const succeededChip = screen.getByRole('button', { name: /已成功/ })
    expect(succeededChip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(succeededChip)
    expect(onSelectStatusGroup).toHaveBeenLastCalledWith('succeeded')

    rerender(
      <WebMasterTasksPanel
        t={t}
        runs={[run('running'), succeededRun]}
        statusGroup="succeeded"
        showStats
        onSelectStatusGroup={onSelectStatusGroup}
      />,
    )
    const activeChip = screen.getByRole('button', { name: /已成功/ })
    expect(activeChip.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(activeChip)
    expect(onSelectStatusGroup).toHaveBeenLastCalledWith(null)

    fireEvent.click(screen.getByRole('button', { name: /共/ }))
    expect(onSelectStatusGroup).toHaveBeenLastCalledWith(null)
  })
})
