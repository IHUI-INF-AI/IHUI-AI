// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'

import { AppImage } from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
export interface UserInfoCardProps {
  /** 头像 URL */
  avatar: string
  nickname: string
  bio?: string
  followingCount: number
  fansCount: number
  isFollowing?: boolean
  /** 邮箱(自用资料页语义) */
  email?: string
  /** 手机号 */
  phone?: string
  /** 底部 slot(用于自定义额外内容) */
  footer?: ReactNode
  onPress?: () => void
  onFollowPress?: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * UserInfoCard — 社交资料卡(跨端共享,经 `@ihui/rn-app` 出口递出)。
 *
 * 纯展示组件:头像 + 昵称 + 简介 + 关注/粉丝数 + 关注按钮(实底/描边双态)。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 *
 * ⚠️ 它与 `apps/miniapp-taro/src/components/UserInfoCard.tsx` **同名不同物**:那一端吃的是
 * 等级/成长值/智汇值/退订(会员钱包卡,其 RN 同物是 `apps/mobile-rn/src/components/UserInfoCard.tsx`,
 * 两端共用 `@ihui/shared/ui/user-info-card-spec`);本组件吃的是 followingCount/fansCount/isFollowing,
 * 小程序端没有任何一端渲染它(唯一消费点是 SharedDemoScreen 的组件陈列)。
 * 所以"两端界面没对齐"的账不该记在它和小程序会员卡之间 —— 跨端对账门按文件名 + 出口指向
 * 把它们配成了一对,是一条假配对。
 */
export function UserInfoCard({
  avatar,
  nickname,
  bio,
  followingCount,
  fansCount,
  isFollowing = false,
  email,
  phone,
  footer,
  onPress,
  onFollowPress,
  colorScheme = 'light',
}: UserInfoCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hasContact = Boolean(email || phone)

  const inner = (
    <Fragment>
      <View style={styles.userRow}>
        <View style={styles.avatar}>
          {avatar ? (
            <AppImage source={{ uri: avatar }} style={styles.avatarImg} />
          ) : (
            <Text style={styles.avatarText}>{nickname.trim() ? avatarInitial(nickname) : 'U'}</Text>
          )}
        </View>
        <View style={styles.userMeta}>
          <Text style={styles.nickname}>{nickname}</Text>
          {bio ? (
            <Text style={styles.bio} numberOfLines={2}>
              {bio}
            </Text>
          ) : null}
        </View>
      </View>

      {hasContact ? (
        <View style={styles.contactRow}>
          {phone ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>手机</Text>
              <Text style={styles.contactValue}>{phone}</Text>
            </View>
          ) : null}
          {email ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>邮箱</Text>
              <Text style={styles.contactValue}>{email}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.statsRow}>
        <View style={styles.statCell}>
          <Text style={styles.statValue}>{followingCount}</Text>
          <Text style={styles.statLabel}>关注</Text>
        </View>
        <View style={styles.statCell}>
          <Text style={styles.statValue}>{fansCount}</Text>
          <Text style={styles.statLabel}>粉丝</Text>
        </View>
        <View style={styles.statSpacer} />
        {onFollowPress ? (
          // 按压态样式**不得写在 Pressable 的 style 上**(守门 131 那一型):Pressable 注册过
          // cssInterop,函数形态声明被 `{ ...declaration }` 清成 `{}`,整份内联样式静默消失。
          // 外层在 statsRow(row + alignItems center)里只 hug 内容,盒子尺寸由内层决定 ⇒ 同尺寸。
          <Pressable accessibilityRole="button" onPress={onFollowPress}>
            {({ pressed }) => (
              <View
                style={[
                  isFollowing ? styles.followBtnOutline : styles.followBtn,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={isFollowing ? styles.followBtnOutlineText : styles.followBtnText}>
                  {isFollowing ? '已关注' : '+ 关注'}
                </Text>
              </View>
            )}
          </Pressable>
        ) : null}
      </View>

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Fragment>
  )

  if (onPress) {
    return (
      // 同上:卡面档(底色/描边/圆角/padding/gap)落到内层 View 的数组形态。
      // gap 仍作用在同一批子元素上(内层 View 就是这些子元素的父),外层是 Pressable 时
      // 与下面那条纯 View 分支渲染出逐字节相同的盒子 —— 两条分支本来就同用 styles.card。
      <Pressable accessibilityRole="button" onPress={onPress}>
        {({ pressed }) => (
          <View style={[styles.card, pressed ? styles.pressed : null]}>{inner}</View>
        )}
      </Pressable>
    )
  }
  return <View style={styles.card}>{inner}</View>
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      backgroundColor: tk.surface.card,
      // 角色档 card → lg(8)。用户定档"卡片类一律 lg,不得在任一端单独取 xl/2xl"。
      // 同名元素在 apps/mobile-rn 那一份里本就是 lg(8)、小程序端根容器是 rounded-lg(8),
      // 这一份写 2xl(16) 会让同一个 UserInfoCard 在两个屏上长成两张脸。
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.md,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    pressed: { opacity: 0.6 },
    userRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarImg: { width: 48, height: 48, borderRadius: rnRadius['2xl'] },
    avatarText: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    userMeta: { flex: 1, gap: rnSpacing.xs },
    nickname: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    bio: { fontSize: rnType.body.size, color: tk.text.secondary },
    contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.lg },
    contactItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    contactLabel: { fontSize: rnType.body.size, color: tk.text.secondary },
    contactValue: { fontSize: rnType.body.size, color: tk.text.primary },
    statsRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xl'] },
    statCell: { gap: rnSpacing.xs },
    statValue: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statLabel: { fontSize: rnType.caption.size, color: tk.text.secondary },
    statSpacer: { flex: 1 },
    followBtn: {
      backgroundColor: tk.brand.cta,
      // 角色档 control(按钮)→ sm(4),与 apps/mobile-rn 那一份的登录/充值钮同档
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
    },
    followBtnOutline: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: tk.border.medium,
      // 角色档 control(按钮)→ sm(4),与实底态 followBtn 同档(两态必须同形)
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
    },
    followBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    followBtnOutlineText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    footer: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
