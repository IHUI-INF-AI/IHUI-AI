// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, RefreshControl, Text, TouchableOpacity, View, StyleSheet } from 'react-native'
import { Check } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CheckInDay, CheckInInfo, CheckInScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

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
    <GlassScreen
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('checkIn.title')}</Text>
          <Text style={styles.subtitle}>{t('checkIn.subtitle')}</Text>
        </GlassHeader>
      }
    >
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {info ? (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statsRow}>
                <View style={styles.statsCol}>
                  <Text style={styles.statsValue}>{info.streak}</Text>
                  <Text style={styles.statsLabel}>{t('checkIn.streak')}</Text>
                </View>
                <View style={styles.statsCol}>
                  <Text style={styles.statsValue}>{info.monthlyDays}</Text>
                  <Text style={styles.statsLabel}>{t('checkIn.monthlyDays')}</Text>
                </View>
                <View style={styles.statsCol}>
                  <Text style={styles.statsValue}>{info.totalDays}</Text>
                  <Text style={styles.statsLabel}>{t('checkIn.totalDays')}</Text>
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.signBtn, info.todaySigned && styles.signBtnDisabled]}
                onPress={onSign}
                disabled={info.todaySigned || signing}
                activeOpacity={0.7}
              >
                <Text style={[styles.signBtnText, info.todaySigned && styles.signBtnTextDisabled]}>
                  {signing
                    ? t('common.loading')
                    : info.todaySigned
                      ? t('checkIn.checkedIn')
                      : `${t('checkIn.checkInBtn')} +${info.todayReward}`}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.calendarTitle}>{t('checkIn.calendar')}</Text>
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
                    <Check size={14} color={tk.surface.light} strokeWidth={3} />
                  ) : (
                    <Text style={styles.calendarMarkReward}>+{day.reward}</Text>
                  )}
                </View>
              ))}
            </View>

            {error ? <Text style={styles.errorInline}>{error}</Text> : null}
          </>
        ) : (
          <EmptyState title={t('checkIn.empty')} colorScheme={colorScheme} />
        )}
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
    title: { fontSize: rnType.display.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    statsCard: {
      marginHorizontal: rnSpacing['sm-loose'],
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.light,
    },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
    statsCol: { flex: 1, alignItems: 'center', minWidth: 72 },
    statsValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    statsLabel: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.brand.DEFAULT },
    signBtn: {
      marginTop: rnSpacing['md-loose'],
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      alignItems: 'center',
      backgroundColor: tk.brand.cta,
    },
    signBtnDisabled: { backgroundColor: tk.surface.muted },
    signBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    signBtnTextDisabled: { color: tk.text.secondary },
    calendarTitle: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    calendarGrid: {
      marginHorizontal: rnSpacing['sm-loose'],
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    calendarCell: {
      width: '13%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.xl,
      borderWidth: 1,
    },
    calendarCellSigned: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.brand.cta,
    },
    calendarCellUnsigned: {
      borderColor: tk.border.light,
      backgroundColor: tk.surface.bg,
    },
    calendarDate: { fontSize: rnType.body.size },
    calendarDateSigned: { color: tk.surface.light },
    calendarDateUnsigned: { color: tk.text.primary },
    calendarMarkReward: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    errorInline: {
      marginTop: rnSpacing.sm,
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
