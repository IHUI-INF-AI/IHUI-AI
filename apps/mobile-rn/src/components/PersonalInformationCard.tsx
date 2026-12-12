// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

/**
 * PersonalInformationCard 个人信息卡片 (mobile-rn 端)
 *
 * 对齐历史 Uniapp PersonalInformationCard/index.vue —— 语义为「收入卡」:
 * - 背景图 + 昵称头像(顶部)
 * - 累计收入(元) / 可提现金额(金额为「分」,前端 formatPrice 分→元)
 * - 提现按钮(实名认证校验 / 微信商家转账 / 跳转提现页 均为后端能力,用 onWithdraw 回调预留)
 *
 * 兼容保留原「分销者卡」props(inviteCode / commissionRate / level 均改为可选),
 * 避免 DistributionScreen 等调用方报错;调用方未传收入字段时,收入卡按默认 0.00 展示。
 *
 * 设计原则(对齐 主题 token 入口,禁用 purple/indigo):
 * - 背景用原图 bjcspNew.jpg(已拷贝至 assets/images/common),文字恒白(见 MEDIA_TEXT)
 * - 金额字号 22,正文 14,rpx→dp 2:1
 * - 系统字体(不显式指定 fontFamily,走平台默认)
 */
import { tokens } from '../theme/active-tokens'
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { useI18n, t as tStatic } from '../i18n'
import { AppImage } from '@ihui/ui-native'
import { formatPrice as formatPriceShared } from '@ihui/shared/utils/format'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const BG_IMAGE = require('../../assets/images/common/bjcspNew.jpg')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const WITHDRAW_IMAGE = require('../../assets/images/common/tixian.jpg')

export interface PersonalInformationCardProps {
  /** 头像地址(收入卡顶部昵称旁头像) */
  avatar?: string
  /** 昵称 */
  nickname?: string
  /** [兼容] 邀请码(原分销者卡字段,可选,不再为主视觉) */
  inviteCode?: string
  /** [兼容] 佣金比例(原分销者卡字段,可选,0.2 表示 20%) */
  commissionRate?: number | string
  /** [兼容] 等级/身份标签(原分销者卡字段,可选) */
  level?: string
  /** 累计收入(单位:分,对齐原版 formatPrice 分→元) */
  totalIncome?: number | string
  /** 可提现金额(单位:分) */
  currentAmount?: number | string
  /**
   * 提现回调(待接后端):
   * - 原版点击后先做实名认证校验(certificate/username)
   * - 通过后走微信商家转账(requestMerchantTransfer)或跳转提现页 /pages/withdrawal/index
   * - 金额 <= 0 时提示「可提现金额为 0」
   * 上述逻辑依赖后端与微信能力,此处仅预留回调,由调用方注入。
   */
  onWithdraw?: () => void
}

const AVATAR_WIDTH = 36
const AVATAR_HEIGHT = 32
const CARD_PADDING = 16

/**
 * 衬底是固定图片 bjcspNew.jpg(不随主题换),故文字须恒白。
 * 不得改用 tokens.surface.light —— 该 token 深色态已是 #262626,压在上面片图上不可读。
 */
const MEDIA_TEXT = '#FFFFFF'

/** 对齐原版 utils/time.js formatPrice:分 → 元,保留两位小数 */
function formatPrice(value?: number | string): string {
  const n = Number(value)
  if (!value || Number.isNaN(n)) return '0.00'
  return formatPriceShared(n)
}

/**
 * 取昵称首字母作为默认头像 initials(AGENTS.md 强制规范:头像用 initials)。
 * 中文取首个汉字,英文取首字母大写,空值回退 'U'。
 */
function getInitials(name?: string): string {
  if (!name) return 'U'
  const trimmed = name.trim()
  if (!trimmed) return 'U'
  return trimmed.charAt(0).toUpperCase()
}

export function PersonalInformationCard({
  avatar,
  nickname,
  inviteCode,
  commissionRate,
  level,
  totalIncome,
  currentAmount,
  onWithdraw,
}: PersonalInformationCardProps) {
  const { t } = useI18n()
  const hasAvatarUrl = Boolean(avatar)
  // 无头像 URL 时走下方 initials 兜底(原 DEFAULT_AVATAR_URL 指向已失效的 file.aizhs.top,2026-10-21 摘除)
  const avatarUrl = avatar ?? ''

  // 兼容原「分销者卡」字段:仅当调用方仍传入时,以次级信息行展示,避免信息丢失
  const hasLegacyInfo = Boolean(inviteCode || level || commissionRate !== undefined)

  return (
    <ImageBackground
      source={BG_IMAGE}
      style={styles.card}
      imageStyle={styles.cardImage}
      resizeMode="cover"
    >
      {/* 顶部:昵称 + 头像 */}
      <View style={styles.header}>
        <Text style={styles.nickname} numberOfLines={1} ellipsizeMode="tail">
          {nickname || t('common.user')}
        </Text>
        {hasAvatarUrl ? (
          <AppImage source={{ uri: avatarUrl }} style={styles.avatar} resizeMode="cover" />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarFallbackText}>{getInitials(nickname)}</Text>
          </View>
        )}
      </View>

      {/* 累计收入 */}
      <View style={styles.incomeRow}>
        <Text style={styles.incomeLabel}>{tStatic('uiText.cumulativeIncome')}</Text>
        <Text style={styles.incomeValue}>{formatPrice(totalIncome)}</Text>
      </View>

      {/* 可提现金额 + 提现按钮 */}
      <View style={styles.withdrawRow}>
        <View style={styles.withdrawInfo}>
          <Text style={styles.withdrawLabel}>{tStatic('uiText.withdrawableAmount')}</Text>
          <Text style={styles.withdrawValue}>{formatPrice(currentAmount)}</Text>
        </View>
        {/* 守门 131 那一型:函数形态 style 落在 Pressable 上会被 cssInterop 展开成空对象,
            整份内联样式静默消失。withdrawBtn 只有定尺寸与居中(无底色/描边/圆角,即无绘制),
            故布局档以静态对象形态留在外层,只把按压态 opacity 下移到子 View。 */}
        <Pressable
          hitSlop={7}
          onPress={onWithdraw}
          accessibilityRole="button"
          accessibilityLabel={t('menu.withdraw')}
          style={styles.withdrawBtn}
        >
          {({ pressed }) => (
            <View style={pressed ? styles.pressed : null}>
              <Image source={WITHDRAW_IMAGE} style={styles.withdrawBtnImg} resizeMode="stretch" />
            </View>
          )}
        </Pressable>
      </View>

      {/* [兼容] 原分销者卡次级字段 */}
      {hasLegacyInfo ? (
        <View style={styles.legacyRow}>
          {level ? <Text style={styles.legacyText}>{level}</Text> : null}
          {inviteCode ? (
            <Text style={styles.legacyText}>
              {t('invite.inviteCode')}
              {inviteCode}
            </Text>
          ) : null}
          {commissionRate !== undefined ? (
            <Text style={styles.legacyText}>
              {t('commission.label')}{' '}
              {typeof commissionRate === 'number'
                ? `${(commissionRate * 100).toFixed(1)}%`
                : commissionRate}
            </Text>
          ) : null}
        </View>
      ) : null}
    </ImageBackground>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: rnRadius.lg,
    padding: CARD_PADDING,
    overflow: 'hidden',
  } as ViewStyle,
  cardImage: {
    borderRadius: rnRadius.xl,
  } as ImageStyle,
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  } as ViewStyle,
  nickname: {
    flex: 1,
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: MEDIA_TEXT,
  } as TextStyle,
  avatar: {
    width: AVATAR_WIDTH,
    height: AVATAR_HEIGHT,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
  } as ImageStyle,
  // 无头像 URL 时的 initials 兜底:品牌色底 + 深色文字,深/浅色模式均可见
  avatarFallback: {
    width: AVATAR_WIDTH,
    height: AVATAR_HEIGHT,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  avatarFallbackText: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  } as TextStyle,
  incomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: rnSpacing['2xl'],
  } as ViewStyle,
  incomeLabel: {
    fontSize: rnType.body.size,
    color: MEDIA_TEXT,
  } as TextStyle,
  incomeValue: {
    marginLeft: rnSpacing.sm,
    fontSize: rnType.heading.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: MEDIA_TEXT,
  } as TextStyle,
  withdrawRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: rnSpacing['md-loose'],
  } as ViewStyle,
  withdrawInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  withdrawLabel: {
    fontSize: rnType.body.size,
    color: MEDIA_TEXT,
  } as TextStyle,
  withdrawValue: {
    marginLeft: rnSpacing.sm,
    fontSize: rnType.heading.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: MEDIA_TEXT,
  } as TextStyle,
  withdrawBtn: {
    width: 60,
    height: 23,
    justifyContent: 'center',
    alignItems: 'center',
  } as ViewStyle,
  withdrawBtnImg: {
    width: 60,
    height: 23,
  } as ImageStyle,
  pressed: {
    opacity: 0.6,
  } as ViewStyle,
  legacyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['sm-loose'],
    marginTop: rnSpacing.md,
  } as ViewStyle,
  legacyText: {
    fontSize: rnType.caption.size,
    color: 'rgba(255,255,255,0.85)',
  } as TextStyle,
})

export default PersonalInformationCard
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
