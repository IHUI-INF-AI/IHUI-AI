// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import {
  TapTarget, CloseButton, Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { Avatar } from '@/components/data/Avatar'
import { formatTimeOnly } from '@/lib/date-utils'
// CSP img-src 收窄后,所有外部 http(s) 图片必须走同源代理 /api/media/image,否则被 CSP 拦
import { toMediaImageUrl } from '@/lib/media-proxy'

/** 层栈 id(见 @/lib/overlay-stack):图片缩放浮层的 Esc 只在栈顶时被消费 */
const MESSAGE_BUBBLE_ZOOM_OVERLAY_ID = 'message-bubble-image-zoom'

type MessageType = 'text' | 'image' | 'system'

export interface CsMessage {
  id: string
  content: string
  type: MessageType
  sender: 'user' | 'agent'
  createdAt: string
}

interface Props {
  message: CsMessage
  isSelf: boolean
}

export function MessageBubble({ message, isSelf }: Props) {
  const t = useTranslations('customerService')
  const tc = useTranslations('common')
  const [zoomed, setZoomed] = React.useState(false)
  // 层栈注册:zoomed → 入栈(成为栈顶);close/unmount → 出栈。
  React.useEffect(() => {
    if (!zoomed) return
    pushOverlay(MESSAGE_BUBBLE_ZOOM_OVERLAY_ID)
    return () => popOverlay(MESSAGE_BUBBLE_ZOOM_OVERLAY_ID)
  }, [zoomed])

  if (message.type === 'system') {
    return (
      <div className="my-1 text-center text-label text-muted-foreground">{message.content}</div>
    )
  }

  return (
    <div className={cn('group flex items-start gap-2', isSelf ? 'flex-row-reverse' : 'flex-row')}>
      <Avatar
        name={isSelf ? t('guestShort') : message.sender}
        size="sm"
        className={cn(
          'shrink-0',
          isSelf ? 'bg-cta font-medium text-cta-foreground' : 'text-muted-foreground',
        )}
      />
      <div className={cn('flex max-w-[75%] flex-col', isSelf ? 'items-end' : 'items-start')}>
        {message.type === 'image' ? (
          <Button size="default"
            variant="ghost"
            type="button"
            onClick={() => setZoomed(true)}
            className="block max-h-48 overflow-hidden"
          >
            <Image
              src={toMediaImageUrl(message.content)}
              alt={message.content.split('/').pop() || t('imageAlt')}
              width={400}
              height={300}
              className="max-h-48 object-cover"
              style={{ width: 'auto', height: 'auto' }}
            />
          </Button>
        ) : (
          <div
            className={cn(
              'rounded-2xl px-3 py-2 text-body',
              isSelf
                ? 'rounded-br-md bg-cta text-cta-foreground'
                : 'rounded-bl-md bg-muted text-muted-foreground',
            )}
          >
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        )}
        <span className="mt-0.5 px-1 text-label text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
          {formatTimeOnly(message.createdAt)}
        </span>
      </div>
      {zoomed && message.type === 'image' && (
        <TapTarget asChild><div
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/70 p-3"
          onClick={() => setZoomed(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && isTopOverlay(MESSAGE_BUBBLE_ZOOM_OVERLAY_ID)) setZoomed(false)
          }}
          role="button"
          tabIndex={0}
        >
          {/* 2026-09-16 全项目统一关闭按钮 token:onDark + floating(此前遗漏,只能点背景/Esc 关闭) */}
          <CloseButton
            onDark
            floating
            aria-label={tc('close')}
            onClick={(e) => {
              e.stopPropagation()
              setZoomed(false)
            }}
          />
          <Image
            src={toMediaImageUrl(message.content)}
            alt="zoomed"
            width={1200}
            height={800}
            className="max-h-full max-w-full rounded-lg"
            style={{ width: 'auto', height: 'auto' }}
          />
        </div></TapTarget>
      )}
    </div>
  )
}

export default MessageBubble
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠