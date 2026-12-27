// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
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
const replySchema = z.object({
  content: z.string().min(1, 'required').max(2000, 'maxLength'),
})
/** 表单值的类型名刻意不叫 ReplyForm：下面还有一个同名组件，重名会让类型被函数声明遮住。 */
type ReplyFormValues = z.infer<typeof replySchema>

export default function AdminTicketPage() {
  const t = useTranslations('admin.ticketPage')
  const statusLabels: Record<TicketStatus, string> = {
    open: t('stOpen'),
    processing: t('stProcessing'),
    closed: t('stClosed'),
    resolved: t('stResolved'),
  }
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
      title: t('ticketNo'),
      render: (row) => (
        <span className="font-mono text-label text-muted-foreground">{row.ticketNo}</span>
      ),
    },
    {
      key: 'title',
      title: t('colTitle'),
      render: (row) => <span className="line-clamp-1 font-medium">{row.title}</span>,
    },
    {
      key: 'user',
      title: t('submitter'),
      render: (row) => <span className="text-muted-foreground">{row.userName ?? row.userId}</span>,
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (row) => (
        <span className={`rounded px-2 py-0.5 text-label ${STATUS_BADGE[row.status]}`}>
          {statusLabels[row.status]}
        </span>
      ),
    },
    {
      key: 'updatedAt',
      title: t('updatedAt'),
      render: (row) => (
        <span className="text-muted-foreground">
          {row.updatedAt ? dtf.format(new Date(row.updatedAt)) : '-'}
        </span>
      ),
    },
    {
      key: 'action',
      title: t('actions'),
      align: 'right',
      render: (row) => (
        <div className="flex justify-end gap-1">
          {row.status !== 'closed' && row.status !== 'resolved' && (
            <Button
              size="sm"
              variant="ghost"
              disabled={
                statusMut.isPending ||
                !(row.status === 'open' ? can({ type: 'ASSIGN' }) : can({ type: 'RESOLVE' }))
              }
              onClick={() => {
                if (row.status === 'open') {
                  dispatchTicket({ type: 'ASSIGN', assigneeId: 'admin' })
                } else {
                  dispatchTicket({ type: 'RESOLVE', resolution: t('defaultResolution') })
                }
                statusMut.mutate({
                  id: row.id,
                  s: row.status === 'open' ? 'processing' : 'resolved',
                })
              }}
            >
              {row.status === 'open' ? t('accept') : t('resolve')}
            </Button>
          )}
          <Button
            aria-label={t('replyTicket')}
            size="icon-sm"
            variant="ghost"
            onClick={() => setReply({ id: row.id, content: '' })}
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
      toast.success(t('statusUpdated'))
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
      toast.success(t('replied'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  return (
    <AdminPageContainer>
      <div className="flex items-start justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <LifeBuoy className="h-6 w-6 text-primary" />
          {t('pageTitle')}
        </AdminPageTitle>
        <NativeSelect
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | TicketStatus)
            setPage(1)
          }}
          className="h-9 rounded-md border border-line-container bg-transparent px-3 text-body"
        >
          <option value="">{t('allStatuses')}</option>
          {Object.entries(statusLabels).map(([k, v]) => (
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
        emptyState={<span className="text-muted-foreground">{t('noTickets')}</span>}
        pagination={{ page, pageSize: PAGE_SIZE, total }}
        onPageChange={setPage}
      />

      {/* 回复弹层：行内「回复」按钮点了必须真能看历史、能发出去，不能只 setReply 却没人渲染 */}
      <Dialog open={reply !== null} onOpenChange={(v) => !v && setReply(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('replyTicket')}</DialogTitle>
          </DialogHeader>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {repliesQuery.isLoading && <Skeleton className="h-16 w-full" />}
            {repliesQuery.data?.list.length === 0 && (
              <p className="text-label text-muted-foreground">{t('noHistory')}</p>
            )}
            {repliesQuery.data?.list.map((r) => (
              <div
                key={r.id}
                className={`rounded-lg p-2.5 ${r.isAdmin ? 'bg-primary/5' : 'bg-muted/40'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-label font-medium">
                    {r.isAdmin ? t('staff') : (r.userName ?? t('user'))}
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
  const t = useTranslations('admin.ticketPage')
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
          placeholder={t('placeholder')}
          className="flex-1"
          aria-invalid={!!err}
        />
        <Button type="submit" size="sm" disabled={!content?.trim() || pending}>
          <Send className="h-4 w-4" />
          {t('send')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {t('cancel')}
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
