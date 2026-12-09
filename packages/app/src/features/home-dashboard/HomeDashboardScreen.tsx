// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { BookOpen, ChevronRight, Megaphone, X } from 'lucide-react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'

/** 学习进度行(与 GET /api/study/progress/all 的字段一一对应) */
export interface HomeDashboardProgressItem {
  courseId: string
  courseTitle: string
  /** 0..1 */
  progress: number
  completedLessons: number
  totalLessons: number
}

export interface HomeDashboardScreenProps {
  t: TFunction
  colorScheme?: AppThemeMode
  /** 已按端侧时区算好的时段问候语 */
  greeting: string
  /** 昵称;空串则回落到 t('home.guest') */
  userName: string
  /** 公告条;null 表示不展示(端侧自己记忆关闭状态) */
  announcement?: { text: string; onClose: () => void } | null
  /** banner + 会员卡区(端侧注入,宽屏双栏由端侧容器决定) */
  hero?: React.ReactNode
  progress: {
    loading: boolean
    items: HomeDashboardProgressItem[]
    emptyText: string
    onPressCourse: (courseId: string) => void
    onPressMore: () => void
  }
  /** 模块网格(端侧注入) */
  modules?: React.ReactNode
}

const PROGRESS_BAR_HEIGHT = 6

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1 },
    scroll: { gap: rnSpacing.md, paddingBottom: rnSpacing['2xl'] },
    greeting: { gap: rnSpacing['2xs'] },
    greetingTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    greetingSub: { fontSize: rnType.caption.size, color: tk.text.secondary },
    announcement: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
    },
    announcementText: { flex: 1, fontSize: rnType.body.size, color: tk.text.primary },
    card: {
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      overflow: 'hidden',
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      backgroundColor: tk.surface.muted,
    },
    cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    moreLink: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    moreText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    cardBody: { padding: rnSpacing.sm },
    placeholder: {
      height: 96,
      alignItems: 'center',
      justifyContent: 'center',
    },
    placeholderText: { fontSize: rnType.body.size, color: tk.text.secondary },
    row: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
    },
    rowTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    barTrack: {
      marginTop: rnSpacing.sm,
      height: PROGRESS_BAR_HEIGHT,
      borderRadius: rnRadius.xs,
      backgroundColor: tk.border.light,
      overflow: 'hidden',
    },
    barFill: {
      height: PROGRESS_BAR_HEIGHT,
      borderRadius: rnRadius.xs,
      backgroundColor: tk.brand.DEFAULT,
    },
    rowMeta: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
  })
}

/**
 * 工作台首页(共享屏)。
 *
 * 承载 web `/dashboard`:问候 → 公告条 → banner+会员卡 → 学习进度 → 模块网格。
 * 问候 / 公告 / 进度三段由屏内渲染(数据与回调注入),banner 会员卡与模块网格
 * 属端侧专有实现,走 hero / modules 两个槽回填;移动端传自己的等价实现即可。
 */
export function HomeDashboardScreen({
  t,
  colorScheme = 'light',
  greeting,
  userName,
  announcement,
  hero,
  progress,
  modules,
}: HomeDashboardScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const name = userName || t('home.guest')

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scroll}>
      <View style={styles.greeting}>
        <Text style={styles.greetingTitle}>
          {greeting}，{name}
        </Text>
        <Text style={styles.greetingSub}>{t('home.welcome')}</Text>
      </View>

      {announcement ? (
        <View style={styles.announcement}>
          <Megaphone size={16} color={tk.brand.DEFAULT} />
          <Text style={styles.announcementText} numberOfLines={1}>
            {announcement.text}
          </Text>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={announcement.onClose}
            accessibilityRole="button"
            accessibilityLabel={t('home.announcement.close')}
          >
            <X size={14} color={tk.text.secondary} />
          </TouchableOpacity>
        </View>
      ) : null}

      {hero}

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <BookOpen size={18} color={tk.brand.DEFAULT} />
            <Text style={styles.cardTitle}>{t('home.learningProgress')}</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={progress.onPressMore}
            accessibilityRole="button"
            accessibilityLabel={t('common.more')}
            style={styles.moreLink}
          >
            <Text style={styles.moreText}>{t('common.more')}</Text>
            <ChevronRight size={12} color={tk.text.secondary} />
          </TouchableOpacity>
        </View>
        <View style={styles.cardBody}>
          {progress.loading ? (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText}>{t('common.loading')}</Text>
            </View>
          ) : progress.items.length === 0 ? (
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={progress.onPressMore}
              accessibilityRole="button"
              accessibilityLabel={progress.emptyText}
              style={styles.placeholder}
            >
              <Text style={styles.placeholderText}>{progress.emptyText}</Text>
            </TouchableOpacity>
          ) : (
            progress.items.map((item) => {
              const pct = Math.max(0, Math.min(100, Math.round((item.progress ?? 0) * 100)))
              return (
                <TouchableOpacity
                  activeOpacity={0.6}
                  key={item.courseId}
                  onPress={() => progress.onPressCourse(item.courseId)}
                  accessibilityRole="button"
                  accessibilityLabel={item.courseTitle || item.courseId}
                  style={styles.row}
                >
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.courseTitle || item.courseId}
                  </Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.rowMeta}>
                    {t('home.progressLessons', {
                      completed: item.completedLessons,
                      total: item.totalLessons,
                    })}
                  </Text>
                </TouchableOpacity>
              )
            })
          )}
        </View>
      </View>

      {modules}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
