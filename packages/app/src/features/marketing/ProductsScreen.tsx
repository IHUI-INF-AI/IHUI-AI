// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Check, ShoppingBag, Sparkles } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import { MARKETING_PRODUCTS, marketingMailto } from '@ihui/shared/data/marketing'
import { Button } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { iconOfMarketing } from './marketing-icons'
import { createMarketingStyles } from './marketing-styles'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

export interface ProductsScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开外部链接（mailto 由端内换成系统邮件/浏览器）。 */
  onOpenUrl: (url: string) => void
}

/**
 * 数字产品商店原生屏（对齐 web `/products`，2026-12-14）。
 *
 * 卡片清单、图标名、购买邮箱全部来自 `@ihui/shared/data/marketing`（与 web 同一份），
 * 文案取 `@ihui/i18n` 的 `products` 命名空间（本次已从 web 词包下沉到 shared 词包，
 * RN 与 web 共用一份五语言翻译）。
 */
export function ProductsScreen({ t, colorScheme, onBack, onOpenUrl }: ProductsScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createMarketingStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('products.heroTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('products.heroTitle')}
          subtitle={t('products.heroSubtitle')}
          icon={<ShoppingBag size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          style={{ marginBottom: rnSpacing.sm }}
          testID="products-hero"
        />

        {MARKETING_PRODUCTS.map(({ id, iconName, popular }) => {
          const Icon = iconOfMarketing(iconName)
          const title = t(`products.cards.${id}.title`)
          return (
            <View key={id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <Text style={styles.cardTitle}>{title}</Text>
                {popular ? (
                  <View style={styles.popularTag}>
                    <Text style={styles.popularText}>{t('products.popular')}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.cardPrice}>{t(`products.cards.${id}.price`)}</Text>
              <Text style={styles.cardDesc}>{t(`products.cards.${id}.desc`)}</Text>

              {[1, 2, 3].map((n) => (
                <View key={n} style={styles.featureRow}>
                  <Check size={ICON_SIZES.sm} color={tk.text.medium} />
                  <Text style={styles.featureText}>{t(`products.cards.${id}.feature${n}`)}</Text>
                </View>
              ))}

              <Button
                variant="default"
                size="md"
                accessibilityRole="button"
                style={styles.cta}
                onPress={() => onOpenUrl(marketingMailto(`${t('products.buySubject')} ${title}`))}
              >
                <Text style={styles.ctaText}>{t('products.buyNow')}</Text>
              </Button>
            </View>
          )
        })}

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.iconBox}>
              <Sparkles size={ICON_SIZES.lg} color={tk.text.primary} />
            </View>
            <Text style={styles.cardTitle}>{t('products.ctaTitle')}</Text>
          </View>
          <Text style={styles.cardDesc}>{t('products.ctaDesc')}</Text>
          <Button
            variant="secondary"
            size="md"
            accessibilityRole="button"
            style={styles.ctaGhost}
            onPress={() => onOpenUrl(marketingMailto(t('products.ctaButton')))}
          >
            <Text style={styles.ctaGhostText}>{t('products.ctaButton')}</Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
