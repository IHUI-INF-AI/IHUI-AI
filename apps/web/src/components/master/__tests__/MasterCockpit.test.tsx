// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import zhCN from '@ihui/i18n/messages/web/zh-CN.json'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const merged = {
    ...zh,
    master: {
      ...((zh as Record<string, unknown>).master as Record<string, unknown> | undefined),
      ...sharedZh.master,
    },
  }
  const lookup = (ns: string, key: string) => {
    let node: unknown = merged
    for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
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

// MasterCockpit 用 useRouter/usePathname 做「进页归位」与「打开工作台 / 审批」跳转;
// 单测里没有 App Router 上下文,不 mock 会抛 invariant expected app router to be mounted。
const { routerPushMock, routerReplaceMock, personaGuestState, openLoginMock } = vi.hoisted(() => ({
  routerPushMock: vi.fn(),
  routerReplaceMock: vi.fn(),
  personaGuestState: { guest: false },
  openLoginMock: vi.fn(() => true),
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: openLoginMock }))
vi.mock('next/navigation', () => ({
  usePathname: () => '/master',
  useRouter: () => ({
    push: routerPushMock,
    replace: routerReplaceMock,
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
}))

vi.mock('../MasterCreatedAgentsPanel', () => ({
  MasterCreatedAgentsPanel: () => <div data-testid="master-agents">智能体库</div>,
}))
vi.mock('../MasterPulseRail', () => ({
  MasterPulseRail: (props: {
    onOpenHealth?: () => void
    onOpenLedger?: () => void
    onOpenExpand?: () => void
    onOpenMonetize?: () => void
  }) => (
    <div data-testid="master-pulse">
      动态栏
      <button type="button" onClick={() => props.onOpenHealth?.()}>
        动态栏体检
      </button>
      <button type="button" onClick={() => props.onOpenLedger?.()}>
        动态栏账本
      </button>
      <button type="button" onClick={() => props.onOpenExpand?.()}>
        动态栏扩编
      </button>
      <button type="button" onClick={() => props.onOpenMonetize?.()}>
        动态栏变现
      </button>
    </div>
  ),
}))
vi.mock('../MasterStatusBar', () => ({
  MasterStatusBar: () => <div data-testid="master-status">状态条</div>,
}))
vi.mock('../MasterRegistryConsole', () => ({
  MasterRegistryConsole: ({
    initialView,
    onViewChange,
  }: {
    initialView?: string
    onViewChange?: (view: string) => void
  }) => (
    <div data-testid="master-workspace" data-view={initialView ?? 'registry'}>
      工作区面板
      <button type="button" onClick={() => onViewChange?.('ledger')}>
        工作区切到经营账本
      </button>
    </div>
  ),
}))
vi.mock('@/hooks/use-master-persona', () => ({
  useMasterPersona: () => ({
    persona: { style: null, proactivity: null, preferredName: null },
    loaded: true,
    guest: personaGuestState.guest,
    save: vi.fn(),
  }),
}))
vi.mock('../MasterPersonaSettings', () => ({
  MasterPersonaSettings: () => <div data-testid="master-persona-form">偏好表单</div>,
}))
vi.mock('../MasterScheduleDialog', () => ({
  MasterScheduleDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div data-testid="master-schedule-dialog" role="dialog" aria-label="待办">
        <button type="button" onClick={onClose}>
          关闭待办
        </button>
      </div>
    ) : null,
}))
vi.mock('../MasterProjectDialog', () => ({
  MasterProjectDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div data-testid="master-project-dialog" role="dialog" aria-label="项目档案">
        <button type="button" onClick={onClose}>
          关闭项目档案
        </button>
      </div>
    ) : null,
}))
vi.mock('../MasterOperationLogDialog', () => ({
  MasterOperationLogDialog: ({ open, onClose }: { open: boolean; onClose: () => void }) =>
    open ? (
      <div data-testid="master-operation-log-dialog" role="dialog" aria-label="操作记录">
        <button type="button" onClick={onClose}>
          关闭操作记录
        </button>
      </div>
    ) : null,
}))
vi.mock('@/hooks/use-master-pending-count', () => ({
  useMasterPendingCount: () => 2,
  useMasterPendingQueue: () => ({
    total: 2,
    items: [],
    counts: { registry: 2, master: 0, runtime: 0 },
  }),
  refreshMasterPendingCount: vi.fn(),
}))

vi.mock('next/dynamic', async () => {
  const modules: Record<string, unknown> = {
    MasterCockpitWorkspace: (await import('../master-cockpit-workspace')).MasterCockpitWorkspace,
    MasterScheduleDialog: (await import('../MasterScheduleDialog')).MasterScheduleDialog,
    MasterMemoryDialog: (await import('../master-cockpit-dialogs')).MasterMemoryDialog,
    MasterPersonaDialog: (await import('../master-cockpit-dialogs')).MasterPersonaDialog,
    MasterProjectDialog: (await import('../MasterProjectDialog')).MasterProjectDialog,
    MasterOperationLogDialog: (await import('../MasterOperationLogDialog'))
      .MasterOperationLogDialog,
    MasterCreatedAgentsPanel: (await import('../MasterCreatedAgentsPanel'))
      .MasterCreatedAgentsPanel,
    MasterPulseRail: (await import('../MasterPulseRail')).MasterPulseRail,
    MasterQuickAsk: (await import('../MasterQuickAsk')).MasterQuickAsk,
  }
  return {
    // 单测没有 Next 的懒加载运行时：按动态导入目标组件名直接返回已加载组件，
    // 否则所有断言都会撞上尚未 resolve 的 loading 占位。
    default: (loader: () => Promise<unknown>) => {
      const name = loader.toString().match(/m\.(\w+)/)?.[1]
      return (name && modules[name]) || (() => null)
    },
  }
})

import { useAiPanelStore } from '@/stores/ai-panel'
import { pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack } from '@ihui/ui-react'
import { resetPendingAiPrompt, takePendingAiPrompt } from '@/lib/ai-handoff-pending'
import { MasterCockpit } from '../MasterCockpit'
import {
  MASTER_FIRST_RUN_GUIDE_PROMPT_KEY,
  MASTER_FIRST_RUN_GUIDE_STORAGE_KEY,
} from '../MasterFirstRunGuide'

// 断言仍读真实 zh-CN 词条；导入只发生在测试文件，不影响客户端包体。
const MASTER_FIRST_RUN_GUIDE_PROMPT = zhCN.masterCockpit[MASTER_FIRST_RUN_GUIDE_PROMPT_KEY]

afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

/** 面板形态档由视口宽推导（ai-panel-bucket）：这里直接改 innerWidth 模拟档位。 */
function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true })
}

/** 2026-12-19 顶栏减负后：记忆 / 偏好 / 工作台收进「更多」菜单，先点开再选。 */
function openMoreMenu() {
  fireEvent.click(screen.getByRole('button', { name: '更多操作' }))
}

beforeEach(() => {
  // 每个用例从「面板不在总管形态」起步：进页 effect 会把它切过去，断言才说明问题。
  useAiPanelStore.setState({ masterMode: false, open: false, floatMode: false })
  // 默认按停靠档（桌面工作面）跑；手机档另有专门用例。
  setViewportWidth(1440)
  __resetOverlayStack()
  window.localStorage.clear()
  vi.spyOn(Date.prototype, 'getHours').mockReturnValue(9)
})

describe('MasterCockpit', () => {
  it('默认首屏只留三块（今日待你拍板 / 一句话派活 / 三条开口示例），不再直接铺智能体库与动态栏', () => {
    render(<MasterCockpit />)

    expect(screen.queryByTestId('master-chat')).toBeNull()
    expect(screen.getByTestId('master-cockpit-home')).toBeTruthy()
    expect(screen.getByTestId('master-home-pending')).toBeTruthy()
    expect(screen.getByTestId('master-home-pending-count').textContent).toBe('2')
    expect(screen.getByTestId('master-home-ask')).toBeTruthy()
    expect(screen.getByTestId('master-home-starters')).toBeTruthy()
    expect(screen.getAllByTestId('master-home-starter')).toHaveLength(3)
    expect(screen.queryByTestId('master-agents')).toBeNull()
    expect(screen.queryByTestId('master-pulse')).toBeNull()
    expect(screen.getByText('AI 总管')).toBeTruthy()
  })

  it('首屏「待你拍板」待确认大于 0 时一键去 /master/approvals', () => {
    render(<MasterCockpit />)
    const action = screen.getByTestId('master-home-pending-action')
    expect(action.getAttribute('href')).toBe('/master/approvals')
    expect(action.textContent).toContain('去确认')
  })

  it('首屏三条开口示例按角色与时段给场景化提示，点一下直接交给总管', async () => {
    const { useMasterFollowupStore } = await import('@/stores/master-followup')
    useMasterFollowupStore.setState({ pending: null })
    render(<MasterCockpit />)
    const starters = screen.getAllByTestId('master-home-starter')
    expect(starters.map((el) => el.textContent)).toEqual(['查报错', '查改动', '排今天'])
    fireEvent.click(starters[0]!)
    expect(useMasterFollowupStore.getState().pending).toBe(
      '让代码助手查一下最近的构建和测试哪里在报错，先挑最影响交付的修',
    )
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    useMasterFollowupStore.setState({ pending: null })
  })

  it('首屏开口示例可按角色切换，前两条跟着角色换、第三条保留当前时段且不误发', async () => {
    const { useMasterFollowupStore } = await import('@/stores/master-followup')
    useMasterFollowupStore.setState({ pending: null })
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-starter-role-operations'))
    expect(screen.getAllByTestId('master-home-starter').map((el) => el.textContent)).toEqual([
      '看投放',
      '排内容',
      '排今天',
    ])
    expect(window.localStorage.getItem('master:starter-role')).toBe('operations')
    expect(useMasterFollowupStore.getState().pending).toBeNull()
  })

  it('从首屏二级入口进「智能体库」，页头「总览」能回三块首屏', () => {
    render(<MasterCockpit />)
    expect(screen.getByTestId('master-cockpit-home')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '智能体库' }))
    expect(screen.queryByTestId('master-cockpit-home')).toBeNull()
    expect(screen.getByTestId('master-agents')).toBeTruthy()
    fireEvent.click(screen.getByTestId('master-cockpit-home-tab'))
    expect(screen.getByTestId('master-cockpit-home')).toBeTruthy()
  })

  it('首屏「全部入口」折叠里保留 9 个深链视图（含项目档案）', () => {
    render(<MasterCockpit />)
    const links = screen.getByTestId('master-home-all-entries').querySelectorAll('a')
    const hrefs = Array.from(links).map((a) => a.getAttribute('href'))
    for (const expected of [
      '/master?view=artifacts',
      '/master?view=tasks',
      '/master?view=collab',
      '/master?view=health',
      '/master?view=schedule',
      '/master?view=ledger',
      '/master?view=expand',
      '/master?view=monetize',
      '/master?view=project',
    ]) {
      expect(hrefs).toContain(expected)
    }
  })

  it('游客在首屏看到登录提示，不把取不到的待确认数画成 0', () => {
    personaGuestState.guest = true
    openLoginMock.mockClear()
    render(<MasterCockpit />)
    expect(screen.queryByTestId('master-home-pending-count')).toBeNull()
    expect(screen.getByText('登录后查看今日待你拍板的事')).toBeTruthy()
    fireEvent.click(screen.getByTestId('master-home-pending-login'))
    expect(openLoginMock).toHaveBeenCalledWith('/master')
    personaGuestState.guest = false
  })

  it('宽屏(≥1536)进页即把全局面板切到总管形态（对话唯一入口）', () => {
    setViewportWidth(1600)
    render(<MasterCockpit />)

    expect(useAiPanelStore.getState().masterMode).toBe(true)
  })

  it('1440 停靠对话时收成页签：不把面板打成浮窗，库/动态可切换', async () => {
    setViewportWidth(1440)
    render(<MasterCockpit />)

    // 首屏默认是总览，点页头「智能体」进入二级工作面后才出现两栏骨架。
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-agents'))
    await waitFor(() => {
      expect(useAiPanelStore.getState().masterMode).toBe(true)
      expect(useAiPanelStore.getState().floatMode).toBe(false)
      expect(document.querySelector('[data-master-panes]')?.getAttribute('data-compact')).toBe(
        'true',
      )
    })

    const panes = document.querySelector('[data-master-panes]') as HTMLElement
    expect(panes.getAttribute('data-pane')).toBe('agents')
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-pulse'))
    expect(panes.getAttribute('data-pane')).toBe('pulse')
    expect(useAiPanelStore.getState().floatMode).toBe(false)
  })

  it('浮窗档(1024–1279)不自动开：停靠位在这一档不存在', () => {
    setViewportWidth(1100)
    render(<MasterCockpit />)

    expect(useAiPanelStore.getState().masterMode).toBe(false)
    expect(useAiPanelStore.getState().open).toBe(false)
  })

  it('手机宽度不自动打开面板：全屏抽屉会把驾驶舱整页盖死', () => {
    setViewportWidth(390)
    render(<MasterCockpit />)

    expect(useAiPanelStore.getState().masterMode).toBe(false)
    expect(useAiPanelStore.getState().open).toBe(false)
    // 页面本身照常渲染，页头仍留着「总管对话」这个手动入口
    expect(screen.getByTestId('master-cockpit-home')).toBeTruthy()
    expect(screen.getByRole('button', { name: /打开总管对话/ })).toBeTruthy()
  })

  it('页头「总管对话」把全局面板切回总管形态', () => {
    render(<MasterCockpit />)
    useAiPanelStore.setState({ masterMode: false })

    fireEvent.click(screen.getByRole('button', { name: /打开总管对话/ }))
    expect(useAiPanelStore.getState().masterMode).toBe(true)
  })

  it('页头「运营」一键打开统一的工作区面板，先落体检页签', () => {
    render(<MasterCockpit />)
    expect(screen.queryByTestId('master-workspace')).toBeNull()

    fireEvent.click(screen.getByTestId('master-cockpit-ops'))
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('health')
  })

  it('工作区固定在页面主工作区内显示：不盖住侧栏与顶部页签，也不是固定定位的模态抽屉', () => {
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-cockpit-ops'))

    const workspace = screen.getByRole('region', { name: '总管工作区' })
    const host = workspace.parentElement as HTMLElement
    expect(workspace.getAttribute('data-workspace-embedded')).toBe('true')
    expect(host.getAttribute('data-master-workspace-host')).toBe('true')
    expect(host.className).toContain('flex-1')
    expect(workspace.className).toContain('flex')
    expect(workspace.className).toContain('flex-1')
    expect(workspace.className).not.toMatch(/(^|\s)(fixed|absolute)(\s|$)/)
    expect(workspace.className).not.toContain('inset-0')
    expect(workspace.className).not.toContain('z-modal')
    expect(workspace.getAttribute('aria-modal')).toBeNull()
    expect(screen.queryByRole('dialog', { name: '总管工作区' })).toBeNull()
    // 驾驶舱本体让位给工作区整页内容，不再在底层垫一层被遮挡的驾驶舱。
    expect(screen.queryByLabelText('智能体库')).toBeNull()
    let current: HTMLElement | null = workspace
    while (current && current !== document.body) {
      expect(current.className).not.toMatch(/(^|\s)(fixed|absolute|isolate)(\s|$)/)
      expect(current.className).not.toContain('inset-0')
      expect(current.className).not.toContain('z-modal')
      expect(current.className).not.toContain('backdrop')
      current = current.parentElement
    }
  })

  it('动态栏的体检 / 账本 / 扩编 / 变现四枚入口落在同一个工作区面板的对应页签', () => {
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-pulse'))
    const cases: Array<[string, string]> = [
      ['动态栏体检', 'health'],
      ['动态栏账本', 'ledger'],
      ['动态栏扩编', 'expand'],
      ['动态栏变现', 'monetize'],
    ]
    for (const [buttonName, view] of cases) {
      fireEvent.click(screen.getByRole('button', { name: buttonName }))
      expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe(view)
      fireEvent.click(screen.getByRole('button', { name: '收起工作区' }))
      expect(screen.queryByTestId('master-workspace')).toBeNull()
    }
  })

  it('页头「运营」记住上次停留的运营页签：上次看扩编，下次点运营直接回扩编', () => {
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-pulse'))

    fireEvent.click(screen.getByRole('button', { name: '动态栏扩编' }))
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('expand')
    fireEvent.click(screen.getByRole('button', { name: '收起工作区' }))

    fireEvent.click(screen.getByTestId('master-cockpit-ops'))
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('expand')
  })

  it('抽屉里切换页签后宿主同步记住：下次页头「运营」落在新页签，不再跳回旧页签', () => {
    render(<MasterCockpit initialView="health" />)
    fireEvent.click(screen.getByRole('button', { name: '工作区切到经营账本' }))
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('ledger')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()

    fireEvent.click(screen.getByTestId('master-cockpit-ops'))
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('ledger')
  })

  it('页头「更多」里的工作台跳 /workspace（工作区已收敛为独立工作空间页）', () => {
    routerPushMock.mockClear()
    render(<MasterCockpit />)

    openMoreMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: /工作台/ }))
    expect(routerPushMock).toHaveBeenCalledWith('/workspace')
  })

  it('「更多」收纳项目 / 记忆 / 偏好 / 工作台 / 操作记录五项，键盘可进出，Esc 收起且不误关别层', async () => {
    render(<MasterCockpit />)

    expect(screen.queryByRole('menu')).toBeNull()
    const trigger = screen.getByRole('button', { name: '更多操作' })
    openMoreMenu()
    expect(screen.getByRole('menu')).toBeTruthy()
    const project = screen.getByRole('menuitem', { name: /项目/ })
    const memory = screen.getByRole('menuitem', { name: /记忆/ })
    const persona = screen.getByRole('menuitem', { name: /偏好/ })
    const workspace = screen.getByRole('menuitem', { name: /工作台/ })
    const audit = screen.getByRole('menuitem', { name: /操作记录/ })
    expect(project).toBeTruthy()
    expect(memory).toBeTruthy()
    expect(persona).toBeTruthy()
    expect(workspace).toBeTruthy()
    expect(audit).toBeTruthy()

    // 打开即把焦点交给第一项，方向键 / End / Home 在菜单项间移动。
    await waitFor(() => expect(document.activeElement).toBe(project))
    fireEvent.keyDown(project, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(memory)
    fireEvent.keyDown(memory, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(persona)
    fireEvent.keyDown(persona, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(memory)
    fireEvent.keyDown(memory, { key: 'End' })
    expect(document.activeElement).toBe(audit)
    fireEvent.keyDown(audit, { key: 'Home' })
    expect(document.activeElement).toBe(project)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    // 收起后焦点回到「更多操作」触发器，键盘用户不丢位置。
    expect(document.activeElement).toBe(trigger)
  })

  it('「更多」里的操作记录打开服务端操作记录弹层', () => {
    render(<MasterCockpit />)

    openMoreMenu()
    const item = screen.getByRole('menuitem', { name: /操作记录/ })
    item.focus()
    fireEvent.click(item)
    expect(screen.getByRole('dialog', { name: '操作记录' })).toBeTruthy()
    expect(screen.getByTestId('master-operation-log-dialog')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '更多操作' }))
  })

  it('「更多」里的项目打开项目档案弹层', () => {
    render(<MasterCockpit />)

    openMoreMenu()
    const item = screen.getByRole('menuitem', { name: /项目/ })
    item.focus()
    fireEvent.click(item)
    expect(screen.getByRole('dialog', { name: '项目档案' })).toBeTruthy()
    expect(screen.getByTestId('master-project-dialog')).toBeTruthy()
    // 执行菜单动作前焦点已还给「更多」触发器，随后弹层关闭才能把焦点还到这里。
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '更多操作' }))
  })

  it('深链 ?view=project 直接弹出项目档案，关闭后地址退回驾驶舱根', () => {
    window.history.replaceState({}, '', '/master?view=project')
    try {
      render(<MasterCockpit initialView="project" />)

      expect(screen.getByTestId('master-project-dialog')).toBeTruthy()
      routerReplaceMock.mockClear()
      fireEvent.click(screen.getByRole('button', { name: '关闭项目档案' }))
      expect(screen.queryByTestId('master-project-dialog')).toBeNull()
      expect(routerReplaceMock).toHaveBeenCalledWith('/master')
    } finally {
      window.history.replaceState({}, '', '/')
    }
  })

  it('「更多」里的偏好打开沟通偏好弹层，关闭即收起', () => {
    render(<MasterCockpit />)

    openMoreMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: /偏好/ }))
    expect(screen.getByRole('dialog', { name: '沟通偏好设置' })).toBeTruthy()
    expect(screen.getByTestId('master-persona-form')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '关闭沟通偏好' }))
    expect(screen.queryByTestId('master-persona-form')).toBeNull()
  })

  it('Esc 收起沟通偏好弹层，打开时焦点进入弹层，关闭后归还「更多操作」', async () => {
    render(<MasterCockpit />)
    const trigger = screen.getByRole('button', { name: '更多操作' })

    openMoreMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: /偏好/ }))
    expect(screen.getByRole('dialog', { name: '沟通偏好设置' })).toBeTruthy()
    const close = screen.getByRole('button', { name: '关闭沟通偏好' })
    await waitFor(() => expect(document.activeElement).toBe(close))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-persona-form')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  /**
   * 工作区面板与更上层弹层的 Esc 互斥（2026-12-14）。
   * 少了这一条，抽屉上面再开「智能体履历」时一次 Esc 会把两层一起关掉 ——
   * 用户明明只想退最上面那层，回头发现底下的活也跟着没了。
   */
  it('工作区面板不再套模态焦点陷阱，页签可自然聚焦，Esc 仍收起工作区', () => {
    render(<MasterCockpit />)
    const trigger = screen.getByTestId('master-cockpit-ops')
    fireEvent.click(trigger)

    expect(screen.getByRole('region', { name: '总管工作区' })).toBeTruthy()
    const ledger = screen.getByRole('button', { name: '工作区切到经营账本' })
    ledger.focus()
    expect(document.activeElement).toBe(ledger)
    fireEvent.keyDown(document, { key: 'Tab' })
    // 非模态页面：Tab 不再被强行圈回面板首项。
    expect(document.activeElement).toBe(ledger)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('Esc 收起工作区面板', () => {
    render(<MasterCockpit initialView="health" />)
    expect(screen.getByTestId('master-workspace')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('上面还压着一层抽屉时，Esc 不关工作区，只让上面那层退', () => {
    render(<MasterCockpit initialView="health" />)
    // 模拟「履历抽屉」压在驾驶舱之上（它自己会消费这次 Esc 并卸载）。
    pushOverlay('agent-brief:test')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByTestId('master-workspace')).toBeTruthy()
  })

  it('深链 ?view=schedule 进页直接弹「待办」弹层，不是注册台抽屉', () => {
    render(<MasterCockpit initialView="schedule" />)
    expect(screen.getByTestId('master-schedule-dialog')).toBeTruthy()
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('待办弹层的关闭回调能收起深链弹层', () => {
    render(<MasterCockpit initialView="schedule" />)
    expect(screen.getByTestId('master-schedule-dialog')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '关闭待办' }))
    expect(screen.queryByTestId('master-schedule-dialog')).toBeNull()
  })

  it('深链 ?view=ledger 进页把统一工作区直接铺到经营账本页签，Esc 可收起', () => {
    render(<MasterCockpit initialView="ledger" />)
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('ledger')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('深链 ?view=expand 进页把统一工作区直接铺到扩编页签，Esc 可收起', () => {
    render(<MasterCockpit initialView="expand" />)
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('expand')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('深链 ?view=monetize 进页把统一工作区直接铺到变现页签，Esc 可收起', () => {
    render(<MasterCockpit initialView="monetize" />)
    expect(screen.getByTestId('master-workspace').getAttribute('data-view')).toBe('monetize')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('master-workspace')).toBeNull()
  })

  it('游客点页头「更多」里的工作台先唤起登录，不把游客带进空白工作台', () => {
    personaGuestState.guest = true
    routerPushMock.mockClear()
    openLoginMock.mockClear()
    render(<MasterCockpit />)

    openMoreMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: /工作台/ }))
    expect(routerPushMock).not.toHaveBeenCalled()
    expect(openLoginMock).toHaveBeenCalledWith('/workspace')
    personaGuestState.guest = false
  })

  it('登录态首次进总管显示三步新手引导，点开始会预填示例并打开总管对话', async () => {
    window.localStorage.removeItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY)
    resetPendingAiPrompt()
    render(<MasterCockpit />)
    // 新手引导随智能体/动态降为二级：先进二级视图再断言。
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-agents'))

    const guide = await screen.findByTestId('master-first-run-guide')
    expect(guide.textContent).toContain('说出目标')
    expect(guide.textContent).toContain('总管拆解派活')

    const startButton = screen.getByRole('button', { name: MASTER_FIRST_RUN_GUIDE_PROMPT })
    expect(startButton.textContent).toBe('跑流程')
    expect(startButton.getAttribute('data-tooltip')).toBe(MASTER_FIRST_RUN_GUIDE_PROMPT)
    fireEvent.click(startButton)
    expect(takePendingAiPrompt()).toBe(MASTER_FIRST_RUN_GUIDE_PROMPT)
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(screen.queryByTestId('master-first-run-guide')).toBeNull()
  })

  it('新手引导点「不再提示」后写入本地记忆并收起', async () => {
    window.localStorage.removeItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY)
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-agents'))
    await screen.findByTestId('master-first-run-guide')

    fireEvent.click(screen.getByRole('button', { name: '不再提示' }))
    expect(window.localStorage.getItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY)).toBe('1')
    expect(screen.queryByTestId('master-first-run-guide')).toBeNull()
    window.localStorage.removeItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY)
  })

  it('游客不显示新手引导', async () => {
    personaGuestState.guest = true
    window.localStorage.removeItem(MASTER_FIRST_RUN_GUIDE_STORAGE_KEY)
    render(<MasterCockpit />)
    fireEvent.click(screen.getByTestId('master-cockpit-pane-tab-agents'))

    await waitFor(() => {
      expect(screen.queryByTestId('master-first-run-guide')).toBeNull()
    })
    personaGuestState.guest = false
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
