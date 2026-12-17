// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import {
  badgeBox,
  buttonAppearance,
  buttonForeground,
  Button,
  cardSurface,
  Tappable,
  Refreshable,
  badgeTextStyle,
} from '@ihui/ui-native'
import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { Calendar, Users } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ActivityItem, ActivityScreenProps } from '../../types'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 活动屏/Props 类型 re-export(单一来源 @ihui/types) */
export type { ActivityItem, ActivityScreenProps }

const ACTIVITY_STATUS_KEYS: Record<ActivityItem['status'], string> = {
  upcoming: 'activity.status_upcoming',
  ongoing: 'activity.status_ongoing',
  ended: 'activity.status_ended',
}

function statusTone(
  status: ActivityItem['status'],
  tk: AppThemeTokens,
): { bg: string; fg: string } {
  if (status === 'ongoing') return { bg: tk.brand.cta, fg: tk.brand.ctaForeground }
  if (status === 'upcoming') return { bg: tk.warning.amberLight, fg: tk.warning.amberText }
  return { bg: tk.surface.muted, fg: tk.text.secondary }
}

/**
 * 活动屏共享组件 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题)+ 错误提示(可选)+ loading 态
 * + 活动卡片列表(标题 + 状态徽章 + 描述[2行] + 开始/结束时间 + 参与人数 + 立即参与按钮)
 * + 下拉刷新 + 空态。状态色:ongoing→brand,upcoming→amber,ended→tertiary。
 * 平台特定(导航 / API 调用 / 日期格式化)由 wrapper 通过 props 注入。
 */
export function ActivityScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  onBack,
  onItemPress,
  onJoin,
  joiningId,
  onRetry,
  colorScheme = 'light',
}: ActivityScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      title={t('activity.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('activity.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="activity-hero"
      />
      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<ActivityItem>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              title={t('activity.empty')}
              actionLabel={t('common.retry')}
              onAction={onRefresh}
              colorScheme={colorScheme}
            />
          }
          renderItem={({ item }) => {
            const tone = statusTone(item.status, tk)
            return (
              // 卡片本体与「参与」按钮是并列关系：web 上 accessibilityRole=button 会渲染成真 <button>，
              // 嵌在可点卡片里触发 DOM 嵌套按钮告警；正文可点、按钮独立，层级也符合读屏语义。
              <View style={[styles.card, item.status === 'ongoing' && styles.cardOngoing]}>
                <Tappable
                  accessibilityRole="button"
                  style={styles.cardBody}
                  feedback={Boolean(onItemPress)}
                  onPress={onItemPress ? () => onItemPress(item) : undefined}
                  testID={`activity-card-${item.id}`}
                >
                  <View style={styles.titleRow}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <View
                      style={[styles.badge, { backgroundColor: tone.bg }]}
                      testID={`activity-status-${item.id}`}
                    >
                      <Text style={[styles.badgeText, { color: tone.fg }]}>
                        {t(ACTIVITY_STATUS_KEYS[item.status])}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardDesc}>{item.description}</Text>
                  <View style={styles.metaList}>
                    <View style={styles.metaRow}>
                      <Calendar size={ICON_SIZES.sm} color={tk.text.secondary} />
                      <View style={styles.metaTexts}>
                        <Text style={styles.meta}>
                          {t('activity.startTime')}: {item.startTime}
                        </Text>
                        <Text style={styles.meta}>
                          {t('activity.endTime')}: {item.endTime}
                        </Text>
                      </View>
                    </View>
                    {typeof item.participants === 'number' ? (
                      <View style={styles.metaRow}>
                        <Users size={ICON_SIZES.sm} color={tk.text.secondary} />
                        <View style={styles.metaTexts}>
                          <Text style={styles.meta}>
                            {t('activity.participants')}: {item.participants}
                          </Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                  {/*
                    历史上这里是 Touchable 系容器(`style={styles.joinBtn}`,没有按压反馈属性) —— 没有 onPress。
                    伤害不止"点不动":Pressability 的 onStartShouldSetResponder 返回 !disabled,
                    所以这个内层 Touchable 一定抢走 responder,松手时自己无 onPress、外层卡片的
                    跳转也收不到事件 ⇒ 整块「立即参与」是点击死区。现在有 onJoin 才是按钮,
                    没有就退回静态 View(留在正文可点区里,点击照常落到卡片上)。
                  */}
                  {onJoin ? null : (
                    <View style={styles.footer}>
                      <View style={styles.joinBtn}>
                        <Text style={styles.joinText}>{t('activities.join')}</Text>
                      </View>
                    </View>
                  )}
                </Tappable>
                {onJoin ? (
                  <View style={styles.footer}>
                    <Button
                      variant="tertiary"
                      size="sm"
                      disabled={joiningId === item.id}
                      onPress={() => onJoin(item)}
                      testID={`activity-join-${item.id}`}
                    >
                      {joiningId === item.id
                        ? t('activity.joining')
                        : item.joined
                          ? t('activities.cancelJoin')
                          : t('activities.join')}
                    </Button>
                  </View>
                ) : null}
              </View>
            )
          }}
        />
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
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    center: { alignItems: 'center', paddingVertical: rnSpacing['5xl'] },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    cardBody: { gap: rnSpacing.sm },
    cardOngoing: { borderColor: tk.brandAccent.deep },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    badge: {
      ...badgeBox,
      flexShrink: 0,
    },
    badgeText: {
      ...badgeTextStyle,
    },
    cardDesc: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    metaList: { gap: rnSpacing.xs },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
    },
    metaTexts: { flex: 1, gap: rnSpacing['2xs'] },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    footer: { flexDirection: 'row', justifyContent: 'flex-end' },
    joinBtn: {
      ...buttonAppearance(tk, 'tertiary', 'compact'),
      paddingHorizontal: rnSpacing.md,
    },
    joinBtnBusy: { opacity: 0.5 },
    joinText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'tertiary'),
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
