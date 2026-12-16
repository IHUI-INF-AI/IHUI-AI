// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { InviteInfo, InviteRecordItem, InviteScreenProps } from '@ihui/types'

import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { Gift } from 'lucide-react-native'

import { cardSurface, Button, buttonForeground, Refreshable } from '@ihui/ui-native'
/** 邀请记录/Props 类型 re-export(单一来源 @ihui/types) */
export type { InviteInfo, InviteRecordItem, InviteScreenProps }

/**
 * 邀请记录共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ loading 态(loading && !info)
 * + FlatList<InviteRecordItem>(ListHeaderComponent: info card[邀请码 + 统计 + 分享按钮]
 * + sectionTitle)+ 邀请记录卡片(nickname + reward + invitedAt)+ 下拉刷新 + 空态。
 * 平台特定(导航 / API 调用 / 分享)由 wrapper 通过 props 注入。
 */
export function InviteScreen({
  t,
  info,
  records,
  loading,
  refreshing,
  error,
  onRefresh,
  onShare,
  onBack,
  colorScheme = 'light',
}: InviteScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('invite.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.heroWrap}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI INVITE"
          title={t('invite.title')}
          subtitle={t('invite.heroSubtitle')}
          metric={{
            value: String(info?.totalInvited ?? records.length),
            label: t('invite.heroCountLabel'),
          }}
          icon={<Gift size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          testID="invite-hero"
        />
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {loading && !info ? (
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<InviteRecordItem>
          data={records}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            info ? (
              <View>
                <View style={styles.infoCard}>
                  <View style={styles.codeRow}>
                    <Text style={styles.codeLabel}>{t('invite.inviteCode')}</Text>
                    <Text style={styles.codeValue}>{info.inviteCode?.trim() || '—'}</Text>
                  </View>
                  <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{info.totalInvited}</Text>
                      <Text style={styles.statLabel}>{t('invite.totalInvited')}</Text>
                    </View>
                    <View style={styles.statItem}>
                      <Text style={styles.statValue}>{info.totalReward}</Text>
                      <Text style={styles.statLabel}>{t('invite.totalReward')}</Text>
                    </View>
                  </View>
                  <Button
                    variant="default"
                    onPress={onShare}
                    style={styles.shareBtn}
                    hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                  >
                    <Text style={styles.shareBtnText}>{t('invite.share')}</Text>
                  </Button>
                </View>
                <Text style={styles.sectionTitle}>{t('invite.sectionTitle')}</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={<EmptyState title={t('invite.empty')} colorScheme={colorScheme} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`invite-card-${item.id}`}>
              <View style={styles.titleRow}>
                <Text style={styles.cardName} numberOfLines={1}>
                  {item.nickname}
                </Text>
                {/* status 后端不下发 ⇒ 缺失时不渲染徽章 */}
                {item.status ? (
                  <Text
                    style={[
                      styles.cardStatus,
                      item.status === 'completed' ? styles.statusDone : styles.statusPending,
                    ]}
                  >
                    {item.status === 'completed'
                      ? t('invite.statusCompleted')
                      : t('invite.statusPending')}
                  </Text>
                ) : null}
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.cardTime}>{item.invitedAt}</Text>
                {/* reward 后端不下发 ⇒ 缺失时不渲染,不以 +0 顶位 */}
                {item.reward !== null && item.reward !== undefined ? (
                  <Text style={styles.cardReward}>+{item.reward}</Text>
                ) : null}
              </View>
            </View>
          )}
        />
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
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    heroWrap: { marginBottom: rnSpacing.sm },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    infoCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
    },
    codeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    codeLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    codeValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: rnSpacing.md,
    },
    statItem: { flex: 1, alignItems: 'center', minWidth: 96 },
    statValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    statLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    shareBtn: {
      marginTop: rnSpacing.md,
    },
    shareBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    sectionTitle: {
      marginTop: rnSpacing.lg,
      marginBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardName: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    cardStatus: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statusDone: { color: tk.success.deepText },
    statusPending: { color: tk.warning.amberText },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    cardTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardReward: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
