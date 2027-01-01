// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
// D193 决策收件箱装车证明(2026-09-30 用户拍板,小切口):
// ① NotificationCenter「待我决策」区:有条目渲染(摘要/类型/时间)、空态、未传隐藏;
// ② SidebarUserRow 装车链:打开站内消息 → 取数 → 点击条目跳会话
//    (setConversationId + openPanel + 关弹窗 + 收起移动端侧栏,与 sidebar-chat-history
//    handleSelect 同一机制)。
// 断言一律用裸 DOM 匹配器(本仓 apps/web 未装 @testing-library/jest-dom)。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'

const h = vi.hoisted(() => ({
  listPendingDecisions: vi.fn(),
  setConversationId: vi.fn(),
  openPanel: vi.fn(),
  onCloseMobile: vi.fn(),
  hydrateNotifications: vi.fn(),
  /** 每个用例可重置的静态通知快照;SidebarUserRow 从这里读消息二级菜单条目 */
  notifications: [] as Array<{
    id: string
    title: string
    content: string
    type: string
    isRead: boolean
    createdAt: string
    data?: { sessionId?: string }
  }>,
}))

vi.mock('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string) => key,
  // 2026-11-27 侧栏挂载 NoticeDetailDialog(详情弹窗)后取当前 locale 格式化时间
  useLocale: () => 'zh-CN',
}))

// 侧栏用户行新增汇率入口后会走 useExchangeRates(react-query)，本测不挂 QueryClient
vi.mock('@/hooks/use-exchange-rates', () => ({
  useExchangeRates: () => ({ data: null }),
}))

vi.mock('@ihui/api-client', () => ({
  listPendingDecisions: h.listPendingDecisions,
  // SidebarUserRow 挂载时会拉一次通知列表做消息二级菜单缓存,这里给空列表即可
  getNotifications: vi.fn(async () => ({ success: true, data: { list: [], total: 0 } })),
  // 已读双写(本地 + 服务端)用到的两个接口
  markAllNotificationsRead: vi.fn(async () => ({ success: true, data: { success: true } })),
  markNotificationRead: vi.fn(async () => ({ success: true, data: { success: true } })),
}))

// ---------------------------------------------------------------------------
// NotificationCenter(展示层,props 驱动)
// ---------------------------------------------------------------------------
import { NotificationCenter, type PendingDecisionView } from '../NotificationCenter'

afterEach(cleanup)

const DECISIONS: PendingDecisionView[] = [
  {
    id: 'appr_1',
    threadId: 'thr_conv1',
    type: 'tool_approval',
    summary: 'run_command: {"cmd": "git push"}',
    createdAt: '2026-09-30T08:00:00Z',
  },
  {
    id: 'eli_1',
    threadId: 'thr_conv2',
    type: 'elicitation',
    summary: '',
    createdAt: null,
  },
]

describe('D193 NotificationCenter 待我决策区', () => {
  it('有条目时渲染摘要/线程/类型与计数徽章;点击回调带回原条目', () => {
    const onItemClick = vi.fn()
    render(
      <NotificationCenter
        items={[]}
        pendingDecisions={DECISIONS}
        onDecisionItemClick={onItemClick}
      />,
    )
    const section = screen.getByTestId('decision-inbox-section')
    expect(section.textContent).toContain('myPendingDecisions')
    expect(section.textContent).toContain('2')
    expect(section.textContent).toContain('run_command: {"cmd": "git push"}')
    expect(section.textContent).toContain('thr_conv1')
    // 空摘要条目落类型标签(elicitation)
    expect(section.textContent).toContain('decisionTypeElicitation')
    const items = screen.getAllByTestId('decision-inbox-item')
    expect(items).toHaveLength(2)
    const first = items[0]!
    expect(first.getAttribute('data-thread-id')).toBe('thr_conv1')
    fireEvent.click(first)
    expect(onItemClick).toHaveBeenCalledTimes(1)
    expect(onItemClick).toHaveBeenCalledWith(DECISIONS[0])
  })

  it('空数组渲染空态文案', () => {
    render(<NotificationCenter items={[]} pendingDecisions={[]} />)
    expect(screen.getByTestId('decision-inbox-empty').textContent).toBe('pendingDecisionsEmpty')
    expect(screen.queryByTestId('decision-inbox-item')).toBeNull()
  })

  it('不传 pendingDecisions(未取数/游客)整区隐藏', () => {
    render(<NotificationCenter items={[]} />)
    expect(screen.queryByTestId('decision-inbox-section')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// SidebarUserRow 装车链(弹窗打开 → 取数 → 点击跳会话)
// ---------------------------------------------------------------------------

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light', setTheme: vi.fn() }),
}))
vi.mock('@/stores/navigation', () => ({
  useNavigateWithProgress: () => vi.fn(),
}))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({
      user: { nickname: 'Alice', avatar: null, phone: '' },
      isAuthenticated: true,
      logout: vi.fn(),
    }),
}))
vi.mock('@/stores/login-dialog', () => ({
  useLoginDialogStore: { getState: () => ({ open: vi.fn() }) },
}))
vi.mock('@/hooks/use-mounted', () => ({ useMounted: () => true }))
vi.mock('@/stores/language', () => ({
  // SidebarUserRow 无 selector 整体解构:sel 缺省时返回全量 state
  useLanguageStore: (sel?: (s: Record<string, unknown>) => unknown) => {
    const state = { locale: 'zh-CN', setLocale: vi.fn() }
    return sel ? sel(state) : state
  },
}))
vi.mock('@/stores/notification', () => {
  const state = () => ({
    notifications: h.notifications,
    unreadCount: h.notifications.length,
    markAllAsRead: vi.fn(),
    markAsRead: vi.fn(),
    hydrateNotifications: h.hydrateNotifications,
  })
  const useNotificationStore = (sel: (s: Record<string, unknown>) => unknown) => sel(state())
  Object.assign(useNotificationStore, { getState: state })
  return { useNotificationStore }
})
vi.mock('@/stores/chat', () => {
  const state = { conversationId: null as string | null, setConversationId: h.setConversationId }
  const useChatStore = (sel: (s: typeof state) => unknown) => sel(state)
  Object.assign(useChatStore, { getState: () => state })
  return { useChatStore }
})
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: (sel: (s: { openPanel: () => void }) => unknown) =>
    sel({ openPanel: h.openPanel }),
}))
vi.mock('@/hooks/use-analytics', () => ({
  useAnalytics: () => ({ trackClick: vi.fn() }),
}))
vi.mock('@ihui/shared/hooks', () => ({ useDownloadTrack: () => vi.fn() }))
vi.mock('@/lib/downloads', () => ({
  DOWNLOADS: [],
  isDownloadAvailable: () => false,
  isExternalDownloadHref: () => false,
}))
vi.mock('@/components/data/Avatar', () => ({ Avatar: () => null }))
vi.mock('@/components/sidebar/nav-data', () => ({ LANGUAGES: [] }))
// Dropdown 渲染成可点的按钮,Modal 透传 open 态 —— 挂载级走真实弹窗开关。
// 注意:「站内消息」现在是带二级菜单的父项(no onSelect),真正打开完整通知中心的是
// 二级菜单底部的「查看全部通知」(dd-messages-view-all),因此这里递归展开 children。
vi.mock('@/components/feedback', () => {
  type MockItem = {
    key: string
    label?: unknown
    onSelect?: () => void
    children?: MockItem[]
  }
  const renderItem = (it: MockItem): React.ReactNode => {
    if (typeof it.onSelect === 'function') {
      return (
        <button key={it.key} data-testid={`dd-${it.key}`} onClick={it.onSelect}>
          {it.key}
        </button>
      )
    }
    return it.children?.length ? <div key={it.key}>{it.children.map(renderItem)}</div> : null
  }
  return {
    Dropdown: ({ items }: { items: MockItem[] }) => <div>{items.map(renderItem)}</div>,
    Modal: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
      open ? <div data-testid="d193-modal">{children}</div> : null,
  }
})

import { SidebarUserRow } from '../../sidebar/SidebarUserRow'

describe('D193 SidebarUserRow 决策收件箱装车链', () => {
  beforeEach(() => {
    h.listPendingDecisions.mockReset()
    h.setConversationId.mockReset()
    h.openPanel.mockReset()
    h.onCloseMobile.mockReset()
    h.hydrateNotifications.mockReset()
    h.notifications = []
  })

  it('打开站内消息弹窗即取数并渲染;点击条目切会话 + 开面板 + 关弹窗', async () => {
    h.listPendingDecisions.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: 'appr_1',
            threadId: 'conv-1',
            type: 'tool_approval',
            summary: 'run_command: git push',
            createdAt: '2026-09-30T08:00:00Z',
          },
        ],
        total: 1,
      },
    })
    render(<SidebarUserRow collapsed={false} onCloseMobile={h.onCloseMobile} />)
    fireEvent.click(screen.getByTestId('dd-messages-view-all'))
    const modal = await screen.findByTestId('d193-modal')
    await waitFor(() => expect(screen.getByTestId('decision-inbox-item')).toBeTruthy())
    expect(h.listPendingDecisions).toHaveBeenCalledTimes(1)
    expect(modal.textContent).toContain('run_command: git push')
    fireEvent.click(screen.getByTestId('decision-inbox-item'))
    expect(h.setConversationId).toHaveBeenCalledWith('conv-1')
    expect(h.openPanel).toHaveBeenCalledTimes(1)
    // 弹窗关闭(真实 Modal mock 不再渲染)+ 移动端侧栏收起
    expect(h.onCloseMobile).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByTestId('d193-modal')).toBeNull())
  })

  it('取数失败静默落空态(只读查询不打扰)', async () => {
    h.listPendingDecisions.mockRejectedValue(new Error('502'))
    render(<SidebarUserRow collapsed={false} onCloseMobile={h.onCloseMobile} />)
    fireEvent.click(screen.getByTestId('dd-messages-view-all'))
    await screen.findByTestId('d193-modal')
    await waitFor(() => expect(screen.getByTestId('decision-inbox-empty')).toBeTruthy())
    expect(screen.getByTestId('decision-inbox-empty').textContent).toBe('pendingDecisionsEmpty')
  })

  it('无 threadId 的条目仍可点击:开面板、不切会话', async () => {
    h.listPendingDecisions.mockResolvedValue({
      success: true,
      data: {
        items: [{ id: 'eli_x', threadId: null, type: 'elicitation', summary: '', createdAt: null }],
        total: 1,
      },
    })
    render(<SidebarUserRow collapsed={false} onCloseMobile={h.onCloseMobile} />)
    fireEvent.click(screen.getByTestId('dd-messages-view-all'))
    await waitFor(() => expect(screen.getByTestId('decision-inbox-item')).toBeTruthy())
    fireEvent.click(screen.getByTestId('decision-inbox-item'))
    expect(h.setConversationId).not.toHaveBeenCalled()
    expect(h.openPanel).toHaveBeenCalledTimes(1)
  })

  it('站内消息二级菜单点条目 = 开全文弹窗(不再只标已读),无 sessionId 不造假入口', async () => {
    h.notifications = [
      {
        id: 'n1',
        title: '夜间巡检结果',
        content: '第一段：巡检通过。\n\n第二段：完整正文必须保留空行。',
        type: 'system',
        isRead: false,
        createdAt: '2026-11-27T12:00:00Z',
      },
    ]
    render(<SidebarUserRow collapsed={false} onCloseMobile={h.onCloseMobile} />)

    fireEvent.click(await screen.findByTestId('dd-notice-n1'))

    expect(await screen.findByText(/第一段：巡检通过/)).toBeTruthy()
    expect(await screen.findByText(/第二段：完整正文必须保留空行/)).toBeTruthy()
    // 没带 sessionId 的消息只给全文与复制,不能渲染「查看会话」假入口
    expect(screen.queryByText('messageDetail.viewSession')).toBeNull()
    expect(h.setConversationId).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
