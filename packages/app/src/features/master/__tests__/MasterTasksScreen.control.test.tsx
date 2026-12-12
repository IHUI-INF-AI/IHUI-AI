// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 测试显式固定的主题档案(非生产写死):本套用例只对照该档案下的渲染。 */
const TEST_THEME_LIGHT = 'light' as const
const TEST_THEME_DARK = 'dark' as const

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterTasksScreen } from '../MasterTasksScreen'
import type { MasterRunView } from '@ihui/shared'

const TEXTS: Record<string, string> = {
  'masterTasks.title': '我的任务',
  'masterTasks.refresh': '刷新',
  'masterTasks.pause': '暂停',
  'masterTasks.resume': '继续',
  'masterTasks.stop': '停止',
  'masterTasks.controlFailed': '操作没成功，稍后再试',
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
        colorScheme={TEST_THEME_LIGHT}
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
        colorScheme={TEST_THEME_DARK}
        runs={[run('paused')]}
        onControlRun={onControlRun}
        showStats={false}
      />,
    )

    expect(screen.getByRole('button', { name: '继续' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '暂停' })).toBeNull()
  })

  it('宿主不注入控制能力时不出这组按钮，窄屏仍只保留看的本领', () => {
    render(<MasterTasksScreen t={t} colorScheme={TEST_THEME_LIGHT} runs={[run('running')]} showStats={false} />)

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
        colorScheme={TEST_THEME_LIGHT}
        runs={[run('running')]}
        onControlRun={onControlRun}
        showStats={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    expect(await screen.findByText('操作没成功，稍后再试')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
