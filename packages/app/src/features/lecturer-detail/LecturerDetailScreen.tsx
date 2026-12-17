// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { Star } from 'lucide-react-native'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  LecturerDetailCourse,
  LecturerDetailInfo,
  LecturerDetailReview,
  LecturerDetailScreenProps,
} from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { formatPrice } from '@ihui/shared/utils'
import { formatCompactCount } from '@ihui/shared/utils/format'
import { badgeTextStyle, badgeBox, cardSurface, AppImage, Button, Tappable } from '@ihui/ui-native'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

/** 讲师详情共享屏 — props 注入式跨端组件 */
export type {
  LecturerDetailCourse,
  LecturerDetailInfo,
  LecturerDetailReview,
  LecturerDetailScreenProps,
}

/**
 * LecturerDetailScreen 讲师详情(共享层)
 *
 * 2026-09-14 承接 mobile-rn TeacherDetailScreen(P0 补页 7585d0493)1:1 迁移,
 * 对齐 miniapp pages/teacher/detail:
 * - 结构:头部(头像/姓名/金牌徽章/头衔/关注)→ 统计行 → 简介(>60 字展开收起)
 *   → 主讲课程卡(onOpenCourse)→ 学员评价 → 底部「联系讲师」条
 * - 平台无关:API(fetchApi /teacher/:id*)、导航、Alert/ActionSheet 由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex);尺寸 750 设计稿 rpx 值按 /2 转 dp
 * - i18n:沿用 teacher.detail.*(mobile-rn i18n 既有 key)
 */
export function LecturerDetailScreen({
  t,
  info,
  courses,
  reviews,
  loading,
  error,
  onToggleFollow,
  onContact,
  onOpenCourse,
  onBack,
  onRetry,
  colorScheme = 'light',
  onViewCourses,
  onNavigate,
  followBusy = false,
}: LecturerDetailScreenProps & { onRetry?: () => void; followBusy?: boolean }) {
  assertRequiredPort('onNavigate', onNavigate)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 简介超过该字数显示展开/收起(对齐 miniapp 60 字阈值) */
  const INTRO_COLLAPSE_LEN = 60
  const [introExpanded, setIntroExpanded] = useState(false)

  const intro = info?.intro ?? ''
  const introOverflow = intro.length > INTRO_COLLAPSE_LEN
  const introText =
    introOverflow && !introExpanded ? `${intro.slice(0, INTRO_COLLAPSE_LEN)}…` : intro

  const statItems: Array<{ label: string; value: string }> = [
    { label: t('teacher.detail.fans'), value: formatStudents(info?.fans) },
    { label: t('teacher.detail.courses'), value: String(info?.courseCount ?? 0) },
    { label: t('teacher.detail.students'), value: formatStudents(info?.studentCount) },
    { label: t('teacher.detail.rating'), value: String(info?.rating ?? 0) },
  ]

  const following = info?.isFollowing ?? false

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={t('teacher.list.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('teacher.list.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="lecturer-detail-hero"
        />
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && !info) {
    return (
      <PageShell
        style={styles.container}
        title={t('teacher.list.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('teacher.list.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="lecturer-detail-hero"
        />
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={info?.nickname ?? t('teacher.list.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={info?.nickname ?? t('teacher.list.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="lecturer-detail-hero"
      />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 头部:头像 + 姓名/金牌徽章/头衔 + 关注按钮 */}
        <View style={styles.header}>
          {info?.avatar ? (
            <AppImage source={{ uri: info.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarFallbackText}>{(info?.nickname ?? '').slice(0, 1)}</Text>
            </View>
          )}
          <View style={styles.headerBody}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {info?.nickname ?? ''}
              </Text>
              {info?.isGold ? (
                <View style={styles.goldBadge}>
                  <Text style={styles.goldBadgeText}>{t('teacher.detail.goldBadge')}</Text>
                </View>
              ) : null}
            </View>
            {info?.title ? (
              <Text style={styles.title} numberOfLines={1}>
                {info.title}
              </Text>
            ) : null}
          </View>
          <Button
            variant={following ? 'secondary' : 'default'}
            onPress={onToggleFollow}
            disabled={followBusy}
            accessibilityLabel={
              following ? t('teacher.detail.following') : t('teacher.detail.follow')
            }
          >
            <Text style={following ? styles.followBtnTextActive : styles.followBtnText}>
              {following ? t('teacher.detail.following') : t('teacher.detail.follow')}
            </Text>
          </Button>
        </View>

        {/* 统计行:粉丝/课程/学员/评分 */}
        <View style={styles.statRow}>
          {statItems.map((s) => (
            <View key={s.label} style={styles.statItem}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* 简介:超长可展开/收起 */}
        {intro ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('teacher.detail.intro')}</Text>
            <Text style={styles.introText}>{introText}</Text>
            {introOverflow ? (
              <Tappable onPress={() => setIntroExpanded((v) => !v)} hitSlop={8}>
                <Text style={styles.expandText}>
                  {introExpanded ? t('teacher.detail.collapse') : t('teacher.detail.expand')}
                </Text>
              </Tappable>
            ) : null}
          </View>
        ) : null}

        {/* 主讲课程:卡片点击回调 onOpenCourse(路由跳转由 wrapper 决定) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('teacher.detail.courseSection')}</Text>
          {courses.length === 0 ? (
            <EmptyState title={t('teacher.detail.noCourses')} colorScheme={colorScheme} />
          ) : (
            courses.map((c) => (
              // 同上(守门 131):courseCard 在 section(column,默认 stretch)里撑满宽度,
              // 外层不带布局档也一样占槽 ⇒ 整档下移到内层,卡片宽度与间距不变。
              <Pressable
                key={c.id}
                onPress={() => onOpenCourse(c.id)}
                accessibilityRole="button"
                accessibilityLabel={c.title}
              >
                {({ pressed }) => (
                  <View style={[styles.courseCard, pressed ? styles.pressed : null]}>
                    {c.coverUrl ? (
                      <AppImage source={{ uri: c.coverUrl }} style={styles.courseCover} />
                    ) : (
                      <View style={styles.courseCover} />
                    )}
                    <View style={styles.courseBody}>
                      <Text style={styles.courseTitle} numberOfLines={2}>
                        {c.title}
                      </Text>
                      <View style={styles.courseMetaRow}>
                        {typeof c.price === 'number' && c.price > 0 ? (
                          <Text style={styles.coursePrice}>¥{formatPrice(c.price)}</Text>
                        ) : (
                          <Text style={styles.courseFree}>{t('common.free')}</Text>
                        )}
                        <Text style={styles.courseStudents}>
                          {formatStudents(c.students)} {t('teacher.detail.learnUnit')}
                        </Text>
                      </View>
                    </View>
                  </View>
                )}
              </Pressable>
            ))
          )}
        </View>

        {/* 学员评价:头像/昵称/星级/内容/时间 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('teacher.detail.reviewSection')}</Text>
          {reviews.length === 0 ? (
            <EmptyState title={t('teacher.detail.noReviews')} colorScheme={colorScheme} />
          ) : (
            reviews.map((r, idx) => {
              const stars = Math.round(r.rating ?? 0)
              return (
                <View key={r.id ?? String(idx)} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    {r.avatar ? (
                      <AppImage source={{ uri: r.avatar }} style={styles.reviewAvatar} />
                    ) : (
                      <View style={[styles.reviewAvatar, styles.avatarFallback]}>
                        <Text style={styles.reviewAvatarText}>
                          {(r.nickname ?? '').slice(0, 1)}
                        </Text>
                      </View>
                    )}
                    <Text style={styles.reviewNickname} numberOfLines={1}>
                      {r.nickname ?? ''}
                    </Text>
                    <View style={styles.starRow}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={ICON_SIZES.sm}
                          color={i < stars ? tk.vip.goldText : tk.stroke.default}
                          fill={i < stars ? tk.vip.gold : undefined}
                        />
                      ))}
                    </View>
                  </View>
                  {r.content ? <Text style={styles.reviewContent}>{r.content}</Text> : null}
                  {r.time ? <Text style={styles.reviewTime}>{r.time}</Text> : null}
                </View>
              )
            })
          )}
        </View>
      </ScrollView>

      {/* 底部动作条:联系讲师(私信/电话选项由 wrapper 的 onContact 决定);
          宿主传 onViewCourses 时同排加「查看全部课程」(小程序 teacher/detail 迁壳的缺口,不传即零变化)。 */}
      <View style={styles.footerBar}>
        {onViewCourses ? (
          <View style={styles.footerRow}>
            <Button
              variant="outline"
              onPress={() => onViewCourses(info?.nickname ?? '')}
              accessibilityLabel={t('teacher.detail.viewCourses')}
              style={styles.footerBtnHalf}
            >
              {t('teacher.detail.viewCourses')}
            </Button>
            <Button
              onPress={onContact}
              accessibilityLabel={t('teacher.detail.contact')}
              style={styles.footerBtnHalf}
            >
              {t('teacher.detail.contact')}
            </Button>
          </View>
        ) : (
          <Button onPress={onContact} accessibilityLabel={t('teacher.detail.contact')}>
            {t('teacher.detail.contact')}
          </Button>
        )}
      </View>
    </PageShell>
  )
}

// ── 工具(金额走 @ihui/shared/utils formatPrice 唯一出口;此处仅人数格式化,对齐 miniapp formatStudents) ──

/** 人数格式化(缩写口径唯一实现 = 共享 formatCompactCount)。 */
const formatStudents = (n?: number) => formatCompactCount(n ?? 0)

/**
 * 样式:750 设计稿 rpx 值 / 2 转 dp(共享层惯例,对齐 packages/app 其他迁移屏)。
 * 全部颜色走 AppThemeTokens 语义 token,零 hex。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop, // rpx(24)
      paddingBottom: rnSpacingFor.pageBottom, // rpx(48)
      gap: rnSpacing.md, // rpx(24)
    },
    pressed: {
      opacity: 0.6,
    },
    /* 顶部导航行 */
    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 44,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    /* 头部 */
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md, // rpx(24)
    },
    avatar: {
      width: 64, // rpx(128)
      height: 64, // rpx(128)
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
    },
    avatarFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarFallbackText: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    headerBody: {
      flex: 1,
      gap: rnSpacing.xs, // rpx(8)
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'], // rpx(12)
    },
    name: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      flexShrink: 1,
    },
    goldBadge: {
      ...badgeBox,
      backgroundColor: tk.vip.gold,
    },
    goldBadgeText: {
      ...badgeTextStyle,
      color: tk.text.primary,
    },
    title: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    followBtnText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    followBtnTextActive: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    /* 统计行 */
    statRow: {
      ...cardSurface(tk),
      flexDirection: 'row',
      paddingVertical: rnSpacing.md, // rpx(24)
      borderRadius: rnRadiusFor.card, // rpx(16)
    },
    statItem: {
      flex: 1,
      alignItems: 'center',
      gap: rnSpacing.xs, // rpx(8)
    },
    statValue: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statLabel: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    /* 区块通用 */
    section: {
      gap: rnSpacing.sm, // rpx(16)
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    introText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    expandText: {
      fontSize: rnType.bodySm.size,
      color: tk.brandAccent.deep,
    },
    /* 主讲课程 */
    courseCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'], // rpx(20)
      padding: rnSpacing['sm-loose'], // rpx(20)
      borderRadius: rnRadiusFor.card, // rpx(16)
    },
    courseCover: {
      width: 96, // rpx(192)
      height: 60, // rpx(120)
      borderRadius: rnRadius.md, // rpx(12)
      backgroundColor: tk.surface.muted,
    },
    courseBody: {
      flex: 1,
      justifyContent: 'space-between',
      gap: rnSpacing['xs-loose'], // rpx(12)
    },
    courseTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    courseMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm, // rpx(16)
    },
    coursePrice: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    courseFree: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    courseStudents: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    /* 学员评价 */
    reviewCard: {
      ...cardSurface(tk),
      gap: rnSpacing['xs-loose'], // rpx(12)
      padding: rnSpacing['sm-loose'], // rpx(20)
      borderRadius: rnRadiusFor.card, // rpx(16)
    },
    reviewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm, // rpx(16)
    },
    reviewAvatar: {
      width: 32, // rpx(64)
      height: 32, // rpx(64)
      borderRadius: rnRadiusFor.panel, // 头像框禁圆(门 344 R37):panel(12) < 短边一半
      backgroundColor: tk.surface.muted,
    },
    reviewAvatarText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    reviewNickname: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    starRow: {
      flexDirection: 'row',
      gap: rnSpacing['2xs'],
    },
    reviewContent: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    reviewTime: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    /* 底部动作条 */
    footerBar: {
      paddingHorizontal: rnSpacing.md, // rpx(24)
      paddingVertical: rnSpacing.sm, // rpx(16)
      // region-bg-exempt: 停靠在页面底部的动作栏(chrome 条,非正文区域容器)
      backgroundColor: tk.surface.card,
    },
    /* 「查看全部课程 + 联系讲师」双按钮排(仅宿主传 onViewCourses 时出现;单按钮路径保持原档) */
    footerRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm, // rpx(16)
    },
    footerBtnHalf: {
      flex: 1,
    },
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
