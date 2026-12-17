// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import type { ProfileScreenProps, SharedUserStatistics } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ChevronRight, LogOut, Mail, Phone } from 'lucide-react-native'
import { useFontMultiplier } from '../../components/MoreLink'
import { ScreenSkeleton } from '../../components/ScreenStates'
import { isCapabilityOff, resolveOptionalPort } from '../../host/ports'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
  rnRadius,
  GLYPH_BOX_SIZES,
} from '@ihui/design-tokens'
import {
  groupedListCardStyle,
  groupedListRowStyle,
  groupedListSectionTitle,
} from '../../components/grouped-list/GroupedList'
import { ErrorToast } from '../../components/ErrorToast'

import {
  badgeBox,
  cardSurface,
  cardSurfaceRaised,
  Button,
  AppImage,
  Tappable,
  badgeTextStyle,
} from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
/**
 * ProfileScreen — 跨端共享「个人资料」页。
 *
 * 平台无关:数据(user/stats/orderCount)、状态(loading/error)、导航(onNavigate/onLogout/onBack)
 * 全部通过 props 注入,组件只负责渲染。web/RN wrapper 各自实现数据获取与导航。
 * 配色:由 colorScheme prop('light' | 'dark',默认 'light')经 getTokens 解析为明/暗 token 集。
 *
 * 页头归属(2026-09-27,双层页头收敛,同 SettingsScreen 先例):本组件**不渲染内置页头/返回键**,
 * 页头(标题 + 返回 + 右侧动作)由宿主提供 —— RN 端生产页(apps/mobile-rn/src/screens/ProfileScreen.tsx)
 * 渲染 NavBar(标题 + 反馈 + Drawer 菜单入口),demo 页(SharedDemoScreen)有常驻 tab 栏。
 * 此前组件自带 BackChevron + 标题,在生产页里悬在滚动区中段、与宿主 NavBar 同屏两条返回键
 * (守门 102 GA7 / 守门 145 DH2 判定型)。onBack 仍留在 ProfileScreenProps 契约中
 * (packages/types,本轮不可改),运行时不再消费。
 */
/**
 * 统计加载失败时是否要渲染常驻可操作提示条。
 *
 * 抽成纯函数而不是留在 JSX 里，只为把判据钉进单测（渲染与测试共用同一份，不抄第二遍）：
 * 2026-12-15 真机取证——登录态过期后统计接口 401 被会话层隔离，共享屏的错误提示走
 * 4 秒即消的 ErrorToast，4 秒后屏上只剩一排 '--'，没有任何可点的恢复入口。
 *
 * 三个条件缺一不可：`onRetryStats`（宿主愿意接动作；web 端不传即零影响）、
 * `stats === null`（从没拿到过统计，不是"有旧值只是这次刷新失败"）、`error`（有话说）。
 */
export function shouldShowStatsErrorBar(args: {
  onRetryStats?: () => void
  stats: unknown
  error?: string
}): boolean {
  return Boolean(args.onRetryStats) && args.stats === null && Boolean(args.error)
}

export function ProfileScreen({
  t,
  user,
  stats,
  orderCount = 0,
  loading = false,
  error = '',
  onRetryStats,
  retryLabel,
  menuSections = [],
  onNavigate,
  onLogout,
  onToast,
  realnameStatus,
  identityTags = [],
  onAvatarPress,
  colorScheme = 'light',
  userExtra,
  quickActions,
  children,
}: ProfileScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  const fontMultiplier = useFontMultiplier()
  /**
   * 系统字号放大到该档时六项统计不再硬压一行:3×2 分栏,标签完整不折半行。
   * 2026-12-12 实测(模拟器 1080×2400/420dpi,font_scale=1.3):六列每列约 68dp,
   * 减去 cell 内边距后可用约 60dp,而「我的课程」四字 @12dp×1.3≈62dp ⇒ 必折成
   * 「我的课/程」。旧阈值 1.5 让 1.3 倍这一档落在两种坏形态之间(折行但仍是六列)。
   */
  const largeText = fontMultiplier >= 1.25
  // 端口闸:导航缺省时不再 `?.()` 静默吞掉点击;能提示就把原因上屏,提示腿也缺省则保持可见降级。
  const navigate = resolveOptionalPort(onNavigate)
  const toast = resolveOptionalPort(onToast)
  // 实名徽标配色(见 realnameBadgeTone;取不到状态 ⇒ null ⇒ 不渲染,不猜默认态)
  const badgeTone = realnameStatus ? realnameBadgeTone(tk, realnameStatus) : null

  if (loading) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }

  const statsCells = buildStatsCells(t, stats, orderCount)
  const showStatsError = shouldShowStatsErrorBar({ onRetryStats, stats, error })

  return (
    <View style={styles.container}>
      {/* 阻断态常驻错误条已经承载同一条信息和恢复动作时,4 秒即消的顶部 toast 让位,
          避免同一句话连说两遍;web 端不传 onRetryStats,showStatsError 恒为 false,行为不变。 */}
      {error && !showStatsError ? <ErrorToast message={error} /> : null}

      <View style={styles.body}>
        <View style={styles.userCard}>
          <View style={styles.userHeader}>
            {onAvatarPress ? (
              <Tappable
                style={styles.avatar}
                onPress={onAvatarPress}
                accessibilityRole="button"
                accessibilityLabel={t('profile.avatarA11y')}
              >
                {renderAvatar(user?.avatar, user?.nickname, styles)}
              </Tappable>
            ) : (
              <View style={styles.avatar}>
                {renderAvatar(user?.avatar, user?.nickname, styles)}
              </View>
            )}
            <View style={styles.userMeta}>
              <View style={styles.nicknameRow}>
                <Text style={styles.nickname}>{user?.nickname || t('profile.nickname')}</Text>
              </View>
              {identityTags.length > 0 ? (
                <View style={styles.identityRow}>
                  {identityTags.map((tag) => {
                    const tone = identityTone(tk, tag.tone)
                    return (
                      <View key={tag.text} style={[styles.identityTag, tone.container]}>
                        <Text style={[styles.identityTagText, tone.text]}>{tag.text}</Text>
                      </View>
                    )
                  })}
                </View>
              ) : null}
              {user?.email ? (
                <View style={styles.subTextRow}>
                  <Mail size={ICON_SIZES.sm} color={tk.text.medium} />
                  <Text style={styles.subText} numberOfLines={1} ellipsizeMode="tail">
                    {user.email}
                  </Text>
                </View>
              ) : null}
              {user?.phone ? (
                <View style={styles.subTextRow}>
                  <Phone size={ICON_SIZES.sm} color={tk.text.medium} />
                  <Text style={styles.subText} numberOfLines={1}>
                    {formatPhone(user.phone)}
                  </Text>
                </View>
              ) : null}
              {/* 实名状态单独成行并带「实名认证」前缀:昵称旁只放会员身份,避免两个灰 chip
                  被读成同一类标签(admin 的「普通用户」尤其容易误解)。 */}
              {badgeTone && realnameStatus ? (
                <View style={styles.realnameRow}>
                  <Text style={styles.realnameLabel}>{t('realNameAuth.title')}</Text>
                  <View style={[styles.realnameBadge, badgeTone.container]}>
                    <Text style={[styles.realnameBadgeText, badgeTone.text]}>
                      {t(`realNameAuth.status_${realnameStatus}`)}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
          {userExtra ? <View style={styles.userExtraSlot}>{userExtra}</View> : null}
        </View>

        <View style={[styles.statsGrid, largeText && styles.statsGridLarge]}>
          {statsCells.map((cell) => (
            <View key={cell.key} style={styles.statsCell}>
              <Text
                style={styles.statsValue}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {cell.value}
              </Text>
              <Text style={styles.statsLabel} numberOfLines={2}>
                {cell.label}
              </Text>
            </View>
          ))}
        </View>

        {/* 统计取不到时不能只留一排 '--':错误提示走的是 4 秒即消的 toast,页面本身没有任何
            可点的恢复入口(2026-12-15 真机取证:登录态过期后统计接口 401 被会话层隔离,
            屏上长期只剩横杠)。只在宿主给了 onRetryStats 时渲染,web 端不传即保持既有行为。 */}
        {showStatsError ? (
          <View style={styles.errorBar} accessibilityRole="alert">
            <Text style={styles.errorText} numberOfLines={2}>
              {error}
            </Text>
            <Button
              variant="ghost"
              size="mini"
              style={styles.errorRetry}
              onPress={() => onRetryStats?.()}
              accessibilityLabel={retryLabel ?? t('profile.clickRetry')}
            >
              <Text style={styles.errorRetryText}>{retryLabel ?? t('profile.clickRetry')}</Text>
            </Button>
          </View>
        ) : null}

        {quickActions ? <View style={styles.quickActionsSlot}>{quickActions}</View> : null}

        {menuSections.map((section) => (
          <View key={section.title} style={styles.menuSection}>
            <View style={styles.sectionHead}>
              <View style={styles.sectionAccent} />
              <Text style={styles.sectionTitle}>{section.title}</Text>
            </View>
            <View style={styles.menuCard}>
              {section.items.map((item) => (
                <Tappable
                  accessibilityRole="button"
                  key={item.key}
                  style={styles.menuItem}
                  onPress={() => {
                    if (isCapabilityOff(navigate)) {
                      if (!isCapabilityOff(toast)) {
                        toast(t('common.failed'), { kind: 'error' })
                      }
                      return
                    }
                    navigate(item.key)
                  }}
                >
                  {typeof item.icon === 'string' ? (
                    <Text style={styles.menuIcon}>{item.icon}</Text>
                  ) : item.icon ? (
                    <item.icon size={ICON_SIZES.xl} color={tk.text.primary} />
                  ) : null}
                  <Text style={styles.menuLabel}>{item.label}</Text>
                  {item.value ? (
                    <Text style={styles.menuValue} numberOfLines={1}>
                      {item.value}
                    </Text>
                  ) : null}
                  <ChevronRight
                    size={Math.round(ICON_SIZES.md * fontMultiplier)}
                    color={tk.text.secondary}
                  />
                </Tappable>
              ))}
            </View>
          </View>
        ))}

        {children ? <View style={styles.childrenSlot}>{children}</View> : null}

        {onLogout ? (
          <Button
            variant="secondary"
            size="md"
            style={styles.logoutBtn}
            onPress={onLogout}
            accessibilityLabel={t('profile.logout')}
          >
            <LogOut size={ICON_SIZES.md} color={tk.danger.deepText} />
            <Text style={styles.logoutText}>{t('profile.logout')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )
}

/** 11 位手机号按 3-4-4 分组,让联系方式在窄屏上更易扫读;非大陆手机号原样返回 */
function formatPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, '')
  return /^1\d{10}$/.test(digits)
    ? `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`
    : phone
}

/** 头像:有服务端图就渲染图,否则渲染昵称首字母(保持既有降级) */
function renderAvatar(
  avatar: string | null | undefined,
  nickname: string | undefined,
  styles: ReturnType<typeof createStyles>,
) {
  if (avatar) {
    return <AppImage source={{ uri: avatar }} style={styles.avatarImage} />
  }
  // 空昵称沿用本屏历史语义 'U'(User 缩写);非空走共享判据(跳过「[官方]」这类符号前缀)
  return <Text style={styles.avatarText}>{nickname ? avatarInitial(nickname) : 'U'}</Text>
}

/** 身份标签配色:vip 用品牌强调档,其余走中性档(只用既有令牌) */
function identityTone(tk: AppThemeTokens, tone?: 'vip' | 'admin' | 'normal') {
  if (tone === 'vip') {
    return {
      container: { backgroundColor: tk.surface.muted },
      text: { color: tk.brandAccent.deep },
    }
  }
  return {
    container: { backgroundColor: tk.surface.muted },
    text: { color: tk.text.secondary },
  }
}

type RealnameStatus = NonNullable<ProfileScreenProps['realnameStatus']>

/**
 * 实名徽标配色(只用既有令牌,不新增色值/不做发光):
 * - verified(后端 approved) = 品牌强调档:surface.muted 底 + brandAccent.deep 字
 * - pending = 警告档:warning.amberLight 底 + warning.amberText 字(审核中是过程态,不再与未认证同灰)
 * - rejected = 错误档:error.bg 底 + error.text 字
 * - unverified(unknown 同档)= 中性档:surface.muted 底 + text.tertiary 字
 */
function realnameBadgeTone(tk: AppThemeTokens, status: RealnameStatus) {
  if (status === 'verified') {
    return {
      container: { backgroundColor: tk.surface.muted },
      text: { color: tk.brandAccent.deep },
    }
  }
  if (status === 'pending') {
    return {
      container: { backgroundColor: tk.warning.amberLight },
      text: { color: tk.warning.amberText },
    }
  }
  if (status === 'rejected') {
    return {
      container: { backgroundColor: tk.error.bg },
      text: { color: tk.error.onBg },
    }
  }
  return {
    container: { backgroundColor: tk.surface.muted },
    text: { color: tk.text.medium },
  }
}

/** 一格读数:未取到渲染 '--',不把「请求失败/没取到」压成 0 */
function cellText(v: number | null | undefined): string {
  return v === null || v === undefined || !Number.isFinite(v) ? '--' : String(v)
}

function buildStatsCells(
  t: ProfileScreenProps['t'],
  stats: SharedUserStatistics | null | undefined,
  orderCount: number | null | undefined,
) {
  return [
    { key: 'courses', label: t('profile.myCourses'), value: cellText(stats?.courseCount) },
    { key: 'favorites', label: t('profile.myFavorites'), value: cellText(stats?.favoriteCount) },
    { key: 'following', label: t('community.follow'), value: cellText(stats?.followingCount) },
    { key: 'fans', label: t('community.follower'), value: cellText(stats?.fansCount) },
    { key: 'orders', label: t('profile.myOrders'), value: cellText(orderCount) },
    { key: 'points', label: t('wallet.points'), value: cellText(stats?.points) },
  ]
}

function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    /** 统计加载失败的常驻提示:位于 body 内,水平内距由 body 的 pagePadX 统一提供 */
    errorBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.error.bg,
    },
    errorText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.error.onBg,
    },
    // button-exempt: 错误提示条内嵌重试胶囊，error 语义色
    errorRetry: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.error.onBg,
    },
    errorRetryText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.error.bg,
    },
    body: {
      paddingHorizontal: rnSpacingFor.pagePadX,
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    userCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card, // 原 10,R1 吸附至 lg(8)
      // 暗色下 surface.light(#262626) 与页底(#242424)只差 2 阶,卡片融进背景;
      // surface.card 暗色 #1A1A1A 才有分层。底色已分区,不再叠 1px 透明描边占位。
      gap: rnSpacing.md,
    },
    /** 头像 + 昵称/身份/联系方式一行;userExtra 另起一行,避免动作行被挤压在头像右侧半栏 */
    userHeader: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarImage: {
      width: 56,
      height: 56,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
    },
    avatarText: {
      fontSize: rnType.displayXl.size,
      lineHeight: rnType.displayXl.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    userMeta: { flex: 1, gap: rnSpacing.xs },
    /** 用户卡内附加区(宿主注入账户动作);宽度撑满,动作行由宿主自行排版 */
    userExtraSlot: { width: '100%' },
    identityRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    identityTag: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
    },
    identityTagText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    nicknameRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    nickname: {
      flexShrink: 1,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    realnameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing['2xs'],
    },
    realnameLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    realnameBadge: {
      ...badgeBox,
    },
    realnameBadgeText: {
      ...badgeTextStyle,
    },
    subTextRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    subText: {
      flexShrink: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    /** 六项账户数据压成一行白卡:两行大灰块会占掉首屏,而这里只是状态摘要不是主内容 */
    statsGrid: {
      ...cardSurfaceRaised(tk),
      flexDirection: 'row',
      alignItems: 'stretch',
      // 2026-12-15:6 项挤一行时每格约 56dp,英文档 "Following" 被硬拆成
      // "Followin"+换行 "g"(RN 对无空格长词按字符断行)。统一改 3×2,
      // 中英日韩同一套几何,不再按语言分叉;大字模式只额外加行距与内距。
      flexWrap: 'wrap',
      paddingVertical: rnSpacing.md,
    },
    /** 大字号档:3×2 已是默认几何,这里只补行距与内距,避免 6 格贴在一起看不清。 */
    statsGridLarge: {
      paddingHorizontal: rnSpacing.sm,
      rowGap: rnSpacing.md,
      paddingVertical: rnSpacing.lg,
    },
    statsCell: {
      flexBasis: '33.333%',
      flexGrow: 0,
      flexShrink: 0,
      minWidth: 0,
      alignItems: 'center',
      paddingHorizontal: rnSpacing['2xs'],
      paddingVertical: rnSpacing.xs,
    },
    /** 统计之后的快捷入口区(会员/创作之前,保证高频路径在首屏) */
    quickActionsSlot: { width: '100%' },
    /** 菜单分节之后的附加区(会员权益/创作内容);分节间距由 body 的 gap 提供 */
    childrenSlot: { width: '100%', gap: rnSpacing.md },
    statsValue: {
      fontSize: rnType.titleLg.size,
      lineHeight: rnType.titleLg.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      fontVariant: ['tabular-nums'],
      color: tk.text.primary,
    },
    statsLabel: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    menuSection: { gap: rnSpacing.sm },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    sectionAccent: {
      width: 3,
      height: rnSpacing.lg,
      borderRadius: rnRadiusFor.tiny,
      flexShrink: 0,
      backgroundColor: tk.brandAccent.deep,
    },
    // 与设置页同一口径:标题的字号/颜色只由工厂给(改一处两屏同变;字重走默认 400)
    sectionTitle: groupedListSectionTitle(tk),
    // 与设置页同一套:分组卡片 + 行壳全部来自 grouped-list 工厂(改一处全端同变)
    menuCard: groupedListCardStyle(),
    menuItem: { ...groupedListRowStyle(tk, colorScheme), gap: rnSpacing['sm-loose'] },
    menuIcon: { fontSize: GLYPH_BOX_SIZES.xs, lineHeight: GLYPH_BOX_SIZES.xs },
    menuLabel: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    menuValue: {
      maxWidth: '45%',
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    logoutBtn: {
      marginTop: rnSpacing.sm,
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['md-loose'],
    },
    logoutText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
