// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { AvatarShape, AvatarSize } from '@ihui/shared/ui/avatar-spec'
import { cn } from '../lib/utils'

export interface AvatarProps {
  src?: string
  name?: string
  fallback?: React.ReactNode
  size?: AvatarSize
  shape?: AvatarShape
  className?: string
  loading?: 'eager' | 'lazy'
  /** 图片地址适配：Web 端注入站内媒体代理，扩展端不传时原样使用 */
  transformSrc?: (src: string) => string
}

const SIZE_CLASS: Record<AvatarSize, string> = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
}

function initialsOf(name?: string | null): string {
  if (!name) return '?'
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return trimmed.slice(0, 2).toUpperCase()
}

/**
 * Web/浏览器扩展唯一头像实现。几何骨架：
 * 五档尺寸取 `@ihui/shared/ui/avatar-spec`，圆角只许 rounded-md/rounded-lg，
 * 禁止描边、禁止正圆/胶囊；Web 端经 `transformSrc` 注入媒体代理，不另写第二套。
 */
export function Avatar({
  src,
  name,
  fallback,
  size = 'md',
  shape = 'circle',
  className,
  loading = 'lazy',
  transformSrc,
}: AvatarProps) {
  const [error, setError] = React.useState(false)
  React.useEffect(() => {
    setError(false)
  }, [src])

  const resolvedSrc = src ? (transformSrc ? transformSrc(src) : src) : undefined
  const showImage = Boolean(resolvedSrc && !error)

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-muted font-medium text-muted-foreground',
        SIZE_CLASS[size],
        shape === 'square' ? 'rounded-lg' : 'rounded-md',
        className,
      )}
    >
      <span
        className="flex h-full w-full select-none items-center justify-center"
        aria-hidden={showImage}
      >
        {fallback ?? initialsOf(name)}
      </span>
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedSrc}
          alt={name ?? 'avatar'}
          loading={loading}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setError(true)}
        />
      )}
    </span>
  )
}
