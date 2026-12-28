// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { CategoryTabBar } from '@/components/layout/CategoryTabBar'
import { stripLocalePrefix } from '@/lib/locale-path'
import { PUBLISH_TABS, PUBLISH_TAB_KEY, isPublishTabActive } from './publish-tabs'

/**
 * 发布中台统一页签条（2026-12-24 全站页面体检 G6）。
 *
 * 单一渲染组件：publish/layout.tsx 与 drama/page.tsx 共用同一份
 * 页签映射与高亮判定，避免三处各抄一遍 map() 造成漂移。
 * 2026-12-24 第 7 批补充：/drama（短剧）此前虽已列进 12 项页签，但它不在 /publish 布局之下 —— 从页签点进短剧后页签条整条消失、回不去；现由短剧页
 * 在自身 PageShell 内挂同一条页签条，任一端进入都能看到全部 12 个入口。
 */
export function PublishTabBar({ ariaLabel }: { ariaLabel?: string }) {
  const t = useTranslations('publish')
  const pathname = usePathname() ?? '/publish'
  // 根地址已是卡片总览页，不再重复渲染同内容页签条
  if (stripLocalePrefix(pathname) === '/publish') return null

  return (
    <nav aria-label={ariaLabel ?? t('title')}>
      <CategoryTabBar
        items={PUBLISH_TABS.map((tab) => ({
          key: tab.href,
          href: tab.href,
          label: t(PUBLISH_TAB_KEY[tab.labelKey] ?? 'tabs.unknown'),
          icon: tab.icon,
          active: isPublishTabActive(pathname, tab.href),
        }))}
      />
    </nav>
  )
}
