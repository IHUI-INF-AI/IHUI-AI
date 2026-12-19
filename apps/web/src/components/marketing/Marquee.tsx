// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Megaphone } from 'lucide-react'
import { useAnnouncementMarqueeItems } from '@/hooks/use-announcements'

interface MarqueeItem {
  id: string
  text: string
}

interface MarqueeProps {
  items?: MarqueeItem[]
}

export function Marquee({ items }: MarqueeProps) {
  const t = useTranslations('marketing.marquee')
  // 后台已发布公告优先(2026-12-19 接回动态公告,发布后自动跟随);无公告/拉取失败才落到 i18n 静态兜底
  const live = useAnnouncementMarqueeItems()
  // 2026-07-25 修复:next-intl 在 key 缺失时 t.raw 返回 undefined/对象 而非数组,
  // 旧代码 fallback.map 会报 "fallback.map is not a function",加 Array.isArray 保护 + 空数组兜底。
  const raw = t.raw('items') as unknown
  const fallback: string[] = Array.isArray(raw) ? (raw as string[]) : []
  const list: MarqueeItem[] =
    items && items.length > 0
      ? items
      : live && live.length > 0
        ? live
        : fallback.map((text, i) => ({ id: String(i), text }))

  if (list.length === 0) return null

  // 复制一份用于无缝滚动
  const loop = [...list, ...list]

  return (
    // 2026-07-20 改:加 w-full 让 marquee 容器撑满父容器
    // (父容器已无 max-w-7xl 限制,撑满营销区域 1962/2449px;
    // marquee 容器之前无 w-full,按内容收缩,导致右侧 25% 黑地)
    <div className="flex w-full items-center gap-2 overflow-hidden rounded-lg bg-card px-3 py-2">
      <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-label font-medium text-primary">
        <Megaphone className="h-3.5 w-3.5" />
        {t('label')}
      </span>
      <div className="relative flex-1 overflow-hidden">
        <div className="flex whitespace-nowrap will-change-transform animate-marquee">
          {loop.map((item, idx) => (
            <span
              key={`${item.id}-${idx}`}
              className="mx-6 inline-flex items-center text-body text-muted-foreground"
            >
              <span className="mr-2 h-1.5 w-1.5 rounded-full bg-primary/50" />
              {item.text}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
