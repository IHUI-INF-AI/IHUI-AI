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

import { MasterAgentChatDrawer } from '../MasterAgentChatDrawer'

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

function renderDrawer() {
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
          onClose={() => undefined}
        />
      </TooltipProvider>
    </NextIntlClientProvider>,
  )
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
