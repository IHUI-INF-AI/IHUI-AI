// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Ban, FileText } from 'lucide-react'
import { BrandIconDeferred } from '@/components/ai/brand-icon-deferred'
import { cn } from '@/lib/utils'
import type { PromptPresetIconSpec } from './prompt-preset-other-apps'

/**
 * 预设提示词弹窗统一图标格（单一实现）。
 *
 * - 客户端：现有品牌图 / 统一品牌图标组件 / 首字母兜底，113 个选项全部有图；
 * - 模型类预设：复用模型选择器同一套品牌图标；通用人格预设与「不设置」使用中性语义图标。
 * - 图标格统一无描边（图片/Logo 描边单一真相源：纯媒体容器不加 border/ring/outline）。
 */
const TILE_CLASS = 'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md'

export function PromptPresetIcon({
  icon,
  size = 20,
  fallback = 'file',
  className,
}: {
  icon?: PromptPresetIconSpec
  size?: number
  fallback?: 'file' | 'ban'
  className?: string
}) {
  const tileStyle = { width: size, height: size }

  if (icon?.kind === 'asset') {
    return (
      <span aria-hidden="true" className={cn(TILE_CLASS, 'bg-white', className)} style={tileStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸静态品牌图，复用现有 public 资产 */}
        <img
          src={icon.src}
          alt=""
          width={size}
          height={size}
          draggable={false}
          className="h-full w-full select-none object-contain p-0.5"
        />
      </span>
    )
  }

  if (icon?.kind === 'brand') {
    return (
      <span
        aria-hidden="true"
        className={cn(TILE_CLASS, 'bg-white text-black', className)}
        style={tileStyle}
      >
        <BrandIconDeferred vendor={icon.vendor} size={Math.max(12, size - 4)} />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(TILE_CLASS, 'bg-muted-soft text-muted-foreground', className)}
      style={tileStyle}
    >
      {icon?.kind === 'monogram' ? (
        <span className="text-[10px] font-semibold leading-none">{icon.text}</span>
      ) : fallback === 'ban' ? (
        <Ban size={Math.max(11, size - 8)} />
      ) : (
        <FileText size={Math.max(11, size - 8)} />
      )}
    </span>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
