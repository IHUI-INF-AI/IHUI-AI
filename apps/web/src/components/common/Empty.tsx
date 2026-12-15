// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  EMPTY_ACTION_GAP_PX,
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

interface EmptyProps {
  icon?: React.ComponentType<{ className?: string }>
  title?: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function Empty({
  icon: Icon = Inbox,
  title = '暂无数据',
  description,
  action,
  className,
}: EmptyProps) {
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
