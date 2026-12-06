// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { PlazaCoverScreenProps } from '../../types'
import type { AppIcon } from '@ihui/types'
import { Banknote, Globe, Shield, Target, Zap } from 'lucide-react-native'

import { FONT_WEIGHTS, GLYPH_BOX_SIZES, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** Props 类型 re-export(单一来源 @ihui/types) */
export type { PlazaCoverScreenProps }

/**
 * 广场引导封面共享屏 — 纯 UI 渲染,平台无关
 *
 * 渲染封面 + 4 个特性卡片 + 进入广场/发布需求按钮
 * 导航/数据由 wrapper 通过 props 注入
 */
export function PlazaCoverScreen({
  t,
  onBack,
  onEnter,
  onPublish,
  colorScheme = 'light',
}: PlazaCoverScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const FEATURES: { icon: AppIcon | string; label: string; desc: string }[] = [
    { icon: Target, label: '精准匹配', desc: '智能推荐开发者' },
    { icon: Banknote, label: '透明预算', desc: '预算区间双向选择' },
    { icon: Zap, label: '快速响应', desc: '24h 内对接' },
    { icon: Shield, label: '平台担保', desc: '资金安全保障' },
  ]

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.headerTitle}>AI 需求广场</Text>
        </GlassHeader>
      }
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <Globe size={64} color={tk.text.primary} />
          <Text style={styles.heroTitle}>AI 需求广场</Text>
          <Text style={styles.heroSubtitle}>
            一站式 AI 需求发布与对接平台,连接企业与开发者,让创意快速落地
          </Text>
        </View>

        <View style={styles.featureGrid}>
          {FEATURES.map((feature) => (
            <View key={feature.label} style={styles.featureCard}>
              {typeof feature.icon === 'string' ? (
                <Text style={styles.featureIcon}>{feature.icon}</Text>
              ) : (
                <feature.icon size={32} color={tk.text.primary} />
              )}
              <Text style={styles.featureLabel}>{feature.label}</Text>
              <Text style={styles.featureDesc}>{feature.desc}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.primaryBtn}
            activeOpacity={0.7}
            onPress={onEnter}
          >
            <Text style={styles.primaryBtnText}>进入广场</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.secondaryBtn}
            activeOpacity={0.7}
            onPress={onPublish}
          >
            <Text style={styles.secondaryBtnText}>发布需求 ＋</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footerNote}>已入驻 1000+ 开发者,500+ 需求成功对接</Text>
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    } as ViewStyle,
    headerTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    scrollContent: {
      paddingHorizontal: rnSpacing.xl,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.xl,
    } as ViewStyle,
    hero: {
      alignItems: 'center',
      paddingVertical: rnSpacing['3xl'],
      gap: rnSpacing.md,
    } as ViewStyle,
    heroEmoji: { fontSize: GLYPH_BOX_SIZES.hero } as TextStyle,
    heroTitle: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    } as TextStyle,
    heroSubtitle: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      textAlign: 'center',
      lineHeight: 19,
    } as TextStyle,
    featureGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.md,
    } as ViewStyle,
    featureCard: {
      width: '47%',
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['xs-loose'],
      alignItems: 'center',
    } as ViewStyle,
    featureIcon: { fontSize: GLYPH_BOX_SIZES.md } as TextStyle,
    featureLabel: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    featureDesc: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      textAlign: 'center',
    } as TextStyle,
    actions: { gap: rnSpacing['sm-loose'] } as ViewStyle,
    primaryBtn: {
      backgroundColor: tk.brand.cta,
      borderRadius: rnRadius.md,
      paddingVertical: rnSpacing['md-loose'],
      alignItems: 'center',
    } as ViewStyle,
    primaryBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    } as TextStyle,
    secondaryBtn: {
      borderRadius: rnRadius.md,
      paddingVertical: rnSpacing.md,
      alignItems: 'center',
      backgroundColor: tk.surface.card,
    } as ViewStyle,
    secondaryBtnText: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
      fontWeight: FONT_WEIGHTS.medium,
    } as TextStyle,
    footerNote: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      textAlign: 'center',
    } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
