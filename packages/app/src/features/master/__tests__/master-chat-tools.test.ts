// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { projectHistory } from '../master-chat-feed'
import { runStreamReply } from '../master-chat-stream'
import type { MasterToolCallView } from '../master-chat-types'

describe('RN 总管工具回执投影', () => {
  it('历史行带 tool_calls 与 created_at 时原样折进消息', () => {
    const out = projectHistory([
      { role: 'user', content: '查一下智能体', created_at: '2026-12-23T01:00:00.000Z' },
      {
        role: 'assistant',
        content: '查到了',
        created_at: '2026-12-23T01:00:01.000Z',
        tool_calls: [{ tool: 'agent_registry', arguments: {}, result: { ok: true }, ok: true }],
      },
    ])
    expect(out).toHaveLength(2)
    expect(out[0]?.createdAt).toBe(Date.parse('2026-12-23T01:00:00.000Z'))
    expect(out[1]?.toolCalls?.[0]).toMatchObject({
      toolName: 'agent_registry',
      status: 'success',
      isError: false,
    })
  })

  it('流式 final 帧带 tool_calls 时通过 onTools 回调', async () => {
    const seen: MasterToolCallView[][] = []
    await runStreamReply({
      apiBase: '/v1/ai/master',
      body: '{}',
      stream: async (req) => {
        req.onChunk(
          'event: final\ndata: {"session_id":"s1","final_response":"好的","tool_calls":[{"tool":"agent_ops","arguments":{},"result":{"ok":true},"ok":true}]}\n\n',
        )
      },
      flush: () => {},
      onSession: () => {},
      onTools: (tools) => seen.push(tools),
      isAlive: () => true,
    })
    expect(seen).toHaveLength(1)
    expect(seen[0]?.[0]).toMatchObject({ toolName: 'agent_ops', status: 'success' })
  })
})