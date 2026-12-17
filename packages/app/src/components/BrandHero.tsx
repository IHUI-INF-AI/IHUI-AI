// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId, useMemo, type ReactNode } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { ChevronRight } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  ICON_SIZES,
  TYPE_TRACKING,
  rnControlHeight,
  rnCssDark,
  rnCssLight,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

export interface BrandHeroMetric {
  value: string
  label: string
}

export interface BrandHeroProps {
  /** 顶部品牌眉题(如 IHUI AI) */
  eyebrow?: string
  title: string
  subtitle?: string
  /** 可选主指标(数字 + 单位),靠左排在标题上方 */
  metric?: BrandHeroMetric
  icon?: ReactNode
  onPress?: () => void
  colorScheme?: 'light' | 'dark'
  showChevron?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  testID?: string
}

type BrandHeroPalette = typeof rnCssLight | typeof rnCssDark

function createStyles(p: BrandHeroPalette) {
  return StyleSheet.create({
    card: {
      position: 'relative',
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.lg,
      borderRadius: rnRadiusFor.hero,
      borderWidth: STROKE_WIDTH.base,
      borderColor: p.stroke.warning,
      backgroundColor: p.masterSurface,
    },
    pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
    ornament: {
      position: 'absolute',
      top: 0,
      right: 0,
      width: 128,
      height: 128,
    },
    iconTile: {
      width: rnControlHeight.touch,
      height: rnControlHeight.touch,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: p.stroke.warning,
      backgroundColor: p.masterGoldSoft,
    },
    /** 2026-12-17 美化细化:图标砖后方的金色微光晕(径向渐变,只做光晕不做实底) */
    halo: {
      position: 'absolute',
      left: -26,
      top: -18,
      width: 96,
      height: 96,
    },
    main: { flex: 1, minWidth: 0, gap: rnSpacing['2xs'] },
    eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    eyebrowDot: {
      width: 4,
      height: 4,
      borderRadius: rnRadiusFor.tiny,
      backgroundColor: p.masterGold,
    },
    eyebrow: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: TYPE_TRACKING.eyebrow,
      color: p.masterGold,
    },
    metricRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    metricValue: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      fontVariant: ['tabular-nums'],
      color: p.masterInk,
    },
    metricLabel: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: p.masterInkMuted,
    },
    title: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: p.masterInk,
    },
    subtitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: p.masterInkMuted,
    },
    chevron: { flexShrink: 0 },
  })
}

/**
 * 品牌首屏主卡(暖金纸感 / 墨色双主题同源):
 * 用于 AI 总管、公司大厅等页面顶部的唯一品牌锚点。纯色底 + 细金线 + 星芒弧纹,
 * 不使用模糊/半透明玻璃;文字不锁行数,大字号下自然换行撑高。
 */
export function BrandHero({
  eyebrow,
  title,
  subtitle,
  metric,
  icon,
  onPress,
  colorScheme = 'light',
  showChevron,
  style,
  accessibilityLabel,
  testID,
}: BrandHeroProps) {
  const p = colorScheme === 'dark' ? rnCssDark : rnCssLight
  const styles = useMemo(() => createStyles(p), [p])
  // 径向渐变 id 每卡一枚(同屏可有多张 BrandHero,id 冲突会让后一张的引用串色)
  const haloId = `brandHeroHalo${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const withChevron = showChevron ?? Boolean(onPress)
  const content = (
    <>
      {icon ? (
        <View pointerEvents="none" style={styles.halo}>
          <Svg width={96} height={96} viewBox="0 0 96 96">
            <Defs>
              <RadialGradient id={haloId} cx="48" cy="48" r="48" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={p.masterGold} stopOpacity={0.22} />
                <Stop offset="0.55" stopColor={p.masterGold} stopOpacity={0.08} />
                <Stop offset="1" stopColor={p.masterGold} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={48} cy={48} r={48} fill={`url(#${haloId})`} />
          </Svg>
        </View>
      ) : null}
      <View pointerEvents="none" style={styles.ornament}>
        <Svg width={128} height={128} viewBox="0 0 128 128" fill="none">
          <Circle
            cx={104}
            cy={24}
            r={54}
            stroke={p.masterGold}
            strokeOpacity={0.22}
            strokeWidth={1}
          />
          <Circle
            cx={104}
            cy={24}
            r={34}
            stroke={p.masterGold}
            strokeOpacity={0.3}
            strokeWidth={1}
          />
          <Path
            d="M88 10 L92 21 L103 25 L92 29 L88 40 L84 29 L73 25 L84 21 Z"
            fill={p.masterGold}
            fillOpacity={0.55}
          />
        </Svg>
      </View>
      {icon ? <View style={styles.iconTile}>{icon}</View> : null}
      <View style={styles.main}>
        {eyebrow ? (
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowDot} />
            <Text style={styles.eyebrow} numberOfLines={1}>
              {eyebrow}
            </Text>
          </View>
        ) : null}
        {metric ? (
          <View style={styles.metricRow}>
            <Text style={styles.metricValue}>{metric.value}</Text>
            <Text style={styles.metricLabel}>{metric.label}</Text>
          </View>
        ) : null}
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {withChevron ? (
        <ChevronRight
          style={styles.chevron}
          size={ICON_SIZES.xl}
          color={p.masterGold}
          strokeWidth={1.9}
        />
      ) : null}
    </>
  )

  if (onPress) {
    return (
      <Tappable
        onPress={onPress}
        style={[styles.card, style]}
        pressedStyle={styles.pressed}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        testID={testID}
      >
        {content}
      </Tappable>
    )
  }

  return (
    <View style={[styles.card, style]} accessibilityLabel={accessibilityLabel} testID={testID}>
      {content}
    </View>
  )
}
