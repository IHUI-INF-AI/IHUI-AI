// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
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

vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: vi.fn(),
  refreshMasterRunPulse: vi.fn(),
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: vi.fn(),
  refreshMasterPendingCount: vi.fn(),
}))
vi.mock('@/lib/auth-poll-guard', () => ({ isPollingLoggedIn: () => authState.loggedIn }))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

const authState = vi.hoisted(() => ({ loggedIn: true }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { refreshMasterPendingCount, useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { MasterTodayBoard } from '../MasterTodayBoard'
import { countTodaySchedules } from '@ihui/shared'

function envelopeResponse(payload: unknown): Response {
  const body = JSON.stringify(payload)
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

const noon = new Date()
noon.setHours(12, 0, 0, 0)
const todayIso = noon.toISOString()
const tomorrowIso = new Date(noon.getTime() + 24 * 60 * 60 * 1000).toISOString()

beforeEach(() => {
  authState.loggedIn = true
  vi.mocked(openLoginDialogOnce).mockClear()
  vi.mocked(useMasterRunPulse).mockReturnValue({
    active: 3,
    failed: 4,
    items: [],
    unavailable: false,
    settled: true,
  })
  vi.mocked(useMasterPendingCount).mockReturnValue(2)
  vi.mocked(refreshMasterRunPulse).mockClear()
  vi.mocked(refreshMasterPendingCount).mockClear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('countTodaySchedules', () => {
  it('只算启用中且下次触发落在今天的条目', () => {
    expect(
      countTodaySchedules(
        [
          { enabled: true, nextRunAt: todayIso },
          { enabled: false, nextRunAt: todayIso },
          { enabled: true, nextRunAt: tomorrowIso },
          { enabled: true, nextRunAt: null },
        ],
        noon,
      ),
    ).toBe(1)
  })
})

describe('MasterTodayBoard', () => {
  it('四个真实数字都摆出来：在跑 / 待确认 / 今日定时 / 近24小时失败', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(url)
        return Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: {
              items: [
                { taskId: 's1', enabled: true, nextRunAt: todayIso },
                { taskId: 's2', enabled: false, nextRunAt: todayIso },
                { taskId: 's3', enabled: true, nextRunAt: tomorrowIso },
              ],
            },
          }),
        )
      }),
    )

    render(<MasterTodayBoard />)

    expect(screen.getByText('今日总账')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('1')).toBeTruthy())
    expect(screen.getByText('3')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()
    expect(calls[0]).toBe('/api/master/schedule')
  })

  it('四个总账块都能点进对应工作区', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          envelopeResponse({
            code: 0,
            message: 'ok',
            data: {
              items: [{ taskId: 's1', enabled: true, nextRunAt: todayIso }],
            },
          }),
        ),
      ),
    )

    render(<MasterTodayBoard />)
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /今日定时：1/ }).getAttribute('href')).toBe(
        '/master?view=schedule',
      ),
    )
    expect(screen.getByRole('link', { name: /在跑：3/ }).getAttribute('href')).toBe(
      '/master?view=tasks',
    )
    expect(screen.getByRole('link', { name: /待确认：2/ }).getAttribute('href')).toBe(
      '/master/approvals',
    )
    expect(screen.getByRole('link', { name: /近 24 小时失败：4/ }).getAttribute('href')).toBe(
      '/master?view=tasks',
    )
  })

  it('定时任务取不到时显示「—」，不拿 0 冒充没有定时', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    )

    render(<MasterTodayBoard />)

    await waitFor(() => expect(screen.getByText('—')).toBeTruthy(), { timeout: 5000 })
    expect(screen.queryByText('…')).toBeNull()
  })

  it('点刷新会同时补三路读数：运行账本、待确认、定时任务', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        envelopeResponse({
          code: 0,
          message: 'ok',
          data: { items: [] },
        }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<MasterTodayBoard />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: '刷新今日总账' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(refreshMasterRunPulse).toHaveBeenCalled()
    expect(refreshMasterPendingCount).toHaveBeenCalled()
  })

  it('游客不读接口、不显示刷新键，四格改为登录引导', () => {
    authState.loggedIn = false
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.mocked(useMasterRunPulse).mockReturnValue({
      active: null,
      failed: null,
      items: [],
      unavailable: true,
      settled: true,
      guest: true,
    })
    render(<MasterTodayBoard />)

    expect(screen.getByText('登录后查看在跑、待确认、今日定时与近 24 小时失败。')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '刷新今日总账' })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: '登录后查看在跑' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '登录后查看近 24 小时失败' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '登录后查看待确认' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })
})
