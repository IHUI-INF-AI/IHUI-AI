// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import type { FeedbackHistoryScreenProps, FeedbackStatus } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, PressableCard, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Refreshable } from '@ihui/ui-native'
import { MessageSquareHeart } from 'lucide-react-native'
export function FeedbackHistoryScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onPressItem,
  onBack,
  titleText,
  hideHeader = false,
  labels,
  replyLabel,
  emptyText,
  topSlot,
  colorScheme = 'light',
}: FeedbackHistoryScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusColor = (status: FeedbackStatus | string) =>
    status === 'resolved'
      ? tk.success.deepText
      : status === 'pending'
        ? tk.warning.amberText
        : tk.text.secondary

  return (
    <PageShell
      style={styles.container}
      title={titleText ?? t('feedbackHistory.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      hideHeader={hideHeader}
      colorScheme={colorScheme}
    >
      {!hideHeader ? (
        <View style={styles.heroWrap}>
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI FEEDBACK LOG"
            title={titleText ?? t('feedbackHistory.title')}
            subtitle={t('feedbackHistory.heroSubtitle')}
            metric={{ value: String(items.length), label: t('feedbackHistory.heroCountLabel') }}
            icon={<MessageSquareHeart size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
            testID="feedback-history-hero"
          />
        </View>
      ) : null}
      {topSlot ? <View style={styles.topSlot}>{topSlot}</View> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.listBody}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {items.length === 0 ? (
            <EmptyState title={emptyText ?? t('feedbackHistory.empty')} colorScheme={colorScheme} />
          ) : (
            items.map((item) => (
              <PressableCard
                key={item.id}
                style={styles.card}
                onPress={() => onPressItem(item.id)}
                colorScheme={colorScheme}
                testID={`feedback-history-card-${item.id}`}
              >
                <View style={styles.titleRow}>
                  <Text style={styles.cardType}>{labels?.type?.[item.type] ?? item.type}</Text>
                  <Text style={[styles.cardStatus, { color: statusColor(item.status) }]}>
                    {labels?.status?.[item.status] ?? item.status}
                  </Text>
                </View>
                {item.title ? (
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                ) : null}
                <Text style={styles.cardContent} numberOfLines={2}>
                  {item.content}
                </Text>
                {item.reply ? (
                  <Text style={styles.cardReply} numberOfLines={3}>
                    {replyLabel
                      ? replyLabel.includes('{reply}')
                        ? replyLabel.replace('{reply}', item.reply)
                        : `${replyLabel} ${item.reply}`
                      : item.reply}
                  </Text>
                ) : null}
                <Text style={styles.cardTime}>
                  {t('feedbackHistory.createdAt')}: {item.createdAt}
                </Text>
              </PressableCard>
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
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    topSlot: { paddingTop: rnSpacing.sm },
    heroWrap: { marginBottom: rnSpacing.sm },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacing.md,
    },
    titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardType: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    cardStatus: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    cardTitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardContent: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardReply: {
      marginTop: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadiusFor.tiny,
      backgroundColor: tk.surface.muted,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    cardTime: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
