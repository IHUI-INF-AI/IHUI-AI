// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
//
// 更新胶囊的渲染锁（2026-11-24，2026-12-01 增加“一会再说”）：
//   ① ready=true 才出现；没有 ready 时一个像素都不许有；
//   ② 动作是“立即重启” + “一会再说”，没有关闭/倒计时；
//   ③ 点“一会再说”后卡片收起，左侧侧边栏底部用户行内出现重启胶囊（与 RN 统一），点击可重启；
//   ④ 服务端回退态用回退文案，但仍然是同一个交棒按钮。

import { act, afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const hoisted = vi.hoisted(() => ({
  restart: vi.fn(),
  dismiss: vi.fn(),
  notice: null as null | { from: string; to: string; at: number; reason: string },
  status: {
    supported: true,
    current: '0.1.93',
    kind: 'update' as 'update' | 'rollback',
    available: '0.1.94',
    ready: true,
    mandatory: false,
    requiresBootstrap: false,
    notes: null as string | null,
    size: 0,
    reason: 'staged',
  },
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, string>) =>
    params ? `${key}(${Object.values(params).join(',')})` : key,
}))

vi.mock('@/hooks/use-update-ready', () => ({
  useUpdateReady: () => ({
    status: hoisted.status,
    restarting: false,
    restart: hoisted.restart,
    prepareRollback: vi.fn(),
    rollbackNotice: hoisted.notice,
    dismissRollbackNotice: hoisted.dismiss,
  }),
}))

import { hideUpdateMini } from '@ihui/shared/stores/update-mini-store'
import { UpdatePrompt } from '../UpdatePrompt'
import { UpdateReadyMini } from '../UpdateReadyMini'

afterEach(() => {
  cleanup()
  hideUpdateMini()
  hoisted.restart.mockReset()
  hoisted.dismiss.mockReset()
  hoisted.notice = null
  hoisted.status = {
    ...hoisted.status,
    kind: 'update',
    ready: true,
    mandatory: false,
    requiresBootstrap: false,
    notes: null,
    size: 0,
  }
})

describe('UpdatePrompt：常驻胶囊', () => {
  it('ready=false 不渲染任何东西', () => {
    hoisted.status = { ...hoisted.status, ready: false }
    const { container } = render(<UpdatePrompt />)
    expect(container.innerHTML).toBe('')
  })

  it('就绪后有立即重启和“一会再说”，没有关闭钮', () => {
    render(<UpdatePrompt />)
    expect(screen.getByTestId('update-ready-pill')).toBeTruthy()
    expect(screen.getByText('readyTitle')).toBeTruthy()
    expect(screen.getByText('readyBody(0.1.94)')).toBeTruthy()
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'later' })).toBeTruthy()
    const button = screen.getByRole('button', { name: 'readyRestart' })
    expect(button.textContent).toBe('readyRestart')
    fireEvent.click(button)
    expect(hoisted.restart).toHaveBeenCalledTimes(1)
  })

  it('就绪卡展示包体与更新说明，两个动作在底部一行', () => {
    hoisted.status = {
      ...hoisted.status,
      size: 6_363_750,
      notes: '优化启动速度与消息推送稳定性',
    }
    render(<UpdatePrompt />)
    expect(screen.getByText('packageSize(6.1 MB)')).toBeTruthy()
    expect(screen.getByText('优化启动速度与消息推送稳定性')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'readyRestart' }).textContent).toBe('readyRestart')
  })

  it('点“一会再说”后卡片收起，左侧侧边栏底部用户行内出现重启胶囊，点击可重启', () => {
    const { rerender } = render(
      <>
        <UpdatePrompt />
        <UpdateReadyMini />
      </>,
    )
    expect(screen.queryByTestId('update-ready-mini')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'later' }))
    expect(screen.queryByTestId('update-ready-pill')).toBeNull()
    const mini = screen.getByTestId('update-ready-mini')
    expect(mini.className).toContain('update-mini-restart')
    expect(mini.className).toContain('items-center')
    expect(mini.className).toContain('justify-center')
    expect(mini.textContent).toBe('readyRestart')
    expect(mini.getAttribute('aria-label')).toBe('readyRestart')
    fireEvent.click(mini)
    expect(hoisted.restart).toHaveBeenCalledTimes(1)
    // 新版本就绪时重新提醒并收起小钮，不会因为上一版点了“一会再说”而永久静默。
    hoisted.status = { ...hoisted.status, available: '0.1.95' }
    rerender(
      <>
        <UpdatePrompt />
        <UpdateReadyMini />
      </>,
    )
    expect(screen.queryByTestId('update-ready-mini')).toBeNull()
    expect(screen.getByTestId('update-ready-pill')).toBeTruthy()
    expect(screen.getByText('readyBody(0.1.95)')).toBeTruthy()
  })

  it('点“一会再说”后先展示文字，3 秒后自动收回为只显示图标，仍可点击重启', () => {
    vi.useFakeTimers()
    try {
      render(
        <>
          <UpdatePrompt />
          <UpdateReadyMini />
        </>,
      )
      fireEvent.click(screen.getByRole('button', { name: 'later' }))
      const expanded = screen.getByTestId('update-ready-mini')
      expect(expanded.textContent).toBe('readyRestart')
      expect(expanded.getAttribute('data-compact')).toBeNull()

      act(() => {
        vi.advanceTimersByTime(2999)
      })
      expect(screen.getByTestId('update-ready-mini').textContent).toBe('readyRestart')

      act(() => {
        vi.advanceTimersByTime(1)
      })
      const compact = screen.getByTestId('update-ready-mini')
      expect(compact.textContent).toBe('')
      expect(compact.getAttribute('data-compact')).toBe('true')
      expect(compact.style.width).toBe('28px')
      expect(compact.style.height).toBe('28px')
      expect(compact.getAttribute('aria-label')).toBe('readyRestart')
      fireEvent.click(compact)
      expect(hoisted.restart).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('强制更新不给“一会再说”，只留立即重启', () => {
    hoisted.status = { ...hoisted.status, mandatory: true }
    render(<UpdatePrompt />)
    expect(screen.getByRole('button', { name: 'readyRestart' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'later' })).toBeNull()
  })

  it('回退态用回退文案，仍是同一个交棒按钮', () => {
    hoisted.status = { ...hoisted.status, kind: 'rollback', available: '0.1.93' }
    render(<UpdatePrompt />)
    expect(screen.getByText('readyRollbackTitle')).toBeTruthy()
    expect(screen.getByText('readyRollbackBody(0.1.93)')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'rollbackNow' }).textContent).toBe('rollbackNow')
  })

  it('启动器太旧时出可操作的引导胶囊，不假装能 zip 自举', () => {
    hoisted.status = {
      ...hoisted.status,
      ready: false,
      requiresBootstrap: true,
      available: '0.1.94',
    }
    render(<UpdatePrompt />)
    expect(screen.getByTestId('update-bootstrap-pill')).toBeTruthy()
    expect(screen.getByText('bootstrapTitle')).toBeTruthy()
    expect(screen.getByRole('button').textContent).toBe('bootstrapAction')
  })

  it('ready 与回退通知同时存在时，先显示回退通知而不是新版胶囊', () => {
    hoisted.notice = { from: '0.1.94', to: '0.1.93', at: 1, reason: 'boot-failed' }
    render(<UpdatePrompt />)
    expect(screen.getByTestId('update-rollback-notice')).toBeTruthy()
    expect(screen.queryByTestId('update-ready-pill')).toBeNull()
  })
  it('自动回滚通知只出现一次，点“知道了”后消失', () => {
    hoisted.status = { ...hoisted.status, ready: false }
    hoisted.notice = { from: '0.1.94', to: '0.1.93', at: 1, reason: 'boot-failed' }
    render(<UpdatePrompt />)
    expect(screen.getByTestId('update-rollback-notice')).toBeTruthy()
    expect(screen.getByText('rollbackNoticeBody(0.1.94,0.1.93)')).toBeTruthy()
    fireEvent.click(screen.getByRole('button'))
    expect(hoisted.dismiss).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
