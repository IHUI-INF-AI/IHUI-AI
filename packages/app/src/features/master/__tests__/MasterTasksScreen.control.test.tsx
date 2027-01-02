// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterTasksScreen } from '../MasterTasksScreen'
import type { MasterRunView } from '@ihui/shared'

const LIGHT_SCHEME = 'light' as const
const DARK_SCHEME = 'dark' as const

const TEXTS: Record<string, string> = {
  'masterTasks.title': '我的任务',
  'masterTasks.refresh': '刷新',
  'masterTasks.pause': '暂停',
  'masterTasks.resume': '继续',
  'masterTasks.stop': '停止',
  'masterTasks.controlFailed': '操作没成功，稍后再试',
  'masterTasks.talk': '补一句话',
  'masterTasks.talkPlaceholder': '补一句话，比如：先别改样式，把接口接上',
  'masterTasks.talkSend': '发出去',
  'masterTasks.talkFailed': '话没带到，稍后再试',
  'masterTasks.retry': '原样重试',
  'masterTasks.reassign': '换人重跑',
  'masterTasks.modify': '改要求',
  'masterTasks.modifyPlaceholder': '写清新的要求',
  'masterTasks.modifySubmit': '按新要求重跑',
  'masterTasks.modifyCancel': '取消',
  'masterTasks.retrying': '正在重试…',
  'masterTasks.retrySuccess': '已重新派出',
  'masterTasks.retryFailed': '重试没成功，稍后再试',
  'masterTasks.reassignPlaceholder': '填接手智能体名称或 ID',
  'masterTasks.reassignSubmit': '换人重跑',
  'masterTasks.reassignCancel': '取消',
  'masterTasks.errorNotRetryable': '这类任务不能原样重试，换个人重跑或改要求再试',
  'masterTasks.hierarchyClear': '清除记录',
  'masterTasks.clearBusy': '正在清除…',
  'masterTasks.locale': 'zh',
}

function t(key: string, values?: Record<string, unknown>): string {
  const text = TEXTS[key] ?? key
  if (!values) return text
  return Object.entries(values).reduce(
    (acc, [name, value]) => acc.replaceAll(`{${name}}`, String(value)),
    text,
  )
}

function run(status: string, id = 'run-1'): MasterRunView {
  return {
    id,
    definitionName: '代码评审',
    goal: '检查登录改动',
    status,
    mode: 'single',
    createdAt: '2026-12-09T01:00:00.000Z',
    startedAt: '2026-12-09T01:00:00.000Z',
    endedAt: null,
    artifactCount: 0,
    errorMessage: null,
  } as MasterRunView
}

afterEach(cleanup)

describe('MasterTasksScreen 急停', () => {
  it('运行中的任务出「暂停 / 停止」，点了走宿主控制面', async () => {
    const onControlRun = vi.fn(async () => undefined)
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('running')]}
        onControlRun={onControlRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '暂停' }))
    expect(onControlRun).toHaveBeenCalledWith('run-1', 'pause')
    // 第一次请求落地前按钮是禁用的，等它结束再点停止；否则会被忙碌态挡住。
    await waitFor(() => expect(onControlRun).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByRole('button', { name: '停止' }))
    expect(onControlRun).toHaveBeenCalledWith('run-1', 'stop')
  })

  it('暂停中的任务给「继续」，不再给「暂停」', () => {
    const onControlRun = vi.fn(async () => undefined)
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={DARK_SCHEME}
        runs={[run('paused')]}
        onControlRun={onControlRun}
        showStats={false}
      />,
    )

    expect(screen.getByRole('button', { name: '继续' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '暂停' })).toBeNull()
  })

  it('宿主不注入控制能力时不出这组按钮，窄屏仍只保留看的本领', () => {
    render(<MasterTasksScreen t={t} colorScheme={LIGHT_SCHEME} runs={[run('running')]} showStats={false} />)

    expect(screen.queryByRole('button', { name: '暂停' })).toBeNull()
    expect(screen.queryByRole('button', { name: '停止' })).toBeNull()
  })

  it('控制面拒绝时把失败说在卡片上，不静默吞掉', async () => {
    const onControlRun = vi.fn(async () => {
      throw new Error('403')
    })
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('running')]}
        onControlRun={onControlRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    expect(await screen.findByText('操作没成功，稍后再试')).toBeTruthy()
  })

  it('运行中的任务能补一句话，发出去后收起输入框（与 Web 同一条 talk 控制面）', async () => {
    const onTalkRun = vi.fn(async () => undefined)
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('running')]}
        onControlRun={vi.fn(async () => undefined)}
        onTalkRun={onTalkRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '补一句话' }))
    const input = screen.getByPlaceholderText('补一句话，比如：先别改样式，把接口接上')
    fireEvent.change(input, { target: { value: ' 先别改样式，把接口接上 ' } })
    fireEvent.click(screen.getByRole('button', { name: '发出去' }))

    await waitFor(() =>
      expect(onTalkRun).toHaveBeenCalledWith('run-1', '先别改样式，把接口接上'),
    )
    await waitFor(() =>
      expect(screen.queryByPlaceholderText('补一句话，比如：先别改样式，把接口接上')).toBeNull(),
    )
  })

  it('补话被拒绝时在卡片上说清楚，输入内容留着让人重发', async () => {
    const onTalkRun = vi.fn(async () => {
      throw new Error('403')
    })
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('running')]}
        onControlRun={vi.fn(async () => undefined)}
        onTalkRun={onTalkRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '补一句话' }))
    const input = screen.getByPlaceholderText('补一句话，比如：先别改样式，把接口接上')
    fireEvent.change(input, { target: { value: '先停一下' } })
    fireEvent.click(screen.getByRole('button', { name: '发出去' }))

    expect(await screen.findByText('话没带到，稍后再试')).toBeTruthy()
    expect(screen.getByPlaceholderText('补一句话，比如：先别改样式，把接口接上')).toBeTruthy()
  })

  it('失败任务给「原样重试 / 换人重跑 / 改要求」，改要求会展开输入框并把新要求交回宿主', () => {
    const onFollowupRun = vi.fn()
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('failed')]}
        onFollowupRun={onFollowupRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '原样重试' }))
    expect(onFollowupRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'run-1' }), 'retry')
    fireEvent.click(screen.getByRole('button', { name: '换人重跑' }))
    expect(onFollowupRun).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'run-1' }), 'reassign')
    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const input = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(input.value).toBe('检查登录改动')
    fireEvent.change(input, { target: { value: '只检查登录接口的鉴权分支' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    expect(onFollowupRun).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'run-1' }),
      'modify',
      '只检查登录接口的鉴权分支',
    )
  })

  it('宿主注入 onRetryRun 后，原样重试与换人重跑直接走控制面，改要求仍交回宿主', async () => {
    const onRetryRun = vi.fn(async () => undefined)
    const onRetried = vi.fn()
    const onFollowupRun = vi.fn()
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('failed')]}
        onRetryRun={onRetryRun}
        onRetried={onRetried}
        onFollowupRun={onFollowupRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '原样重试' }))
    await waitFor(() => expect(onRetryRun).toHaveBeenCalledWith('run-1', undefined))
    await waitFor(() => expect(onRetried).toHaveBeenCalled())
    expect(screen.getByText('已重新派出')).toBeTruthy()
    expect(onFollowupRun).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '换人重跑' }))
    const input = screen.getByPlaceholderText('填接手智能体名称或 ID') as HTMLInputElement
    fireEvent.change(input, { target: { value: ' 分析员 ' } })
    fireEvent.click(screen.getByTestId('master-task-recovery-run-1-reassign-submit'))
    await waitFor(() => expect(onRetryRun).toHaveBeenLastCalledWith('run-1', '分析员'))
    expect(onFollowupRun).not.toHaveBeenCalled()
  })

  it('控制面拒绝原样重试时把错误码翻成人话，不显示原始错误', async () => {
    const onRetryRun = vi.fn(async () => {
      throw new Error('AGENT_RUN_NOT_RETRYABLE: run-1')
    })
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('failed')]}
        onRetryRun={onRetryRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '原样重试' }))
    expect(await screen.findByText('这类任务不能原样重试，换个人重跑或改要求再试')).toBeTruthy()
  })

  it('宿主没接恢复入口时不画三选一，失败卡保持只读', () => {
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[run('failed')]}
        showStats={false}
      />,
    )

    expect(screen.queryByRole('button', { name: '原样重试' })).toBeNull()
    expect(screen.queryByRole('button', { name: '换人重跑' })).toBeNull()
    expect(screen.queryByRole('button', { name: '改要求' })).toBeNull()
  })

  it('派发层级跑完后才由宿主放口子给「清除记录」，点了交回宿主并进入清除中', () => {
    const onClearHierarchy = vi.fn()
    const parent = run('succeeded', 'parent-1')
    const child = { ...run('failed', 'child-1'), parentRunId: 'parent-1' }
    const hierarchy = { parent, children: [{ run: child, steps: [] }] }
    const { rerender } = render(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[parent, child]}
        hierarchy={hierarchy}
        showStats={false}
      />,
    )
    expect(screen.queryByRole('button', { name: '清除记录' })).toBeNull()

    rerender(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[parent, child]}
        hierarchy={hierarchy}
        onClearHierarchy={onClearHierarchy}
        showStats={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '清除记录' }))
    expect(onClearHierarchy).toHaveBeenCalledTimes(1)

    rerender(
      <MasterTasksScreen
        t={t}
        colorScheme={LIGHT_SCHEME}
        runs={[parent, child]}
        hierarchy={hierarchy}
        onClearHierarchy={onClearHierarchy}
        clearBusy
        showStats={false}
      />,
    )
    const busy = screen.getByRole('button', { name: '正在清除…' })
    expect(busy.getAttribute('aria-disabled') !== null || busy.hasAttribute('disabled')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
