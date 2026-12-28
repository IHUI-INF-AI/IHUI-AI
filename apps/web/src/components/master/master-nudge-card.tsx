// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 留言条展示件（2026-12-10 O76 第十九刀），从 `MasterNudge` 原样抽出。 */
'use client'

import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

interface NudgeProps {
  tone: 'gold' | 'red' | 'green'
  icon: LucideIcon
  title: string
  body: string
  className?: string
  onClose?: () => void
}

/** 一条「留言」而不是一条「状态」：第一人称、说清后果、指明去处。 */
export function Nudge({ tone, icon: Icon, title, body, className, onClose }: NudgeProps) {
  const t = useTranslations('masterNudge')
  return (
    <div
      className={cn(
        'mx-4 mb-1.5 flex gap-2 rounded-lg px-2.5 py-2',
        tone === 'gold' && 'bg-master-gold-soft',
        tone === 'red' && 'bg-master-red-soft',
        tone === 'green' && 'bg-master-green-soft',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-[calc(var(--spacing-2xs)_-_1px)] h-3.5 w-3.5 shrink-0',
          tone === 'gold' && 'text-master-gold',
          tone === 'red' && 'text-master-red',
          tone === 'green' && 'text-master-green',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-size-caption font-medium leading-4',
            tone === 'gold' && 'text-master-gold',
            tone === 'red' && 'text-master-red',
            tone === 'green' && 'text-master-green',
          )}
        >
          {title}
        </p>
        <p className="mt-0.5 break-words text-size-caption leading-4 text-master-ink-muted">
          {body}
        </p>
      </div>
      {onClose && (
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={onClose}
          aria-label={t('closeAria')}
          className="mt-0.5 shrink-0 text-master-ink-faint transition-colors hover:bg-master-soft-2 hover:text-master-ink"
        >
          <X className="mx-auto h-3 w-3" aria-hidden />
        </Button>
      )}
    </div>
  )
}
