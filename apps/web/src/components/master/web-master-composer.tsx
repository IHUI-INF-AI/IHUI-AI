// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话 · Web 原生输入卡（2026-12-20 Web 原生渲染红线收口）。
 *
 * 不再经 react-native-web 渲染 RN 共享 MasterComposer；附件上传（选/拖/贴）、
 * 实时语音弹层、加号菜单与总管发送接线保持原样，并遵守 Web 原生组件规范。
 * 2026-12-28 统一：输入区复用共享 WebInputCore，外壳复用 .ai-input-shell，
 * 任务进行中的光带/停止键样式复用 LaserHaloRing 与主对话同一套类，不再另起第二套视觉。
 * 头部附件条与加号菜单进 web-master-composer-header，拒因文案进 web-master-composer-utils。
 */
import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Mic, Plus } from 'lucide-react'
import type { ChatAttachmentInput } from '@ihui/types'

import { toast } from '@/components/common/Toaster'
import { playSendPlaneFlight } from '@/components/chat/send-plane-flight'
import {
  ComposerSendStopActions,
  ComposerShell,
  ComposerToolbar,
} from '@/components/chat/composer-frame'
import { WebInputCore, type WebInputCoreHandle } from '@/components/chat/web-input-core'
import { subscribePendingAiPrompt, takePendingAiPrompt } from '@/lib/ai-handoff-pending'
import {
  CHAT_ATTACHMENT_ACCEPT,
  canSendReferences,
  useMessageReferences,
} from '@/hooks/use-message-references'
import { WebMasterComposerHeader } from './web-master-composer-header'
import { describeRejections } from './web-master-composer-utils'
import { MASTER_VOICE_DIALOG_EVENT } from './MasterVoiceButton'
import { TapTarget, Input, Button, InputShellProvider } from '@ihui/ui-react'

const RealtimeVoiceDialog = dynamic(
  () => import('@/components/chat/realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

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
  const [voiceAutoStart, setVoiceAutoStart] = React.useState(false)
  const voiceBtnRef = React.useRef<HTMLButtonElement | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const inputCoreRef = React.useRef<WebInputCoreHandle | null>(null)
  const refs = useMessageReferences()
  const { canSend: attachmentsReady, blockingReason } = canSendReferences(refs.references)

  React.useEffect(() => {
    const handoff = takePendingAiPrompt()
    if (handoff) setValue(handoff)
    return subscribePendingAiPrompt((prompt) => setValue(prompt))
  }, [])

  React.useEffect(() => {
    if (!focusOnMount) return
    const timer = window.setTimeout(() => inputCoreRef.current?.focus(), 0)
    return () => window.clearTimeout(timer)
  }, [focusOnMount])

  // 悬浮窗顶栏语音按钮 → 实时语音胶囊：点一下直接开录，连续追问不用重复点。
  React.useEffect(() => {
    const onOpenVoiceDialog = () => {
      setVoiceAutoStart(true)
      setVoiceOpen(true)
    }
    window.addEventListener(MASTER_VOICE_DIALOG_EVENT, onOpenVoiceDialog)
    return () => window.removeEventListener(MASTER_VOICE_DIALOG_EVENT, onOpenVoiceDialog)
  }, [])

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
        toast.error(tm('someAttachmentsFailed'), {
          description: describeRejections(rejections, tm),
        })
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
    const localSendButton = rootRef.current?.querySelector<HTMLElement>(
      '.ai-input-toolbar-send .ihui-send-action',
    )
    playSendPlaneFlight({ from: localSendButton })
    acceptSent(onSend(text, attachments.length > 0 ? attachments : undefined))
  }, [acceptSent, buildAttachments, guardAttachments, onSend, value])

  const handleQueueFollowUp = React.useCallback(() => {
    if (!onQueueFollowUp) return
    const text = value.trim()
    if (!text || !guardAttachments()) return
    const attachments = buildAttachments()
    acceptSent(onQueueFollowUp(text, attachments.length > 0 ? attachments : undefined))
  }, [acceptSent, buildAttachments, guardAttachments, onQueueFollowUp, value])

  const removeLastReference = React.useCallback(() => {
    const last = refs.references[refs.references.length - 1]
    if (!last) return false
    refs.removeReference(last.id)
    return true
  }, [refs])

  // 流式态 Enter = 排队跟进(对齐共享 MasterComposer),空闲态 Enter = 发送。
  const submitOrQueue = React.useCallback(() => {
    if (isStreaming && value.trim().length > 0 && onQueueFollowUp) {
      handleQueueFollowUp()
      return
    }
    submit()
  }, [handleQueueFollowUp, isStreaming, onQueueFollowUp, submit, value])

  const showHeader = refs.references.length > 0 || menuOpen
  const canSubmit = value.trim().length > 0 && attachmentsReady
  const sendAriaLabel = t('send')
  const stopAriaLabel = t('stop')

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
    <TapTarget asChild><div
      ref={rootRef}
      className="mx-auto w-full px-4 pt-3 pb-[calc(var(--spacing-2xs)_-_1px)]"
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
      <Input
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

      <ComposerShell isStreaming={isStreaming} stateClassName="ai-input-shell--idle">
        {headerSlot}
        {/* 复用与主对话输入框同一件 WebInputCore：同一套 textarea/三行高度/拖拽手柄/
            清除与字数/输入法回车判定；不再在总管页自写第二套输入区。 */}
        <InputShellProvider>
          <WebInputCore
            ref={inputCoreRef}
            text={value}
            placeholder={placeholder}
            isStreaming={isStreaming}
            onTextChange={setValue}
            onSend={submitOrQueue}
            onStop={() => onStop?.()}
            onClear={() => setValue('')}
            onRemoveLastAttachment={removeLastReference}
            t={t}
          />
        </InputShellProvider>

        <ComposerToolbar>
          <Button
            size="icon"
            variant="icon-muted"
            type="button"
            data-testid="master-composer-plus"
            aria-label={menuOpen ? tm('menuCollapseAria') : tm('menuExpandAria')}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className={`transition hover:bg-muted disabled:opacity-40 ${menuOpen ? 'bg-muted text-foreground hover:text-foreground' : 'text-muted-foreground'}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            size="icon"
            variant="icon-muted"
            ref={voiceBtnRef}
            type="button"
            data-testid="master-composer-voice"
            aria-label={t('voiceRealtime')}
            onClick={() => {
              setVoiceAutoStart(false)
              setVoiceOpen(true)
            }}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="mx-1 h-5" aria-hidden="true" />
          {modelSlot}

          <ComposerSendStopActions
            className="ml-auto"
            isStreaming={isStreaming}
            canSend={canSubmit}
            onSend={submit}
            onStop={() => onStop?.()}
            sendLabel={sendAriaLabel}
            stopLabel={stopAriaLabel}
            sendTestId="master-composer-send"
            stopTestId="master-composer-stop"
          />
        </ComposerToolbar>
      </ComposerShell>

      <p className="px-2 pt-1.5 text-center text-label text-muted-foreground">
        {t('aiDisclaimer')}
      </p>

      {voiceOpen ? (
        <RealtimeVoiceDialog
          open
          anchorRef={voiceBtnRef}
          autoStart={voiceAutoStart}
          onClose={() => {
            setVoiceOpen(false)
            setVoiceAutoStart(false)
          }}
        />
      ) : null}
    </div></TapTarget>
  )
}
