// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Star, Send } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  Loading,
  Badge,
  Button,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { api, STATUS_BADGE, textareaClass } from './helpers'

import type { Ticket, TicketPriority, TicketStatus, Comment, Rating } from './types'

const TICKET_STATUS_KEYS: Record<TicketStatus, string> = {
  pending: 'status.pending',
  open: 'status.open',
  resolved: 'status.resolved',
  closed: 'status.closed',
  rejected: 'status.rejected',
}

const TICKET_PRIORITY_KEYS: Record<TicketPriority, string> = {
  low: 'priority.low',
  medium: 'priority.medium',
  high: 'priority.high',
  urgent: 'priority.urgent',
}
import { formatDate } from '@/lib/date-utils'

export function TicketDetailDialog({
  ticket,
  open,
  onOpenChange,
}: {
  ticket: Ticket
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const t = useTranslations('ticketDetailDialog')
  const qc = useQueryClient()
  const [reply, setReply] = React.useState('')
  const [rating, setRating] = React.useState(5)
  const [ratingComment, setRatingComment] = React.useState('')
  const [err, setErr] = React.useState<string | null>(null)

  const { data } = useQuery({
    queryKey: ['cs-ticket', ticket.id],
    queryFn: () =>
      api<{ ticket: Ticket; comments: Comment[]; rating: Rating | null }>(
        `/api/customer-service/tickets/${ticket.id}`,
      ),
    enabled: open,
  })

  const replyMut = useMutation({
    mutationFn: () =>
      api(`/api/customer-service/tickets/${ticket.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: reply.trim() }),
      }),
    onSuccess: () => {
      setReply('')
      qc.invalidateQueries({ queryKey: ['cs-ticket', ticket.id] })
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const ratingMut = useMutation({
    mutationFn: () =>
      api(`/api/customer-service/tickets/${ticket.id}/rating`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment: ratingComment.trim() || null }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cs-ticket', ticket.id] })
      setErr(null)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const comments = data?.comments ?? []
  const existingRating = data?.rating ?? null
  const canRate = (ticket.status === 'resolved' || ticket.status === 'closed') && !existingRating

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{ticket.title}</span>
            <span className="font-mono text-label text-muted-foreground">{ticket.ticketNo}</span>
          </DialogTitle>
          <DialogDescription>
            {t('statusPrefix')}
            <Badge
              variant="outline"
              className={cn(
                'h-auto border-transparent hover:bg-transparent',
                cn(
                  'ml-1 inline-flex rounded-md px-2 py-0.5 text-label font-medium',
                  STATUS_BADGE[ticket.status],
                ),
              )}
            >
              {t(TICKET_STATUS_KEYS[ticket.status]!)}
            </Badge>
            <span className="ml-2">
              {t('priorityPrefix')}
              {t(TICKET_PRIORITY_KEYS[ticket.priority]!)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {err && <div className="form-error">{err}</div>}

          <div className="rounded-md bg-muted/40 px-3 py-2 text-body">
            <div className="mb-1 text-label font-medium text-muted-foreground">
              {t('descriptionLabel')}
            </div>
            <p className="whitespace-pre-wrap">{ticket.description}</p>
          </div>

          <div className="space-y-2">
            <div className="text-body font-medium">{t('commentsLabel')}</div>
            {comments.length === 0 ? (
              <p className="text-body text-muted-foreground">{t('noComments')}</p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border p-2">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      'rounded px-2 py-1.5 text-body',
                      c.isAdmin ? 'bg-primary/5' : 'bg-muted/40',
                    )}
                  >
                    <div className="mb-0.5 flex items-center gap-2 text-label text-muted-foreground">
                      <span className="font-medium">
                        {c.isAdmin ? t('adminRole') : t('userRole')}
                      </span>
                      <span>{formatDate(c.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{c.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="user-reply">{t('replyLabel')}</Label>
            <Textarea
              id="user-reply"
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={3}
              className={textareaClass}
              placeholder={t('replyPlaceholder')}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                disabled={!reply.trim() || replyMut.isPending}
                onClick={() => {
                  setErr(null)
                  replyMut.mutate()
                }}
              >
                {replyMut.isPending ? (
                  <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
                ) : (
                  <Send className="mr-1 h-4 w-4" />
                )}
                {t('send')}
              </Button>
            </div>
          </div>

          {existingRating ? (
            <div className="rounded-md border px-3 py-2">
              <div className="mb-1 flex items-center gap-1 text-body font-medium">
                <Star className="h-4 w-4 text-amber-500" />
                {t('myRating')}
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn(
                      'h-4 w-4',
                      n <= existingRating.rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-muted-foreground/40',
                    )}
                  />
                ))}
              </div>
              {existingRating.comment && <p className="page-subtitle">{existingRating.comment}</p>}
            </div>
          ) : canRate ? (
            <div className="space-y-2 rounded-md border px-3 py-2">
              <div className="flex items-center gap-1 text-body font-medium">
                <Star className="h-4 w-4 text-amber-500" />
                {t('serviceRating')}
              </div>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Button
                    variant="icon-muted"
                    size="icon-3xs"
                    key={n}
                    type="button"
                    aria-label={`${t('serviceRating')} ${n}`}
                    onClick={() => setRating(n)}
                  >
                    <Star
                      className={cn(
                        'h-6 w-6 transition-colors',
                        n <= rating
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-muted-foreground/40 hover:text-amber-400',
                      )}
                    />
                  </Button>
                ))}
              </div>
              <Textarea
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                rows={2}
                className={textareaClass}
                placeholder={t('ratingCommentPlaceholder')}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={ratingMut.isPending}
                  onClick={() => {
                    setErr(null)
                    ratingMut.mutate()
                  }}
                >
                  {ratingMut.isPending && <Loading iconOnly size="md" className="mr-1 h-4 w-4" />}
                  {t('submitRating')}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
