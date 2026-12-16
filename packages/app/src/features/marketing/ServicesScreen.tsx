// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Check, Sparkles } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import {
  MARKETING_SALES_EMAIL,
  MARKETING_SERVICE_CARDS,
  MARKETING_SERVICE_FAQ_COUNT,
  MARKETING_SERVICE_PROOF,
  marketingMailto,
} from '@ihui/shared/data/marketing'
import { Button } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { iconOfMarketing } from './marketing-icons'
import { createMarketingStyles } from './marketing-styles'
import { ICON_SIZES } from '@ihui/design-tokens'

export interface ServicesScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开站内页（端内拼站点前缀后交给系统浏览器）；询价表单不在 App 内重建。 */
  onOpenHref: (href: string) => void
}

/**
 * 专业服务原生屏（对齐 web `/services`，2026-12-14）。
 *
 * 卡片顺序、统计数字、FAQ 条数与 web 同源（`@ihui/shared/data/marketing`）；
 * 文案取 `services` 命名空间（数组型词条按下标读，读不到就跳过，不再硬编码中文）。
 * 「立即咨询」跳 web 询价页 —— 询价表单要填 8 个字段并提交工单，App 内重建一份没有收益。
 */
export function ServicesScreen({ t, colorScheme, onBack, onOpenHref }: ServicesScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createMarketingStyles(tk), [tk])

  /** 数组型词条：从 0 开始读到取不到为止（最多 limit 条）。 */
  const readList = (prefix: string, limit = 8): string[] => {
    const out: string[] = []
    for (let i = 0; i < limit; i += 1) {
      const key = `${prefix}.${i}`
      const value = t(key)
      if (!value || value === key) break
      out.push(value)
    }
    return out
  }

  return (
    <PageShell
      style={styles.container}
      title={t('services.hero.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Sparkles size={ICON_SIZES.xs} color={tk.text.secondary} />
            <Text style={styles.badgeText}>{t('services.hero.cta')}</Text>
          </View>
          <Text style={styles.h1}>{t('services.hero.title')}</Text>
          <Text style={styles.subtitle}>{t('services.hero.subtitle')}</Text>
          <Button
            variant="default"
            size="md"
            accessibilityRole="button"
            style={styles.cta}
            onPress={() => onOpenHref('/enterprise/inquiry')}
          >
            <Text style={styles.ctaText}>{t('services.hero.cta')}</Text>
          </Button>
        </View>

        {MARKETING_SERVICE_CARDS.map(({ key, iconName }) => {
          const Icon = iconOfMarketing(iconName)
          const features = readList(`services.cards.${key}.features`, 6)
          return (
            <View key={key} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <Text style={styles.cardTitle}>{t(`services.cards.${key}.title`)}</Text>
              </View>
              <Text style={styles.cardDesc}>{t(`services.cards.${key}.desc`)}</Text>
              <View style={styles.cardHead}>
                <Text style={styles.cardPrice}>{t(`services.cards.${key}.price`)}</Text>
                <Text style={styles.cardUnit}>{t(`services.cards.${key}.unit`)}</Text>
              </View>
              {features.map((feature) => (
                <View key={feature} style={styles.featureRow}>
                  <Check size={ICON_SIZES.sm} color={tk.text.medium} />
                  <Text style={styles.featureText}>{feature}</Text>
                </View>
              ))}
              <Button
                variant="secondary"
                size="md"
                accessibilityRole="button"
                style={styles.ctaGhost}
                onPress={() => onOpenHref(`/enterprise/inquiry?service=${key}`)}
              >
                <Text style={styles.ctaGhostText}>{t('services.hero.cta')}</Text>
              </Button>
            </View>
          )
        })}

        <View style={styles.statRow}>
          {MARKETING_SERVICE_PROOF.map(({ value, suffix, labelKey }) => (
            <View key={labelKey} style={styles.statCard}>
              <Text style={styles.statValue}>{`${value}${suffix}`}</Text>
              <Text style={styles.statLabel}>{t(`services.${labelKey}`)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('services.faq.title')}</Text>
          {Array.from({ length: MARKETING_SERVICE_FAQ_COUNT }, (_, idx) => {
            const qKey = `services.faq.items.${idx}.q`
            const question = t(qKey)
            if (!question || question === qKey) return null
            return (
              <View key={qKey} style={styles.faqCard}>
                <Text style={styles.faqQ}>{question}</Text>
                <Text style={styles.faqA}>{t(`services.faq.items.${idx}.a`)}</Text>
              </View>
            )
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('services.inquiry.title')}</Text>
          <Text style={styles.cardDesc}>{t('services.inquiry.subtitle')}</Text>
          <Button
            variant="default"
            size="md"
            accessibilityRole="button"
            style={styles.cta}
            onPress={() => onOpenHref('/enterprise/inquiry')}
          >
            <Text style={styles.ctaText}>{t('services.inquiry.fields.submit')}</Text>
          </Button>
          <Button
            variant="secondary"
            size="md"
            accessibilityRole="button"
            style={styles.ctaGhost}
            onPress={() => onOpenHref(marketingMailto(t('services.hero.title')))}
          >
            <Text style={styles.ctaGhostText}>{MARKETING_SALES_EMAIL}</Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
