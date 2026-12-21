// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 资讯封面图:远程封面由浏览器直接加载原文图片地址(不经站内图片代理、不落本地盘),
// 加载失败自动回退到站内通用默认封面,避免外链失效后出现裂图。
'use client'

import { useState, type CSSProperties } from 'react'
import { NEWS_DEFAULT_COVER_PATH } from '@ihui/shared/news'

/** 兼容既有导出名:默认封面路径唯一源 = `@ihui/shared/news` 的 `NEWS_DEFAULT_COVER_PATH` */
export const NEWS_FALLBACK_COVER = NEWS_DEFAULT_COVER_PATH

/**
 * 第三方聚合源自带的 OG 图带其品牌水印：改由站内 `/news-cover` 生成智汇 AI 自有封面，
 * 其余真实新闻原图仍直连加载。
 */
export function localizeNewsCoverSrc(raw: string, alt: string): string {
  try {
    const url = new URL(raw)
    if (/(^|\.)aihot\.news$/i.test(url.hostname) && url.pathname.startsWith('/og/')) {
      const params = new URLSearchParams({ title: alt || 'AI 资讯精选' })
      return `/news-cover?${params.toString()}`
    }
  } catch {
    // 非绝对地址（站内相对路径）原样返回
  }
  return raw
}

interface Props {
  src?: string | null
  alt: string
  fill?: boolean
  priority?: boolean
  sizes?: string
  loading?: 'eager' | 'lazy'
  className?: string
  style?: CSSProperties
  width?: number
  height?: number
}

export function NewsCoverImage({
  src,
  alt,
  fill = false,
  priority = false,
  sizes,
  loading,
  className,
  style,
  width,
  height,
}: Props) {
  const normalizedSrc = localizeNewsCoverSrc((src ?? '').trim() || NEWS_FALLBACK_COVER, alt)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = failedSrc === normalizedSrc
  const broken = failedSrc === `broken:${normalizedSrc}`
  if (broken) return null
  const finalSrc = failed ? NEWS_FALLBACK_COVER : normalizedSrc
  const classes = [fill ? 'absolute inset-0 h-full w-full object-cover' : '', className ?? '']
    .filter(Boolean)
    .join(' ')

  return (
    // eslint-disable-next-line @next/next/no-img-element -- 远程封面要求浏览器直连原图地址,不经 next/image 代理落盘缓存
    <img
      src={finalSrc}
      alt={alt}
      width={fill ? undefined : width}
      height={fill ? undefined : height}
      sizes={sizes}
      loading={priority ? 'eager' : (loading ?? 'lazy')}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      className={classes || undefined}
      style={style}
      onError={() => {
        // 外链失败先回落默认封面；默认封面本身缺失时直接移除图片，避免浏览器露出裂图图标
        setFailedSrc(failed ? `broken:${normalizedSrc}` : normalizedSrc)
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
