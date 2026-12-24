// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { PageContainer } from '@/components/common'
import { ModuleEntryGrid, type ModuleEntryItem } from '@/components/common/ModuleEntryGrid'
import { HR_HUB_ITEMS, flattenNavItems } from '@/components/sidebar/nav-data'
import { useNavVisibilityFilter } from '@/components/sidebar/use-nav-visibility'

/**
 * 人事模块总览入口（2026-12-24 页面体检 9.43）。
 * 直接访问 /hr 不再 404；清单与权限过滤复用 HR_HUB_ITEMS 与 useNavVisibilityFilter 单一真相源。
 */
export default function HrLandingPage() {
  const t = useTranslations('nav')
  const th = useTranslations('hrHub')
  const filterNav = useNavVisibilityFilter()

  const items = React.useMemo<ModuleEntryItem[]>(() => {
    const seen = new Set<string>()
    const list: ModuleEntryItem[] = []
    for (const item of flattenNavItems(filterNav(HR_HUB_ITEMS))) {
      if (seen.has(item.href)) continue
      seen.add(item.href)
      list.push({ href: item.href, label: t(item.labelKey), icon: item.icon })
    }
    return list
  }, [filterNav, t])

  return (
    <PageContainer className="space-y-4">
      <header>
        <h1 className="text-title-lg font-semibold">{th('title')}</h1>
        <p className="mt-1 text-label text-muted-foreground">{th('subtitle')}</p>
      </header>
      <ModuleEntryGrid items={items} />
    </PageContainer>
  )
}
