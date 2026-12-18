// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CourseDetailScreenProps } from '../../types'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { usePublishShareIntent } from '@ihui/shared/share'
import { assertRequiredPort } from '../../host/ports'

import { badgeBox, cardSurface, Button } from '@ihui/ui-native'
import { BrandHero } from '../../components/BrandHero'
/**
 * 课程详情共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API)。
 *
 * 页头归属(2026-09-27,双层页头收敛,同 SettingsScreen 先例):本组件**不渲染内置页头/返回键**,
 * 页头(标题 + 返回)由宿主 NavBar 提供 —— RN 端生产页(apps/mobile-rn/src/screens/CourseDetailScreen.tsx)
 * 渲染 NavBar(标题取课程名,加载期就有返回键)。此前组件自带 BackChevron + 标题,与宿主 NavBar
 * 同屏两条返回键两个标题(守门 102 GA7 / 守门 145 DH2 判定型)。
 * onBack 仍留在 props 契约中(错误态按钮「返回」在用)。
 */
export type { CourseDetailScreenProps }

export function CourseDetailScreen({
  t,
  item,
  lessons,
  loading,
  error,
  enrolling,
  onEnroll,
  onPlayLesson,
  onRetry,
  colorScheme = 'light',
  onNavigate,
  onToast,
}: CourseDetailScreenProps & { onRetry?: () => void }) {
  assertRequiredPort('onNavigate', onNavigate)
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 分享正文交给宿主(小程序端在页面级注册转发/朋友圈卡;RN 端无宿主 ⇒ no-op)。
  // 两张卡原页各取一个文案键,加载前后也不同键回落 ⇒ 逐分支复刻,不靠宿主兜底。
  usePublishShareIntent({
    title: item ? t('share.courseTitle', { title: item.title }) : t('share.appTitle'),
    timelineTitle: item ? t('share.courseTitle', { title: item.title }) : t('share.timelineTitle'),
    imageUrl: item?.coverUrl,
  })

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error || !item) {
    return (
      <ErrorState
        message={error || t('courseDetail.loadFailed')}
        onRetry={onRetry}
        retryLabel={t('common.back')}
        colorScheme={colorScheme}
      />
    )
  }

  const safePrice = typeof item.price === 'number' && Number.isFinite(item.price) ? item.price : 0

  return (
    <ScrollView style={styles.container}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={item.title}
        subtitle={`${item.categoryName} · ${item.level}`}
        style={{ marginBottom: rnSpacing.sm }}
      />
      <View style={styles.header}>
        <View style={styles.tagRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{item.categoryName}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{item.level}</Text>
          </View>
          <View style={styles.tag}>
            <Text style={styles.tagText}>
              {t('courseDetail.studentCount', { count: item.studentCount })}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {t('courseDetail.instructor')}：{item.instructor}
          </Text>
          <Text style={styles.cardMeta}>
            {t('courseDetail.rating')}：
            {(typeof item.rating === 'number' && Number.isFinite(item.rating)
              ? item.rating
              : 0
            ).toFixed(1)}
          </Text>
          <Text style={styles.cardDesc}>{item.description}</Text>
          <View style={styles.actionRow}>
            <Text style={styles.price}>
              {item.isFree ? t('courseDetail.free') : `¥${safePrice.toFixed(2)}`}
            </Text>
            {item.isEnrolled ? (
              <View style={styles.enrolledBadge}>
                <Text style={styles.enrolledText}>{t('learn.signedUp')}</Text>
              </View>
            ) : (
              <Button style={{ marginTop: rnSpacing.md }} onPress={onEnroll} disabled={enrolling}>
                {item.isFree
                  ? t('learn.signUp')
                  : t('courseDetail.pay', { amount: safePrice.toFixed(2) })}
              </Button>
            )}
          </View>
        </View>
      </View>

      <View style={styles.lessons}>
        <Text style={styles.sectionTitle}>{t('courseDetail.lessons')}</Text>
        {lessons.length === 0 ? (
          <EmptyState title={t('common.empty')} colorScheme={colorScheme} />
        ) : (
          lessons.map((l) => (
            <PressableCard
              accessibilityRole="button"
              key={l.lessonId}
              onPress={() => onPlayLesson(l.lessonId)}
              colorScheme={colorScheme}
              style={styles.lessonItem}
            >
              <View style={styles.lessonRow}>
                <Text style={styles.lessonTitle} numberOfLines={1}>
                  {l.title}
                </Text>
                {/* 三态由 @ihui/shared 的课程目录契约给出(completed/locked/current),
                    共享屏此前只认 isCompleted ⇒ 锁住与当前节两态渲染不出来。 */}
                {l.isCompleted ? (
                  <Text style={styles.completed}>{t('courseDetail.completed')}</Text>
                ) : l.current ? (
                  <Text style={styles.completed}>{t('courseDetail.learning')}</Text>
                ) : l.locked ? (
                  <Text style={styles.completed}>{t('courseDetail.locked')}</Text>
                ) : null}
              </View>
            </PressableCard>
          ))
        )}
      </View>
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacing.lg,
    },
    tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm, marginTop: rnSpacing.sm },
    tag: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    tagText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    body: { paddingHorizontal: rnSpacingFor.pagePadX },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardDesc: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.md,
    },
    price: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    enrolledBadge: {
      ...badgeBox,
      backgroundColor: tk.success.lighter,
    },
    enrolledText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
    },
    lessons: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      marginTop: rnSpacing.lg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    sectionTitle: {
      marginBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    lessonItem: {
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
    },
    lessonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    lessonTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    completed: {
      marginLeft: rnSpacing.sm,
      fontSize: rnType.label.size,
      color: tk.success.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
