// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { User, Clock, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { formatCny } from '@/lib/display-currency'
import { ProgressBar } from '@/components/common'
import { TapTarget } from '@ihui/ui-react'

interface CourseCardProps {
  title: string
  cover?: string
  instructor?: string
  price?: number | string
  originalPrice?: number | string
  progress?: number
  rating?: number
  duration?: string
  tags?: string[]
  onClick?: () => void
  /** 渲染为 Next.js Link,启用客户端导航 + 右键新窗口 + 中键打开 */
  href?: string
  className?: string
}

function CourseCardImpl({
  title,
  cover,
  instructor,
  price,
  originalPrice,
  progress,
  rating,
  duration,
  tags,
  onClick,
  href,
  className,
}: CourseCardProps) {
  const interactive = Boolean(href ?? onClick)
  const baseClass = cn(
    'group block overflow-hidden rounded-xl bg-card text-card-foreground shadow transition-all',
    interactive && 'cursor-pointer',
    className,
  )

  const inner = (
    <>
      <div className="relative aspect-video overflow-hidden bg-muted">
        {cover ? (
          <Image
            src={toMediaImageUrl(cover)}
            alt={title}
            fill
            loading="eager"
            className="object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <Star className="h-10 w-10" />
          </div>
        )}
        {tags && tags.length > 0 && (
          <div className="absolute top-2 left-2 flex gap-1">
            {tags.map((tag) => (
              <span key={tag} className="rounded bg-neutral-900 px-2 py-0.5 text-label text-white">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-2 p-3">
        <h3 className="font-medium">{title}</h3>
        <div className="flex items-center gap-3 text-label text-muted-foreground">
          {instructor && (
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              {instructor}
            </span>
          )}
          {duration && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {duration}
            </span>
          )}
          {rating !== undefined && (
            <span className="flex items-center gap-0.5 text-amber-500">
              <Star className="h-3 w-3 fill-current" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>
        {progress !== undefined && <ProgressBar value={progress} showLabel size="sm" />}
        {(price !== undefined || originalPrice !== undefined) && (
          <div className="flex items-baseline gap-2">
            {price !== undefined && (
              <span className="text-lg font-bold text-primary">
                {typeof price === 'number' ? formatCny(price, { digits: 0 }) : price}
              </span>
            )}
            {originalPrice !== undefined && (
              <span className="text-body text-muted-foreground line-through">
                {typeof originalPrice === 'number'
                  ? formatCny(originalPrice, { digits: 0 })
                  : originalPrice}
              </span>
            )}
          </div>
        )}
      </div>
    </>
  )

  if (href) {
    return (
      <Link href={href} className={baseClass}>
        {inner}
      </Link>
    )
  }

  return (
    <TapTarget asChild><div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      className={baseClass}
    >
      {inner}
    </div></TapTarget>
  )
}

export const CourseCard = React.memo(CourseCardImpl)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
