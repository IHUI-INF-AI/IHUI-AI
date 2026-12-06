// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  type TextStyle,
  type ImageStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { Globe, Newspaper, Users } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { KnowledgePlanetScreenProps } from '@ihui/types'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'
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

  const formatDate = (ts: number) => {
    const d = new Date(ts)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('knowledgePlanet.title')}</Text>
        </GlassHeader>
      }
    >
      {planet ? (
        <View style={styles.planetCard}>
          <View style={styles.planetIcon}>
            <Globe size={24} color={tk.text.primary} />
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
              <Users size={14} color={tk.text.secondary} />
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
                <TouchableOpacity
                  accessibilityRole="button"
                  key={item.id}
                  style={styles.itemCard}
                  onPress={() => onItemClick(item.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.itemCover}>
                    {item.cover ? (
                      <Image
                        source={{ uri: item.cover }}
                        style={styles.itemCoverImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Newspaper size={32} color={tk.text.medium} />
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
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    flex: { flex: 1 } as ViewStyle,
    list: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['2xl'],
      gap: rnSpacing.md,
    } as ViewStyle,
    itemCard: {
      flexDirection: 'row',
      borderRadius: rnRadius.lg,
      overflow: 'hidden',
      backgroundColor: tk.surface.light,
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
      backgroundColor: tk.border.light,
    } as ImageStyle,
    itemBody: {
      flex: 1,
      padding: rnSpacing.md,
      gap: rnSpacing['xs-loose'],
      justifyContent: 'space-between',
    } as ViewStyle,
    itemTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    } as TextStyle,
    itemSummary: { fontSize: rnType.body.size, color: tk.text.secondary } as TextStyle,
    itemDate: { fontSize: rnType.caption.size, color: tk.text.medium } as TextStyle,
    planetCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.light,
    } as ViewStyle,
    planetIcon: {
      width: 48,
      height: 48,
      borderRadius: rnRadius.lg,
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
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    } as TextStyle,
    planetDesc: { fontSize: rnType.body.size, color: tk.text.secondary } as TextStyle,
    planetMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    } as ViewStyle,
    planetMembers: { fontSize: rnType.caption.size, color: tk.text.medium } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
