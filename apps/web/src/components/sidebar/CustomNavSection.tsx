// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { Button, TapTarget } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { NavLink } from './NavLink'
import { useCustomNav } from './use-custom-nav'
import { flattenNavItems, isHrefActive } from './nav-data'
import type { CustomNavSortableRow } from './CustomNavSortableList'
import type { NavItem, RegisterRef } from './types'

// R65:添加自定义导航弹窗只在点击「+」后出现,改为按需分包,首屏不再携带弹窗代码。
const CustomNavDialog = dynamic(() => import('./CustomNavDialog').then((m) => m.CustomNavDialog), {
  ssr: false,
  loading: () => null,
})

// R64:拖拽排序依赖(@dnd-kit 约 44KB)只在展开态需要。折叠图标条/首帧不再加载它,
// 展开后按需取分包;加载间隙先渲染不可拖拽的普通行,导航点击立即可用,不产生空窗。
const CustomNavSortableList = React.lazy(() =>
  import('./CustomNavSortableList').then((m) => ({ default: m.CustomNavSortableList })),
)

/** 自定义栏展开/收起偏好(与 NavGroupSection 的 localStorage 记忆同一口径)。 */
const CUSTOM_OPEN_STORAGE_KEY = 'sidebar-custom-open-v1'

/**
 * 「自定义」栏(2026-10-16 立):渲染在「热门」分组上方的用户自选快捷入口。
 *
 * 业务诉求:登录态下,用户通过标题行右侧的 + 号把自己常用的侧边栏功能键
 * 收进这一栏,并可用拖拽调整顺序,不用去翻下面的全部分组。
 *
 * 设计要点:
 * - 只存 href(见 use-custom-nav),图标/文案/active 高亮全部渲染期从 nav-data 解析,
 *   与既有导航项视觉、预取、乐观高亮行为完全一致。
 * - 仅登录态渲染:userId 为空或尚未水合时返回 null,SSR 首帧同样为空,
 *   保证 hydration 一致,也不会给未登录用户露出这个栏。
 * - active 判定不走父级 activeHref:自定义项可能因角色/RBAC 变化已不在
 *   visibleGroups 里(activeHref 由 allVisibleItems 算出),直接用
 *   isHrefActive(item.href, pathname) 自行判定,收藏项永不失高亮。
 * - 已收藏但当前不可见(RBAC 收敛)的项自动隐藏,不留死链。
 * - 移动端抽屉与桌面侧栏共用同一组件(collapsed=false),折叠态退化为
 *   36×36 图标条 + 已添加项的纯图标入口,与 NavGroupSection 折叠语义一致。
 * - 拖拽只在展开态启用:折叠态只有 36px 图标,没有放拖拽手柄的地方,
 *   强行开启会让整条图标行变成拖拽热区、误触率极高。
 */

const CustomNavSection = React.memo(function CustomNavSection({
  collapsed,
  onCloseMobile,
  registerRef,
  onBeforeNav,
  groups,
  allItems,
  domainGroups,
}: {
  collapsed: boolean
  onCloseMobile: () => void
  registerRef: RegisterRef
  onBeforeNav?: (href: string) => void
  /** 已按角色/RBAC 过滤的分组(来自 Sidebar 的 visibleGroups) */
  groups: { label: string; items: NavItem[] }[]
  /** 全量可见导航项(含域入口页清单),仅用于收藏解析;缺省回退 groups */
  allItems?: NavItem[]
  /** 域内功能候选(按域分组,已按角色/RBAC 过滤),供添加面板浏览 */
  domainGroups?: { labelKey: string; items: NavItem[] }[]
}) {
  const t = useTranslations('nav')
  const pathname = usePathname()

  // 数据层不按"当前可见项"过滤收藏(2026-10-25):可见集是异步攒出来的(admin 后台路由
  // 每次挂载现拉),拿它当删除依据会把尚未加载出来的项静默丢掉,还随下一次编辑写回服务端。
  // 不可见项由下面的 itemMap 挡在渲染之外 —— 死链在视图层就出不了门。
  const { userId, hydrated, customHrefs, addHref, removeHref, reorderHref } = useCustomNav()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  // 首次点开才挂载(并同时触发分包下载);之后保留挂载,关闭动画/焦点回收与原先一致。
  const [dialogMounted, setDialogMounted] = React.useState(false)
  // 自定义栏可收起/展开(用户 2026-11-16 要求补回):默认展开,偏好本机记忆,
  // 与「热门」折叠分组同一交互语义(标题行箭头 + localStorage)。
  const [open, setOpen] = React.useState(true)

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CUSTOM_OPEN_STORAGE_KEY)
      if (stored === '0' || stored === '1') setOpen(stored === '1')
    } catch {
      // localStorage 不可用时保持默认展开,不影响导航可用性
    }
  }, [])

  const toggleOpen = React.useCallback(() => {
    setOpen((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(CUSTOM_OPEN_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // 写失败不阻断本次交互
      }
      return next
    })
  }, [])

  // href -> NavItem 索引:allItems(全量可见导航,含域入口页清单)优先,缺省回退 groups。
  // 2026-11-16 修复:域收敛后 /models、/learn 等只存在于域清单、不在 NAV_GROUPS,
  // 旧实现只查 groups 会让已收藏项静默消失(用户以为收藏丢了)。
  const itemMap = React.useMemo(() => {
    const map = new Map<string, NavItem>()
    const source: NavItem[] = allItems ?? groups.flatMap((g) => g.items)
    for (const item of flattenNavItems(source)) {
      if (!map.has(item.href)) map.set(item.href, item)
    }
    return map
  }, [allItems, groups])

  // 仅渲染当前用户仍可见的收藏项(不可见项自动隐藏)
  const customItems = React.useMemo(
    () => customHrefs.map((href) => itemMap.get(href)).filter((i): i is NavItem => i !== undefined),
    [customHrefs, itemMap],
  )

  // 路由命中收藏项时强制展开(2026-11-16):与热门分组「命中即展开」同语义。
  // 折叠态下当前页在自定义栏里高亮不可见,用户会误以为收藏丢失。
  React.useEffect(() => {
    if (open) return
    const hit = customItems.some(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )
    if (hit) setOpen(true)
  }, [customItems, open, pathname])

  const openDialog = React.useCallback(() => {
    setDialogMounted(true)
    setDialogOpen(true)
  }, [])
  const closeDialog = React.useCallback(() => setDialogOpen(false), [])

  // 未登录 / 尚未水合:不渲染(SSR 首帧同样为空,hydration 一致)
  if (!userId || !hydrated) return null

  const dialog = dialogMounted ? (
    <CustomNavDialog
      open={dialogOpen}
      onClose={closeDialog}
      groups={groups}
      domainGroups={domainGroups}
      customHrefs={customHrefs}
      onAdd={addHref}
      onRemove={removeHref}
    />
  ) : null

  // 折叠态:36×36 的 + 按钮 + 已添加项的纯图标入口(不显示分组标题,也不开拖拽)
  if (collapsed) {
    return (
      <div className="pt-2">
        <Tooltip content={t('customAddTitle')} side="right">
          <Button
            variant="bare"
            size="icon-lg"
            onClick={openDialog}
            aria-label={t('customAddTitle')}
            data-testid="nav-custom-add"
            className="mx-auto flex text-muted-foreground transition-colors hover:bg-sidebar-item-hover-bg hover:text-foreground"
          >
            <Plus className="h-5 w-5 shrink-0" />
          </Button>
        </Tooltip>
        <div className="flex flex-col gap-0.5">
          {customItems.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              collapsed
              active={isHrefActive(item.href, pathname)}
              label={item.dynamicLabel ?? t(item.labelKey)}
              onCloseMobile={onCloseMobile}
              registerRef={registerRef}
              onBeforeNav={onBeforeNav}
            />
          ))}
        </div>
        {dialog}
      </div>
    )
  }

  // 展开态:标题行(标签 + 折叠箭头 + 右侧 + 号)+ 可拖拽排序的自定义项列表 / 空态引导
  const sortableRows: CustomNavSortableRow[] = customItems.map((item) => ({
    item,
    label: item.dynamicLabel ?? t(item.labelKey),
    active: isHrefActive(item.href, pathname),
  }))
  const plainRows = (
    <div className="flex flex-col gap-0.5">
      {sortableRows.map((row) => (
        <NavLink
          key={row.item.href}
          item={row.item}
          collapsed={false}
          active={row.active}
          label={row.label}
          onCloseMobile={onCloseMobile}
          registerRef={registerRef}
          onBeforeNav={onBeforeNav}
        />
      ))}
    </div>
  )
  return (
    <div data-sidebar-expanded-only className="pt-2">
      {/* 标题行字号/内边距对齐紧邻的「热门」等可折叠分组标题(text-sm、pb/pt-1.5);
          此前 text-xs 比所有邻居弱一档,视觉上像另一层东西。
          标题本身是折叠开关(与热门/管理一致),+ 号按钮 24×24 独立点击区,
          避免嵌套按钮:标题按钮只负责展开/收起,加号只负责打开添加弹层。 */}
      <div data-sidebar-expanded-only className="flex items-center gap-1.5 px-2.5 pb-1.5 pt-1.5">
        <TapTarget
          onClick={toggleOpen}
          aria-expanded={open}
          aria-label={t('customGroup')}
          data-testid="nav-custom-toggle"
          className="group/cgrp flex min-w-0 flex-1 items-center gap-1.5 rounded-md text-left"
        >
          <span className="min-w-0 whitespace-nowrap text-left section-title-sm uppercase tracking-wider text-muted-foreground/60">
            {t('customGroup')}
          </span>
          <ChevronDown
            className={cn(
              'ml-auto h-4 w-4 shrink-0 text-muted-foreground/40 transition-transform group-hover/cgrp:text-muted-foreground',
              !open && '-rotate-90',
            )}
          />
        </TapTarget>
        <Tooltip content={t('customAddTitle')}>
          <Button
            variant="bare"
            size="icon-3xs"
            onClick={openDialog}
            aria-label={t('customAddTitle')}
            data-testid="nav-custom-add"
            className="flex shrink-0 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-sidebar-item-hover-bg hover:text-accent-foreground"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </Tooltip>
      </div>

      {open &&
        (customItems.length === 0 ? (
          <TapTarget
            onClick={openDialog}
            data-sidebar-expanded-only
            className={cn(
              'flex h-9 w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-body font-medium leading-none whitespace-nowrap transition-colors',
              'text-muted-foreground/60 hover:bg-sidebar-item-hover-bg hover:text-foreground',
            )}
          >
            <Plus className="h-5 w-5 shrink-0" />
            <span className="min-w-0 whitespace-nowrap text-left">{t('customEmptyHint')}</span>
          </TapTarget>
        ) : (
          <React.Suspense fallback={plainRows}>
            <CustomNavSortableList
              rows={sortableRows}
              onReorder={reorderHref}
              onCloseMobile={onCloseMobile}
              registerRef={registerRef}
              onBeforeNav={onBeforeNav}
              onRemove={removeHref}
              removeLabel={t('customRemove')}
              dragLabel={t('customDragHint')}
            />
          </React.Suspense>
        ))}

      {dialog}
    </div>
  )
})

export { CustomNavSection }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
