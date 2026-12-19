// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

export interface ChannelTab {
  href: string
  labelKey: string
  seg: string
}

interface ChannelTabsProps {
  tabs: readonly ChannelTab[]
  ariaLabelKey: string
  basePath: string
  fallbackPath: string
}

const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

/**
 * 频道统一页签条唯一实现（2026-12-19）。
 * 资讯（/news）与社区（/community）等平行频道共用本组件，禁止各自复制一套。
 * 底色由外层工作区卡片（bg-shell-panel）统一提供，本组件必须保持透明：
 * 旧实现误在页签条上写 bg-background（全站页面灰底），在白色工作区卡片里会露出灰条。
 */
export function ChannelTabs({ tabs, ariaLabelKey, basePath, fallbackPath }: ChannelTabsProps) {
  const t = useTranslations('nav')
  const pathname = usePathname() ?? fallbackPath
  const segs = pathname.split('/').filter(Boolean)
  if (segs[0] && LOCALE_PREFIXES.includes(segs[0])) segs.shift()
  const second = segs[0] === basePath ? (segs[1] ?? '') : ''
  const subSegments = tabs.map((tab) => tab.seg).filter(Boolean)
  const activeSeg = subSegments.includes(second) ? second : ''

  return (
    <nav aria-label={t(ariaLabelKey)} className="border-b border-line-container bg-transparent">
      <div className="mx-auto flex w-full max-w-[1240px] gap-1 overflow-x-auto px-4">
        {tabs.map((tab) => {
          const active = tab.seg === activeSeg
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-body transition-colors ${
                active
                  ? 'border-line-selected font-medium text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t(tab.labelKey)}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
