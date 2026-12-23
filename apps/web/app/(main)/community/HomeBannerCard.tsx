// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Sparkle } from 'lucide-react'
import { COMMUNITY_BANNER_FALLBACK_TONES } from '@ihui/shared/ui/community-banner-spec'
import { toMediaImageUrl } from '@/lib/media-proxy'
import { cn } from '@/lib/utils'

export interface BannerRow {
  id?: string | number
  title?: string
  description?: string
  image?: string
  imageUrl?: string
  cover?: string
  link?: string
  linkUrl?: string
  url?: string
}

const LEGACY_BANNER_HREFS: Record<string, string> = {
  '/recharge': '/purchase?tab=topup',
  '/activity/sd': '/activities',
  '/course/agent': '/learn',
}

export function CommunityBannerCard({
  banner,
  fallbackLabel,
  index,
}: {
  banner: BannerRow
  fallbackLabel: string
  index: number
}) {
  const [imageFailed, setImageFailed] = React.useState(false)
  const img = toMediaImageUrl(banner.image || banner.imageUrl || banner.cover || '')
  const hasImage = !!img && !imageFailed
  // 运营侧历史 banner 仍带着已下线路径；在此做一次只读归一，避免首屏三张卡片分别落到 404。
  // 只映射已知旧链，未知链接原样保留，不改变运营后台的可编辑语义。
  const rawHref = banner.linkUrl || banner.link || banner.url || '/agents'
  const href = LEGACY_BANNER_HREFS[rawHref] ?? rawHref
  const fallbackTone =
    COMMUNITY_BANNER_FALLBACK_TONES[index % COMMUNITY_BANNER_FALLBACK_TONES.length]

  return (
    <Link
      href={href}
      className={cn(
        'group relative flex h-32 w-60 shrink-0 flex-col justify-end overflow-hidden rounded-lg border bg-muted',
        hasImage ? 'border-line-container' : 'border-line-inverse',
      )}
      style={{ backgroundColor: fallbackTone }}
    >
      {!hasImage ? (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-7 h-24 w-24 rounded-2xl border border-line-inverse"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-9 top-7 h-12 w-12 rounded-2xl border border-line-inverse"
          />
          <Sparkle
            aria-hidden
            fill="currentColor"
            strokeWidth={0}
            className="pointer-events-none absolute right-3 top-1 z-10 h-9 w-9 text-white/15"
          />
        </>
      ) : null}
      {/* 只有真的解码成功才走「图 + 白字 + 底部压暗」;代理 502 / CSP 拦截时
          onError 把这张卡切成品牌深色底 + 白字 + 同心圆纹理,不再留下半截黑色遮罩。 */}
      {hasImage ? (
        <Image
          src={img}
          alt=""
          fill
          unoptimized
          loading="eager"
          sizes="240px"
          onError={() => setImageFailed(true)}
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : null}
      {hasImage ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to top, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.34) 46%, rgba(0,0,0,0.06) 100%)',
          }}
        />
      ) : null}
      <span className="absolute inset-x-0 bottom-0 px-3 pb-2 pt-2">
        <span className="block truncate text-body font-semibold text-white">
          {banner.title || fallbackLabel}
        </span>
        {banner.description ? (
          <span className="mt-0.5 block truncate text-caption text-white/80">
            {banner.description}
          </span>
        ) : null}
      </span>
    </Link>
  )
}
