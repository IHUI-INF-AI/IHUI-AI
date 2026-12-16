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
  ECOSYSTEM_MARKET_ORDER,
  EXPERT_PACKS,
  type EcosystemIconName,
  type EcosystemMarketKey,
} from '@ihui/shared/data/ecosystem'
import { cardSurface, Tappable } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 市场计数的三态(取不到 ≠ 0 项:前者写"统计中/暂不可用",不许渲染成 0) */
export type MarketCountState = 'pending' | 'ready' | 'failed'

export interface MarketCount {
  status: MarketCountState
  count: number | null
}

export type MarketCountMap = Record<EcosystemMarketKey, MarketCount>

export interface ExpertPacksScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  counts: MarketCountMap
  /** 进某个专家包详情 */
  onOpenPack: (slug: string) => void
  /** 直达某个市场(端内已有原生屏的跳原生,没有的由端内回落浏览器) */
  onOpenMarket: (key: EcosystemMarketKey) => void
}

const ICONS: Record<EcosystemIconName, LucideIcon> = {
  sparkles: Rocket,
  store: Store,
  boxes: Boxes,
  wrench: Wrench,
  library: Library,
  rocket: Rocket,
}

/** 计数文案:三态各说各的话,不把"取不到"写成"0" */
export function marketCountText(t: TFunction, c: MarketCount): string {
  if (c.status === 'pending') return t('ecosystem.countPending')
  if (c.status === 'failed') return t('ecosystem.countFailed')
  return String(c.count ?? 0)
}

/**
 * 专家包列表原生屏（对齐 web `/ecosystem/expert-packs`，2026-12-14）。
 *
 * 包与市场结构来自 `@ihui/shared/data/ecosystem`（与 web 同一份），文案取 `ecosystem` 命名空间
 * （本次从 web 词包下沉 shared）。计数由平台层注入（三态），共享层不发起请求。
 */
export function ExpertPacksScreen({
  t,
  colorScheme,
  onBack,
  counts,
  onOpenPack,
  onOpenMarket,
}: ExpertPacksScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])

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
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>{t('ecosystem.bundlesHint')}</Text>

        {EXPERT_PACKS.map((pack) => {
          const Icon = ICONS[pack.iconName] ?? Rocket
          return (
            <Tappable
              key={pack.slug}
              accessibilityRole="button"
              style={styles.packCard}
              onPress={() => onOpenPack(pack.slug)}
            >
              <View style={styles.packHead}>
                <View style={styles.iconBox}>
                  <Icon size={ICON_SIZES.lg} color={tk.text.primary} />
                </View>
                <View style={styles.packHeadText}>
                  <Text style={styles.packTitle}>
                    {t(`ecosystem.bundles.${pack.titleKey}.title`)}
                  </Text>
                  <Text style={styles.packDesc}>
                    {t(`ecosystem.bundles.${pack.titleKey}.desc`)}
                  </Text>
                </View>
                <ChevronRight size={ICON_SIZES.md} color={tk.text.medium} />
              </View>

              <Text style={styles.packMembers}>
                {t('ecosystem.packMembers').replace('{count}', String(pack.members.length))}
              </Text>

              <View style={styles.chipRow}>
                {pack.members.map((key) => (
                  <View key={key} style={styles.chip}>
                    <Text style={styles.chipText}>{t(`ecosystem.cards.${key}.title`)}</Text>
                    <Text style={styles.chipCount}>{marketCountText(t, counts[key])}</Text>
                  </View>
                ))}
              </View>
            </Tappable>
          )
        })}

        <Text style={styles.footerHint}>{t('ecosystem.expertPackFooterHint')}</Text>

        <View style={styles.marketSection}>
          <Text style={styles.sectionTitle}>{t('ecosystem.marketsSection')}</Text>
          {ECOSYSTEM_MARKET_ORDER.map((key) => {
            const market = ECOSYSTEM_MARKETS[key]
            const Icon = ICONS[market.iconName] ?? Boxes
            return (
              <Tappable
                key={key}
                accessibilityRole="button"
                style={styles.marketRow}
                onPress={() => onOpenMarket(key)}
              >
                <Icon size={ICON_SIZES.md} color={tk.text.secondary} />
                <View style={styles.marketText}>
                  <Text style={styles.marketTitle}>{t(`ecosystem.cards.${key}.title`)}</Text>
                  <Text style={styles.marketDesc}>{t(`ecosystem.cards.${key}.desc`)}</Text>
                </View>
                <Text style={styles.marketCount}>{marketCountText(t, counts[key])}</Text>
              </Tappable>
            )
          })}
        </View>
      </ScrollView>
    </PageShell>
  )
}

export function createExpertPackStyles(tk: AppThemeTokens) {
  return createStyles(tk)
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },

    hint: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },

    packCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    packHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    packHeadText: { flex: 1, gap: rnSpacing['2xs'] },
    iconBox: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    packTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    packDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    packMembers: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    chipText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    chipCount: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    footerHint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },

    marketSection: { gap: rnSpacing.xs, marginTop: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing['2xs'],
    },
    marketRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      minHeight: 56,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    marketText: { flex: 1, gap: rnSpacing['2xs'] },
    marketTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    marketDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    marketCount: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
