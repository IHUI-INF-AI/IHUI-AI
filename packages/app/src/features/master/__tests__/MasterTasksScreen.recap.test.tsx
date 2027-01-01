// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MasterRunView } from '@ihui/shared'

import { MasterTasksScreen } from '../MasterTasksScreen'

const lightScheme: 'light' = 'light'

const TEXTS: Record<string, string> = {
  'masterTasks.title': '我的任务',
  'masterTasks.refresh': '刷新',
  'masterTasks.retry': '原样重试',
  'masterTasks.reassign': '换人重跑',
  'masterTasks.modify': '改要求',
  'masterTasks.modifyPlaceholder': '写清新的要求',
  'masterTasks.modifySubmit': '按新要求重跑',
  'masterTasks.modifyCancel': '取消',
  'masterTasks.recap': '复盘',
  'masterTasks.locale': 'zh',
}

function t(key: string): string {
  return TEXTS[key] ?? key
}

function run(status: string, id = 'run-1'): MasterRunView {
  return {
    id,
    definitionName: '数据助手',
    goal: '整理销售数据并出图',
    status,
    mode: 'single',
    createdAt: '2026-12-22T01:00:00.000Z',
    startedAt: '2026-12-22T01:00:00.000Z',
    endedAt: '2026-12-22T01:02:00.000Z',
    artifactCount: 2,
    errorMessage: null,
  } as MasterRunView
}

afterEach(cleanup)

describe('MasterTasksScreen 复盘入口（RN）', () => {
  it('已结束任务给「复盘」，点了交回宿主 recap', () => {
    const onFollowupRun = vi.fn()
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={lightScheme}
        runs={[run('succeeded')]}
        onFollowupRun={onFollowupRun}
        showStats={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '复盘' }))
    expect(onFollowupRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'run-1' }), 'recap')
  })

  it('在跑的任务不出现「复盘」', () => {
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={lightScheme}
        runs={[run('running')]}
        onFollowupRun={vi.fn()}
        showStats={false}
      />,
    )
    expect(screen.queryByRole('button', { name: '复盘' })).toBeNull()
  })

  it('失败任务保留三条恢复路，同时也能复盘', () => {
    const onFollowupRun = vi.fn()
    render(
      <MasterTasksScreen
        t={t}
        colorScheme={lightScheme}
        runs={[run('failed')]}
        onFollowupRun={onFollowupRun}
        showStats={false}
      />,
    )
    expect(screen.getByRole('button', { name: '原样重试' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '改要求' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '复盘' }))
    expect(onFollowupRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'run-1' }), 'recap')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
