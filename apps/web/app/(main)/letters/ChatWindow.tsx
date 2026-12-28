// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, MessageSquare, Send } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Button, Input } from '@ihui/ui-react'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { formatLetterTime } from './helpers'
import type { LetterListData, PrivateLetter } from './types'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { ErrorState } from '@/components/common/ErrorState'
import { Empty } from '@/components/common'
import { IconDeleteButton } from '@/components/common/row-delete-button'
import { toast } from '@/components/common/Toaster'

interface ChatWindowProps {
  /** 聊天对象 userId */
  memberId: string
  /** 聊天对象昵称 */
  memberName: string
  /** 窄屏返回会话列表 */
  onBack?: () => void
}

export function ChatWindow({ memberId, memberName, onBack }: ChatWindowProps) {
  const t = useTranslations('eduAi.letters')
  const tc = useTranslations('common')
  const queryClient = useQueryClient()
  const { allow } = useAuthGate()

  const [draft, setDraft] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [sendError, setSendError] = React.useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<PrivateLetter | null>(null)
  const [deletingId, setDeletingId] = React.useState<number | null>(null)
  const [olderMessages, setOlderMessages] = React.useState<PrivateLetter[]>([])
  const [loadingOlder, setLoadingOlder] = React.useState(false)

  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const queryKey = ['private-letters', 'list', memberId] as const

  React.useEffect(() => {
    setOlderMessages([])
    setLoadingOlder(false)
  }, [memberId])

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey,
    enabled: allow,
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: '1',
        pageSize: '50',
        senderId: memberId,
        id: '0',
      })
      const r = await fetchApi<LetterListData>(`/api/private-letters/list?${qs.toString()}`)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  // 后端按 id 降序（最新在前），渲染时按 id 升序展示；更早的消息由「加载更早消息」按游标补齐。
  const messages = React.useMemo<PrivateLetter[]>(() => {
    const byId = new Map<number, PrivateLetter>()
    for (const msg of data?.list ?? []) byId.set(msg.id, msg)
    for (const msg of olderMessages) byId.set(msg.id, msg)
    return [...byId.values()].sort((a, b) => a.id - b.id)
  }, [data, olderMessages])

  const latestMessageId = messages[messages.length - 1]?.id ?? 0
  const total = data?.total ?? data?.list?.length ?? 0
  const hasOlder = total > messages.length
  const currentUserId = data?.currentUserId ?? ''

  const loadOlder = React.useCallback(async () => {
    if (loadingOlder || !hasOlder) return
    const oldestId = messages[0]?.id
    if (!oldestId) return
    setLoadingOlder(true)
    try {
      const qs = new URLSearchParams({
        page: '1',
        pageSize: '50',
        senderId: memberId,
        id: String(oldestId),
      })
      const r = await fetchApi<LetterListData>(`/api/private-letters/list?${qs.toString()}`)
      if (!r.success) throw apiFailureToError(r)
      setOlderMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id))
        const additions = (r.data.list ?? []).filter((m) => !seen.has(m.id))
        return [...additions, ...prev]
      })
    } catch (e) {
      toast.error(toFriendlyOr(e, t('error')))
    } finally {
      setLoadingOlder(false)
    }
  }, [hasOlder, loadingOlder, memberId, messages, t])

  // 消息变化或切换会话后滚动到底部；加载更早消息不应把用户拉回底部。
  React.useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [latestMessageId, memberId])

  const handleSend = async () => {
    const content = draft.trim()
    if (!content || sending) return
    setSending(true)
    setSendError(null)
    try {
      const r = await fetchApi<PrivateLetter>('/api/private-letters', {
        method: 'POST',
        body: JSON.stringify({ receiverId: memberId, content }),
      })
      if (!r.success) throw apiFailureToError(r)
      setDraft('')
      await queryClient.invalidateQueries({ queryKey: ['private-letters', 'list', memberId] })
      await queryClient.invalidateQueries({ queryKey: ['private-letters', 'members'] })
    } catch (e) {
      setSendError(toFriendlyOr(e, t('sendFailed')))
    } finally {
      setSending(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeletingId(target.id)
    try {
      const r = await fetchApi<{ id: number; deleted: boolean }>('/api/private-letters', {
        method: 'DELETE',
        body: JSON.stringify({ id: target.id }),
      })
      if (!r.success) throw apiFailureToError(r)
      // 本地移除该条消息，同时刷新会话列表摘要
      queryClient.setQueryData<LetterListData>(queryKey, (old) => {
        if (!old) return old
        return {
          ...old,
          list: old.list.filter((m) => m.id !== target.id),
          total: Math.max(0, (old.total ?? old.list.length) - 1),
        }
      })
      await queryClient.invalidateQueries({ queryKey: ['private-letters', 'members'] })
      setDeleteTarget(null)
      toast.success(t('deleteSuccess'))
    } catch (e) {
      toast.error(toFriendlyOr(e, t('deleteFailed')))
      setDeleteTarget(null)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      {/* 会话标题栏 */}
      <div className="flex items-center gap-2.5 bg-muted/40 px-4 py-3">
        {onBack ? (
          <Button
            size="icon-sm"
            variant="bare"
            type="button"
            onClick={onBack}
            aria-label={tc('back')}
            className="inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        ) : null}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-body font-medium text-muted-foreground">
          {(memberName || '?').slice(0, 1)}
        </div>
        <p className="truncate text-body font-medium">{memberName}</p>
      </div>

      {/* 消息区 */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-3">
        {isLoading ? (
          <div className="flex h-full items-center justify-center gap-2 text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {t('loading')}
          </div>
        ) : isError ? (
          <div className="p-3">
            <ErrorState
              message={t('error')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
              dense
            />
          </div>
        ) : messages.length === 0 ? (
          <Empty icon={MessageSquare} title={t('empty')} variant="dense" />
        ) : (
          <>
            {hasOlder ? (
              <div className="flex justify-center pb-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void loadOlder()}
                  disabled={loadingOlder}
                >
                  {loadingOlder ? <Loading iconOnly size="md" className="mr-1.5 h-3.5 w-3.5" /> : null}
                  {t('loadOlder')}
                </Button>
              </div>
            ) : null}
            {messages.map((msg) => {
              const isMine = msg.senderId === currentUserId
              const isDeleting = deletingId === msg.id
              const deleteBtn = (
                <Tooltip content={t('delete')}>
                  <span className="inline-flex">
                    <IconDeleteButton
                      size="2xs"
                      as="tap"
                      type="button"
                      aria-label={t('delete')}
                      disabled={isDeleting}
                      onClick={() => setDeleteTarget(msg)}
                      className="shrink-0 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-line-focus disabled:opacity-40"
                      loading={isDeleting}
                      iconClassName={'h-3.5 w-3.5'}
                    />
                  </span>
                </Tooltip>
              )
              return (
                <div
                  key={msg.id}
                  className={cn(
                    'group flex items-end gap-1.5',
                    isMine ? 'justify-end' : 'justify-start',
                  )}
                >
                  {isMine && deleteBtn}
                  <div
                    className={cn(
                      'max-w-[70%] rounded-2xl px-3 py-2 text-body',
                      isMine ? 'bg-cta text-cta-foreground' : 'bg-muted',
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                    <p
                      className={cn(
                        'mt-1 whitespace-nowrap text-right text-label tabular-nums',
                        isMine ? 'text-primary-foreground/70' : 'text-muted-foreground',
                      )}
                    >
                      {isMine ? `${t('you')} · ` : ''}
                      {formatLetterTime(msg.createdAt)}
                    </p>
                  </div>
                  {!isMine && deleteBtn}
                </div>
              )
            })}
          </>
        )}
      </div>

      {/* 发送区 */}
      <div className="p-3">
        {sendError && (
          <ErrorState message={t('sendFailed')} hint={sendError} dense className="mb-2" />
        )}
        <div className="flex items-center gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void handleSend()
              }
            }}
            placeholder={t('sendPlaceholder')}
            disabled={sending}
            maxLength={1000}
            className="h-9"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => void handleSend()}
            disabled={sending || !draft.trim()}
            className="shrink-0"
          >
            {sending ? <Loading iconOnly size="md" className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            {t('send')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={t('delete')}
        content={t('deleteConfirm')}
        confirmText={tc('confirm')}
        cancelText={tc('cancel')}
        variant="danger"
        loading={deletingId !== null}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
