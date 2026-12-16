// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { ChevronLeft, Play } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { LivePlaybackScreenItem, LivePlaybackScreenProps } from '../../types'

import {
  ICON_SIZES,
  GLYPH_BOX_SIZES,
  rnCssLight,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { badgeBox, AppModal, Button, Tappable, Refreshable } from '@ihui/ui-native'
/** 直播回放共享屏 — props 注入式跨端组件(纯 UI,API/Modal 状态由 wrapper 注入) */
export type { LivePlaybackScreenItem, LivePlaybackScreenProps }

export function LivePlaybackScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  activeItem,
  userName,
  onRefresh,
  onPressItem,
  onClosePlayer,
  onBack,
  onRetry,
  colorScheme = 'light',
}: LivePlaybackScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading && items.length === 0) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }
  if (error && items.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={onRetry}
        retryLabel={t('livePlayback.retry') || undefined}
        colorScheme={colorScheme}
      />
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('livePlayback.title')}</Text>
          <Text style={styles.subtitle}>{t('livePlayback.subtitle')}</Text>
          {userName ? <Text style={styles.userText}>{userName}</Text> : null}
        </PageShell.Header>
      }
    >
      <FlatList<LivePlaybackScreenItem>
        style={styles.list}
        data={items}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <EmptyState title={t('livePlayback.empty')} colorScheme={colorScheme} />
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <View style={styles.badgeEnded}>
                <Text style={styles.badgeText}>{t('livePlayback.ended')}</Text>
              </View>
            </View>
            {item.lecturerName ? (
              <Text style={styles.cardMeta}>
                {t('livePlayback.lecturer')}:{item.lecturerName}
              </Text>
            ) : null}
            <Text style={styles.cardMeta}>
              {t('livePlayback.startAt')}:{item.startTimeText || '—'}
            </Text>
            <View style={styles.cardMetaRow}>
              <Text style={styles.cardMetaText}>
                {t('livePlayback.duration')}:{item.durationText}
              </Text>
              <Text style={styles.cardMetaText}>
                {t('livePlayback.viewerCount', { count: item.viewCount })}
              </Text>
            </View>
            <View style={styles.cardFooter}>
              <Button
                variant="default"
                style={[styles.playBtn, !item.playUrl && styles.playBtnDisabled]}
                onPress={() => onPressItem(item)}
                disabled={!item.playUrl}
              >
                <Text style={styles.playBtnText}>
                  {item.playUrl ? t('livePlayback.play') : t('livePlayback.noReplay')}
                </Text>
              </Button>
            </View>
          </View>
        )}
      />

      <AppModal visible={!!activeItem} variant="slide" onRequestClose={onClosePlayer}>
        <View
          style={styles.modalOverlay}
          accessibilityViewIsModal
          onAccessibilityEscape={onClosePlayer}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{activeItem?.title}</Text>
            <View style={styles.playerArea}>
              <Play size={36} color={rnCssLight.white95} />
              <Text style={styles.playerHint}>{t('livePlayback.replayTitle')}</Text>
              {activeItem?.playUrl ? (
                <Text style={styles.playerUrl} numberOfLines={1}>
                  {activeItem.playUrl}
                </Text>
              ) : null}
            </View>
            <Tappable
              accessibilityRole="button"
              style={styles.closeBtn}
              onPress={onClosePlayer}
              accessibilityLabel={t('common.back')}
            >
              <ChevronLeft size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
            </Tappable>
          </View>
        </View>
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    userText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    list: { flex: 1 },
    card: {
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      // 卡片无选中态切换、底色已分区,无需 1px 透明描边占位。
      marginBottom: rnSpacing['sm-loose'],
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    badgeEnded: {
      ...badgeBox,
      backgroundColor: tk.surface.card,
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardMetaRow: { flexDirection: 'row', gap: rnSpacing.md, marginTop: rnSpacing.sm },
    cardMetaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: rnSpacing['sm-loose'],
    },
    playBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    playBtnDisabled: { backgroundColor: tk.surface.muted },
    playBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: tk.overlay.modal,
      justifyContent: 'center',
      alignItems: 'center',
      padding: rnSpacing.lg,
    },
    modalContent: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius['2xl'],
      padding: rnSpacing.lg,
    },
    modalTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    playerArea: {
      aspectRatio: 16 / 9,
      backgroundColor: tk.gray.black,
      borderRadius: rnRadiusFor.panel,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playerIcon: { fontSize: GLYPH_BOX_SIZES.lg, color: rnCssLight.white95 },
    playerHint: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.surface.onBrand,
    },
    playerUrl: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      color: tk.surface.onBrand,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    closeBtn: {
      marginTop: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
