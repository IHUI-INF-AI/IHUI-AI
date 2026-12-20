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
 * 频道统一页签条唯一实现（2026-12-19；2026-12-20 改版）。
 * 资讯（/news）与社区（/community）等平行频道共用本组件，禁止各自复制一套。
 *
 * 2026-12-20 李总定规：删除整条底部分割线与文字下划线（项目禁止分割线/下划线页签），
 * 改为整行一块向内缩进 16px 的浅底背景条（bg-muted + 圆角，和外层工作区卡片靠底色差分层），
 * 选中项用 bg-card 的实底小圆角区分，不再依赖任何边框线或下划线。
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
    <nav aria-label={t(ariaLabelKey)} className="px-4 pt-4">
      <div className="mx-auto flex w-full max-w-[1240px] gap-1 overflow-x-auto rounded-xl bg-muted p-1.5">
        {tabs.map((tab) => {
          const active = tab.seg === activeSeg
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-body transition-colors ${
                active
                  ? 'bg-card font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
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
