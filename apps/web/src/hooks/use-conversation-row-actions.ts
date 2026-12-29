// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 会话行级动作出口(2026-10-28 立,工作台片A 抽自 conversation-list)。
 *
 * 六个单行 mutation(删除/收藏/置顶/归档/取消归档/重命名)的 API 面 + 乐观更新 +
 * 失效面唯一实现:history 页的 ConversationList 与 /chat/workbench 的 rail 同连此处,
 * 不再各写一份(§0.6)。失效键 ['chat','conversations'] / ['chat','favorites'] 为
 * 全仓共享契约(取数面 useWorkbenchConversations/侧栏/历史页同键)。
 *
 * 页特异动作(导出下载/压缩/批量/org 归类)仍留在 conversation-list —— 那是历史管理页
 * 的承载面,不是"多宿主行操作",抽出来只会把页面态拖进共享件。
 *
 * toast 文案取词与来源实现逐字同口径:tc=aiChat('deleteFailed'/'toast.pinFailed')。
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { archiveConversation, setConversationPinned, unarchiveConversation } from '@ihui/api-client'
import { fetchApi } from '@/lib/api'
import { useToast } from '@/hooks/use-toast'
import { useChatStore } from '@/stores/chat'
import type { Conversation } from '@/components/chat/conversation-list'

/**
 * 2026-12-30:侧栏/历史页用的是无限滚动缓存 `['chat','conversations','infinite']`
 * (页码分页的扁平数组),原乐观更新只改扁平缓存,侧栏要到 onSettled 重新拉取才变化。
 * 这里统一把无限缓存按页映射,让收藏/置顶/归档/删除在侧栏行内即时生效。
 */
function mapInfiniteConversations(
  data: unknown,
  transform: (list: Conversation[]) => Conversation[],
): unknown {
  if (!data || typeof data !== 'object') return data
  const record = data as { pages?: unknown }
  if (!Array.isArray(record.pages)) return data
  return {
    ...record,
    pages: record.pages.map((page) => {
      if (!page || typeof page !== 'object') return page
      const p = page as { conversations?: unknown }
      if (!Array.isArray(p.conversations)) return page
      return { ...p, conversations: transform(p.conversations as Conversation[]) }
    }),
  }
}

export function useConversationRowActions() {
  const queryClient = useQueryClient()
  const { error } = useToast()
  const tc = useTranslations('aiChat')

  const invalidateAll = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] }),
      queryClient.invalidateQueries({ queryKey: ['chat', 'favorites'] }),
    ])

  const infiniteKey = ['chat', 'conversations', 'infinite'] as const
  const snapshotInfinite = () =>
    queryClient.getQueriesData({ queryKey: infiniteKey }) as Array<[QueryKey, unknown]>
  const applyInfinite = (transform: (list: Conversation[]) => Conversation[]) => {
    queryClient.setQueriesData({ queryKey: infiniteKey }, (old: unknown) =>
      mapInfiniteConversations(old, transform),
    )
  }
  const restoreInfinite = (snapshot: Array<[QueryKey, unknown]>) => {
    for (const [key, data] of snapshot) queryClient.setQueryData(key, data)
  }

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetchApi(`/api/chat/conversations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: (_data, id) => {
      // 2026-12-30 修复:删掉的正是当前打开会话 → 清空当前会话，避免 AI 面板继续停在已删除会话上。
      if (useChatStore.getState().conversationId === id) {
        useChatStore.getState().setConversationId(null)
      }
      return invalidateAll()
    },
    onError: (err: Error) => {
      error(err.message || tc('deleteFailed'))
    },
  })

  // P1 乐观更新(2026-07-23):收藏/取消收藏即时反馈,不等 API 返回
  // 2026-12-30 修复:此前无论当前是否已收藏都只 POST(收藏),已收藏的会话点星标
  // 会被服务端重新置为已收藏 —— 取消收藏实际无效;现按目标态分派 POST/DELETE。
  const favMutation = useMutation({
    mutationFn: async ({ id, favorite }: { id: string; favorite: boolean }) => {
      const res = await fetchApi(`/api/chat/conversations/${encodeURIComponent(id)}/favorite`, {
        method: favorite ? 'POST' : 'DELETE',
      })
      if (!res.success) throw new Error(res.error)
      return res
    },
    onMutate: async ({ id, favorite }) => {
      await queryClient.cancelQueries({ queryKey: ['chat', 'conversations'] })
      await queryClient.cancelQueries({ queryKey: ['chat', 'favorites'] })
      const prevConv = queryClient.getQueryData<Conversation[]>(['chat', 'conversations'])
      const prevFav = queryClient.getQueryData<Conversation[]>(['chat', 'favorites'])
      const prevInfinite = snapshotInfinite()
      const apply = (list: Conversation[] | undefined) =>
        list?.map((c) => (c.id === id ? { ...c, favorite } : c))
      queryClient.setQueryData(['chat', 'conversations'], apply)
      queryClient.setQueryData(['chat', 'favorites'], apply)
      applyInfinite((list) => list.map((c) => (c.id === id ? { ...c, favorite } : c)))
      return { prevConv, prevFav, prevInfinite }
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.prevConv) queryClient.setQueryData(['chat', 'conversations'], ctx.prevConv)
      if (ctx?.prevFav) queryClient.setQueryData(['chat', 'favorites'], ctx.prevFav)
      if (ctx?.prevInfinite) restoreInfinite(ctx.prevInfinite)
    },
    onSettled: () => invalidateAll(),
  })

  // 置顶/取消置顶(2026-08-30 立):乐观更新 pinned,刷新会话列表(后端排序置顶优先)
  const pinMutation = useMutation({
    mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => {
      const res = await setConversationPinned(id, pinned)
      if (!res.success) throw new Error(res.error)
      return res
    },
    onMutate: async ({ id, pinned }) => {
      await queryClient.cancelQueries({ queryKey: ['chat', 'conversations'] })
      await queryClient.cancelQueries({ queryKey: ['chat', 'favorites'] })
      const prevConv = queryClient.getQueryData<Conversation[]>(['chat', 'conversations'])
      const prevFav = queryClient.getQueryData<Conversation[]>(['chat', 'favorites'])
      const prevInfinite = snapshotInfinite()
      const apply = (list: Conversation[] | undefined) =>
        list?.map((c) => (c.id === id ? { ...c, pinned } : c))
      queryClient.setQueryData(['chat', 'conversations'], apply)
      queryClient.setQueryData(['chat', 'favorites'], apply)
      applyInfinite((list) => list.map((c) => (c.id === id ? { ...c, pinned } : c)))
      return { prevConv, prevFav, prevInfinite }
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prevConv) queryClient.setQueryData(['chat', 'conversations'], ctx.prevConv)
      if (ctx?.prevFav) queryClient.setQueryData(['chat', 'favorites'], ctx.prevFav)
      if (ctx?.prevInfinite) restoreInfinite(ctx.prevInfinite)
      error(tc('toast.pinFailed'))
    },
    onSettled: () => invalidateAll(),
  })

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await archiveConversation(id)
      if (!res.success) throw new Error(res.error)
      return res
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['chat', 'conversations'] })
      await queryClient.cancelQueries({ queryKey: ['chat', 'favorites'] })
      const prevConv = queryClient.getQueryData<Conversation[]>(['chat', 'conversations'])
      const prevFav = queryClient.getQueryData<Conversation[]>(['chat', 'favorites'])
      const prevInfinite = snapshotInfinite()
      const remove = (list: Conversation[] | undefined) => list?.filter((c) => c.id !== id)
      queryClient.setQueryData(['chat', 'conversations'], remove)
      queryClient.setQueryData(['chat', 'favorites'], remove)
      applyInfinite((list) => list.filter((c) => c.id !== id))
      return { prevConv, prevFav, prevInfinite }
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.prevConv) queryClient.setQueryData(['chat', 'conversations'], ctx.prevConv)
      if (ctx?.prevFav) queryClient.setQueryData(['chat', 'favorites'], ctx.prevFav)
      if (ctx?.prevInfinite) restoreInfinite(ctx.prevInfinite)
    },
    onSettled: () => invalidateAll(),
  })

  const unarchiveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await unarchiveConversation(id)
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: () => invalidateAll(),
  })

  const renameMutation = useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      const res = await fetchApi(`/api/chat/conversations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      })
      if (!res.success) throw new Error(res.error)
      return res
    },
    onSuccess: () => invalidateAll(),
  })

  return {
    invalidateAll,
    deleteMutation,
    favMutation,
    pinMutation,
    archiveMutation,
    unarchiveMutation,
    renameMutation,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
