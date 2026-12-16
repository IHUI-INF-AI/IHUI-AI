// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Check, Rocket, Terminal } from 'lucide-react-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { cardSurface, Tappable } from '@ihui/ui-native'

import { OPENCLAW_CLI_LINES, OPENCLAW_FEATURE_KEYS, OPENCLAW_STEPS } from '@ihui/shared/data/models'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'

export interface OpenClawScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 一键部署：打开部署工作台（App 内已有原生入口时传导航，否则交系统浏览器） */
  onDeploy: () => void
  /** 查看文档：跳官网文档 */
  onOpenDocs: () => void
}

/**
 * 「OpenClaw 网关」原生屏（对齐 web `/models/openclaw`，2026-12-14）。
 *
 * 结构（能力 6 条 / 四步接入 / CLI 示例）来自 `@ihui/shared/data/models`，
 * 文案取 shared 词包 `models.openclaw`（已从 web 词包下沉，五语言同源）。
 * 页面无接口依赖：纯展示 + 两个出口（部署、文档），不在 App 内内嵌网页。
 */
export function OpenClawScreen({
  t,
  colorScheme,
  onBack,
  onDeploy,
  onOpenDocs,
}: OpenClawScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('models.openclaw.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 页面导语（web 页头副标题 subtitle） */}
        <Text style={styles.lead}>{t('models.openclaw.subtitle')}</Text>

        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Rocket size={ICON_SIZES['2xl']} color={tk.brand.ctaForeground} />
          </View>
          <Text style={styles.h1}>{t('models.openclaw.hero.title')}</Text>
          <Text style={styles.subtitle}>{t('models.openclaw.hero.desc')}</Text>
          <View style={styles.ctaRow}>
            <Tappable accessibilityRole="button" style={styles.cta} onPress={onDeploy}>
              <Rocket size={ICON_SIZES.sm} color={tk.brand.ctaForeground} />
              <Text style={styles.ctaText}>{t('models.openclaw.hero.deploy')}</Text>
            </Tappable>
            <Tappable accessibilityRole="link" style={styles.ghost} onPress={onOpenDocs}>
              <Terminal size={ICON_SIZES.sm} color={tk.text.primary} />
              <Text style={styles.ghostText}>{t('models.openclaw.hero.docs')}</Text>
            </Tappable>
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('models.openclaw.featuresTitle')}</Text>
        {OPENCLAW_FEATURE_KEYS.map((key) => (
          <View key={key} style={styles.featureRow}>
            <Check size={ICON_SIZES.sm} color={tk.text.primary} />
            <Text style={styles.featureText}>{t(`models.openclaw.features.${key}`)}</Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>{t('models.openclaw.stepsTitle')}</Text>
        {OPENCLAW_STEPS.map((step) => (
          <View key={step.idx} style={styles.card}>
            <Text style={styles.stepNum}>{step.num}</Text>
            <Text style={styles.stepTitle}>{t(`models.openclaw.steps.${step.idx}.title`)}</Text>
            <Text style={styles.stepDesc}>{t(`models.openclaw.steps.${step.idx}.desc`)}</Text>
          </View>
        ))}

        <View style={styles.card}>
          <View style={styles.cliHead}>
            <Terminal size={ICON_SIZES.sm} color={tk.text.primary} />
            <Text style={styles.stepTitle}>{t('models.openclaw.cli.title')}</Text>
          </View>
          <View style={styles.code}>
            {OPENCLAW_CLI_LINES.map((line, i) => (
              <Text
                key={`${line.command ?? line.comment ?? 'line'}-${i}`}
                style={line.comment ? styles.codeComment : styles.codeText}
              >
                {line.command ?? line.comment}
              </Text>
            ))}
          </View>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1 },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      gap: rnSpacing.sm,
      paddingBottom: rnSpacingFor.pageBottom,
    },

    hero: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    heroIcon: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.control,
      // r3-cta-exempt: 图标砖只载一枚 Rocket 图标(渲染处 color={tk.brand.ctaForeground} 配对),不承载文字 until 2027-02-14
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    h1: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    lead: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
      paddingHorizontal: rnSpacing['2xs'],
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    ctaRow: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing['2xs'] },
    cta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    ghost: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: 40,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    ghostText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },

    sectionTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginTop: rnSpacing.xs,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    featureText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },

    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing['2xs'],
    },
    stepNum: {
      fontSize: rnType.headline.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.medium,
    },
    stepTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stepDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    cliHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    code: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.control,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    codeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
      fontFamily: 'monospace',
    },
    codeComment: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      fontFamily: 'monospace',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
