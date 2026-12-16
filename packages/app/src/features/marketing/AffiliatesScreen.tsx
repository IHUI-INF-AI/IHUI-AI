// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ExternalLink, Wrench } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'

import { MARKETING_AFFILIATES } from '@ihui/shared/data/marketing'
import { Button } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { iconOfMarketing } from './marketing-icons'
import { createMarketingStyles } from './marketing-styles'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

export interface AffiliatesScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 打开外部链接（各平台官方入口，不带任何返佣参数）。 */
  onOpenUrl: (url: string) => void
}

/**
 * 推荐 AI 工具原生屏（对齐 web `/resources/affiliates`，2026-12-14）。
 *
 * 10 条工具的名称/简介/推荐理由取 `affiliates` 命名空间，官方入口地址与图标名取
 * `@ihui/shared/data/marketing`（与 web 同一份，且同样不带返佣参数）。
 */
export function AffiliatesScreen({ t, colorScheme, onBack, onOpenUrl }: AffiliatesScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createMarketingStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('affiliates.heroTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('affiliates.heroTitle')}
          subtitle={t('affiliates.heroSubtitle')}
          icon={<Wrench size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          style={{ marginBottom: rnSpacing.sm }}
          testID="affiliates-hero"
        />

        {MARKETING_AFFILIATES.map(({ id, iconName, url }) => {
          const Icon = iconOfMarketing(iconName)
          return (
            <View key={id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <Text style={styles.cardTitle}>{t(`affiliates.cards.${id}.name`)}</Text>
              </View>
              <Text style={styles.cardDesc}>{t(`affiliates.cards.${id}.desc`)}</Text>
              <Text
                style={styles.note}
              >{`${t('affiliates.reasonLabel')}:${t(`affiliates.cards.${id}.reason`)}`}</Text>
              <Button
                variant="secondary"
                size="md"
                accessibilityRole="button"
                style={styles.ctaGhost}
                onPress={() => onOpenUrl(url)}
              >
                <View style={styles.cardHead}>
                  <ExternalLink size={ICON_SIZES.sm} color={tk.text.primary} />
                  <Text style={styles.ctaGhostText}>{t('affiliates.signup')}</Text>
                </View>
              </Button>
            </View>
          )
        })}

        <View style={styles.card}>
          <Text style={styles.note}>{t('affiliates.disclosure')}</Text>
        </View>
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
