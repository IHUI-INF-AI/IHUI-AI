// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

/**
 * 资讯频道统一页签条(2026-12-18):原 /ai-news 等五条顶层资讯入口
 * 五条平行信息流各占一个顶层入口,用户分不清去哪看。现统一收进 /news 频道,六个栏目
 * 共用这一枚页签条,旧顶层地址全部下线(直接 404)。
 */
const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']

const TABS = [
  { href: '/news', labelKey: 'industryNews', seg: '' },
  { href: '/news/ai-news', labelKey: 'aiNewsDesk', seg: 'ai-news' },
  { href: '/news/articles', labelKey: 'aiArticles', seg: 'articles' },
  { href: '/news/blog', labelKey: 'techBlog', seg: 'blog' },
  { href: '/news/ai-world', labelKey: 'aiWorld', seg: 'ai-world' },
  { href: '/news/announcements', labelKey: 'announcements', seg: 'announcements' },
] as const

const SUB_SEGMENTS: readonly string[] = TABS.map((tab) => tab.seg).filter(Boolean)

export function NewsChannelTabs() {
  const t = useTranslations('nav')
  const pathname = usePathname() ?? '/news'
  const segs = pathname.split('/').filter(Boolean)
  if (segs[0] && LOCALE_PREFIXES.includes(segs[0])) segs.shift()
  const second = segs[0] === 'news' ? (segs[1] ?? '') : ''
  const activeSeg = SUB_SEGMENTS.includes(second) ? second : ''

  return (
    <nav aria-label={t('news')} className="border-b border-stroke-default bg-background">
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
