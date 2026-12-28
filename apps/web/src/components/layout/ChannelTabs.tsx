// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { usePathname } from 'next/navigation'
import { UI_LOCALES } from '@ihui/types'

import { CategoryTabBar } from './CategoryTabBar'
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

const LOCALE_PREFIXES: readonly string[] = UI_LOCALES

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
      <CategoryTabBar
        className="mx-auto max-w-[1240px]"
        scrollActiveIntoView={false}
        items={tabs.map((tab) => ({
          key: tab.href,
          href: tab.href,
          label: t(tab.labelKey),
          active: tab.seg === activeSeg,
        }))}
      />
    </nav>
  )
}
