// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 客服中心 —— 共享屏 SupportScreen 的 Web 承载器。
 *
 * 2026-12-08 收编：屏本来就带 list/new 两个 tab、工单详情、补充回复与服务评价，
 * 数据形状注释写明「对齐 @ihui/api-client SupportTicket」，与 Web 的 Ticket 一一对应。
 * Web 侧只保留五个端点调用与错误反馈。
 */

import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  SupportScreen,
  type SupportCategoryRow,
  type SupportTicketRow,
  type SupportTicketDetailData,
} from '@ihui/rn-app/pilot'

import { apiOrThrow as api } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'
import { buildAiAssistPrompt, handoffToAi } from '@/components/ai/ai-assist'

export default function SupportPage() {
  const t = useTranslations()
  const tAi = useTranslations('aiAssist')
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const ticketsQuery = useQuery({
    queryKey: ['cs-tickets'],
    queryFn: () =>
      api<{ list: SupportTicketRow[]; total: number }>('/api/customer-service/tickets'),
  })

  const categoriesQuery = useQuery({
    queryKey: ['cs-categories'],
    queryFn: () => api<{ list: SupportCategoryRow[] }>('/api/customer-service/categories'),
  })

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      {/* 页头由 Web 画:回滚版标题是 text-heading/display,屏内标题只有 24px,
          直接交给屏等于把 Web 降级;屏侧 hideHeader 让出页头位,标题口径保持与其它子功能页一致。 */}
      <div>
        <h1 className="text-heading font-bold tracking-tight min-[768px]:text-display">
          {t('supportPage.title')}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{t('supportPage.subtitle')}</p>
      </div>
      <SupportScreen
      hideHeader
      hideBackground
      emptyAssistLabel={tAi('assistAction')}
      onEmptyAssist={() => {
        const prompt = buildAiAssistPrompt(
          { channel: 'list', errorCode: 'support.tickets_empty' },
          tAi,
          new Date().toISOString(),
        )
        void handoffToAi(prompt)
      }}
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={() => router.back()}
      loading={ticketsQuery.isLoading}
      error={ticketsQuery.error ? (ticketsQuery.error as Error).message : null}
      tickets={ticketsQuery.data?.list ?? []}
      categories={categoriesQuery.data?.list ?? []}
      onRefresh={() => {
        void ticketsQuery.refetch()
      }}
      onCreate={async (input) => {
        try {
          await api('/api/customer-service/tickets', {
            method: 'POST',
            body: JSON.stringify({
              title: input.title.trim(),
              description: input.description.trim(),
              categoryId: input.categoryId || null,
              priority: input.priority,
            }),
          })
          await ticketsQuery.refetch()
          return true
        } catch {
          return false
        }
      }}
      onOpenDetail={async (id) => {
        try {
          return await api<SupportTicketDetailData>(`/api/customer-service/tickets/${id}`)
        } catch {
          return null
        }
      }}
      onAddComment={async (id, content) => {
        try {
          await api(`/api/customer-service/tickets/${id}/comments`, {
            method: 'POST',
            body: JSON.stringify({ content: content.trim() }),
          })
          return true
        } catch {
          return false
        }
      }}
      onRate={async (id, rating, comment) => {
        try {
          await api(`/api/customer-service/tickets/${id}/rating`, {
            method: 'POST',
            body: JSON.stringify({ rating, comment: comment?.trim() || null }),
          })
          return true
        } catch {
          return false
        }
      }}
    />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
