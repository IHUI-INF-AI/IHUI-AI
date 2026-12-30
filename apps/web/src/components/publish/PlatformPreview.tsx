// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: 第三方平台文章预览模拟样式(微信/知乎/小红书/X 等平台品牌色与版式还原,非宿主产品描边)
'use client'

/**
 * 跨平台差异化预览 — 模拟微信公众号/知乎/小红书/CSDN 的呈现效果。
 * 手机(375px)/ 电脑(1024px)视图切换;内容变化防抖 500ms 同步。
 *
 * AGENTS.md §4:rounded-md / 无分割线 / 无渐变遮罩
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Smartphone, Monitor } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { MarkdownBody } from '@/components/docs/markdown-body'
import { RICH_TEXT_PROSE_CLASS } from '@/components/editor/rich-text-theme'
import { cn } from '@/lib/utils'
import { useDebounce } from '@/hooks/use-debounce'

interface PlatformPreviewProps {
  readonly content: string
  readonly platform: string
  readonly title: string
}

type ViewMode = 'mobile' | 'desktop'

type PreviewPlatform = 'wechat' | 'zhihu' | 'xiaohongshu' | 'csdn'

const PLATFORM_OPTIONS: readonly PreviewPlatform[] = ['wechat', 'zhihu', 'xiaohongshu', 'csdn']

export function PlatformPreview({ content, platform, title }: PlatformPreviewProps) {
  const t = useTranslations('publish')
  const [view, setView] = React.useState<ViewMode>('mobile')
  const [selectedPlatform, setSelectedPlatform] = React.useState<PreviewPlatform>(
    (PLATFORM_OPTIONS.includes(platform as PreviewPlatform)
      ? platform
      : 'wechat') as PreviewPlatform,
  )
  const debouncedContent = useDebounce(content, 500)

  const platformClass = PLATFORM_STYLES[selectedPlatform]
  const widthClass = view === 'mobile' ? 'max-w-[375px]' : 'max-w-[1024px]'

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          {PLATFORM_OPTIONS.map((p) => (
            <Button
              key={p}
              type="button"
              variant={selectedPlatform === p ? 'default' : 'ghost'}
              size="xs"
              className="font-[weight:inherit] text-label"
              onClick={() => setSelectedPlatform(p)}
            >
              {t(`preview.${p}` as never)}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-0.5">
          <Tooltip content={t('preview.mobile')}>
            <Button
              type="button"
              variant={view === 'mobile' ? 'default' : 'ghost'}
              size="icon"
              onClick={() => setView('mobile')}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
          <Tooltip content={t('preview.desktop')}>
            <Button
              type="button"
              variant={view === 'desktop' ? 'default' : 'ghost'}
              size="icon"
              onClick={() => setView('desktop')}
            >
              <Monitor className="h-3.5 w-3.5" />
            </Button>
          </Tooltip>
        </div>
      </div>

      <div
        className={cn(
          'mx-auto overflow-hidden rounded-md border border-line-container bg-background',
          widthClass,
        )}
      >
        {/* Simulated platform real styles: pin the preview surface to a fixed light
            background so the brand hex colors render on their native light background
            in both light and dark mode. */}
        <div
          className={cn('font-[weight:inherit] p-3 text-body leading-relaxed bg-white text-[#222]', platformClass.wrapper)}
        >
          <h1 className={cn('mb-2 text-base font-bold', platformClass.title)}>
            {title || t('previewUntitled')}
          </h1>
          <MarkdownBody
            content={debouncedContent}
            invert={false}
            className={cn(RICH_TEXT_PROSE_CLASS, 'font-[weight:inherit] text-body leading-relaxed')}
          />
        </div>
      </div>
    </div>
  )
}

const PLATFORM_STYLES: Record<PreviewPlatform, { wrapper: string; title: string }> = {
  wechat: {
    wrapper:
      '[&_p]:my-3 [&_h1]:text-[#222] [&_h2]:text-[#222] [&_blockquote]:border-l-[3px] [&_blockquote]:border-[#07c160] [&_blockquote]:text-[#888] [&_a]:text-[#576b95] [&_code]:text-[#c7254e] [&_code]:bg-[#f9f2f4] [&_code]:px-1 [&_code]:rounded',
    title: 'text-[#222]',
  },
  zhihu: {
    wrapper:
      '[&_p]:my-3 [&_h1]:text-[#1a1a1a] [&_blockquote]:border-l-4 [&_blockquote]:border-[#0084ff] [&_blockquote]:bg-[#f6f6f6] [&_blockquote]:py-2 [&_blockquote]:pl-3 [&_a]:text-[#0084ff] [&_img]:rounded-md [&_img]:border',
    title: 'text-[#1a1a1a]',
  },
  xiaohongshu: {
    wrapper:
      '[&_*]:text-size-strong [&_p]:my-2 [&_h1]:text-base [&_blockquote]:bg-[#fff0f5] [&_blockquote]:border-l-4 [&_blockquote]:border-[#ff2442] [&_a]:text-[#ff2442] [&_img]:rounded-lg',
    title: 'text-[#ff2442]',
  },
  csdn: {
    wrapper:
      '[&_p]:my-3 [&_h1]:text-[#1f73b1] [&_h2]:text-[#1f73b1] [&_h3]:text-[#1f73b1] [&_blockquote]:border-l-4 [&_blockquote]:border-[#ddd] [&_blockquote]:bg-[#f8f8f8] [&_blockquote]:py-2 [&_blockquote]:pl-3 [&_a]:text-[#4ea1db] [&_pre]:bg-[#1e1e1e] [&_pre]:text-[#d4d4d4] [&_pre]:p-3 [&_pre]:rounded [&_code]:text-[#c7254e] [&_code]:bg-[#f9f2f4] [&_code]:px-1',
    title: 'text-[#1f73b1]',
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
