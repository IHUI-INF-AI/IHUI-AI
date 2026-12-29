// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { resolveApiBaseUrl } from '@/lib/api-base-url'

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

/** 头像走站内既有图片代理（同源 /api/ai-feed/image-proxy），避免国内直连 GitHub 图片域名超时。 */
function proxiedAvatarSrc(avatarUrl?: string): string | undefined {
  if (!avatarUrl) return undefined
  let remote: URL
  try {
    remote = new URL(avatarUrl)
  } catch {
    return undefined
  }
  if (remote.protocol !== 'https:' && remote.protocol !== 'http:') return undefined
  if (remote.hostname === 'avatars.githubusercontent.com' && !remote.searchParams.has('s')) {
    remote.searchParams.set('s', '96')
  }
  return `${resolveApiBaseUrl()}/api/ai-feed/image-proxy?url=${encodeURIComponent(remote.toString())}`
}

function initialsOf(name: string): string {
  const repo = (name.replace(/^@/, '').split('/').pop() ?? name).trim()
  const parts = repo.split(/[^A-Za-z0-9\u4e00-\u9fff]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${(parts[0] ?? '').charAt(0)}${(parts[1] ?? '').charAt(0)}`.toUpperCase()
  }
  return repo.replace(/[^A-Za-z0-9\u4e00-\u9fff]/g, '').slice(0, 2).toUpperCase() || '?'
}

/** 插件图标：首字母牌即时兜底，真实头像经站内代理加载成功后覆盖，不出现空白方块。 */
export function PluginAvatar({ name, avatarUrl, size = 'md', className }: PluginAvatarProps) {
  const [loadedUrl, setLoadedUrl] = React.useState<string | null>(null)
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const imageSrc = proxiedAvatarSrc(avatarUrl)
  const showImage = Boolean(imageSrc) && failedUrl !== avatarUrl
  const loaded = Boolean(avatarUrl) && loadedUrl === avatarUrl
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-container bg-muted font-semibold tracking-tight text-muted-foreground',
        SIZE_CLASS[size],
        className,
      )}
      aria-hidden="true"
    >
      <span className="flex h-full w-full items-center justify-center">{initialsOf(name)}</span>
      {showImage && imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          className={cn(
            'absolute inset-0 h-full w-full object-cover transition-opacity',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedUrl(avatarUrl ?? null)}
          onError={() => setFailedUrl(avatarUrl ?? null)}
        />
      ) : null}
    </span>
  )
}