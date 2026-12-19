// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query'
import { apiOrThrow } from '@ihui/api-client'

import type { MasterSessionSummary } from './master-chat-panel-types'

/** 每次加载多少条历史会话；用户滚到底可继续读更早的，不再只看最近 30 条。 */
export const SESSION_PAGE_SIZE = 30

/**
 * 总管历史会话分页（2026-12-19 拆分自 master-session-bar）。
 * 历史列表只在抽屉打开时拉，避免每次打开面板都扫一遍会话空间；一次 30 条，可继续加载更早。
 */
export function useMasterSessionHistory(open: boolean) {
  const sessionsQuery = useInfiniteQuery<
    { sessions: MasterSessionSummary[]; total: number },
    Error,
    InfiniteData<{ sessions: MasterSessionSummary[]; total: number }>,
    string[],
    number
  >({
    queryKey: ['master-chat-sessions'],
    enabled: open,
    staleTime: 10_000,
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.sessions.length === 0) return undefined
      const loaded = allPages.reduce((count, page) => count + page.sessions.length, 0)
      return loaded < lastPage.total ? loaded : undefined
    },
    queryFn: async ({
      pageParam,
    }): Promise<{ sessions: MasterSessionSummary[]; total: number }> => {
      const data = await apiOrThrow<{ sessions?: MasterSessionSummary[]; total?: number }>(
        `/api/master/chat/sessions?limit=${SESSION_PAGE_SIZE}&offset=${pageParam}`,
      )
      const sessions = data.sessions ?? []
      return { sessions, total: data.total ?? sessions.length }
    },
  })
  const allSessions = sessionsQuery.data?.pages.flatMap((page) => page.sessions) ?? []
  const totalSessions = sessionsQuery.data?.pages[0]?.total ?? allSessions.length
  return { sessionsQuery, allSessions, totalSessions }
}
