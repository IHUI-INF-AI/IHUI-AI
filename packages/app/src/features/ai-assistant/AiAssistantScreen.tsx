// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AiAssistantScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { SearchInput } from '../../components/SearchInput'
import { ErrorToast } from '../../components/ErrorToast'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { cardSurface, Button, Refreshable } from '@ihui/ui-native'
/** AI 助手共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AiAssistantScreenProps }

function formatNum(n: number): string {
  return n >= 10000 ? `${(n / 10000).toFixed(1)}万` : `${n}`
}

export function AiAssistantScreen({
  t,
  items,
  categories,
  category,
  keyword,
  loading,
  refreshing,
  error,
  onCategoryChange,
  onKeywordChange,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
}: AiAssistantScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('aiAssistant.title')}
      onBack={onBack}
      subtitle={t('aiAssistant.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
      actions={
        /* 页面级分类筛选统一放页头右侧动作槽 */
        <CategoryMenu
          items={categories}
          selectedId={category}
          onSelect={onCategoryChange}
          colorScheme={colorScheme}
          testID="ai-assistant-category-bar"
        />
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('aiAssistant.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="ai-assistant-hero"
      />
      <View style={styles.searchRow}>
        <SearchInput
          colorScheme={colorScheme}
          value={keyword}
          onChangeText={onKeywordChange}
          placeholder={t('aiAssistant.searchPlaceholder')}
        />
      </View>

      <ErrorToast message={error} />

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('aiAssistant.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => (
          <PressableCard
            style={styles.card}
            onPress={() => onPressItem(item)}
            colorScheme={colorScheme}
          >
            <View style={styles.cardHead}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
              </View>
              <View style={styles.cardMain}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.desc} numberOfLines={2}>
                  {item.description}
                </Text>
              </View>
            </View>
            <View style={styles.tagRow}>
              {item.tags.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
            <View style={styles.cardFoot}>
              <Text style={styles.metaText}>
                {t('aiAssistant.useCount', { count: formatNum(item.useCount) })}
              </Text>
              <Text style={styles.metaText}>
                {t('aiAssistant.favoriteCount', { count: formatNum(item.favoriteCount) })}
              </Text>
              <Button
                variant="default"
                size="sm"
                style={styles.ctaBtn}
                onPress={() => onPressItem(item)}
              >
                <Text style={styles.ctaText}>{t('aiAssistant.startChat')}</Text>
              </Button>
            </View>
          </PressableCard>
        )}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    backBtn: { paddingHorizontal: rnSpacing['sm-loose'], paddingTop: rnSpacing.md },
    searchRow: { marginTop: rnSpacing.sm },
    catScroll: { marginTop: rnSpacing.md },
    errorBar: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      backgroundColor: tk.danger.light,
    },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardHead: { flexDirection: 'row' },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing['sm-loose'],
    },
    avatarText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMain: { flex: 1 },
    name: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    desc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    tagRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
      marginTop: rnSpacing['sm-loose'],
    },
    tag: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    tagText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.lg,
      marginTop: rnSpacing.md,
    },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    ctaBtn: {
      marginLeft: 'auto',
    },
    ctaText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
