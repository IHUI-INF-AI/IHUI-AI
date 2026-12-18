// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View, type StyleProp, type ViewStyle } from 'react-native'
import type { ReactNode } from 'react'
import { SectionHeader } from './SectionHeader'
import { SECTION_GAP_PX, SECTION_RADIUS_TIER } from '@ihui/shared/ui/section-spec'
import { rnRadius, rnSpacingFor } from '@ihui/design-tokens'
import { getTokens, type AppThemeMode } from '../theme/tokens'

/**
 * Section —— RN 端「区域容器」唯一载体（2026-12-18 立），与 Web `ui-react/section.tsx` 同源。
 *
 * 立因与三层分工见 `@ihui/shared/ui/section-spec` 头注。本件只做一件事：
 * 把「区域」变成一次组件选择，让区域容器**物理上不可能**出现四边描边——
 * 本文件从头到尾没有 borderWidth / borderColor，也不接受任何描边 prop。
 *
 * 两种合法形态：
 *   1. `surface="plain"`（默认）：透明，靠 SectionHeader 标题 + 间距分区。
 *   2. `surface="muted"`：极浅底（`surface.muted`）+ 圆角，需要视觉分组时给**底**不给线。
 *      暗色下 1px 描边会被 2 倍屏抗锯齿磨成半像素脏边，极浅底始终成立。
 *
 * 分工：Section = L1 区域（无框无影）；卡片请用 `cardSurface()`（L2，`bg-card` + 圆角，同样无框）。
 * 区域内要放卡片就用 cardSurface，不要用 Section 冒充卡片（Section 不提供 card 底，这是刻意的）。
 *
 * 与 SectionHeader 的关系：标题行完全委托既有 `SectionHeader`（几何走 section-header-spec，
 * 「更多」入口走 MoreLink），本件不另造第二份标题几何。
 */

/** 圆角档 → 本端取值：消费 section-spec 的档名，px 仍由 radius.js 单源产出。 */
const RADIUS_PX: Record<typeof SECTION_RADIUS_TIER, number> = { lg: rnRadius.lg }

export interface SectionProps {
  /** 区段标题；不传则退化为纯布局容器（仍无框） */
  title?: string
  subtitle?: string
  /** 「更多」文案（调用方已取词），与 SectionHeader 同参数 */
  moreText?: string
  onMore?: () => void
  /** 标题前导节点（图标等） */
  leading?: ReactNode
  /** 标题前品牌竖条；默认关闭，仅高频核心页显式开启 */
  accent?: boolean
  /** 「更多」左侧附加节点 */
  extra?: ReactNode
  /**
   * plain（默认）：透明无框。
   * muted：极浅底 + 圆角，需要视觉分组时用。
   */
  surface?: 'plain' | 'muted'
  colorScheme?: AppThemeMode
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  testID?: string
  /** 无地标语义（RN 没有 <section>），需要读屏播报时由调用方显式传 */
  accessibilityLabel?: string
}

export function Section({
  title,
  subtitle,
  moreText,
  onMore,
  leading,
  accent,
  extra,
  surface = 'plain',
  colorScheme = 'light',
  style,
  children,
  testID,
  accessibilityLabel,
}: SectionProps) {
  const tk = getTokens(colorScheme)
  return (
    <View
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      style={[
        { gap: SECTION_GAP_PX },
        surface === 'muted'
          ? {
              backgroundColor: tk.surface.muted,
              borderRadius: RADIUS_PX[SECTION_RADIUS_TIER],
              padding: rnSpacingFor.cardPad,
            }
          : null,
        style,
      ]}
    >
      {title ? (
        <SectionHeader
          title={title}
          subtitle={subtitle}
          moreText={moreText}
          onMore={onMore}
          leading={leading}
          accent={accent}
          extra={extra}
          colorScheme={colorScheme}
        />
      ) : null}
      {children}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
