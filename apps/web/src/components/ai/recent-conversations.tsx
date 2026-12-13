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
import { useLocale, useTranslations } from 'next-intl'
import { Clock, MessageSquare } from 'lucide-react'
import { DEFAULT_CONVERSATION_TITLE, plainTitleText } from '@ihui/shared'
import { useWorkbenchConversations } from '@/components/chat/workbench/use-workbench-conversations'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

export interface RecentConversationsProps {
  onSelect: (conversationId: string) => void
  /** 最多显示几条(默认 3:空态高度有限,多了会挤压提示词与输入框) */
  limit?: number
  className?: string
}

function formatRelativeTime(raw: string, locale: string): string {
  if (!raw) return ''
  const ts = new Date(raw).getTime()
  if (!Number.isFinite(ts) || ts <= 0) return ''
  const diffMin = Math.round((Date.now() - ts) / 60_000)
  // 超过一年不报"多少天前"(历史会话的 createdAt 可能很老,报具体天数没有信息量)
  if (diffMin > 60 * 24 * 365) return ''
  const fmt = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  if (diffMin < 60) return fmt.format(-diffMin, 'minute')
  if (diffMin < 60 * 24) return fmt.format(-Math.round(diffMin / 60), 'hour')
  return fmt.format(-Math.round(diffMin / (60 * 24)), 'day')
}

export function RecentConversations({ onSelect, limit = 3, className }: RecentConversationsProps) {
  const t = useTranslations('chat')
  const locale = useLocale()
  const { data, isLoading } = useWorkbenchConversations()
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
                {formatRelativeTime(item.lastMessageAt, locale)}
              </span>
            </TapTarget>
          </li>
        ))}
      </ul>
    </div>
  )
}
