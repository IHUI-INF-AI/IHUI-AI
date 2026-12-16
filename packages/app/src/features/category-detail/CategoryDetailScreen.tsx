// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet, type ViewStyle } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { AgentAvatar } from './AgentAvatar'
import { CategoryHeader } from './CategoryHeader'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'

import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import type { CategoryDetailScreenProps } from '@ihui/types'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import { cardSurface } from '@ihui/ui-native'

export type { CategoryDetailScreenProps }

const TABS = ['推荐', '热门', '最新'] as const

export function CategoryDetailScreen({
  t,
  items,
  activeTab,
  title,
  header,
  tabLabels,
  loading,
  hasMore,
  error,
  onTabChange,
  onLoadMore,
  onAgentPress,
  onBack,
  onRetry,
  colorScheme = 'light',
}: CategoryDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const renderItem = ({ item }: { item: (typeof items)[number] }) => (
    <PressableCard
      style={styles.itemCard}
      onPress={() => onAgentPress(item.id)}
      colorScheme={colorScheme}
    >
      <AgentAvatar avatar={item.avatar} name={item.name} colorScheme={colorScheme} />
      <View style={styles.itemBody}>
        <Text style={styles.itemName} numberOfLines={1}>
          {item.name}
        </Text>
        {item.description ? (
          <Text style={styles.itemDesc} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
      </View>
      {item.useCount !== undefined ? (
        <Text style={styles.itemUseCount}>{item.useCount}</Text>
      ) : null}
      <ChevronRight size={ICON_SIZES.xl} color={tk.text.secondary} />
    </PressableCard>
  )

  return (
    <PageShell
      style={styles.container}
      title={title ?? '分类详情'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={title ?? '分类详情'}
        style={{ marginBottom: rnSpacing.sm }}
        testID="category-detail-hero"
      />
      {header ? (
        <View style={styles.headerSection}>
          <CategoryHeader {...header} colorScheme={colorScheme} />
        </View>
      ) : null}
      {/* 分类内视图切换走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="category-detail-tab-switch"
        colorScheme={colorScheme}
        value={activeTab}
        onChange={(id) => onTabChange(id)}
        style={styles.tabsSwitch}
        items={TABS.map((tab, index) => ({ id: tab, label: tabLabels?.[index] ?? tab }))}
      />
      {loading ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={<EmptyState title="暂无数据" colorScheme={colorScheme} />}
          ListFooterComponent={
            hasMore ? (
              <View style={styles.footerLoading}>
                <Text style={styles.footerText}>加载更多...</Text>
              </View>
            ) : null
          }
        />
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    headerSection: {
      paddingBottom: rnSpacing.md,
    },
    tabsSwitch: {
      marginBottom: rnSpacing.md,
    },
    listContent: { paddingBottom: rnSpacingFor.pageBottom },
    itemCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacing.md,
      marginBottom: rnSpacing.md,
      gap: rnSpacing.md,
    },
    itemUseCount: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    itemBody: { flex: 1, minWidth: 0 },
    itemName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    itemDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    footerLoading: { paddingVertical: rnSpacing.md, alignItems: 'center' },
    footerText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
