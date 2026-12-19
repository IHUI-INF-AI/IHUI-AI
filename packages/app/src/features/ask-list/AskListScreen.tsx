// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, Text, View, StyleSheet } from 'react-native'
import { MessagesSquare, Plus } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AskListScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  ICON_SIZES,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { BrandHero } from '../../components/BrandHero'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Refreshable } from '@ihui/ui-native'
/** 问答列表共享屏 — props 注入式跨端组件 */
export type { AskListScreenProps }

export function AskListScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onRetry = onRefresh,
  onLoadMore,
  onPressItem,
  onCreate,
  onBack,
  colorScheme = 'light',
}: AskListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const hero = (
    <View style={styles.heroWrap}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI Q&A"
        title={t('askList.title')}
        subtitle={t('askList.heroSubtitle')}
        metric={{ value: String(items.length), label: t('askList.heroCountLabel') }}
        icon={<MessagesSquare size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
        testID="ask-hero"
      />
    </View>
  )

  if (loading && items.length === 0) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }
  if (error && items.length === 0) {
    return (
      <PageShell
        style={styles.container}
        header={
          <PageShell.Header inset={0}>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{t('askList.title')}</Text>
          </PageShell.Header>
        }
      >
        {hero}
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('askList.title')}</Text>
          <HeaderIconButton
            icon={Plus}
            onPress={onCreate}
            accessibilityLabel={t('common.add')}
            colorScheme={colorScheme}
          />
        </PageShell.Header>
      }
    >
      {hero}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={<EmptyState title={t('askList.empty')} colorScheme={colorScheme} />}
        renderItem={({ item }) => (
          <PressableCard
            onPress={() => onPressItem(item.id)}
            style={styles.card}
            colorScheme={colorScheme}
            testID={`ask-card-${item.id}`}
          >
            <View style={styles.cardIcon}>
              <MessagesSquare size={ICON_SIZES.md} color={tk.brandAccent.deep} />
            </View>
            <View style={styles.cardMain}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <View style={styles.row}>
                <Text style={styles.author}>{item.author}</Text>
                <Text style={styles.meta}>
                  {t('askList.answers', { count: item.answerCount })} ·{' '}
                  {t('askList.views', { count: item.views })}
                </Text>
              </View>
            </View>
          </PressableCard>
        )}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    action: {
      fontSize: rnType.display.size,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    card: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacingFor.cardGap,
    },
    cardIcon: {
      width: rnControlHeight.medium,
      height: rnControlHeight.medium,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.divider,
      backgroundColor: tk.surface.muted,
    },
    cardMain: { flex: 1, minWidth: 0 },
    heroWrap: { marginBottom: rnSpacing.sm },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: rnSpacing.sm },
    author: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
