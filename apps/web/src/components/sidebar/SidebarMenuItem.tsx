// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  SIDEBAR_MENU_ICON_ACTIVE_CLASS,
  SIDEBAR_MENU_ICON_CLASS,
  SIDEBAR_MENU_ITEM_ACTIVE_CLASS,
  SIDEBAR_MENU_ITEM_CLASS,
  SIDEBAR_SECTION_TOGGLE_CLASS,
} from '@/lib/nav-styles'

/**
 * 侧边栏菜单/分组行唯一实现。
 *
 * 侧栏里所有带文字的可点击行——快捷入口、普通导航、可展开父项、二级子项、
 * 自定义空态引导、折叠态图标入口、分组折叠标题、底部账号/登录行——全部走这里，
 * 避免出现「这枚走 Button、那枚裸 Link、另一枚裸 TapTarget」导致基座/对齐/图标尺寸改动
 * 只影响一部分入口的分裂。
 *
 * - 跳转项：Button asChild + Link，保留真实 <a>、prefetch、ref、aria-current 语义；
 * - 动作/展开项：直接渲染共享 Button；
 * - 折叠态：36×36 图标档，仍由同一个组件与同一组图标样式常量输出；
 * - 分组标题：variant="section" 走同一共享 Button 基座与分区标题样式，不再另起 TapTarget。
 * 样式单一真相源在 @/lib/nav-styles，调用点只描述 active/间距等差异，不另写颜色/几何。
 */
type SidebarMenuItemCommonProps = {
  active?: boolean
  collapsed?: boolean
  /** child = 二级子项（缩进）；section = 分组折叠标题；其余几何/字号/颜色均同源 */
  variant?: 'item' | 'child' | 'section'
  className?: string
  children: React.ReactNode
  'data-testid'?: string
  'data-sidebar-expanded-only'?: boolean | string
  'data-sidebar-rail-trigger'?: boolean | string
}

type SidebarMenuLinkProps = Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'className' | 'children' | 'href' | 'data-testid'
> &
  SidebarMenuItemCommonProps & {
    href: string
    prefetch?: boolean
    linkRef?: React.Ref<HTMLAnchorElement>
  }

type SidebarMenuButtonProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'className' | 'children' | 'data-testid'
> &
  SidebarMenuItemCommonProps & {
    href?: undefined
  }

export type SidebarMenuItemProps = SidebarMenuLinkProps | SidebarMenuButtonProps

export const SidebarMenuItem = React.forwardRef<HTMLElement, SidebarMenuItemProps>(
  function SidebarMenuItem(props, ref) {
    const { active = false, collapsed = false, variant = 'item', className, children } = props
    const rowClassName =
      variant === 'section'
        ? cn(SIDEBAR_SECTION_TOGGLE_CLASS, className)
        : cn(
            SIDEBAR_MENU_ITEM_CLASS,
            variant === 'child' && 'pl-5 pr-2.5',
            active && SIDEBAR_MENU_ITEM_ACTIVE_CLASS,
            className,
          )
    const iconOnlyClassName = cn(
      SIDEBAR_MENU_ICON_CLASS,
      active && SIDEBAR_MENU_ICON_ACTIVE_CLASS,
      'mx-auto',
      className,
    )

    if (props.href !== undefined) {
      const {
        active: _active,
        collapsed: _collapsed,
        variant: _variant,
        className: _className,
        children: _children,
        href,
        prefetch,
        linkRef,
        ...linkProps
      } = props
      const link = (
        <Link {...linkProps} href={href} ref={linkRef} prefetch={prefetch}>
          {children}
        </Link>
      )
      if (collapsed) {
        return (
          <Button
            asChild
            ref={ref as React.Ref<HTMLButtonElement>}
            variant="ghost"
            size="icon-lg"
            className={iconOnlyClassName}
            aria-label={linkProps['aria-label']}
          >
            {link}
          </Button>
        )
      }
      return (
        <Button
          asChild
          ref={ref as React.Ref<HTMLButtonElement>}
          variant="ghost"
          size="auto"
          className={rowClassName}
        >
          {link}
        </Button>
      )
    }

    const {
      active: _active,
      collapsed: _collapsed,
      variant: _variant,
      className: _className,
      children: _children,
      href: _href,
      ...buttonProps
    } = props as SidebarMenuButtonProps & { href?: undefined }
    if (collapsed) {
      return (
        <Button
          {...buttonProps}
          ref={ref as React.Ref<HTMLButtonElement>}
          variant="ghost"
          size="icon-lg"
          className={iconOnlyClassName}
          aria-label={buttonProps['aria-label']}
        >
          {children}
        </Button>
      )
    }
    return (
      <Button
        {...buttonProps}
        ref={ref as React.Ref<HTMLButtonElement>}
        variant="ghost"
        size="auto"
        className={rowClassName}
      >
        {children}
      </Button>
    )
  },
)

SidebarMenuItem.displayName = 'SidebarMenuItem'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
