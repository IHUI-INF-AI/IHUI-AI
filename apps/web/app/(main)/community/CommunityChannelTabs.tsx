// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

/**
 * 社区频道统一页签条(2026-12-18):原 /plaza、/asks、/circles 三条平行入口各占一个顶层地址,
 * 用户分不清「广场/问答/圈子」的关系。现统一收进 /community 频道,四个栏目共用这一枚页签条,
 * 旧顶层地址全部下线(直接 404)。
 */
const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

const TABS = [
  { href: '/community', labelKey: 'communityNav', seg: '' },
  { href: '/community/plaza', labelKey: 'plazaNav', seg: 'plaza' },
  { href: '/community/asks', labelKey: 'asks', seg: 'asks' },
  { href: '/community/circles', labelKey: 'circles', seg: 'circles' },
] as const

const SUB_SEGMENTS: readonly string[] = TABS.map((tab) => tab.seg).filter(Boolean)

export function CommunityChannelTabs() {
  const t = useTranslations('nav')
  const pathname = usePathname() ?? '/community'
  const segs = pathname.split('/').filter(Boolean)
  if (segs[0] && LOCALE_PREFIXES.includes(segs[0])) segs.shift()
  const second = segs[0] === 'community' ? (segs[1] ?? '') : ''
  const activeSeg = SUB_SEGMENTS.includes(second) ? second : ''

  return (
    <nav aria-label={t('communityNav')} className="border-b border-stroke-default bg-background">
      <div className="mx-auto flex w-full max-w-[1240px] gap-1 overflow-x-auto px-4">
        {TABS.map((tab) => {
          const active = tab.seg === activeSeg
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-body transition-colors ${
                active
                  ? 'border-stroke-selected font-medium text-foreground'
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
