// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管对话 · Web 输入卡薄壳（2026-12-18 收编）。
 *
 * 输入卡本体是跨端唯一共享组件 `@ihui/rn-app/components/MasterComposer`
 * （RN 原生与 Web 经 react-native-web 渲染同一份源码）；本文件只保留 Web 端
 * 必须自己提供的能力：附件上传（选/拖/贴）、实时语音弹层、加号菜单与总管发送接线。
 * 2026-12-19 拆分：头部附件条与加号菜单进 web-master-composer-header，拒因文案进 web-master-composer-utils。
 */
'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import type { ChatAttachmentInput } from '@ihui/types'
import { MasterComposer } from '@ihui/rn-app/components/MasterComposer'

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
  const { resolvedTheme } = useTheme()
  const [value, setValue] = React.useState('')
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [voiceOpen, setVoiceOpen] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const rootRef = React.useRef<HTMLDivElement | null>(null)
  const refs = useMessageReferences()
  const { canSend: attachmentsReady, blockingReason } = canSendReferences(refs.references)

  // 跨入口预填（新手引导、协作总览「让总管统一协调」、派活等）都走同一条交接槽；
  // 面板已开时实时接收，面板首次展开时取走挂起值。旧版 MessageInput 有这层，
  // 换用共享 MasterComposer 薄壳时漏接，导致提示词预填后输入框还是空的。
  React.useEffect(() => {
    const handoff = takePendingAiPrompt()
    if (handoff) setValue(handoff)
    return subscribePendingAiPrompt((prompt) => setValue(prompt))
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
        toast.error('有些附件没加上', { description: describeRejections(rejections) })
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
    toast.error(blockingReason === 'uploading' ? '附件还在上传' : '有附件上传失败', {
      description:
        blockingReason === 'uploading'
          ? '等全部上传完再发送，避免附件漏掉。'
          : '移除或重试失败的附件后再发送。',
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
        interruptLabel="打断并发送"
        clearLabel={t('clearInputAriaLabel')}
        charCountLabel={(count) => t('charCount', { count })}
        onPlusPress={() => setMenuOpen((open) => !open)}
        plusActive={menuOpen}
        plusDisabled={!hasMenu && !menuOpen}
        plusLabel={menuOpen ? '收起面板' : '展开面板'}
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
