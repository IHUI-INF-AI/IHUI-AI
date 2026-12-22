// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet, type TextStyle, type ViewStyle } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { PlazaCoverScreenProps } from '../../types'
import type { AppIcon } from '@ihui/types'
import { Banknote, Shield, Target, Zap } from 'lucide-react-native'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Button } from '@ihui/ui-native'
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

  const FEATURES: { id: string; icon: AppIcon | string; label: string; desc: string }[] = [
    {
      id: 'match',
      icon: Target,
      label: t('plazaCover.featureMatch'),
      desc: t('plazaCover.featureMatchDesc'),
    },
    {
      id: 'budget',
      icon: Banknote,
      label: t('plazaCover.featureBudget'),
      desc: t('plazaCover.featureBudgetDesc'),
    },
    {
      id: 'fast',
      icon: Zap,
      label: t('plazaCover.featureFast'),
      desc: t('plazaCover.featureFastDesc'),
    },
    {
      id: 'guarantee',
      icon: Shield,
      label: t('plazaCover.featureGuarantee'),
      desc: t('plazaCover.featureGuaranteeDesc'),
    },
  ]

  return (
    <PageShell
      style={styles.container}
      title={t('plazaCover.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.featureGrid}>
          {FEATURES.map((feature) => (
            <View key={feature.id} style={styles.featureCard}>
              {typeof feature.icon === 'string' ? (
                <Text style={styles.featureIcon}>{feature.icon}</Text>
              ) : (
                <feature.icon size={ICON_SIZES['4xl']} color={tk.text.primary} />
              )}
              <Text style={styles.featureLabel}>{feature.label}</Text>
              <Text style={styles.featureDesc}>{feature.desc}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button variant="default" onPress={onEnter}>
            <Text style={styles.primaryBtnText}>{t('plazaCover.enter')}</Text>
          </Button>
          <Button variant="secondary" size="touch" className="bg-transparent" onPress={onPublish}>
            <Text style={styles.secondaryBtnText}>{t('plazaCover.publish')}</Text>
          </Button>
        </View>

        <Text style={styles.footerNote}>{t('plazaCover.footnote')}</Text>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    scrollContent: {
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.xl,
    } as ViewStyle,
    featureGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.md,
    } as ViewStyle,
    featureCard: {
      ...cardSurface(tk),
      width: '47%',
      padding: rnSpacing['md-loose'],
      gap: rnSpacing['xs-loose'],
      alignItems: 'center',
    } as ViewStyle,
    featureIcon: { fontSize: GLYPH_BOX_SIZES.md } as TextStyle,
    featureLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    featureDesc: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      textAlign: 'center',
    } as TextStyle,
    actions: { gap: rnSpacing['sm-loose'] } as ViewStyle,
    primaryBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    } as TextStyle,
    secondaryBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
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
