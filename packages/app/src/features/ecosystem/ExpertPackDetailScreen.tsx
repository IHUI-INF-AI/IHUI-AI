// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  rnType,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Boxes, ChevronRight, Library, Rocket, Store, Wrench } from 'lucide-react-native'
import type { LucideIcon } from 'lucide-react-native'

import {
  ECOSYSTEM_MARKETS,
  findExpertPack,
  type EcosystemIconName,
  type EcosystemMarketKey,
} from '@ihui/shared/data/ecosystem'
import { cardSurface, Tappable, Button } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { marketCountText, type MarketCountMap } from './ExpertPacksScreen'

const ICONS: Record<EcosystemIconName, LucideIcon> = {
  sparkles: Rocket,
  store: Store,
  boxes: Boxes,
  wrench: Wrench,
  library: Library,
  rocket: Rocket,
}

export interface ExpertPackDetailScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 专家包 slug(来自路由参数;认不出时渲染"未找到"态,不静默回落到第一个包) */
  slug: string
  counts: MarketCountMap
  onOpenMarket: (key: EcosystemMarketKey) => void
  /** 回专家包列表 */
  onOpenPackList: () => void
  /** 回生态统一入口 */
  onOpenHub: () => void
}

/**
 * 专家包详情原生屏（对齐 web `/ecosystem/expert-packs/[slug]`，2026-12-14）。
 *
 * 包内市场顺序、名称、计数与 web 完全同源（`@ihui/shared/data/ecosystem`）。
 * web 那边还会给每个市场「先看一条」的真实条目深链；App 侧不给样例深链 ——
 * 那需要先拉各市场的首条数据，手机上一屏放三条深链反而更难看清主线索（按序走通这个包）。
 */
export function ExpertPackDetailScreen({
  t,
  colorScheme,
  onBack,
  slug,
  counts,
  onOpenMarket,
  onOpenPackList,
  onOpenHub,
}: ExpertPackDetailScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])
  const pack = findExpertPack(slug)

  if (!pack) {
    return (
      <PageShell
        style={styles.container}
        title={t('ecosystem.bundlesSection')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('ecosystem.bundlesSection')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="ecosystem-hero"
        />
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>{t('ecosystem.packNotFound')}</Text>
          <Button
            variant="outline"
            size="touch"
            accessibilityRole="button"
            onPress={onOpenPackList}
          >
            <Text style={styles.ghostBtnText}>{t('ecosystem.packsListLink')}</Text>
          </Button>
        </View>
      </PageShell>
    )
  }

  const PackIcon = ICONS[pack.iconName] ?? Rocket

  return (
    <PageShell
      style={styles.container}
      title={t(`ecosystem.bundles.${pack.titleKey}.title`)}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t(`ecosystem.bundles.${pack.titleKey}.title`)}
        style={{ marginBottom: rnSpacing.sm }}
        testID="ecosystem-hero"
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={styles.iconBox}>
            <PackIcon size={ICON_SIZES.xl} color={tk.text.primary} />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.h1}>{t(`ecosystem.bundles.${pack.titleKey}.title`)}</Text>
            <Text style={styles.desc}>{t(`ecosystem.bundles.${pack.titleKey}.desc`)}</Text>
            <Text style={styles.stepsHint}>{t('ecosystem.packStepsHint')}</Text>
          </View>
        </View>

        {pack.members.map((key, index) => {
          const market = ECOSYSTEM_MARKETS[key]
          const Icon = ICONS[market.iconName] ?? Boxes
          return (
            <Tappable
              key={key}
              accessibilityRole="button"
              style={styles.stepCard}
              onPress={() => onOpenMarket(key)}
            >
              <View style={styles.stepIndex}>
                <Text style={styles.stepIndexText}>{index + 1}</Text>
              </View>
              <Icon size={ICON_SIZES.md} color={tk.text.secondary} />
              <View style={styles.stepText}>
                <View style={styles.stepTitleRow}>
                  <Text style={styles.stepTitle}>{t(`ecosystem.cards.${key}.title`)}</Text>
                  <Text style={styles.stepCount}>{marketCountText(t, counts[key])}</Text>
                </View>
                <Text style={styles.stepDesc}>{t(`ecosystem.cards.${key}.desc`)}</Text>
              </View>
              <ChevronRight size={ICON_SIZES.md} color={tk.text.medium} />
            </Tappable>
          )
        })}

        <View style={styles.links}>
          <Button
            variant="outline"
            size="touch"
            accessibilityRole="button"
            onPress={onOpenPackList}
          >
            <Text style={styles.ghostBtnText}>{t('ecosystem.packsListLink')}</Text>
          </Button>
          <Button variant="outline" size="touch" accessibilityRole="button" onPress={onOpenHub}>
            <Text style={styles.ghostBtnText}>{t('ecosystem.backToEcosystem')}</Text>
          </Button>
        </View>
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
      gap: rnSpacing.sm,
    },

    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    headerText: { flex: 1, gap: rnSpacing['2xs'] },
    iconBox: {
      width: rnSpacing['4xl'],
      height: rnSpacing['4xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    h1: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    desc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    stepsHint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },

    stepCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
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
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    stepText: { flex: 1, gap: rnSpacing['2xs'] },
    stepTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    stepTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    stepCount: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    stepDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.size * 1.6,
      color: tk.text.secondary,
    },

    links: { gap: rnSpacing.xs, marginTop: rnSpacing.sm },

    ghostBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },

    notFound: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xl,
    },
    notFoundText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
