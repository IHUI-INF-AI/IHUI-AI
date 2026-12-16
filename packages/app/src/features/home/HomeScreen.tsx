// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { Bell, BookOpen, Video } from 'lucide-react-native'
import type {
  HomeRecommendItem,
  HomeLiveItem,
  HomeProgressItem,
  HomeMenuItem,
  HomeScreenProps,
} from '../../types'
import { useFontMultiplier } from '../../components/MoreLink'
import { SectionHeader } from '../../components/SectionHeader'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import {
  HOME_CARD_PADDING_PX,
  HOME_PAGE_GUTTER_X_PX,
  HOME_PROGRESS_BAR_HEIGHT_PX,
} from '@ihui/shared/ui/home-layout-spec'

import {
  badgeTextStyle,
  cardSurface,
  Button,
  Tappable,
  Refreshable,
  FadeSlideIn,
  PressScale,
} from '@ihui/ui-native'
export type { HomeRecommendItem, HomeLiveItem, HomeProgressItem, HomeMenuItem, HomeScreenProps }

function getGreetingKey():
  'home.greetingMorning' | 'home.greetingNoon' | 'home.greetingAfternoon' | 'home.greetingEvening' {
  const h = new Date().getHours()
  if (h < 11) return 'home.greetingMorning'
  if (h < 13) return 'home.greetingNoon'
  if (h < 18) return 'home.greetingAfternoon'
  return 'home.greetingEvening'
}

/**
 * 首页共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染问候语 + 通知铃铛 + 学习进度 + 直播预览 + 推荐课程 + 发现菜单。
 * 所有平台特定(useAuth/useNotificationStore/getCourses 等)由 wrapper 注入。
 * 问候语时段由共享层基于 new Date() 计算(纯 JS,平台无关)。
 * embedded/discoverFirst/afterDiscover 供宿主做首屏编排;缺省保持独立滚动与旧顺序。
 */
export function HomeScreen({
  t,
  userNickname,
  connected,
  unreadCount,
  recommends,
  lives,
  progress,
  menuItems,
  loading,
  refreshing,
  error,
  onRefresh,
  onOpenNotifications,
  onPressProgress,
  onPressLive,
  onPressCourse,
  onPressMenu,
  onNavigateCourses,
  onNavigateLives,
  colorScheme = 'light',
  embedded = false,
  discoverFirst = false,
  afterDiscover,
}: HomeScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const fontMultiplier = useFontMultiplier()

  if (loading) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }

  const firstProgress = progress[0]
  const moreLabel = t('common.more')
  // 三块内容全空时不再各摆一张同形空卡(整屏就成三个空盒),合并成一枚引导卡
  const nothingToShow = !firstProgress && lives.length === 0 && recommends.length === 0

  const discoverSection = (
    <View style={styles.section}>
      <View style={styles.discoverCard}>
        {/* 2026-12-12 品牌 AI 质感:发现宫格铺一层极淡金色微光(装饰层,不压实底、不抢描边) */}
        <View pointerEvents="none" style={styles.discoverGlow} />
        <Text style={styles.sectionTitle}>{t('menu.sectionDiscover')}</Text>
        <View style={styles.menuGrid}>
          {menuItems.map((m) => (
            <Tappable
              accessibilityRole="button"
              key={m.key}
              onPress={() => onPressMenu(m.key)}
              style={styles.menuCell}
            >
              {typeof m.icon === 'string' ? (
                <Text style={styles.menuIcon}>{m.icon}</Text>
              ) : m.icon ? (
                <m.icon size={22} color={tk.text.medium} />
              ) : null}
              <Text
                style={styles.menuLabel}
                numberOfLines={1}
                maxFontSizeMultiplier={fontMultiplier}
              >
                {t(m.labelKey)}
              </Text>
            </Tappable>
          ))}
        </View>
      </View>
    </View>
  )

  const content = (
    <>
      <FadeSlideIn delay={40} offsetY={8}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting} numberOfLines={1}>
              {t(getGreetingKey())}，{userNickname || t('home.guest')}
            </Text>
            <Text style={styles.welcome}>{t('home.welcome')}</Text>
          </View>
          <View style={styles.headerRight}>
            <View
              style={[styles.dot, connected ? styles.dotOn : styles.dotOff]}
              accessibilityLabel={connected ? 'connected' : 'disconnected'}
            />
            <Tappable
              accessibilityRole="button"
              onPress={onOpenNotifications}
              style={styles.bellBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Bell size={ICON_SIZES.lg} color={tk.text.medium} />
              {unreadCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : String(unreadCount)}
                  </Text>
                </View>
              ) : null}
            </Tappable>
          </View>
        </View>
      </FadeSlideIn>

      <ErrorToast message={error && !nothingToShow ? error : null} />

      {error && nothingToShow ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorText}>{error}</Text>
          <Button
            variant="destructive"
            className="h-auto px-0"
            onPress={onRefresh}
            style={styles.errorRetry}
            accessibilityLabel={t('common.retry')}
          >
            <Text style={styles.errorRetryText}>{t('common.retry')}</Text>
          </Button>
        </View>
      ) : null}

      {discoverFirst ? discoverSection : null}
      {afterDiscover}
      {nothingToShow ? (
        <View style={styles.section}>
          <EmptyState
            icon={<BookOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
            title={t('home.progressEmpty')}
            actionLabel={t('nav.courses')}
            onAction={onNavigateCourses}
            colorScheme={colorScheme}
          />
        </View>
      ) : (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('home.learningProgress')}</Text>
            {firstProgress ? (
              <Tappable
                accessibilityRole="button"
                onPress={() => onPressProgress(firstProgress.courseId)}
              >
                <View style={styles.card}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {firstProgress.courseTitle || firstProgress.courseId}
                  </Text>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.round((firstProgress.progress ?? 0) * 100)}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.metaText}>
                    {t('home.progressLessons', {
                      completed: firstProgress.completedLessons,
                      total: firstProgress.totalLessons,
                    })}
                  </Text>
                </View>
              </Tappable>
            ) : (
              <EmptyState
                icon={<BookOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('home.progressEmpty')}
                actionLabel={t('nav.courses')}
                onAction={onNavigateCourses}
                colorScheme={colorScheme}
              />
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t('home.livePreview')}
              moreText={moreLabel}
              onMore={onNavigateLives}
              colorScheme={colorScheme}
              style={styles.sectionHeader}
            />
            {lives.length === 0 ? (
              <EmptyState
                icon={<Video size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('live.empty')}
                colorScheme={colorScheme}
              />
            ) : (
              lives.map((l, index) => (
                <FadeSlideIn key={l.id} delay={120 + index * 45} offsetY={10}>
                  <PressScale
                    accessibilityRole="button"
                    onPress={() => onPressLive(l.id)}
                    style={styles.cardSpacing}
                  >
                    <View style={styles.card}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {l.title}
                        </Text>
                        <View style={[styles.tag, l.isLive ? styles.tagLive : styles.tagUpcoming]}>
                          <Text style={[styles.tagText, l.isLive ? null : styles.tagUpcomingText]}>
                            {l.isLive ? t('live.ongoing') : t('live.upcoming')}
                          </Text>
                        </View>
                      </View>
                      {l.lecturerName ? (
                        <Text style={styles.metaText}>
                          {t('live.lecturer')}：{l.lecturerName}
                        </Text>
                      ) : null}
                      <Text style={styles.metaTertiary}>
                        {t('live.startAt')}：{l.startTimeText}
                      </Text>
                    </View>
                  </PressScale>
                </FadeSlideIn>
              ))
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader
              title={t('home.recommend')}
              moreText={moreLabel}
              onMore={onNavigateCourses}
              colorScheme={colorScheme}
              style={styles.sectionHeader}
            />
            {recommends.length === 0 ? (
              <EmptyState
                icon={<BookOpen size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('course.empty')}
                colorScheme={colorScheme}
              />
            ) : (
              recommends.map((c, index) => (
                <FadeSlideIn key={c.id} delay={120 + index * 45} offsetY={10}>
                  <PressScale
                    accessibilityRole="button"
                    onPress={() => onPressCourse(c.id)}
                    style={styles.cardSpacing}
                  >
                    <View style={styles.card}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {c.title}
                        </Text>
                        <Text style={styles.priceText}>
                          {c.isFree ? t('course.free') : `¥${c.price.toFixed(2)}`}
                        </Text>
                      </View>
                      <Text style={styles.metaText}>
                        {c.instructor} · {c.level} ·{' '}
                        {t('course.studentCount', { count: c.studentCount })}
                      </Text>
                    </View>
                  </PressScale>
                </FadeSlideIn>
              ))
            )}
          </View>
        </>
      )}

      {!discoverFirst ? discoverSection : null}
    </>
  )

  if (embedded) {
    return <View style={styles.embedded}>{content}</View>
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={{ paddingBottom: rnSpacingFor.pageBottom }}
    >
      {content}
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 页面背景必须用 surface.bg(明暗自适应);gray[100] 是明暗同值浅灰(#f5f5f5),暗色下会铺白底
    container: { flex: 1, backgroundColor: tk.surface.bg },
    /** 嵌进宿主 ScrollView 时只排内容,不再生成第二层滚动/背景 */
    embedded: { width: '100%' },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: HOME_PAGE_GUTTER_X_PX,
      paddingTop: rnSpacing.lg,
    },
    headerLeft: { flex: 1 },
    headerRight: { flexDirection: 'row', alignItems: 'center' },
    greeting: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    welcome: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
    },
    dot: { marginRight: rnSpacing.sm, width: 8, height: 8, borderRadius: rnRadiusFor.tiny },
    dotOn: { backgroundColor: tk.success.DEFAULT },
    dotOff: { backgroundColor: tk.text.secondary },
    bellBtn: { position: 'relative', padding: rnSpacing.xs },
    badge: {
      position: 'absolute',
      right: -4,
      top: -4,
      minWidth: 16,
      height: 16,
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.danger.DEFAULT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.surface.onBrand,
    },
    errorWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: rnSpacing.md,
      marginHorizontal: HOME_PAGE_GUTTER_X_PX,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.error.bg,
    },
    errorText: { flex: 1, fontSize: rnType.bodySm.size, color: tk.danger.deepText },
    errorRetry: {
      marginLeft: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.danger.DEFAULT,
    },
    errorRetryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.onBrand,
    },
    section: { paddingHorizontal: HOME_PAGE_GUTTER_X_PX, marginTop: rnSpacing['2xl'] },
    // 「发现」是入口区里唯一没有卡片底的板块，和下方 AI 卡/进度卡读成两层底；
    // 这里给它同款 surface.card 白底与圆角，标题和 3×3 宫格一起收进卡内。
    // 卡片左右边线与 AI 卡/输入区/TabBar 统一走 home-layout-spec 的 10dp 页面留白；
    // 卡内边距走 HOME_CARD_PADDING_PX(12dp)，不再另写 16dp。
    discoverCard: {
      ...cardSurface(tk),
      padding: HOME_CARD_PADDING_PX,
      overflow: 'hidden',
    },
    /* 金色微光装饰层:absoluteFill + 同圆角,pointerEvents none,只做"光"不做底 */
    discoverGlow: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.glow.goldSoft,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: rnSpacing['sm-loose'],
    },
    sectionTitle: {
      marginBottom: rnSpacing['sm-loose'],
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      padding: HOME_CARD_PADDING_PX,
      // 暗色下 surface.light 是 #262626、页面底 #242424,只差 2 阶卡片融进背景;
      // surface.card 亮色同为白、暗色降到 #1A1A1A(与 web 暗色 --color-card 同值),层次才成立。
      // 不再叠 1px 硬边框:底色已分区,描边会把卡片读成"凹下去的洞"
    },
    cardSpacing: { marginTop: rnSpacing['sm-loose'] },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    tag: {
      marginLeft: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
    },
    tagLive: { backgroundColor: tk.danger.DEFAULT },
    tagUpcoming: { backgroundColor: tk.warning.DEFAULT },
    tagText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.onBrand,
    },
    // 直播标签红底(#dc2626)压白字;预告标签黄底(#f59e0b)上白字对比不足,
    // 用专为 amber 底校准的 onAmber(#5c230e,明暗同值,对比≥4.5),不再硬编码近黑。
    tagUpcomingText: { color: tk.warning.onAmber },
    metaText: { marginTop: rnSpacing.xs, fontSize: rnType.bodySm.size, color: tk.text.secondary },
    metaTertiary: { marginTop: rnSpacing.xs, fontSize: rnType.label.size, color: tk.text.medium },
    priceText: {
      marginLeft: rnSpacing.sm,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    progressBar: {
      marginTop: rnSpacing['sm-loose'],
      height: HOME_PROGRESS_BAR_HEIGHT_PX,
      borderRadius: rnRadiusFor.tiny,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    progressFill: { height: HOME_PROGRESS_BAR_HEIGHT_PX, backgroundColor: tk.success.DEFAULT },
    menuGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    menuCell: {
      width: '33.333%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing['md-loose'],
      paddingHorizontal: rnSpacing['xs-loose'],
      gap: rnSpacing.sm,
    },
    menuIcon: { fontSize: GLYPH_BOX_SIZES.xs, lineHeight: rnType.subtitle.lineHeight },
    menuLabel: { fontSize: rnType.bodySm.size, color: tk.text.secondary, textAlign: 'center' },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
