// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

import { AppImage } from '@ihui/ui-native'
export interface BusinessCardProps {
  /** 头像 URL */
  avatar: string
  name: string
  /** 职位 */
  title: string
  company: string
  phone?: string
  email?: string
  /** 微信号 */
  wechat?: string
  /** 位置 */
  location?: string
  /** 个人简介 */
  bio?: string
  /** 二维码 URL(若有则显示二维码图标,点击放大) */
  qrCode?: string
  /** 多动作按钮 slot(替代单一 onContactPress,支持发送好友/保存相册/编辑名片等多个按钮) */
  actions?: ReactNode
  onPress?: () => void
  onContactPress?: () => void
  colorScheme?: 'light' | 'dark'
}

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || 'U'
}

/**
 * BusinessCard — 商务名片卡(跨端共享)。
 *
 * 纯展示组件:头像(圆角)+ 姓名 + 职位 + 公司 + 联系方式 + 联系按钮。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 */
export function BusinessCard({
  avatar,
  name,
  title,
  company,
  phone,
  email,
  wechat,
  location,
  bio,
  qrCode,
  actions,
  onPress,
  onContactPress,
  colorScheme = 'light',
}: BusinessCardProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hasContact = Boolean(phone || email || wechat)

  const inner = (
    <Fragment>
      <View style={styles.userRow}>
        <View style={styles.avatar}>
          {avatar ? (
            <AppImage source={{ uri: avatar }} style={styles.avatarImg} />
          ) : (
            <Text style={styles.avatarText}>{initials(name)}</Text>
          )}
        </View>
        <View style={styles.userMeta}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.titleText}>{title}</Text>
          <Text style={styles.company}>{company}</Text>
          {location ? <Text style={styles.location}>{location}</Text> : null}
        </View>
        {qrCode ? (
          <View style={styles.qrWrap}>
            <AppImage
              source={{ uri: qrCode }}
              style={styles.qrImg}
              accessibilityLabel={`${name} 名片二维码`}
            />
          </View>
        ) : null}
      </View>

      {bio ? (
        <Text style={styles.bio} numberOfLines={2}>
          {bio}
        </Text>
      ) : null}

      {hasContact ? (
        <View style={styles.contactRow}>
          {phone ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>电话</Text>
              <Text style={styles.contactValue}>{phone}</Text>
            </View>
          ) : null}
          {email ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>邮箱</Text>
              <Text style={styles.contactValue}>{email}</Text>
            </View>
          ) : null}
          {wechat ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>微信</Text>
              <Text style={styles.contactValue}>{wechat}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {actions ? (
        <View style={styles.actionsRow}>{actions}</View>
      ) : onContactPress ? (
        // 按压态样式**不得写在 Pressable 的 style 上**(守门 131 那一型):Pressable 注册过
        // cssInterop,函数形态声明被 `{ ...declaration }` 清成 `{}`,整份内联样式静默消失。
        // alignSelf 是外层在卡面(column)里占槽位的布局档,留在外层 ⇒ 按钮仍左对齐、
        // 命中区仍只有按钮本身(移到内层会让整行可点)。
        <Pressable accessibilityRole="button" onPress={onContactPress} style={styles.contactBtnBox}>
          {({ pressed }) => (
            <View style={[styles.contactBtn, pressed ? styles.pressed : null]}>
              <Text style={styles.contactBtnText}>联系</Text>
            </View>
          )}
        </Pressable>
      ) : null}
    </Fragment>
  )

  if (onPress) {
    return (
      // 同上:卡面档(底色/描边/圆角/padding/gap)落到内层 View 的数组形态。
      // gap 仍作用在同一批子元素上(内层 View 就是这些子元素的父),与下面那条纯 View
      // 分支渲染出逐字节相同的盒子 —— 两条分支本来就同用 styles.card。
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
      borderRadius: rnRadius.lg,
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
    name: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    titleText: { fontSize: rnType.body.size, color: tk.brand.DEFAULT },
    company: { fontSize: rnType.body.size, color: tk.text.secondary },
    location: { fontSize: rnType.caption.size, color: tk.text.medium },
    qrWrap: {
      width: 48,
      height: 48,
      borderRadius: rnRadius.xl,
      overflow: 'hidden',
      backgroundColor: tk.surface.card,
    },
    qrImg: { width: 48, height: 48 },
    bio: { fontSize: rnType.body.size, color: tk.text.secondary },
    contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.lg },
    contactItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    contactLabel: { fontSize: rnType.body.size, color: tk.text.secondary },
    contactValue: { fontSize: rnType.body.size, color: tk.text.primary },
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    contactBtnBox: {
      alignSelf: 'flex-start',
    },
    contactBtn: {
      backgroundColor: tk.brand.cta,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
    },
    contactBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
