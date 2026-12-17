// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { useTranslations } from 'next-intl'
import type { ChatMessage } from '@/stores/chat'
import type { ChatStore } from '@/stores/chat-pane-context'
import { plainTextForClipboard } from '@/components/ai/progress-sections/message-context-menu'
import { fetchApi } from '@/lib/api'
import { buildTurnDeepLinkUrl } from '@/lib/turn-deeplink'
import { toast } from '@/components/common'
import { setMessageFlags } from '@ihui/api-client'
import { hasSummarizedMetadata } from '@ihui/shared/chat'
import { useLazyMessageMetadata } from '@/hooks/use-lazy-message-metadata'
import type { FeedbackSurveyPayload } from '@ihui/shared/chat/element-pack'
import { useSelectionAnnotationsStore } from '@/stores/d180-selection-annotations'

const FILE_MODIFY_TOOLS = new Set([
  'edit_file',
  'file_edit',
  'write_file',
  'create_file',
  'delete_file',
])

/**
 * 点击「编辑」时才需要知道本条之后有没有成功改过文件。
 * 旧实现放在 Hook 顶层每次渲染都全表 findIndex + slice + some：流式每 token
 * 重渲染末条消息时都从 0 扫整段会话，纯为一次尚未打开的弹窗选项白做功。
 */
function hasFileChangesAfterMessage(chatStore: ChatStore, messageId: string): boolean {
  const all = chatStore.getState().messages
  const idx = all.findIndex((mm) => mm.id === messageId)
  if (idx === -1) return false
  for (let i = idx + 1; i < all.length; i += 1) {
    const toolCalls = all[i]!.toolCalls
    if (
      toolCalls?.some((tc) => FILE_MODIFY_TOOLS.has(tc.toolName) && tc.status === 'success')
    ) {
      return true
    }
  }
  return false
}

interface Params {
  message: ChatMessage
  isUser: boolean
  isSystem: boolean
  isStreaming: boolean
  paneId: string | null | undefined
  conversationId: string | null | undefined
  turnOrdinal: number | undefined
  chatStore: ChatStore
}

/** O76b-9:MessageItem 的动作状态/回调整体下沉,父件只消费返回值。 */
export function useMessageItemActions({
  message: m,
  isUser,
  isSystem,
  isStreaming,
  paneId,
  conversationId,
  turnOrdinal,
  chatStore,
}: Params) {
  const t = useTranslations('chat')

  const [flagPending, setFlagPending] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const copyTimerRef = React.useRef<number | null>(null)
  const [editDialogOpen, setEditDialogOpen] = React.useState(false)
  const [editDraft, setEditDraft] = React.useState('')
  const [editRollbackFiles, setEditRollbackFiles] = React.useState(true)
  const [editHasFileChangesAfter, setEditHasFileChangesAfter] = React.useState(false)
  const [aiEditDialogOpen, setAiEditDialogOpen] = React.useState(false)
  const [aiEditDraft, setAiEditDraft] = React.useState('')
  const [contentVisible, setContentVisible] = React.useState(true)
  const [galleryIndices, setGalleryIndices] = React.useState<Record<string, number>>({})
  const [metadataExpanded, setMetadataExpanded] = React.useState(false)
  const [publishDialogOpen, setPublishDialogOpen] = React.useState(false)
  const [surveyOpen, setSurveyOpen] = React.useState(false)

  React.useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ messageId: string }>).detail
      if (detail?.messageId === m.id) setSurveyOpen(true)
    }
    window.addEventListener('ihui:feedback-survey-open', onOpen)
    return () => window.removeEventListener('ihui:feedback-survey-open', onOpen)
  }, [m.id])

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [])

  const handleCopy = React.useCallback(
    async (e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation()
      e.preventDefault()
      const text = isUser ? m.content : plainTextForClipboard(m.content)
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text)
        } else {
          const ta = document.createElement('textarea')
          ta.value = text
          ta.setAttribute('readonly', '')
          ta.style.position = 'absolute'
          ta.style.left = '-9999px'
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          document.body.removeChild(ta)
        }
        setCopied(true)
        const successLabel = t('copied') === 'copied' ? 'Copied' : t('copied')
        if (successLabel === 'copied') {
          console.warn('[i18n] Missing translation for key: chat.copied')
        }
        toast.success(successLabel)
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current)
        }
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 1500)
      } catch (err) {
        const errLabel = t('copyFailed') === 'copyFailed' ? 'Copy failed' : t('copyFailed')
        if (errLabel === 'copyFailed') {
          console.warn('[i18n] Missing translation for key: chat.copyFailed')
        }
        toast.error(errLabel, {
          description: err instanceof Error ? err.message : String(err),
        })
      }
    },
    [isUser, m.content, t],
  )

  const handleRegenerate = React.useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('ihui:regenerate-message', { detail: { messageId: m.id, paneId } }),
    )
    toast.info(t('regenerating') === 'regenerating' ? 'Regenerating...' : t('regenerating'))
  }, [m.id, t, paneId])

  const handleToggleFlag = React.useCallback(
    async (kind: 'pinned' | 'bookmarked') => {
      if (flagPending) return
      setFlagPending(true)
      try {
        const payload =
          kind === 'pinned' ? { pinned: !m.pinnedAt } : { bookmarked: !m.bookmarkedAt }
        const res = await setMessageFlags({ messageId: m.id, ...payload })
        if (!res.success) {
          toast.error(t('message.flagFailed'), { description: res.error })
          return
        }
        const written = res.data?.message
        chatStore.getState().patchMessageFlags(m.id, {
          pinnedAt: written?.pinnedAt ?? null,
          bookmarkedAt: written?.bookmarkedAt ?? null,
        })
      } finally {
        setFlagPending(false)
      }
    },
    [flagPending, m.bookmarkedAt, m.id, m.pinnedAt, t, chatStore],
  )

  const handleDelete = React.useCallback(() => {
    const store = chatStore.getState()
    const next = store.messages.filter((msg) => msg.id !== m.id)
    if (next.length !== store.messages.length) {
      chatStore.setState({ messages: next })
      toast.success(t('messageDeleted') === 'messageDeleted' ? 'Deleted' : t('messageDeleted'))
    }
  }, [m.id, t, chatStore])

  const handleShare = React.useCallback(
    async (e?: React.MouseEvent | React.KeyboardEvent) => {
      e?.stopPropagation()
      e?.preventDefault()
      const convId = chatStore.getState().conversationId
      if (!convId) return

      let shareToken: string | null = null
      try {
        const r = await fetchApi<{ token: string }>(`/api/chat/conversations/${convId}/share`, {
          method: 'POST',
        })
        if (!r.success || !r.data?.token) throw new Error(r.error || '获取分享链接失败')
        shareToken = r.data.token
      } catch (err: unknown) {
        if (err instanceof Error) toast.error(err.message)
        else toast.error(t('copyFailed'))
        return
      }

      try {
        const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
        const shareUrl = `${baseUrl}/chat/share/${shareToken}`
        const bodyLines = [plainTextForClipboard(m.content).trimEnd(), '', shareUrl]
        const finalText = bodyLines.join('\n')

        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(finalText)
        } else {
          const ta = document.createElement('textarea')
          ta.value = finalText
          ta.setAttribute('readonly', '')
          ta.style.position = 'absolute'
          ta.style.left = '-9999px'
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          document.body.removeChild(ta)
        }
        toast.success(t('message.shareLinkCopied'))
      } catch {
        toast.error(t('copyFailed'))
      }
    },
    [m.content, t, chatStore],
  )

  const handleShareTurn = React.useCallback(
    async (e?: React.MouseEvent | React.KeyboardEvent) => {
      e?.stopPropagation()
      e?.preventDefault()
      const convId = chatStore.getState().conversationId
      if (!convId) return

      try {
        const turnUrl = buildTurnDeepLinkUrl(window.location.origin, convId, turnOrdinal as number)
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(turnUrl)
        } else {
          const ta = document.createElement('textarea')
          ta.value = turnUrl
          ta.setAttribute('readonly', '')
          ta.style.position = 'absolute'
          ta.style.left = '-9999px'
          document.body.appendChild(ta)
          ta.select()
          document.execCommand('copy')
          document.body.removeChild(ta)
        }
        toast.success(t('message.shareTurnCopied'))
      } catch {
        toast.error(t('copyFailed'))
      }
    },
    [turnOrdinal, t, chatStore],
  )

  const handleReply = React.useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('ihui:reply-message', { detail: { messageId: m.id, paneId } }),
    )
  }, [m.id, paneId])

  const handleEdit = React.useCallback(() => {
    if (isStreaming) return
    setEditDraft(m.content)
    setEditRollbackFiles(true)
    setEditHasFileChangesAfter(hasFileChangesAfterMessage(chatStore, m.id))
    setEditDialogOpen(true)
  }, [chatStore, m.content, m.id, isStreaming])

  const handleEditSave = React.useCallback(() => {
    const text = editDraft.trim()
    if (!text || text === m.content || isStreaming) return
    window.dispatchEvent(
      new CustomEvent('ihui:edit-message', {
        detail: {
          messageId: m.id,
          paneId,
          content: text,
          rollbackFiles: editHasFileChangesAfter && editRollbackFiles,
        },
      }),
    )
    setEditDialogOpen(false)
    setEditDraft('')
  }, [editDraft, m.content, m.id, isStreaming, editHasFileChangesAfter, editRollbackFiles, paneId])

  const handleAiEdit = React.useCallback(() => {
    if (isStreaming) return
    setAiEditDraft(m.content)
    setAiEditDialogOpen(true)
  }, [m.content, isStreaming])

  const handleAiEditSave = React.useCallback(() => {
    const text = aiEditDraft.trim()
    if (!text || text === m.content || isStreaming) return
    window.dispatchEvent(
      new CustomEvent('ihui:edit-ai-message', {
        detail: { messageId: m.id, content: text, paneId },
      }),
    )
    setAiEditDialogOpen(false)
    setAiEditDraft('')
  }, [aiEditDraft, m.content, m.id, isStreaming, paneId])

  const handleToggleVisibility = React.useCallback(() => {
    setContentVisible((prev) => !prev)
  }, [])

  const messageImages = React.useMemo(() => {
    if (!m.toolCalls) return []
    return m.toolCalls
      .map((tc) => tc.image_url)
      .filter((url): url is string => typeof url === 'string' && url.length > 0)
  }, [m.toolCalls])

  const imageGallery = React.useMemo(() => messageImages.map((url) => ({ url })), [messageImages])

  const galleryIndexByCallId = React.useMemo(() => {
    const map = new Map<string, number>()
    let next = 0
    for (const tc of m.toolCalls ?? []) {
      if (typeof tc.image_url === 'string' && tc.image_url.length > 0) {
        map.set(tc.id, next)
        next += 1
      }
    }
    return map
  }, [m.toolCalls])

  const handleDownloadImages = React.useCallback(() => {
    if (messageImages.length === 0) return
    messageImages.forEach((url, idx) => {
      const a = document.createElement('a')
      a.href = url
      a.download = `ai-image-${m.id}-${idx + 1}`
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    })
    toast.success(
      t('downloadStarted') === 'downloadStarted' ? 'Download started' : t('downloadStarted'),
    )
  }, [messageImages, m.id, t])

  const summarizedMetadata = hasSummarizedMetadata(m.metadata)
  const lazyMetadata = useLazyMessageMetadata(conversationId, m.id)
  const loadLazyMetadata = lazyMetadata.load
  const handleToggleMetadata = React.useCallback(() => {
    const next = !metadataExpanded
    setMetadataExpanded(next)
    if (next && summarizedMetadata) loadLazyMetadata()
  }, [metadataExpanded, summarizedMetadata, loadLazyMetadata])
  const hasMetadata =
    summarizedMetadata ||
    (Boolean(m.meta) &&
      typeof m.meta === 'object' &&
      'usage' in (m.meta as Record<string, unknown>))

  const handleRetry = React.useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()
      e?.preventDefault()
      window.dispatchEvent(
        new CustomEvent('ihui:retry-message', { detail: { messageId: m.id, paneId } }),
      )
      const retryLabel = t('retry') === 'retry' ? 'Retrying…' : t('retry')
      if (retryLabel === 'retry') {
        console.warn('[i18n] Missing translation for key: chat.retry')
      }
      toast.info(retryLabel)
    },
    [m.id, t, paneId],
  )

  const handleSurveySubmit = React.useCallback(
    async (payload: FeedbackSurveyPayload) => {
      const rating: 'like' | 'dislike' = payload.answer === 'solved' ? 'like' : 'dislike'
      try {
        const res = await fetchApi<{ rated: boolean }>('/api/chat/messages/feedback', {
          method: 'POST',
          body: JSON.stringify({
            messageId: payload.messageId,
            rating,
            ...(payload.comment ? { comment: payload.comment } : {}),
          }),
        })
        if (!res.success) throw new Error(res.error || '反馈提交失败')
        window.dispatchEvent(
          new CustomEvent('ihui:feedback-rating-sync', {
            detail: { messageId: payload.messageId, rating },
          }),
        )
      } catch (err) {
        toast.error(t('toast.feedbackFailed'), {
          description: err instanceof Error ? err.message : String(err),
        })
      }
    },
    [t],
  )

  const contentAreaRef = React.useRef<HTMLDivElement>(null)
  const [selectionText, setSelectionText] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (isUser || isSystem || m.error) return
    const onSelectionChange = () => {
      const sel = window.getSelection()
      const anchor = sel?.anchorNode ?? null
      if (!sel || sel.isCollapsed || !anchor || !contentAreaRef.current?.contains(anchor)) {
        setSelectionText(null)
        return
      }
      const text = sel.toString().trim()
      setSelectionText(text || null)
    }
    document.addEventListener('selectionchange', onSelectionChange)
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [isUser, isSystem, m.error])

  const handleQuoteSelection = React.useCallback(() => {
    if (!selectionText) return
    window.dispatchEvent(
      new CustomEvent('ihui:add-text-reference', { detail: { text: selectionText, paneId } }),
    )
    window.getSelection()?.removeAllRanges()
    setSelectionText(null)
    toast.success(t('quoteSelectionAdded'))
  }, [selectionText, t, paneId])

  const handleAddSelectionAttachment = React.useCallback(() => {
    if (!selectionText) return
    window.dispatchEvent(
      new CustomEvent('ihui:add-selection-attachment', {
        detail: { text: selectionText, paneId },
      }),
    )
    window.getSelection()?.removeAllRanges()
    setSelectionText(null)
  }, [selectionText, paneId])

  const handleAnnotateSelection = React.useCallback(() => {
    if (!selectionText) return
    useSelectionAnnotationsStore.getState().addAnnotation(conversationId ?? '', m.id, selectionText)
    window.getSelection()?.removeAllRanges()
    setSelectionText(null)
  }, [selectionText, conversationId, m.id])

  const copyLabel = t('copy') === 'copy' ? '复制' : t('copy')

  return {
    copied,
    copyLabel,
    handleCopy,
    handleRegenerate,
    flagPending,
    handleToggleFlag,
    handleDelete,
    handleShare,
    handleShareTurn,
    handleReply,
    editDialogOpen,
    setEditDialogOpen,
    editDraft,
    setEditDraft,
    editRollbackFiles,
    setEditRollbackFiles,
    hasFileChangesAfter: editHasFileChangesAfter,
    handleEdit,
    handleEditSave,
    aiEditDialogOpen,
    setAiEditDialogOpen,
    aiEditDraft,
    setAiEditDraft,
    handleAiEdit,
    handleAiEditSave,
    contentVisible,
    handleToggleVisibility,
    messageImages,
    imageGallery,
    galleryIndexByCallId,
    galleryIndices,
    setGalleryIndices,
    handleDownloadImages,
    metadataExpanded,
    setMetadataExpanded,
    summarizedMetadata,
    lazyMetadata,
    handleToggleMetadata,
    hasMetadata,
    publishDialogOpen,
    setPublishDialogOpen,
    handleRetry,
    surveyOpen,
    setSurveyOpen,
    handleSurveySubmit,
    contentAreaRef,
    selectionText,
    handleQuoteSelection,
    handleAddSelectionAttachment,
    handleAnnotateSelection,
  }
}

export type MessageItemActions = ReturnType<typeof useMessageItemActions>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
