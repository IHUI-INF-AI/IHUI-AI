// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { MessageSquare, Loader2, Send } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button, Input, Label } from '@ihui/ui-react'
import { AuthGatePrompt, BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

import { cn } from '@/lib/utils'
import { AiAlert } from '@/components/ai/ai-assist'

type FeedbackType = 'bug' | 'suggestion' | 'question' | 'other'

interface FeedbackItem {
  id: string
  type: FeedbackType
  title: string
  content: string
  status: 'pending' | 'resolved' | 'closed'
  createdAt: string
  reply?: string | null
}

const STATUS_CLS: Record<FeedbackItem['status'], string> = {
  pending: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  resolved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  closed: 'bg-muted text-muted-foreground',
}

export default function MemberFeedbackPage() {
  const locale = useLocale()
  const t = useTranslations('member.feedback')
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'list' | 'new'>('list')
  const [type, setType] = React.useState<FeedbackType>('bug')
  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [contact, setContact] = React.useState('')

  const typeLabel: Record<FeedbackType, string> = {
    bug: t('typeBug'),
    suggestion: t('typeSuggestion'),
    question: t('typeQuestion'),
    other: t('typeOther'),
  }
  const statusLabel: Record<FeedbackItem['status'], string> = {
    pending: t('statusPending'),
    resolved: t('statusResolved'),
    closed: t('statusClosed'),
  }

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'feedback'],
    queryFn: () =>
      apiOrThrow<{ list: FeedbackItem[] }>('/api/feedbacks')
        .then((d) => d.list ?? [])
        .catch(() => [] as FeedbackItem[]),
    enabled: allow,
  })

  const createMut = useMutation({
    mutationFn: (input: { type: FeedbackType; title: string; content: string; contact?: string }) =>
      apiOrThrow<{ feedback: FeedbackItem }>('/api/feedbacks', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['member', 'feedback'] })
      setTab('list')
      setType('bug')
      setTitle('')
      setContent('')
      setContact('')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    createMut.mutate({
      type,
      title: title.trim(),
      content: content.trim(),
      contact: contact.trim() || undefined,
    })
  }

  const items = data ?? []
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="px-4 space-y-4">
      <BackButton />
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <MessageSquare className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      <div className="flex gap-1 rounded-lg border bg-muted/30 p-1">
        {(['list', 'new'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setTab(v)}
            className={cn(
              'flex-1 rounded-md px-3 py-1.5 text-body font-medium transition-colors',
              tab === v
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {v === 'list' ? t('tabList') : t('tabNew')}
          </button>
        ))}
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.feedback.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的反馈" />
      ) : tab === 'list' ? (
        isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {t('loading')}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground opacity-40" />
            <p className="text-body text-muted-foreground">{t('empty')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <Card key={item.id} className="transition-colors hover:bg-accent">
                <CardContent className="min-[640px]:p-3 space-y-1 p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                        {typeLabel[item.type] ?? item.type}
                      </span>
                      <span className="text-body font-medium">{item.title}</span>
                    </div>
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-label font-medium',
                        STATUS_CLS[item.status],
                      )}
                    >
                      {statusLabel[item.status]}
                    </span>
                  </div>
                  <p className="text-body text-muted-foreground">{item.content}</p>
                  {item.reply && (
                    <p className="rounded bg-muted/40 px-2 py-1 text-label text-muted-foreground">
                      {t('replyLabel', { reply: item.reply })}
                    </p>
                  )}
                  <p className="text-label text-muted-foreground">
                    {dateFmt.format(new Date(item.createdAt))}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card>
          <CardContent className="min-[640px]:p-3 p-3">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-label">{t('fieldType')}</Label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as FeedbackType)}
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-body"
                >
                  {Object.entries(typeLabel).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('fieldTitle')}</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('titlePlaceholder')}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('fieldContent')}</Label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={t('contentPlaceholder')}
                  required
                  rows={4}
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-body"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-label">{t('fieldContact')}</Label>
                <Input
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={t('contactPlaceholder')}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={createMut.isPending}>
                  {createMut.isPending ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {t('submit')}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setTab('list')}>
                  {t('cancel')}
                </Button>
              </div>
              {createMut.isError && (
                <AiAlert
                  ctx={{ channel: 'list', errorCode: 'page.member.feedback.error' }}
                  variant="danger"
                  description={(createMut.error as Error).message}
                />
              )}
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
