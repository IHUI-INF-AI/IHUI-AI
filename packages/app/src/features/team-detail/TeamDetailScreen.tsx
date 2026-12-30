// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TeamDetailScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { cardSurface, Avatar, Button } from '@ihui/ui-native'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'

/** TeamDetailScreen props re-export(单一来源 @ihui/types) */

/** 团队详情统计卡:金额卡走统一金额动效,数量卡保持静态数字。 */
type TeamDetailStat =
  | { kind: 'money'; label: string; value: number }
  | { kind: 'count'; label: string; value: string }

/**
 * 团队成员详情共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染成员信息卡片 + 贡献统计 + 操作按钮。
 * 平台特定(导航/拨号/跳转)由 wrapper 通过 props 注入。
 * 2026-08-21:支持 loading/error 态(member 为 null 时按加载/失败分支渲染)。
 */
export function TeamDetailScreen({
  t,
  onBack,
  member,
  loading = false,
  error = '',
  onRetry,
  onContact,
  onViewOrders,
  colorScheme = 'light',
}: TeamDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 统计卡(空态时不渲染;hooks 必须在所有分支相同顺序调用,故放条件 return 之前,
  // 内部用可选链避免访问空对象)
  const stats = useMemo<TeamDetailStat[]>(
    () =>
      member
        ? [
            {
              kind: 'money',
              label: t('teamDetail.transactionVolume'),
              value: member.transactionVolume,
            },
            {
              kind: 'money',
              label: t('teamDetail.commission'),
              value: member.commission,
            },
            { kind: 'count', label: t('teamDetail.orderNum'), value: String(member.orderNum) },
          ]
        : [],
    [member, t],
  )

  // 加载中/失败/空态(不渲染 member 卡片,避免访问空对象字段)
  if (!member) {
    return (
      <PageShell
        style={styles.root}
        title={t('teamDetail.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {loading ? (
          <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <EmptyState
            title={t('teamDetail.empty')}
            actionLabel={t('common.retry')}
            onAction={onRetry}
            colorScheme={colorScheme}
          />
        )}
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.root}
      title={t('teamDetail.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.memberCard}>
          <Avatar
            size={'lg'}
            name={member.nickname}
            backgroundColor={tk.brand.cta}
            textColor={tk.brand.ctaForeground}
          />
          <View style={styles.memberMeta}>
            <Text style={styles.nickname}>{member.nickname}</Text>
            <Text style={styles.metaText}>
              {t('teamDetail.phone')}:{member.phone}
            </Text>
            <Text style={styles.metaText}>
              {t('teamDetail.joinedAt')}:{member.joinedAt}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          {stats.map((s) => (
            <View key={s.label} style={styles.statItem}>
              {s.kind === 'money' ? (
                <MoneyNumberText
                  value={s.value}
                  format={moneyNumberFormatMoney}
                  formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                  textStyle={styles.statValue}
                  lineHeight={rnType.subtitle.lineHeight}
                  baseColor={tk.brand.DEFAULT}
                  tone="money"
                />
              ) : (
                <Text style={styles.statValue}>{s.value}</Text>
              )}
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actionRow}>
          <Button
            variant="default"
            size="lg"
            style={styles.actionSlot}
            onPress={onContact}
            accessibilityLabel={t('teamDetail.contact')}
          >
            {t('teamDetail.contact')}
          </Button>
          <Button
            variant="outline"
            size="lg"
            style={styles.actionSlot}
            onPress={onViewOrders}
            accessibilityLabel={t('teamDetail.viewOrders')}
          >
            {t('teamDetail.viewOrders')}
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: { flex: 1 },
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    memberCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing['md-loose'],
      gap: rnSpacing.md,
    },
    memberMeta: { flex: 1, gap: rnSpacing.xs },
    nickname: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    statsRow: {
      flexDirection: 'row',
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.panel,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    statItem: { flex: 1, alignItems: 'center', gap: rnSpacing.xs },
    statValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    statLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    actionRow: { flexDirection: 'row', gap: rnSpacing.md },
    actionSlot: { flex: 1 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
