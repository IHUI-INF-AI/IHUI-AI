// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, getCurrentLocale, t as tStatic } from '../i18n'

/**
 * UserInfoCard 用户信息卡片 (mobile-rn 端)
 * 展示用户信息:头像/昵称/等级/VIP
 *
 * 2026-09-27 删除 `variant='old'` 旧变体(含 `UserInfoCardOld` 与整张 `oldStyles`):
 * 按 §7 三问核过 —— ① 它承载的是 Uniapp 历史项目 `UserInfoCardOld.vue` 的简化卡形态
 * (居中大头像 + 会员状态文本 + token 面板 + 「修改资料」钮 + 登录钮);② 这些能力 new 变体
 * 逐项都有等价实现(头像槽 + initials 兜底 / roleBadge 走 getRoleLabel 出「会员·操盘手·普通用户」/
 * tokenRow / nameRow 的「编辑」+ avatarWrap.onPress / loggedOutWrap 登录钮);③ 唯一无处可去的
 * 是它那一行 `ID:<uuid>` —— 而该变体在 HEAD 面**零调用方**(唯一消费点 ProfileScreen 不传变体选择,
 * 全仓也无一处选旧变体),即这行 ID 今天不在任何屏幕上渲染,删除不撤走任何在跑能力。
 * 把 ID 行搬进 new 变体 = 给 live 版面新增一行(§24 属须用户确认的新增),不在本票授权范围,
 * 已如实登记在 spec 文件末差异登记第 3 条,由下一票决定去留。
 *
 * 共享类型 UserInfo 已下沉到 @ihui/types,消除两端数据类型重复定义。
 * 本地 Props 用 `userInfo?: UserInfo` 对象结构(同小程序端可选,扁平字段可单独承载),
 * 与 miniapp-taro 扁平 props 结构不同,不 extends UserInfoCardMinimalProps(该 Minimal 仅作语义参考)。
 */
import { useState } from 'react'
import { tokens } from '../theme/active-tokens'
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { appAlert } from './BottomPops'
import { formatTokenValue } from '@ihui/shared/utils'
import { getRoleLabel } from '@ihui/shared/utils'
import type { UserInfo } from '@ihui/types'
import {
  USER_INFO_CARD_ACTION_PADDING_X_PX,
  USER_INFO_CARD_ACTION_PADDING_Y_PX,
  USER_INFO_CARD_AVATAR_PX,
  USER_INFO_CARD_BADGE_PADDING_X_PX,
  USER_INFO_CARD_BADGE_PADDING_Y_PX,
  USER_INFO_CARD_GROWTH_BAR_HEIGHT_PX,
  USER_INFO_CARD_HEADER_GAP_PX,
  USER_INFO_CARD_LOGIN_FONT_PX,
  USER_INFO_CARD_LOGIN_PADDING_Y_PX,
  USER_INFO_CARD_NAME_FONT_PX,
  USER_INFO_CARD_PADDING_PX,
  USER_INFO_CARD_ROW_MARGIN_TOP_PX,
  USER_INFO_CARD_SMALL_FONT_PX,
  USER_INFO_CARD_TOKEN_FONT_PX,
  userInfoCardAvatarStyle,
} from '@ihui/shared/ui/user-info-card-spec'

import { FONT_WEIGHTS, GLYPH_BOX_SIZES, rnRadius, rnRadiusFor, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'

/**
 * 头像盒子结构只在 spec 出口里摆一次(方档 + overflow + 居中),端内三个头像位
 * (可点外框 / 图片 / initials 兜底)各自 spread 它,不再逐处重摆 width/height。
 * RN 侧 1 逻辑 px = 1 dp,故投影就是恒等函数。
 * 边长档由本端显式喂 `USER_INFO_CARD_AVATAR_PX`(spec 的函数不设默认值)—— 与小程序端同形,
 * 两端面上都读得到这一档,守门 128 才不会把它记成"单侧具名档"。
 */
const AVATAR_BOX = userInfoCardAvatarStyle<number>((px) => px, USER_INFO_CARD_AVATAR_PX)

// 共享类型 UserInfo 已下沉到 @ihui/types,本地 re-export 保持调用方兼容
export type { UserInfo }

/**
 * 取用户名首字母作为默认头像 initials(AGENTS.md 强制规范:头像用 initials)。
 * 中文取首个汉字,英文取首字母大写,空值回退 'U'。
 */
function getInitials(name?: string): string {
  if (!name) return 'U'
  const trimmed = name.trim()
  if (!trimmed) return 'U'
  return trimmed.charAt(0).toUpperCase()
}

/**
 * 格式化时间戳为本地可读格式(AGENTS.md 强制规范:时间用 Intl.DateTimeFormat)。
 * 输入可为 ISO 8601 字串或任意 Date 可解析字符串;输出 'YYYY-MM-DD HH:mm'。
 * 解析失败时回退原值,避免显示 'Invalid Date'。
 */
function formatDateTime(dateStr: string): string {
  try {
    const date = new Date(dateStr)
    if (Number.isNaN(date.getTime())) return dateStr
    // 2026-11-07 DBG-37 收口: 原 Intl.DateTimeFormat('zh-CN') 硬编码中文 locale。
    // 改读 i18n 模块镜像(Provider 渲染期同步),跟随应用当前语言。
    return new Intl.DateTimeFormat(getCurrentLocale(), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date)
  } catch {
    return dateStr
  }
}

export interface UserInfoCardProps {
  userInfo?: UserInfo
  showRechargeBtn?: boolean
  onEdit?: () => void
  onRecharge?: () => void
  onLogin?: () => void
  /** 退订回调(对齐 Uniapp unsubscribe,仅 isVip 时显示) */
  onUnsubscribe?: () => void
  /** 邀请码复制回调(不传则内部 Alert 提示) */
  onCopyInviteCode?: (code: string) => void
  /**
   * 成长值进度条点击回调(对齐 Uniapp level-intro 入口)。
   * 未传入时点击成长值条无响应;传入则由调用方决定打开等级介绍弹窗等行为。
   */
  onLevelIntro?: () => void
  /** 开通会员回调(仅非 isVip 显示;与小程序端 onOpenVip 同槽) */
  onOpenVip?: () => void
  // ===== 扁平字段(miniapp-taro 的承载形态;与 userInfo 容器同源,显式值优先)=====
  /** 头像 URL(覆盖 userInfo.avatarUrl) */
  avatar?: string
  /** 昵称(覆盖 userInfo.username) */
  nickname?: string
  /** 是否会员(覆盖 userInfo.isVip) */
  isVip?: boolean
  /** VIP 等级标题(覆盖 userInfo.vipLevel) */
  vipTitle?: string
  /** 智汇值(覆盖 userInfo.tokenQuantity) */
  tokenValue?: number
  /** 成长值(覆盖 userInfo.growthValue) */
  growthValue?: number
  /** 成长值上限(覆盖 userInfo.growthMax) */
  growthMax?: number
  /** 身份类型:0=普通用户 / 1=会员 / 2=操盘手(覆盖 userInfo.identityType) */
  identityType?: number
  /**
   * 智汇值行的文本兜底(与小程序端 `desc` 同槽):
   * `userInfo.tokenQuantity` 是数字时以数字为准,否则显示本字段。
   */
  desc?: string
}

export default function UserInfoCard(props: UserInfoCardProps) {
  return <UserInfoCardNew {...props} />
}

// ===== 用户信息卡(对齐历史项目 UserInfoCard.vue)=====

function UserInfoCardNew({
  userInfo: userInfoProp,
  showRechargeBtn = true,
  onEdit,
  onRecharge,
  onLogin,
  onUnsubscribe,
  onCopyInviteCode,
  onLevelIntro,
  onOpenVip,
  avatar: avatarProp,
  nickname: nicknameProp,
  isVip: isVipProp,
  vipTitle,
  tokenValue,
  growthValue: growthValueProp,
  growthMax: growthMaxProp,
  identityType,
  desc,
}: UserInfoCardProps) {
  const { t } = useI18n()
  const [levelModalVisible, setLevelModalVisible] = useState(false)
  // 扁平字段与 userInfo 容器同一数据源:显式扁平值优先覆盖容器同字段
  // (与 LoginPopUp 的 resolvedAvatarUrl/resolvedRole 先例同构),容器键与扁平键语义对齐。
  const userInfo: UserInfo = {
    ...(userInfoProp ?? {}),
    ...(avatarProp !== undefined ? { avatarUrl: avatarProp } : {}),
    ...(nicknameProp !== undefined ? { username: nicknameProp } : {}),
    ...(isVipProp !== undefined ? { isVip: isVipProp ? 1 : 0 } : {}),
    ...(vipTitle !== undefined ? { vipLevel: vipTitle } : {}),
    ...(tokenValue !== undefined ? { tokenQuantity: tokenValue } : {}),
    ...(growthValueProp !== undefined ? { growthValue: growthValueProp } : {}),
    ...(growthMaxProp !== undefined ? { growthMax: growthMaxProp } : {}),
    ...(identityType !== undefined ? { identityType } : {}),
  }

  // 未登录态:显示一键登录按钮
  if (!userInfo.uuid) {
    return (
      <View style={newStyles.loggedOutWrap}>
        <TouchableOpacity style={newStyles.loginBtn} activeOpacity={0.7} onPress={onLogin}>
          <Text style={newStyles.loginBtnText}>{tStatic('uiText.oneTapLogin')}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  const role = getRoleLabel(userInfo.isVip, userInfo.identityType)
  const isVip = userInfo.isVip === 1
  // 智汇值展示:数字优先;无数字时用调用方传入的 desc 文本兜底(与小程序端同一槽位)
  const tokenStr =
    typeof userInfo.tokenQuantity === 'number'
      ? formatTokenValue(userInfo.tokenQuantity)
      : (desc ?? '')
  const hasAvatarUrl = Boolean(userInfo.avatarUrl)
  // 无头像 URL 时走下方 initials 兜底(原 DEFAULT_AVATAR_URL 指向已失效的 file.aizhs.top,2026-10-21 摘除)
  const avatar = userInfo.avatarUrl ?? ''

  // 成长值进度条(对齐 Uniapp growthValue/growthMax)
  const growthValue = typeof userInfo.growthValue === 'number' ? userInfo.growthValue : undefined
  const growthMax = typeof userInfo.growthMax === 'number' ? userInfo.growthMax : undefined
  const hasGrowth = growthValue !== undefined && growthMax !== undefined && growthMax > 0
  const growthPercent = hasGrowth ? Math.min(100, Math.round((growthValue! / growthMax!) * 100)) : 0

  // 邀请码(对齐 Uniapp inviteCode)
  const inviteCode = typeof userInfo.inviteCode === 'string' ? userInfo.inviteCode : undefined

  // VIP 等级标题(对齐 Uniapp vipLevel,如"VIP1"/"SVIP")
  const vipLevel = typeof userInfo.vipLevel === 'string' ? userInfo.vipLevel : undefined
  const vipExpireAt = typeof userInfo.vipExpireAt === 'string' ? userInfo.vipExpireAt : undefined

  const handleCopyInviteCode = () => {
    if (!inviteCode) return
    if (onCopyInviteCode) {
      onCopyInviteCode(inviteCode)
    } else {
      appAlert(t('invite.inviteCode'), t('uiCard.inviteCodeBody', { code: inviteCode }))
    }
  }

  const handleRoleBadgePress = () => {
    setLevelModalVisible(true)
  }

  return (
    <View style={newStyles.card}>
      {/* 顶部:头像 + 昵称/角色 */}
      <View style={newStyles.header}>
        <TouchableOpacity
          style={newStyles.avatarWrap}
          activeOpacity={0.8}
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={t('lp.changeAvatarA11y')}
        >
          {hasAvatarUrl ? (
            <Image source={{ uri: avatar }} style={newStyles.avatar} />
          ) : (
            <View style={newStyles.avatarFallback}>
              <Text style={newStyles.avatarFallbackText}>{getInitials(userInfo.username)}</Text>
            </View>
          )}
        </TouchableOpacity>

        <View style={newStyles.infoWrap}>
          <TouchableOpacity style={newStyles.nameRow} activeOpacity={0.7} onPress={onEdit}>
            <Text style={newStyles.name} numberOfLines={1} ellipsizeMode="tail">
              {userInfo.username
                ? t('uiCard.userGreet', { name: userInfo.username })
                : t('common.user')}
            </Text>
            {showRechargeBtn ? (
              <Text style={newStyles.editText}>{tStatic('common.edit')}</Text>
            ) : null}
          </TouchableOpacity>

          <View style={newStyles.roleRow}>
            <TouchableOpacity
              style={[newStyles.roleBadge, isVip ? newStyles.roleBadgeVip : null]}
              activeOpacity={0.7}
              onPress={handleRoleBadgePress}
            >
              <Text style={[newStyles.roleText, isVip ? newStyles.roleTextVip : null]}>
                {vipLevel || role}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* 成长值进度条(对齐 Uniapp growthValue/growthMax);点击触发等级介绍 onLevelIntro */}
      {hasGrowth ? (
        <TouchableOpacity
          style={newStyles.growthRow}
          activeOpacity={0.7}
          onPress={onLevelIntro}
          disabled={!onLevelIntro}
          accessibilityLabel={t('uiCard.growthA11y')}
          accessibilityRole="button"
        >
          <View style={newStyles.growthLabelWrap}>
            <Text style={newStyles.growthLabel}>{tStatic('uiText.growthValue')}</Text>
            <Text style={newStyles.growthValue}>
              {growthValue}/{growthMax}
            </Text>
          </View>
          <View style={newStyles.growthBarBg}>
            <View style={[newStyles.growthBarFill, { width: `${growthPercent}%` }]} />
          </View>
        </TouchableOpacity>
      ) : null}

      {/* 邀请码(对齐 Uniapp inviteCode,带复制提示) */}
      {inviteCode ? (
        <View style={newStyles.inviteRow}>
          <Text style={newStyles.inviteLabel}>{tStatic('uiText.inviteCode')}</Text>
          <Text style={newStyles.inviteCode}>{inviteCode}</Text>
          <TouchableOpacity
            style={newStyles.copyBtn}
            activeOpacity={0.7}
            onPress={handleCopyInviteCode}
          >
            <Text style={newStyles.copyBtnText}>{tStatic('chat.msg.copy')}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 开通会员入口(仅非 VIP 且传了回调;对齐小程序端 openIntroduce) */}
      {!isVip && onOpenVip ? (
        <TouchableOpacity
          style={[newStyles.rechargeBtn, newStyles.openVipBtn]}
          activeOpacity={0.7}
          onPress={onOpenVip}
          accessibilityRole="button"
        >
          <Text style={newStyles.openVipBtnText}>{t('vipTrader.openTitle')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* 智汇值 + 充值按钮(背景色对比分隔,非分割线) */}
      <View style={newStyles.tokenRow}>
        <View style={newStyles.tokenLabelWrap}>
          <Text style={newStyles.tokenLabel}>{tStatic('uiText.remainingCredits')}</Text>
          <Text style={newStyles.tokenValue}>{tokenStr}</Text>
        </View>
        {showRechargeBtn ? (
          <TouchableOpacity style={newStyles.rechargeBtn} activeOpacity={0.7} onPress={onRecharge}>
            <Text style={newStyles.rechargeBtnText}>{tStatic('wallet.recharge')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* 退订按钮(对齐 Uniapp unsubscribe,仅 VIP 时显示) */}
      {isVip && onUnsubscribe ? (
        <TouchableOpacity
          style={newStyles.unsubscribeBtn}
          activeOpacity={0.7}
          onPress={onUnsubscribe}
        >
          <Text style={newStyles.unsubscribeText}>{tStatic('uiText.unsubscribe')}</Text>
        </TouchableOpacity>
      ) : null}

      {/* 等级弹窗(对齐 Uniapp levelPopup,点击角色徽章触发) */}
      <Modal
        visible={levelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLevelModalVisible(false)}
      >
        <TouchableOpacity
          style={newStyles.modalOverlay}
          activeOpacity={1}
          onPress={() => setLevelModalVisible(false)}
        >
          <View style={newStyles.modalCard}>
            <Text style={newStyles.modalTitle}>
              {vipLevel || (isVip ? t('profile.levelVip') : t('memberBenefits.tnNormal'))}
            </Text>
            {isVip && vipExpireAt ? (
              <Text style={newStyles.modalExpireText}>
                {tStatic('uiText.expiryTime')}
                {formatDateTime(vipExpireAt)}
              </Text>
            ) : null}
            <Text style={newStyles.modalDesc}>
              {isVip ? t('uiCard.vipBenefitBody') : t('uiCard.normalBenefitBody')}
            </Text>
            <View style={newStyles.modalBenefitList}>
              <Text style={newStyles.modalBenefitItem}>{tStatic('uiText.benefitAiQuota')}</Text>
              <Text style={newStyles.modalBenefitItem}>{tStatic('uiText.benefitFreeCourses')}</Text>
              <Text style={newStyles.modalBenefitItem}>
                {tStatic('uiText.benefitKnowledgeBase')}
              </Text>
            </View>
            <TouchableOpacity
              style={newStyles.modalCloseBtn}
              activeOpacity={0.7}
              onPress={() => setLevelModalVisible(false)}
            >
              <Text style={newStyles.modalCloseBtnText}>{tStatic('a11y.close')}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  )
}

/**
 * 本表里**刻意仍写着数字**的档位,逐条给出去向(不是漏改):
 *  - `paddingHorizontal: rnSpacing['3xl']`(登录钮)/ `paddingVertical: rnSpacing.xs`(nameRow)/ `paddingHorizontal: rnSpacing.sm`
 *    + `paddingVertical: 6`(tokenRow / growthRow / inviteRow 的 muted 面板)/ `marginLeft: rnSpacing.xs` × 3
 *    + `marginBottom: rnSpacing.xs` × 2 / 弹窗整套(`padding: rnSpacing.xl`、`fontSize: rnType.subtitle.size`、`paddingHorizontal: rnSpacing['2xl']`、
 *    `paddingVertical: rnSpacing.sm`、`fontSize: rnType.body.size`、`marginBottom: rnSpacing.lg`、`gap: 6`、`lineHeight: 20`)
 *    / initials(`fontSize: 32`)。
 *  共同锚里没有对应的档,原因只有两种:① **小程序端根本不渲染这一格**(登录钮的胶囊横向档、
 *  等级弹窗、邀请码行、initials 兜底 —— spec 文件末差异登记第 1/3/4 条);
 *  ② **另一端同一属性没有额外一档**(行级面板容器、nameRow 的上下档 —— 小程序端那些行是平的,
 *  差异登记第 5 条)。把它们搬进 spec 只会让守门 128 看不见,屏幕上什么都不会变 ——
 *  那正是这道门(守门 128 跨端 UI 单一源对账)的失效模式,故宁可留着数字并点名。
 *  另:`marginLeft: rnSpacing.xs` / `marginBottom: rnSpacing.xs` 与小程序端 `gap-1` / `mb-1` **屏幕同值**,
 *  只是门的类名正则读不到 `gap-*` / `mb-*`(差异登记第 6 条),属测量残留,不是分叉。
 *  ⚠️ 2026-09-27 起 `paddingHorizontal: rnSpacing['2xl']` 在门账上**新成为"仅 RN 档"**:此前小程序端有一枚
 *  24×20 的位图充值按钮,数字与弹窗关闭钮的 24 恰好等值而被算成"两端同档";那枚位图已按
 *  「图标择优=矢量/文字优先」换成文字按钮,于是这一格回到它本来的定性 —— RN 单侧弹窗档。
 *  这不是新分叉(屏幕上什么都没变),是**测量残留被清掉后显形的真单侧档**。
 */
const newStyles = StyleSheet.create({
  loggedOutWrap: {
    marginTop: rnSpacing.sm,
    alignItems: 'center',
  },
  loginBtn: {
    backgroundColor: tokens.brand.cta,
    borderWidth: 2,
    // 描边不得取墨档 text.primary(亮 #0A0A0A / 暗 #FAFAFA)——项目设计里没有纯黑描边;
    // 本块填充就是 brand.cta,描边同色即"加厚",两态观感与改前一致且不再出现墨档
    borderColor: tokens.brand.cta,
    // 角色档 control(按钮)→ sm:此前取 xl(12) 是"端内单独把按钮拧大",与小程序端同一枚登录钮分叉
    borderRadius: rnRadius.md,
    // 上下内边距与小程序端同档(原写死 14,小程序 `py-3` 是 12 ⇒ 同一按钮两个数);
    // 左右 32 是本端胶囊形态,按 spec 文件末差异登记保持不动
    paddingVertical: USER_INFO_CARD_LOGIN_PADDING_Y_PX,
    paddingHorizontal: rnSpacing['3xl'],
  },
  loginBtnText: {
    // 字号唯一源 user-info-card-spec(与小程序端同档)
    fontSize: USER_INFO_CARD_LOGIN_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
  card: {
    marginTop: rnSpacing.sm,
    padding: USER_INFO_CARD_PADDING_PX,
    // 角色档 card → lg(8):用户定档"卡片类元素一律 lg,不得在任一端单独取 xl"。
    // 小程序端同一张卡的根容器本就是 `rounded-lg`(8) ⇒ 此前是 RN 单端把卡片拧到 12。
    borderRadius: rnRadius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: tokens.surface.card,
  },
  header: {
    // 顶部块**不再叠加第二层 inset**(2026-10-27/xend-geometry,票「守门 128 换腿后新暴露的
    // 跨端几何差(三对)」):卡片唯一内边距是 spec 的 USER_INFO_CARD_PADDING_PX(12),
    // 小程序端(`PAD_STYLE`,单层 12)与 web 端(`p-3` = 12,规则 1 的来源)都只有这一层;
    // 此前这里另有 `padding: rnSpacing.sm`(8),同一张卡的内容在 RN 比小程序多缩 8px —— 那是
    // 同一元素两端不同值,不是端内布局。删除它 = 向单一源对齐,渲染面按 spec 收敛到 12。
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    // 盒子结构(边长 + overflow + 居中)取自 spec 出口,端内不重摆;
    // 48dp 的唯一源在 user-info-card-spec(≥44 命中块 + Tailwind 整档,与小程序端同值;
    // 原 rpx(163)≈81.5 是 Uniapp 旧稿换算 hack,非注册档,已收口)
    // 半径取档位表最大档 2xl(16px):用户定档「任何圆角半径不得超过 16px,圆形头像不再豁免」,
    // 两端、同屏同族必须同一个形状。
    ...AVATAR_BOX,
    borderRadius: rnRadius['2xl'],
    backgroundColor: tokens.surface.card,
    borderWidth: 1,
    borderColor: tokens.brandAccent.light,
  },
  avatar: {
    // ImageStyle 不吃居中/display 那几项(硬 spread 会被 tsc 判死),故这里只取边长档本身,
    // 数字仍住在 spec 常量里 —— 端内没有第二个 48
    width: USER_INFO_CARD_AVATAR_PX,
    height: USER_INFO_CARD_AVATAR_PX,
    borderRadius: rnRadius['2xl'],
    resizeMode: 'cover',
  },
  // 无头像 URL 时的 initials 兜底:品牌色底 + 深色文字,深/浅色模式均可见
  avatarFallback: {
    ...AVATAR_BOX,
    borderRadius: rnRadius['2xl'],
    backgroundColor: tokens.brandAccent.DEFAULT,
  },
  avatarFallbackText: {
    // initials 字号:小程序端这一格落的是默认位图头像、根本没有 initials 可渲染
    // ⇒ 单侧档,不进共同锚表(spec 文件末差异登记第 4 条)。
    // 此前同一角色在已删除的旧变体里还写着 28(端内一致性缺陷),随该死变体一并消失 ⇒ 本文件
    // 这一角色现在只有一个数,不再需要"留给组件源统一票裁"的注记。
    fontSize: GLYPH_BOX_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.brandAccent.foreground,
  },
  infoWrap: {
    flex: 1,
    marginLeft: USER_INFO_CARD_HEADER_GAP_PX,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rnSpacing.xs,
  },
  name: {
    flex: 1,
    fontSize: USER_INFO_CARD_NAME_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  editText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.brandAccent.deep,
    marginLeft: rnSpacing.xs,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
  },
  roleBadge: {
    paddingHorizontal: USER_INFO_CARD_BADGE_PADDING_X_PX,
    paddingVertical: USER_INFO_CARD_BADGE_PADDING_Y_PX,
    backgroundColor: tokens.surface.muted,
    // 角色档 chip → md(6):小程序端同排的 VIP / 操盘手 / 等级三枚徽章是同一角色,
    // 此前两端各写 2 / 4 —— 都在档位表上但都不等于 chip 档,所以是"同角色两个数"。
    borderRadius: rnRadius.md,
  },
  roleBadgeVip: {
    backgroundColor: tokens.warning.light,
  },
  roleText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
  },
  roleTextVip: {
    color: tokens.warning.amberText,
  },
  tokenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
  },
  tokenLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tokenLabel: {
    fontSize: USER_INFO_CARD_TOKEN_FONT_PX,
    color: tokens.brandAccent.deep,
  },
  tokenValue: {
    fontSize: USER_INFO_CARD_TOKEN_FONT_PX,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.brandAccent.deep,
    marginLeft: rnSpacing.xs,
  },
  rechargeBtn: {
    paddingHorizontal: USER_INFO_CARD_ACTION_PADDING_X_PX,
    paddingVertical: USER_INFO_CARD_ACTION_PADDING_Y_PX,
    // 次按钮档(2026-11-25 机主拍板):「充值」降为描边次按钮,与「开通会员」的品牌实底拉开层级;
    // 小程序端同形(`border border-stroke-subtle` + 透明底),两端不再各写一份填充色。
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: tokens.stroke.subtle,
    // 角色档 control(按钮)→ sm(4):与小程序端「充值」钮同形,那一端本就是 `rounded-md`
    borderRadius: rnRadius.md,
  },
  rechargeBtnText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    // 次按钮的文字档:此前取 brandAccent.foreground(实底上的反白字),改描边后取中性文字档
    color: tokens.text.medium,
    fontWeight: FONT_WEIGHTS.medium,
  },
  openVipBtn: {
    alignSelf: 'flex-end',
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
    // 品牌 CTA 实底(2026-11-25 机主拍板):底与字成对取 brand.cta / brand.ctaForeground,
    // 亮档黑底白字、暗档白底黑字;覆盖来自身基座 rechargeBtn 的描边次按钮档
    backgroundColor: tokens.brand.cta,
    borderColor: tokens.brand.cta,
  },
  openVipBtnText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brand.ctaForeground,
  },
  unsubscribeBtn: {
    alignSelf: 'flex-end',
    // 与上一行的间距:此前写着 6(小程序端的操作按钮行是 8),同一属性漏改的第二个数,已归到行档
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
    paddingHorizontal: USER_INFO_CARD_ACTION_PADDING_X_PX,
    paddingVertical: USER_INFO_CARD_ACTION_PADDING_Y_PX,
    borderRadius: rnRadius.md,
    borderWidth: 1,
    borderColor: tokens.text.secondary,
  },
  unsubscribeText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.medium,
  },
  // 成长值进度条
  // 条粗细两端原分叉:小程序 `h-2` = 8 / RN 这里写 4 ⇒ 现同一档 spec GROWTH_BAR_HEIGHT(8)。
  // 细于 8 的进度条在触屏上几乎看不见,故按规则 2 取较大者;改它只改 spec 一处。
  growthRow: {
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
  },
  growthLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rnSpacing.xs,
  },
  growthLabel: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.secondary,
  },
  growthValue: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brandAccent.deep,
  },
  growthBarBg: {
    height: USER_INFO_CARD_GROWTH_BAR_HEIGHT_PX,
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.xs,
    overflow: 'hidden',
  },
  growthBarFill: {
    height: USER_INFO_CARD_GROWTH_BAR_HEIGHT_PX,
    backgroundColor: tokens.brandAccent.DEFAULT,
    borderRadius: rnRadius.xs,
  },
  // 邀请码
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    // 与上一行的间距:与 tokenRow / growthRow / unsubscribeBtn 同一属性同一档,那三处早已引用
    // spec 常量,这一处是同一角色漏改的第三个裸数字(值等值 8,渲染字节不变;改档只改 spec 一处)。
    marginTop: USER_INFO_CARD_ROW_MARGIN_TOP_PX,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
  },
  inviteLabel: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.secondary,
  },
  inviteCode: {
    flex: 1,
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    marginLeft: rnSpacing.xs,
  },
  // 复制钮的 8/2 与徽章档同值,但它是单侧结构(小程序端没有邀请码行)⇒ 保持本端数字,
  // 见 spec 文件末差异登记第 3 条
  copyBtn: {
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
    backgroundColor: tokens.brandAccent.light,
    borderRadius: rnRadius.md,
  },
  // 此前写着 11(低于 spec 的可读下限 12),属"该端没改成引用",不是另有属性
  copyBtnText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.brandAccent.foreground,
    fontWeight: FONT_WEIGHTS.medium,
  },
  // 等级弹窗
  modalOverlay: {
    flex: 1,
    backgroundColor: rnCssLight.black50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '80%',
    backgroundColor: tokens.surface.card,
    // 保留 xl(12):这一格是**弹窗**(等级说明 Modal),角色档 panel → xl,不是卡片。
    // 不得为了"卡片一律 8"把它一起收小 —— 那属于按档名误读角色。
    borderRadius: rnRadiusFor.panel,
    padding: rnSpacing.xl,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: rnType.subtitle.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    marginBottom: rnSpacing.sm,
  },
  modalExpireText: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.medium,
    marginBottom: rnSpacing.sm,
  },
  modalDesc: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.secondary,
    textAlign: 'center',
    marginBottom: rnSpacing.md,
    lineHeight: rnType.body.lineHeight,
  },
  modalBenefitList: {
    alignSelf: 'stretch',
    gap: rnSpacing['xs-loose'],
    marginBottom: rnSpacing.lg,
  },
  modalBenefitItem: {
    fontSize: USER_INFO_CARD_SMALL_FONT_PX,
    color: tokens.text.primary,
  },
  modalCloseBtn: {
    paddingHorizontal: rnSpacing['2xl'],
    paddingVertical: rnSpacing.sm,
    backgroundColor: tokens.brandAccent.DEFAULT,
    // 角色档 control(按钮)→ sm(4):弹窗本体是 panel(xl),但弹窗里的关闭钮仍是按钮,
    // 不得随容器继承 xl —— 同文件 tokenRow / growthRow 那几档 md 是行容器,不是按钮。
    borderRadius: rnRadius.md,
  },
  modalCloseBtnText: {
    fontSize: rnType.body.size,
    color: tokens.brandAccent.foreground,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
