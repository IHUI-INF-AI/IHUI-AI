// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import React from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  fetchApi: vi.fn(),
  error: vi.fn(),
}))

vi.mock('@/lib/api', () => ({ fetchApi: mocks.fetchApi }))
vi.mock('@ihui/api-client', () => ({
  archiveConversation: vi.fn(),
  setConversationPinned: vi.fn(),
  unarchiveConversation: vi.fn(),
}))
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ error: mocks.error, success: vi.fn() }),
}))
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import { useConversationRowActions } from '../use-conversation-row-actions'

interface InfiniteCache {
  pages: Array<{ conversations: Array<{ id: string; favorite: boolean }> }>
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  qc.setQueryData(['chat', 'conversations', 'infinite'], {
    pages: [{ conversations: [{ id: 'c1', favorite: true }] }],
    pageParams: [1],
  })
  let resolveFetch: ((value: unknown) => void) | undefined
  mocks.fetchApi.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveFetch = resolve
      }),
  )
  const { result } = renderHook(() => useConversationRowActions(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  })
  const readInfinite = () =>
    qc.getQueryData<InfiniteCache>(['chat', 'conversations', 'infinite'])?.pages[0]
      ?.conversations[0]?.favorite
  return { qc, result, readInfinite, resolve: (v: unknown) => resolveFetch?.(v) }
}

beforeEach(() => {
  mocks.fetchApi.mockReset()
  mocks.error.mockReset()
})

describe('useConversationRowActions 无限缓存乐观更新', () => {
  it('侧栏无限查询缓存内的会话收藏态即时翻转(取消收藏走 DELETE)', async () => {
    const { result, readInfinite, resolve } = setup()
    await act(async () => {
      result.current.favMutation.mutate({ id: 'c1', favorite: false })
    })
    await waitFor(() => expect(readInfinite()).toBe(false))
    expect(mocks.fetchApi).toHaveBeenCalledWith('/api/chat/conversations/c1/favorite', {
      method: 'DELETE',
    })
    await act(async () => {
      resolve({ success: true })
    })
  })

  it('接口失败时把无限缓存里的收藏态回滚', async () => {
    const { result, readInfinite, resolve } = setup()
    await act(async () => {
      result.current.favMutation.mutate({ id: 'c1', favorite: false })
    })
    await waitFor(() => expect(readInfinite()).toBe(false))
    await act(async () => {
      resolve({ success: false, error: 'failed' })
    })
    await waitFor(() => expect(readInfinite()).toBe(true))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
