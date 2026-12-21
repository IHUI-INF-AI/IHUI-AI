// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { Check, Flame } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CheckInDay, CheckInInfo, CheckInScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { BrandHero } from '../../components/BrandHero'
import { PageShell } from '../../components/PageShell'
import { SectionHeader } from '../../components/SectionHeader'

import { cardSurface, Button, buttonForeground, Refreshable } from '@ihui/ui-native'
import { CheckInCycleStrip } from './CheckInCycleStrip'
/** 签到/Props 类型 re-export(单一来源 @ihui/types) */
export type { CheckInDay, CheckInInfo, CheckInScreenProps }

/**
 * 签到共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 三列统计卡(连续/本月/累计)+ 签到按钮 + 日历网格。
 * 签到按钮:todaySigned 灰色禁用,否则品牌色显示"签到 +今日积分";signing 时显示 loading 文案。
 * 日历项:已签到品牌色背景 + Check 图标,未签到卡片背景 + reward。
 * 平台特定(导航 / API 调用 / Alert 成功失败提示)由 wrapper 通过 props 注入。
 */
export function CheckInScreen({
  t,
  info,
  loading,
  refreshing,
  signing,
  error,
  onSign,
  onRefresh,
  onBack,
  onRetry,
  colorScheme = 'light',
}: CheckInScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const masterGold = tk.vip.goldText

  if (loading) {
    return <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
  }

  if (error && !info) {
    return (
      <ErrorState
        message={error}
        onRetry={onRetry}
        retryLabel={t('checkIn.retry')}
        colorScheme={colorScheme}
      />
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('checkIn.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {info ? (
          <>
            {/* 2026-12-17 品牌化:连续签到作为 BrandHero 唯一主指标,月度/累计退居次级指标条;
                签到按钮与日历区段继续沿用页面唯一主操作与强调区段头。 */}
            <BrandHero
              eyebrow="IHUI CHECK-IN"
              title={t('checkIn.title')}
              subtitle={t('checkIn.subtitle')}
              metric={{ value: String(info.streak), label: t('checkIn.streak') }}
              icon={<Flame size={ICON_SIZES['2xl']} color={masterGold} />}
              colorScheme={colorScheme}
              testID="checkin-hero"
            />

            <View style={styles.secondaryRow}>
              <View style={styles.secondaryCard}>
                <Text style={styles.secondaryValue}>{info.monthlyDays}</Text>
                <Text style={styles.secondaryLabel}>{t('checkIn.monthlyDays')}</Text>
              </View>
              <View style={styles.secondaryCard}>
                <Text style={styles.secondaryValue}>{info.totalDays}</Text>
                <Text style={styles.secondaryLabel}>{t('checkIn.totalDays')}</Text>
              </View>
            </View>

            <View style={styles.signCard}>
              <Button
                variant="default"
                style={styles.signBtn}
                onPress={onSign}
                disabled={info.todaySigned || signing}
                testID="checkin-submit"
              >
                <Text style={[styles.signBtnText, info.todaySigned && styles.signBtnTextDisabled]}>
                  {signing
                    ? t('common.loading')
                    : info.todaySigned
                      ? t('checkIn.checkedIn')
                      : `${t('checkIn.checkInBtn')} +${info.todayReward}`}
                </Text>
              </Button>
              <CheckInCycleStrip
                rewards={info.cycleRewards ?? []}
                currentDay={info.cycleDay ?? 1}
                signedIn={info.todaySigned}
                colorScheme={colorScheme}
                testID="checkin-cycle"
              />
            </View>

            <SectionHeader
              accent
              title={t('checkIn.calendar')}
              colorScheme={colorScheme}
              style={styles.calendarTitle}
            />
            <View style={styles.calendarGrid}>
              {info.calendar.map((day) => (
                <View
                  key={day.date}
                  style={[
                    styles.calendarCell,
                    day.signed ? styles.calendarCellSigned : styles.calendarCellUnsigned,
                  ]}
                >
                  <Text
                    style={[
                      styles.calendarDate,
                      day.signed ? styles.calendarDateSigned : styles.calendarDateUnsigned,
                    ]}
                  >
                    {day.date.slice(-2)}
                  </Text>
                  {day.signed ? (
                    <Check size={ICON_SIZES.sm} color={tk.surface.light} strokeWidth={3} />
                  ) : (
                    <Text style={styles.calendarMarkReward}>+{day.reward}</Text>
                  )}
                </View>
              ))}
            </View>

            <ErrorToast message={error} />
          </>
        ) : (
          <EmptyState title={t('checkIn.empty')} colorScheme={colorScheme} />
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: { flex: 1 },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing['sm-loose'],
    },
    secondaryRow: { flexDirection: 'row', gap: rnSpacing.md },
    secondaryCard: {
      ...cardSurface(tk),
      flex: 1,
      minWidth: 0,
      padding: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    secondaryValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      fontVariant: ['tabular-nums'],
      color: tk.text.primary,
    },
    secondaryLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    signCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    signBtn: {},
        signBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    signBtnTextDisabled: { color: tk.text.secondary },
    calendarTitle: { marginTop: rnSpacing.xs },
    calendarGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    calendarCell: {
      width: '13%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
    },
    calendarCellSigned: {
      borderColor: tk.line.selected,
      backgroundColor: tk.brand.cta,
    },
    calendarCellUnsigned: {
      borderColor: tk.line.container,
      backgroundColor: tk.surface.muted,
    },
    calendarDate: { fontSize: rnType.body.size },
    calendarDateSigned: { color: tk.surface.light },
    calendarDateUnsigned: { color: tk.text.primary },
    calendarMarkReward: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
