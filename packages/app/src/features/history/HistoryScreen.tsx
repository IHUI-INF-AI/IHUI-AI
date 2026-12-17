// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { History, Trash2 } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { HistoryItem, HistoryScreenProps, HistoryTargetType } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { AppImage, Tappable, Refreshable } from '@ihui/ui-native'
/**
 * 浏览历史共享屏 — props 注入式跨端组件
 *
 * 平台无关:只负责渲染列表 UI + 下拉刷新 + 历史卡片渲染。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */

export type { HistoryItem, HistoryScreenProps, HistoryTargetType }

export function HistoryScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  colorScheme = 'light',
  onClear,
  clearing = false,
  subtitle,
  onDeleteItem,
  deletingId,
  emptyTitle,
  askAiLabel,
  onAskAi,
}: HistoryScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const typeLabel = (targetType: HistoryTargetType) => {
    switch (targetType) {
      case 'course':
        return t('history.type.course')
      case 'article':
        return t('history.type.article')
      case 'post':
        return t('history.type.post')
      case 'note':
        return t('history.type.note')
      case 'live':
        return t('history.type.live')
      case 'search':
        return t('history.type.search')
      case 'image':
        return t('history.type.image')
      case 'version':
        return t('history.type.version')
      default:
        return t('history.type.course')
    }
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('history.title')}</Text>
          {onClear ? (
            <Tappable
              accessibilityRole="button"
              accessibilityState={{ disabled: clearing }}
              disabled={clearing}
              onPress={onClear}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={[styles.clearText, clearing && styles.clearTextDisabled]}>
                {t('history.clear')}
              </Text>
            </Tappable>
          ) : null}
          <Tappable
            accessibilityRole="button"
            onPress={onRefresh}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.refreshText}>{t('history.refresh')}</Text>
          </Tappable>
        </PageShell.Header>
      }
    >
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.heroWrap}>
            <BrandHero
              colorScheme={colorScheme}
              eyebrow="IHUI HISTORY"
              title={t('history.title')}
              subtitle={t('history.heroSubtitle')}
              metric={{ value: String(items.length), label: t('history.heroCountLabel') }}
              icon={<History size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
              testID="history-hero"
            />
          </View>
          {items.length === 0 ? (
            <EmptyState
              icon={<History size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={emptyTitle ?? t('history.empty')}
              askAiLabel={askAiLabel}
              onAskAi={onAskAi}
              colorScheme={colorScheme}
            />
          ) : (
            items.map((item: HistoryItem) => (
              <View key={item.id} style={styles.cardRow}>
                <PressableCard
                  style={styles.card}
                  onPress={() => onPressItem(item)}
                  colorScheme={colorScheme}
                  testID={`history-card-${item.id}`}
                >
                  {item.thumbnail ? (
                    <AppImage
                      source={{ uri: item.thumbnail }}
                      style={styles.cardThumb}
                      resizeMode="cover"
                    />
                  ) : null}
                  <View style={styles.cardMain}>
                    <View style={styles.cardHead}>
                      <Text style={styles.cardType}>{typeLabel(item.targetType)}</Text>
                      <Text style={styles.cardTime}>{item.visitedAt}</Text>
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    {item.meta ? <Text style={styles.cardMeta}>{item.meta}</Text> : null}
                  </View>
                </PressableCard>
                {onDeleteItem ? (
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel={t('history.delete')}
                    accessibilityState={{ disabled: deletingId === item.id }}
                    disabled={deletingId === item.id}
                    onPress={() => onDeleteItem(item)}
                    style={styles.deleteBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    testID={`history-delete-${item.id}`}
                  >
                    <Trash2
                      size={ICON_SIZES.md}
                      color={deletingId === item.id ? tk.text.medium : tk.danger.deepText}
                    />
                  </Tappable>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    refreshText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    clearText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    clearTextDisabled: { opacity: 0.45 },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    heroWrap: { marginBottom: rnSpacing.md },
    subtitle: {
      paddingBottom: rnSpacing.xs,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    cardRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    cardMain: { flex: 1 },
    cardThumb: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.popover,
      marginRight: rnSpacing.sm,
      backgroundColor: tk.surface.muted,
    },
    cardMeta: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    deleteBtn: { padding: rnSpacing.xs },
    card: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.subtle,
      marginBottom: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: rnSpacing.sm,
    },
    cardType: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    cardTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      textAlign: 'right',
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
