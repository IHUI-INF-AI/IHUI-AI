// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
// D195 装车证明:通知的「隐藏(归档)↔恢复」这条可撤销状态迁移。
// 断言面(每条都是裸 DOM 匹配器,本包未装 @testing-library/jest-dom):
// ① 分区参数真的带到请求上(active ↔ archived)——不带就是"归档行混进默认视图";
// ② 隐藏成功后红点口径与列表一起失效重取;
// ③ 失败态必须落在这条行上(hideFailed/restoreFailed),而不是把行悄悄留着当成功;
// ④ 点行尾操作**不得**顺带触发整行的"标为已读"(副作用没发生才算隔离干净);
// ⑤ 两种分区的空态文案不得同形(归档区要告诉用户可以恢复)。
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const h = vi.hoisted(() => ({
  getNotifications: vi.fn(),
  archiveNotification: vi.fn(),
  restoreNotification: vi.fn(),
  markNotificationRead: vi.fn(),
  deleteNotification: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: (_ns: string) => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key,
}))

const nav = vi.hoisted(() => ({ push: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push }),
}))

vi.mock('@ihui/api-client', () => ({
  getNotifications: h.getNotifications,
  archiveNotification: h.archiveNotification,
  restoreNotification: h.restoreNotification,
  markNotificationRead: h.markNotificationRead,
  deleteNotification: h.deleteNotification,
}))

vi.mock('@/components/feature-center/NoticeDetailDialog', () => ({
  NoticeDetailDialog: ({
    detail,
    onDelete,
    onOpenSession,
    deleteError,
  }: {
    detail: { id: string; title: string; sessionId?: string | null } | null
    onDelete?: (id: string) => void
    onOpenSession?: (sessionId: string) => void
    deleteError?: string | null
  }) =>
    detail ? (
      <div data-testid="notice-detail">
        {detail.title}
        {detail.sessionId && onOpenSession && (
          <button
            data-testid="notice-open-session"
            onClick={() => onOpenSession(detail.sessionId as string)}
          />
        )}
        {onDelete && (
          <button data-testid="notice-delete" onClick={() => onDelete(detail.id)}>
            {deleteError ? deleteError : ''}
          </button>
        )}
      </div>
    ) : null,
}))

import { NotificationFeed } from '../NotificationFeed'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function page(list: unknown[]) {
  return { success: true, data: { list, total: list.length, page: 1, pageSize: 10, unread: 1 } }
}

const ROWS = [
  {
    id: 'n1',
    type: 'system',
    title: '系统一',
    content: '甲',
    isRead: false,
    createdAt: '2026-10-18T01:00:00Z',
  },
  {
    id: 'n2',
    type: 'follow',
    title: '关注二',
    content: null,
    isRead: true,
    createdAt: '2026-10-17T01:00:00Z',
  },
]

function renderFeed(partition: 'active' | 'archived', view: 'list' | 'timeline' = 'list') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <NotificationFeed tab="all" partition={partition} view={view} />
    </QueryClientProvider>,
  )
}

function firstByText(key: string): HTMLElement {
  const el = screen.getAllByText(key)[0]
  if (!el) throw new Error(`未找到文本 ${key}`)
  return el
}

describe('D195 通知归档流', () => {
  it('① active 分区:请求带 partition=active,未读单列一节「需要了解」,行尾给 hide', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    renderFeed('active')
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    expect(h.getNotifications.mock.calls[0]?.[0]).toMatchObject({ partition: 'active' })
    expect(screen.getByText('important')).toBeTruthy()
    expect(screen.getAllByText('hide').length).toBe(2)
    // 已读行不重复出现在未读节里(分节不是把同一行渲染两遍)
    expect(screen.getAllByText('系统一').length).toBe(1)
  })

  it('② 点 hide → 打到归档接口并重取列表;在飞显示 hiding', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.archiveNotification.mockResolvedValue({ success: true, data: { notification: ROWS[0] } })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(firstByText('hide'))
    expect(screen.getByText('hiding')).toBeTruthy()
    await waitFor(() => expect(h.archiveNotification).toHaveBeenCalledWith('n1'))
    await waitFor(() => expect(h.getNotifications.mock.calls.length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.queryByText('hiding')).toBeNull())
  })

  it('③ 归档失败:回显 hideFailed,且不得把该行当成已归档消失', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.archiveNotification.mockResolvedValue({ success: false, error: 'boom' })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(firstByText('hide'))
    await waitFor(() => expect(screen.getByText('hideFailed')).toBeTruthy())
    expect(screen.getByText('系统一')).toBeTruthy()
  })

  it('④ 点 hide 不触发整行的"标为已读"', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.archiveNotification.mockResolvedValue({ success: true, data: { notification: ROWS[0] } })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(firstByText('hide'))
    await waitFor(() => expect(h.archiveNotification).toHaveBeenCalled())
    expect(h.markNotificationRead).not.toHaveBeenCalled()
  })

  it('⑤ archived 分区:请求带 partition=archived,行尾换成 restore,失败回显 restoreFailed', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.restoreNotification.mockResolvedValue({ success: false, error: 'boom' })
    renderFeed('archived')
    await waitFor(() => expect(screen.getAllByText('restore').length).toBe(2))
    expect(h.getNotifications.mock.calls[0]?.[0]).toMatchObject({ partition: 'archived' })
    fireEvent.click(firstByText('restore'))
    await waitFor(() => expect(h.restoreNotification).toHaveBeenCalledWith('n1'))
    await waitFor(() => expect(screen.getByText('restoreFailed')).toBeTruthy())
  })

  it('⑥ 两种分区空态文案不同形;时间线视图同样可撤销', async () => {
    h.getNotifications.mockResolvedValue(page([]))
    const r1 = renderFeed('archived')
    await waitFor(() => expect(screen.getByText('emptyArchivedDescription')).toBeTruthy())
    r1.unmount()
    const r2 = renderFeed('active')
    await waitFor(() => expect(screen.getByText('emptyDescription')).toBeTruthy())
    expect(screen.queryByText('emptyArchivedDescription')).toBeNull()
    r2.unmount()

    h.getNotifications.mockResolvedValue(page(ROWS))
    renderFeed('active', 'timeline')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
  })

  it('⑦ 取数失败:显式 unavailable,不是静默空列表', async () => {
    h.getNotifications.mockResolvedValue({ success: false, error: '网络中断' })
    renderFeed('active')
    await waitFor(() => expect(screen.getByText('unavailable')).toBeTruthy())
    expect(screen.queryByText('noData')).toBeNull()
  })

  it('⑭ 查看会话走站内软路由，不再整页刷新丢筛选状态', async () => {
    h.getNotifications.mockResolvedValue(page([{ ...ROWS[0], payload: { sessionId: 'conv/1' } }]))
    renderFeed('active')
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    fireEvent.click(screen.getByText('系统一'))
    await waitFor(() => expect(screen.getByTestId('notice-open-session')).toBeTruthy())
    fireEvent.click(screen.getByTestId('notice-open-session'))
    expect(nav.push).toHaveBeenCalledWith('/chat?conversationId=conv%2F1')
    expect(screen.queryByTestId('notice-detail')).toBeNull()
  })

  it('⑧ 只看未读:请求带 unread=true,已读行被兜底过滤,总数取未读计数', async () => {
    h.getNotifications.mockResolvedValue({
      success: true,
      data: { list: ROWS, total: 2, page: 1, pageSize: 20, unread: 1 },
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <NotificationFeed tab="all" partition="active" view="list" unreadOnly />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    expect(h.getNotifications.mock.calls[0]?.[0]).toMatchObject({ unread: true, page: 1 })
    // 即使后端旧版忽略 unread 参数把已读行也回回来,也不得把已读冒充成未读展示
    expect(screen.queryByText('关注二')).toBeNull()
    expect(screen.getByText(/^showingCount:/)).toBeTruthy()
  })

  it('⑬ 关键词搜索:请求带 q,总数改用筛选后的 total,已读区有分组标题', async () => {
    h.getNotifications.mockResolvedValue({
      success: true,
      data: { list: ROWS, total: 2, page: 1, pageSize: 20, unread: 99 },
    })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <NotificationFeed tab="all" partition="active" view="list" q="系统" unreadOnly />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    expect(h.getNotifications.mock.calls[0]?.[0]).toMatchObject({ q: '系统', unread: true })
    // 筛选态下不能用全局未读 99 冒充筛选结果数,必须取后端筛选后的 total=2
    expect(screen.getByText('showingCount:{"shown":1,"total":2}')).toBeTruthy()
    expect(screen.queryByText('关注二')).toBeNull()

    cleanup()
    h.getNotifications.mockClear()
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <NotificationFeed tab="all" partition="active" view="list" q="系统" />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    expect(screen.getByText('readTitle')).toBeTruthy()
  })

  it('⑭ 搜索无结果:显式 searchNoResults,不冒充普通空态', async () => {
    h.getNotifications.mockResolvedValue(page([]))
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <NotificationFeed tab="all" partition="active" view="list" q="不存在" />
      </QueryClientProvider>,
    )
    await waitFor(() => expect(screen.getByText('searchNoResults')).toBeTruthy())
    expect(screen.queryByText('noData')).toBeNull()
  })

  it('⑮ 取数失败给重试按钮:点击后重新拉取并恢复正常列表', async () => {
    h.getNotifications.mockResolvedValueOnce({ success: false, error: '网络中断' })
    h.getNotifications.mockResolvedValueOnce(page(ROWS))
    renderFeed('active')
    await waitFor(() => expect(screen.getByText('unavailable')).toBeTruthy())
    fireEvent.click(screen.getByText('retry'))
    await waitFor(() => expect(screen.getByText('系统一')).toBeTruthy())
    expect(h.getNotifications.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('⑨ 加载更多:翻到第 2 页后按 id 去重追加,并保留首屏已有行', async () => {
    const p1 = Array.from({ length: 20 }, (_, i) => ({
      ...ROWS[0],
      id: `p1-${i}`,
      title: `第一页-${i}`,
    }))
    const p2 = [
      { ...ROWS[0], id: 'p2-0', title: '第二页-0' },
      { ...ROWS[0], id: 'p1-0', title: '重复行' },
    ]
    h.getNotifications
      .mockResolvedValueOnce({
        success: true,
        data: { list: p1, total: 22, page: 1, pageSize: 20, unread: 22 },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { list: p2, total: 22, page: 2, pageSize: 20, unread: 22 },
      })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(20))
    fireEvent.click(screen.getByText('loadMore'))
    await waitFor(() => expect(h.getNotifications.mock.calls[1]?.[0]).toMatchObject({ page: 2 }))
    await waitFor(() => expect(screen.getByText('第二页-0')).toBeTruthy())
    expect(screen.getAllByText('第一页-0').length).toBe(1)
    expect(screen.queryByText('重复行')).toBeNull()
  })

  it('⑩ 时间线视图也能点开全文,且未读行同步标已读', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.markNotificationRead.mockResolvedValue({ success: true, data: {} })
    renderFeed('active', 'timeline')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(screen.getByText('系统一'))
    expect(screen.getByTestId('notice-detail').textContent).toBe('系统一')
    await waitFor(() => expect(h.markNotificationRead).toHaveBeenCalledWith('n1'))
  })

  it('⑪ 滚动到底部附近时自动加载下一页', async () => {
    const p1 = Array.from({ length: 20 }, (_, i) => ({
      ...ROWS[0],
      id: `io-1-${i}`,
      title: `翻页页一-${i}`,
    }))
    const p2 = [{ ...ROWS[0], id: 'io-2-0', title: '翻页页二-0' }]
    h.getNotifications
      .mockResolvedValueOnce({
        success: true,
        data: { list: p1, total: 21, page: 1, pageSize: 20, unread: 21 },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { list: p2, total: 21, page: 2, pageSize: 20, unread: 21 },
      })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(20))
    fireEvent.scroll(document)
    await waitFor(() => expect(h.getNotifications.mock.calls[1]?.[0]).toMatchObject({ page: 2 }))
    await waitFor(() => expect(screen.getByText('翻页页二-0')).toBeTruthy())
  })

  it('⑪ 详情弹层可删除:调到删除接口,成功后关闭弹层并刷新列表', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.markNotificationRead.mockResolvedValue({ success: true, data: {} })
    h.deleteNotification.mockResolvedValue({ success: true, data: {} })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(screen.getByText('系统一'))
    await waitFor(() => expect(screen.getByTestId('notice-detail')).toBeTruthy())
    fireEvent.click(screen.getByTestId('notice-delete'))
    await waitFor(() => expect(h.deleteNotification).toHaveBeenCalledWith('n1'))
    await waitFor(() => expect(screen.queryByTestId('notice-detail')).toBeNull())
    await waitFor(() => expect(h.getNotifications.mock.calls.length).toBeGreaterThanOrEqual(2))
  })

  it('⑫ 删除失败:保留详情弹层并回显 deleteFailed,不假装已删除', async () => {
    h.getNotifications.mockResolvedValue(page(ROWS))
    h.markNotificationRead.mockResolvedValue({ success: true, data: {} })
    h.deleteNotification.mockResolvedValue({ success: false, error: 'boom' })
    renderFeed('active')
    await waitFor(() => expect(screen.getAllByText('hide').length).toBe(2))
    fireEvent.click(screen.getByText('系统一'))
    await waitFor(() => expect(screen.getByTestId('notice-detail')).toBeTruthy())
    fireEvent.click(screen.getByTestId('notice-delete'))
    await waitFor(() => expect(h.deleteNotification).toHaveBeenCalledWith('n1'))
    await waitFor(() =>
      expect(screen.getByTestId('notice-delete').textContent).toBe('deleteFailed'),
    )
    expect(screen.getByTestId('notice-detail')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
