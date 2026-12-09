// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import type { TFunction } from '../../types'
import { GlassPage } from '../../components/GlassPage'

/** 请假记录行(与 web attendance 页 LeaveRequest 同一数据面) */
export interface EduLeaveItem {
  id: string
  studentName: string
  className?: string | null
  leaveType?: string | null
  startDate?: string | null
  endDate?: string | null
  reason?: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | string
}

export interface EduLeaveScreenProps {
  t: TFunction
  items: EduLeaveItem[]
  loading: boolean
  error: string
  filter: 'pending' | 'all'
  onFilterChange: (filter: 'pending' | 'all') => void
  onApprove: (id: string, status: 'approved' | 'rejected') => void
  onDelete: (id: string) => void
  onBack: () => void
  onRetry?: () => void
  /** 空态「问 AI」标签，缺省用共享层默认文案 */
  askAiLabel?: string
  /** 宿主屏自带的 AI 出口动作（RN 包装屏直接跳 Chat）；不传则走全局桥 */
  onAskAi?: () => void
  colorScheme?: 'light' | 'dark'
}

/** 教师请假审批共享屏 —— 对齐 web attendance「请假」Tab:筛选/通过/驳回/删除 */
export function EduLeaveScreen({
  t,
  items,
  loading,
  error,
  filter,
  onFilterChange,
  onApprove,
  onDelete,
  onBack,
  onRetry,
  askAiLabel,
  onAskAi,
  colorScheme = 'light',
}: EduLeaveScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <GlassPage
      style={styles.container}
      title={t('eduAttendance.leaveTitle') || '请假审批'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.filterRow}>
        {(['pending', 'all'] as const).map((key) => (
          <TouchableOpacity
            activeOpacity={0.6}
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === key }}
            style={[styles.filterChip, filter === key ? styles.filterChipActive : null]}
            onPress={() => onFilterChange(key)}
          >
            <Text style={[styles.filterText, filter === key ? styles.filterTextActive : null]}>
              {key === 'pending'
                ? t('eduAttendance.leavePending') || '待审批'
                : t('eduAttendance.leaveAll') || '全部'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? (
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : items.length === 0 ? (
        <>
          <Text style={styles.empty}>{t('eduAttendance.leaveEmpty') || '暂无请假记录'}</Text>
          <InlineAiAsk
            prompt="还没有请假记录,帮我看看怎么发起请假申请、需要哪些材料"
            label={askAiLabel}
            onPress={onAskAi}
            colorScheme={colorScheme}
          />
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          {items.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.studentName}
                </Text>
                <Text style={styles.status}>{item.status}</Text>
              </View>
              {item.className ? <Text style={styles.meta}>{item.className}</Text> : null}
              <Text style={styles.meta}>
                {t('eduAttendance.leavePeriod') || '时间'}: {item.startDate || '-'} ~{' '}
                {item.endDate || '-'}
              </Text>
              {item.reason ? (
                <Text style={styles.reason} numberOfLines={3}>
                  {t('eduAttendance.leaveReason') || '事由'}: {item.reason}
                </Text>
              ) : null}
              <View style={styles.actions}>
                {item.status === 'pending' ? (
                  <>
                    <TouchableOpacity
                      activeOpacity={0.6}
                      accessibilityRole="button"
                      style={styles.approveBtn}
                      onPress={() => onApprove(item.id, 'approved')}
                    >
                      <Text style={styles.approveText}>
                        {t('eduAttendance.leaveApprove') || '通过'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.6}
                      accessibilityRole="button"
                      style={styles.rejectBtn}
                      onPress={() => onApprove(item.id, 'rejected')}
                    >
                      <Text style={styles.rejectText}>
                        {t('eduAttendance.leaveReject') || '驳回'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                <TouchableOpacity
                  activeOpacity={0.6}
                  accessibilityRole="button"
                  style={styles.deleteBtn}
                  onPress={() => onDelete(item.id)}
                >
                  <Text style={styles.deleteText}>{t('eduAttendance.leaveDelete') || '删除'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    filterRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.md,
    },
    filterChip: {
      height: rnControlHeight.compact,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChipActive: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.brand.cta,
      color: tk.brand.ctaForeground,
    },
    filterText: { fontSize: rnType.body.size, color: tk.text.secondary },
    filterTextActive: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
    empty: {
      paddingVertical: rnSpacing['3xl'],
      textAlign: 'center',
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    body: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.xs,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    name: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    status: { fontSize: rnType.label.size, color: tk.brand.DEFAULT },
    meta: { fontSize: rnType.label.size, color: tk.text.secondary },
    reason: { fontSize: rnType.body.size, color: tk.text.medium, marginTop: rnSpacing.xs },
    actions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.sm },
    approveBtn: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    approveText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    rejectBtn: {
      height: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.medium,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rejectText: { fontSize: rnType.body.size, color: tk.text.primary },
    deleteBtn: {
      height: rnControlHeight.regular,
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.sm,
    },
    deleteText: { fontSize: rnType.body.size, color: tk.danger.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
