// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  type TextStyle,
  type ImageStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { Globe, Newspaper, Users } from 'lucide-react-native'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { KnowledgePlanetScreenProps } from '@ihui/types'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, AppImage, Tappable } from '@ihui/ui-native'
import { formatDateByTemplate } from '@ihui/shared/utils/date-utils'
export type { KnowledgePlanetScreenProps }

export function KnowledgePlanetScreen({
  t,
  items,
  planet,
  loading,
  error,
  onItemClick,
  onBack,
  onRetry,
  colorScheme = 'light',
}: KnowledgePlanetScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const formatDate = (ts: number) => formatDateByTemplate(ts, 'YYYY-MM-DD')

  return (
    <PageShell
      style={styles.container}
      title={t('knowledgePlanet.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('knowledgePlanet.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="knowledge-planet-hero"
      />
      {planet ? (
        <View style={styles.planetCard}>
          <View style={styles.planetIcon}>
            <Globe size={ICON_SIZES['2xl']} color={tk.text.primary} />
          </View>
          <View style={styles.planetBody}>
            <Text style={styles.planetName} numberOfLines={1}>
              {planet.name}
            </Text>
            {planet.description ? (
              <Text style={styles.planetDesc} numberOfLines={1}>
                {planet.description}
              </Text>
            ) : null}
            <View style={styles.planetMeta}>
              <Users size={ICON_SIZES.sm} color={tk.text.secondary} />
              <Text style={styles.planetMembers}>
                {t('knowledgePlanet.memberCount', { count: planet.memberCount })}
              </Text>
            </View>
          </View>
        </View>
      ) : null}
      {loading ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : (
        <View style={styles.flex}>
          {items.length === 0 ? (
            <EmptyState title={t('knowledgePlanet.empty')} colorScheme={colorScheme} />
          ) : (
            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            >
              {items.map((item) => (
                <Tappable
                  accessibilityRole="button"
                  key={item.id}
                  style={styles.itemCard}
                  onPress={() => onItemClick(item.id)}
                >
                  <View style={styles.itemCover}>
                    {item.cover ? (
                      <AppImage
                        source={{ uri: item.cover }}
                        style={styles.itemCoverImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Newspaper size={ICON_SIZES['4xl']} color={tk.text.medium} />
                    )}
                  </View>
                  <View style={styles.itemBody}>
                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    {item.summary ? (
                      <Text style={styles.itemSummary} numberOfLines={1}>
                        {item.summary}
                      </Text>
                    ) : null}
                    <Text style={styles.itemDate}>{formatDate(item.createdAt)}</Text>
                  </View>
                </Tappable>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    flex: { flex: 1 } as ViewStyle,
    list: {
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    } as ViewStyle,
    itemCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      overflow: 'hidden',
      gap: rnSpacing.md,
    } as ViewStyle,
    itemCover: {
      width: 120,
      height: 90,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    itemCoverImage: {
      width: '100%',
      height: '100%',
      backgroundColor: tk.surface.muted,
    } as ImageStyle,
    itemBody: {
      flex: 1,
      padding: rnSpacing.md,
      gap: rnSpacing['xs-loose'],
      justifyContent: 'space-between',
    } as ViewStyle,
    itemTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    } as TextStyle,
    itemSummary: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    } as TextStyle,
    itemDate: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    } as TextStyle,
    planetCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginBottom: rnSpacing.md,
      padding: rnSpacing.md,
    } as ViewStyle,
    planetIcon: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.card,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    } as ViewStyle,
    planetBody: {
      flex: 1,
      gap: rnSpacing['xs-loose'],
    } as ViewStyle,
    planetName: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    } as TextStyle,
    planetDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    } as TextStyle,
    planetMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    } as ViewStyle,
    planetMembers: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
