import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useMasterChat } from '../use-master-chat'
import type { MasterChatStorage, MasterRequest } from '../master-chat-types'

function memoryStorage(): MasterChatStorage {
  const map = new Map<string, string>()
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value)
    },
    removeItem: async (key) => {
      map.delete(key)
    },
  }
}

describe('useMasterChat 跨端请求与落气泡', () => {
  it('请求体与 Web 同源：带 master_name 与 page_context，auto 模型不落请求体', async () => {
    let captured = ''
    const request = vi.fn(async () => ({ success: true, data: {} })) as unknown as MasterRequest
    const stream = async (req: { body: string; onChunk: (text: string) => void }) => {
      captured = req.body
      req.onChunk('event: token\ndata: {"text":"我看看"}\n\n')
      req.onChunk('event: stage\ndata: {"stage":"tool_call","tools":["agent_ops"]}\n\n')
      req.onChunk('event: token\ndata: {"text":"查到了"}\n\n')
      req.onChunk(
        'event: final\ndata: {"final_response":"查到了，今天有三条资讯","session_id":"s-1"}\n\n',
      )
    }
    const { result } = renderHook(() =>
      useMasterChat({
        request,
        stream,
        storage: memoryStorage(),
        apiBase: '/master',
        masterName: '总管',
        model: 'auto',
        pageContext: { pageName: '资讯台', pathname: '/news' },
      }),
    )

    await act(async () => {
      await result.current.send('帮我看看资讯')
    })

    expect(JSON.parse(captured)).toEqual({
      message: '帮我看看资讯',
      master_name: '总管',
      page_context: '当前页面：资讯台（/news）',
    })
    await waitFor(() => expect(result.current.sending).toBe(false))
    expect(result.current.sessionId).toBe('s-1')
    expect(result.current.messages.map((item) => [item.role, item.content])).toEqual([
      ['user', '帮我看看资讯'],
      ['assistant', '查到了，今天有三条资讯'],
    ])
  })
})
