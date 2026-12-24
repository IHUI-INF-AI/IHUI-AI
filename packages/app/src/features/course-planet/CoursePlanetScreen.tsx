// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, ScrollView, StyleSheet, type ImageSourcePropType } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BookOpen } from 'lucide-react-native'
import { BannerCarousel } from '../_shared/BannerCarousel'

import { ICON_SIZES, FONT_WEIGHTS, GLYPH_BOX_SIZES, rnSpacing, rnType } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import type { CoursePlanetFlatCourse, CoursePlanetScreenProps } from '@ihui/types'
import { AppImage, cardSurface, Tappable, Refreshable } from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

export type { CoursePlanetScreenProps }

/** 课程菜单项（由薄壳注入 8 项分类；label 已是展示文案） */
export interface CoursePlanetMenuEntry {
  id: string
  label: string
  icon?: ImageSourcePropType
}

const TYPE_TABS = [
  { key: 'all', label: '全部' },
  { key: 'free', label: '免费' },
  { key: 'paid', label: '付费' },
] as const

export function CoursePlanetScreen({
  t,
  data,
  title,
  retryLabel,
  flatList,
  loading,
  refreshing,
  error,
  selectedType,
  onTypeChange,
  onCoursePress,
  onRefresh,
  onBack,
  onRetry,
  bannerImages,
  menuItems,
  onMenuPress,
  colorScheme = 'light',
}: CoursePlanetScreenProps & {
  onRetry?: () => void
  bannerImages?: readonly ImageSourcePropType[]
  menuItems?: readonly CoursePlanetMenuEntry[]
  onMenuPress?: (item: CoursePlanetMenuEntry) => void
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const featuredRef = useRef<ScrollView>(null)
  const [featuredIndex, setFeaturedIndex] = useState(0)
  const featuredCount = flatList?.featured.length ?? 0

  useEffect(() => {
    if (featuredCount <= 1) return
    const timer = setInterval(() => {
      setFeaturedIndex((prev) => {
        const next = (prev + 1) % featuredCount
        featuredRef.current?.scrollTo({ x: next * 240, animated: true })
        return next
      })
    }, 4000)
    return () => clearInterval(timer)
  }, [featuredCount])

  const flatPriceText = (course: CoursePlanetFlatCourse): string | null => {
    if (!flatList || course.price === undefined) return null
    return course.price === 0 ? flatList.freeLabel : `¥${course.price.toFixed(2)}`
  }

  const renderFlatRow = (course: CoursePlanetFlatCourse) => (
    <Tappable
      accessibilityRole="button"
      key={course.id}
      style={styles.flatRow}
      onPress={() => onCoursePress(course.id)}
    >
      <View style={styles.flatRowCover}>
        {course.coverImage ? (
          <AppImage
            source={{ uri: course.coverImage }}
            style={styles.courseCoverPlaceholder}
            resizeMode="cover"
          />
        ) : (
          <BookOpen size={ICON_SIZES['3xl']} color={tk.text.medium} />
        )}
      </View>
      <View style={styles.flatRowInfo}>
        <Text style={styles.flatRowTitle} numberOfLines={2}>
          {course.title}
        </Text>
        {course.teacher && flatList ? (
          <Text style={styles.flatRowMeta} numberOfLines={1}>
            {flatList.teacherLabel}: {course.teacher}
          </Text>
        ) : null}
        <View style={styles.flatRowBottom}>
          {flatPriceText(course) !== null ? (
            <Text
              style={[
                styles.flatRowPrice,
                course.price === 0 ? styles.flatRowPriceFree : null,
              ]}
            >
              {flatPriceText(course)}
            </Text>
          ) : (
            <View />
          )}
          {course.students !== undefined && flatList ? (
            <Text style={styles.flatRowMeta}>
              {course.students} {flatList.studentsUnit}
            </Text>
          ) : null}
        </View>
      </View>
    </Tappable>
  )

  const renderCourse = (course: {
    id: string
    title: string
    coverImage?: string
    price: number
    isFree: boolean
  }) => (
    <Tappable
      accessibilityRole="button"
      key={course.id}
      style={styles.courseCard}
      onPress={() => onCoursePress(course.id)}
    >
      <View style={styles.courseCover}>
        {course.coverImage ? (
          <AppImage
            source={{ uri: course.coverImage }}
            style={styles.courseCoverPlaceholder}
            resizeMode="cover"
          />
        ) : (
          <BookOpen size={ICON_SIZES['4xl']} color={tk.text.medium} />
        )}
      </View>
      <View style={styles.courseInfo}>
        <Text style={styles.courseTitle} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.coursePrice}>
          {course.isFree || course.price <= 0 ? '免费' : `¥${course.price.toFixed(2)}`}
        </Text>
      </View>
    </Tappable>
  )

  return (
    <PageShell
      style={styles.container}
      title={title ?? '课程星球'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={retryLabel ?? '重试'}
          colorScheme={colorScheme}
        />
      ) : flatList ? (
        <ScrollView
          style={styles.scroll}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.flatBody}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryRow}
            >
              {flatList.categories.map((cat) => {
                const active = cat.id === flatList.activeCategory
                return (
                  <Tappable
                    key={cat.id}
                    accessibilityRole="button"
                    accessibilityLabel={cat.label}
                    onPress={() => flatList.onCategoryChange(cat.id)}
                    style={[styles.categoryChip, active ? styles.categoryChipActive : null]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        active ? styles.categoryChipTextActive : null,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Tappable>
                )
              })}
            </ScrollView>
            {loading && flatList.courses.length === 0 ? (
              <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
            ) : (
              <>
                {flatList.featured.length > 0 ? (
                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>{flatList.featuredTitle}</Text>
                    <ScrollView
                      ref={featuredRef}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.featuredRow}
                    >
                      {flatList.featured.map((course) => (
                        <Tappable
                          key={course.id}
                          accessibilityRole="button"
                          accessibilityLabel={course.title}
                          onPress={() => onCoursePress(course.id)}
                          style={styles.featuredCard}
                        >
                          <View style={styles.featuredCover}>
                            {course.coverImage ? (
                              <AppImage
                                source={{ uri: course.coverImage }}
                                style={styles.courseCoverPlaceholder}
                                resizeMode="cover"
                              />
                            ) : (
                              <BookOpen size={ICON_SIZES['3xl']} color={tk.text.medium} />
                            )}
                          </View>
                          <View style={styles.featuredInfo}>
                            <Text style={styles.featuredTitle} numberOfLines={2}>
                              {course.title}
                            </Text>
                            {flatPriceText(course) !== null ? (
                              <Text
                                style={[
                                  styles.featuredPrice,
                                  course.price === 0 ? styles.flatRowPriceFree : null,
                                ]}
                              >
                                {flatPriceText(course)}
                              </Text>
                            ) : null}
                          </View>
                        </Tappable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
                {flatList.courses.length > 0 ? (
                  <View style={styles.flatList}>
                    {flatList.courses.map(renderFlatRow)}
                  </View>
                ) : (
                  <EmptyState title={flatList.emptyTitle} colorScheme={colorScheme} />
                )}
                {flatList.courses.length > 0 ? (
                  <Text style={styles.footer}>
                    {flatList.hasMore ? flatList.loadingMoreLabel : flatList.noMoreLabel}
                  </Text>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          {bannerImages?.length ? (
            <View style={styles.bannerWrap}>
              <BannerCarousel images={bannerImages} />
            </View>
          ) : null}
          {/* 收费类型切换走全仓唯一分段页签 */}
          <SegmentedTabs
            testID="course-planet-tab-switch"
            colorScheme={colorScheme}
            value={selectedType}
            onChange={(id) => onTypeChange(id as (typeof TYPE_TABS)[number]['key'])}
            style={styles.typeSwitch}
            items={TYPE_TABS.map((tab) => ({ id: tab.key, label: tab.label }))}
          />

          {menuItems?.length ? (
            <View style={styles.menuGrid}>
              {menuItems.map((item) => (
                <Tappable
                  key={item.id}
                  // 功能宫格每格都是主入口,按下无反馈会被读成没点上(2026-11-13)。
                  style={styles.menuItem}
                  onPress={() => onMenuPress?.(item)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                >
                  {item.icon ? (
                    <AppImage source={item.icon} style={styles.menuIcon} resizeMode="contain" />
                  ) : null}
                  <Text style={styles.menuLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                </Tappable>
              ))}
            </View>
          ) : null}

          {loading ? (
            <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
          ) : (
            <>
              {data.hot.length > 0 && (selectedType === 'all' || selectedType === 'paid') && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>热门课程</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.horizontalList}>{data.hot.map(renderCourse)}</View>
                  </ScrollView>
                </View>
              )}
              {data.beginner.length > 0 && selectedType === 'all' && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>新手推荐</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.horizontalList}>{data.beginner.map(renderCourse)}</View>
                  </ScrollView>
                </View>
              )}
              {data.selected.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>精选课程</Text>
                  <View style={styles.verticalList}>
                    {data.selected.map((c) => (
                      <View key={c.id}>{renderCourse(c)}</View>
                    ))}
                  </View>
                </View>
              )}
              {data.hot.length === 0 &&
                data.beginner.length === 0 &&
                data.selected.length === 0 && (
                  <EmptyState title="暂无课程" colorScheme={colorScheme} />
                )}
            </>
          )}
        </ScrollView>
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
    scroll: { flex: 1 },
    bannerWrap: {
      marginBottom: rnSpacing.md,
    },
    menuGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginBottom: rnSpacing.lg,
    },
    menuItem: {
      width: '25%',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing.sm,
    },
    menuIcon: { width: 44, height: 44 },
    menuLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    typeSwitch: {
      marginVertical: rnSpacing.md,
    },
    section: {
      marginBottom: rnSpacing.lg,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    horizontalList: {
      flexDirection: 'row',
      gap: rnSpacing.md,
    },
    verticalList: {
      gap: rnSpacing.md,
    },
    courseCard: {
      ...cardSurface(tk),
      width: 140,
      overflow: 'hidden',
    },
    courseCover: {
      width: '100%',
      height: 100,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    courseCoverPlaceholder: {
      width: '100%',
      height: '100%',
    },
    courseCoverEmoji: { fontSize: GLYPH_BOX_SIZES.md },
    courseInfo: {
      padding: rnSpacing.md,
      gap: rnSpacing['xs-loose'],
    },
    courseTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    coursePrice: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    flatBody: {
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing.lg,
    },
    categoryRow: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
    },
    categoryChip: {
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.card,
    },
    categoryChipActive: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    categoryChipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    categoryChipTextActive: {
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    featuredRow: {
      flexDirection: 'row',
      gap: rnSpacing.md,
      paddingRight: rnSpacing.md,
    },
    featuredCard: {
      ...cardSurface(tk),
      width: 220,
      overflow: 'hidden',
    },
    featuredCover: {
      width: '100%',
      height: 120,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    featuredInfo: {
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    featuredTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      lineHeight: rnType.body.lineHeight,
    },
    featuredPrice: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    flatList: {
      gap: rnSpacing.md,
    },
    flatRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      overflow: 'hidden',
    },
    flatRowCover: {
      width: 100,
      height: 80,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flatRowInfo: {
      flex: 1,
      minHeight: 80,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      justifyContent: 'space-between',
    },
    flatRowTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flatRowMeta: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    flatRowBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.xs,
    },
    flatRowPrice: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    flatRowPriceFree: {
      color: tk.success.deepText,
    },
    footer: {
      paddingVertical: rnSpacing.md,
      textAlign: 'center',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
