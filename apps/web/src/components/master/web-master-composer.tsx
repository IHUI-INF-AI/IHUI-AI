// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话 · Web 原生输入卡（2026-12-20 Web 原生渲染红线收口）。
 *
 * 不再经 react-native-web 渲染 RN 共享 MasterComposer；附件上传（选/拖/贴）、
 * 实时语音弹层、加号菜单与总管发送接线保持原样，并遵守 Web 原生组件规范。
 * 头部附件条与加号菜单进 web-master-composer-header，拒因文案进 web-master-composer-utils。
 */
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { ArrowUp, Mic, Plus, Square, X } from 'lucide-react'
import type { ChatAttachmentInput } from '@ihui/types'
import {
  INITIAL_COMPOSITION_LATCH,
  isCompositionEndPress,
  noteCompositionEnd,
  noteCompositionStart,
  noteKeyDown,
  noteKeyUp,
  shouldSubmitOnEnter,
  type CompositionLatch,
} from '@ihui/shared/chat/enter-submit'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'

import { toast } from '@/components/common/Toaster'
import { subscribePendingAiPrompt, takePendingAiPrompt } from '@/lib/ai-handoff-pending'
import {
  CHAT_ATTACHMENT_ACCEPT,
  canSendReferences,
  useMessageReferences,
} from '@/hooks/use-message-references'
import { WebMasterComposerHeader } from './web-master-composer-header'
import { describeRejections } from './web-master-composer-utils'

const RealtimeVoiceDialog = dynamic(
  () => import('@/components/chat/realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

interface WebMasterComposerProps {
  placeholder: string
  isStreaming: boolean
  onSend: (
    content: string,
    attachments?: ChatAttachmentInput[],
  ) => boolean | void | Promise<boolean | void>
  onStop?: () => void
  onQueueFollowUp?: (
    content: string,
    attachments?: ChatAttachmentInput[],
  ) => boolean | void | Promise<boolean | void>
  focusOnMount?: boolean
  modelSlot?: React.ReactNode
  onNewSession?: () => void
}

export function WebMasterComposer({
  placeholder,
  isStreaming,
  onSend,
  onStop,
  onQueueFollowUp,
  focusOnMount = false,
  modelSlot,
  onNewSession,
}: WebMasterComposerProps) {
  const t = useTranslations('chat')
  const tm = useTranslations('masterChat')
  const [value, setValue] = React.useState('')
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [voiceOpen, setVoiceOpen] = React.useState(false)
  const voiceBtnRef = React.useRef<HTMLButtonElement | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)
  const latchRef = React.useRef<CompositionLatch>(INITIAL_COMPOSITION_LATCH)
  const valueRef = React.useRef(value)
  valueRef.current = value
  const submitRef = React.useRef<() => void>(() => {})
  const refs = useMessageReferences()
  const { canSend: attachmentsReady, blockingReason } = canSendReferences(refs.references)

  React.useEffect(() => {
    const handoff = takePendingAiPrompt()
    if (handoff) setValue(handoff)
    return subscribePendingAiPrompt((prompt) => setValue(prompt))
  }, [])

  React.useEffect(() => {
    if (!focusOnMount) return
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [focusOnMount])

  React.useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, MASTER_COMPOSER_SPEC.input.maxHeight)}px`
  }, [value])

  React.useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const addFiles = React.useCallback(
    (files: File[]) => {
      if (files.length === 0) return
      const rejections = refs.addFileReferences(files)
      if (rejections.length > 0) {
        toast.error(tm('someAttachmentsFailed'), { description: describeRejections(rejections, tm) })
      }
    },
    [refs],
  )

  const buildAttachments = React.useCallback((): ChatAttachmentInput[] => {
    return refs.references
      .filter((item) => item.uploadState === 'ready' && item.fileId)
      .map((item) => {
        const file = refs.getPendingFile(item.id)
        return {
          fileId: item.fileId as string,
          name: item.label,
          ...(file?.type ? { mimeType: file.type } : {}),
          ...(typeof item.size === 'number' ? { size: item.size } : {}),
        }
      })
  }, [refs])

  const guardAttachments = React.useCallback((): boolean => {
    if (attachmentsReady) return true
    toast.error(tm('attachmentStillUploading'), {
      description:
        blockingReason === 'uploading' ? tm('attachmentUploadingDesc') : tm('attachmentErrorDesc'),
    })
    return false
  }, [attachmentsReady, blockingReason])

  const clearDraft = React.useCallback(() => {
    setValue('')
    refs.resetReferences()
    setMenuOpen(false)
  }, [refs])

  const acceptSent = React.useCallback(
    (result: boolean | void | Promise<boolean | void>) => {
      if (result && typeof (result as Promise<boolean | void>).then === 'function') {
        void Promise.resolve(result).then((sent) => {
          if (sent !== false) clearDraft()
        })
        return
      }
      if (result !== false) clearDraft()
    },
    [clearDraft],
  )

  const submit = React.useCallback(() => {
    const text = value.trim()
    if (!text || !guardAttachments()) return
    const attachments = buildAttachments()
    acceptSent(onSend(text, attachments.length > 0 ? attachments : undefined))
  }, [acceptSent, buildAttachments, guardAttachments, onSend, value])
  submitRef.current = submit

  const handleCompositionStart = React.useCallback(() => {
    latchRef.current = noteCompositionStart()
  }, [])
  const handleCompositionEnd = React.useCallback(() => {
    latchRef.current = noteCompositionEnd(nowMs())
  }, [])
  const handleKeyUp = React.useCallback(() => {
    latchRef.current = noteKeyUp(latchRef.current)
  }, [])
  const handleKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const at = nowMs()
    const latch = latchRef.current
    const nativeComposing =
      event.nativeEvent.isComposing === true || event.nativeEvent.keyCode === 229
    const allowed = shouldSubmitOnEnter({
      key: event.key,
      shiftKey: event.shiftKey,
      defaultPrevented: event.defaultPrevented,
      localComposing: latch.active,
      nativeComposing,
      justEndedComposing: isCompositionEndPress(latch, at),
      imeKeyCode229: event.nativeEvent.keyCode === 229,
      hasContent: valueRef.current.trim().length > 0,
    })
    latchRef.current = noteKeyDown(latch)
    if (!allowed) return
    event.preventDefault()
    submitRef.current()
  }, [])

  const handleQueueFollowUp = React.useCallback(() => {
    if (!onQueueFollowUp) return
    const text = value.trim()
    if (!text || !guardAttachments()) return
    const attachments = buildAttachments()
    acceptSent(onQueueFollowUp(text, attachments.length > 0 ? attachments : undefined))
  }, [acceptSent, buildAttachments, guardAttachments, onQueueFollowUp, value])

  const hasMenu = Boolean(onNewSession) || refs.references.length > 0 || value.length > 0
  const showHeader = refs.references.length > 0 || menuOpen
  const canSubmit = value.trim().length > 0 && attachmentsReady

  const headerSlot = showHeader ? (
    <WebMasterComposerHeader
      references={refs.references}
      menuOpen={menuOpen}
      hasValue={value.length > 0}
      onRetryReference={(id) => refs.retryReference(id)}
      onRemoveReference={(id) => refs.removeReference(id)}
      onPickAttachment={() => {
        setMenuOpen(false)
        fileInputRef.current?.click()
      }}
      onNewSession={
        onNewSession
          ? () => {
              setMenuOpen(false)
              onNewSession()
            }
          : undefined
      }
      onClearDraft={clearDraft}
    />
  ) : null

  return (
    <div
      ref={rootRef}
      className="mx-auto w-full px-4 pt-3 pb-px"
      style={{ maxWidth: 'var(--chat-content-width, 48rem)' }}
      onDragOver={(event) => {
        if (event.dataTransfer?.types?.includes('Files')) event.preventDefault()
      }}
      onDrop={(event) => {
        const files = Array.from(event.dataTransfer?.files ?? [])
        if (files.length === 0) return
        event.preventDefault()
        addFiles(files)
      }}
      onPaste={(event) => {
        const files = Array.from(event.clipboardData?.files ?? [])
        if (files.length === 0) return
        event.preventDefault()
        addFiles(files)
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={CHAT_ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          event.target.value = ''
          addFiles(files)
        }}
      />

      <div className="rounded-xl border border-line-container bg-card">
        {headerSlot}
        <div className="px-3 pt-2">
          <div
            className="mx-auto mb-1 h-1.5 w-14 rounded-md border border-line-container bg-card"
            aria-hidden="true"
          />
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onCompositionStart={handleCompositionStart}
              onCompositionEnd={handleCompositionEnd}
              onKeyUp={handleKeyUp}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              rows={MASTER_COMPOSER_SPEC.input.defaultLines}
              aria-label={placeholder}
              className="block w-full resize-none border-0 bg-transparent pr-3 text-body leading-snug outline-none placeholder:text-muted-foreground"
            />
            {value.length > 0 ? (
              <button
                type="button"
                onClick={() => setValue('')}
                aria-label={t('clearInputAriaLabel')}
                className="absolute right-0 top-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1 px-2 pb-2 pt-1">
          <button
            type="button"
            data-testid="master-composer-plus"
            aria-label={menuOpen ? tm('menuCollapseAria') : tm('menuExpandAria')}
            aria-expanded={menuOpen}
            disabled={!hasMenu && !menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-muted disabled:opacity-40 ${menuOpen ? 'bg-muted text-foreground' : 'text-muted-foreground'}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            ref={voiceBtnRef}
            type="button"
            data-testid="master-composer-voice"
            aria-label={t('voiceRealtime')}
            onClick={() => setVoiceOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="mx-1 h-5 w-px bg-line-divider" aria-hidden="true" />
          {modelSlot}

          <div className="ml-auto flex items-center gap-1">
            {value.length > 0 ? (
              <span className="pr-1 text-label text-muted-foreground">
                {t('charCount', { count: value.length })}
              </span>
            ) : null}
            {isStreaming ? (
              <>
                {onQueueFollowUp && value.trim().length > 0 ? (
                  <button
                    type="button"
                    data-testid="master-composer-send"
                    aria-label={t('send')}
                    disabled={!attachmentsReady}
                    onClick={handleQueueFollowUp}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
                <button
                  type="button"
                  data-testid="master-composer-stop"
                  aria-label={t('stop')}
                  onClick={() => onStop?.()}
                  className={
                    value.trim().length > 0
                      ? 'inline-flex h-8 w-8 items-center justify-center rounded-md border border-line-container bg-card text-foreground transition hover:bg-secondary'
                      : 'inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition hover:opacity-90'
                  }
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="master-composer-send"
                aria-label={t('send')}
                disabled={!canSubmit}
                onClick={submit}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="px-2 pt-1.5 text-center text-label text-muted-foreground">
        {t('aiDisclaimer')}
      </p>

      {voiceOpen ? <RealtimeVoiceDialog open anchorRef={voiceBtnRef} onClose={() => setVoiceOpen(false)} /> : null}
    </div>
  )
}