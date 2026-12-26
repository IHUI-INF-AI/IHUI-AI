// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import type { BrandIconProps } from '@/components/ai/brand-icon'
import { cn } from '@/lib/utils'

/**
 * 品牌图标懒加载边界(全站唯一实现)。
 *
 * 2026-12-27 单一真相源收敛:此前 ai-side-panel.helpers.tsx 与 chat/model-selector-parts.tsx
 * 各有一份同名包装,其中 chat 那份的占位仍是灰色空方块 —— 暗色面板里肉眼就是空槽。
 *
 * 为什么仍然懒加载:brand-icon.tsx 带 100+ 厂商图标映射,静态 import 会把厂商图标表拖回首屏
 * 主 chunk(守门 R2 断言 AI 面板不得非 type 引入 brand-icon)。
 * 但「懒加载」不能以露出空占位为代价:水合前(mounted=false)与水合后懒加载分包未到时统一
 * 渲染 BrandIconPlaceholder —— 按 size 直出项目真实品牌图 logo-36.png(与 BrandIcon 无厂商
 * 默认兜底同源),SSR 输出就是真实图片像素,尺寸全程一致不跳动、不留空槽。
 */
const BrandIconLazy = dynamic(() => import('@/components/ai/brand-icon').then((m) => m.BrandIcon), {
  ssr: false,
})

export { BrandIconLazy }

function BrandIconPlaceholder({ size, className }: { size: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block shrink-0', className)}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 预水合/分包未到占位须 SSR 直出真实图,与真实图标同尺寸 */}
      <img
        src="/images/logo-36.png?v=20261203"
        alt=""
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full select-none object-contain"
      />
    </span>
  )
}

export function BrandIconDeferred({ size = 16, className, ...rest }: BrandIconProps) {
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => {
    setMounted(true)
  }, [])

  // SSR 与水合首帧一律直出真实品牌图占位,避免 next/dynamic(ssr:false) 服务端只吐 null 留空槽。
  if (!mounted) {
    return <BrandIconPlaceholder size={size} className={className} />
  }

  return (
    <React.Suspense fallback={<BrandIconPlaceholder size={size} className={className} />}>
      <BrandIconLazy size={size} className={className} {...rest} />
    </React.Suspense>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
