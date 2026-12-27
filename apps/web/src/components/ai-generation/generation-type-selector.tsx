// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { Sparkles, Image as ImageIcon, Video, Box, Music, Music4 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import type { GenerationType } from '../ai/types'
import { Button } from '@ihui/ui-react'

interface GenerationTypeSelectorProps {
  value: GenerationType
  onChange: (type: GenerationType) => void
}

const OPTIONS: Array<{
  value: GenerationType
  /** aiGeneration 命名空间下的文案键(渲染处取词,常量表不存中文字面量) */
  labelKey: string
  icon: React.FC<{ className?: string }>
  color: string
}> = [
  { value: 'auto', labelKey: 'typeAuto', icon: Sparkles, color: 'text-primary' },
  { value: 'image', labelKey: 'typeImage', icon: ImageIcon, color: 'text-violet-500' },
  { value: 'video', labelKey: 'typeVideo', icon: Video, color: 'text-pink-500' },
  { value: '3d', labelKey: 'type3d', icon: Box, color: 'text-orange-500' },
  { value: 'vision', labelKey: 'typeVision', icon: Eye, color: 'text-cyan-500' },
  { value: 'audio', labelKey: 'typeVoice', icon: Music, color: 'text-amber-500' },
  { value: 'music', labelKey: 'typeMusic', icon: Music4, color: 'text-fuchsia-500' },
]

/** GenerationTypeSelector - 生成类型选择器 */
export function GenerationTypeSelector({ value, onChange }: GenerationTypeSelectorProps) {
  const t = useTranslations('aiGeneration')
  return (
    <div className="flex flex-wrap gap-1.5">
      {OPTIONS.map((opt) => {
        const active = opt.value === value
        const Icon = opt.icon
        return (
          <Button
            variant="bare"
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              'h-auto',
              'inline-flex items-center gap-1.5 rounded-md border border-line-container px-2.5 py-1.5 text-label font-medium transition-colors',
              active
                ? 'outline outline-1 outline-line-selected bg-primary/10 text-primary'
                : 'border-line-container bg-card text-muted-foreground hover:bg-accent',
            )}
          >
            <Icon className={cn('h-3.5 w-3.5', !active && opt.color)} />
            <span>{t(opt.labelKey)}</span>
          </Button>
        )
      })}
    </div>
  )
}

export default GenerationTypeSelector
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
