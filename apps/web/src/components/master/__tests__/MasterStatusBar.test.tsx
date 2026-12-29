// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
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

import { MasterStatusBar } from '../MasterStatusBar'

const state = vi.hoisted(() => ({
  pulse: {
    active: null as number | null,
    failed: null as number | null,
    items: [],
    unavailable: true,
  },
  pending: null as number | null,
}))

vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: () => state.pulse,
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: () => state.pending,
}))

function renderBar() {
  return render(
    <TooltipProvider>
      <MasterStatusBar />
    </TooltipProvider>,
  )
}

beforeEach(() => {
  state.pulse = { active: null, failed: null, items: [], unavailable: true }
  state.pending = null
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterStatusBar', () => {
  it('在跑、待确认、24h 失败分别给出计数', () => {
    state.pulse = { active: 2, failed: 1, items: [], unavailable: false }
    state.pending = 2

    renderBar()

    expect(screen.getByLabelText(/2 个任务在跑/)).toBeTruthy()
    expect(screen.getByLabelText(/2 条申请等你确认/)).toBeTruthy()
    expect(screen.getByLabelText(/1 个任务没跑成/)).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
  })

  it('三项全为 0 时只显示空闲，不堆三个 0', () => {
    state.pulse = { active: 0, failed: 0, items: [], unavailable: false }
    state.pending = 0

    renderBar()

    expect(screen.getByText('空闲')).toBeTruthy()
    expect(screen.queryByText('0')).toBeNull()
  })

  it('任一维度取不到时显示未同步，不把 0 冒充成一切正常', () => {
    state.pulse = { active: 0, failed: 0, items: [], unavailable: false }
    state.pending = null

    renderBar()

    expect(screen.getByText('未同步')).toBeTruthy()
    expect(screen.queryByText('空闲')).toBeNull()
  })

  it('首屏读取中显示同步中，只有真的失败才说未同步', () => {
    state.pulse = Object.assign(
      { active: null, failed: null, items: [], unavailable: true },
      { settled: false },
    )
    state.pending = null

    renderBar()

    expect(screen.getByText('同步中')).toBeTruthy()
    expect(screen.queryByText('未同步')).toBeNull()
  })

  it('只读共享快照，不自己再发一份运行请求（页头与右栏必须同一个数）', () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    state.pulse = { active: 3, failed: 0, items: [], unavailable: false }
    state.pending = 0

    renderBar()

    expect(screen.getByLabelText(/3 个任务在跑/)).toBeTruthy()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
