// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { mergeMessages } from '@ihui/i18n/loader'
import { getMasterStarterPromptItems } from '@ihui/shared'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

// 聊天壳懒加载真实 MessageList 会拉进整个 Markdown/KaTeX 依赖图，单测冷启动要几十秒；
// 总管面板只验发送与空态欢迎面，消息区退化到只渲染正文的共用替身（真实渲染由 MessageList 单测覆盖）。
vi.mock('@/components/chat/message-list/MessageList', async () => ({
  MessageList: (await import('./message-list-stub')).MessageListStub,
}))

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

import { failEnvelope, okEnvelope, sseFinal } from './envelope-response'

vi.mock('next/navigation', () => ({
  // 2026-12-05:EmptyState 加了按路由给提示词(P2-11),mock 里缺 usePathname 会把整组用例带崩。
  usePathname: () => '/master',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
}))

// WebMasterComposer 是 Web 总管输入卡薄壳(内部渲染跨端共享 MasterComposer);
// 单测只替身其 DOM 外壳,验证总管发送契约与清稿行为;真实共享输入卡由 E2E 与共享单测覆盖。
vi.mock('../web-master-composer', async () => {
  const React = await import('react')
  return {
    WebMasterComposer: ({
      onSend,
      onStop,
      isStreaming,
      placeholder,
    }: {
      onSend: (
        content: string,
        attachments?: Array<Record<string, unknown>>,
      ) => Promise<boolean> | boolean
      onStop: () => void
      isStreaming: boolean
      placeholder: string
    }) => {
      const [value, setValue] = React.useState('')
      const sendLabel = '发送'
      const stopLabel = '停止'
      return React.createElement(
        'div',
        null,
        React.createElement('textarea', {
          placeholder,
          value,
          onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => setValue(event.target.value),
        }),
        // 2026-12-04:附件回归入口 —— 真实输入卡的附件由工具栏选择,
        // 单测只替身 DOM 外壳,用两枚按钮分别模拟"带文档"与"带图片"的发送。
        React.createElement('button', {
          type: 'button',
          'data-testid': 'send-with-document',
          onClick: async () => {
            const ok = await onSend(value, [
              { fileId: 'f-doc-1', name: '季度报告.pdf', mimeType: 'application/pdf' },
            ])
            if (ok) setValue('')
          },
        }),
        React.createElement('button', {
          type: 'button',
          'data-testid': 'send-with-image',
          onClick: async () => {
            const ok = await onSend(value, [
              { fileId: 'f-img-1', name: '截图.png', mimeType: 'image/png' },
            ])
            if (ok) setValue('')
          },
        }),
        isStreaming
          ? React.createElement(
              'button',
              {
                type: 'button',
                'aria-label': stopLabel,
                'data-testid': 'stop-button',
                onClick: onStop,
              },
              stopLabel,
            )
          : React.createElement(
              'button',
              {
                type: 'button',
                'aria-label': sendLabel,
                'data-testid': 'send-button',
                onClick: async () => {
                  const ok = await onSend(value)
                  if (ok) setValue('')
                },
              },
              sendLabel,
            ),
      )
    },
  }
})

const webMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
const sharedMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
// 运行时 I18nProvider 是 shared + web 深合并；测试如果只塞 web，taskStatus 等
// 真实存在的键会被误报成 MISSING_MESSAGE，掩盖真正要防的裸键回归。
const messages = mergeMessages(sharedMessages as never, webMessages as never) as unknown as Record<
  string,
  unknown
>

import { MasterChatPanel } from '../MasterChatPanel'
import type { MasterChatPageContext } from '../master-chat-panel-types'
import { useAuthStore } from '@/stores/auth'

// 空态开口示例（2027-01-01 Y1-Q3-03 起）已收敛到共享词库，按角色与时段取三条；
// 期望值从同一份单源推导，不写死某一句旧文案（旧断言停在“盯竞品”，换代后不再是真判据）。
const starterLookup = (key: string): string => {
  const node = key
    .split('.')
    .reduce<unknown>(
      (acc, part) => (acc as Record<string, unknown> | undefined)?.[part],
      sharedMessages,
    )
  return typeof node === 'string' ? node : key
}

beforeEach(() => {
  // 游客态已由「历史对话 / 值班汇报 / 工作台」单独收口；这些主流程用例按已登录用户渲染。
  useAuthStore.setState({ isAuthenticated: true })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPanel(
  initialSessionId?: string,
  pageContext?: MasterChatPageContext | null,
  showPageContextCapsule = true,
  minimalWelcome = false,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <MasterChatPanel
            initialSessionId={initialSessionId}
            pageContext={pageContext}
            showPageContextCapsule={showPageContextCapsule}
            minimalWelcome={minimalWelcome}
          />
        </TooltipProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  )
}

describe('MasterChatPanel', () => {
  it('发送后显示总管回复，并把 session_id 带回下一轮', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({ url: u, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        const reply = { final_response: '已列出 2 个智能体', session_id: 'conv-master-1' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel()
    expect(screen.getByText(/我现在叫/)).toBeTruthy()
    expect(screen.getByText(/你专心做你的，有进展或需要你拿主意的事/)).toBeTruthy()
    const input = screen.getByPlaceholderText(/说说你今天想完成什么/)
    fireEvent.change(input, { target: { value: '列一下我的智能体' } })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('已列出 2 个智能体')
    const firstBody = calls.filter((call) => call.url.startsWith('/api/master/chat'))[0]?.body
    expect(firstBody).toMatchObject({
      message: '列一下我的智能体',
    })
    // 轮次预算由服务端唯一决定：前端再写一份，调预算就会漏改回旧上限。
    expect(firstBody).not.toHaveProperty('max_iterations')
    // 2026-12-16：对话里不再做 per-turn 的 model 覆盖 —— 选腿只剩人格档位一条路。
    expect(firstBody).not.toHaveProperty('model')

    fireEvent.change(input, { target: { value: '看最近一次运行' } })
    fireEvent.click(screen.getByTestId('send-button'))
    await waitFor(() => {
      const second = calls.filter((call) => call.url.includes('/api/master/chat'))[1]?.body
      expect(second).toMatchObject({
        message: '看最近一次运行',
        session_id: 'conv-master-1',
      })
    })
  })

  it('对话工具条的模型位接的是档位选择器，不再带 per-turn 模型覆盖', () => {
    const panel = readFileSync(
      join(process.cwd(), 'src/components/master/MasterChatPanel.tsx'),
      'utf8',
    )
    expect(panel).toContain('modelSlot={<MasterTierPicker')
    expect(panel).toContain("from './web-master-composer'")
    expect(panel).toContain('<WebMasterComposer')
    expect(panel).not.toContain('setModel(')
    const input = readFileSync(join(process.cwd(), 'src/components/chat/message-input.tsx'), 'utf8')
    // 通用 MessageInput 留出一个可替换的模型槽，默认仍是原来的 ModelSelector
    expect(input).toContain('{props.modelSlot ?? (')
  })
  it('页面上下文默认带上，胶囊显示当前页与可见提示', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({ url: u, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        const reply = { final_response: '收到', session_id: 'conv-context-1' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel(undefined, {
      pageName: '订单 #123',
      pathname: '/orders/123',
      heading: '订单详情',
      alert: '库存不足',
    })

    expect(screen.getByTestId('master-context-capsule').dataset.off).toBe('false')
    expect(screen.getByText('订单 #123')).toBeTruthy()
    expect(screen.getByText('库存不足')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '这页怎么办' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('收到', undefined, { timeout: 8000 })
    const body = calls.find((call) => call.url.includes('/api/master/chat'))?.body
    expect(String(body?.page_context)).toContain('当前页面：订单 #123（/orders/123）')
    expect(String(body?.page_context)).toContain('页面标题：订单详情')
    expect(String(body?.page_context)).toContain('页面提示：库存不足')
  })

  it('点 × 只撤下这一页的上下文，发送时不再带 page_context', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({ url: u, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        const reply = { final_response: '收到', session_id: 'conv-context-2' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel(undefined, {
      pageName: '订单 #123',
      pathname: '/orders/123',
      heading: '订单详情',
      alert: '库存不足',
    })

    fireEvent.click(screen.getByRole('button', { name: /这次不带「订单 #123」/ }))
    expect(screen.getByTestId('master-context-capsule').dataset.off).toBe('true')
    expect(screen.getByText('这次不带页面')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '先不聊这页' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('收到', undefined, { timeout: 8000 })
    const body = calls.find((call) => call.url.includes('/api/master/chat'))?.body
    expect(body).not.toHaveProperty('page_context')
  })

  it('点「恢复」后重新带上页面上下文', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({ url: u, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        const reply = { final_response: '收到', session_id: 'conv-context-3' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel(undefined, {
      pageName: '订单 #123',
      pathname: '/orders/123',
      heading: null,
      alert: null,
    })

    fireEvent.click(screen.getByRole('button', { name: /这次不带「订单 #123」/ }))
    fireEvent.click(screen.getByRole('button', { name: /重新带上「订单 #123」/ }))
    expect(screen.getByTestId('master-context-capsule').dataset.off).toBe('false')

    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '还是看看这页' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('收到', undefined, { timeout: 8000 })
    const body = calls.find((call) => call.url.includes('/api/master/chat'))?.body
    expect(String(body?.page_context)).toContain('当前页面：订单 #123（/orders/123）')
  })

  it('悬浮窗自己显示页面条时关掉胶囊，但请求体仍带 page_context', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({ url: u, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        const reply = { final_response: '收到', session_id: 'conv-context-4' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel(
      undefined,
      {
        pageName: '订单 #123',
        pathname: '/orders/123',
        heading: '订单详情',
        alert: null,
      },
      false,
    )

    expect(screen.queryByTestId('master-context-capsule')).toBeNull()

    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '这页怎么办' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('收到', undefined, { timeout: 8000 })
    const body = calls.find((call) => call.url.includes('/api/master/chat'))?.body
    expect(String(body?.page_context)).toContain('当前页面：订单 #123（/orders/123）')
  })

  it('空态三句例句是按钮，点一下直接发出去', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({
          url: u,
          body: JSON.parse(String(init?.body)) as Record<string, unknown>,
        })
        const reply = { final_response: '好的', session_id: 'conv-master-2' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel()
    // 开屏例句来自共享词库（按角色与时段取三条，默认角色开发者）：点一下走同一条发送链路。
    // 按钮只露 2-3 字短标签，无障碍名/悬停提示仍是完整提示词，发出去的也是完整那句话。
    const firstStarter = getMasterStarterPromptItems(starterLookup, { role: 'developer' })[0]!
    const firstButton = screen.getByRole('button', { name: firstStarter.prompt })
    expect(firstButton.textContent).toBe(firstStarter.label)
    expect(firstButton.getAttribute('data-tooltip')).toBe(firstStarter.prompt)
    fireEvent.click(firstButton)

    await screen.findByText('好的')
    const body = calls.filter((call) => call.url.includes('/api/master/chat'))[0]?.body
    expect(body).toMatchObject({ message: firstStarter.prompt })
  })

  it('minimalWelcome 时不重复渲染今日总账与开口示例，只留精简欢迎与能力地图', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => okEnvelope({ items: [], total: 0 })),
    )
    renderPanel(undefined, undefined, true, true)

    const firstStarter = getMasterStarterPromptItems(starterLookup, { role: 'developer' })[0]!
    expect(screen.queryByTestId('master-today-pending')).toBeNull()
    expect(screen.queryByRole('button', { name: firstStarter.prompt })).toBeNull()
    expect(screen.getByTestId('master-capability-map')).toBeTruthy()
  })

  it('刷新后按 session_id 回放历史消息和工具卡', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(String(url))
        return okEnvelope({
          session_id: 'conv-history-1',
          messages: [
            { role: 'user', content: '查一下健康', created_at: '2026-11-30T00:48:56.381Z' },
            {
              role: 'assistant',
              content: '健康检查完成',
              created_at: '2026-11-30T00:48:57.381Z',
              tool_calls: [
                {
                  tool: 'agent_ops',
                  arguments: { action: 'health' },
                  result: { ok: true },
                  ok: true,
                  duration_ms: 16,
                },
              ],
            },
          ],
        })
      }),
    )

    renderPanel('conv-history-1')

    await screen.findByText('健康检查完成')
    expect(screen.getByText('查一下健康')).toBeTruthy()
    expect(
      calls.some((url) => url.includes('/api/master/chat/history?session_id=conv-history-1')),
    ).toBe(true)
  })

  it('文档附件先转 markdown,正文走 attachment_context,不挤占 message 的 8000 字额度', async () => {
    const calls: Array<{ url: string; body?: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        calls.push({
          url: u,
          body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
        })
        if (u.includes('/convert-markdown')) {
          return okEnvelope({
            markdown: '第二季度营收 1200 万，环比 +12%',
            fileName: '季度报告.pdf',
          })
        }
        const reply = { final_response: '看完了，营收环比增长 12%', session_id: 'conv-attach-1' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel()
    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '帮我看下这份报告' },
    })
    fireEvent.click(screen.getByTestId('send-with-document'))

    await screen.findByText('看完了，营收环比增长 12%')

    // 1. 真的走了服务端文档解析,不在前端硬解 PDF
    expect(calls.some((call) => call.url.includes('/api/files/f-doc-1/convert-markdown'))).toBe(
      true,
    )
    // 2. 正文进独立字段,message 保持用户原话(否则 8000 字上限会把正文截掉)
    const chatCall = calls.find(
      (call) => call.url.includes('/api/master/chat') && call.body?.message === '帮我看下这份报告',
    )
    expect(chatCall, '找不到带附件上下文的那次 /api/master/chat 调用').toBeTruthy()
    expect(String(chatCall?.body?.attachment_context)).toContain('第二季度营收 1200 万')
    expect(String(chatCall?.body?.message)).not.toContain('第二季度营收')
    // 3. 用户气泡带上文件名,这一轮发了什么一眼可见
    expect(screen.getByText(/季度报告\.pdf/)).toBeTruthy()
  })

  it('图片附件不全静默:明确说读不到,并给出可走的路', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const u = String(url)
        calls.push(u)
        const reply = { final_response: '收到', session_id: 'conv-img-1' }
        if (u.includes('/chat/stream')) return sseFinal(reply)
        return okEnvelope(reply)
      }),
    )

    renderPanel()
    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '看这张图' },
    })
    fireEvent.click(screen.getByTestId('send-with-image'))

    await screen.findByText('收到', undefined, { timeout: 8000 })
    // 图片不调文档解析(调了也只会 422),而是直接给可行动的说明
    expect(calls.some((url) => url.includes('/convert-markdown'))).toBe(false)
    expect(screen.getByText(/图片暂时读不到内容/)).toBeTruthy()
    expect(screen.getByText(/工作区后告诉我路径/)).toBeTruthy()
  })

  it('历史抽屉:列出会话,点一条能切过去并回填那一段的消息', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const u = String(url)
        if (u.includes('/chat/sessions')) {
          return okEnvelope({
            total: 2,
            sessions: [
              {
                session_id: 'master-1',
                title: '整理周报',
                last_message: '已整理完',
                updated_at: '2026-12-02T10:00:00Z',
              },
              {
                session_id: 'master-2',
                title: '核对运行账本',
                last_message: '三个任务在跑',
                updated_at: '2026-12-01T10:00:00Z',
              },
            ],
          })
        }
        if (u.includes('/chat/history')) {
          return okEnvelope({
            session_id: 'master-1',
            messages: [
              {
                role: 'user',
                content: '上周的进度怎么样',
                created_at: '2026-12-02T10:00:00Z',
              },
              {
                role: 'assistant',
                content: '周报已经整理好了',
                created_at: '2026-12-02T10:00:05Z',
              },
            ],
          })
        }
        return okEnvelope({})
      }),
    )

    renderPanel()
    fireEvent.click(screen.getByText('历史对话'))

    await screen.findByText('整理周报')
    expect(screen.getByText('核对运行账本')).toBeTruthy()

    fireEvent.click(screen.getByText('整理周报'))

    // 切过去之后必须真的加载了那一段,而不是停在一个空面板
    await screen.findByText('上周的进度怎么样')
    expect(screen.getByText('周报已经整理好了')).toBeTruthy()
  })

  it('O74 历史抽屉搜索:按标题/内容客户端过滤,不打额外接口', async () => {
    const sessionCalls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const u = String(url)
        if (u.includes('/chat/sessions')) {
          sessionCalls.push(u)
          return okEnvelope({
            total: 2,
            sessions: [
              {
                session_id: 'master-1',
                title: '整理周报',
                last_message: '已整理完',
                updated_at: '2026-12-02T10:00:00Z',
              },
              {
                session_id: 'master-2',
                title: '核对运行账本',
                last_message: '三个任务在跑',
                updated_at: '2026-12-01T10:00:00Z',
              },
            ],
          })
        }
        return okEnvelope({})
      }),
    )

    renderPanel()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')
    expect(screen.getByText('核对运行账本')).toBeTruthy()

    // 输入关键词:只留命中的那条,另一条消失
    fireEvent.change(screen.getByLabelText('搜索历史对话'), { target: { value: '周报' } })
    expect(screen.getByText('整理周报')).toBeTruthy()
    expect(screen.queryByText('核对运行账本')).toBeNull()
    // 搜索是客户端过滤,不该再发会话列表请求
    expect(sessionCalls.length).toBe(1)

    // 清空后两条都回来
    fireEvent.click(screen.getByLabelText('清空搜索'))
    expect(screen.getByText('核对运行账本')).toBeTruthy()
  })

  it('O74 历史抽屉改名:行内输入回车发 PATCH,成功后退出改名态', async () => {
    const patchCalls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const u = String(url)
        if (u.includes('/chat/sessions') && init?.method === 'PATCH') {
          patchCalls.push({
            url: u,
            body: JSON.parse(String(init.body)) as Record<string, unknown>,
          })
          return okEnvelope({ session_id: 'master-1', title: '本周周报' })
        }
        if (u.includes('/chat/sessions')) {
          return okEnvelope({
            total: 1,
            sessions: [
              {
                session_id: 'master-1',
                title: '整理周报',
                last_message: '已整理完',
                updated_at: '2026-12-02T10:00:00Z',
              },
            ],
          })
        }
        return okEnvelope({})
      }),
    )

    renderPanel()
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('整理周报')

    // 点改名按钮 → 行内输入出现(不是原生 prompt)
    fireEvent.click(screen.getByRole('button', { name: '重命名「整理周报」' }))
    const input = screen.getByLabelText('会话新名称')
    fireEvent.change(input, { target: { value: '本周周报' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() => {
      expect(patchCalls.length).toBe(1)
    })
    expect(patchCalls[0]?.url).toContain('/api/master/chat/sessions/master-1')
    expect(patchCalls[0]?.body).toMatchObject({ title: '本周周报' })
    // 成功后退出改名态:输入框消失
    await waitFor(() => {
      expect(screen.queryByLabelText('会话新名称')).toBeNull()
    })
  })

  it('失败时明确说失败，不伪造成功', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const u = String(url)
        if (u.includes('/chat/stream')) {
          // 流式先失败：error 事件是业务结论，组件拿到后应回落非流式，而不是重连。
          const payload = `event: error\ndata: ${JSON.stringify({ message: '上游不可用' })}\n\n`
          const stream = new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(payload))
              controller.close()
            },
          })
          return Promise.resolve({
            ok: true,
            status: 200,
            headers: new Headers({ 'content-type': 'text/event-stream' }),
            body: stream,
            text: () => Promise.resolve(payload),
            json: () => Promise.resolve({}),
          } as unknown as Response)
        }
        return failEnvelope('删除需要你确认', 403)
      }),
    )

    renderPanel()
    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '删除 writer' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    const failures = await screen.findAllByText(/调用失败/)
    expect(failures.length).toBeGreaterThan(0)
    // 内部 errorCode / HTTP 状态码不上屏：用户只该看到一句能懂的话。
    expect(screen.queryByText(/HTTP 403/)).toBeNull()
  })

  it('历史会话读取失败时退回上一段并提示，不把正在看的对话清空', async () => {
    const fetchMock = vi.fn((url: string) => {
      const u = String(url)
      if (u.includes('/chat/sessions')) {
        return okEnvelope({
          total: 2,
          sessions: [
            {
              session_id: 'master-1',
              title: '上一段对话',
              last_message: '还在跑',
              updated_at: '2026-12-02T10:00:00Z',
            },
            {
              session_id: 'master-2',
              title: '读不出来的那段',
              last_message: '内容暂时取不到',
              updated_at: '2026-12-01T10:00:00Z',
            },
          ],
        })
      }
      if (u.includes('/chat/history') && u.includes('master-2')) {
        return failEnvelope('历史记录暂时不可用', 400)
      }
      if (u.includes('/chat/history') && u.includes('master-1')) {
        return okEnvelope({
          session_id: 'master-1',
          messages: [
            {
              role: 'user',
              content: '上一段的问题还在屏幕上',
              created_at: '2026-12-02T10:00:00Z',
            },
          ],
        })
      }
      return okEnvelope({})
    })
    vi.stubGlobal('fetch', fetchMock)

    renderPanel('master-1')
    await screen.findByText('上一段的问题还在屏幕上')
    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('读不出来的那段')
    fireEvent.click(screen.getByText('读不出来的那段'))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some((call) => String(call[0]).includes('session_id=master-2')),
      ).toBe(true),
    )
    // 失败不能让画面变空：上一段的内容与当前会话都要退回来
    await waitFor(() => expect(screen.getByText('上一段的问题还在屏幕上')).toBeTruthy())
  })

  it('切回看过的会话先用本地快照立刻显示，不等历史接口返回', async () => {
    let historyOneCalls = 0
    const never = new Promise<never>(() => {})
    const fetchMock = vi.fn((url: string) => {
      const u = String(url)
      if (u.includes('/chat/sessions')) {
        return okEnvelope({
          total: 2,
          sessions: [
            {
              session_id: 'master-1',
              title: '会话甲',
              last_message: '甲的历史消息',
              updated_at: '2026-12-02T10:00:00Z',
            },
            {
              session_id: 'master-2',
              title: '会话乙',
              last_message: '乙的历史消息',
              updated_at: '2026-12-01T10:00:00Z',
            },
          ],
        })
      }
      if (u.includes('/chat/history') && u.includes('master-1')) {
        historyOneCalls += 1
        // 第二次是切回后的后台校对：故意悬住，证明画面来自内存快照而不是等它回包。
        if (historyOneCalls > 1) return never
        return okEnvelope({
          session_id: 'master-1',
          messages: [
            {
              role: 'user',
              content: '甲的历史消息',
              created_at: '2026-12-02T10:00:00Z',
            },
          ],
        })
      }
      if (u.includes('/chat/history') && u.includes('master-2')) {
        return okEnvelope({
          session_id: 'master-2',
          messages: [
            {
              role: 'user',
              content: '乙的历史消息',
              created_at: '2026-12-01T10:00:00Z',
            },
          ],
        })
      }
      return okEnvelope({})
    })
    vi.stubGlobal('fetch', fetchMock)

    renderPanel('master-1')
    await screen.findByText('甲的历史消息')

    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('会话乙')
    fireEvent.click(screen.getByText('会话乙'))
    await screen.findByText('乙的历史消息')

    fireEvent.click(screen.getByText('历史对话'))
    await screen.findByText('会话甲')
    fireEvent.click(screen.getByText('会话甲'))

    // 同步断言：后台历史接口还悬着，但旧会话已经用快照回填到画面。
    expect(screen.getByText('甲的历史消息')).toBeTruthy()
    await waitFor(() => expect(historyOneCalls).toBeGreaterThanOrEqual(2))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
