// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  rnType,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import {
  Cloud,
  Cpu,
  ExternalLink,
  KeyRound,
  Rocket,
  Settings,
  ShieldCheck,
} from 'lucide-react-native'

import { FREE_AI_PATHS } from '@ihui/shared/data/free-ai'
import { badgeBox, cardSurface, Tappable } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'

export interface FreeAiScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开服务商官网（系统浏览器） */
  onOpenUrl: (url: string) => void
  /** 去填 Key：App 内模型设置屏 */
  onOpenSettings: () => void
  /** 配好了，去聊天 */
  onStartChat: () => void
}

/**
 * 「免费开始用 AI」原生屏（对齐 web `/free-ai`，2026-12-14）。
 *
 * 三条路径的结构来自 `@ihui/shared/data/free-ai`（与 web 同一份），文案取
 * `freeAi` 命名空间（已从 web 词包下沉 shared 词包）。
 *
 * 这里刻意**不做**「免费额度雷达」与「我的额度卡册」：那两块在 web 上依赖登录态与
 * 它自己的接口，且卡册是"领过哪些"的个人账本；App 侧保留一条「去网页看额度雷达」的
 * 明出口，比在手机上摆一个取不到数的空雷达诚实。
 */
export function FreeAiScreen({
  t,
  colorScheme,
  onBack,
  onOpenUrl,
  onOpenSettings,
  onStartChat,
}: FreeAiScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('freeAi.heroTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Rocket size={ICON_SIZES.xs} color={tk.text.secondary} />
            <Text style={styles.badgeText}>{t('freeAi.heroBadge')}</Text>
          </View>
          <Text style={styles.h1}>{t('freeAi.heroTitle')}</Text>
          <Text style={styles.subtitle}>{t('freeAi.heroSub')}</Text>
        </View>

        {FREE_AI_PATHS.map((path) => {
          const Icon = path.icon === 'cloud' ? Cloud : Cpu
          return (
            <View key={path.key} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <Text style={styles.cardTitle}>{t(`freeAi.${path.titleKey}`)}</Text>
              </View>
              <Text style={styles.cardDesc}>{t(`freeAi.${path.descKey}`)}</Text>

              {path.stepKeys.map((stepKey, idx) => (
                <View key={stepKey} style={styles.stepRow}>
                  <View style={styles.stepIndex}>
                    <Text style={styles.stepIndexText}>{idx + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{t(`freeAi.${stepKey}`)}</Text>
                </View>
              ))}

              <Tappable
                accessibilityRole="link"
                style={styles.linkRow}
                onPress={() => onOpenUrl(path.linkUrl)}
              >
                <Text style={styles.linkText}>{t(`freeAi.${path.linkLabelKey}`)}</Text>
                <ExternalLink size={ICON_SIZES.xs} color={tk.brand.cta} />
              </Tappable>

              <View style={styles.afterRow}>
                <KeyRound size={ICON_SIZES.xs} color={tk.text.medium} />
                <Text style={styles.afterText}>{t(`freeAi.${path.afterKey}`)}</Text>
                <Tappable
                  accessibilityRole="button"
                  onPress={onOpenSettings}
                  style={styles.inlineLink}
                >
                  <Text style={styles.inlineLinkText}>{t('freeAi.goSettings')}</Text>
                </Tappable>
              </View>
            </View>
          )
        })}

        <View style={styles.note}>
          <ShieldCheck size={ICON_SIZES.md} color={tk.success.deepText} />
          <Text style={styles.noteText}>{t('freeAi.securityNote')}</Text>
        </View>

        <Tappable accessibilityRole="button" style={styles.cta} onPress={onStartChat}>
          <Rocket size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
          <Text style={styles.ctaText}>{t('freeAi.startChat')}</Text>
        </Tappable>

        <Tappable accessibilityRole="link" style={styles.radarLink} onPress={onOpenSettings}>
          <Settings size={ICON_SIZES.sm} color={tk.text.medium} />
          <Text style={styles.radarLinkText}>{t('freeAi.radarTitle')}</Text>
        </Tappable>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },

    hero: {
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.muted,
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    h1: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
      textAlign: 'center',
    },

    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.xs,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    iconBox: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },

    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    stepIndex: {
      minWidth: rnSpacing.lg,
      height: rnSpacing.lg,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepIndexText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    stepText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },

    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingVertical: rnSpacing['2xs'],
      minHeight: 32,
    },
    linkText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.cta,
    },
    afterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['2xs'],
    },
    afterText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    inlineLink: { minHeight: 32, justifyContent: 'center' },
    inlineLinkText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.cta,
    },

    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    noteText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },

    cta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    radarLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: 36,
    },
    radarLinkText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
