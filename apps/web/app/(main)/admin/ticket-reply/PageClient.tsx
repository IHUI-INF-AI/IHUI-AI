// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { MessageSquare } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import type { TicketReply, TicketReplyListData } from './types'
import { PageShell, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'

export default function AdminTicketReplyPage() {
  const locale = useLocale()
  const sp = useSearchParams()
  const ticketId = sp.get('ticketId') ?? ''
  const dtf = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'ticket-reply', ticketId],
    queryFn: async () => {
      const r = await fetchApi<TicketReplyListData>(
        '/api/admin/support/tickets/' + ticketId + '/replies',
      )
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: !!ticketId,
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0

  const columns: Column<TicketReply>[] = [
    {
      key: 'userName',
      title: '回复人',
      render: (r) => <span className="font-medium">{r.userName ?? r.userId}</span>,
    },
    {
      key: 'identity',
      title: '身份',
      render: (r) => (
        <span
          className={
            'rounded px-2 py-0.5 text-label ' +
            (r.isAdmin ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')
          }
        >
          {r.isAdmin ? '客服' : '用户'}
        </span>
      ),
    },
    {
      key: 'content',
      title: '内容',
      render: (r) => <div className="max-w-xl whitespace-pre-wrap">{r.content}</div>,
    },
    {
      key: 'createdAt',
      title: '时间',
      render: (r) => (
        <span className="text-muted-foreground">
          {r.createdAt ? dtf.format(new Date(r.createdAt)) : '-'}
        </span>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-4">
      <AdminPageTitle className="flex items-center gap-2">
        <MessageSquare className="h-6 w-6 text-primary" />
        工单回复
      </AdminPageTitle>
      <p className="text-body text-muted-foreground">
        工单 ID:{ticketId || '—'} · 共 {total} 条回复
      </p>
      {ticketId ? (
        <DataTable
          columns={columns}
          data={list}
          rowKey={(r) => r.id}
          loading={isLoading}
          emptyState="暂无回复"
        />
      ) : (
        <div className="rounded-md border border-stroke-default border-dashed px-4 py-8 text-center text-muted-foreground">
          请通过工单页面进入查看回复
        </div>
      )}
    </PageShell>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
