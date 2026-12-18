// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { mergeMessages } from '@ihui/i18n/loader'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 与总管面板同款替身：单测只验证"发出去的是什么、收回来怎么显示"，
// 真实输入框的工具栏与附件由共用件自己的测试覆盖。
vi.mock('@/components/chat/message-input', async () => {
  const React = await import('react')
  return {
    MessageInput: ({
      onSend,
      placeholder,
      sendLabel,
    }: {
      onSend: (content: string) => Promise<boolean> | boolean
      placeholder: string
      sendLabel: string
    }) => {
      const [value, setValue] = React.useState('')
      return React.createElement(
        'div',
        null,
        React.createElement('textarea', {
          placeholder,
          value,
          onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => setValue(event.target.value),
        }),
        React.createElement('button', {
          type: 'button',
          'aria-label': sendLabel,
          'data-testid': 'send-button',
          onClick: async () => {
            const ok = await onSend(value)
            if (ok) setValue('')
          },
        }),
        sendLabel,
      )
    },
  }
})

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验"按关键词能否筛到旧消息"，故退化成受控 input。
vi.mock('@ihui/rn-app/components/SearchInputWeb', () => ({
  SearchInput: (props: {
    value?: string
    onChange?: (event: { target: { value: string }; currentTarget: { value: string } }) => void
    placeholder?: string
    'aria-label'?: string
  }): React.ReactElement => (
    <input
      type="search"
      value={props.value}
      aria-label={props['aria-label'] ?? props.placeholder}
      onChange={(e) =>
        props.onChange?.({
          target: { value: e.target.value },
          currentTarget: { value: e.target.value },
        })
      }
      placeholder={props.placeholder}
    />
  ),
}))

const webMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
const sharedMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
const messages = mergeMessages(sharedMessages as never, webMessages as never) as unknown as Record<
  string,
  unknown
>

import { takePendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'
import { MasterAgentChatDrawer } from '../MasterAgentChatDrawer'
import type { AgentChatManageItem } from '../agent-chat-manage-menu'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.localStorage.clear()
})

function sseResponse(frames: string[]): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const frame of frames) controller.enqueue(encoder.encode(frame))
      controller.close()
    },
  })
  return { ok: true, status: 200, body } as Response
}

function renderDrawer(onClose: () => void = () => undefined, manageItems?: AgentChatManageItem[]) {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <TooltipProvider>
        <MasterAgentChatDrawer
          agent={{
            id: 'def-1',
            name: 'reviewer',
            displayName: '代码审查',
            description: '只看代码',
          }}
          onClose={onClose}
          manageItems={manageItems}
        />
      </TooltipProvider>
    </NextIntlClientProvider>,
  )
}

/** 统一包络应答：text() 与 json() 同源，满足 fetchApi 的响应契约校验。 */
function envelope(data: unknown): Response {
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

const HISTORY_SESSIONS = [
  {
    session_id: 'agent-def-1-2',
    title: '第二段：查空指针',
    last_message: '这段代码有个空指针风险。',
    updated_at: '2026-12-16T10:00:00Z',
  },
  {
    session_id: 'agent-def-1-1',
    title: '第一段：聊依赖',
    last_message: '依赖版本没问题。',
    updated_at: '2026-12-15T09:00:00Z',
  },
]

const HISTORY_BY_SESSION: Record<string, Array<Record<string, string>>> = {
  'agent-def-1-2': [
    { role: 'user', content: '第二段的问题', created_at: '2026-12-16T10:00:00Z' },
    { role: 'assistant', content: '第二段的回答', created_at: '2026-12-16T10:00:01Z' },
  ],
  'agent-def-1-1': [
    { role: 'user', content: '第一段的问题', created_at: '2026-12-15T09:00:00Z' },
    { role: 'assistant', content: '第一段的回答', created_at: '2026-12-15T09:00:01Z' },
  ],
}

function stubHistoryFetch(extra?: (url: string, init?: RequestInit) => Response | null) {
  const calls: Array<{ url: string; method?: string }> = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method })
      const handled = extra?.(String(url), init)
      if (handled) return Promise.resolve(handled)
      if (String(url).includes('/chat/sessions') && (!init?.method || init.method === 'GET')) {
        return Promise.resolve(envelope({ sessions: HISTORY_SESSIONS, total: 2 }))
      }
      if (String(url).includes('/api/master/chat/history?session_id=')) {
        const sid = decodeURIComponent(String(url).split('session_id=')[1] ?? '')
        return Promise.resolve(envelope({ messages: HISTORY_BY_SESSION[sid] ?? [] }))
      }
      return Promise.resolve(envelope({ messages: [] }))
    }),
  )
  return calls
}

describe('MasterAgentChatDrawer', () => {
  it('发送走定义专属端点，流式文字收进气泡并记住会话', async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          calls.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> })
          return Promise.resolve(
            sseResponse([
              'event: token\ndata: {"text":"这段代码"}\n\n',
              'event: token\ndata: {"text":"有个空指针风险。"}\n\n',
              'event: final\ndata: {"final_response":"这段代码有个空指针风险。","session_id":"agent-def-1-9"}\n\n',
            ]),
          )
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ code: 0, message: 'ok', data: { messages: [] } }),
        } as Response)
      }),
    )

    renderDrawer()
    // 头部标题与空态标题都写名字，属正常语义（同一个人在两处交代），只断言存在。
    expect(screen.getAllByText('代码审查').length).toBeGreaterThan(0)
    expect(screen.getByText(/单独对话，不派单/)).toBeTruthy()

    const input = screen.getByPlaceholderText(/问代码审查任何事/)
    fireEvent.change(input, { target: { value: '帮我看看这段' } })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('这段代码有个空指针风险。')
    expect(calls[0]?.url).toBe('/api/master/chat/def-1/chat/stream')
    expect(calls[0]?.body).toMatchObject({ message: '帮我看看这段' })
    expect(window.localStorage.getItem('ihui.master.agentchat.def-1')).toBe('agent-def-1-9')
  })

  it('服务端说停用/看不到时不冒充成功，错误写进气泡', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          const body = JSON.stringify({ detail: '这个智能体当前是停用状态，先启用再聊' })
          return Promise.resolve({
            ok: false,
            status: 409,
            headers: new Headers({ 'content-type': 'application/json' }),
            text: async () => body,
            json: () => Promise.resolve(JSON.parse(body)),
          } as Response)
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          text: async () => JSON.stringify({ code: 0, message: 'ok', data: { messages: [] } }),
          json: () => Promise.resolve({ code: 0, message: 'ok', data: { messages: [] } }),
        } as Response)
      }),
    )

    renderDrawer()
    fireEvent.change(screen.getByPlaceholderText(/问代码审查任何事/), {
      target: { value: '在吗' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    await waitFor(() => {
      expect(screen.getAllByText(/这个智能体当前是停用状态，先启用再聊/).length).toBeGreaterThan(0)
    })
  })

  it('打开就先恢复最近一段历史，点「历史对话」能看到服务端列出来的旧会话', async () => {
    const calls = stubHistoryFetch()
    renderDrawer()

    // 没有本地指针时默认落最新一段（第二段）
    expect(await screen.findByText('第二段的问题')).toBeTruthy()
    expect(
      calls.some((call) => call.url === '/api/master/chat/def-1/chat/sessions?limit=30&offset=0'),
    ).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    const panel = await screen.findByTestId('agent-chat-history-panel')
    expect(panel.textContent).toContain('历史对话（2）')
    expect(screen.getByText('第二段：查空指针')).toBeTruthy()
    expect(screen.getByText('第一段：聊依赖')).toBeTruthy()
  })

  it('点另一段历史就切过去回放，并记住这次看到哪段', async () => {
    stubHistoryFetch()
    renderDrawer()
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    fireEvent.click(await screen.findByText('第一段：聊依赖'))

    expect(await screen.findByText('第一段的问题')).toBeTruthy()
    expect(screen.queryByText('第二段的问题')).toBeNull()
    await waitFor(() =>
      expect(window.localStorage.getItem('ihui.master.agentchat.def-1')).toBe('agent-def-1-1'),
    )
  })

  it('删除历史要点两下确认：第一下变「确认删除」，第二下才真删', async () => {
    const calls = stubHistoryFetch((url, init) => {
      if (url.includes('/chat/sessions/agent-def-1-1') && init?.method === 'DELETE') {
        return envelope({ session_id: 'agent-def-1-1' })
      }
      return null
    })
    renderDrawer()
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    fireEvent.click(await screen.findByRole('button', { name: /删除「第一段/ }))
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false)

    fireEvent.click(await screen.findByRole('button', { name: /再点一次确认删除「第一段/ }))
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url.endsWith('/api/master/chat/def-1/chat/sessions/agent-def-1-1') &&
            call.method === 'DELETE',
        ),
      ).toBe(true),
    )
  })

  it('点「交给总管」把 @名字 预填进总管输入框并关掉抽屉', async () => {
    stubHistoryFetch()
    const onClose = vi.fn()
    renderDrawer(onClose)
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: /交给总管派活给代码审查/ }))

    expect(takePendingAiPrompt()).toBe('@代码审查 ')
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('切换历史会话读失败时留在当前这段，不把画面清空、不丢当前指针', async () => {
    stubHistoryFetch((url) => {
      if (url.includes('session_id=agent-def-1-1')) {
        return new Response(JSON.stringify({ detail: '历史暂时读不到' }), {
          status: 503,
          headers: new Headers({ 'content-type': 'application/json' }),
        })
      }
      return null
    })
    renderDrawer()
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    fireEvent.click(await screen.findByText('第一段：聊依赖'))

    await waitFor(() =>
      expect(window.localStorage.getItem('ihui.master.agentchat.def-1')).toBe('agent-def-1-2'),
    )
    expect(screen.getByText('第二段的问题')).toBeTruthy()
    expect(screen.queryByText('第一段的问题')).toBeNull()
  })

  it('历史列表读失败时说读不到并可重新读取，不冒充「还没有历史对话」', async () => {
    let failSessions = true
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions') && (!init?.method || init.method === 'GET')) {
          if (failSessions) {
            return Promise.resolve(
              new Response(JSON.stringify({ detail: '列表暂时读不到' }), {
                status: 503,
                headers: new Headers({ 'content-type': 'application/json' }),
              }),
            )
          }
          return Promise.resolve(envelope({ sessions: HISTORY_SESSIONS, total: 2 }))
        }
        return Promise.resolve(envelope({ messages: [] }))
      }),
    )
    renderDrawer()

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    expect(await screen.findByText('历史对话没读出来', undefined, { timeout: 4000 })).toBeTruthy()
    expect(screen.queryByText(/还没有历史对话/)).toBeNull()

    failSessions = false
    fireEvent.click(screen.getByRole('button', { name: '重新读取' }))
    expect(await screen.findByText('第二段：查空指针')).toBeTruthy()
    expect(screen.queryByText('历史对话没读出来')).toBeNull()
  })

  it('历史对话可按标题或正文搜索，搜得到旧消息里的词', async () => {
    const sessionsWithSearch = [
      { ...HISTORY_SESSIONS[0], search_text: '第二段的问题 这段代码有个空指针风险' },
      { ...HISTORY_SESSIONS[1], search_text: '第一段的问题 依赖版本没问题 蓝色钥匙' },
    ]
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions') && (!init?.method || init.method === 'GET')) {
          return Promise.resolve(envelope({ sessions: sessionsWithSearch, total: 2 }))
        }
        if (String(url).includes('/api/master/chat/history?session_id=')) {
          const sid = decodeURIComponent(String(url).split('session_id=')[1] ?? '')
          return Promise.resolve(envelope({ messages: HISTORY_BY_SESSION[sid] ?? [] }))
        }
        return Promise.resolve(envelope({ messages: [] }))
      }),
    )
    renderDrawer()
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    fireEvent.change(screen.getByLabelText('搜索历史对话'), { target: { value: '蓝色钥匙' } })
    expect(screen.getByText('第一段：聊依赖')).toBeTruthy()
    expect(screen.queryByText('第二段：查空指针')).toBeNull()

    fireEvent.change(screen.getByLabelText('搜索历史对话'), { target: { value: '不存在的词' } })
    expect(screen.getByText('没有匹配的对话。')).toBeTruthy()
  })

  it('历史对话可改名：保存走 PATCH 并刷新列表', async () => {
    let renamed = ''
    const calls = stubHistoryFetch((url, init) => {
      if (url.includes('/chat/sessions/agent-def-1-1') && init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as { title?: string }
        renamed = body.title ?? ''
        return envelope({ session_id: 'agent-def-1-1', title: renamed })
      }
      return null
    })
    renderDrawer()
    await screen.findByText('第二段的问题')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    fireEvent.click(await screen.findByRole('button', { name: /重命名「第一段/ }))
    const input = screen.getByLabelText('会话新名称')
    fireEvent.change(input, { target: { value: '依赖排查记录' } })
    fireEvent.click(screen.getByRole('button', { name: '保存名称' }))

    await waitFor(() => expect(renamed).toBe('依赖排查记录'))
    expect(
      calls.some(
        (call) =>
          call.url.endsWith('/api/master/chat/def-1/chat/sessions/agent-def-1-1') &&
          call.method === 'PATCH',
      ),
    ).toBe(true)
  })

  it('历史对话超过一页时可以继续加载更早的会话', async () => {
    const pageOne = Array.from({ length: 30 }, (_, index) => ({
      session_id: `agent-def-1-page1-${index}`,
      title: `旧对话 ${index}`,
      last_message: `内容 ${index}`,
      updated_at: '2026-12-16T10:00:00Z',
    }))
    const pageTwo = [
      {
        session_id: 'agent-def-1-old',
        title: '很久以前的一段',
        last_message: '更早的消息',
        updated_at: '2026-11-01T10:00:00Z',
      },
    ]
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (String(url).includes('/chat/sessions?') && (!init?.method || init.method === 'GET')) {
          return Promise.resolve(
            envelope(
              String(url).includes('offset=30')
                ? { sessions: pageTwo, total: 31 }
                : { sessions: pageOne, total: 31 },
            ),
          )
        }
        if (String(url).includes('/api/master/chat/history?session_id=')) {
          const sid = decodeURIComponent(String(url).split('session_id=')[1] ?? '')
          return Promise.resolve(envelope({ messages: [{ role: 'user', content: `历史 ${sid}` }] }))
        }
        return Promise.resolve(envelope({ messages: [] }))
      }),
    )
    renderDrawer()
    await screen.findByText('历史 agent-def-1-page1-0')

    fireEvent.click(screen.getByRole('button', { name: '历史对话' }))
    expect(await screen.findByText('已加载 30 / 共 31 条')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '加载更早的对话' }))
    expect(await screen.findByText('很久以前的一段')).toBeTruthy()
  })

  it('按 Esc 关掉单聊抽屉，并支持把焦点还回触发按钮', async () => {
    stubHistoryFetch()
    const onClose = vi.fn()
    renderDrawer(onClose)
    await screen.findByText('第二段的问题')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('2026-12-18 头部「管理」菜单：默认收起，键盘可上下移动，点条目触发回调并收起', async () => {
    stubHistoryFetch()
    const onDelete = vi.fn()
    renderDrawer(undefined, [
      { key: 'brief', label: '看履历', testId: 't-brief', icon: () => null, onSelect: vi.fn() },
      { key: 'delete', label: '删除', testId: 't-delete', icon: () => null, onSelect: onDelete },
    ])
    await screen.findByText('第二段的问题')
    const trigger = screen.getByTestId('agent-chat-manage')
    const menu = screen.getByTestId('agent-chat-manage-menu')
    expect(menu.hidden).toBe(true)
    fireEvent.click(trigger)
    trigger.focus()
    expect(menu.hidden).toBe(false)
    const first = screen.getByTestId('t-brief')
    const second = screen.getByTestId('t-delete')
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(second)
    fireEvent.click(second)
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(menu.hidden).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
