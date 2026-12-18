// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管对话 · Web 输入卡薄壳（2026-12-18 收编）。
 *
 * 输入卡本体是跨端唯一共享组件 `@ihui/rn-app/components/MasterComposer`
 * （RN 原生与 Web 经 react-native-web 渲染同一份源码）；本文件只保留 Web 端
 * 必须自己提供的能力：附件上传（选/拖/贴）、实时语音弹层、加号菜单与总管发送接线。
 */
'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import { X } from 'lucide-react'
import type { ChatAttachmentInput } from '@ihui/types'
import { Button } from '@ihui/ui-react'
import { MasterComposer } from '@ihui/rn-app/components/MasterComposer'

import { toast } from '@/components/common/Toaster'
import {
  CHAT_ATTACHMENT_ACCEPT,
  canSendReferences,
  useMessageReferences,
  type AttachmentRejection,
} from '@/hooks/use-message-references'

const RealtimeVoiceDialog = dynamic(
  () => import('@/components/chat/realtime-voice-dialog').then((m) => m.RealtimeVoiceDialog),
  { ssr: false },
)

export interface WebMasterComposerProps {
  placeholder: string
  isStreaming: boolean
  onSend: (
    content: string,
    attachments?: ChatAttachmentInput[],
  ) => boolean | void | Promise<boolean | void>
  onStop?: () => void
  onInterruptAndSend?: (
    content: string,
    attachments?: ChatAttachmentInput[],
  ) => boolean | void | Promise<boolean | void>
  focusOnMount?: boolean
  modelSlot?: React.ReactNode
  onNewSession?: () => void
}

function describeRejections(
  rejections: AttachmentRejection[],
  translate: (key: string, values?: Record<string, string | number>) => string,
): string {
  return rejections
    .map((item) => {
      const names = item.fileNames.slice(0, 3).join('、')
      const more =
        item.fileNames.length > 3 ? translate('filesMore', { count: item.fileNames.length }) : ''
      if (item.code === 'accept') return translate('rejectUnsupported', { names, more })
      if (item.code === 'max_file_size') return translate('rejectTooLarge', { names, more })
      return translate('rejectTooMany', { names, more })
    })
    .join('；')
}

export function WebMasterComposer({
  placeholder,
  isStreaming,
  onSend,
  onStop,
  onInterruptAndSend,
  focusOnMount = false,
  modelSlot,
  onNewSession,
}: WebMasterComposerProps) {
  const t = useTranslations('chat')
  const tc = useTranslations('masterComposerExtra')
  const { resolvedTheme } = useTheme()
  const [value, setValue] = React.useState('')
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [voiceOpen, setVoiceOpen] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const refs = useMessageReferences()
  const { canSend: attachmentsReady, blockingReason } = canSendReferences(refs.references)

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
        toast.error(tc('someRejected'), { description: describeRejections(rejections, tc) })
      }
    },
    [refs, tc],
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
    toast.error(blockingReason === 'uploading' ? tc('attachmentsUploading') : tc('attachmentsUploadFailed'), {
      description:
        blockingReason === 'uploading' ? tc('waitUploadDesc') : tc('fixFailedDesc'),
    })
    return false
  }, [attachmentsReady, blockingReason, tc])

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

  const handleSubmit = React.useCallback(
    (text: string) => {
      if (!guardAttachments()) return false
      const attachments = buildAttachments()
      const result = onSend(text, attachments.length > 0 ? attachments : undefined)
      acceptSent(result)
      if (result && typeof (result as Promise<boolean | void>).then === 'function') return result
      return result !== false
    },
    [acceptSent, buildAttachments, guardAttachments, onSend],
  )

  const handleInterrupt = React.useCallback(() => {
    if (!onInterruptAndSend) return false
    if (!guardAttachments()) return false
    const attachments = buildAttachments()
    const result = onInterruptAndSend(value, attachments.length > 0 ? attachments : undefined)
    acceptSent(result)
    if (result && typeof (result as Promise<boolean | void>).then === 'function') return result
    return result !== false
  }, [acceptSent, buildAttachments, guardAttachments, onInterruptAndSend, value])

  const hasMenu = Boolean(onNewSession) || refs.references.length > 0 || value.length > 0
  const showHeader = refs.references.length > 0 || menuOpen

  const headerSlot = showHeader ? (
    <div className="relative">
      {refs.references.length > 0 ? (
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
          {refs.references.map((item) => (
            <div
              key={item.id}
              className="flex max-w-full items-center gap-1 rounded-md bg-card px-2 py-1 text-label"
            >
              <span className="max-w-52 truncate text-foreground">{item.label}</span>
              {item.uploadState === 'uploading' ? (
                <span className="shrink-0 text-muted-foreground">{tc('uploading')}</span>
              ) : item.uploadState === 'error' || item.uploadState === 'terminal' ? (
                <>
                  <Button
                    variant="ghost"
                    size="2xs"
                    className="shrink-0 text-destructive"
                    onClick={() => refs.retryReference(item.id)}
                  >
                    {tc('retryUpload')}
                  </Button>
                </>
              ) : null}
              <Button
                variant="icon-muted"
                size="icon-3xs"
                aria-label={tc('removeAttachmentAria', { label: item.label })}
                onClick={() => refs.removeReference(item.id)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}
      {menuOpen ? (
        <div
          role="menu"
          className="absolute bottom-full left-0 z-30 mb-1 flex min-w-40 flex-col gap-0.5 rounded-md border border-line-container bg-popover p-1 shadow-elevation-md"
        >
          <Button
            variant="ghost"
            size="2xs"
            className="justify-start"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false)
              fileInputRef.current?.click()
            }}
          >
            {tc('addAttachment')}
          </Button>
          {onNewSession ? (
            <Button
              variant="ghost"
              size="2xs"
              className="justify-start"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                onNewSession()
              }}
            >
              {tc('newChat')}
            </Button>
          ) : null}
          {value.length > 0 || refs.references.length > 0 ? (
            <Button
              variant="ghost"
              size="2xs"
              className="justify-start"
              role="menuitem"
              onClick={clearDraft}
            >
              {tc('clearInput')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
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
      <MasterComposer
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        disabled={false}
        loading={isStreaming}
        sendBlocked={!attachmentsReady}
        focusOnMount={focusOnMount}
        onSubmit={handleSubmit}
        onStop={onStop}
        onInterruptAndSend={onInterruptAndSend ? handleInterrupt : undefined}
        sendLabel={t('send')}
        stopLabel={t('stop')}
        interruptLabel={tc('interruptSend')}
        clearLabel={t('clearInputAriaLabel')}
        charCountLabel={(count) => t('charCount', { count })}
        onPlusPress={() => setMenuOpen((open) => !open)}
        plusActive={menuOpen}
        plusDisabled={!hasMenu && !menuOpen}
        plusLabel={menuOpen ? tc('collapsePanel') : tc('expandPanel')}
        voiceMode="tap"
        onVoicePress={() => setVoiceOpen(true)}
        voiceAccessibilityLabel={t('voiceRealtime')}
        voiceIconOnly
        modelSlot={modelSlot}
        headerSlot={headerSlot}
        disclaimer={t('aiDisclaimer')}
      />
      {voiceOpen ? <RealtimeVoiceDialog open onClose={() => setVoiceOpen(false)} /> : null}
    </div>
  )
}
