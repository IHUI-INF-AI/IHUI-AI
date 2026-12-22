// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { LifeBuoy, Send, Reply } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { z } from 'zod'
import { fetchApi } from '@/lib/api'
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  NativeSelect,
} from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useZodForm } from '@/hooks/use-zod-form'
import { useTicketMachine } from '@/lib/workflows'
import type {
  Ticket,
  TicketListData,
  TicketStatus,
  TicketReplyBody,
  TicketReplyListData,
} from './types'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data/DataTable'
import { createDateFormatter } from '@/lib/date-format'

const PAGE_SIZE = 15
const STATUS_BADGE: Record<TicketStatus, string> = {
  open: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  processing: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  closed: 'bg-muted text-muted-foreground',
  resolved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
}
const STATUS_LABEL: Record<TicketStatus, string> = {
  open: '待处理',
  processing: '处理中',
  closed: '已关闭',
  resolved: '已解决',
}

const replySchema = z.object({
  content: z.string().min(1, 'required').max(2000, 'maxLength'),
})
/** 表单值的类型名刻意不叫 ReplyForm：下面还有一个同名组件，重名会让类型被函数声明遮住。 */
type ReplyFormValues = z.infer<typeof replySchema>

export default function AdminTicketPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<'' | TicketStatus>('')
  const [reply, setReply] = React.useState<{ id: string; content: string } | null>(null)
  const { can, send: dispatchTicket } = useTicketMachine()

  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  if (status) qs.set('status', status)
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'ticket', qs.toString()],
    queryFn: async () => {
      const r = await fetchApi<TicketListData>(`/api/admin/support/tickets?${qs}`)
      return unwrapApiResult(r)
    },
  })
  const list = data?.list ?? []
  const total = data?.total ?? 0
  const dtf = createDateFormatter(locale, 'shortDateTime')

  const columns: Column<Ticket>[] = [
    {
      key: 'ticketNo',
      title: '工单号',
      render: (t) => (
        <span className="font-mono text-label text-muted-foreground">{t.ticketNo}</span>
      ),
    },
    {
      key: 'title',
      title: '标题',
      render: (t) => <span className="line-clamp-1 font-medium">{t.title}</span>,
    },
    {
      key: 'user',
      title: '提交人',
      render: (t) => <span className="text-muted-foreground">{t.userName ?? t.userId}</span>,
    },
    {
      key: 'status',
      title: '状态',
      render: (t) => (
        <span className={`rounded px-2 py-0.5 text-label ${STATUS_BADGE[t.status]}`}>
          {STATUS_LABEL[t.status]}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: '更新时间',
      render: (t) => (
        <span className="text-muted-foreground">
          {t.updatedAt ? dtf.format(new Date(t.updatedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: '操作',
      align: 'right',
      render: (t) => (
        <div className="flex justify-end gap-1">
          {t.status !== 'closed' && t.status !== 'resolved' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={
                statusMut.isPending ||
                !(t.status === 'open' ? can({ type: 'ASSIGN' }) : can({ type: 'RESOLVE' }))
              }
              onClick={() => {
                if (t.status === 'open') {
                  dispatchTicket({ type: 'ASSIGN', assigneeId: 'admin' })
                } else {
                  dispatchTicket({ type: 'RESOLVE', resolution: '已处理' })
                }
                statusMut.mutate({
                  id: t.id,
                  s: t.status === 'open' ? 'processing' : 'resolved',
                })
              }}
            >
              {t.status === 'open' ? '受理' : '解决'}
            </Button>
          )}
          <Button
            aria-label="回复工单"
            size="sm"
            variant="ghost"
            onClick={() => setReply({ id: t.id, content: '' })}
          >
            <Reply className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]

  // 回复历史跟着当前工单一起看:原先只有独立的 /admin/ticket-reply 只读页,
  // 不带 ticketId 进来永远是空态,已下线;现在在工单行内直接展开对话。
  const repliesQuery = useQuery({
    queryKey: ['admin', 'ticket', 'replies', reply?.id],
    enabled: !!reply?.id,
    queryFn: async () => {
      const r = await fetchApi<TicketReplyListData>(
        `/api/admin/support/tickets/${reply?.id}/replies`,
      )
      return unwrapApiResult(r)
    },
  })

  const statusMut = useMutation({
    mutationFn: ({ id, s }: { id: string; s: TicketStatus }) =>
      fetchApi(`/api/admin/support/tickets/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: s }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'ticket'] })
      toast.success('状态已更新')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const replyMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: TicketReplyBody }) =>
      fetchApi(`/api/admin/support/tickets/${id}/reply`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      setReply(null)
      qc.invalidateQueries({ queryKey: ['admin', 'ticket'] })
      toast.success('已回复')
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <LifeBuoy className="h-6 w-6 text-primary" />
          客服工单
        </AdminPageTitle>
        <NativeSelect
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | TicketStatus)
            setPage(1)
          }}
          className="h-9 rounded-md border border-line-container bg-transparent px-3 text-body"
        >
          <option value="">全部状态</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </NativeSelect>
      </div>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(t) => t.id}
        loading={isLoading}
        loadingRows={6}
        emptyState={<span className="text-muted-foreground">暂无工单</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 回复弹层：行内「回复」按钮点了必须真能看历史、能发出去，不能只 setReply 却没人渲染 */}
      <Dialog open={reply !== null} onOpenChange={(v) => !v && setReply(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>回复工单</DialogTitle>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {repliesQuery.isLoading && <Skeleton className="h-16 w-full" />}
            {repliesQuery.data?.list.length === 0 && (
              <p className="text-label text-muted-foreground">还没有往来记录</p>
            )}
            {repliesQuery.data?.list.map((r) => (
              <div
                key={r.id}
                className={`rounded-lg p-2.5 ${r.isAdmin ? 'bg-primary/5' : 'bg-muted/40'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-label font-medium">
                    {r.isAdmin ? '客服' : (r.userName ?? '用户')}
                  </span>
                  <span className="text-label text-muted-foreground">
                    {dtf.format(new Date(r.createdAt))}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-body">{r.content}</p>
              </div>
            ))}
          </div>
          {reply && (
            <ReplyComposer
              pending={replyMut.isPending}
              onSubmit={(content) =>
                replyMut.mutate({ id: reply.id, body: { content, isAdmin: true } })
              }
              onCancel={() => setReply(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}

function ReplyComposer({
  pending,
  onSubmit,
  onCancel,
}: {
  pending: boolean
  onSubmit: (content: string) => void
  onCancel: () => void
}) {
  const { form } = useZodForm<ReplyFormValues>({
    schema: replySchema,
    defaultValues: { content: '' },
  })
  const content = form.watch('content')
  const err = form.formState.errors.content?.message
  return (
    <form
      onSubmit={form.handleSubmit((v) => onSubmit(v.content))}
      className="flex flex-col gap-1 rounded-lg bg-card p-3"
    >
      <div className="flex items-center gap-2">
        <Input
          {...form.register('content')}
          placeholder="输入回复内容"
          className="flex-1"
          aria-invalid={!!err}
        />
        <Button type="submit" size="sm" disabled={!content?.trim() || pending}>
          <Send className="h-4 w-4" />
          发送
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          取消
        </Button>
      </div>
      {err && (
        <p className="text-label text-destructive">
          {(toUserFriendlyMessage(form.formState.errors.content) as string) ?? ''}
        </p>
      )}
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
