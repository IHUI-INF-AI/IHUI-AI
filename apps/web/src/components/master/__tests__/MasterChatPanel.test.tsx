// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { mergeMessages } from '@ihui/i18n/loader'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
}))

// MessageInput 是整仓共用件,单测只替身其 DOM 外壳,验证总管发送契约与清稿行为;
// 真实共用件的工具栏/附件/流式态由 E2E 验收,避免在单测里拉起整条聊天运行时。
vi.mock('@/components/chat/message-input', async () => {
  const React = await import('react')
  return {
    MessageInput: ({
      onSend,
      onStop,
      isStreaming,
      placeholder,
      sendLabel,
      stopLabel,
    }: {
      onSend: (content: string) => Promise<boolean> | boolean
      onStop: () => void
      isStreaming: boolean
      placeholder: string
      sendLabel: string
      stopLabel: string
    }) => {
      const [value, setValue] = React.useState('')
      return React.createElement(
        'div',
        null,
        React.createElement('textarea', {
          placeholder,
          value,
          onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
            setValue(event.target.value),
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
const messages = mergeMessages(
  sharedMessages as never,
  webMessages as never,
) as unknown as Record<string, unknown>

import { MasterChatPanel } from '../MasterChatPanel'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderPanel(initialSessionId?: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <MasterChatPanel initialSessionId={initialSessionId} />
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
        calls.push({ url, body: JSON.parse(String(init?.body)) as Record<string, unknown> })
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              data: { final_response: '已列出 2 个智能体', session_id: 'conv-master-1' },
            }),
        } as Response)
      }),
    )

    renderPanel()
    expect(screen.getByText('嗨，我是总管！')).toBeTruthy()
    expect(screen.getByText(/你专心做你的，有进展或需要你拿主意的事/)).toBeTruthy()
    const input = screen.getByPlaceholderText(/说说你今天想完成什么/)
    fireEvent.change(input, { target: { value: '列一下我的智能体' } })
    fireEvent.click(screen.getByTestId('send-button'))

    await screen.findByText('已列出 2 个智能体')
    expect(calls.filter((call) => call.url === '/api/master/chat')[0]?.body).toMatchObject({
      message: '列一下我的智能体',
      max_iterations: 6,
    })

    fireEvent.change(input, { target: { value: '看最近一次运行' } })
    fireEvent.click(screen.getByTestId('send-button'))
    await waitFor(() => {
      expect(calls.filter((call) => call.url === '/api/master/chat')[1]?.body).toMatchObject({
        message: '看最近一次运行',
        session_id: 'conv-master-1',
      })
    })
  })

  it('刷新后按 session_id 回放历史消息和工具卡', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(String(url))
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              data: {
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
              },
            }),
        } as Response)
      }),
    )

    renderPanel('conv-history-1')

    await screen.findByText('健康检查完成')
    expect(screen.getByText('查一下健康')).toBeTruthy()
    expect(calls.some((url) => url.includes('/api/master/chat/history?session_id=conv-history-1'))).toBe(
      true,
    )
  })

  it('失败时显示错误码，不伪造成功', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ ok: false, status: 403, json: () => Promise.resolve({}) } as Response),
      ),
    )

    renderPanel()
    fireEvent.change(screen.getByPlaceholderText(/说说你今天想完成什么/), {
      target: { value: '删除 writer' },
    })
    fireEvent.click(screen.getByTestId('send-button'))

    const failures = await screen.findAllByText(/调用失败：HTTP 403/)
    expect(failures.length).toBeGreaterThan(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
