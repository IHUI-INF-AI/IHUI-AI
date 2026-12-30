// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
        node = (node as Record<string, unknown> | undefined)?.[part]
      }
      if (typeof node === 'string') return node
    }
    return key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})
import type { MasterRunView } from '@ihui/shared'

import { popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack, getOverlayStack } from '@ihui/ui-react'
import { RunDetailDialog, SHARED_RUN_DETAIL_OVERLAY_ID } from '../shared-master-tasks-run-detail'

/**
 * 共享任务视图那份「任务详情」弹层的回归锁（2026-12-14）。
 *
 * 锁的是它与「我的任务」那份的口径一致：
 *  1. 按 Esc 能退 —— 此前只有「我的任务」那份能退，从共享任务视图打开的这份按了没反应。
 *  2. 上面还压着一层时，Esc 先给上面那一层，不能一次关两层。
 *  3. 自己退了要把栈位还回去，别留下幽灵层把后面的 Esc 全吞掉。
 */

const spies = vi.hoisted(() => ({ loadRunSteps: vi.fn() }))

vi.mock('../shared-master-tasks-store', () => ({ loadRunSteps: spies.loadRunSteps }))
vi.mock('../master-review-failure-button', () => ({
  MasterReviewFailureButton: () => null,
}))

function makeRun(over: Partial<MasterRunView> = {}): MasterRunView {
  return {
    id: 'run-1',
    definitionName: '代码助手',
    goal: '把登录页的按钮对齐修一下',
    status: 'succeeded',
    mode: 'auto',
    createdAt: '2026-12-14T01:00:00.000Z',
    startedAt: '2026-12-14T01:00:00.000Z',
    endedAt: '2026-12-14T01:01:00.000Z',
    artifactCount: 0,
    errorMessage: null,
    ...over,
  }
}

beforeEach(() => {
  spies.loadRunSteps.mockReset()
  spies.loadRunSteps.mockResolvedValue({ steps: [], error: '' })
  __resetOverlayStack()
})

afterEach(() => {
  cleanup()
  __resetOverlayStack()
})

describe('SharedMasterTasksRunDetail', () => {
  it('按 Esc 关掉详情', async () => {
    const onClose = vi.fn()
    render(<RunDetailDialog run={makeRun()} onClose={onClose} onControl={vi.fn()} />)

    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('上面还压着一层时，Esc 不关自己', async () => {
    const onClose = vi.fn()
    render(<RunDetailDialog run={makeRun()} onClose={onClose} onControl={vi.fn()} />)

    pushOverlay('above-shared-run-detail')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()

    popOverlay('above-shared-run-detail')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('自己退了要把栈位还回去', async () => {
    const view = render(<RunDetailDialog run={makeRun()} onClose={vi.fn()} onControl={vi.fn()} />)
    expect(getOverlayStack()).toContain(SHARED_RUN_DETAIL_OVERLAY_ID)

    view.unmount()
    expect(getOverlayStack()).not.toContain(SHARED_RUN_DETAIL_OVERLAY_ID)
  })

  it('任务详情里的执行模式说人话，不把 single 这类机器值直接印给用户', async () => {
    render(
      <RunDetailDialog run={makeRun({ mode: 'single' })} onClose={vi.fn()} onControl={vi.fn()} />,
    )

    expect(screen.getByText(/单任务/)).toBeTruthy()
    expect(screen.queryByText(/single/)).toBeNull()
  })

  it('操作条固定在弹层底部，小视口下不跟着正文滚出屏幕', async () => {
    render(<RunDetailDialog run={makeRun()} onClose={vi.fn()} onControl={vi.fn()} />)

    const control = screen.getByRole('button', { name: '控制这条任务' })
    expect(control.closest('.overflow-y-auto')).toBeNull()
    expect(control.parentElement?.className).toContain('shrink-0')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
