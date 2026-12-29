// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { MessageSquare, Pencil } from 'lucide-react'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, Button, Input } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { formatCnyCents } from '@/lib/display-currency'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { AuthGatePrompt, ListPager, PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useConfirm } from '@/hooks/use-confirm'
import { createDateFormatter } from '@/lib/date-format'
import { createNumberFormatter } from '@/lib/format'

// --- 类型定义(与后端 schema 对齐,JSON 序列化后 Date → string) ---
interface Conversation {
  id: string
  conversationId: string
  title: string | null
  model: string | null
  messageCount: number
  totalTokens: number
  totalCostCents: number
  lastMessageAt: string
  createdAt: string
}

interface RelayMessage {
  id: string
  role: string
  content: string
  model: string | null
  totalTokens: number
  costCents: number
  latencyMs: number | null
  status: string
  errorMessage: string | null
  createdAt: string
}

interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

/** 层栈 id(见 @/lib/overlay-stack):行内改标题输入框的 Esc 只在栈顶时被消费 */
const TITLE_EDIT_OVERLAY_ID = 'developer-conversations-title-edit'

export default function ConversationsPage() {
  const locale = useLocale()
  const t = useTranslations('developerConversationsPage')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的查询
  const { ready, allow } = useAuthGate()
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const qc = useQueryClient()
  const [page, setPage] = React.useState(1)
  const [expandedId, setExpandedId] = React.useState<string | null>(null)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [editTitle, setEditTitle] = React.useState('')

  // 层栈:进入行内改名态即入栈为栈顶,此态下的 Esc 只由本层消费(不再连带关掉外层浮层)
  React.useEffect(() => {
    if (!editingId) return
    pushOverlay(TITLE_EDIT_OVERLAY_ID)
    return () => {
      popOverlay(TITLE_EDIT_OVERLAY_ID)
    }
  }, [editingId])

  const dateFmt = createDateFormatter(locale, 'shortDateTime')
  const num = createNumberFormatter(locale)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['developer', 'conversations', page],
    enabled: allow,
    queryFn: () =>
      apiOrThrow<Paginated<Conversation>>(
        `/api/developer/conversations?page=${page}&pageSize=${PAGE_SIZE}`,
      ),
  })

  const {
    data: messagesData,
    isLoading: messagesLoading,
    error: messagesError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ['developer', 'conversations', expandedId, 'messages'],
    queryFn: () =>
      apiOrThrow<Paginated<RelayMessage>>(
        `/api/developer/conversations/${expandedId}/messages?pageSize=100`,
      ),
    enabled: allow && !!expandedId,
  })

  const delMut = useMutation({
    mutationFn: (conversationId: string) =>
      apiOrThrow(`/api/developer/conversations/${conversationId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'conversations'] })
      toast.success(t('deleted'))
      setExpandedId(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const titleMut = useMutation({
    mutationFn: ({ conversationId, title }: { conversationId: string; title: string }) =>
      apiOrThrow(`/api/developer/conversations/${conversationId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['developer', 'conversations'] })
      toast.success(t('titleUpdated'))
      setEditingId(null)
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function startEdit(c: Conversation) {
    setEditingId(c.conversationId)
    setEditTitle(c.title ?? '')
  }

  function saveEdit() {
    if (editingId && editTitle.trim()) {
      titleMut.mutate({ conversationId: editingId, title: editTitle.trim() })
    }
  }

  function toggleExpand(conversationId: string) {
    setExpandedId((prev) => (prev === conversationId ? null : conversationId))
  }

  if (!ready) {
    return (
      <PageShell className="space-y-4">
        <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {tc('loading')}
        </p>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
            <MessageSquare className="h-5 w-5 text-primary" />
            {t('title')}
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
        </div>
        <AuthGatePrompt message={t('loginRequired')} />
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <MessageSquare className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <ErrorState
          message={tc('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {tc('loading')}
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
          ) : (
            <div className="space-y-2 p-3">
              {items.map((c) => {
                const isExpanded = expandedId === c.conversationId
                const isEditing = editingId === c.conversationId
                return (
                  <div key={c.id} className="rounded-lg bg-card p-3">
                    <div className="flex items-center gap-3">
                      <Button
                        variant="icon-muted"
                        size="icon-3xs"
                        onClick={() => toggleExpand(c.conversationId)}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        aria-label={isExpanded ? t('collapse') : t('expand')}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="flex items-center gap-2">
                            <Input
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="flex-1 rounded-md border border-line-container bg-background px-2 py-1 text-body h-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit()
                                if (e.key === 'Escape') {
                                  if (!isTopOverlay(TITLE_EDIT_OVERLAY_ID)) return
                                  setEditingId(null)
                                }
                              }}
                            />
                            <Button size="sm" onClick={saveEdit} disabled={titleMut.isPending}>
                              {t('save')}
                            </Button>
                            <Button size="sm" variant="tertiary" onClick={() => setEditingId(null)}>
                              {tc('cancel')}
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Button
                              variant="bare"
                              size="auto"
                              type="button"
                              className="cursor-pointer truncate text-left text-body font-medium hover:text-primary"
                              onClick={() => toggleExpand(c.conversationId)}
                            >
                              {c.title ?? t('unnamed')}
                            </Button>
                            <Button
                              variant="icon-muted"
                              size="icon-3xs"
                              onClick={() => startEdit(c)}
                              className="shrink-0 text-muted-foreground hover:text-foreground"
                              aria-label={t('editTitle')}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted-foreground">
                          {c.model && (
                            <span className="rounded bg-muted px-1.5 py-0.5">{c.model}</span>
                          )}
                          <span>{t('messageCount', { count: num.format(c.messageCount) })}</span>
                          <span>{num.format(c.totalTokens)} token</span>
                          <span>{dateFmt.format(new Date(c.lastMessageAt))}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <RowDeleteButton
                          aria-label={t('deleteAria')}
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void confirm({
                              title: t('deleteConfirm'),
                              variant: 'destructive',
                            }).then((ok) => {
                              if (ok) delMut.mutate(c.conversationId)
                            })
                          }}
                          disabled={delMut.isPending}
                          className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                          tone="default"
                          iconClassName="h-3.5 w-3.5"
                        />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 space-y-2 rounded-md bg-muted/40 p-3">
                        {messagesLoading ? (
                          <div className="flex items-center gap-2 py-2 text-label text-muted-foreground">
                            <Loading iconOnly size="md" className="h-3 w-3" />
                            {t('loadingMessages')}
                          </div>
                        ) : messagesError ? (
                          <ErrorState
                            message={t('messagesLoadFailed')}
                            hint={toUserFriendlyMessage(messagesError)}
                            onRetry={() => void refetchMessages()}
                            retryLabel={tc('retry')}
                            dense
                          />
                        ) : (messagesData?.items ?? []).length === 0 ? (
                          <p className="py-2 text-label text-muted-foreground">{t('noMessages')}</p>
                        ) : (
                          (messagesData?.items ?? []).map((m) => (
                            <div
                              key={m.id}
                              className={cn(
                                'rounded-md p-2',
                                m.role === 'user'
                                  ? 'bg-background'
                                  : m.role === 'assistant'
                                    ? 'bg-primary/5'
                                    : 'bg-muted',
                              )}
                            >
                              <div className="mb-1 flex items-center gap-2">
                                <span className="text-label font-medium text-foreground">
                                  {m.role === 'user'
                                    ? t('roleUser')
                                    : m.role === 'assistant'
                                      ? t('roleAssistant')
                                      : t('roleSystem')}
                                </span>
                                {m.model && (
                                  <span className="text-label text-muted-foreground">
                                    {m.model}
                                  </span>
                                )}
                                <span
                                  className={cn(
                                    'rounded px-1 text-label',
                                    m.status === 'success'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400',
                                  )}
                                >
                                  {m.status === 'success' ? t('statusSuccess') : t('statusError')}
                                </span>
                                <span className="ml-auto text-label text-muted-foreground">
                                  {dateFmt.format(new Date(m.createdAt))}
                                </span>
                              </div>
                              <p className="whitespace-pre-wrap break-words text-body">
                                {m.content}
                              </p>
                              {m.errorMessage && (
                                <p className="mt-1 text-label text-rose-600 dark:text-rose-400">
                                  {m.errorMessage}
                                </p>
                              )}
                              <div className="mt-1 flex items-center gap-3 text-label text-muted-foreground">
                                <span>{num.format(m.totalTokens)} token</span>
                                {m.latencyMs !== null && <span>{m.latencyMs} ms</span>}
                                {m.costCents > 0 && (
                                  <span>{formatCnyCents(m.costCents, { digits: 4 })}</span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <ListPager
          summary=""
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          prevLabel={t('prevPage')}
          nextLabel={t('nextPage')}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
        />
      )}
      <ConfirmDialogRenderer />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
