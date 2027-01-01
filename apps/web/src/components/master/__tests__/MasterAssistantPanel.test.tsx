// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

const pathnameState = vi.hoisted(() => ({ value: '/master/approvals' }))
vi.mock('next/navigation', () => ({
  usePathname: () => pathnameState.value,
}))

const chatPanelState = vi.hoisted(() => ({ minimalWelcome: false }))
vi.mock('../MasterChatPanel', () => ({
  MasterChatPanel: (props: { minimalWelcome?: boolean }) => {
    chatPanelState.minimalWelcome = Boolean(props.minimalWelcome)
    return <div data-testid="master-chat-panel-stub" />
  },
}))

// 体检读数走共享轮询源；单测里直接给一份快照，不由测试去碰轮询定时器。
const healthState = vi.hoisted(() => ({ critical: 0 }))
vi.mock('@/hooks/use-master-health', () => ({
  useMasterHealth: () => ({
    windowDays: 7,
    since: '2026-12-11T00:00:00.000Z',
    generatedAt: '2026-12-18T00:00:00.000Z',
    counts: { agents: 3, healthy: 2, watch: 0, critical: healthState.critical, idle: 1 },
    rows: [],
    unavailable: false,
    settled: true,
  }),
}))

import { MasterAssistantPanel } from '../MasterAssistantPanel'

// 待确认 / 在跑角标走全站共享轮询源（侧栏、悬浮窗、驾驶舱同一份），单测里给快照即可。
const pulseState = vi.hoisted(() => ({ pending: 1 as number | null, active: 2 as number | null }))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: () => pulseState.pending,
  refreshMasterPendingCount: vi.fn(),
}))
vi.mock('@/hooks/use-master-run-pulse', () => ({
  useMasterRunPulse: () => ({
    active: pulseState.active,
    failed: 0,
    items: [],
    unavailable: false,
    settled: true,
  }),
  refreshMasterRunPulse: vi.fn(),
}))

beforeEach(() => {
  pathnameState.value = '/master/approvals'
  chatPanelState.minimalWelcome = false
  healthState.critical = 0
  pulseState.pending = 1
  pulseState.active = 2
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/api/master/profile') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body ?? '{}')) as { displayName?: string }
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: { displayName: body.displayName, maxLength: 24, isCustom: true },
          }),
        }
      }
      if (url.includes('/api/master/profile')) {
        return {
          ok: true,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: { displayName: '总管', maxLength: 24, isCustom: false },
          }),
        }
      }
      if (url.includes('/api/agent-registry/runs')) {
        return {
          ok: true,
          json: async () => ({ code: 0, message: 'ok', data: { items: [], total: 2 } }),
        }
      }
      return {
        ok: true,
        json: async () => ({ code: 0, message: 'ok', data: { items: [{ id: 'a1' }] } }),
      }
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterAssistantPanel', () => {
  it('总管就在 AI 面板里:身份卡 + 去工作区的快捷入口', async () => {
    render(<MasterAssistantPanel />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    expect(screen.getByTestId('master-open-artifacts').textContent).toContain('当前对话产物')
    expect(screen.getByTestId('master-open-agents').textContent).toContain('我的智能体')
    expect(screen.getByTestId('master-open-tasks').textContent).toContain('我的任务')
    expect(screen.getByTestId('master-open-approvals').textContent).toContain('待你确认')
    expect(screen.getByTestId('master-open-teams').textContent).toContain('协作团队')
    expect(screen.getByTestId('master-open-approvals').textContent).toContain('1')
    // 正在干活的角标与"待你确认"分开：一个是要我拍板，一个是替我跑着。
    await waitFor(() =>
      expect(screen.getByTestId('master-running-badge').textContent).toContain('2'),
    )
  })

  it('有角标的入口自动顶到最前：待你确认第一、我的任务第二，不被横滑挡住', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() =>
      expect(screen.getByTestId('master-running-badge').textContent).toContain('2'),
    )
    const approvals = screen.getByTestId('master-open-approvals')
    const tasks = screen.getByTestId('master-open-tasks')
    const artifacts = screen.getByTestId('master-open-artifacts')
    const comesBefore = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(comesBefore(approvals, tasks)).toBe(true)
    expect(comesBefore(tasks, artifacts)).toBe(true)
    expect(comesBefore(approvals, artifacts)).toBe(true)
  })

  it('快捷工具条带体检与经营账本入口：有红灯时体检带角标并顶到前面', async () => {
    healthState.critical = 2
    render(<MasterAssistantPanel />)

    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    // 体检与账本就在同一条横滑工具条上，链接直接落到工作区的对应页签。
    expect(screen.getByTestId('master-open-health').getAttribute('href')).toBe(
      '/master?view=health',
    )
    expect(screen.getByTestId('master-open-ledger').getAttribute('href')).toBe(
      '/master?view=ledger',
    )
    expect(screen.getByTestId('master-health-badge').textContent).toBe('2')

    // 有需处置项时，体检与「我的任务」同档自动前移，排在普通入口（当前对话产物）之前。
    const health = screen.getByTestId('master-open-health')
    const artifacts = screen.getByTestId('master-open-artifacts')
    expect(
      Boolean(health.compareDocumentPosition(artifacts) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true)
    // 晋升到常驻区后不在「更多」菜单里重复出现（否则 testid 撞车、同屏两份入口）。
    expect(screen.getAllByTestId('master-open-health')).toHaveLength(1)
  })

  it('角标复用全站共享轮询源：面板自己不再打 approvals / runs 的轮询请求', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    const fetchMock = fetch as unknown as ReturnType<typeof vi.fn>
    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.some((url) => url.includes('/api/agent-registry/approvals'))).toBe(false)
    expect(urls.some((url) => url.includes('/api/agent-registry/runs'))).toBe(false)
  })

  it('更多菜单默认收起，点开分两组，Esc 收起并还焦点', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    const trigger = screen.getByTestId('master-more-links')
    const menu = screen.getByTestId('master-more-menu')
    expect(menu.hidden).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    expect(menu.hidden).toBe(false)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('团队与人手')).toBeTruthy()
    expect(screen.getByText('运营与计划')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(menu.hidden).toBe(true)
    expect(document.activeElement).toBe(trigger)
  })

  it('更多菜单支持上下键循环与 Home/End 跳首尾', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    const trigger = screen.getByTestId('master-more-links')
    fireEvent.click(trigger)
    trigger.focus()
    const menu = screen.getByTestId('master-more-menu')
    const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    expect(items.length).toBeGreaterThan(2)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])
    fireEvent.keyDown(document, { key: 'End' })
    expect(document.activeElement).toBe(items[items.length - 1])
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(document, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[items.length - 1])
    fireEvent.keyDown(document, { key: 'Home' })
    expect(document.activeElement).toBe(items[0])
    // 焦点已 Tab 到菜单外时，方向键不能被菜单截走。
    const outside = screen.getByTestId('master-open-artifacts')
    outside.focus()
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(outside)
  })

  it('扩编 / 变现 / 定时任务也有快捷入口，直接落到工作区对应深链', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())

    expect(screen.getByTestId('master-open-expand').getAttribute('href')).toBe(
      '/master?view=expand',
    )
    expect(screen.getByTestId('master-open-expand').textContent).toContain('扩编')
    expect(screen.getByTestId('master-open-monetize').getAttribute('href')).toBe(
      '/master?view=monetize',
    )
    expect(screen.getByTestId('master-open-monetize').textContent).toContain('变现')
    expect(screen.getByTestId('master-open-schedule').getAttribute('href')).toBe(
      '/master?view=schedule',
    )
    expect(screen.getByTestId('master-open-schedule').textContent).toContain('定时任务')
  })

  it('/master 首屏精简：隐藏快捷入口条，对话面板切到精简欢迎', async () => {
    pathnameState.value = '/master'
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    expect(screen.queryByTestId('master-open-artifacts')).toBeNull()
    expect(screen.queryByTestId('master-more-links')).toBeNull()
    expect(chatPanelState.minimalWelcome).toBe(true)
  })

  it('其他页面保留完整快捷入口，对话面板仍是完整欢迎', async () => {
    pathnameState.value = '/workspace'
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())
    expect(screen.getByTestId('master-open-artifacts')).toBeTruthy()
    expect(chatPanelState.minimalWelcome).toBe(false)
  })

  it('改名成功后,面板里的名字跟着变', async () => {
    render(<MasterAssistantPanel />)
    await waitFor(() => expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    fireEvent.change(screen.getByLabelText('总智能体名字'), { target: { value: '小度' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: '小度' })).toBeTruthy())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
