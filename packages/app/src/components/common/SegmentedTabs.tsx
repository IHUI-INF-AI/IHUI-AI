// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ColorSchemeName } from '../category/types'

/**
 * 分段页签 —— 全仓唯一「页面级切换」控件(与 CategoryMenu 分工:分类菜单管筛选,本组件管切换)。
 *
 * 形态:常驻两格及以上、等宽铺满、恒高 32(control 档)、外层 field 描边 + muted 底,
 * 选中格走 brand.cta + ctaForeground 黑白反转成对;不做收起、不做浮层、不做横滑。
 *
 * 出现的场景是「同一页里的互斥视图切换」(工作区 项目/权限、客服 我的工单/提交工单),
 * 语义与分类筛选不同,所以不并入 CategoryMenu,但视觉与令牌必须与它同一套,避免两副脸。
 */
export interface SegmentedTabItem {
  /** 选项 id(与业务状态一一对应) */
  id: string
  /** 文案(由调用方传 i18n,不在组件内取词) */
  label: string
}

export interface SegmentedTabsProps {
  /** 选项(至少两项;多于两项时按屏宽均分) */
  items: readonly SegmentedTabItem[]
  /** 当前选中 id */
  value: string
  /** 切换回调 */
  onChange: (id: string) => void
  /** 配色(选填,默认 light) */
  colorScheme?: ColorSchemeName
  /** 只读禁用(选填) */
  disabled?: boolean
  /** 容器外层样式(选填) */
  style?: StyleProp<ViewStyle>
  /** 测试标识(选填) */
  testID?: string
}

export function SegmentedTabs({
  items,
  value,
  onChange,
  colorScheme = 'light',
  disabled = false,
  style,
  testID,
}: SegmentedTabsProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])

  return (
    <View style={[styles.track, disabled && styles.trackDisabled, style]} testID={testID}>
      {items.map((item) => {
        const active = item.id === value
        return (
          <Tappable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(item.id)}
            // 按压态由 Tappable 自持:style 必须是数组——函数形态会被 css-interop 清空整份样式
            style={[styles.segment, active ? styles.segmentActive : null]}
            pressedStyle={active ? styles.segmentActivePressed : styles.segmentPressed}
            testID={testID ? `${testID}-${item.id}` : undefined}
          >
            <Text
              numberOfLines={1}
              style={[styles.segmentText, active ? styles.segmentTextActive : null]}
            >
              {item.label}
            </Text>
          </Tappable>
        )
      })}
    </View>
  )
}

function createStyles(tk: AppThemeTokens, colorScheme: ColorSchemeName) {
  return StyleSheet.create({
    // 外观基准 = web 客服/工作区那根 tab 条(容器 muted 半透 + 细描边 + 选中胶囊实底),
    // 不另立黑白反转:分类菜单是「筛选」,黑白反转那是它的选中态,不能挪来给页签用。
    track: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: rnSpacing.xs,
      padding: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      backgroundColor: colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(235, 235, 235, 0.3)',
    },
    trackDisabled: { opacity: 0.5 },
    segment: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
    },
    // 选中格与分类菜单的选中 chip 同一套「黑白反转」语言:亮=黑底白字、暗=白底黑字。
    // 取 surface.bg 做底在暗色下只有 #242424,和容器几乎同色(实测胶囊填充 35/24 分不开),
    // 所以这里成对取 brand.cta + ctaForeground,两端都不靠猜。
    segmentActive: { backgroundColor: tk.brand.cta },
    segmentActivePressed: { backgroundColor: tk.brand.cta, opacity: 0.9 },
    segmentPressed: { backgroundColor: tk.surface.card },
    segmentText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    segmentTextActive: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
