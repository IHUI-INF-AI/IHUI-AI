// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  SIDEBAR_MENU_LIST_CLASS,
  SIDEBAR_MENU_POPUP_ITEM_CLASS,
  SIDEBAR_MENU_POPUP_LIST_CLASS,
} from '@/lib/nav-styles'
import { cn } from '@/lib/utils'
import { Dropdown, Tooltip, type DropdownItem } from '@/components/feedback'
import { SidebarMenuItem } from './SidebarMenuItem'

/**
 * 折叠条(Sidebar 60px 收回态)底部的动作组。
 *
 * 立因(2026-11-29 用户反馈「移动端尺寸时左侧侧边栏收回态不显示下面的按钮，一片空白」):
 * 2026-09-21 按 Qoder 风格把底部 5 枚工具按钮(站内消息/语言/下载/主题/设置)整体收进
 * 头像下拉菜单后,侧栏底部只剩一个 24px 头像。展开态有文字、菜单还好找;**折叠条只有图标,
 * 菜单藏在头像里不可发现**,图标列表走完到 640–1023 区间就是一大段空白,看起来像坏了。
 *
 * 口径:
 *  - 只在 collapsed(折叠条)渲染;展开态继续走头像下拉菜单,不改 2026-09-21 定稿;
 *  - 每个按钮 36×36,与 nav 折叠态图标同档(命中区不再缩小);
 *  - 语言/下载这类二级菜单直接复用头像菜单里的同一份 DropdownItem(单源,不另抄一份);
 *  - 无 items 的按钮自己带 onClick(主题切换/设置),有 items 的交给 Dropdown 弹出。
 */
export interface SidebarRailAction {
  key: string
  /** 无障碍名 + 右侧 Tooltip 文案(折叠条没有文字,必须给) */
  label: string
  icon: React.ComponentType<{ className?: string }>
  /** 二级菜单;与头像菜单同源 */
  items?: DropdownItem[]
  onSelect?: () => void
  /** 图标右上角的角标(站内消息未读数字徽标) */
  badge?: React.ReactNode
}

export function SidebarRailActions({ actions }: { actions: SidebarRailAction[] }) {
  if (actions.length === 0) return null

  return (
    <div data-testid="sidebar-rail-actions" className={cn(SIDEBAR_MENU_LIST_CLASS, 'items-center')}>
      {actions.map((action) => {
        const Icon = action.icon
        const button = (
          <SidebarMenuItem
            key={action.key}
            collapsed
            type="button"
            aria-label={action.label}
            className="relative"
            onClick={action.onSelect}
          >
            <Icon className="h-5 w-5" />
            {action.badge ? (
              <span className="pointer-events-none absolute -right-1 -top-1 flex items-center">
                {action.badge}
              </span>
            ) : null}
          </SidebarMenuItem>
        )

        // 有二级菜单的(语言/下载/站内消息)交给 Dropdown:菜单位于折叠条右侧,避免被 60px 夹住。
        if (action.items && action.items.length > 0) {
          return (
            <Dropdown
              key={action.key}
              items={action.items}
              trigger={button}
              side="right"
              align="start"
              className={SIDEBAR_MENU_POPUP_LIST_CLASS}
              subMenuClassName={SIDEBAR_MENU_POPUP_LIST_CLASS}
              itemClassName={SIDEBAR_MENU_POPUP_ITEM_CLASS}
              // 2026-12-30:折叠条上的二级菜单按钮与旁边普通按钮走同一套右侧统一气泡
              // (此前没传 tooltip 落到全局自动提示层,气泡位置在按钮上方贴左,与同排按钮不一致)
              tooltip={action.label}
              tooltipSide="right"
            />
          )
        }

        return (
          <Tooltip key={action.key} content={action.label} side="right">
            {button}
          </Tooltip>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
