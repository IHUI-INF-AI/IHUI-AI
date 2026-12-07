// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterStatusBar } from '../MasterStatusBar'

function jsonResponse(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 0, message: 'ok', data }),
  } as Response
}

function renderBar(onNavigate?: (view: 'tasks' | 'approvals') => void) {
  return render(
    <TooltipProvider>
      <MasterStatusBar onNavigate={onNavigate} />
    </TooltipProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterStatusBar', () => {
  it('在跑、待确认、24h 失败分别给出计数', async () => {
    const now = new Date().toISOString()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 2 }))
        return Promise.resolve(
          jsonResponse({
            items: [
              { id: 'r1', status: 'running', createdAt: now },
              { id: 'r2', status: 'queued', createdAt: now },
              { id: 'r3', status: 'failed', createdAt: now },
              { id: 'r4', status: 'succeeded', createdAt: now },
            ],
          }),
        )
      }),
    )

    renderBar()

    await waitFor(() => expect(screen.getByLabelText(/2 个任务在跑/)).toBeTruthy())
    expect(screen.getByLabelText(/2 条申请等你确认/)).toBeTruthy()
    expect(screen.getByLabelText(/1 个任务没跑成/)).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
    // 每个计数都能点回对应工作区，不让用户看到数字却无处可去。
    expect(
      screen
        .getByLabelText(/2 个任务在跑/)
        .closest('a')
        ?.getAttribute('href'),
    ).toBe('/master/tasks')
    expect(
      screen
        .getByLabelText(/2 条申请等你确认/)
        .closest('a')
        ?.getAttribute('href'),
    ).toBe('/master/approvals')
  })

  it('AI 面板里点计数走抽屉，不整页跳走', async () => {
    const now = new Date().toISOString()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 2 }))
        return Promise.resolve(
          jsonResponse({
            items: [{ id: 'r1', status: 'running', createdAt: now }],
          }),
        )
      }),
    )
    const onNavigate = vi.fn()
    renderBar(onNavigate)

    await waitFor(() => expect(screen.getByLabelText(/1 个任务在跑/)).toBeTruthy())
    fireEvent.click(screen.getByLabelText(/1 个任务在跑/))
    fireEvent.click(screen.getByLabelText(/2 条申请等你确认/))

    expect(onNavigate.mock.calls).toEqual([['tasks'], ['approvals']])
    // 抽屉模式下不渲染链接，避免整页跳转。
    expect(screen.getByLabelText(/1 个任务在跑/).closest('a')).toBeNull()
  })

  it('三项全为 0 时只显示空闲，不堆三个 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(jsonResponse(url.includes('/approvals') ? { total: 0 } : { items: [] })),
      ),
    )

    renderBar()

    await waitFor(() => expect(screen.getByText('空闲')).toBeTruthy())
    expect(screen.queryByText('0')).toBeNull()
  })

  it('接口取不到时显示未同步，不把 0 冒充成一切正常', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 503, json: async () => ({}) } as Response)),
    )

    renderBar()

    await waitFor(() => expect(screen.getByText('未同步')).toBeTruthy())
    expect(screen.queryByText('空闲')).toBeNull()
  })

  it('24 小时之外的失败不计入', async () => {
    const old = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
        return Promise.resolve(
          jsonResponse({
            items: [{ id: 'r-old', status: 'failed', createdAt: old }],
          }),
        )
      }),
    )

    renderBar()

    await waitFor(() => expect(screen.getByText('空闲')).toBeTruthy())
    expect(screen.queryByLabelText(/个任务没跑成/)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
