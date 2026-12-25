// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { ChevronLeft, ChevronRight, ImageIcon, LogIn } from 'lucide-react'

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'

/** 社区列表分页条：上一页 / 页码 / 下一页（首页、尾页自动禁用）。 */
export function CommunityPager({
  page,
  totalPages,
  onPageChange,
  labels,
  className,
}: {
  page: number
  totalPages: number
  onPageChange: (next: number) => void
  labels: { prev: string; next: string; info: string }
  className?: string
}) {
  if (totalPages <= 1) return null
  const prevDisabled = page <= 1
  const nextDisabled = page >= totalPages
  return (
    <nav
      className={cn('flex items-center justify-between gap-3 pt-1', className)}
      aria-label="pagination"
    >
      <Button
        variant="bare"
        type="button"
        disabled={prevDisabled}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1 rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        {labels.prev}
      </Button>
      <span className="text-label text-muted-foreground">{labels.info}</span>
      <Button
        variant="bare"
        type="button"
        disabled={nextDisabled}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1 rounded-md border border-line-container bg-card px-3 py-1.5 text-body text-foreground transition-colors hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {labels.next}
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  )
}

/**
 * 社区封面图：加载失败时退化为品牌底色 + 图标占位，而不是留一块破图。
 * 统一走 `toMediaImageUrl`，兼容代理路径 / 相对路径 / 外链。
 */
export function CommunityCover({
  src,
  alt,
  className,
  fallbackClassName,
}: {
  src?: string | null
  alt?: string
  className?: string
  fallbackClassName?: string
}) {
  const [failed, setFailed] = React.useState(false)
  const url = src ? toMediaImageUrl(src) : ''
  React.useEffect(() => {
    setFailed(false)
  }, [src])

  if (!url || failed) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-secondary text-muted-foreground',
          className,
          fallbackClassName,
        )}
        aria-hidden="true"
      >
        <ImageIcon className="h-6 w-6 opacity-60" />
      </div>
    )
  }

  return (
    <div className={cn('relative overflow-hidden bg-muted', className)}>
      <Image
        src={url}
        alt={alt ?? ''}
        fill
        unoptimized
        loading="eager"
        sizes="(max-width: 640px) 100vw, 33vw"
        className="object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  )
}

/** 登录后才能继续的操作：统一给出登录触发（走全局去重的登录弹窗）。 */
export function LoginRequiredCard({
  title,
  hint,
  actionLabel,
  className,
}: {
  title: string
  hint?: string
  actionLabel: string
  className?: string
}) {
  const pathname = usePathname()
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-lg bg-secondary/50 px-4 py-10 text-center',
        className,
      )}
    >
      <p className="text-body font-medium text-foreground">{title}</p>
      {hint ? <p className="text-label text-muted-foreground">{hint}</p> : null}
      <Button
        variant="bare"
        type="button"
        onClick={() => {
          openLoginDialogOnce(pathname || '/community')
        }}
        className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-cta px-4 py-2 text-body font-medium text-cta-foreground transition-opacity hover:opacity-90"
      >
        <LogIn className="h-4 w-4" aria-hidden="true" />
        {actionLabel}
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
