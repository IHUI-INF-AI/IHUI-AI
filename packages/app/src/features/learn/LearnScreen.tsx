// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { createCourseSectionHeader } from '../../components/CourseSectionHeader'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { Smartphone, Users, PenLine, BarChart3, BookOpen } from 'lucide-react-native'
import type { LearnCategory, LearnScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'

import { badgeBox, cardSurface, AppImage, Tappable } from '@ihui/ui-native'
/** LearnScreen props re-export(单一来源 @ihui/types) */
export type { LearnCategory, LearnScreenProps }

const CATEGORIES: readonly LearnCategory[] = [
  { id: 'douyin', name: '抖音实战', icon: Smartphone },
  { id: 'private', name: '私域运营', icon: Users },
  { id: 'content', name: '内容创作', icon: PenLine },
  { id: 'data', name: '数据分析', icon: BarChart3 },
] as const

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  douyin: 'courseTab.categoryDouyin',
  private: 'courseTab.categoryPrivate',
  content: 'courseTab.categoryContent',
  data: 'courseTab.categoryData',
}

const DIFFICULTY_LABEL_KEYS: Record<string, string> = {
  beginner: 'learnScreen.difficultyBeginner',
  intermediate: 'learnScreen.difficultyIntermediate',
  advanced: 'learnScreen.difficultyAdvanced',
}

function difficultyLabel(d: string | undefined, t: LearnScreenProps['t']): string {
  const key = d ? DIFFICULTY_LABEL_KEYS[d] : undefined
  return key ? t(key) : ''
}

function formatCourseDuration(duration: number | undefined, t: LearnScreenProps['t']): string {
  if (!duration || duration <= 0) return ''
  if (duration < 60) return t('learnScreen.minutes', { count: duration })
  const hours = Math.floor(duration / 60)
  const mins = duration % 60
  return mins > 0
    ? t('learnScreen.hoursMinutes', { hours, minutes: mins })
    : t('learnScreen.hours', { count: hours })
}

export function LearnScreen({
  t,
  progress,
  paths,
  recommended,
  loading,
  error,
  onOpenCourse,
  onOpenBrowse,
  onOpenCategory,
  categories,
  onBack,
  colorScheme = 'light',
}: LearnScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const renderSectionHeader = createCourseSectionHeader({
    moreText: t('common.more'),
    colorScheme,
  })

  return (
    <PageShell
      style={styles.container}
      title={t('learnScreen.pageTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {loading ? (
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      ) : error && !progress ? (
        <ErrorState
          message={error}
          onRetry={onOpenBrowse}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.progressOverview}>
            <View style={styles.progressItem}>
              <Text style={styles.progressNum}>{progress?.totalCourses ?? 0}</Text>
              <Text style={styles.progressLabel}>{t('learnScreen.totalCourses')}</Text>
            </View>
            <View style={styles.progressItem}>
              <Text style={styles.progressNum}>{progress?.completedCourses ?? 0}</Text>
              <Text style={styles.progressLabel}>{t('learnMapPage.completed')}</Text>
            </View>
            <View style={styles.progressItem}>
              <Text style={styles.progressNum}>{progress?.learningHours ?? 0}</Text>
              <Text style={styles.progressLabel}>{t('learnScreen.learningHours')}</Text>
            </View>
          </View>

          <View style={styles.section}>
            {renderSectionHeader(t('learnScreen.pathsTitle'), onOpenBrowse)}
            {paths.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('learnMapPage.empty')}
                colorScheme={colorScheme}
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.horizontalList}>
                  {paths.map((path) => (
                    <Tappable
                      accessibilityRole="button"
                      key={path.id}
                      style={styles.pathCard}
                      onPress={() => onOpenCourse(path.id)}
                    >
                      <View style={styles.pathCover}>
                        {path.coverImage ? (
                          <AppImage
                            source={{ uri: path.coverImage }}
                            style={styles.pathCoverImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <BookOpen size={ICON_SIZES['4xl']} color={tk.text.medium} />
                        )}
                      </View>
                      <Text style={styles.pathTitle} numberOfLines={1}>
                        {path.title}
                      </Text>
                    </Tappable>
                  ))}
                </View>
              </ScrollView>
            )}
          </View>

          <View style={styles.section}>
            {renderSectionHeader(t('learnScreen.categoriesTitle'), onOpenBrowse)}
            <View style={styles.categoryGrid}>
              {(categories && categories.length > 0 ? categories : CATEGORIES).map((cat) => (
                <Tappable
                  accessibilityRole="button"
                  key={cat.id}
                  style={styles.categoryItem}
                  onPress={() => onOpenCategory(cat)}
                >
                  {typeof cat.icon === 'string' ? (
                    <Text style={styles.categoryIcon}>{cat.icon}</Text>
                  ) : cat.icon ? (
                    <cat.icon size={ICON_SIZES['4xl']} color={tk.text.primary} />
                  ) : null}
                  <Text style={styles.categoryName}>
                    {CATEGORY_LABEL_KEYS[cat.id] ? t(CATEGORY_LABEL_KEYS[cat.id] ?? cat.name) : cat.name}
                  </Text>
                </Tappable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            {renderSectionHeader(t('learnScreen.recommendedTitle'), onOpenBrowse)}
            {recommended.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('learnScreen.emptyRecommended')}
                colorScheme={colorScheme}
              />
            ) : (
              <View style={styles.courseList}>
                {recommended.map((item) => {
                  const level = difficultyLabel(item.difficulty, t)
                  const duration = formatCourseDuration(item.duration, t)
                  return (
                    <Tappable
                      accessibilityRole="button"
                      key={item.id}
                      style={styles.courseCard}
                      onPress={() => onOpenCourse(item.id)}
                    >
                      <View style={styles.courseImageWrap}>
                        {item.coverImage ? (
                          <AppImage
                            source={{ uri: item.coverImage }}
                            style={styles.courseImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <BookOpen size={ICON_SIZES['4xl']} color={tk.text.medium} />
                        )}
                      </View>
                      <View style={styles.courseInfo}>
                        <Text style={styles.courseTitle} numberOfLines={2}>
                          {item.title}
                        </Text>
                        {item.description ? (
                          <Text style={styles.courseDesc} numberOfLines={2}>
                            {item.description}
                          </Text>
                        ) : null}
                        <View style={styles.courseMeta}>
                          {level ? (
                            <View style={styles.levelBadge}>
                              <Text style={styles.levelText}>{level}</Text>
                            </View>
                          ) : null}
                          {duration ? <Text style={styles.durationText}>{duration}</Text> : null}
                        </View>
                      </View>
                    </Tappable>
                  )
                })}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    } as ViewStyle,
    scroll: { flex: 1 } as ViewStyle,
    scrollContent: {
      paddingBottom: rnSpacingFor.pageBottom,
    } as ViewStyle,

    progressOverview: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingVertical: rnSpacing.xl,
      marginBottom: rnSpacing.sm,
    } as ViewStyle,
    progressItem: {
      alignItems: 'center',
    } as ViewStyle,
    progressNum: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
      marginBottom: rnSpacing.sm,
    } as TextStyle,
    progressLabel: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    } as TextStyle,

    section: {
      paddingVertical: rnSpacingFor.cardPad,
      marginBottom: rnSpacing.sm,
    } as ViewStyle,

    horizontalList: {
      flexDirection: 'row',
      gap: rnSpacing.md,
    } as ViewStyle,
    pathCard: {
      ...cardSurface(tk),
      width: 140,
      overflow: 'hidden',
    } as ViewStyle,
    pathCover: {
      width: '100%',
      height: 100,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    pathCoverImage: {
      width: '100%',
      height: '100%',
      backgroundColor: tk.surface.muted,
    } as ImageStyle,
    pathTitle: {
      padding: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,

    categoryGrid: {
      flexDirection: 'row',
      paddingVertical: rnSpacing.xs,
      gap: rnSpacing.md,
    } as ViewStyle,
    categoryItem: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.sm,
    } as ViewStyle,
    categoryIcon: {
      fontSize: GLYPH_BOX_SIZES.md,
    } as TextStyle,
    categoryName: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    } as TextStyle,

    courseList: {
      gap: rnSpacingFor.cardGap,
    } as ViewStyle,
    courseCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      overflow: 'hidden',
    } as ViewStyle,
    courseImageWrap: {
      width: 110,
      height: 110,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    } as ViewStyle,
    courseImage: {
      width: '100%',
      height: '100%',
      backgroundColor: tk.surface.muted,
    } as ImageStyle,

    courseInfo: {
      flex: 1,
      padding: rnSpacing.md,
      justifyContent: 'space-between',
    } as ViewStyle,
    courseTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    courseDesc: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    } as TextStyle,
    courseMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    } as ViewStyle,
    levelBadge: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    } as ViewStyle,
    levelText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    } as TextStyle,
    durationText: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    } as TextStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
