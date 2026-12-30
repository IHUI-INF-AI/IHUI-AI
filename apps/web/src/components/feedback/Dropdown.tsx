// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { MENU_ITEM_ICON_CLASS } from '@/lib/menu-item'
import { Tooltip } from './Tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface DropdownItem {
  key: string
  label?: React.ReactNode
  icon?: React.ComponentType<{ className?: string }>
  disabled?: boolean
  danger?: boolean
  onSelect?: () => void
  // 2026-09-21 新增:子菜单(Qoder 风格"语言 >"/"下载客户端 >")
  children?: DropdownItem[]
  // 2026-09-21 新增:右侧尾缀内容(未读徽标 / 当前项勾选),ml-auto 右对齐
  trailing?: React.ReactNode
  // 2026-11-11 新增:子菜单容器附加类名(如站内消息子菜单需要更宽的内容卡)
  contentClassName?: string
  // 2026-11-11 新增:单项容器附加类名(富内容行需要自定义内边距/对齐,如消息列表行)
  itemClassName?: string
}

function ItemBody({ item }: { item: DropdownItem }) {
  return (
    <>
      {item.icon && <item.icon className={MENU_ITEM_ICON_CLASS} />}
      {item.label}
      {item.trailing !== null && item.trailing !== undefined && (
        <span className="ml-auto flex shrink-0 items-center gap-1">{item.trailing}</span>
      )}
    </>
  )
}

/** 递归渲染 items:普通项 / 子菜单(children)。浮层样式统一由 ui/dropdown-menu 承载 */
function DropdownItems({
  items,
  itemClassName,
  subMenuClassName,
}: {
  items: DropdownItem[]
  itemClassName?: string
  subMenuClassName?: string
}) {
  return (
    <>
      {items.map((item) => {
        if (item.children?.length) {
          return (
            <DropdownMenuSub key={item.key}>
              <DropdownMenuSubTrigger
                disabled={item.disabled}
                className={cn(itemClassName, item.itemClassName)}
              >
                <ItemBody item={item} />
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent
                className={cn('min-w-[10rem]', subMenuClassName, item.contentClassName)}
              >
                <DropdownItems
                  items={item.children}
                  itemClassName={itemClassName}
                  subMenuClassName={subMenuClassName}
                />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )
        }
        return (
          <DropdownMenuItem
            key={item.key}
            disabled={item.disabled}
            onSelect={item.onSelect}
            className={cn(
              item.danger && 'text-destructive focus:bg-destructive/10',
              itemClassName,
              item.itemClassName,
            )}
          >
            <ItemBody item={item} />
          </DropdownMenuItem>
        )
      })}
    </>
  )
}

interface DropdownProps {
  items: DropdownItem[]
  trigger: React.ReactElement
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'right' | 'bottom' | 'left'
  className?: string
  /** 所有菜单项（含子菜单项）的默认样式；单项 itemClassName 在其后合并且可覆盖 */
  itemClassName?: string
  /** 所有二级子菜单内容容器的附加样式（如统一行间距） */
  subMenuClassName?: string
  /**
   * 可选受控开合。默认不传时保持 Radix 非受控行为(现有调用点零影响)。
   * 需要"点条目后立刻开另一个浮层(如消息全文弹窗)"的调用点必须受控关闭:
   * DropdownMenu 默认 modal=true,若菜单不关,它自己的透明遮罩会把新弹窗压在下面。
   */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * 可选悬停提示文案(2026-12-30):传入后触发件改走全站统一 Tooltip 气泡(与其他按钮同一套
   * 外观/方位/延迟),不再落到全局自动提示层(那一层只能上下居中贴边放,和统一气泡的
   * side="right" 位置体系不一致)。不传时保持原样,零影响现有调用点。
   */
  tooltip?: React.ReactNode
  /** 悬停提示方向(仅 tooltip 有值时生效),默认 top,与全站 Tooltip 默认一致 */
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
}

export function Dropdown({
  items,
  trigger,
  align = 'end',
  side = 'bottom',
  className,
  itemClassName,
  subMenuClassName,
  open,
  onOpenChange,
  tooltip,
  tooltipSide = 'top',
}: DropdownProps) {
  const triggerNode = <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      {tooltip ? (
        <Tooltip content={tooltip} side={tooltipSide}>
          {triggerNode}
        </Tooltip>
      ) : (
        triggerNode
      )}
      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={4}
        className={cn('min-w-[10rem]', className)}
      >
        <DropdownItems
          items={items}
          itemClassName={itemClassName}
          subMenuClassName={subMenuClassName}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
