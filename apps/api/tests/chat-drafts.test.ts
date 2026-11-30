// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'

const state = vi.hoisted(() => ({
  rows: new Map<string, string>(),
  deletes: 0,
}))

vi.mock('../src/db/user-preferences-queries.js', () => ({
  USER_PREFERENCE_GROUPS: { chatDraft: 'chat_draft' },
  findUserPreferences: async () => ({
    list: [...state.rows.entries()].map(([key, value]) => ({ key, value })),
    total: state.rows.size,
  }),
  upsertUserPreference: async (_userId: string, _group: string, key: string, value: string) => {
    state.rows.set(key, value)
    return { key, value }
  },
  deleteUserPreference: async (_userId: string, _group: string, key: string) => {
    state.deletes += 1
    return state.rows.delete(key)
  },
}))

vi.mock('../src/plugins/auth.js', () => ({
  authenticate: async (request: { userId?: string }) => {
    request.userId = '11111111-1111-4111-8111-111111111111'
  },
  checkAuth: async (request: { userId?: string }) => {
    request.userId = '11111111-1111-4111-8111-111111111111'
    return true
  },
}))

import { chatDraftRoutes } from '../src/routes/chat-drafts.js'

const CONVERSATION_ID = '22222222-2222-4222-8222-222222222222'

function buildServer() {
  const server = Fastify()
  server.register(chatDraftRoutes, { prefix: '/api/chat/drafts' })
  return server
}

describe('chat drafts route', () => {
  beforeEach(() => {
    state.rows.clear()
    state.deletes = 0
  })

  it('新会话草稿写入后可从另一个端按 draftKey=new 读回', async () => {
    const server = buildServer()
    const saved = await server.inject({
      method: 'PUT',
      url: '/api/chat/drafts',
      payload: { draftKey: 'new', text: '换端可见的草稿', source: 'web' },
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.json().data.draft.text).toBe('换端可见的草稿')

    const read = await server.inject({
      method: 'GET',
      url: '/api/chat/drafts?draftKey=new',
    })
    expect(read.statusCode).toBe(200)
    expect(read.json().data.draft).toMatchObject({
      text: '换端可见的草稿',
      source: 'web',
    })
  })

  it('按 conversationId 分桶，互不串稿', async () => {
    const server = buildServer()
    await server.inject({
      method: 'PUT',
      url: '/api/chat/drafts',
      payload: { conversationId: CONVERSATION_ID, text: '会话 A', source: 'rn' },
    })
    const other = await server.inject({
      method: 'GET',
      url: '/api/chat/drafts?draftKey=new',
    })
    expect(other.json().data.draft.text).toBe('')

    const own = await server.inject({
      method: 'GET',
      url: `/api/chat/drafts?conversationId=${CONVERSATION_ID}`,
    })
    expect(own.json().data.draft.text).toBe('会话 A')
  })

  it('空文本且无附件 = 删除草稿，不落空记录', async () => {
    const server = buildServer()
    await server.inject({
      method: 'PUT',
      url: '/api/chat/drafts',
      payload: { draftKey: 'new', text: '待删', source: 'miniapp' },
    })
    const cleared = await server.inject({
      method: 'PUT',
      url: '/api/chat/drafts',
      payload: { draftKey: 'new', text: '   ', attachments: [] },
    })
    expect(cleared.statusCode).toBe(200)
    expect(state.deletes).toBe(1)
    expect(state.rows.has('new')).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
