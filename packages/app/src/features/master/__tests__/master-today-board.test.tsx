// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getTokens } from '../../../theme/tokens'
import { MasterTodayBoard } from '../master-today-board'

afterEach(cleanup)

describe('MasterTodayBoard（RN 空态总账）', () => {
  it('四个真实数字照常显示，取不到的显示「—」而不是 0', () => {
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: 2, pending: 1, failed: 0 }}
        todaySchedule={3}
      />,
    )
    expect(screen.getByText('今日总账')).toBeTruthy()
    expect(screen.getByText('在跑')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText('待确认')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
    expect(screen.getByText('今日定时')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
    expect(screen.getByText('近 24 小时失败')).toBeTruthy()
    expect(screen.getByText('0')).toBeTruthy()

    cleanup()
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: null, pending: null, failed: null }}
        todaySchedule={null}
      />,
    )
    expect(screen.queryByText('0')).toBeNull()
    expect(screen.getAllByText('—').length).toBe(4)
  })

  it('传了 onRefresh 才出刷新钮，点一下回调一次', () => {
    const onRefresh = vi.fn()
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: 1, pending: 0, failed: 0 }}
        todaySchedule={2}
        onRefresh={onRefresh}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '刷新今日总账' }))
    expect(onRefresh).toHaveBeenCalledTimes(1)

    cleanup()
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: 1, pending: 0, failed: 0 }}
        todaySchedule={2}
      />,
    )
    expect(screen.queryByRole('button', { name: '刷新今日总账' })).toBeNull()
  })

  it('有待确认且传了回调时，点待确认格一键去审批；为 0 或未传回调时不出现入口', () => {
    const onOpenApprovals = vi.fn()
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: 1, pending: 2, failed: 0 }}
        todaySchedule={0}
        onOpenApprovals={onOpenApprovals}
      />,
    )
    const entry = screen.getByRole('button', { name: '待确认 2 去确认' })
    expect(screen.getByText('去确认')).toBeTruthy()
    fireEvent.click(entry)
    expect(onOpenApprovals).toHaveBeenCalledTimes(1)

    cleanup()
    render(
      <MasterTodayBoard
        tk={getTokens('light')}
        pulse={{ active: 1, pending: 0, failed: 0 }}
        todaySchedule={0}
        onOpenApprovals={onOpenApprovals}
      />,
    )
    expect(screen.queryByText('去确认')).toBeNull()
    expect(screen.queryByRole('button', { name: /待确认 0/ })).toBeNull()
  })
})
