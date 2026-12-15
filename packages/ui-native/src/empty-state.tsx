// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未经授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { ComponentProps, ReactNode } from 'react'
import { Text, View } from './rn'
import { cn } from '@ihui/design-tokens'
import {
  EMPTY_ACTION_GAP_PX,
  EMPTY_DESC_TIER,
  EMPTY_GAP_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_RADIUS_TIER,
  EMPTY_PADDING_Y_PX,
  EMPTY_TITLE_GAP_PX,
  EMPTY_TITLE_TIER,
} from '@ihui/shared/ui/empty-state-spec'

/**
 * RN 空态唯一出口(2026-12-15 立,与 Web 端 `apps/web/src/components/common/Empty.tsx`
 * 共用 `@ihui/shared/ui/empty-state-spec` 几何档)。
 *
 * 立因:RN 端此前没有统一空态 ——「暂无…」文案散在 40+ 个屏里各写一套(有的只有一行灰字、
 * 有的图标大小不一、有的间距 8/12/16 混用)。本组件把 Web 定稿的空态形态(图标砖 + 标题 +
 * 描述 + 动作)带到 RN,两端同一份几何。
 *
 * 用法:
 *   <EmptyState icon={<Inbox size={EMPTY_ICON_PX} />} title="暂无收藏" description="看到的喜欢就收进来" />
 *   <EmptyState bare title="暂无数据" />   // 紧凑场景(表格单元格/列表行),只出文字
 *
 * 平台专属项(不下沉 spec,逐条登记):
 *  - 类名字面量:必须留在本文件 —— nativewind 只扫本包源,spec 文件不在扫描面内。
 *  - 图标尺寸:RN 的 lucide 图标走 `size` prop 而非 class,调用方传 `EMPTY_ICON_PX`(spec 值)。
 *  - 字色:web 落在根节点,RN 的 View 不着字色,必须逐 Text 挂 `text-*` 类(与 badge 同因)。
 */
const PAD_Y_CLASS: Record<number, string> = { 32: 'py-8' }
const GAP_CLASS: Record<number, string> = { 12: 'gap-3' }
const BOX_CLASS: Record<number, string> = { 64: 'h-16 w-16' }
const RADIUS_CLASS: Record<typeof EMPTY_ICON_RADIUS_TIER, string> = { '2xl': 'rounded-2xl' }
const TITLE_CLASS: Record<typeof EMPTY_TITLE_TIER, string> = { title: 'text-base font-medium' }
const DESC_CLASS: Record<typeof EMPTY_DESC_TIER, string> = { body: 'text-body text-muted-foreground' }
const TITLE_GAP_CLASS: Record<number, string> = { 4: 'gap-1' }
const ACTION_GAP_CLASS: Record<number, string> = { 8: 'mt-2' }

export interface EmptyStateProps extends Omit<ComponentProps<typeof View>, 'children'> {
  /** 图标节点。尺寸由调用方用 `EMPTY_ICON_PX` 传入(lucide 的 size prop)。 */
  icon?: ReactNode
  /** 主标题,默认「暂无数据」。 */
  title?: string
  /** 补充说明(可选)。 */
  description?: string
  /** 动作节点(按钮/链接,可选)。 */
  action?: ReactNode
  /** 紧凑档:不出图标砖,只出文字(表格单元格/列表行内使用)。 */
  bare?: boolean
}

export function EmptyState({
  icon,
  title = '暂无数据',
  description,
  action,
  bare = false,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <View
      className={cn(
        'items-center justify-center',
        PAD_Y_CLASS[EMPTY_PADDING_Y_PX],
        GAP_CLASS[EMPTY_GAP_PX],
        className,
      )}
      accessibilityRole="text"
      {...props}
    >
      {!bare && icon ? (
        <View
          className={cn(
            'items-center justify-center bg-muted text-muted-foreground',
            BOX_CLASS[EMPTY_ICON_BOX_PX],
            RADIUS_CLASS[EMPTY_ICON_RADIUS_TIER],
          )}
        >
          {icon}
        </View>
      ) : null}
      <View className={cn('items-center', TITLE_GAP_CLASS[EMPTY_TITLE_GAP_PX])}>
        <Text className={cn('text-center text-foreground', TITLE_CLASS[EMPTY_TITLE_TIER])}>
          {title}
        </Text>
        {description ? (
          <Text className={cn('text-center', DESC_CLASS[EMPTY_DESC_TIER])}>{description}</Text>
        ) : null}
      </View>
      {action ? <View className={ACTION_GAP_CLASS[EMPTY_ACTION_GAP_PX]}>{action}</View> : null}
    </View>
  )
}