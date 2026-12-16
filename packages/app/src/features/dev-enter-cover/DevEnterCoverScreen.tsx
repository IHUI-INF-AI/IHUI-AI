// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import type { DevEnterCoverScreenProps } from '@ihui/types'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, buttonForeground, Tappable } from '@ihui/ui-native'
export type { DevEnterCoverScreenProps }

export function DevEnterCoverScreen({
  t,
  planType,
  loading,
  onSelectPlan,
  onNavigate,
  onBack,
  colorScheme = 'light',
}: DevEnterCoverScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title="开发者入驻"
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="开发者入驻"
        style={{ marginBottom: rnSpacing.sm }}
        testID="dev-enter-cover-hero"
      />
      <View style={styles.content}>
        <Text style={styles.desc}>成为平台开发者，发布智能体、课程和服务，获取佣金收益。</Text>
        <View style={styles.planSection}>
          <Text style={styles.planLabel}>选择入驻方案</Text>
          <View style={styles.planList}>
            <Tappable
              accessibilityRole="button"
              style={[styles.planCard, planType === 'month' && styles.planCardActive]}
              onPress={() => onSelectPlan('month')}
            >
              <Text style={[styles.planName, planType === 'month' && styles.planNameActive]}>
                月度方案
              </Text>
              <Text style={[styles.planPrice, planType === 'month' && styles.planPriceActive]}>
                ¥99/月
              </Text>
            </Tappable>
            <Tappable
              accessibilityRole="button"
              style={[styles.planCard, planType === 'year' && styles.planCardActive]}
              onPress={() => onSelectPlan('year')}
            >
              <Text style={[styles.planName, planType === 'year' && styles.planNameActive]}>
                年度方案
              </Text>
              <Text style={[styles.planPrice, planType === 'year' && styles.planPriceActive]}>
                ¥999/年
              </Text>
            </Tappable>
          </View>
        </View>
        <Button
          variant="default"
          style={[loading && styles.btnDisabled]}
          onPress={onNavigate}
          disabled={loading}
        >
          <Text style={styles.submitBtnText}>{loading ? '加载中...' : '下一步'}</Text>
        </Button>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    content: {
      flex: 1,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    desc: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
      lineHeight: rnType.body.lineHeight,
      marginBottom: rnSpacing['2xl'],
    },
    planSection: {
      marginBottom: rnSpacing['2xl'],
    },
    planLabel: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    planList: {
      flexDirection: 'row',
      gap: rnSpacing.md,
    },
    planCard: {
      ...cardSurface(tk),
      flex: 1,
      padding: rnSpacing['md-loose'],
      alignItems: 'center',
    },
    planCardActive: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.surface.card,
    },
    planName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    planNameActive: {
      color: tk.brand.DEFAULT,
    },
    planPrice: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    planPriceActive: {
      color: tk.brand.DEFAULT,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    submitBtnText: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
