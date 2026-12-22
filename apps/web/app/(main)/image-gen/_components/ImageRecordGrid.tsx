// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Image from 'next/image'
import type { ComponentType, ReactNode } from 'react'
import { ImageIcon } from 'lucide-react'

import { Card, CardContent } from '@ihui/ui-react'
import { Empty } from '@/components/common'

export interface ImageRecordItem {
  id: string
  prompt: string
  imageUrl: string
  createdAt: string
}

interface ImageRecordGridProps {
  items: ImageRecordItem[]
  formatDate: (item: ImageRecordItem) => string
  emptyTitle: string
  emptyIcon: ComponentType<{ className?: string }>
  emptyAction?: ReactNode
}

/** 生成图片历史/收藏共用的四列画廊，避免两页重复维护同一套卡片与空态。 */
export function ImageRecordGrid({
  items,
  formatDate,
  emptyTitle,
  emptyIcon,
  emptyAction,
}: ImageRecordGridProps) {
  if (items.length === 0) {
    return (
      <Empty
        icon={emptyIcon}
        title={emptyTitle}
        action={emptyAction}
        className="rounded-lg border border-line-container border-dashed"
      />
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[1024px]:grid-cols-4">
      {items.map((item) => (
        <Card key={item.id} className="overflow-hidden transition-colors hover:bg-accent/40">
          <div className="relative aspect-square w-full bg-muted">
            {item.imageUrl ? (
              <Image
                src={item.imageUrl}
                alt={item.prompt || ''}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <ImageIcon className="h-8 w-8 opacity-40" />
              </div>
            )}
          </div>
          <CardContent className="min-[640px]:p-3 space-y-1 p-3">
            <p className="line-clamp-2 text-label font-medium">{item.prompt || '-'}</p>
            <p className="text-label text-muted-foreground">{formatDate(item)}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
