// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnDarkTokens, rnLightTokens, rnRadiusFor } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'
import { View, type StyleProp, type ViewStyle } from './rn'

/**
 * RN ProgressBar —— 进度条/占比条唯一实现。
 * 此前 UsageScreen / AgentPlanProgressScreen / CapabilityAppViewScreen / AttendanceStatsPanel /
 * GoalCard / EduCanteenProcurementScreen / PublishAnalyticsScreen / SecurityCenterScreen /
 * 更新提示卡各自手搓「track + fill」两段 View,高度、圆角、底色各写一套。
 * 现统一为:轨道 `surface.muted` + 圆角 `rnRadiusFor.tiny` + 填充 `brand.cta`,高度/颜色可按语义显式覆盖。
 */
export interface ProgressBarProps {
  /** 百分比进度(0–100);超界自动钳制 */
  value: number
  /** 条高,默认 6 */
  height?: number
  /** 轨道圆角,默认 `rnRadiusFor.tiny` */
  radius?: number
  /** 填充色,默认品牌 CTA;语义色/图表分类色由调用方显式传入 */
  fillColor?: string
  /** 轨道底色,默认 `surface.muted` */
  trackColor?: string
  /** 最小可见进度百分比(0 也留一点填充时传 2),默认 0 */
  minVisible?: number
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  testID?: string
  /** 填充段测试标识(需要断言语义时使用) */
  fillTestID?: string
}

export function ProgressBar({
  value,
  height = 6,
  radius = rnRadiusFor.tiny,
  fillColor,
  trackColor,
  minVisible = 0,
  style,
  accessibilityLabel,
  testID,
  fillTestID,
}: ProgressBarProps) {
  const colorScheme = useAppColorScheme()
  const tk = colorScheme === 'dark' ? rnDarkTokens : rnLightTokens
  const raw = Number.isFinite(value) ? value : 0
  const pct = Math.max(minVisible, Math.min(100, Math.round(raw)))
  const fill = fillColor ?? tk.brand.cta
  const track = trackColor ?? tk.surface.muted

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      testID={testID}
      style={[
        {
          height,
          borderRadius: radius,
          backgroundColor: track,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View
        testID={fillTestID}
        style={{
          height: '100%',
          width: `${pct}%`,
          borderRadius: radius,
          backgroundColor: fill,
        }}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
