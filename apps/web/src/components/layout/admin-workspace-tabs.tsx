// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { ChevronDown } from '@/components/icons/lucide-safe'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useTranslations } from 'next-intl'

import { MENU_ITEM_CLASS } from '@/lib/menu-item'
import { Button, PageTabBar, pageTabItemButtonClass, pageTabItemClass } from '@ihui/ui-react'
import {
  resolveActiveAdminWorkspaceTab,
  resolveAdminWorkspaceTabs,
  type AdminWorkspaceTab,
} from './admin-workspace-tabs-data'

const MAX_VISIBLE_TABS = 9

export function AdminWorkspaceTabs({ items }: { items?: AdminWorkspaceTab[] }) {
  const rawT = useTranslations('adminWorkspace')
  const t = rawT as unknown as (key: string, values?: Record<string, string | number>) => string
  const rawNavT = useTranslations('nav')
  const navT = rawNavT as unknown as (key: string) => string
  const labelOf = (item: AdminWorkspaceTab) =>
    item.labelNamespace === 'nav' ? navT(item.labelKey) : t(item.labelKey)
  const pathname = usePathname()
  const tabs = items ?? resolveAdminWorkspaceTabs(pathname)
  if (!tabs) return null
  const activeHref = resolveActiveAdminWorkspaceTab(pathname, tabs)?.href

  // 超过阈值才折叠（10 项及以内原样平铺）；当前页若落在折叠区，提到可见区末尾，保证用户始终看得见自己在哪一页。
  let visible = tabs
  let hidden: AdminWorkspaceTab[] = []
  if (tabs.length > MAX_VISIBLE_TABS + 1) {
    const activeIndex = tabs.findIndex((item) => item.href === activeHref)
    if (activeIndex >= MAX_VISIBLE_TABS) {
      visible = [...tabs.slice(0, MAX_VISIBLE_TABS - 1), tabs[activeIndex]!]
      hidden = tabs.filter((tab) => !visible.some((item) => item.href === tab.href))
    } else {
      visible = tabs.slice(0, MAX_VISIBLE_TABS)
      hidden = tabs.slice(MAX_VISIBLE_TABS)
    }
  }

  // 工作区页签条随主容器滚动吸顶:底色必须与工作区卡片同面(bg-shell-panel),不能写全站页面灰底 bg-background,否则露出灰条。
  // 视觉统一走 @ihui/ui-react 的 PageTabBar / pageTabItemClass(浅灰圆角背景条 + 选中白底小圆角),不再自写黑色胶囊。
  return (
    <nav
      aria-label={t('workspaceNav')}
      className="admin-workspace-nav bg-shell-panel sticky top-0 z-sticky p-sm"
    >
      <PageTabBar>
        {visible.map((item) => {
          const active = item.href === activeHref
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={pageTabItemClass(active)}
            >
              {labelOf(item)}
            </Link>
          )
        })}
        {hidden.length > 0 && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="auto"
                type="button"
                aria-label={t('moreAria', { count: hidden.length })}
                padX="3"
                padY="2"
                className={pageTabItemButtonClass(false)}
              >
                {t('more')}
                <ChevronDown className="size-3.5" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              sideOffset={6}
              className="max-h-[min(60vh,24rem)] min-w-[10rem] !overflow-y-auto rounded-md border border-line-container-strong bg-popover p-1 text-popover-foreground shadow-elevation-md"
            >
              {hidden.map((item) => (
                <DropdownMenuItem key={item.href} asChild>
                  <Link
                    href={item.href}
                    aria-current={item.href === activeHref ? 'page' : undefined}
                    className={MENU_ITEM_CLASS}
                  >
                    {labelOf(item)}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </PageTabBar>
    </nav>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
