// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  Image,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  type ImageSourcePropType,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BookOpen } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { BannerCarousel } from '../_shared/BannerCarousel'

import { FONT_WEIGHTS, GLYPH_BOX_SIZES, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import type { CoursePlanetScreenProps } from '@ihui/types'
import { Tappable } from '@ihui/ui-native'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'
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
    <TouchableOpacity
      accessibilityRole="button"
      key={course.id}
      style={styles.courseCard}
      onPress={() => onCoursePress(course.id)}
      activeOpacity={0.7}
    >
      <View style={styles.courseCover}>
        {course.coverImage ? (
          <View style={styles.courseCoverPlaceholder} />
        ) : (
          <BookOpen size={32} color={tk.text.medium} />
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
    </TouchableOpacity>
  )

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>课程星球</Text>
        </GlassHeader>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={onRetry} retryLabel="重试" colorScheme={colorScheme} />
      ) : (
        <ScrollView
          style={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tk.text.secondary}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {bannerImages?.length ? (
            <View style={styles.bannerWrap}>
              <BannerCarousel images={bannerImages} />
            </View>
          ) : null}
          <View style={styles.typeTabsRow}>
            {TYPE_TABS.map((tab) => (
              <TouchableOpacity
                accessibilityRole="button"
                key={tab.key}
                style={[styles.typeTab, selectedType === tab.key && styles.typeTabActive]}
                onPress={() => onTypeChange(tab.key)}
              >
                <Text
                  style={[styles.typeTabText, selectedType === tab.key && styles.typeTabTextActive]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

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
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    scroll: { flex: 1 },
    bannerWrap: {
      paddingHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
    },
    menuGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: rnSpacing['sm-loose'],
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
      color: tk.text.secondary,
    },
    typeTabsRow: {
      flexDirection: 'row',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    typeTab: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
    },
    typeTabActive: {
      backgroundColor: tk.brand.cta,
    },
    typeTabText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    typeTabTextActive: {
      color: tk.surface.light,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    section: {
      paddingHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.lg,
    },
    sectionTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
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
      width: 140,
      borderRadius: rnRadius.lg,
      overflow: 'hidden',
      backgroundColor: tk.surface.light,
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
      backgroundColor: tk.border.light,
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
