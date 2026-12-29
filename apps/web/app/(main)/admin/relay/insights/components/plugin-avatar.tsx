// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

interface PluginAvatarProps {
  name: string
  avatarUrl?: string
  size?: 'sm' | 'md'
  className?: string
}

const SIZE_CLASS: Record<'sm' | 'md', string> = {
  sm: 'h-8 w-8 text-caption',
  md: 'h-10 w-10 text-label',
}

/** 从 github:owner/repo 或 GitHub 地址解析作者头像，供已安装插件与社区插件共用。 */
export function pluginAvatarUrlFromSource(source?: string): string | undefined {
  if (!source) return undefined
  const match = source.match(/(?:github\.com[/:]|^github:)([A-Za-z0-9_.-]+)(?:[/#?]|$)/i)
  if (!match?.[1]) return undefined
  return `https://avatars.githubusercontent.com/${encodeURIComponent(match[1])}?size=96`
}

function initialsOf(name: string): string {
  const repo = (name.replace(/^@/, '').split('/').pop() ?? name).trim()
  const parts = repo.split(/[^A-Za-z0-9\u4e00-\u9fff]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
  }
  return repo.replace(/[^A-Za-z0-9\u4e00-\u9fff]/g, '').slice(0, 2).toUpperCase() || '?'
}

/** 插件图标：优先生态真实头像；无头像时用插件名首字母牌兜底，不再裸露干巴文字。 */
export function PluginAvatar({ name, avatarUrl, size = 'md', className }: PluginAvatarProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const showImage = Boolean(avatarUrl) && failedUrl !== avatarUrl
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-container bg-muted font-semibold tracking-tight text-muted-foreground',
        SIZE_CLASS[size],
        className,
      )}
      aria-hidden="true"
    >
      {showImage && avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(avatarUrl)}
        />
      ) : (
        initialsOf(name)
      )}
    </span>
  )
}