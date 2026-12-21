// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { usePathname } from 'next/navigation'
import { ChannelTabs, type ChannelTab } from '@/components/layout/ChannelTabs'

/**
 * 资讯频道页签配置(2026-12-18):六条平行信息流统一收进 /news;
 * 页签条本体唯一实现见 @/components/layout/ChannelTabs(整行浅底背景条,禁止在此重写一套)。
 */
const TABS: readonly ChannelTab[] = [
  { href: '/news', labelKey: 'industryNews', seg: '' },
  { href: '/news/ai-news', labelKey: 'aiNewsDesk', seg: 'ai-news' },
  { href: '/news/articles', labelKey: 'aiArticles', seg: 'articles' },
  { href: '/news/blog', labelKey: 'techBlog', seg: 'blog' },
  { href: '/news/ai-world', labelKey: 'aiWorld', seg: 'ai-world' },
  { href: '/news/announcements', labelKey: 'announcements', seg: 'announcements' },
]

const LOCALE_PREFIXES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
const STANDALONE_CHANNELS = new Set(['articles', 'blog', 'ai-world', 'announcements'])

export function NewsChannelTabs() {
  const pathname = usePathname() || ''
  const segs = pathname.split('/').filter(Boolean)
  if (segs[0] && LOCALE_PREFIXES.includes(segs[0])) segs.shift()
  const second = segs[0] === 'news' ? segs[1] : ''
  // 资讯主页与各资讯子台已带统一 NewsDeskNav，不再叠第二条频道页签；只有四个独立内容频道保留页签条。
  if (!second || !STANDALONE_CHANNELS.has(second)) return null
  return <ChannelTabs tabs={TABS} ariaLabelKey="news" basePath="news" fallbackPath="/news" />
}