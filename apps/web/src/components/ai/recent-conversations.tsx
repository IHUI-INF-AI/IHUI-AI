// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * RecentConversations — AI 面板空态的「最近对话」续聊入口(2026-12-04 修报告 P1-28)。
 *
 * 报告现象:空态只有「空工作区 / 开始新的任务 / 5 个固定提示」,没有"最近会话/继续上次",
 * 用户关掉面板再打开就找不到刚才那次对话。
 *
 * 数据来源不另立一套:`useWorkbenchConversations` 与工作台会话栏/历史页同一 queryKey
 * (['chat','conversations'])与同一登录态门 —— 匿名/未就绪不发请求,组件因此静默返回 null,
 * 不会在登录门上多画一块空壳。
 *
 * 点击只做一件事:把会话写进 chat store(打开面板由宿主负责,面板本身已经在场)。
 */
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Clock, MessageSquare } from 'lucide-react'
import { DEFAULT_CONVERSATION_TITLE, plainTitleText } from '@ihui/shared'
import { fetchApi } from '@/lib/api'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useAuthStore } from '@/stores/auth'
import type { Conversation } from '@/components/chat/conversation-list'
import { formatRelativeTimeCompact } from '@/lib/format'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

interface RecentConversationsResponse {
  conversations: Conversation[]
}

interface RecentConversationsProps {
  onSelect: (conversationId: string) => void
  /** 最多显示几条(默认 3:空态高度有限,多了会挤压提示词与输入框) */
  limit?: number
  className?: string
}

export function RecentConversations({ onSelect, limit = 3, className }: RecentConversationsProps) {
  const t = useTranslations('chat')
  const locale = useLocale()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { ready } = useAuthBootstrap()
  const pageSize = Math.min(20, Math.max(3, limit))
  // 空态只展示 3 条最近会话：单独按 pageSize=3 取数，不再为了 3 条记录拉取整份
  // pageSize=100（约 37KB）历史清单；queryKey 仍以 ['chat','conversations'] 为前缀，
  // 会话增删改触发的 invalidateQueries({queryKey:['chat','conversations']}) 会一并失效。
  const { data, isLoading } = useQuery<RecentConversationsResponse>({
    queryKey: ['chat', 'conversations', 'recent', pageSize],
    queryFn: async () => {
      const res = await fetchApi<RecentConversationsResponse>(
        `/api/chat/conversations?pageSize=${pageSize}`,
      )
      if (!res.success) throw new Error(res.error || 'loadFailed')
      return res.data
    },
    enabled: ready && isAuthenticated && limit > 0,
    staleTime: 60_000,
  })
  const items = React.useMemo(
    () => (data?.conversations ?? []).slice(0, Math.max(0, limit)),
    [data, limit],
  )

  // 未登录/加载中/一条历史都没有:不占位。空态本来就要在没内容时保持干净。
  if (isLoading || items.length === 0) return null

  return (
    <div className={cn('w-full max-w-md text-left', className)} data-testid="recent-conversations">
      <p className="mb-1 px-1 text-label font-medium text-muted-foreground">
        {t('recentConversations')}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.id}>
            <TapTarget
              type="button"
              onClick={() => onSelect(item.id)}
              data-testid={`recent-conversation-${item.id}`}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-body text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                {plainTitleText(item.title) ?? DEFAULT_CONVERSATION_TITLE}
              </span>
              <span className="flex shrink-0 items-center gap-0.5 whitespace-nowrap text-size-badge tabular-nums text-muted-foreground/70">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatRelativeTimeCompact(item.lastMessageAt, { locale, maxAgeDays: 365 })}
              </span>
            </TapTarget>
          </li>
        ))}
      </ul>
    </div>
  )
}
