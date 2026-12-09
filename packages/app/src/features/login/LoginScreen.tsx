// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Image,
  Linking,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { AlertTriangle, Check, ChevronDown, QrCode, X } from 'lucide-react-native'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { PasswordField } from '../../components/PasswordField'
import { TextField } from '../../components/TextField'
import {
  ELEVATION_STEPS,
  OAUTH_BRAND_COLORS,
  OAUTH_BUTTON_FOREGROUND,
  rnGeometry,
  rnRadius,
  rnSpacing,
  rnType,
  withAlpha,
  rnControlHeight,
  GLYPH_BOX_SIZES,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import type { LoginScreenProps, TFunction } from '../../types'
// LoginTab / QrLoginConfig / QrLoginStatus / ThirdPartyLoginOption / ThirdPartyPlatform
// 仅在 @ihui/types 定义,packages/app/src/types.ts 未 re-export(任务约束禁止修改),
// 故直接从源 @ihui/types 导入。
import type {
  LoginTab,
  NationOption,
  QrLoginConfig,
  QrLoginStatus,
  QrPlatformOption,
  ThirdPartyLoginOption,
  ThirdPartyPlatform,
} from '@ihui/types'
import { Tappable } from '@ihui/ui-native'

/**
 * 登录共享屏 — RN 端 4-tab 完整版(2026-07-30 重做)。
 *
 * 视觉对齐 web ui-react LoginForm + AuthShell:
 *   - 外壳:居中 flex 1 + 卡片 maxWidth 460 + borderRadius 12 + border + padding 28
 *   - 阴影:RN shadowColor/Offset/Opacity/Radius + elevation 3(复刻 web box-shadow)
 *   - 顶部 logo 区:31×31 + "IHUI AI" 水平排列 gap 12,marginBottom 24
 *   - 4 tab 切换条:flex row 等宽,激活态 bg brand + text onBrandText
 *   - 输入框:height 40 + borderRadius 6 + border + paddingHorizontal 12 + fontSize 14
 *   - 主按钮:height 40 + borderRadius 6 + bg brand + fontSize 14 fontWeight 500
 *   - 错误提示:rgba(220,38,38,*) 红 边框/底/文字(对齐 web ErrorAlert)
 *   - 协议行:16×16 方形复选框 borderRadius 4 + 嵌套 Text 链接
 *   - 第三方登录区:3 列 flexWrap,40×40 圆形按钮
 *   - QR tab:200×200 二维码占位 + 状态文案 + 刷新按钮
 *
 * i18n:本屏全部用户可感知文案(含 accessibilityLabel)一律经 t() 取键,不再有写死中文。
 *   - SSO 按钮走 t('auth.ssoLogin') / t('auth.ssoLoginLoading')(G-959)
 *   - QR 状态族 / 或分隔 / 微信大按钮 / 自动登录 / 登录进行中 / 一批 a11y label 走 t('auth.*'),
 *     眼睛按钮两态复用既有的 t('a11y.hidePassword') / t('a11y.showPassword'),条款与隐私的 a11y
 *     label 与相邻可见文案同键(G-924:此前写死简体中文,而宿主传的 t 是非中文档案 ⇒ 其他语言
 *     直接看到简体字,读屏端无论哪档语言都念中文);键住 messages/shared 五语言。
 *   - 宿主注入的数据(platform label、nation title、qrConfig.errorText)不是本屏文案,不取键。
 * 所有新增 props 可选,旧调用方只传 account/password 仍可工作(渲染为单一 password tab)。
 */
export type { LoginScreenProps }

// ===== 辅助函数 =====

/** image 专有 style sheet — module 顶层 const,所有子组件可直接引用
 *  (RN Image 的 style prop 拒绝 view/text style 联合,须独立成表)
 *  注:含 tk token 的 fallback 样式已移至组件内联样式(模块顶层无法访问 tk) */
const imageStyles = StyleSheet.create({
  thirdPartyIcon: {
    width: 28,
    height: 28,
    borderRadius: rnRadius.md,
    // 各平台墨迹在自身 viewBox 内垂直居中,槽位居中后墨迹中心才在同一水平线
    // (否则大尺寸图标如企微 35 / 飞书 32 相对 28 的图标整体下沉 2026-09-04)
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 图标网格用大号(2026-09-04:28 → 36,微信按钮内仍用 28 的 thirdPartyIcon)
  thirdPartyIconLg: {
    width: 36,
    height: 36,
    borderRadius: rnRadius.lg,
    // 同 thirdPartyIcon:槽位垂直居中,保证不同渲染尺寸的图标顶部/中心线一致
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrImage: {
    width: 200,
    height: 200,
  },
  qrPlatformIcon: {
    width: 20,
    height: 20,
    borderRadius: rnRadius.md,
  },
  logoImage: {
    width: 53,
    height: 53,
  },
})

/** tab key → i18n key 映射(对齐 web login-form.tsx) */
function tabLabelKey(tab: LoginTab): string {
  switch (tab) {
    case 'email':
      return 'auth.emailLogin'
    case 'phone':
      return 'auth.phoneCodeLogin'
    case 'password':
      return 'auth.passwordLogin'
    case 'qr':
      return 'auth.qrLogin'
    default:
      return 'auth.passwordLogin'
  }
}

/** tab key → 短标签:仅 2× 字号使用,完整文案仍由 accessibilityLabel 播报 */
function tabShortLabelKey(tab: LoginTab): string {
  switch (tab) {
    case 'email':
      return 'auth.email'
    case 'phone':
      return 'auth.code'
    case 'password':
      return 'auth.password'
    case 'qr':
      return 'auth.qrLoginShort'
    default:
      return 'auth.password'
  }
}

/** QR 状态文案 — 全部经 t() 取键(G-924:此前写死中文,而非中文语种的宿主 t 会原样端出简体)
 * 降级单平台分支没有平台对象可问 ⇒ 平台名取既键 auth.wechatLogin 的译文(中文档即"微信",
 * en/ja/ko 档即 "WeChat"),整句仍走带 {platform} 的 auth.qrScanTip,与平台切换分支同一条模板。 */
function qrStatusText(status: QrLoginStatus, t: TFunction, qrConfig?: QrLoginConfig): string {
  const scanTip = () => t('auth.qrScanTip', { platform: t('auth.wechatLogin') })
  switch (status) {
    case 'loading':
      return t('auth.qrLoading')
    case 'waiting':
      return scanTip()
    case 'scanned':
      return t('auth.qrScanned')
    case 'expired':
      return t('auth.qrExpired')
    case 'error':
      return qrConfig?.errorText ?? t('auth.qrLoadFailed')
    case 'idle':
      return scanTip()
    default:
      return scanTip()
  }
}

// ===== 样式集类型(向前引用,createStyles 在文件末尾) =====

type StyleSet = ReturnType<typeof createStyles>

// ===== 子组件 props 类型 =====

interface TabContentBaseProps {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  /** 主题档(必填透传):TextField 的 colorScheme 是必填 prop,类型层强制传主题 */
  colorScheme: AppThemeMode
  loading: boolean
  agreed: boolean
  onAgreedChange: (v: boolean) => void
  onOpenTerms?: () => void
  onOpenPrivacy?: () => void
  showAgreeErr: boolean
}

interface EmailTabContentProps extends TabContentBaseProps {
  email: string
  emailCode: string
  sending: boolean
  countdown: number
  onEmailChange?: (text: string) => void
  onEmailCodeChange?: (text: string) => void
  onSendCode?: () => void
  onLogin: () => void
  /** 账号登录历史(输入框聚焦时下拉;2026-09-06 邮箱 tab 对齐账号 tab) */
  loginHistory?: string[]
  /** 删除单条历史账号回调(可选;未传则不渲染 X) */
  onRemoveLoginHistory?: (account: string) => void
  /** 清空全部历史账号回调(可选;未传则不渲染清空) */
  onClearLoginHistory?: () => void
}

interface PhoneTabContentProps extends TabContentBaseProps {
  phone: string
  phoneCode: string
  sending: boolean
  countdown: number
  /** 手机号输入框前缀节点(区号展示,如 "+86");不传则输入框独占一行 */
  phonePrefixNode?: ReactNode
  /** 区号选择列表(传 nations + phoneHead 则渲染可点击区号选择器,优先级高于 phonePrefixNode) */
  nations?: NationOption[]
  /** 当前选中区号(如 '+86') */
  phoneHead?: string
  /** 区号列表是否展开 */
  nationShow?: boolean
  /** 展开/收起区号列表回调 */
  onToggleNationShow?: () => void
  /** 选中区号回调 */
  onSelectNation?: (nation: NationOption) => void
  onPhoneChange?: (text: string) => void
  onPhoneCodeChange?: (text: string) => void
  onSendCode?: () => void
  onLogin: () => void
  /** 运营商一键登录入口节点(可选;传则渲染在主登录按钮下方,未传不渲染) */
  carrierOneClickEntry?: ReactNode
  /** 账号登录历史(输入框聚焦时下拉;2026-09-06 手机号 tab 对齐账号 tab) */
  loginHistory?: string[]
  /** 删除单条历史账号回调(可选;未传则不渲染 X) */
  onRemoveLoginHistory?: (account: string) => void
  /** 清空全部历史账号回调(可选;未传则不渲染清空) */
  onClearLoginHistory?: () => void
}

interface PasswordTabContentProps extends TabContentBaseProps {
  account: string
  password: string
  onAccountChange: (text: string) => void
  onPasswordChange: (text: string) => void
  onLogin: () => void
  showPassword: boolean
  onToggleShowPassword: () => void
  onForgotPassword?: () => void
  // 密码显示/隐藏 图标(可选,对齐 web lucide Eye/EyeOff 视觉)
  // 类型为 ReactNode 以支持 lucide-react-native 的 <Eye />/<EyeOff /> SVG 组件
  // (RN <Image source={require('*.svg')} /> 在 Android/Web 不支持 SVG 渲染,会显示损坏)
  // 不传则 fallback 到 emoji(旧行为,不推荐 — emoji 在 Windows 渲染为损坏图)
  eyeIconShow?: ReactNode
  eyeIconHide?: ReactNode
  // ===== 自动登录 + 历史账号(2026-09-04,对齐 web 自动登录复选框 + 账号历史下拉) =====
  autoLogin: boolean
  onAutoLoginChange: (v: boolean) => void
  /** 账号登录历史(最新在前,最多 5;不传/为空则不显示下拉) */
  loginHistory?: string[]
  /** 删除单条历史账号回调(可选;未传则不渲染 X) */
  onRemoveLoginHistory?: (account: string) => void
  /** 清空全部历史账号回调(可选;未传则不渲染清空) */
  onClearLoginHistory?: () => void
}

interface QrTabContentProps {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  qrConfig?: QrLoginConfig
  /** 平台切换 tab 列表(传则渲染平台切换;不传则只显示单平台占位) */
  qrPlatforms?: QrPlatformOption[]
  /** QR 面板渲染函数(平台注入:mobile-rn 传 WebView 加载 web 端真实二维码) */
  renderQrPanel?: (platform: ThirdPartyPlatform, refreshKey: number) => ReactNode
}

interface AgreementRowProps {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  agreed: boolean
  onAgreedChange: (v: boolean) => void
  onOpenTerms?: () => void
  onOpenPrivacy?: () => void
  showAgreeErr: boolean
  /** 行右侧插槽(2026-09-04:密码 tab 放"自动登录"复选框,利用右侧空白) */
  rightNode?: ReactNode
}

interface PrimaryLoginButtonProps {
  t: TFunction
  styles: StyleSet
  loading: boolean
  onPress: () => void
}

interface ThirdPartyLoginAreaProps {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  options: ThirdPartyLoginOption[]
  loadingPlatform: ThirdPartyPlatform | null
  onLogin?: (platform: ThirdPartyPlatform) => void
}

// ===== 共享子组件 =====

/** 协议同意行 — 16×16 方形复选框 + 嵌套链接 Text(对齐 web AgreementCheckbox inline 模式) */
function AgreementRow({
  t,
  styles,
  agreed,
  onAgreedChange,
  onOpenTerms,
  onOpenPrivacy,
  showAgreeErr,
  rightNode,
}: AgreementRowProps) {
  return (
    <View style={styles.agreementRow}>
      <View style={styles.agreementRowMain}>
        <TouchableOpacity
          activeOpacity={0.6}
          hitSlop={14}
          style={[
            styles.checkbox,
            agreed ? styles.checkboxChecked : styles.checkboxUnchecked,
            showAgreeErr && !agreed ? styles.checkboxError : null,
          ]}
          onPress={() => onAgreedChange(!agreed)}
          activeOpacity={0.7}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: agreed }}
          accessibilityLabel={t('auth.agreeTermsCheckbox')}
        >
          {agreed ? <Check size={rnGeometry.controlGlyph} color={styles.checkmark.color} /> : null}
        </TouchableOpacity>
        <Text style={styles.agreementText}>
          {t('auth.agreePrefix')}
          <Text
            style={styles.agreementLink}
            onPress={onOpenTerms}
            accessibilityRole="link"
            accessibilityLabel={t('auth.termsOfService')}
          >
            {t('auth.termsOfService')}
          </Text>
          {t('auth.and')}
          <Text
            style={styles.agreementLink}
            onPress={onOpenPrivacy}
            accessibilityRole="link"
            accessibilityLabel={t('auth.privacyPolicy')}
          >
            {t('auth.privacyPolicy')}
          </Text>
        </Text>
        {rightNode}
      </View>
      {showAgreeErr && !agreed ? (
        <Text style={styles.agreementErrorText}>{t('auth.agreeRequired')}</Text>
      ) : null}
    </View>
  )
}

/** 主登录按钮(对齐 web h-10 Button bg-primary) */
function PrimaryLoginButton({ t, styles, loading, onPress }: PrimaryLoginButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.loginBtn, loading && styles.btnDisabled]}
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <Text style={styles.loginBtnText}>
        {loading ? t('auth.loginBtnLoading') : t('auth.loginBtn')}
      </Text>
    </TouchableOpacity>
  )
}

/** 第三方登录区 — 自适应居中网格 + 28×28 圆角图标 + 分隔线(对齐 web ThirdPartyLoginButtons 视觉)
 * 2026-08-04 优化:删除"第三方登录"标题(冗余,分隔线"或"已足够分隔);
 * 图标从 44×44 圆形(borderRadius 22,违反圆角守门)改为 28×28 圆角(borderRadius 6,rounded-md);
 * 网格从固定 4 列百分比改为居中 flexWrap,适配不同平台登录方式数量(2/4/5 个)。 */
function ThirdPartyLoginArea({
  t,
  styles,
  tk,
  options,
  loadingPlatform,
  onLogin,
}: ThirdPartyLoginAreaProps) {
  // 微信为主推登录方式:独立大按钮(规格对齐主登录按钮),其余平台留在"或"下方图标网格
  const wechatOpt = options.find((o) => o.platform === 'wechat')
  const restOptions = options.filter((o) => o.platform !== 'wechat')
  const renderThirdPartyIcon = (opt: ThirdPartyLoginOption, isLoading: boolean) => {
    if (isLoading) {
      return <ActivityIndicator size="small" color={tk.brand.DEFAULT} />
    }
    if (opt.iconNode) {
      /* svg-transformer 组件节点(36×36 大号容器,对齐图标网格) */
      return <View style={imageStyles.thirdPartyIconLg}>{opt.iconNode}</View>
    }
    if (opt.iconSource) {
      return (
        <Image source={opt.iconSource} style={imageStyles.thirdPartyIconLg} resizeMode="contain" />
      )
    }
    return (
      <View
        style={[
          {
            width: 36,
            height: 36,
            borderRadius: rnRadius.lg,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tk.text.secondary,
          },
          !!opt.brandColor && { backgroundColor: opt.brandColor },
        ]}
      >
        <Text
          style={{
            color: tk.surface.light,
            fontSize: rnType.caption.size,
            fontWeight: FONT_WEIGHTS.semibold,
            lineHeight: 13,
          }}
        >
          {opt.label.charAt(0).toUpperCase()}
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.thirdPartyArea}>
      {wechatOpt ? (
        <WeChatLoginButton
          t={t}
          styles={styles}
          tk={tk}
          opt={wechatOpt}
          loading={loadingPlatform === 'wechat'}
          onPress={onLogin}
        />
      ) : null}
      {restOptions.length > 0 ? (
        <>
          {/* 分隔:§4 禁分割线,左右细线已清,居中「或」文字 + 上下间距分隔(对齐 web 端) */}
          <View style={styles.thirdPartyDivider}>
            <Text style={styles.thirdPartyDividerText}>{t('auth.or')}</Text>
          </View>
          <View style={styles.thirdPartyGrid}>
            {restOptions.map((opt) => {
              const disabled = !opt.enabled || opt.forceDisabled === true
              const isLoading = loadingPlatform === opt.platform
              return (
                <TouchableOpacity
                  key={opt.platform}
                  style={[styles.thirdPartyBtn, disabled ? styles.thirdPartyBtnDisabled : null]}
                  onPress={() => !disabled && onLogin?.(opt.platform)}
                  disabled={disabled}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                >
                  {renderThirdPartyIcon(opt, isLoading)}
                </TouchableOpacity>
              )
            })}
          </View>
        </>
      ) : null}
    </View>
  )
}

/** 微信主推登录按钮 — 规格对齐主登录按钮(高 50 / 圆角 15 / 微信品牌绿 #07C160),
 *  图标 + 登录文案(取 auth.wechatLoginBtn),让用户明确微信为主要登录方式(2026-09-04 用户需求) */
function WeChatLoginButton({
  t,
  styles,
  tk,
  opt,
  loading,
  onPress,
}: {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  opt: ThirdPartyLoginOption
  loading: boolean
  onPress?: (platform: ThirdPartyPlatform) => void
}) {
  const disabled = !opt.enabled || opt.forceDisabled === true
  return (
    <TouchableOpacity
      style={[styles.wechatLoginBtn, disabled ? styles.btnDisabled : null]}
      onPress={() => !disabled && onPress?.('wechat')}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t('auth.wechatLoginBtn')}
    >
      {loading ? (
        <ActivityIndicator size="small" color={tk.surface.light} />
      ) : (
        <>
          {opt.iconNode ? (
            <View style={imageStyles.thirdPartyIcon}>{opt.iconNode}</View>
          ) : opt.iconSource ? (
            <Image
              source={opt.iconSource}
              style={imageStyles.thirdPartyIcon}
              resizeMode="contain"
            />
          ) : null}
          <Text style={styles.wechatLoginBtnText}>{t('auth.wechatLoginBtn')}</Text>
        </>
      )}
    </TouchableOpacity>
  )
}

// ===== 4 个 tab 子组件 =====

/** 历史账号下拉(账号/邮箱/手机号通用;对齐 web AccountHistoryInput:共用列表 + 单条删除 + 清空全部) */
function HistoryDropdown({
  t,
  styles,
  tk,
  items,
  onSelect,
  onClose,
  onRemove,
  onClear,
}: {
  t: TFunction
  styles: StyleSet
  tk: AppThemeTokens
  items: string[]
  onSelect: (value: string) => void
  onClose: () => void
  onRemove?: (value: string) => void
  onClear?: () => void
}) {
  return (
    <View style={styles.historyDropdown}>
      {items.map((acc) => (
        <View key={acc} style={styles.historyItem}>
          <TouchableOpacity
            style={styles.historyItemMain}
            onPress={() => {
              onSelect(acc)
              onClose()
            }}
            activeOpacity={0.6}
            accessibilityRole="button"
            accessibilityLabel={t('auth.selectHistoryAccount', { account: acc })}
          >
            <Text style={styles.historyItemText} numberOfLines={1}>
              {acc}
            </Text>
          </TouchableOpacity>
          {onRemove ? (
            <TouchableOpacity
              style={styles.historyItemDel}
              onPress={() => {
                onRemove(acc)
                if (items.length <= 1) onClose()
              }}
              activeOpacity={0.6}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t('auth.removeAccount')}
            >
              <X size={14} color={tk.text.secondary} />
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
      {onClear ? (
        <TouchableOpacity
          style={styles.historyClear}
          onPress={() => {
            onClear()
            onClose()
          }}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={t('auth.clearHistory')}
        >
          <Text style={styles.historyClearText}>{t('auth.clearHistory')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

/** 邮箱验证码登录(对齐 web EmailCodeLoginForm) */
function EmailTabContent({
  t,
  styles,
  tk,
  colorScheme,
  email,
  emailCode,
  sending,
  countdown,
  onEmailChange,
  onEmailCodeChange,
  onSendCode,
  onLogin,
  loading,
  agreed,
  onAgreedChange,
  onOpenTerms,
  onOpenPrivacy,
  showAgreeErr,
  loginHistory,
  onRemoveLoginHistory,
  onClearLoginHistory,
}: EmailTabContentProps) {
  const sendDisabled = !email || sending || countdown > 0
  // 历史账号下拉(邮箱输入框聚焦时展示;对齐账号 tab)
  const [emailFocused, setEmailFocused] = useState(false)
  const emailHistoryFiltered = (loginHistory ?? []).filter((a) => a !== email && a.length > 0)
  return (
    <View style={styles.tabContent}>
      <View style={styles.field}>
        <Text style={styles.label}>{t('auth.email')}</Text>
        <View>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            focusedStyle={styles.inputFocused}
            value={email}
            onChangeText={onEmailChange}
            placeholder={t('auth.emailPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
          />
          {/* 历史账号下拉:邮箱输入框聚焦时展示 */}
          {emailFocused && emailHistoryFiltered.length > 0 ? (
            <HistoryDropdown
              t={t}
              styles={styles}
              tk={tk}
              items={emailHistoryFiltered}
              onSelect={(acc) => onEmailChange?.(acc)}
              onClose={() => setEmailFocused(false)}
              onRemove={onRemoveLoginHistory}
              onClear={onClearLoginHistory}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>{t('auth.code')}</Text>
        <View style={styles.codeRow}>
          <TextField
            colorScheme={colorScheme}
            style={[styles.input, styles.codeInput]}
            focusedStyle={styles.inputFocused}
            value={emailCode}
            onChangeText={(text) => onEmailCodeChange?.(text.replace(/\D/g, '').slice(0, 6))}
            placeholder={t('auth.codePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
          />
          <TouchableOpacity
            style={[styles.sendCodeBtn, sendDisabled && styles.btnDisabled]}
            onPress={onSendCode}
            disabled={sendDisabled}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('auth.getVerificationCode')}
          >
            {sending ? (
              <ActivityIndicator size="small" color={tk.text.primary} />
            ) : (
              <Text style={styles.sendCodeBtnText}>
                {countdown > 0
                  ? t('auth.resendCode', { seconds: countdown })
                  : t('auth.getVerificationCode')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
      <AgreementRow
        t={t}
        styles={styles}
        tk={tk}
        agreed={agreed}
        onAgreedChange={onAgreedChange}
        onOpenTerms={onOpenTerms}
        onOpenPrivacy={onOpenPrivacy}
        showAgreeErr={showAgreeErr}
      />
      <PrimaryLoginButton t={t} styles={styles} loading={loading} onPress={onLogin} />
    </View>
  )
}

/** 手机验证码登录(对齐 web PhoneCodeLoginForm) */
function PhoneTabContent({
  t,
  styles,
  tk,
  colorScheme,
  phone,
  phoneCode,
  sending,
  countdown,
  phonePrefixNode,
  nations,
  phoneHead,
  nationShow,
  onToggleNationShow,
  onSelectNation,
  onPhoneChange,
  onPhoneCodeChange,
  onSendCode,
  onLogin,
  carrierOneClickEntry,
  loading,
  agreed,
  onAgreedChange,
  onOpenTerms,
  onOpenPrivacy,
  showAgreeErr,
  loginHistory,
  onRemoveLoginHistory,
  onClearLoginHistory,
}: PhoneTabContentProps) {
  const sendDisabled = !phone || sending || countdown > 0
  // 区号前缀框与手机号输入框联动聚焦:输入框聚焦时前缀框同步高亮(2026-09-04)
  const [phoneFocused, setPhoneFocused] = useState(false)
  // 历史账号下拉:手机号输入框聚焦时展示(对齐账号 tab)
  const phoneHistoryFiltered = (loginHistory ?? []).filter((a) => a !== phone && a.length > 0)
  // 区号选择器模式:传入 nations + phoneHead + onToggleNationShow 时启用(优先级高于 phonePrefixNode)
  const hasNationSelector = !!nations && !!phoneHead && !!onToggleNationShow
  return (
    <View style={styles.tabContent}>
      {/* 运营商一键登录:零输入成本的首选登录路径,置顶为第一 CTA(对齐主流 App 登录页);
          未配置通道时 wrapper 不注入节点,整块隐藏走验证码降级 */}
      {carrierOneClickEntry ? (
        <>
          {carrierOneClickEntry}
          {/* 分隔:与下方验证码登录表单区分主次(复用第三方登录区居中「或」样式,§4 已清线) */}
          <View style={styles.thirdPartyDivider}>
            <Text style={styles.thirdPartyDividerText}>{t('auth.or')}</Text>
          </View>
        </>
      ) : null}
      <View style={styles.field}>
        <Text style={styles.label}>{t('auth.phone')}</Text>
        {hasNationSelector ? (
          <View>
            <View style={[styles.phoneRow, phoneFocused && styles.phoneRowFocused]}>
              <Tappable
                style={styles.areaBox}
                onPress={onToggleNationShow}
                accessibilityRole="button"
                accessibilityLabel={t('auth.selectAreaCode')}
              >
                <Text style={styles.areaText}>{phoneHead}</Text>
                <ChevronDown
                  size={10}
                  color={tk.text.secondary}
                  style={{ marginLeft: rnSpacing['xs-loose'] }}
                />
              </Tappable>
              <TextField
                colorScheme={colorScheme}
                style={[styles.input, styles.phoneInputWithArea]}
                focusedStyle={styles.phoneInputFocused}
                value={phone}
                onFocus={() => setPhoneFocused(true)}
                onBlur={() => setPhoneFocused(false)}
                onChangeText={(text) => onPhoneChange?.(text.replace(/\D/g, '').slice(0, 11))}
                placeholder={t('auth.phonePlaceholder')}
                placeholderTextColor={tk.text.secondary}
                keyboardType="number-pad"
                maxLength={11}
                textContentType="telephoneNumber"
              />
            </View>
            {nationShow ? (
              <View style={styles.nationBox}>
                {nations.map((n) => {
                  const active = n.content === phoneHead
                  return (
                    <Tappable
                      key={n.id}
                      style={[styles.nationItem, active && styles.nationItemActive]}
                      onPress={() => onSelectNation?.(n)}
                      accessibilityRole="button"
                      accessibilityLabel={`${n.title} ${n.content}`}
                    >
                      <Text style={[styles.nationTitle, active && styles.nationTitleActive]}>
                        {n.title}
                      </Text>
                      <Text style={[styles.nationCode, active && styles.nationCodeActive]}>
                        {n.content}
                      </Text>
                    </Tappable>
                  )
                })}
              </View>
            ) : null}
            {/* 历史账号下拉:手机号输入框聚焦时展示(对齐账号 tab) */}
            {phoneFocused && phoneHistoryFiltered.length > 0 ? (
              <HistoryDropdown
                t={t}
                styles={styles}
                tk={tk}
                items={phoneHistoryFiltered}
                onSelect={(acc) => onPhoneChange?.(acc)}
                onClose={() => setPhoneFocused(false)}
                onRemove={onRemoveLoginHistory}
                onClear={onClearLoginHistory}
              />
            ) : null}
          </View>
        ) : phonePrefixNode ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm }}>
            {phonePrefixNode}
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, { flex: 1 }]}
              focusedStyle={styles.inputFocused}
              value={phone}
              onChangeText={(text) => onPhoneChange?.(text.replace(/\D/g, '').slice(0, 11))}
              placeholder={t('auth.phonePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="number-pad"
              maxLength={11}
              textContentType="telephoneNumber"
            />
          </View>
        ) : (
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            focusedStyle={styles.inputFocused}
            value={phone}
            onChangeText={(text) => onPhoneChange?.(text.replace(/\D/g, '').slice(0, 11))}
            placeholder={t('auth.phonePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            keyboardType="number-pad"
            maxLength={11}
            textContentType="telephoneNumber"
          />
        )}
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>{t('auth.code')}</Text>
        <View style={styles.codeRow}>
          <TextField
            colorScheme={colorScheme}
            style={[styles.input, styles.codeInput]}
            focusedStyle={styles.inputFocused}
            value={phoneCode}
            onChangeText={(text) => onPhoneCodeChange?.(text.replace(/\D/g, '').slice(0, 6))}
            placeholder={t('auth.codePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
          />
          <TouchableOpacity
            style={[styles.sendCodeBtn, sendDisabled && styles.btnDisabled]}
            onPress={onSendCode}
            disabled={sendDisabled}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('auth.getVerificationCode')}
          >
            {sending ? (
              <ActivityIndicator size="small" color={tk.text.primary} />
            ) : (
              <Text style={styles.sendCodeBtnText}>
                {countdown > 0
                  ? t('auth.resendCode', { seconds: countdown })
                  : t('auth.getVerificationCode')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
      <AgreementRow
        t={t}
        styles={styles}
        tk={tk}
        agreed={agreed}
        onAgreedChange={onAgreedChange}
        onOpenTerms={onOpenTerms}
        onOpenPrivacy={onOpenPrivacy}
        showAgreeErr={showAgreeErr}
      />
      <PrimaryLoginButton t={t} styles={styles} loading={loading} onPress={onLogin} />
    </View>
  )
}

/** 账号密码登录(对齐 web PasswordLoginForm) */
function PasswordTabContent({
  t,
  styles,
  tk,
  colorScheme,
  account,
  password,
  onAccountChange,
  onPasswordChange,
  onLogin,
  loading,
  showPassword,
  onToggleShowPassword,
  eyeIconShow,
  eyeIconHide,
  agreed,
  onAgreedChange,
  onOpenTerms,
  onOpenPrivacy,
  showAgreeErr,
  onForgotPassword,
  autoLogin,
  onAutoLoginChange,
  loginHistory,
  onRemoveLoginHistory,
  onClearLoginHistory,
}: PasswordTabContentProps) {
  // 历史账号下拉(账号输入框聚焦时展示;选中/失焦后收起)
  const [accountFocused, setAccountFocused] = useState(false)
  const historyFiltered = (loginHistory ?? []).filter((a) => a !== account && a.length > 0)
  return (
    <View style={styles.tabContent}>
      <View style={styles.field}>
        <Text style={styles.label}>{t('auth.account')}</Text>
        <View>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            focusedStyle={styles.inputFocused}
            value={account}
            onChangeText={onAccountChange}
            placeholder={t('auth.accountPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="username"
            onFocus={() => setAccountFocused(true)}
            onBlur={() => setAccountFocused(false)}
          />
          {/* 历史账号下拉:绝对定位悬浮在输入框正下方,不挤压布局 */}
          {accountFocused && historyFiltered.length > 0 ? (
            <HistoryDropdown
              t={t}
              styles={styles}
              tk={tk}
              items={historyFiltered}
              onSelect={(acc) => onAccountChange(acc)}
              onClose={() => setAccountFocused(false)}
              onRemove={onRemoveLoginHistory}
              onClear={onClearLoginHistory}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text style={styles.label}>{t('auth.password')}</Text>
          {onForgotPassword ? (
            <TouchableOpacity
              onPress={onForgotPassword}
              activeOpacity={0.7}
              accessibilityRole="link"
              accessibilityLabel={t('auth.forgotPassword')}
            >
              <Text style={styles.forgotLink}>{t('auth.forgotPassword')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <PasswordField
          colorScheme={colorScheme}
          containerStyle={styles.passwordRow}
          style={[styles.input, styles.passwordInput]}
          focusedStyle={styles.inputFocused}
          value={password}
          onChangeText={onPasswordChange}
          placeholder={t('auth.passwordPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          visible={showPassword}
          onVisibleChange={() => onToggleShowPassword()}
          showLabel={t('a11y.showPassword')}
          hideLabel={t('a11y.hidePassword')}
          visibleIcon={eyeIconHide}
          hiddenIcon={eyeIconShow}
          toggleTestID="login-password-toggle"
          textContentType="password"
        />
      </View>
      <AgreementRow
        t={t}
        styles={styles}
        tk={tk}
        agreed={agreed}
        onAgreedChange={onAgreedChange}
        onOpenTerms={onOpenTerms}
        onOpenPrivacy={onOpenPrivacy}
        showAgreeErr={showAgreeErr}
        rightNode={
          // 自动登录复选框(对齐 web 密码登录;勾选后登录成功记住凭据 + 下次启动静默登录)
          <TouchableOpacity
            style={styles.autoLoginRow}
            onPress={() => onAutoLoginChange(!autoLogin)}
            activeOpacity={0.7}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: autoLogin }}
            accessibilityLabel={t('auth.autoLogin')}
          >
            <View
              style={[
                styles.checkbox,
                autoLogin ? styles.checkboxChecked : styles.checkboxUnchecked,
              ]}
            >
              {autoLogin ? (
                <Check size={rnGeometry.controlGlyph} color={styles.checkmark.color} />
              ) : null}
            </View>
            <Text style={styles.autoLoginText}>{t('auth.autoLogin')}</Text>
          </TouchableOpacity>
        }
      />
      <PrimaryLoginButton t={t} styles={styles} loading={loading} onPress={onLogin} />
    </View>
  )
}

/** 扫码登录(对齐 web QrTab,支持平台切换 tab + 二维码占位 + 打开网页按钮)
 * 2026-08-04 升级:从简版占位升级为平台切换 tab 设计,对齐 web 端 qr-tab.tsx。
 * - 传入 qrPlatforms:渲染 4 平台切换 tab(微信/企微/钉钉/飞书)
 * - 每个平台显示二维码占位(图标 + "请使用XX扫码登录"文案)
 * - "打开网页"按钮(跳到 web 端完成扫码,RN 端无法直接加载 SDK)
 * - 未传 qrPlatforms:降级为单平台占位(旧行为) */
function QrTabContent({ t, styles, tk, qrConfig, qrPlatforms, renderQrPanel }: QrTabContentProps) {
  const [activePlatform, setActivePlatform] = useState<ThirdPartyPlatform | null>(
    qrPlatforms?.[0]?.key ?? null,
  )
  // refreshKey:变化时重新渲染二维码面板(renderQrPanel 注入的 WebView 会重新加载)
  const [refreshKey, setRefreshKey] = useState(0)

  const currentPlatform = qrPlatforms?.find((p) => p.key === activePlatform) ?? qrPlatforms?.[0]
  const status: QrLoginStatus = qrConfig?.status ?? 'idle'
  const showRefresh = status === 'expired' || status === 'error' || !!renderQrPanel
  const isLoading = status === 'loading'
  const qrSource = qrConfig?.qrSource ?? null

  // 有平台列表时用平台名(label 是宿主注入的数据),否则走 QR 状态族文案
  const statusText = currentPlatform
    ? t('auth.qrScanTip', { platform: currentPlatform.label })
    : qrStatusText(status, t, qrConfig)

  // 平台切换 tab 等宽:用 flex: 1 + flexBasis: 0 + minWidth: 0
  // minWidth: 0 是关键 — RN-web/CSS flexbox 默认 min-width: auto,会被内容撑宽,
  // 设置 minWidth: 0 后 flex 子元素严格等分剩余空间,不受内容(图标+文字)影响。
  // tabCount 用于无障碍标签,不参与宽度计算。
  const tabCount = qrPlatforms?.length ?? 1
  void tabCount // 仅用于潜在的无障碍标签,不参与样式计算

  // RN 端打开 web 端扫码页面(Linking)
  const handleOpenWeb = () => {
    if (!currentPlatform?.webUrl) return
    Linking.openURL(currentPlatform.webUrl).catch(() => {})
  }

  // 有平台列表:渲染平台切换 tab + 二维码占位 + 打开网页按钮
  if (qrPlatforms && qrPlatforms.length > 0) {
    return (
      <View style={styles.qrContainer}>
        {/* 平台切换 tab(对齐 web 端 qr-tab.tsx) */}
        <View style={styles.qrPlatformTabBar}>
          {qrPlatforms.map((p) => {
            const active = p.key === activePlatform
            return (
              <TouchableOpacity
                key={p.key}
                style={[styles.qrPlatformTab, active && styles.qrPlatformTabActive]}
                onPress={() => setActivePlatform(p.key)}
                activeOpacity={0.7}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={p.label}
              >
                {p.iconSource ? (
                  <Image
                    source={p.iconSource}
                    style={imageStyles.qrPlatformIcon}
                    resizeMode="contain"
                  />
                ) : (
                  <View
                    style={[
                      {
                        width: 20,
                        height: 20,
                        borderRadius: rnRadius.md,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: tk.text.secondary,
                      },
                      !!p.brandColor && { backgroundColor: p.brandColor },
                    ]}
                  >
                    <Text
                      style={{
                        color: tk.surface.light,
                        fontSize: rnType.badge.size,
                        fontWeight: FONT_WEIGHTS.semibold,
                        lineHeight: rnType.badge.lineHeight,
                      }}
                    >
                      {p.label.charAt(0)}
                    </Text>
                  </View>
                )}
                <Text
                  style={[styles.qrPlatformTabText, active && styles.qrPlatformTabTextActive]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* 二维码区域:优先用 renderQrPanel 渲染真实二维码(WebView),否则占位 */}
        <View style={[styles.qrBox, !renderQrPanel && !qrSource && styles.qrBoxPlaceholder]}>
          {renderQrPanel && activePlatform ? (
            renderQrPanel(activePlatform, refreshKey)
          ) : isLoading ? (
            <ActivityIndicator size="large" color={tk.brand.DEFAULT} />
          ) : qrSource ? (
            <Image source={qrSource} style={imageStyles.qrImage} resizeMode="contain" />
          ) : (
            // 占位:二维码图标(用文字模拟,避免新增依赖)
            <View style={styles.qrPlaceholderIcon}>
              <QrCode size={56} color={tk.text.secondary} />
            </View>
          )}
        </View>

        {/* 状态文案 */}
        <Text style={styles.qrStatusText}>{statusText}</Text>

        {/* 操作行:刷新 + 打开网页 */}
        <View style={styles.qrActionRow}>
          {showRefresh ? (
            <TouchableOpacity
              style={styles.qrRefreshBtn}
              onPress={() => {
                setRefreshKey((k) => k + 1)
                qrConfig?.onRefresh?.()
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('auth.qrRefresh')}
            >
              <Text style={styles.qrRefreshText}>{t('auth.qrRefresh')}</Text>
            </TouchableOpacity>
          ) : null}
          {currentPlatform?.webUrl ? (
            <TouchableOpacity
              style={styles.qrOpenWebBtn}
              onPress={handleOpenWeb}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('auth.qrOpenWeb')}
            >
              <Text style={styles.qrOpenWebText}>{t('auth.qrOpenWeb')}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    )
  }

  // 无平台列表:降级为单平台占位(旧行为)
  return (
    <View style={styles.qrContainer}>
      <View style={styles.qrBox}>
        {isLoading ? (
          <ActivityIndicator size="large" color={tk.brand.DEFAULT} />
        ) : qrSource ? (
          <Image source={qrSource} style={imageStyles.qrImage} resizeMode="contain" />
        ) : (
          <Text style={styles.qrPlaceholderText}>{t('auth.qrLoading')}</Text>
        )}
      </View>
      <Text style={styles.qrStatusText}>{qrStatusText(status, t, qrConfig)}</Text>
      {showRefresh && qrConfig?.onRefresh ? (
        <TouchableOpacity
          style={styles.qrRefreshBtn}
          onPress={qrConfig.onRefresh}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('auth.qrRefresh')}
        >
          <Text style={styles.qrRefreshText}>{t('auth.qrRefresh')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

// ===== 主组件 =====

export function LoginScreen(props: LoginScreenProps) {
  const {
    t,
    colorScheme = 'light',
    logoSource,
    logoNode,
    tabs,
    defaultTab,
    account,
    password,
    loading,
    ssoLoading,
    error,
    onAccountChange,
    onPasswordChange,
    onLogin,
    onSsoLogin,
    // email
    email,
    emailCode,
    emailCodeSending,
    emailCountdown,
    onEmailChange,
    onEmailCodeChange,
    onSendEmailCode,
    onLoginByEmailCode,
    // phone
    phone,
    phoneCode,
    phoneCodeSending,
    phoneCountdown,
    phonePrefixNode,
    nations,
    phoneHead,
    nationShow,
    onToggleNationShow,
    onSelectNation,
    onPhoneChange,
    onPhoneCodeChange,
    onSendPhoneCode,
    onLoginByPhoneCode,
    // 运营商一键登录入口(phone tab 内,可选)
    carrierOneClickEntry,
    // tab 切换回调
    onTabChange,
    // qr
    qrConfig,
    qrPlatforms,
    renderQrPanel,
    // third party
    thirdPartyOptions,
    onThirdPartyLogin,
    thirdPartyLoadingPlatform,
    // agreement
    agreed: agreedProp,
    onAgreedChange,
    onOpenTerms,
    onOpenPrivacy,
    // forgot + register
    onForgotPassword,
    onRegister,
    // auto login + account history(2026-09-04,对齐 web 密码登录)
    autoLogin,
    onAutoLoginChange,
    loginHistory,
    onRemoveLoginHistory,
    onClearLoginHistory,
    // eye icons
    eyeIconShow,
    eyeIconHide,
    // welcome 图标节点(对齐 web AuthShell welcome.svg)
    welcomeNode,
  } = props

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk, colorScheme), [tk, colorScheme])
  // 2× 字号下 3 等分 tab 每格约 106dp,"验证码登录" 需要 140dp 会折行;
  // 只换短标签保单行,完整文案交给 TalkBack,不使用 maxFontSizeMultiplier 截字号。
  const compactTabLabels = PixelRatio.getFontScale() >= 1.8

  const tabsList = useMemo<readonly LoginTab[]>(() => tabs ?? ['password'], [tabs])
  const [activeTab, setActiveTab] = useState<LoginTab>(defaultTab ?? tabsList[0] ?? 'password')
  const [internalAgreed, setInternalAgreed] = useState(false)
  const [showAgreeErr, setShowAgreeErr] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const agreed = agreedProp ?? internalAgreed
  const disabled = loading || ssoLoading
  const showTabBar = tabsList.length > 1
  const isQrTab = activeTab === 'qr'

  const handleAgreedChange = (v: boolean) => {
    setInternalAgreed(v)
    onAgreedChange?.(v)
    if (v) setShowAgreeErr(false)
  }

  const handleTabChange = (tab: LoginTab) => {
    setActiveTab(tab)
    setShowAgreeErr(false)
  }

  // tab 变化回调(wrapper 注入,可选):初始 defaultTab 也会触发一次,供调用方做"tab 进入时副作业"
  // (如手机号 tab 进入时用 getRecentPhone() 自动回填最近手机号)。
  useEffect(() => {
    onTabChange?.(activeTab)
  }, [activeTab])

  // 协议校验:未勾选 → 阻止提交 + 显示红色提示(对齐 web inline 模式)
  const requireAgree = (): boolean => {
    if (!agreed) {
      setShowAgreeErr(true)
      return false
    }
    return true
  }

  const handlePasswordLogin = () => {
    if (!requireAgree()) return
    onLogin()
  }

  const handleEmailLogin = () => {
    if (!requireAgree()) return
    onLoginByEmailCode?.()
  }

  const handlePhoneLogin = () => {
    if (!requireAgree()) return
    onLoginByPhoneCode?.()
  }

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        {/* 顶部 logo 区(对齐 web AuthShell:logo 31×31 + welcome 图 340×52) */}
        <View style={styles.header}>
          {logoNode ??
            (logoSource ? (
              <Image source={logoSource} style={imageStyles.logoImage} resizeMode="contain" />
            ) : (
              <View style={styles.logoBox}>
                <Text style={styles.logoText}>IHUI</Text>
              </View>
            ))}
          {welcomeNode ?? <Text style={styles.welcomeText}>IHUI AI</Text>}
        </View>

        {/* 错误提示(对齐 web ErrorAlert) */}
        {error ? (
          <View style={styles.errorAlert}>
            <AlertTriangle size={14} color={tk.danger.DEFAULT} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* 4 tab 切换条(仅多 tab 时显示,单 tab 默认 password 向后兼容) */}
        {showTabBar ? (
          <View style={styles.tabBar}>
            {tabsList.map((tab) => {
              const active = tab === activeTab
              const fullLabel = t(tabLabelKey(tab))
              const visibleLabel = compactTabLabels ? t(tabShortLabelKey(tab)) : fullLabel
              return (
                <TouchableOpacity
                  key={tab}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                  onPress={() => handleTabChange(tab)}
                  activeOpacity={0.7}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                    accessibilityLabel={fullLabel}
                    numberOfLines={1}
                  >
                    {visibleLabel}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        ) : null}

        {/* Tab 内容 */}
        {activeTab === 'email' ? (
          <EmailTabContent
            t={t}
            styles={styles}
            tk={tk}
            colorScheme={colorScheme}
            email={email ?? ''}
            emailCode={emailCode ?? ''}
            sending={emailCodeSending ?? false}
            countdown={emailCountdown ?? 0}
            onEmailChange={onEmailChange}
            onEmailCodeChange={onEmailCodeChange}
            onSendCode={onSendEmailCode}
            onLogin={handleEmailLogin}
            loading={loading}
            loginHistory={loginHistory}
            onRemoveLoginHistory={onRemoveLoginHistory}
            onClearLoginHistory={onClearLoginHistory}
            agreed={agreed}
            onAgreedChange={handleAgreedChange}
            onOpenTerms={onOpenTerms}
            onOpenPrivacy={onOpenPrivacy}
            showAgreeErr={showAgreeErr}
          />
        ) : null}

        {activeTab === 'phone' ? (
          <PhoneTabContent
            t={t}
            styles={styles}
            tk={tk}
            colorScheme={colorScheme}
            phone={phone ?? ''}
            phoneCode={phoneCode ?? ''}
            sending={phoneCodeSending ?? false}
            countdown={phoneCountdown ?? 0}
            phonePrefixNode={phonePrefixNode}
            nations={nations}
            phoneHead={phoneHead}
            nationShow={nationShow}
            onToggleNationShow={onToggleNationShow}
            onSelectNation={onSelectNation}
            onPhoneChange={onPhoneChange}
            onPhoneCodeChange={onPhoneCodeChange}
            onSendCode={onSendPhoneCode}
            onLogin={handlePhoneLogin}
            carrierOneClickEntry={carrierOneClickEntry}
            loading={loading}
            loginHistory={loginHistory}
            onRemoveLoginHistory={onRemoveLoginHistory}
            onClearLoginHistory={onClearLoginHistory}
            agreed={agreed}
            onAgreedChange={handleAgreedChange}
            onOpenTerms={onOpenTerms}
            onOpenPrivacy={onOpenPrivacy}
            showAgreeErr={showAgreeErr}
          />
        ) : null}

        {activeTab === 'password' ? (
          <PasswordTabContent
            t={t}
            styles={styles}
            tk={tk}
            colorScheme={colorScheme}
            account={account}
            password={password}
            onAccountChange={onAccountChange}
            onPasswordChange={onPasswordChange}
            onLogin={handlePasswordLogin}
            loading={loading}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((s) => !s)}
            eyeIconShow={eyeIconShow}
            eyeIconHide={eyeIconHide}
            agreed={agreed}
            onAgreedChange={handleAgreedChange}
            onOpenTerms={onOpenTerms}
            onOpenPrivacy={onOpenPrivacy}
            showAgreeErr={showAgreeErr}
            onForgotPassword={onForgotPassword}
            autoLogin={autoLogin ?? false}
            onAutoLoginChange={onAutoLoginChange ?? (() => {})}
            loginHistory={loginHistory}
            onRemoveLoginHistory={onRemoveLoginHistory}
            onClearLoginHistory={onClearLoginHistory}
          />
        ) : null}

        {activeTab === 'qr' ? (
          <QrTabContent
            t={t}
            styles={styles}
            tk={tk}
            qrConfig={qrConfig}
            qrPlatforms={qrPlatforms}
            renderQrPanel={renderQrPanel}
          />
        ) : null}

        {/* 第三方登录区(qr tab 不重复显示) */}
        {!isQrTab && thirdPartyOptions && thirdPartyOptions.length > 0 ? (
          <ThirdPartyLoginArea
            t={t}
            styles={styles}
            tk={tk}
            options={thirdPartyOptions}
            loadingPlatform={thirdPartyLoadingPlatform ?? null}
            onLogin={onThirdPartyLogin}
          />
        ) : null}

        {/* SSO 按钮(对齐 web outline 按钮);无回跳通道的平台不传 onSsoLogin,不渲染 */}
        {onSsoLogin ? (
          <TouchableOpacity
            style={[styles.ssoBtn, disabled && styles.btnDisabled]}
            onPress={onSsoLogin}
            disabled={disabled}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Text style={styles.ssoBtnText}>
              {ssoLoading ? t('auth.ssoLoginLoading') : t('auth.ssoLogin')}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* 注册链接(卡片底部水平排列) */}
        {onRegister ? (
          <View style={styles.registerRow}>
            <Text style={styles.registerText}>{t('auth.noAccount')}</Text>
            <TouchableOpacity
              onPress={onRegister}
              activeOpacity={0.7}
              accessibilityRole="link"
              accessibilityLabel={t('auth.registerNow')}
            >
              <Text style={styles.registerLink}>{t('auth.registerNow')}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  )
}

// ===== 样式 =====

function createStyles(tk: AppThemeTokens, colorScheme: 'light' | 'dark') {
  // 页面/卡片背景:严格随主题(2026-09-04 token 统一后 surface.card 深色即 #1A1A1A,
  // 对齐 web 端 .dark --color-card = hsl(0 0% 10%);浅色 surface.light 纯白,无需硬编码)
  const surface = colorScheme === 'dark' ? tk.surface.card : tk.surface.light
  // 品牌按钮文字:浅色品牌=黑底→白字,深色品牌=白底→黑字
  const onBrandText = tk.brand.foreground
  // 输入框底色:web Input 为 bg-transparent(透出页面底色),RN 对应用 surface(与页面同底),
  // 靠边框区分层级,已不再使用 surface.muted 填充(2026-09-06 对齐 web 移除 inputBg)
  const inputBorder = colorScheme === 'dark' ? tk.border.medium : tk.border.light
  return StyleSheet.create({
    page: {
      // 2026-12-01:RN 端 2× 字号把整屏套进 ScrollView 后，flex:1（basis 0）会把页面
      // 固定成视口高、超出部分不参与滚动测量；改成 flexGrow 让页面先按内容取高、
      // 内容不足时再长满视口，既保留原垂直居中，也让大字号能滚到底。
      flexGrow: 1,
      backgroundColor: surface,
      paddingHorizontal: rnSpacing['md-loose'],
      // 垂直居中:内容不足一屏时上下留白均衡,避免底部大片空白(2026-09-04)
      justifyContent: 'center',
    },
    // 移动端登录页应为全屏表单,非 web 端"居中悬浮卡片":无 maxWidth/圆角/边框/阴影
    card: {
      width: '100%',
      paddingVertical: 28,
      backgroundColor: surface,
    },
    // 移动端一行并排(2026-09-04 按 sqlogo 原图 1433×399 等比:logo 高 ≈ 1.24× 文字块高):
    // header 左右各外扩 10(吃掉页面内边距)→ 可用 350:logo 53 + 欢迎图 287×43 + gap 10 = 350,
    // 比例对齐原图且整行撑满(2026-09-04 用户反馈"整体再大点")
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['sm-loose'],
      marginHorizontal: -rnSpacing['sm-loose'],
      marginBottom: rnSpacing['2xl'],
    },
    // logoBox fallback:53×53(2026-09-04 sqlogo 原图等比 72→50,再整体放大 50→53,与 logoImage 同步)
    logoBox: {
      width: 53,
      height: 53,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoImage: {
      width: 53,
      height: 53,
      borderRadius: rnRadius.xl,
    },
    logoText: {
      color: onBrandText,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: 0.5,
    },
    welcomeText: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      letterSpacing: 0.5,
    },
    errorAlert: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: withAlpha(tk.danger.DEFAULT, 0.3),
      backgroundColor: withAlpha(tk.danger.DEFAULT, 0.05),
      marginBottom: rnSpacing.lg,
    },
    errorIcon: {
      color: tk.danger.deepText,
      fontSize: rnType.body.size,
      lineHeight: rnType.bodySm.lineHeight,
    },
    errorText: {
      flex: 1,
      color: tk.danger.deepText,
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
    },
    // ===== Tab 切换条(对齐 web ui-react TabsList:TabsTrigger) =====
    // web TabsList:h-9 rounded-lg bg-muted p-1;TabsTrigger rounded-md px-3 py-1 text-sm,
    // 激活态取成对具名档 bg-selection / text-selection-foreground
    // (2026-09-30 起 web 不再写死 bg-white / dark:bg-black,三端同取 tokens.css 的选中态成对档)
    // 容器底两档统一取 tk.surface.muted(暗=#262626 / 亮=#EBEBEB)= web 与小程序的 --color-muted 同档。
    // 原暗档自立 `tk.gray[700]`(#404040)是端内另取一档,与另两端差 26 个明度级(真机 Redmi 实拍
    // rgb(64,64,64) 对上),2026-09-30 收口。描边同理并到 tk.border.light
    // (#E5E5E5 / #383838 = --color-border 两档逐位同值),不得再取 surface.light/gray.black 自拼 alpha。
    tabBar: {
      flexDirection: 'row',
      gap: rnSpacing.none,
      marginBottom: rnSpacing.lg,
      padding: rnSpacing.xs,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    tabItem: {
      flex: 1,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabItemActive: {
      // 2026-09-30 起取成对具名档:tk.selection.DEFAULT = tokens.css --color-selection。
      // 旧写法在这里自判明暗(`colorScheme === 'dark' ? tk.gray.black : tk.surface.light`)= 端里
      // 的第二个色源:主题感知归 token 表,不得在端里再判一次(与 §4「RN 侧 dark: 类必须与 App
      // 主题同源」同一条理由);而同一枚胶囊小程序取的是 --color-card(暗档 #1A1A1A),于是暗色
      // 档案下两端分叉(真机 Redmi 720x1640 实拍抓到)。亮档取值不变(#FFFFFF),只把暗档归一到纯黑。
      // 形状取 `selection.DEFAULT` 而非顶层标量:mobile-rn 的 theme/active-tokens.ts 用 clonePalette
      // 逐命名空间浅拷(`{ ...src[ns] }`),顶层字符串会被摊成字符对象 ⇒ 运行时是不合法颜色
      // (rn-tokens.ts 的 agentName 记过同一条件)。
      backgroundColor: tk.selection.DEFAULT,
    },
    tabText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      // 中文字体度量光学居中
      transform: [{ translateY: -0.75 }],
    },
    tabTextActive: {
      // 与上面成对(§4「实底 + 其上文字必须成对」):tk.selection.foreground
      // = tokens.css --color-selection-foreground(亮 #0A0A0A / 暗 #FAFAFA,取值与同主题
      // --color-foreground 逐位相同 ⇒ 观感零变化,但配对可被判据机械认出,不再靠"看着像黑字")。
      color: tk.selection.foreground,
    },
    tabContent: {
      gap: rnSpacing.none,
    },
    // ===== 输入框 =====
    field: {
      gap: rnSpacing['xs-loose'],
      marginBottom: rnSpacing.lg,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    // 对齐 web ui-react:Input h-10(40px) rounded-md(6px) text-sm(14px) px-3(12px),
    // Label text-sm font-medium。web 输入框 bg-transparent(透出页面底色),故 RN 输入框
    // 背景改用 surface(透出页面底色),聚焦只换描边颜色(1px;web 的 2px 在 RN 固定高度下会
    // 压缩内容区、把框内文字/提示顶起约 3px,2026-10-20 实测)。
    label: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    input: {
      minHeight: rnControlHeight.medium,
      borderWidth: 1,
      borderColor: inputBorder,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      backgroundColor: surface,
    },
    inputFocused: {
      borderColor: tk.brand.DEFAULT, // 聚焦态墨档(亮纯黑/暗纯白,§4 唯一例外位);旧写法 dark 取 surface.light=#262626,深色页上等于看不见
      // 只换颜色、不改宽度:固定高度下 1px→2px 会压缩内容区,框内文字/提示被顶起约 3px(2026-10-20 实测)
    },
    codeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    codeInput: {
      flex: 1,
    },
    // ===== 区号选择器(2026-08-20,对齐 uniapp nation-box + ChangePhone 现有模式) =====
    // 区号拼合行:+86 区号选择与输入框共用一个容器,由容器统一画底色与四边圆角边框,
    // 两个子元素自身不再带背景/边框,避免接缝处出现 RN-web 合成渲染产生的竖缝伪影(2026-09-06)
    phoneRow: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 40,
      borderWidth: 1,
      borderColor: inputBorder,
      borderRadius: rnRadius.md,
      backgroundColor: surface,
      overflow: 'hidden',
    },
    phoneRowFocused: {
      borderColor: tk.brand.DEFAULT, // 聚焦态墨档(亮纯黑/暗纯白,§4 唯一例外位);旧写法 dark 取 surface.light=#262626,深色页上等于看不见
      // 与 inputFocused 同一条:只换色不改宽,避免区号行文字在聚焦时上移
    },
    areaBox: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
    },
    areaText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    areaArrow: {
      fontSize: rnType.badge.size,
      color: tk.text.medium,
      marginLeft: rnSpacing['xs-loose'],
    },
    phoneInputWithArea: {
      flex: 1,
      // 输入框不参与画框:边框/圆角/底色全部交给容器,照常态也要压掉 input 的通用边框
      borderTopLeftRadius: 0,
      borderBottomLeftRadius: 0,
      borderWidth: 0,
      backgroundColor: 'transparent',
    },
    // 区号拼合行聚焦时输入框保持无边框:高亮统一落在 phoneRow 容器边框上
    phoneInputFocused: {
      borderWidth: 0,
      backgroundColor: 'transparent',
    },
    // 展开的区号列表:输入行下方 flow 展开(把后续内容下推,同 ChangePhone 模式)
    nationBox: {
      marginTop: rnSpacing.sm,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.light,
      overflow: 'hidden',
    },
    nationItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    nationItemActive: {
      backgroundColor: tk.surface.muted,
    },
    nationTitle: {
      fontSize: rnType.strong.size,
      color: tk.text.primary,
    },
    nationTitleActive: {
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.medium,
    },
    nationCode: {
      fontSize: rnType.strong.size,
      color: tk.text.medium,
    },
    nationCodeActive: {
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.medium,
    },
    sendCodeBtn: {
      height: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: inputBorder,
      backgroundColor: surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendCodeBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    // ===== 密码输入 + 眼睛 =====
    passwordRow: {
      position: 'relative',
    },
    passwordInput: {
      paddingRight: rnSpacing['4xl'],
    },
    eyeBtn: {
      position: 'absolute',
      right: 8,
      top: 0,
      bottom: 0,
      width: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eyeIcon: {
      fontSize: rnType.title.size,
    },
    forgotLink: {
      fontSize: rnType.label.size,
      color: tk.brand.DEFAULT,
    },
    // ===== 协议行 =====
    agreementRow: {
      marginBottom: rnSpacing.lg,
    },
    agreementRowMain: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    checkbox: {
      width: 16,
      height: 16,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      marginTop: rnSpacing['2xs'],
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxUnchecked: {
      borderColor: tk.border.light,
      backgroundColor: surface,
    },
    checkboxChecked: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.brand.cta,
    },
    checkboxError: {
      borderColor: tk.danger.DEFAULT,
    },
    checkmark: {
      color: onBrandText,
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      lineHeight: 14,
    },
    agreementText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    agreementLink: {
      color: tk.brand.DEFAULT,
    },
    agreementErrorText: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
      marginTop: rnSpacing.xs,
    },
    // ===== 自动登录复选框(协议行右侧)+ 历史账号下拉(2026-09-04) =====
    autoLoginRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
    },
    autoLoginText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    // 悬浮在账号输入框正下方,不挤压布局;完整描边 + 阴影区分层级
    historyDropdown: {
      position: 'absolute',
      top: '100%',
      left: 0,
      right: 0,
      zIndex: 20,
      marginTop: rnSpacing.xs,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: inputBorder,
      backgroundColor: surface,
      ...ELEVATION_STEPS.lg,
    },
    historyItem: {
      paddingVertical: rnSpacing.none,
      paddingHorizontal: rnSpacing['md-loose'],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    historyItemMain: {
      flex: 1,
      paddingVertical: rnSpacing['sm-loose'],
      paddingRight: rnSpacing.md,
    },
    historyItemDel: {
      paddingVertical: rnSpacing.xs,
      paddingLeft: rnSpacing.sm,
    },
    historyItemText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    historyClear: {
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing['md-loose'],
      alignItems: 'center',
    },
    historyClearText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.medium,
    },
    // ===== 主按钮 =====
    // CTA 用主题黑白(brand.DEFAULT:亮色纯黑/暗色纯白,2026-09-14 用户定稿,不再用强调色 token),
    // 与其他通用主按钮同语义;文字取主题反色 onBrandText(黑底白字/白底黑字)
    loginBtn: {
      height: rnControlHeight.medium,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loginBtnText: {
      color: onBrandText,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      lineHeight: rnType.body.lineHeight,
      // 光学居中:中文回退字体度量导致墨迹重心偏下(像素实测 ~0.5-1px + 汉字下重视觉),
      // 上移 1.5px 校正(2026-09-04 像素级测量)
      transform: [{ translateY: -1.5 }],
    },
    // 微信主推登录按钮:规格对齐主登录按钮,微信品牌绿底 + 白字。
    // 前景取 OAUTH_BUTTON_FOREGROUND 而非 tk.surface.light —— 后者是随主题反转的档,
    // 深色档案下 = #262626,压在恒定的品牌绿上就成了"绿底深灰字"(2026-09-29 真机实拍),
    // 而同枚按钮的图标(wx-white.svg)是白的。品牌底恒定 ⇒ 其上前景也必须恒定。
    wechatLoginBtn: {
      flexDirection: 'row',
      height: rnControlHeight.medium,
      borderRadius: rnRadius.md,
      backgroundColor: OAUTH_BRAND_COLORS.wechat,
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['sm-loose'],
    },
    wechatLoginBtnText: {
      color: OAUTH_BUTTON_FOREGROUND,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      lineHeight: rnType.body.lineHeight,
      // 与 loginBtnText 同一光学居中校正
      transform: [{ translateY: -1.5 }],
    },
    btnDisabled: {
      opacity: 0.6,
    },
    // ===== SSO 按钮(2026-09-04 弱化: slim 38 高 + 次级文字色,不做视觉主推;
    // marginTop 22 与上方图标网格拉开间距) =====
    ssoBtn: {
      height: rnControlHeight.regular,
      marginTop: rnSpacing['xl'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: inputBorder,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: surface,
    },
    ssoBtnText: {
      color: tk.text.secondary,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.regular,
      lineHeight: rnType.bodySm.lineHeight,
      // 与 loginBtnText 同一光学居中校正(中文字体度量偏下)
      transform: [{ translateY: -1 }],
    },
    // ===== 注册链接 =====
    registerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.lg,
    },
    registerText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
    },
    registerLink: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.DEFAULT,
    },
    // ===== 第三方登录区 =====
    thirdPartyArea: {
      marginTop: rnSpacing.xl,
    },
    // "或"分隔:§4 禁分割线,左右细线已清,文字居中 + 上下间距分隔
    thirdPartyDivider: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: rnSpacing.lg,
    },
    thirdPartyDividerText: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      marginHorizontal: rnSpacing.md,
    },
    // 2026-08-04:删除 thirdPartyTitle(冗余,分隔线"或"已足够分隔)
    // 单行约束(2026-10-07 用户定稿:快捷登录图标必须一行,不得换行孤挂):
    // 6×48 + 5×8 = 328,360dp 窄屏(Redmi c12617d 实测可用 ~336)也放得下
    thirdPartyGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: rnSpacing.sm,
    },
    // 按钮容器:最小 48(适配 36×36 大图标),200% 字号下随内容长高
    thirdPartyBtn: {
      minWidth: rnControlHeight.touch,
      minHeight: rnControlHeight.touch,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thirdPartyBtnDisabled: {
      opacity: 0.5,
    },
    thirdPartyIconText: {
      minWidth: 36,
      minHeight: 36,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      textAlign: 'center',
      lineHeight: 34,
      textAlignVertical: 'center',
    },
    // ===== QR tab =====
    qrContainer: {
      alignItems: 'center',
      paddingVertical: rnSpacing.lg,
      gap: rnSpacing.md,
    },
    qrBox: {
      width: 280,
      height: 280,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      // renderQrPanel 注入时由 iframe/WebView 自己渲染二维码面板(含边框/背景);
      // 未注入时由 qrBoxPlaceholder 提供 dashed border + 浅灰背景(条件应用)。
    },
    // 占位状态专用样式(未注入 renderQrPanel 时应用):dashed border + 浅灰背景
    qrBoxPlaceholder: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
    },
    qrPlaceholderText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.medium,
    },
    qrStatusText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    qrRefreshBtn: {
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: surface,
    },
    qrRefreshText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    // ===== QR 平台切换 tab(2026-08-04 新增,对齐 web 端 qr-tab.tsx) =====
    // web 端:grid grid-cols-4 gap-1.5 rounded-md border bg-muted/40 p-1
    // RN 端:flexDirection row + 全宽 + 边框 + 浅灰背景 + padding 4
    // 注意:不用 gap,改用 marginRight 在 tab 间留白(最后一个 tab 不加 marginRight),
    // 避免 gap 占用宽度导致 width: 25% × 4 + gap × 3 超出 100%
    qrPlatformTabBar: {
      flexDirection: 'row',
      padding: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
    },
    // web 端默认态:rounded-md px-2 py-1.5 text-xs text-muted-foreground(无边框无背景)
    // 用 flex: 1 + flexBasis: 0 + minWidth: 0 强制等宽
    // minWidth: 0 是关键 — RN-web/CSS flexbox 默认 min-width: auto,会被内容撑宽,
    // 设置 minWidth: 0 后 flex 子元素严格等分剩余空间,不受内容(图标+文字)影响
    qrPlatformTab: {
      flex: 1,
      flexBasis: 0,
      minWidth: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: 'transparent',
      overflow: 'hidden',
    },
    // web 端激活态:bg-card text-foreground shadow-sm(白色卡片背景 + 阴影,非品牌色)
    qrPlatformTabActive: {
      backgroundColor: tk.surface.light,
      // 投影:对齐 web shadow-elevation-sm(唯一源 sm 档)
      ...ELEVATION_STEPS.sm,
    },
    qrPlatformTabText: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      flexShrink: 1,
    },
    // web 端激活文字:text-foreground font-medium(主文字色,非白色)
    qrPlatformTabTextActive: {
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    // QR 二维码占位图标(无真实二维码时显示)
    qrPlaceholderIcon: {
      width: 80,
      height: 80,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qrPlaceholderIconText: {
      fontSize: GLYPH_BOX_SIZES['3xl'],
      color: tk.text.medium,
    },
    // QR 操作行:刷新 + 打开网页
    qrActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.md,
    },
    qrOpenWebBtn: {
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.brand.cta,
    },
    qrOpenWebText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: onBrandText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
