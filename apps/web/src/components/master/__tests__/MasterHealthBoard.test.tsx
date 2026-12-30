// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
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
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { MasterHealthBoard } from '../MasterHealthBoard'

/** 体检数据源整体替身：这一屏只负责「怎么展示结论」，不该在用例里真发请求。 */
const healthState = {
  rows: [] as Array<Record<string, unknown>>,
  counts: { agents: 0, healthy: 0, watch: 0, critical: 0, idle: 0 },
  windowDays: 7,
  unavailable: false,
  settled: true,
  guest: false,
}

vi.mock('@/hooks/use-master-health', () => ({
  useMasterHealth: () => healthState,
  refreshMasterHealth: vi.fn(),
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'

const enqueue = vi.fn()
const openMaster = vi.fn()
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue }) },
}))
vi.mock('@/components/common/Toaster', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function row(over: Record<string, unknown>) {
  return {
    definitionId: 'def-1',
    displayName: '测试智能体',
    name: 'tester',
    scope: 'registry',
    definitionStatus: 'active',
    total: 10,
    succeeded: 4,
    failed: 6,
    inFlight: 0,
    successRate: 0.4,
    avgDurationMs: 120_000,
    lastRunAt: new Date().toISOString(),
    lastFailedAt: new Date().toISOString(),
    lastErrorCode: null,
    lastErrorMessage: null,
    verdict: 'healthy',
    reason: '一切正常',
    ...over,
  }
}

beforeEach(() => {
  healthState.rows = []
  healthState.counts = { agents: 0, healthy: 0, watch: 0, critical: 0, idle: 0 }
  healthState.unavailable = false
  healthState.settled = true
  healthState.guest = false
  vi.mocked(openLoginDialogOnce).mockClear()
  enqueue.mockClear()
  openMaster.mockClear()
})

// 同一文件里多次 render 若不清理，上一屏的按钮会留在 body 上，
// 「只看需处置」这类同档按钮就会重名，断言全是假的重复。
afterEach(() => cleanup())

describe('MasterHealthBoard', () => {
  it('需处置那一行的失败原文走统一清洗：不留英文布尔、不留内部编号', () => {
    healthState.rows = [
      row({
        verdict: 'critical',
        reason: '最近 10 次里失败 6 次',
        lastErrorMessage: '子智能体没有产出结果：True 0f3c2a9e-1111-2222-3333-444455556666',
      }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 1, idle: 0 }

    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    const text = container.textContent ?? ''
    expect(text).toContain('上游只回了失败标记')
    expect(text).not.toContain('True')
    expect(text).not.toContain('0f3c2a9e')
  })

  it('「未参战」不挂红条，也不许被算成正常', () => {
    healthState.rows = [
      row({ verdict: 'idle', reason: '这个窗口里没有派过活', lastErrorMessage: '老的脏报错' }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 0, idle: 1 }

    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    expect(container.textContent).toContain('不代表它坏了')
    expect(container.textContent).not.toContain('老的脏报错')
  })

  it('读不到数据时说读不到，不把 0 画成结论', () => {
    healthState.unavailable = true
    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    expect(container.textContent).toContain('不是「一切正常」')
    // 四档数字位必须是「—」而不是 0。
    expect(container.textContent).not.toMatch(/\b0\b/)
  })

  it('点一行就把这只递进总管面板，且带上它的结论', async () => {
    healthState.rows = [
      row({ displayName: '调试助手', verdict: 'critical', reason: '最近 10 次里失败 6 次' }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 1, idle: 0 }

    const onClose = vi.fn()
    render(<MasterHealthBoard onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /让总管诊断「调试助手」/ }))

    expect(openMaster).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
    const sent = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(sent).toContain('调试助手')
    expect(sent).toContain('最近 10 次里失败 6 次')
  })

  it('失败红条在点击区外面：读报错不会误触「派给总管」', async () => {
    healthState.rows = [
      row({
        verdict: 'critical',
        reason: '最近 10 次里失败 6 次',
        lastErrorMessage: '模型调用超时（120s）',
      }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 1, idle: 0 }

    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    // 红条是 <p>，按钮里不能嵌块级元素；真嵌了这里会查得到。
    expect(container.querySelector('button p')).toBeNull()

    const notice = screen.getByText(/模型调用超时/)
    fireEvent.click(notice)
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('四档数字块自带筛选：点「需处置」只剩那一档，再点「看全部」恢复', async () => {
    healthState.rows = [
      row({ definitionId: 'a', displayName: '红的', verdict: 'critical', reason: '失败 6 次' }),
      row({ definitionId: 'b', displayName: '绿的', verdict: 'healthy', reason: '一切正常' }),
    ]
    healthState.counts = { agents: 2, healthy: 1, watch: 0, critical: 1, idle: 0 }

    render(<MasterHealthBoard onClose={() => {}} />)
    expect(screen.getByText('红的')).toBeTruthy()
    expect(screen.getByText('绿的')).toBeTruthy()

    const watchFilters = screen.getAllByRole('button', { name: /只看需处置的智能体/ })
    expect(watchFilters.length).toBeGreaterThan(0)
    fireEvent.click(watchFilters[0]!)
    expect(screen.getByText('红的')).toBeTruthy()
    expect(screen.queryByText('绿的')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '看全部' }))
    expect(screen.getByText('绿的')).toBeTruthy()
  })

  it('游客不报「读不到」，改为引导登录查看全员体检', () => {
    healthState.guest = true
    healthState.unavailable = true
    const { container } = render(<MasterHealthBoard onClose={() => {}} />)

    expect(container.textContent).toContain('登录后查看全员体检')
    expect(container.textContent).not.toContain('暂时读不到')
    expect(screen.queryByRole('button', { name: '重新体检' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '登录查看' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })

  it('底部动作条给左下角 AI 悬浮球让出左侧空间，避免第一行文案被盖住', () => {
    render(<MasterHealthBoard onClose={() => {}} />)
    const footer = screen.getByRole('button', { name: /让总管把体检结果讲一遍/ }).parentElement
    expect(footer?.className).toContain('pl-16')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
