// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AudioLines, Loader2, MessageSquare, RefreshCw, Users } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'

import type { WechatMessageView } from '@ihui/types'
import { cn } from '@/lib/utils'
import ConversationExportButton from './ConversationExportButton'
import HistoryImportButton from './HistoryImportButton'
import HistorySyncButton from './HistorySyncButton'
import VoiceTranscribeButton from './VoiceTranscribeButton'
import { wechatHubApi } from './wechat-hub-api'
import { formatWechatMonthDayTime } from './format-time'
import { ErrorState } from '@/components/common/ErrorState'

const MESSAGE_KIND_KEYS: Record<
  string,
  'kindText' | 'kindImage' | 'kindFile' | 'kindVoice' | 'kindVideo'
> = {
  text: 'kindText',
  image: 'kindImage',
  file: 'kindFile',
  voice: 'kindVoice',
  video: 'kindVideo',
}

function MessageBubble({
  message,
  accountId,
  readOnly,
}: {
  message: WechatMessageView
  accountId: string
  readOnly?: boolean
}) {
  const t = useTranslations('admin.wechatConversationsPanel')
  const qc = useQueryClient()
  const [voiceNote, setVoiceNote] = React.useState<{
    level: 'info' | 'warning' | 'error'
    text: string
  } | null>(null)

  const transcribeMutation = useMutation({
    mutationFn: () => wechatHubApi.transcribeVoice(accountId, { messageId: message.id }),
    onSuccess: (result) => {
      // 单条入口只回单条结构；兜底遇到批量结构时不展示任何占位文本，交给列表刷新。
      if (!('items' in result)) {
        if (result.stub) {
          setVoiceNote({
            level: 'warning',
            text: t('stubUnavailable'),
          })
        } else {
          setVoiceNote({ level: 'info', text: t('transcribeDone') })
        }
      } else {
        setVoiceNote(null)
      }
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'messages', accountId] })
    },
    onError: (error) => {
      setVoiceNote({
        level: 'error',
        text: toFriendlyOr(error, t('transcribeFailed')),
      })
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'messages', accountId] })
    },
  })

  const outbound = message.direction === 'outbound'
  const kind = message.kind ?? ''
  const kindKey = MESSAGE_KIND_KEYS[kind]
  const kindLabel = kindKey ? t(kindKey) : kind
  return (
    <div className={cn('flex w-full', outbound ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[82%] rounded-xl px-3 py-2 text-body',
          outbound
            ? 'bg-emerald-500/10 text-foreground dark:bg-emerald-400/15'
            : 'bg-card text-foreground',
        )}
      >
        <p className="mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label text-muted-foreground">
          <span className="font-medium text-foreground/80">
            {outbound ? t('me') : (message.senderName ?? message.senderId ?? t('unknown'))}
          </span>
          <span aria-hidden>·</span>
          <span>{formatWechatMonthDayTime(message.sentAt)}</span>
          {message.kind !== 'text' ? (
            <span className="rounded bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
              {kindLabel}
            </span>
          ) : null}
        </p>
        <p className="whitespace-pre-wrap break-words leading-relaxed">
          {message.content || t('emptyMessage')}
        </p>
        {message.mediaUrl ? (
          <a
            className="mt-1.5 block break-all text-label text-primary underline underline-offset-2"
            href={message.mediaUrl}
            target="_blank"
            rel="noreferrer"
          >
            {message.mediaUrl}
          </a>
        ) : null}
        {message.kind === 'voice' && !readOnly ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => transcribeMutation.mutate()}
              disabled={transcribeMutation.isPending}
            >
              {transcribeMutation.isPending ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <AudioLines className="mr-1 h-3 w-3" />
              )}
              {t('transcribe')}
            </Button>
            {voiceNote ? (
              <span
                className={cn(
                  'text-label',
                  voiceNote.level === 'warning' && 'text-amber-600 dark:text-amber-500',
                  voiceNote.level === 'error' && 'text-red-600 dark:text-red-500',
                  voiceNote.level === 'info' && 'text-muted-foreground',
                )}
              >
                {voiceNote.text}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export default function ConversationsPanel({
  accountId,
  readOnly,
}: {
  accountId: string
  readOnly?: boolean
}) {
  const t = useTranslations('admin.wechatConversationsPanel')
  const [conversationId, setConversationId] = React.useState<string | null>(null)
  const [switchNotice, setSwitchNotice] = React.useState<string | null>(null)

  const conversationsQuery = useQuery({
    queryKey: ['wechat-hub', 'conversations', accountId],
    queryFn: () => wechatHubApi.conversations(accountId, 100),
    refetchInterval: 15_000,
  })
  const messagesQuery = useQuery({
    queryKey: ['wechat-hub', 'messages', accountId, conversationId],
    queryFn: () => wechatHubApi.messages(accountId, conversationId, 200),
    refetchInterval: 10_000,
  })

  const switchMutation = useMutation({
    mutationFn: (title: string) => wechatHubApi.switchChat(accountId, title),
    onSuccess: (result, title) => {
      setSwitchNotice(
        result.ok ? t('switchSuccess', { title }) : result.reason || t('switchFallback'),
      )
      setTimeout(() => setSwitchNotice(null), 4000)
    },
    onError: (error) => {
      setSwitchNotice(toFriendlyOr(error, t('switchError')))
      setTimeout(() => setSwitchNotice(null), 4000)
    },
  })

  React.useEffect(() => {
    setConversationId(null)
  }, [accountId])

  const conversations = conversationsQuery.data ?? []
  const messages = messagesQuery.data ?? []
  const selected = conversations.find((item) => item.id === conversationId)

  return (
    <Card>
      <CardContent className="p-0">
        <div className="grid grid-cols-1 min-[1000px]:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden min-h-[560px] flex-col border-r border-line-divider p-3 min-[1000px]:flex">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              <div className="min-w-0">
                <p className="section-title-sm">{t('listTitle')}</p>
                <p className="mt-0.5 text-label text-muted-foreground">
                  {conversationsQuery.isLoading
                    ? t('loading')
                    : t('conversationCount', { count: conversations.length })}
                </p>
              </div>
              <Button
                aria-label={t('refreshListAria')}
                size="icon-sm"
                variant="ghost"
                onClick={() => void conversationsQuery.refetch()}
                disabled={conversationsQuery.isFetching}
              >
                <RefreshCw
                  className={cn('h-4 w-4', conversationsQuery.isFetching && 'animate-spin')}
                />
              </Button>
            </div>

            <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
              <Button
                variant="bare"
                size="xs"
                type="button"
                onClick={() => setConversationId(null)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                  conversationId === null ? 'bg-muted text-foreground' : 'hover:bg-muted/40',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                    conversationId === null
                      ? 'bg-card text-foreground'
                      : 'bg-muted/60 text-muted-foreground',
                  )}
                >
                  <MessageSquare className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium">{t('allMessages')}</span>
                  <span className="mt-0.5 block text-label text-muted-foreground">
                    {t('recent200')}
                  </span>
                </span>
              </Button>

              {conversationsQuery.isLoading ? (
                <div className="flex items-center gap-2 px-2.5 py-4 text-body text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('loadingConversations')}
                </div>
              ) : conversations.length === 0 ? (
                <div className="px-2.5 py-6 text-center text-label text-muted-foreground">
                  {t('emptyTitle')}
                  <br />
                  {t('emptyHint')}
                </div>
              ) : (
                conversations.map((item) => {
                  const active = conversationId === item.id
                  return (
                    <Button
                      variant="bare"
                      size="xs"
                      key={item.id}
                      type="button"
                      onClick={() => setConversationId(item.id)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                        active ? 'bg-muted text-foreground' : 'hover:bg-muted/40',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                          active ? 'bg-card text-foreground' : 'bg-muted/60 text-muted-foreground',
                        )}
                      >
                        {item.kind === 'group' ? (
                          <Users className="h-4 w-4" aria-hidden />
                        ) : (
                          <MessageSquare className="h-4 w-4" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-medium">
                          {item.title || item.platformChatId}
                        </span>
                        <span className="mt-0.5 block truncate text-label text-muted-foreground">
                          {item.kind === 'group' ? t('group') : t('private')} ·{' '}
                          {formatWechatMonthDayTime(item.lastMessageAt)}
                        </span>
                      </span>
                      {item.unreadCount > 0 ? (
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-cta px-1.5 text-size-badge font-semibold leading-none tabular-nums text-cta-foreground">
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </span>
                      ) : null}
                    </Button>
                  )
                })
              )}
            </div>
          </aside>

          <section className="min-w-0">
            <div className="flex items-center gap-2 p-3 min-[1000px]:hidden">
              <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-lg bg-muted/50 p-1">
                <Button
                  variant="bare"
                  size="xs"
                  type="button"
                  onClick={() => setConversationId(null)}
                  className={cn(
                    'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-label transition-colors',
                    conversationId === null
                      ? 'bg-card font-medium text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                  {t('allMessages')}
                </Button>
                {conversations.map((item) => {
                  const active = conversationId === item.id
                  return (
                    <Button
                      variant="bare"
                      size="xs"
                      key={item.id}
                      type="button"
                      onClick={() => setConversationId(item.id)}
                      className={cn(
                        'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-label transition-colors',
                        active
                          ? 'bg-card font-medium text-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {item.kind === 'group' ? (
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      )}
                      <span className="max-w-[180px] truncate">
                        {item.title || item.platformChatId}
                      </span>
                      {item.unreadCount > 0 ? (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-cta px-1 text-size-badge font-semibold leading-none tabular-nums text-cta-foreground">
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </span>
                      ) : null}
                    </Button>
                  )
                })}
              </div>
              <Button
                aria-label={t('refreshListAria')}
                size="icon-sm"
                variant="ghost"
                className="shrink-0"
                onClick={() => void conversationsQuery.refetch()}
                disabled={conversationsQuery.isFetching}
              >
                <RefreshCw
                  className={cn('h-4 w-4', conversationsQuery.isFetching && 'animate-spin')}
                />
              </Button>
            </div>

            <div className="p-3 min-[640px]:p-4">
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="truncate text-title-sm font-semibold">
                      {selected?.title || t('allMessages')}
                    </h3>
                    {selected ? (
                      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                        {selected.kind === 'group' ? t('group') : t('private')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-label text-muted-foreground">
                    {selected ? selected.platformChatId : t('recent200')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {readOnly && selected ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        switchMutation.mutate(selected.title || selected.platformChatId)
                      }
                      disabled={switchMutation.isPending}
                    >
                      {switchMutation.isPending ? (
                        <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {t('switchToWechat')}
                    </Button>
                  ) : null}
                  <Button
                    aria-label={t('refreshMessagesAria')}
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => void messagesQuery.refetch()}
                    disabled={messagesQuery.isFetching}
                  >
                    <RefreshCw
                      className={cn('h-4 w-4', messagesQuery.isFetching && 'animate-spin')}
                    />
                  </Button>
                </div>
              </header>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <HistorySyncButton accountId={accountId} />
                <HistoryImportButton accountId={accountId} />
                {readOnly ? null : <VoiceTranscribeButton accountId={accountId} />}
                <ConversationExportButton accountId={accountId} conversationId={conversationId} />
              </div>

              {switchNotice ? (
                <p className="mt-2 text-label text-muted-foreground">{switchNotice}</p>
              ) : null}

              <div className="mt-3">
                {messagesQuery.isError ? (
                  <ErrorState
                    message={t('loadFailed')}
                    hint={
                      messagesQuery.error instanceof Error
                        ? messagesQuery.error.message
                        : t('unknownError')
                    }
                    onRetry={() => void messagesQuery.refetch()}
                    retryLabel={t('retry')}
                    dense
                  />
                ) : messagesQuery.isLoading ? (
                  <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl bg-muted/30 p-4 text-body text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {t('loadingMessages')}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl bg-muted/30 p-4 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-card text-muted-foreground">
                      <MessageSquare className="h-5 w-5" aria-hidden />
                    </span>
                    <p className="text-body font-medium">{t('noMessages')}</p>
                    <p className="max-w-xs text-label text-muted-foreground">
                      {t('noMessagesHint')}
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[560px] space-y-2.5 overflow-y-auto rounded-xl bg-muted/30 p-3">
                    {messages.map((message) => (
                      <MessageBubble
                        key={message.id}
                        message={message}
                        accountId={accountId}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
