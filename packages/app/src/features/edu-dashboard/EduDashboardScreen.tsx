// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { useMemo } from 'react'
import { TouchableOpacity, FlatList, StyleSheet, Text, View } from 'react-native'

import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { GlassPage } from '../../components/GlassPage'

/**
 * 教育看板共享屏(2026-10-29 立)。
 * 契约照 web 现读(`apps/web/app/(main)/edu/dashboard/page.tsx`):单端点 `GET /api/edu/dashboard`,
 * 回 { studyHours, totalCourses, completedCourses, inProgressCourses, avgProgress, totalExams,
 *      passedExams, totalCerts, recentCourses[{id,title,cover?,progress,lastLearnAt?}] }。
 */
export interface EduRecentCourse {
  id: string
  title: string
  progress: number
  lastLearnAt: string
}

/** ISO 时间 → 本地短日期(YYYY-MM-DD HH:mm),异常值原样返回,不再把 2026-11-29T05:34:43.916Z 直接甩给用户。 */
export function formatLearnAt(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export interface EduDashboardData {
  studyHours: number
  totalCourses: number
  completedCourses: number
  inProgressCourses: number
  avgProgress: number
  totalExams: number
  passedExams: number
  totalCerts: number
  recentCourses: EduRecentCourse[]
}

export interface EduDashboardScreenProps {
  t: (key: string, vars?: Record<string, string | number>) => string
  data: EduDashboardData | null
  loading: boolean
  error: string
  onRetry: () => void
  onBack: () => void
  /**
   * 课程下钻 / 「查看全部」两个可选槽(2026-12-08 补回):web 承载页 2026-12-07 收编时就在传,
   * 屏侧缺声明直接 TS2322。两者缺省即保持原只读列表(移动端就是这种用法),不影响既有渲染。
   */
  onPressCourse?: (courseId: string) => void
  onPressViewAll?: () => void
  /** 「查看全部」按钮文案(承载器注入,避免屏内硬取一套词包) */
  viewAllLabel?: string
  colorScheme?: 'light' | 'dark'
}

export function EduDashboardScreen({
  t,
  data,
  loading,
  error,
  onRetry,
  onBack,
  onPressCourse,
  onPressViewAll,
  viewAllLabel,
  colorScheme = 'light',
}: EduDashboardScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) return <ScreenSkeleton colorScheme={colorScheme} />
  if (error) return <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />

  const d = data
  const cards: Array<{ key: string; label: string; value: string }> = d
    ? [
        { key: 'studyHours', label: t('eduDashboard.studyHours'), value: String(d.studyHours) },
        {
          key: 'totalCourses',
          label: t('eduDashboard.totalCourses'),
          value: String(d.totalCourses),
        },
        {
          key: 'completedCourses',
          label: t('eduDashboard.completedCourses'),
          value: String(d.completedCourses),
        },
        {
          key: 'inProgressCourses',
          label: t('eduDashboard.inProgressCourses'),
          value: String(d.inProgressCourses),
        },
        {
          key: 'avgProgress',
          label: t('eduDashboard.avgProgress'),
          value: `${Math.round(d.avgProgress)}%`,
        },
        { key: 'totalExams', label: t('eduDashboard.totalExams'), value: String(d.totalExams) },
        { key: 'passedExams', label: t('eduDashboard.passedExams'), value: String(d.passedExams) },
        { key: 'totalCerts', label: t('eduDashboard.totalCerts'), value: String(d.totalCerts) },
      ]
    : []

  return (
    <GlassPage
      style={styles.container}
      title={t('eduDashboard.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <FlatList
        data={d?.recentCourses ?? []}
        keyExtractor={(it) => it.id}
        contentContainerStyle={styles.body}
        ListHeaderComponent={
          <View style={styles.grid}>
            {cards.map((c) => (
              <View key={c.key} style={styles.card}>
                <Text style={styles.cardValue} numberOfLines={1}>
                  {c.value}
                </Text>
                <Text style={styles.cardLabel}>{c.label}</Text>
              </View>
            ))}
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>{t('eduDashboard.recentCourses')}</Text>
              {onPressViewAll ? (
                <TouchableOpacity
                  onPress={onPressViewAll}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={viewAllLabel ?? t('eduDashboard.recentCourses')}
                >
                  <Text style={styles.sectionLink}>{viewAllLabel ?? t('common.more')}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState title={t('eduDashboard.noCourses')} colorScheme={colorScheme} />
        }
        renderItem={({ item }) => {
          const body = (
            <>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.rowMeta}>
                {t('eduDashboard.progress')} {Math.round(item.progress)}%
                {item.lastLearnAt ? ` · ${formatLearnAt(item.lastLearnAt)}` : ''}
              </Text>
            </>
          )
          // 有下钻槽才把行做成可点;没传就仍是纯展示行(移动端旧用法一字不变)。
          return onPressCourse ? (
            <TouchableOpacity
              style={styles.row}
              onPress={() => onPressCourse(item.id)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={item.title}
            >
              {body}
            </TouchableOpacity>
          ) : (
            <View style={styles.row}>{body}</View>
          )
        }}
      />
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: { padding: rnSpacing.md, gap: rnSpacing.sm },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm, marginBottom: rnSpacing.sm },
    card: {
      flexBasis: '31%',
      flexGrow: 1,
      borderWidth: 1,
      borderColor: 'transparent',
      borderRadius: rnRadius.lg,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    cardValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardLabel: { fontSize: rnType.caption.size, color: tk.text.medium },
    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    viewAll: { fontSize: rnType.caption.size, color: tk.text.secondary },
    sectionTitle: {
      width: '100%',
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // 标题行 +「查看全部」:标题仍占满宽,链接靠右不挤标题(标题用 flex 收口)。
    sectionRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    sectionLink: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.cta,
    },
    row: {
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.lg,
      // 2026-11-28:补卡片底色(有描边无填充,页面灰底透出、卡片感残缺;同族 EduGradeTrend 卡均带 surface.card)
      backgroundColor: tk.surface.card,
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    rowTitle: { fontSize: rnType.body.size, color: tk.text.primary },
    rowMeta: { fontSize: rnType.caption.size, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
