// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'


import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Pin,
  PinOff,
  Bookmark,
  BookmarkCheck,
  Square,
  Volume2,
  Download,
  Code,
  RotateCcw,
  Megaphone,
  Pencil,
  MessageCircle,
  MessagesSquare,
  Trash2,
  Link2,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, ShareGlyph } from '@ihui/ui-react'
import type { ChatMessage } from '@/stores/chat'
import { useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import { useTts } from '@/hooks/use-tts'
import { plainTextForClipboard } from '@/components/ai/progress-sections/message-context-menu'
import { CommunityPublishDialog } from '@/components/chat/community-publish-dialog'
import CheckpointRewindPanel from '@/components/checkpoint/CheckpointRewindPanel'
import {
  MessageMoreMenu,
  type MessageMoreMenuItem,
} from '@/components/chat/message-shared/message-more-menu'
import { MessageMetadata } from '@/components/chat/message-shared/message-item-metadata'
import { MessageCommentPanel } from '@/components/chat/message-shared/MessageCommentPanel'
import { MessageAiEditDialog } from '@/components/chat/message-shared/message-ai-edit-dialog'
import { useMessageItemActions } from '@/components/chat/message-shared/use-message-item-actions'

/**
 * 画布气泡的「更多」菜单 + 随附面板（P1B-3）。
 *
 * 与经典消息流 MessageItem 的 moreItems 逐项对齐：钉选/收藏、朗读、下载图片、分享、
 * 分享回合、元数据、回退检查点、发布到社区、AI 编辑、回复、评论、删除，并复用同一批
 * 弹窗/面板组件（MessageMetadata / MessageCommentPanel / CommunityPublishDialog /
 * CheckpointRewindPanel / MessageAiEditDialog）。
 */
export function FlowNodeMoreMenu({
  message,
  isUser,
  isStreaming,
  menuTestId,
}: {
  message: ChatMessage
  isUser: boolean
  /** 整轮是否流式（AI 编辑/朗读等的禁用判据，与经典流一致） */
  isStreaming: boolean
  menuTestId?: string
}) {
  const t = useTranslations('chat')
  const tComments = useTranslations('comments')
  const tAiChat = useTranslations('aiChat')
  const chatStore = usePaneChatStore()
  const paneId = useOptionalPaneId()
  const conversationId = chatStore((s) => s.conversationId)
  const [rewindDialogOpen, setRewindDialogOpen] = React.useState(false)
  const [commentsOpen, setCommentsOpen] = React.useState(false)
  const { speaking, speak, stop } = useTts()
  const turnOrdinal = typeof message.turnOrdinal === 'number' ? message.turnOrdinal : undefined
  const a = useMessageItemActions({
    message,
    isUser,
    isSystem: false,
    isStreaming,
    paneId,
    conversationId,
    turnOrdinal,
    chatStore,
  })

  const items: MessageMoreMenuItem[] = []
  items.push({
    key: 'pin',
    icon: message.pinnedAt ? Pin : PinOff,
    label: message.pinnedAt ? t('message.unpin') : t('message.pin'),
    onSelect: () => void a.handleToggleFlag('pinned'),
    testId: `message-pin-${message.id}`,
    pressed: !!message.pinnedAt,
    disabled: a.flagPending,
  })
  items.push({
    key: 'bookmark',
    icon: message.bookmarkedAt ? BookmarkCheck : Bookmark,
    label: message.bookmarkedAt ? t('message.unbookmark') : t('message.bookmark'),
    onSelect: () => void a.handleToggleFlag('bookmarked'),
    testId: `message-bookmark-${message.id}`,
    pressed: !!message.bookmarkedAt,
    disabled: a.flagPending,
  })
  if (!isUser) {
    items.push({
      key: 'readAloud',
      icon: speaking ? Square : Volume2,
      label: speaking ? t('message.stopReadAloud') : t('message.readAloud'),
      onSelect: () => (speaking ? stop() : void speak(message.content)),
      testId: `message-read-aloud-${message.id}`,
      disabled: isStreaming,
    })
    if (a.messageImages.length > 0) {
      items.push({
        key: 'download',
        icon: Download,
        label: t('message.downloadImages'),
        onSelect: a.handleDownloadImages,
        testId: `message-download-${message.id}`,
      })
    }
    items.push({
      key: 'share',
      icon: ShareGlyph,
      label: t('message.share'),
      onSelect: () => void a.handleShare(),
      testId: `message-share-${message.id}`,
    })
    if (typeof turnOrdinal === 'number') {
      items.push({
        key: 'shareTurn',
        icon: Link2,
        label: t('message.shareTurn'),
        onSelect: () => void a.handleShareTurn(),
        testId: `message-share-turn-${message.id}`,
      })
    }
    if (a.hasMetadata) {
      items.push({
        key: 'metadata',
        icon: Code,
        label: t('message.toggleMetadata'),
        onSelect: a.handleToggleMetadata,
        testId: `message-metadata-${message.id}`,
        pressed: a.metadataExpanded,
      })
    }
    items.push({
      key: 'rewind',
      icon: RotateCcw,
      label: tAiChat('checkpoint.rewindHere'),
      onSelect: () => setRewindDialogOpen(true),
      testId: `message-rewind-${message.id}`,
      disabled: !conversationId,
    })
    items.push({
      key: 'publish',
      icon: Megaphone,
      label: t('message.publishToCommunity'),
      onSelect: () => a.setPublishDialogOpen(true),
      testId: `message-publish-${message.id}`,
    })
    items.push({
      key: 'aiEdit',
      icon: Pencil,
      label: t('message.editAiReply'),
      onSelect: a.handleAiEdit,
      testId: `message-ai-edit-${message.id}`,
      disabled: isStreaming,
    })
  }
  items.push({
    key: 'reply',
    icon: MessageCircle,
    label: t('message.reply'),
    onSelect: a.handleReply,
    testId: `message-reply-${message.id}`,
  })
  items.push({
    key: 'comments',
    icon: MessagesSquare,
    label: tComments('title'),
    onSelect: () => setCommentsOpen((v) => !v),
    testId: `message-comments-toggle-${message.id}`,
    pressed: commentsOpen,
    disabled: !conversationId,
  })
  if (isUser) {
    items.push({
      key: 'delete',
      icon: Trash2,
      label: t('message.delete'),
      onSelect: a.handleDelete,
      testId: `message-delete-${message.id}`,
      danger: true,
    })
  }

  return (
    <>
      <MessageMoreMenu label={t('message.moreActions')} items={items} testId={menuTestId} />
      {!isUser && a.hasMetadata && a.metadataExpanded ? (
        <MessageMetadata
          messageId={message.id}
          usage={message.meta?.usage}
          model={message.model}
          summarizedMetadata={a.summarizedMetadata}
          lazyMetadata={a.lazyMetadata}
          t={t}
        />
      ) : null}
      {commentsOpen && conversationId ? (
        <MessageCommentPanel
          conversationId={conversationId}
          messageId={message.id}
          onClose={() => setCommentsOpen(false)}
        />
      ) : null}
      {!isUser && a.publishDialogOpen ? (
        <CommunityPublishDialog
          open={a.publishDialogOpen}
          onOpenChange={a.setPublishDialogOpen}
          content={plainTextForClipboard(message.content)}
          images={a.messageImages}
        />
      ) : null}
      {!isUser ? (
        <Dialog open={rewindDialogOpen} onOpenChange={setRewindDialogOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{tAiChat('checkpoint.title')}</DialogTitle>
            </DialogHeader>
            <CheckpointRewindPanel sessionId={conversationId ?? ''} />
          </DialogContent>
        </Dialog>
      ) : null}
      {!isUser && a.aiEditDialogOpen ? (
        <MessageAiEditDialog
          open={a.aiEditDialogOpen}
          onOpenChange={(open) => {
            a.setAiEditDialogOpen(open)
            if (!open) a.setAiEditDraft('')
          }}
          draft={a.aiEditDraft}
          onDraftChange={a.setAiEditDraft}
          onSave={a.handleAiEditSave}
          canSave={
            !!a.aiEditDraft.trim() && a.aiEditDraft.trim() !== message.content && !isStreaming
          }
          messageId={message.id}
          t={t}
        />
      ) : null}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
