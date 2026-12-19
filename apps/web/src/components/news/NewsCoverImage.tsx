// 资讯封面图:优先直连原文图片地址,加载失败自动回退到站内通用默认封面,避免外链失效后出现裂图
'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'

export const NEWS_FALLBACK_COVER = '/uploads/news-covers/default-ai.jpg'

type Props = Omit<ImageProps, 'src' | 'onError'> & { src: string }

export function NewsCoverImage({ src, alt, ...props }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const failed = failedSrc === src
  return (
    <Image
      {...props}
      src={failed ? NEWS_FALLBACK_COVER : src}
      alt={alt}
      onError={() => {
        if (!failed) setFailedSrc(src)
      }}
    />
  )
}