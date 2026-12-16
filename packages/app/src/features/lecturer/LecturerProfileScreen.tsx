// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { Eye, PlayCircle } from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor, rnRadiusFor } from '@ihui/design-tokens'
import type { LecturerProfileScreenProps, LiveLecturerChannelItem } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'

import { badgeTextStyle, badgeBox, cardSurface, AppImage } from '@ihui/ui-native'
export type { LecturerProfileScreenProps, LiveLecturerChannelItem }

/** 详情页头像边长(web `h-20 w-20`) */
const AVATAR_SIZE = 80
/** 「直播中」角标的小圆点直径(web `h-1.5 w-1.5`) */
const LIVE_DOT_SIZE = 6

/**
 * LecturerProfileScreen 直播讲师详情(共享层)
 *
 * 2026-10-28 立,承载 web `/lecturers/[id]`
 * (apps/web/app/(main)/lecturers/[id]/PageClient.tsx):
 * - 结构:返回行 → 讲师卡(头像 80 / 姓名 / 头衔 / 简介保留换行)
 *   → 「讲师课程」区(频道卡:封面 + 直播中角标 + 标题 + 讲师名 + 观看数)
 * - 两段取数分开:讲师本体与频道是两个独立端点,故**两套状态**
 *   (`loading`/`error` 管本屏主体,`channelsLoading`/`channelsError` 只管课程区);
 *   web 也是两个 query,不把它们耦合成一个 loading 才不会「课程慢把整页拖白」
 * - 不存在 vs 失败:后端 `GET /api/live/lecturers/:id` 查不到是 **404 + error**,
 *   宿主归一后传 `lecturer === null && error === ''`,本屏渲染「讲师不存在」;
 *   有 `error` 才是真失败(可重试)。两格分开,不拿「不存在」骗用户点重试
 * - 平台无关:取数/导航由 wrapper 注入;频道点击经 `onOpenChannel` 上抛(web 跳 `/live/[id]`)
 * - 样式:getTokens(colorScheme) 语义 token(零 hex),间距走 rnSpacing/rnType/rnRadius
 * - i18n:lecturer.*(与 web 词包同键,zh-CN 取自 web 中文)+ common.retry
 */
export function LecturerProfileScreen({
  t,
  lecturer,
  channels,
  loading,
  channelsLoading = false,
  error,
  channelsError = '',
  onBack,
  onRetry,
  onRetryChannels,
  onOpenChannel,
  colorScheme = 'light',
}: LecturerProfileScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /** 返回行常驻:三种状态都留一条退路(web 的 notFound 分支也带「返回讲师列表」) */
  const backRow = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('lecturer.backToList')} colorScheme={colorScheme} />
      <Text>{lecturer?.name ?? t('lecturer.title')}</Text>
    </PageShell.Header>
  )

  if (loading && !lecturer) {
    return (
      <PageShell style={styles.container} header={backRow}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('lecturer.courses')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="lecturer-hero"
        />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && !lecturer) {
    return (
      <PageShell style={styles.container} header={backRow}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('lecturer.courses')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="lecturer-hero"
        />
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (!lecturer) {
    return (
      <PageShell style={styles.container} header={backRow}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('lecturer.courses')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="lecturer-hero"
        />
        <ErrorState message={t('lecturer.notFound')} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  return (
    <PageShell style={styles.container} header={backRow}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('lecturer.courses')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="lecturer-hero"
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profileCard}>
          {lecturer.avatar ? (
            <AppImage source={{ uri: lecturer.avatar }} style={styles.profileAvatar} />
          ) : (
            <View style={[styles.profileAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarFallbackText}>{lecturer.name.slice(0, 1)}</Text>
            </View>
          )}
          <View style={styles.profileBody}>
            <Text style={styles.profileName}>{lecturer.name}</Text>
            {lecturer.title ? <Text style={styles.profileTitle}>{lecturer.title}</Text> : null}
            {lecturer.intro ? <Text style={styles.profileIntro}>{lecturer.intro}</Text> : null}
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('lecturer.courses')}</Text>

        {channelsLoading ? (
          <ScreenSkeleton variant="card" count={2} colorScheme={colorScheme} />
        ) : channelsError ? (
          <ErrorState
            message={channelsError}
            onRetry={onRetryChannels ?? onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : channels.length === 0 ? (
          <EmptyState glyph="◎" title={t('lecturer.noCourses')} colorScheme={colorScheme} />
        ) : (
          channels.map((channel) => (
            <ChannelCard
              key={channel.id}
              t={t}
              channel={channel}
              tk={tk}
              styles={styles}
              onPress={onOpenChannel ? () => onOpenChannel(channel) : undefined}
              colorScheme={colorScheme}
            />
          ))
        )}
      </ScrollView>
    </PageShell>
  )
}

/* ── 私有:频道卡(封面 + 直播中角标 + 标题 + 讲师名 + 观看数) ── */

function ChannelCard({
  t,
  channel,
  tk,
  styles,
  onPress,
  colorScheme,
}: {
  t: LecturerProfileScreenProps['t']
  channel: LiveLecturerChannelItem
  tk: AppThemeTokens
  styles: ReturnType<typeof createStyles>
  onPress?: () => void
  colorScheme: 'light' | 'dark'
}) {
  return (
    <PressableCard style={styles.channelCard} onPress={onPress} colorScheme={colorScheme}>
      <View style={styles.coverWrap}>
        {channel.coverImage ? (
          <AppImage source={{ uri: channel.coverImage }} style={styles.cover} resizeMode="cover" />
        ) : (
          <View style={[styles.cover, styles.coverPlaceholder]}>
            <PlayCircle size={ICON_SIZES['4xl']} color={tk.text.secondary} strokeWidth={1.5} />
          </View>
        )}
        {channel.isLive ? (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>{t('lecturer.liveNow')}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.channelBody}>
        <Text style={styles.channelTitle} numberOfLines={2}>
          {channel.title}
        </Text>
        <Text style={styles.channelLecturer} numberOfLines={1}>
          {channel.lecturerName ?? t('lecturer.unknownLecturer')}
        </Text>
        <View style={styles.channelMetaRow}>
          <Eye size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
          <Text style={styles.channelMeta}>
            {t('lecturer.viewCount', { count: channel.viewCount })}
          </Text>
        </View>
      </View>
    </PressableCard>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 返回行 */
    headerTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    scroll: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    /* 讲师卡 */
    profileCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.md,
      padding: rnSpacing.md,
    },
    /* 头像框禁圆禁胶囊(李总定档,门 344 R37):取最大圆角档 hero(16) < 短边一半,圆角方块而非正圆 */
    profileAvatar: {
      width: AVATAR_SIZE,
      height: AVATAR_SIZE,
      borderRadius: rnRadiusFor.hero,
      backgroundColor: tk.surface.muted,
    },
    avatarFallback: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarFallbackText: {
      fontSize: rnType.displayXl.size,
      lineHeight: rnType.displayXl.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    /* flexShrink 不可省:长姓名/长简介必须压缩这一列,而不是把头像挤出卡外 */
    profileBody: {
      flex: 1,
      flexShrink: 1,
      gap: rnSpacing.xs,
    },
    profileName: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    profileTitle: {
      fontSize: rnType.label.size,
      color: tk.brandAccent.deep,
    },
    profileIntro: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    sectionTitle: {
      marginTop: rnSpacing.lg,
      marginBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    /* 频道卡 */
    channelCard: {
      ...cardSurface(tk),
      marginBottom: rnSpacing.md,
      overflow: 'hidden',
    },
    coverWrap: {
      height: 132,
      backgroundColor: tk.surface.muted,
    },
    cover: {
      width: '100%',
      height: '100%',
    },
    coverPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    liveBadge: {
      ...badgeBox,
      position: 'absolute',
      top: rnSpacing.sm,
      left: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      backgroundColor: tk.danger.DEFAULT,
    },
    liveDot: {
      width: LIVE_DOT_SIZE,
      height: LIVE_DOT_SIZE,
      borderRadius: LIVE_DOT_SIZE / 2,
      backgroundColor: tk.surface.card,
    },
    liveBadgeText: {
      ...badgeTextStyle,
      color: tk.surface.onBrand,
    },
    channelBody: {
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    channelTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    channelLecturer: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    channelMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    channelMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  } satisfies Record<string, ViewStyle | TextStyle | ImageStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
