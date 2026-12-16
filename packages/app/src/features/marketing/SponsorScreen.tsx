// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Check, Heart } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  MARKETING_KOFI_URL,
  MARKETING_PAYPAL_URL,
  MARKETING_SPONSOR_REASONS,
  MARKETING_SPONSOR_TIERS,
} from '@ihui/shared/data/marketing'
import { Button } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { iconOfMarketing } from './marketing-icons'
import { createMarketingStyles } from './marketing-styles'
import { ICON_SIZES } from '@ihui/design-tokens'

export interface SponsorScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开外部链接（Ko-fi / PayPal 收捐页由系统浏览器承载，App 内不做支付框）。 */
  onOpenUrl: (url: string) => void
}

/**
 * 赞助页原生屏（对齐 web `/sponsor`，2026-12-14）。
 *
 * 4 条理由、5 档等级、两个收捐入口全部来自 `@ihui/shared/data/marketing`（PayPal 的
 * business 参数是真实收款账号，单向搬家、不改写）。web 页里的加密货币收款区块依赖
 * 二维码与剪贴板，App 端只保留「在线捐赠」两个入口，不重建那份明细。
 */
export function SponsorScreen({ t, colorScheme, onBack, onOpenUrl }: SponsorScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createMarketingStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('sponsor.heroTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Heart size={ICON_SIZES.xs} color={tk.text.secondary} />
            <Text style={styles.badgeText}>{t('sponsor.heroBadge')}</Text>
          </View>
          <Text style={styles.h1}>{t('sponsor.heroTitle')}</Text>
          <Text style={styles.subtitle}>{t('sponsor.heroSubtitle')}</Text>
          <Button
            variant="default"
            size="md"
            accessibilityRole="button"
            style={styles.cta}
            onPress={() => onOpenUrl(MARKETING_KOFI_URL)}
          >
            <Text style={styles.ctaText}>{t('sponsor.heroButton')}</Text>
          </Button>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('sponsor.whyTitle')}</Text>
          {MARKETING_SPONSOR_REASONS.map(({ key, iconName }) => {
            const Icon = iconOfMarketing(iconName)
            return (
              <View key={key} style={styles.card}>
                <View style={styles.cardHead}>
                  <View style={styles.iconBox}>
                    <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                  </View>
                  <Text style={styles.cardTitle}>{t(`sponsor.${key}Title`)}</Text>
                </View>
                <Text style={styles.cardDesc}>{t(`sponsor.${key}Desc`)}</Text>
              </View>
            )
          })}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('sponsor.tiersTitle')}</Text>
          {MARKETING_SPONSOR_TIERS.map(({ id, iconName }) => {
            const Icon = iconOfMarketing(iconName)
            return (
              <View key={id} style={styles.card}>
                <View style={styles.cardHead}>
                  <View style={styles.iconBox}>
                    <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                  </View>
                  <Text style={styles.cardTitle}>{t(`sponsor.tiers.${id}.name`)}</Text>
                </View>
                <Text style={styles.cardPrice}>{t(`sponsor.tiers.${id}.price`)}</Text>
                {[1, 2, 3].map((n) => (
                  <View key={n} style={styles.featureRow}>
                    <Check size={ICON_SIZES.sm} color={tk.text.medium} />
                    <Text style={styles.featureText}>{t(`sponsor.tiers.${id}.feature${n}`)}</Text>
                  </View>
                ))}
                <Button
                  variant="secondary"
                  size="md"
                  accessibilityRole="button"
                  style={styles.ctaGhost}
                  onPress={() => onOpenUrl(MARKETING_KOFI_URL)}
                >
                  <Text style={styles.ctaGhostText}>{t('sponsor.becomeSponsor')}</Text>
                </Button>
              </View>
            )
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('sponsor.sponsorsTitle')}</Text>
          <Text style={styles.cardDesc}>{t('sponsor.sponsorsDesc')}</Text>
          <Text style={styles.note}>{t('sponsor.sponsorsEmpty')}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('sponsor.onlineTitle')}</Text>
          <Text style={styles.cardDesc}>{t('sponsor.onlineDesc')}</Text>
          <Button
            variant="default"
            size="md"
            accessibilityRole="button"
            style={styles.cta}
            onPress={() => onOpenUrl(MARKETING_KOFI_URL)}
          >
            <Text style={styles.ctaText}>Ko-fi</Text>
          </Button>
          <Button
            variant="secondary"
            size="md"
            accessibilityRole="button"
            style={styles.ctaGhost}
            onPress={() => onOpenUrl(MARKETING_PAYPAL_URL)}
          >
            <Text style={styles.ctaGhostText}>PayPal</Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
