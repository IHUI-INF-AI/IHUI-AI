// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Avatar } from '@/components/data/Avatar'
import { resolveApiBaseUrl } from '@/lib/api-base-url'

interface PluginAvatarProps {
  name: string
  avatarUrl?: string
  size?: 'sm' | 'md'
  className?: string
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

/** 插件图标：统一走 Web 唯一头像实现（自身再注入站内媒体代理），首字母兜底仍取仓库名缩写；eager 加载避免懒加载延迟，外层保持装饰语义。 */
export function PluginAvatar({ name, avatarUrl, size = 'md', className }: PluginAvatarProps) {
  return (
    <span aria-hidden="true" className="inline-flex shrink-0">
      <Avatar
        src={proxiedAvatarSrc(avatarUrl)}
        name={name}
        fallback={initialsOf(name)}
        size={size}
        shape="square"
        loading="eager"
        className={className}
      />
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
