// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import {
  Check,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { Loading, Button, Textarea } from '@ihui/ui-react'

import {
  createDocumentAnnotation,
  deleteDocumentAnnotation,
  fetchDocumentAnnotations,
  updateDocumentAnnotation,
  type DocumentAnnotationRecord,
} from '@/lib/document-annotations'
import { emitAnchorReference } from '@/components/chat/annotation-anchor'
import { useConfirm } from '@/hooks/use-confirm'
import { useOptionalPaneId } from '@/stores/chat-pane-context'
import type { AnnotationAnchor } from '@ihui/shared/chat/annotation-anchors'
import { cn } from '@/lib/utils'
import { formatDateTimeFields } from '@/lib/format'
import { Empty } from '@/components/common/Empty'
import { Tooltip } from '@/components/feedback'

export type { DocumentAnnotationRecord } from '@/lib/document-annotations'

/**
 * 文档级批注/评论线程(2026-11-27 立)。
 *
 * D91 的选区锚点只负责“选中 → 坐标 → 进入输入框”;本面板补服务端线程:
 *  - 同一 documentId 下所有登录用户共享;
 *  - 主批注保留锚点 label/excerpt/结构化 anchor,回复只挂 parentId;
 *  - resolved 状态是线程级,可重新打开。
 *
 * 不在这里做锚点采集:采集仍归 PDFViewer/OfficePreview/pptx-visual,
 * 本面板只消费 API,避免四类预览器各写一套线程 UI。
 */

interface Props {
  documentId: string
  documentTitle?: string
  /** 外部(锚点自动保存)新增后递增,触发重新拉取 */
  refreshKey?: number
  /** 从页内 pin 跳转过来时要聚焦的线程根 id */
  focusId?: string | null
  /** 线程发生增删改后通知宿主刷新页内 pin */
  onMutated?: () => void
  className?: string
  onClose?: () => void
}

function formatTime(value: string): string {
  return formatDateTimeFields(
    value,
    { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' },
    { locale: 'zh-CN', empty: '' },
  )
}

export function DocumentAnnotationsPanel({
  documentId,
  documentTitle,
  refreshKey = 0,
  focusId = null,
  onMutated,
  className,
  onClose,
}: Props) {
  const t = useTranslations('documentAnnotations')
  const [items, setItems] = React.useState<DocumentAnnotationRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [composer, setComposer] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [replyTarget, setReplyTarget] = React.useState<string | null>(null)
  const [replyBody, setReplyBody] = React.useState('')
  const [replyBusy, setReplyBusy] = React.useState(false)
  const asideRef = React.useRef<HTMLElement>(null)
  const paneId = useOptionalPaneId()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const load = React.useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const list = await fetchDocumentAnnotations(documentId)
      setItems(list)
    } catch (e) {
      setError(toFriendlyOr(e, t('loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [documentId, t])

  React.useEffect(() => {
    void load()
  }, [load, refreshKey])

  const roots = React.useMemo(
    () =>
      items.filter((item) => !item.parentId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [items],
  )
  /** 可交回主 AI 的 AI 预审结论:必须有锚点,人工批注永不混入。 */
  const aiFindings = React.useMemo(
    () => roots.filter((root) => root.origin === 'ai' && root.anchor),
    [roots],
  )
  const replies = React.useMemo(() => {
    const map = new Map<string, DocumentAnnotationRecord[]>()
    for (const item of items) {
      if (!item.parentId) continue
      const list = map.get(item.parentId) ?? []
      list.push(item)
      map.set(item.parentId, list)
    }
    for (const list of map.values()) list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    return map
  }, [items])

  // 页内 pin 点进来时把对应线程滚到可视区;线程列表是异步加载的,必须等 items 到齐再找。
  React.useEffect(() => {
    if (!focusId) return
    const timer = window.setTimeout(() => {
      const target = asideRef.current?.querySelector<HTMLElement>(
        `[data-annotation-id="${focusId}"]`,
      )
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target?.focus({ preventScroll: true })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [focusId, items])

  const submitRoot = async () => {
    const text = composer.trim()
    if (!text || submitting) return
    setSubmitting(true)
    setError('')
    try {
      const created = await createDocumentAnnotation({ documentId, body: text })
      setItems((current) => [...current, created])
      setComposer('')
      onMutated?.()
    } catch (e) {
      setError(toFriendlyOr(e, t('saveFailed')))
    } finally {
      setSubmitting(false)
    }
  }

  const submitReply = async (rootId: string) => {
    const text = replyBody.trim()
    if (!text || replyBusy) return
    setReplyBusy(true)
    setError('')
    try {
      const created = await createDocumentAnnotation({ documentId, body: text, parentId: rootId })
      setItems((current) => [...current, created])
      setReplyBody('')
      setReplyTarget(null)
    } catch (e) {
      setError(toFriendlyOr(e, t('replyFailed')))
    } finally {
      setReplyBusy(false)
    }
  }

  const toggleStatus = async (root: DocumentAnnotationRecord) => {
    const next = root.status === 'resolved' ? 'open' : 'resolved'
    setError('')
    try {
      await updateDocumentAnnotation(root.id, documentId, next)
      setItems((current) =>
        current.map((item) =>
          item.id === root.id
            ? { ...item, status: next, updatedAt: new Date().toISOString() }
            : item,
        ),
      )
      onMutated?.()
    } catch (e) {
      setError(toFriendlyOr(e, t('statusUpdateFailed')))
    }
  }

  const removeRoot = async (root: DocumentAnnotationRecord) => {
    const ok = await confirm({
      title: t('deleteTitle'),
      description: t('deleteConfirm'),
      confirmText: t('delete'),
      variant: 'destructive',
    })
    if (!ok) return
    setError('')
    try {
      await deleteDocumentAnnotation(root.id, documentId)
      setItems((current) =>
        current.filter((item) => item.id !== root.id && item.parentId !== root.id),
      )
      onMutated?.()
    } catch (e) {
      setError(toFriendlyOr(e, t('deleteFailed')))
    }
  }

  return (
    <aside
      ref={asideRef}
      className={cn(
        'flex h-full min-h-0 flex-col overflow-hidden rounded-xl bg-background shadow-elevation-xl',
        className,
      )}
      data-testid="document-annotations-panel"
    >
      <ConfirmDialogRenderer />
      <div className="flex shrink-0 items-start justify-between gap-2 p-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 section-title-sm">
            <MessageSquare className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            {t('panelTitle')}
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
              {roots.length}
            </span>
          </div>
          {documentTitle ? (
            <Tooltip content={documentTitle}>
              <p className="mt-0.5 truncate text-size-caption text-muted-foreground">
                {documentTitle}
              </p>
            </Tooltip>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {aiFindings.length > 0 ? (
            <Button
              variant="ghost"
              size="xs"
              className="gap-1 px-1.5 text-size-badge text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40"
              aria-label={t('handoffAllAria')}
              data-testid="annotation-ai-handoff-all"
              onClick={() => {
                const first = aiFindings[0]
                if (!first?.anchor) return
                const rawAnchor = first.anchor as Record<string, unknown>
                emitAnchorReference({
                  text: t('handoffAllMessage', {
                    count: aiFindings.length,
                    items: aiFindings
                      .map(
                        (finding, index) =>
                          `${index + 1}. [${finding.label || t('aiReview')}] ${finding.body}`,
                      )
                      .join('\n\n'),
                  }),
                  anchor: rawAnchor as unknown as AnnotationAnchor,
                  source: 'ai-finding',
                  paneId,
                  page: typeof rawAnchor.page === 'number' ? rawAnchor.page : undefined,
                  slide: typeof rawAnchor.slide === 'number' ? rawAnchor.slide : undefined,
                  element: typeof rawAnchor.element === 'string' ? rawAnchor.element : undefined,
                  note: aiFindings.map((finding) => finding.body).join('\n\n'),
                  autoSend: true,
                  autoSendPrompt:
                    t('handoffAllPrompt'),
                })
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('handoffAll')}
            </Button>
          ) : null}
          <Tooltip content={t('refresh')}>
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => void load()}
                disabled={loading}
                aria-label={t('refresh')}
              >
                <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              </Button>
            </span>
          </Tooltip>
          {onClose ? (
            <Tooltip content={t('closePanel')}>
              <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={t('closePanel')}>
                <X className="h-4 w-4" />
              </Button>
            </Tooltip>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 space-y-1.5 p-3">
        <Textarea
          value={composer}
          onChange={(e) => setComposer(e.target.value)}
          rows={3}
          maxLength={4000}
          placeholder={t('composerPlaceholder')}
          className="font-[weight:inherit] w-full resize-none rounded-md border border-line-divider bg-background px-2 py-1.5 text-label text-foreground placeholder:text-muted-foreground/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          data-testid="annotation-composer"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-size-badge text-muted-foreground">
            {t('composerHint')}
          </span>
          <Button
            size="xs"
            onClick={() => void submitRoot()}
            disabled={!composer.trim() || submitting}
            className="gap-1 px-2 text-size-caption"
          >
            {submitting ? (
              <Loading iconOnly size="md" className="h-3 w-3" />
            ) : (
              <Send className="h-3 w-3" />
            )}
            {t('submit')}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="mx-3 mt-2 rounded-md border border-line-danger bg-rose-50 px-2 py-1.5 text-size-caption text-rose-600 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {loading ? (
          <div className="font-[weight:inherit] flex items-center justify-center py-8 text-label text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            {t('loading')}
          </div>
        ) : roots.length === 0 ? (
          <Empty
            variant="dense"
            icon={MessageSquare}
            title={t('emptyTitle')}
            description={t('emptyDesc')}
            className="py-8"
          />
        ) : (
          roots.map((root) => {
            const rootReplies = replies.get(root.id) ?? []
            const focused = root.id === focusId
            return (
              <article
                key={root.id}
                tabIndex={-1}
                className={cn(
                  'rounded-lg border border-line-container p-2.5 outline-none transition-shadow',
                  root.status === 'resolved'
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/10'
                    : 'border-line-divider bg-muted/20',
                  focused && 'ring-2 ring-line-selected ring-offset-1',
                )}
                data-testid="document-annotation-thread"
                data-annotation-id={root.id}
                data-annotation-status={root.status}
                data-annotation-focused={focused ? 'true' : undefined}
              >
                <div className="flex flex-wrap items-center gap-1.5 text-size-badge text-muted-foreground">
                  <span className="font-medium text-foreground">{root.author}</span>
                  {root.origin === 'ai' ? (
                    <span className="rounded bg-violet-500/10 px-1 py-0.5 font-medium text-violet-700 dark:text-violet-300">
                      {t('aiReview')}
                    </span>
                  ) : null}
                  <span>{formatTime(root.createdAt)}</span>
                  {root.status === 'resolved' ? (
                    <span className="rounded bg-emerald-500/10 px-1 py-0.5 text-emerald-700 dark:text-emerald-300">
                      {t('resolved')}
                    </span>
                  ) : null}
                </div>
                {root.label ? (
                  <span className="mt-1.5 inline-flex max-w-full truncate rounded-md bg-primary/10 px-1.5 py-0.5 text-size-badge font-medium text-primary">
                    {root.label}
                  </span>
                ) : null}
                {root.excerpt ? (
                  <blockquote className="mt-1.5 line-clamp-2 border-l-2 border-line-divider pl-2 text-size-badge text-muted-foreground">
                    {root.excerpt}
                  </blockquote>
                ) : null}
                <p className="font-[weight:inherit] mt-1.5 whitespace-pre-wrap break-words text-label leading-relaxed text-foreground">
                  {root.body}
                </p>

                {rootReplies.length > 0 ? (
                  <div className="mt-2 space-y-1.5 border-l border-line-divider pl-2">
                    {rootReplies.map((reply) => (
                      <div key={reply.id} className="text-size-caption">
                        <div className="flex flex-wrap items-center gap-1 text-size-badge text-muted-foreground">
                          <span className="font-medium text-foreground">{reply.author}</span>
                          <span>{formatTime(reply.createdAt)}</span>
                        </div>
                        <p className="whitespace-pre-wrap break-words text-foreground">
                          {reply.body}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {replyTarget === root.id ? (
                  <div className="mt-2 space-y-1">
                    <Textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={2}
                      maxLength={4000}
                      placeholder={t('replyPlaceholder')}
                      className="w-full resize-none rounded-md border border-line-divider bg-background px-2 py-1 text-size-caption focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                      data-testid="annotation-reply-input"
                    />
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-1.5 text-size-badge"
                        onClick={() => {
                          setReplyTarget(null)
                          setReplyBody('')
                        }}
                      >
                        {t('cancel')}
                      </Button>
                      <Button
                        size="sm"
                        className="h-6 gap-1 px-1.5 text-size-badge"
                        disabled={!replyBody.trim() || replyBusy}
                        onClick={() => void submitReply(root.id)}
                      >
                        {replyBusy ? (
                          <Loading iconOnly size="md" className="h-3 w-3" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        {t('send')}
                      </Button>
                    </div>
                  </div>
                ) : null}

                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {root.origin === 'ai' && root.anchor ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 px-1.5 text-size-badge text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-950/40"
                      aria-label={t('handoffOneAria')}
                      onClick={() => {
                        const rawAnchor = root.anchor as Record<string, unknown>
                        emitAnchorReference({
                          text: `[${root.label || t('aiReview')}] ${root.body.slice(0, 1200)}\n\n${t('handoffOnePrompt')}`,
                          anchor: rawAnchor as unknown as AnnotationAnchor,
                          source: 'ai-finding',
                          paneId,
                          page: typeof rawAnchor.page === 'number' ? rawAnchor.page : undefined,
                          slide: typeof rawAnchor.slide === 'number' ? rawAnchor.slide : undefined,
                          element:
                            typeof rawAnchor.element === 'string' ? rawAnchor.element : undefined,
                          excerpt: root.excerpt ?? undefined,
                          note: root.body,
                          autoSend: true,
                          autoSendPrompt: t('handoffOnePrompt'),
                        })
                      }}
                      data-testid="annotation-ai-handoff"
                    >
                      <Sparkles className="h-3 w-3" />
                      {t('handoffOne')}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-1.5 text-size-badge"
                    onClick={() => {
                      setReplyTarget(root.id)
                      setReplyBody('')
                    }}
                  >
                    <MessageSquare className="h-3 w-3" />
                    {t('reply')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-1.5 text-size-badge"
                    onClick={() => void toggleStatus(root)}
                  >
                    {root.status === 'resolved' ? (
                      <>
                        <RotateCcw className="h-3 w-3" />
                        {t('reopen')}
                      </>
                    ) : (
                      <>
                        <Check className="h-3 w-3" />
                        {t('markResolved')}
                      </>
                    )}
                  </Button>
                  <Tooltip content={t('deleteAria')}>
                    <RowDeleteButton
                      variant="ghost"
                      size="sm"
                      className="ml-auto h-6 gap-1 px-1.5 text-size-badge text-muted-foreground hover:text-rose-600"
                      onClick={() => void removeRoot(root)}
                      aria-label={t('deleteAria')}
                      tone="default"
                      iconClassName="h-3 w-3"
                    />
                  </Tooltip>
                </div>
              </article>
            )
          })
        )}
      </div>
    </aside>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠