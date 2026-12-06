// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native'
import { ChevronLeft } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { StudyProgressData, StudyProgressScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'
import { ScreenSkeleton } from '../../components/ScreenStates'

/** 学习进度共享屏 — props 注入式跨端组件 */
export type { StudyProgressData, StudyProgressScreenProps }

export function StudyProgressScreen({
  t,
  progress,
  loading,
  error,
  onBack,
  colorScheme = 'light',
}: StudyProgressScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
  }

  if (error || !progress) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || t('studyProgress.loadFailed')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.btn}
          onPress={onBack}
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={16} color={tk.brand.ctaForeground} />
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <GlassScreen
      header={
        <GlassHeader inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('studyProgress.title')}</Text>
        </GlassHeader>
      }
    >
      <ScrollView style={styles.container}>
        <View style={styles.statGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {progress.completedCourses}/{progress.totalCourses}
            </Text>
            <Text style={styles.statLabel}>{t('studyProgress.courses')}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{progress.totalMinutes}</Text>
            <Text style={styles.statLabel}>{t('studyProgress.totalMinutes')}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{progress.weekMinutes ?? 0}</Text>
            <Text style={styles.statLabel}>{t('eduProgressPage.weeklyHours')}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{progress.streakDays}</Text>
            <Text style={styles.statLabel}>{t('studyProgress.streak')}</Text>
          </View>
        </View>
        <Text style={styles.sectionTitle}>{t('studyProgress.courseProgress')}</Text>
        {progress.courses.length === 0 ? (
          <Text style={styles.muted}>{t('eduProgressPage.noData')}</Text>
        ) : (
          progress.courses.map((c) => (
            <View key={c.id} style={styles.card}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {c.title}
              </Text>
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${c.progress}%` }]} />
              </View>
              <Text style={styles.meta}>{c.progress}%</Text>
            </View>
          ))
        )}
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.bg,
      padding: rnSpacing.lg,
    },
    muted: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    error: {
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
      marginBottom: rnSpacing.sm,
      textAlign: 'center',
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    statGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      // 2026-11-25(C9):卡片间距统一 cardGap 12(rnSpacing.md),原 8 与其它统计栅格不同档
      gap: rnSpacing.md,
      marginBottom: rnSpacing.lg,
    },
    statCard: {
      flex: 1,
      minWidth: '45%',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      alignItems: 'center',
    },
    statValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    statLabel: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.secondary },
    sectionTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      marginBottom: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    bar: {
      height: 6,
      backgroundColor: tk.surface.card,
      borderRadius: rnRadius.xl,
      marginTop: rnSpacing.sm,
      overflow: 'hidden',
    },
    barFill: { height: 6, backgroundColor: tk.success.DEFAULT, borderRadius: rnRadius.xl },
    meta: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    btn: {
      marginTop: rnSpacing.md,
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
