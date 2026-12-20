// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cn } from '../lib/utils'
import {
  PAGE_TAB_BAR_CLASS,
  PAGE_TAB_ITEM_LAYOUT_CLASS,
} from './page-tab-bar'
import {
  TABS_LIST_HEIGHT_PX,
  TABS_LIST_PADDING_PX,
  TABS_LIST_RADIUS_TIER,
  TABS_TRIGGER_FONT_SIZE_PX,
  TABS_TRIGGER_PADDING_Y_PX,
  TABS_TRIGGER_RADIUS_TIER,
} from '@ihui/shared/ui/tabs-spec'

const LIST_RADIUS_CLASS: Record<typeof TABS_LIST_RADIUS_TIER, string> = { lg: 'rounded-lg' }
const LIST_PADDING_CLASS: Record<number, string> = { 4: 'p-1' }
const LIST_HEIGHT_CLASS: Record<number, string> = { 36: 'h-9' }
const TRIGGER_RADIUS_CLASS: Record<typeof TABS_TRIGGER_RADIUS_TIER, string> = { md: 'rounded-md' }
const TRIGGER_FONT_CLASS: Record<number, string> = { 14: 'text-sm' }
const TRIGGER_PADDING_Y_CLASS: Record<number, string> = { 4: 'py-1' }

// 2026-12-20 李总定规：全站禁止下划线与底部分割线式页签。
// pill(紧凑胶囊，默认) 之外的第二档改为 bar(整行浅灰圆角背景条 + 选中白底小圆角)，
// 与工作区顶部分类栏共用 page-tab-bar 同一份视觉真相源。
export type TabsVariant = 'pill' | 'bar'
const TabsVariantContext = React.createContext<TabsVariant>('pill')

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & { variant?: TabsVariant }
>(({ className, variant = 'pill', ...props }, ref) => (
  <TabsVariantContext.Provider value={variant}>
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        'text-muted-foreground',
        variant === 'bar'
          ? PAGE_TAB_BAR_CLASS
          : cn(
              'inline-flex items-center justify-center bg-muted',
              LIST_RADIUS_CLASS[TABS_LIST_RADIUS_TIER],
              LIST_HEIGHT_CLASS[TABS_LIST_HEIGHT_PX],
              LIST_PADDING_CLASS[TABS_LIST_PADDING_PX],
            ),
        className,
      )}
      {...props}
    />
  </TabsVariantContext.Provider>
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => {
  const v = React.useContext(TabsVariantContext)
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap font-medium transition-all focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:pointer-events-none disabled:opacity-50',
        v === 'bar'
          ? cn(
              PAGE_TAB_ITEM_LAYOUT_CLASS,
              'px-3 text-muted-foreground hover:text-foreground',
              'data-[state=active]:bg-card data-[state=active]:font-medium data-[state=active]:text-foreground',
            )
          : cn(
              'px-3 data-[state=active]:bg-selection data-[state=active]:text-selection-foreground',
              TRIGGER_RADIUS_CLASS[TABS_TRIGGER_RADIUS_TIER],
              TRIGGER_PADDING_Y_CLASS[TABS_TRIGGER_PADDING_Y_PX],
              TRIGGER_FONT_CLASS[TABS_TRIGGER_FONT_SIZE_PX],
            ),
        className,
      )}
      {...props}
    />
  )
})
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
      className,
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
