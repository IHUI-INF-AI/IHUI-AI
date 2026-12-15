// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  EMPTY_ACTION_GAP_PX,
  EMPTY_BARE_PADDING_Y_PX,
  EMPTY_DENSE_GAP_PX,
  EMPTY_DENSE_GLYPH_PX,
  EMPTY_DENSE_PADDING_PX,
  EMPTY_DESC_TIER,
  EMPTY_GAP_PX,
  EMPTY_ICON_BOX_PX,
  EMPTY_ICON_PX,
  EMPTY_ICON_RADIUS_TIER,
  EMPTY_PADDING_Y_PX,
  EMPTY_TITLE_GAP_PX,
  EMPTY_TITLE_TIER,
} from '@ihui/shared/ui/empty-state-spec'

/**
 * Web 空态薄壳(几何档全部取自 `@ihui/shared/ui/empty-state-spec`,与 RN
 * `packages/app/src/components/ScreenStates.tsx` 的 `EmptyState` 同一份表)。
 * 类名字面量留在这里是 Tailwind 扫描面的要求;档与类名的对应关系由跨端覆盖率门
 * `scripts/check-cross-end-spec-coverage.mjs` 判 OK。
 *
 * 2026-12-15 注:`packages/ui-native/src/empty-state.tsx` 是当日误建的第二套,已删除;
 * RN 唯一实现始终是 ScreenStates.EmptyState,勿在 ui-native 重建。
 */
const PAD_Y_CLASS: Record<number, string> = { 32: 'py-8' }
const GAP_CLASS: Record<number, string> = { 12: 'gap-3' }
const BOX_CLASS: Record<number, string> = { 64: 'h-16 w-16' }
const RADIUS_CLASS: Record<typeof EMPTY_ICON_RADIUS_TIER, string> = { '2xl': 'rounded-2xl' }
const ICON_CLASS: Record<number, string> = { 32: 'h-8 w-8' }
const TITLE_CLASS: Record<typeof EMPTY_TITLE_TIER, string> = { title: 'text-base font-medium' }
const DESC_CLASS: Record<typeof EMPTY_DESC_TIER, string> = { body: 'text-body text-muted-foreground' }
const TITLE_GAP_CLASS: Record<number, string> = { 4: 'space-y-1' }
const ACTION_GAP_CLASS: Record<number, string> = { 8: 'mt-2' }

/* dense / bare 两档(2026-12-15 补):后台列表的紧凑空态与单行极简空态此前只能各写一行灰字,
   现在与 RN 的 dense/bare 同档。px 值全部来自 empty-state-spec,类名留在这里是 Tailwind 扫描面要求。
   字号:Web 无 13px 档,就近取 text-sm(14);与 RN bodySm(13) 的 1px 差属档位就近,不另立字号档。 */
const DENSE_PAD_CLASS: Record<number, string> = { 20: 'p-5' }
const DENSE_GAP_CLASS: Record<number, string> = { 8: 'gap-2' }
const DENSE_GLYPH_CLASS: Record<number, string> = { 44: 'h-11 w-11' }
const BARE_PAD_Y_CLASS: Record<number, string> = { 24: 'py-6' }

interface EmptyProps {
  icon?: React.ComponentType<{ className?: string }>
  title?: string
  description?: string
  action?: React.ReactNode
  className?: string
  /**
   * 档位(与 RN `EmptyState` 的 `dense` / `bare` 同名同义):
   * - `full`(默认):图标砖 64 + 标题 + 描述 + 动作,整屏占位用
   * - `dense`:44 圆底图标 + 标题,卡片内的紧凑空态
   * - `bare`:单行文案,表格/列表行内的极简空态
   */
  variant?: 'full' | 'dense' | 'bare'
}

/** dense 档:44 圆底图标 + 标题(间距与内边距取自 spec) */
function EmptyDense({
  Icon,
  title,
  className,
}: {
  Icon: React.ComponentType<{ className?: string }>
  title: string
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        DENSE_PAD_CLASS[EMPTY_DENSE_PADDING_PX],
        DENSE_GAP_CLASS[EMPTY_DENSE_GAP_PX],
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-full bg-muted text-muted-foreground',
          DENSE_GLYPH_CLASS[EMPTY_DENSE_GLYPH_PX],
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-body font-medium text-muted-foreground">{title}</h3>
    </div>
  )
}

/**
 * bare 档:单行居中文案(上下 24,与 RN stateBareText 同档)。
 * 2026-12-15 补 icon:RN 的 bare 早就支持「裸图标 + 一行文案」竖排(表格/列表行内空态
 * 的主形态),Web 此前只能纯文字,导致后台 DataTable 的 emptyState 全在各页手搓
 * `<span><Icon/>{文案}</span>`。传 icon 时按 RN 同档竖排(图标 32 + 间距 8)。
 */
function EmptyBare({
  Icon,
  title,
  className,
}: {
  Icon?: React.ComponentType<{ className?: string }>
  title: string
  className?: string
}) {
  if (!Icon) {
    return (
      <p
        className={cn(
          'text-center text-body text-muted-foreground',
          BARE_PAD_Y_CLASS[EMPTY_BARE_PADDING_Y_PX],
          className,
        )}
      >
        {title}
      </p>
    )
  }
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 text-center',
        BARE_PAD_Y_CLASS[EMPTY_BARE_PADDING_Y_PX],
        className,
      )}
    >
      <Icon className={cn(ICON_CLASS[EMPTY_ICON_PX], 'text-muted-foreground')} />
      <p className="text-body text-muted-foreground">{title}</p>
    </div>
  )
}

export function Empty({
  icon,
  title = '暂无数据',
  description,
  action,
  className,
  variant = 'full',
}: EmptyProps) {
  /* bare 档不补默认图标:RN 的 bare 无 icon 时就是纯一行文案,Web 必须同义 ——
     把 Inbox 当默认值灌进去会让所有「只需一行字」的列表行凭空多出一个箱子图标。 */
  if (variant === 'bare')
    return <EmptyBare Icon={icon} title={title} className={className} />
  const Icon = icon ?? Inbox
  if (variant === 'dense') return <EmptyDense Icon={Icon} title={title} className={className} />

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        PAD_Y_CLASS[EMPTY_PADDING_Y_PX],
        GAP_CLASS[EMPTY_GAP_PX],
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center bg-muted text-muted-foreground',
          BOX_CLASS[EMPTY_ICON_BOX_PX],
          RADIUS_CLASS[EMPTY_ICON_RADIUS_TIER],
        )}
      >
        <Icon className={ICON_CLASS[EMPTY_ICON_PX]} />
      </div>
      <div className={TITLE_GAP_CLASS[EMPTY_TITLE_GAP_PX]}>
        <h3 className={TITLE_CLASS[EMPTY_TITLE_TIER]}>{title}</h3>
        {description && <p className={DESC_CLASS[EMPTY_DESC_TIER]}>{description}</p>}
      </div>
      {action && <div className={ACTION_GAP_CLASS[EMPTY_ACTION_GAP_PX]}>{action}</div>}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
