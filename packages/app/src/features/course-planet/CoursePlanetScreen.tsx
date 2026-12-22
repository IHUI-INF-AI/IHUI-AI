// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Image, View, Text, ScrollView, StyleSheet, type ImageSourcePropType } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BookOpen } from 'lucide-react-native'
import { BannerCarousel } from '../_shared/BannerCarousel'

import { ICON_SIZES, FONT_WEIGHTS, GLYPH_BOX_SIZES, rnSpacing, rnType } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import type { CoursePlanetScreenProps } from '@ihui/types'
import { cardSurface, Tappable, Refreshable } from '@ihui/ui-native'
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
  { key: 'all', labelKey: 'coursePlanet.tabAll' },
  { key: 'free', labelKey: 'coursePlanet.tabFree' },
  { key: 'paid', labelKey: 'coursePlanet.tabPaid' },
] as const

export function CoursePlanetScreen({
  t,
  data,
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
          <View style={styles.courseCoverPlaceholder} />
        ) : (
          <BookOpen size={ICON_SIZES['4xl']} color={tk.text.medium} />
        )}
      </View>
      <View style={styles.courseInfo}>
        <Text style={styles.courseTitle} numberOfLines={2}>
          {course.title}
        </Text>
        <Text style={styles.coursePrice}>
          {course.isFree || course.price <= 0
            ? t('coursePlanet.free')
            : `¥${course.price.toFixed(2)}`}
        </Text>
      </View>
    </Tappable>
  )

  return (
    <PageShell
      style={styles.container}
      title={t('coursePlanet.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {error ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('coursePlanet.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          style={styles.scroll}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
        >
          {bannerImages?.length ? (
            <View style={styles.bannerWrap}>
              <BannerCarousel t={t} images={bannerImages} />
            </View>
          ) : null}
          {/* 收费类型切换走全仓唯一分段页签 */}
          <SegmentedTabs
            testID="course-planet-tab-switch"
            colorScheme={colorScheme}
            value={selectedType}
            onChange={(id) => onTypeChange(id as (typeof TYPE_TABS)[number]['key'])}
            style={styles.typeSwitch}
            items={TYPE_TABS.map((tab) => ({ id: tab.key, label: t(tab.labelKey) }))}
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
                    <Image source={item.icon} style={styles.menuIcon} resizeMode="contain" />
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
                  <Text style={styles.sectionTitle}>{t('coursePlanet.hot')}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.horizontalList}>{data.hot.map(renderCourse)}</View>
                  </ScrollView>
                </View>
              )}
              {data.beginner.length > 0 && selectedType === 'all' && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>{t('coursePlanet.beginner')}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.horizontalList}>{data.beginner.map(renderCourse)}</View>
                  </ScrollView>
                </View>
              )}
              {data.selected.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>{t('coursePlanet.selected')}</Text>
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
                  <EmptyState title={t('coursePlanet.empty')} colorScheme={colorScheme} />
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
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
