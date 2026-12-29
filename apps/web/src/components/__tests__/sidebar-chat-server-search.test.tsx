// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 侧栏会话搜索:关键词稳定后必须走服务端 search 参数跨全量历史搜索。
 *
 * 病象:此前只在“已加载的首页 20 条”里本地过滤,更早的会话永远搜不到,
 * 还会被显示成「未找到匹配」。本测盯住三件事:
 *  ① 输入关键词后在防抖窗口内不误报「无匹配」,而是加载态;
 *  ② 防抖结束后请求带 search 参数（后端已支持按标题+备注跨全量历史搜索）;
 *  ③ 服务端返回的旧会话(不在已加载首页里)能真正显示出来。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  setConversationId: vi.fn(),
  openPanel: vi.fn(),
}))

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string) => `${ns}.${key}`,
  useLocale: () => 'zh-CN',
}))

const BASE_ITEMS = [
  {
    id: 'base-1',
    title: '首页里已有的会话',
    model: 'gpt-4o',
    lastMessageAt: '',
    messageCount: 1,
  },
]
const OLD_ITEM = {
  id: 'old-99',
  title: '三页之前的旧会话',
  model: 'gpt-4o',
  lastMessageAt: '',
  messageCount: 2,
}

vi.mock('@/lib/api', () => ({ fetchApi: h.fetchApi }))
vi.mock('@ihui/api-client', () => ({
  archiveConversation: vi.fn(async () => ({ success: true, data: {} })),
  unarchiveConversation: vi.fn(async () => ({ success: true, data: {} })),
  exportConversation: vi.fn(async () => ({ success: true, data: 'x' })),
  compressConversation: vi.fn(async () => ({ success: true, data: { content: 'x' } })),
  setConversationPinned: vi.fn(async () => ({ success: true, data: {} })),
  batchOperateConversations: vi.fn(async () => ({ success: true, data: {} })),
}))
vi.mock('@/hooks/use-auth-bootstrap', () => ({ useAuthBootstrap: () => ({ ready: true }) }))
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) =>
    sel({ isAuthenticated: true, user: { id: 'u1' } }),
}))
vi.mock('@/stores/chat', () => {
  const state = {
    conversationId: null as string | null,
    pendingQuestion: null,
    isStreaming: false,
    setConversationId: h.setConversationId,
  }
  const useChatStore = (sel: (s: typeof state) => unknown) => sel(state)
  Object.assign(useChatStore, { getState: () => state })
  return { useChatStore }
})
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: (sel: (s: { openPanel: () => void }) => unknown) =>
    sel({ openPanel: h.openPanel }),
}))
vi.mock('@/stores/conversation-org', () => ({
  useConversationOrgMap: () => ({}),
  useConversationOrgStore: (sel: (s: unknown) => unknown) =>
    sel({ setFolder: vi.fn(), setTags: vi.fn() }),
}))
vi.mock('@/components/chat/conversation-list', () => ({ ConversationAttentionBadges: () => null }))
vi.mock('@/components/chat/conversation-org-dialog', () => ({ ConversationOrgDialog: () => null }))
vi.mock('@/components/chat/conversation-export', () => ({
  downloadConversationJson: vi.fn(),
  downloadConversationSnapshot: vi.fn(),
  downloadConversationShareCard: vi.fn(),
  downloadConversationZip: vi.fn(),
  copyConversationMarkdown: vi.fn(),
  shareConversationLink: vi.fn(),
  printConversationPdf: vi.fn(),
}))
vi.mock('@/hooks/use-sidebar', () => ({
  isWaitingForConversation: () => false,
  resolveConversationAttention: () => 'idle',
}))

import { SidebarChatHistory } from '../sidebar-chat-history'

function renderSidebar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <TooltipProvider>
      <QueryClientProvider client={client}>
        <SidebarChatHistory collapsed={false} />
      </QueryClientProvider>
    </TooltipProvider>,
  )
}

afterEach(() => {
  cleanup()
  h.fetchApi.mockReset()
})

describe('侧栏会话搜索:跨全量历史走服务端 search', () => {
  it('输入关键词先显示加载态不误报无匹配;防抖后带 search 请求并展示旧会话', async () => {
    h.fetchApi.mockImplementation(async (url: string) => {
      const query = new URLSearchParams(url.split('?')[1] ?? '')
      const search = query.get('search')
      const items = search ? [OLD_ITEM] : BASE_ITEMS
      return {
        success: true,
        data: { conversations: items, total: items.length, page: 1, pageSize: 20 },
      }
    })

    renderSidebar()
    await screen.findByText('首页里已有的会话')

    fireEvent.click(screen.getByTestId('conversation-search-toggle'))
    const input = screen.getByTestId('conversation-search-input')
    fireEvent.change(input, { target: { value: '旧会话' } })

    // 防抖窗口内:既不能显示首页的旧结果(已被本地筛掉),也不能误报「无匹配」
    expect(screen.queryByText('首页里已有的会话')).toBeNull()
    expect(screen.queryByText('chatHistory.noResults')).toBeNull()
    expect(screen.getByText('chatHistory.loading')).toBeTruthy()

    // 防抖 250ms 后:请求带 search 参数,服务端返回的旧会话进入列表
    await screen.findByText('三页之前的旧会话', undefined, { timeout: 3000 })
    const searchCall = h.fetchApi.mock.calls
      .map(([url]) => String(url))
      .find((url) => url.includes('search='))
    expect(searchCall).toBeTruthy()
    expect(new URLSearchParams(searchCall?.split('?')[1] ?? '').get('search')).toBe('旧会话')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
