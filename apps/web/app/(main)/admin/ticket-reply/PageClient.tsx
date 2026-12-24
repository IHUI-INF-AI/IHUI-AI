// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { unwrapApiResult } from '@/lib/api-result'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { MessageSquare } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import type { TicketReply, TicketReplyListData } from './types'
import { PageShell, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { createDateFormatter } from '@/lib/date-format'

export default function AdminTicketReplyPage() {
  const t = useTranslations('admin.ticketReplyPage') as unknown as TFn
  const locale = useLocale()
  const sp = useSearchParams()
  const ticketId = sp.get('ticketId') ?? ''
  const dtf = createDateFormatter(locale, 'shortDateTime')

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'ticket-reply', ticketId],
    queryFn: async () => {
      const r = await fetchApi<TicketReplyListData>(
        '/api/admin/support/tickets/' + ticketId + '/replies',
      )
      return unwrapApiResult(r)
    },
    enabled: !!ticketId,
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<TicketReply>[] = [
    {
      key: 'userName',
      title: t('replier'),
      render: (r) => <span className="font-medium">{r.userName ?? r.userId}</span>,
    },
    {
      key: 'identity',
      title: t('identity'),
      render: (r) => (
        <span
          className={
            'rounded px-2 py-0.5 text-label ' +
            (r.isAdmin ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')
          }
        >
          {r.isAdmin ? t('customerService') : t('user')}
        </span>
      ),
    },
    {
      key: 'content',
      title: t('content'),
      render: (r) => <div className="max-w-xl whitespace-pre-wrap">{r.content}</div>,
    },
    {
      key: 'createdAt',
      title: t('time'),
      render: (r) => (
        <span className="text-muted-foreground">
          {r.createdAt ? dtf.format(new Date(r.createdAt)) : '-'}
        </span>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageTitle className="flex items-center gap-2">
        <MessageSquare className="h-6 w-6 text-primary" />
        {t('title')}
      </AdminPageTitle>
      <p className="text-body text-muted-foreground">
        {t('summary', { id: ticketId || '—', total })}
      </p>
      {ticketId ? (
        <DataTable
          columns={columns}
          data={list}
          rowKey={(r) => r.id}
          loading={isLoading}
          emptyState={t('noReplies')}
        />
      ) : (
        <div className="rounded-md px-4 py-8 text-center text-muted-foreground">
          {t('enterFromTicket')}
        </div>
      )}
    </PageShell>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠