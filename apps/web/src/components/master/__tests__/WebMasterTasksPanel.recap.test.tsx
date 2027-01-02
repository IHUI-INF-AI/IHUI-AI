// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  return {
    useTranslations:
      (ns = '') =>
      (key: string) =>
        lookup(ns, key),
  }
})

import type { MasterRunView } from '@ihui/shared'

import { WebMasterTasksPanel } from '../WebMasterTasksPanel'
import { createMasterTasksT } from '../shared-master-tasks-texts'

const t = createMasterTasksT('zh-CN')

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

describe('WebMasterTasksPanel 复盘入口', () => {
  it('已结束任务给「复盘」，点了把 recap 交回宿主', () => {
    const onFollowupRun = vi.fn()
    render(
      <WebMasterTasksPanel
        t={t}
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
      <WebMasterTasksPanel
        t={t}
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
      <WebMasterTasksPanel
        t={t}
        runs={[run('failed')]}
        onFollowupRun={onFollowupRun}
        showStats={false}
      />,
    )
    expect(screen.getByRole('button', { name: '原样重试' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '换人重跑' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '改要求' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const input = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(input.value).toBe('整理销售数据并出图')
    fireEvent.change(input, { target: { value: '只整理华东区数据并出一张图' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    expect(onFollowupRun).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'run-1' }),
      'modify',
      '只整理华东区数据并出一张图',
    )
    fireEvent.click(screen.getByRole('button', { name: '复盘' }))
    expect(onFollowupRun).toHaveBeenCalledWith(expect.objectContaining({ id: 'run-1' }), 'recap')
  })

  it('宿主没接跟进入口时不出「复盘」按钮', () => {
    render(<WebMasterTasksPanel t={t} runs={[run('succeeded')]} showStats={false} />)
    expect(screen.queryByRole('button', { name: '复盘' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
