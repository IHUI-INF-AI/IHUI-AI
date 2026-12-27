// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Fragment, useMemo } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { QR_SURFACE_COLOR } from '../_shared/qr-surface'

import { cardSurface, Avatar, AppImage, Button, Tappable } from '@ihui/ui-native'
import type { TFunction } from '../../types'

interface BusinessCardProps {
  /** 翻译函数(跨端由调用方注入) */
  t: TFunction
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

/**
 * BusinessCard — 商务名片卡(跨端共享)。
 *
 * 纯展示组件:头像(圆角)+ 姓名 + 职位 + 公司 + 联系方式 + 联系按钮。
 * 数据由调用方传入,样式遵循 packages/app 现有模式(StyleSheet + getTokens)。
 */
export function BusinessCard({
  t,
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
        <Avatar
          size={'lg'}
          name={name.trim() ? name : 'U'}
          source={avatar ? { uri: avatar } : undefined}
          backgroundColor={tk.brand.cta}
          textColor={tk.brand.ctaForeground}
        />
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
              accessibilityLabel={t('card.businessQrLabel', { name })}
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
              <Text style={styles.contactLabel}>{t('card.phone')}</Text>
              <Text style={styles.contactValue}>{phone}</Text>
            </View>
          ) : null}
          {email ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>{t('card.email')}</Text>
              <Text style={styles.contactValue}>{email}</Text>
            </View>
          ) : null}
          {wechat ? (
            <View style={styles.contactItem}>
              <Text style={styles.contactLabel}>{t('card.wechat')}</Text>
              <Text style={styles.contactValue}>{wechat}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {actions ? (
        <View style={styles.actionsRow}>{actions}</View>
      ) : onContactPress ? (
        <Button
          onPress={onContactPress}
          style={styles.contactBtnBox}
          accessibilityLabel={t('card.contact')}
        >
          {t('card.contact')}
        </Button>
      ) : null}
    </Fragment>
  )

  if (onPress) {
    return (
      <Tappable accessibilityRole="button" onPress={onPress} style={styles.card}>
        {inner}
      </Tappable>
    )
  }
  return <View style={styles.card}>{inner}</View>
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.md,
    },
    userRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    userMeta: { flex: 1, gap: rnSpacing.xs },
    name: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    titleText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
    },
    company: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    location: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    qrWrap: {
      width: rnSpacing['5xl'],
      height: rnSpacing['5xl'],
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
      backgroundColor: tk.surface.inputBg,
    },
    qrImg: { width: rnSpacing['5xl'], height: rnSpacing['5xl'], backgroundColor: QR_SURFACE_COLOR },
    bio: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    contactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.lg },
    contactItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    contactLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    contactValue: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    contactBtnBox: {
      alignSelf: 'flex-start',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
