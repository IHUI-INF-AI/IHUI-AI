// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { AppModal } from '../components/common/AppModal'
import { appAlert } from '../components/BottomPops'
import { CommonActions, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Eye, EyeOff, X } from 'lucide-react-native'
import { SvgXml, type SvgProps } from 'react-native-svg'
import { WebView } from 'react-native-webview'
import {
  loginByAccount,
  loginByCarrierOneClick,
  loginByEmailCode,
  loginBySms,
  loginByWechat,
  sendEmailCode,
  sendSmsCode,
  verifyTwoFactorLogin,
  fetchApi,
  type AuthUser,
  type LoginResult,
} from '@ihui/api-client'
import { useLoginForm, type LoginApiResult } from '@ihui/shared/hooks'
import { apiFailureToText, toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  LoginScreen as SharedLoginScreen,
  TextField,
  getTokens,
  type NationOption,
} from '@ihui/rn-app'
import type { LoginTab, ThirdPartyLoginOption, ThirdPartyPlatform } from '@ihui/types'
import {
  ICON_SIZES,
  ELEVATION_STEPS,
  OAUTH_BRAND_COLORS,
  withAlpha,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import { currentRnTheme, tokens } from '../theme/active-tokens'
// 2026-11-30 零口令留存:登录屏不再 import 任何"用记住的账密静默重登"的策略/标记。
// 会话恢复只走 token store(initApi 已把 token 镜像进 api-client,401 自动续期);
// 令牌真死透时,本屏回填账号、由用户本次输入口令。判据见文件内"冷启动"那一段注释。
import { useI18n, t as tStatic } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { orderThirdPartyOptionsByRegion, useLoginRegionPlan } from '../hooks/use-login-region-plan'
import { FloatBox, type FloatBoxType } from '../components/FloatBox'
import { useAuth } from '../context/AuthContext'
import { credentialStorage } from '../lib/credential-storage'
import { normalizeAccessToken } from '../lib/access-token'
import { isWechatAvailable, isWechatInstalled, sendWechatAuth } from '../lib/wechat'
import { preloadTenantProviders } from '../lib/tenant-providers'
import {
  CARRIER_ERROR,
  CarrierOneClickError,
  carrierLogin,
  getCarrierChannel,
  getCarrierWebUrl,
  getRecentPhone,
  isCarrierAvailable,
  resolveCarrierWebResult,
} from '../lib/carrier-one-click'
import {
  loginByAlipayRedirect,
  loginByDingtalkRedirect,
  loginByFeishuRedirect,
  loginByGithubRedirect,
  loginByWecomRedirect,
  type OAuthRedirectResult,
} from '../lib/oauth-redirect'
import { isAppleLoginAvailable, loginWithAppleNative, loginWithAppleRedirect } from '../lib/apple'
import {
  exchangeGoogleCodeForJwt,
  isGoogleLoginAvailable,
  loginWithGoogleNative,
  loginWithGoogleRedirect,
} from '../lib/google'
import { rnAuthStore } from '../stores/auth-store'

// 顶层类型导入(用于 navigation 类型推断)
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { buttonAppearance, Button, KeyboardAware, Tappable } from '@ihui/ui-native'

/**
 * mobile-rn 登录页(2026-07-30 重构:3-tab + 协议同意 + 第三方登录区 + 忘记密码 + 注册链接)
 *
 * 本次升级:
 * - 复用 @ihui/rn-app.SharedLoginScreen(完整 3-tab 共享组件)
 * - 注入 3 tab:email/phone/password(2026-08-04 移除 qr:App 端自己就是手机,无法扫自己)
 * - email/phone 验证码登录:本地 state 管理 + 调 @ihui/api-client 新增的 loginByEmailCode
 *   + 现有 loginBySms / sendEmailCode / sendSmsCode 方法
 * - 第三方登录区:8 平台配置(wechat/google/github/feishu/dingtalk/enterpriseWechat/alipay/apple,
 *   apple forceDisabled(对齐 web use-third-party-config)
 * - 协议同意:onAgreedChange + onOpenTerms(onNavigate('Agreement')) + onOpenPrivacy(navigate('Privacy'))
 * - 忘记密码:原生 `ForgotPassword` 屏(2026-12-14 起不再内嵌 web `/forgot-password`;
 *   改密屏要旧密码,对未登录用户会成死环)
 * - 注册链接:navigate('Register')
 * - 不提供网页授权登录入口(2026-12-11 产品定案:App 内登录只走验证码/账密与原生第三方 SDK)
 * - 登录成功回跳:AuthContext.returnUrl 机制(对齐 uniapp setStorageSync('returnUrl'))
 * - 未绑定手机号:第三方登录返回"请先绑定手机号"时 navigate('ChangePhone')(对齐 uniapp)
 * - 错误提示:纯错误类 Alert 改 FloatBox 非阻塞提示(对齐 uniapp uni.showToast)
 */

// ===== 资源注入 =====

// logo 取源:项目统一纯图标 assets/images/logo.png(黑底蝴蝶 + IHUI INF 弧形,
// 无底部“智汇 AI”/右侧“智汇AI社区”文字)。带文字组合锁已废弃并删除,禁止回潮。
// ⚠️ assets/images/logo.png 与 logo-dark.png **不得删除** —— 前者是
// scripts/regen-app-icons.py 的 SRC(App 图标与开屏源资源由它生成),删它等于断掉图标流水线。
// logo-dark.png 仍供 Drawer 深色主题使用。

// welcome 品牌文字图(对齐 web AuthShell /images/welcome.svg + /images/baiwelcome.svg)
// 像素艺术 "IHUI INF.AI" 文字,浅色主题用黑字(welcome),深色主题用白字(baiwelcome)
// 用 SvgXml 渲染(RN <Image> 不支持 SVG),尺寸 447×67 等比缩放到 width 280
const WELCOME_SVG_LIGHT = `<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<svg xmlns="http://www.w3.org/2000/svg" fill="none" version="1.1" width="447" height="67" viewBox="0 0 447 67"><g><g><path d="M301.75,53L301.75,40.5L306.75,40.5L306.75,53L301.75,53ZM311.75,53L311.75,40.5L316.75,40.5L316.75,45.5L319.25,45.5L319.25,40.5L324.25,40.5L324.25,53L319.25,53L319.25,48L316.75,48L316.75,53L311.75,53ZM331.75,53L331.75,50.5L329.25,50.5L329.25,40.5L334.25,40.5L334.25,50.5L336.75,50.5L336.75,40.5L341.75,40.5L341.75,50.5L339.25,50.5L339.25,53L331.75,53ZM346.75,53L346.75,40.5L351.75,40.5L351.75,53L346.75,53ZM366.75,53L366.75,40.5L371.75,40.5L371.75,53L366.75,53ZM376.75,53L376.75,40.5L381.75,40.5L381.75,43L384.25,43L384.25,45.5L386.75,45.5L386.75,40.5L391.75,40.5L391.75,53L386.75,53L386.75,50.5L384.25,50.5L384.25,48L381.75,48L381.75,53L376.75,53ZM396.75,53L396.75,40.5L406.75,40.5L406.75,43L401.75,43L401.75,45.5L406.75,45.5L406.75,48L401.75,48L401.75,53L396.75,53ZM411.75,53L411.75,50.5L416.75,50.5L416.75,53L411.75,53ZM421.75,53L421.75,43L424.25,43L424.25,40.5L431.75,40.5L431.75,43L434.25,43L434.25,53L429.25,53L429.25,48L426.75,48L426.75,53L421.75,53ZM426.75,45.5L429.25,45.5L429.25,43.1L426.75,43.1L426.75,45.5ZM439.25,53L439.25,40.5L444.25,40.5L444.25,53L439.25,53Z" fill="#000000" fill-opacity="1"/></g><g><path d="M13.75,55L13.75,48.125L6.875,48.125L6.875,20.625L13.75,20.625L13.75,48.125L20.625,48.125L20.625,55L13.75,55ZM34.375,48.125L34.375,20.625L41.25,20.625L41.25,48.125L34.375,48.125ZM27.5,55L27.5,48.125L20.625,48.125L20.625,27.5L27.5,27.5L27.5,48.125L34.375,48.125L34.375,55L27.5,55ZM55,55L55,20.625L75.625,20.625L75.625,27.5L61.875,27.5L61.875,34.375L75.625,34.375L75.625,41.25L61.875,41.25L61.875,48.125L75.625,48.125L75.625,55L55,55ZM89.375,55L89.375,20.625L96.25,20.625L96.25,48.125L110,48.125L110,55L89.375,55ZM144.375,34.375L144.375,27.5L130.625,27.5L130.625,20.625L144.375,20.625L144.375,27.5L151.25,27.5L151.25,34.375L144.375,34.375ZM130.625,55L130.625,48.125L123.75,48.125L123.75,27.5L130.625,27.5L130.625,48.125L144.375,48.125L144.375,55L130.625,55ZM144.375,48.125L144.375,41.25L151.25,41.25L151.25,48.125L144.375,48.125ZM171.875,55L171.875,48.125L165,48.125L165,27.5L171.875,27.5L171.875,20.625L185.625,20.625L185.625,27.5L192.5,27.5L192.5,48.125L185.625,48.125L185.625,55L171.875,55ZM171.875,47.849998L185.625,47.849998L185.625,27.775L171.875,27.775L171.875,47.849998ZM206.25,55L206.25,20.625L213.125,20.625L213.125,27.5L220,27.5L220,34.375L226.875,34.375L226.875,41.25L220,41.25L220,34.375L213.125,34.375L213.125,55L206.25,55ZM233.75,55L233.75,34.375L226.875,34.375L226.875,27.5L233.75,27.5L233.75,20.625L240.625,20.625L240.625,55L233.75,55ZM254.375,55L254.375,20.625L275,20.625L275,27.5L261.25,27.5L261.25,34.375L275,34.375L275,41.25L261.25,41.25L261.25,48.125L275,48.125L275,55L254.375,55Z" fill="#000000" fill-opacity="1"/></g></g></svg>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠`
const WELCOME_SVG_DARK = `<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<svg xmlns="http://www.w3.org/2000/svg" fill="none" version="1.1" width="447" height="67" viewBox="0 0 447 67"><defs><clipPath id="master_svg0_2003_34410"><rect x="0" y="0" width="447" height="67" rx="0"/></clipPath></defs><g clip-path="url(#master_svg0_2003_34410)"><g><path d="M301.75,53L301.75,40.5L306.75,40.5L306.75,53L301.75,53ZM311.75,53L311.75,40.5L316.75,40.5L316.75,45.5L319.25,45.5L319.25,40.5L324.25,40.5L324.25,53L319.25,53L319.25,48L316.75,48L316.75,53L311.75,53ZM331.75,53L331.75,50.5L329.25,50.5L329.25,40.5L334.25,40.5L334.25,50.5L336.75,50.5L336.75,40.5L341.75,40.5L341.75,50.5L339.25,50.5L339.25,53L331.75,53ZM346.75,53L346.75,40.5L351.75,40.5L351.75,53L346.75,53ZM366.75,53L366.75,40.5L371.75,40.5L371.75,53L366.75,53ZM376.75,53L376.75,40.5L381.75,40.5L381.75,43L384.25,43L384.25,45.5L386.75,45.5L386.75,40.5L391.75,40.5L391.75,53L386.75,53L386.75,50.5L384.25,50.5L384.25,48L381.75,48L381.75,53L376.75,53ZM396.75,53L396.75,40.5L406.75,40.5L406.75,43L401.75,43L401.75,45.5L406.75,45.5L406.75,48L401.75,48L401.75,53L396.75,53ZM411.75,53L411.75,50.5L416.75,50.5L416.75,53L411.75,53ZM421.75,53L421.75,43L424.25,43L424.25,40.5L431.75,40.5L431.75,43L434.25,43L434.25,53L429.25,53L429.25,48L426.75,48L426.75,53L421.75,53ZM426.75,45.5L429.25,45.5L429.25,43.1L426.75,43.1L426.75,45.5ZM439.25,53L439.25,40.5L444.25,40.5L444.25,53L439.25,53Z" fill="#FFFFFF" fill-opacity="1"/></g><g><path d="M13.75,55L13.75,48.125L6.875,48.125L6.875,20.625L13.75,20.625L13.75,48.125L20.625,48.125L20.625,55L13.75,55ZM34.375,48.125L34.375,20.625L41.25,20.625L41.25,48.125L34.375,48.125ZM27.5,55L27.5,48.125L20.625,48.125L20.625,27.5L27.5,27.5L27.5,48.125L34.375,48.125L34.375,55L27.5,55ZM55,55L55,20.625L75.625,20.625L75.625,27.5L61.875,27.5L61.875,34.375L75.625,34.375L75.625,41.25L61.875,41.25L61.875,48.125L75.625,48.125L75.625,55L55,55ZM89.375,55L89.375,20.625L96.25,20.625L96.25,48.125L110,48.125L110,55L89.375,55ZM144.375,34.375L144.375,27.5L130.625,27.5L130.625,20.625L144.375,20.625L144.375,27.5L151.25,27.5L151.25,34.375L144.375,34.375ZM130.625,55L130.625,48.125L123.75,48.125L123.75,27.5L130.625,27.5L130.625,48.125L144.375,48.125L144.375,55L130.625,55ZM144.375,48.125L144.375,41.25L151.25,41.25L151.25,48.125L144.375,48.125ZM171.875,55L171.875,48.125L165,48.125L165,27.5L171.875,27.5L171.875,20.625L185.625,20.625L185.625,27.5L192.5,27.5L192.5,48.125L185.625,48.125L185.625,55L171.875,55ZM171.875,47.849998L185.625,47.849998L185.625,27.775L171.875,27.775L171.875,47.849998ZM206.25,55L206.25,20.625L213.125,20.625L213.125,27.5L220,27.5L220,34.375L226.875,34.375L226.875,41.25L220,41.25L220,34.375L213.125,34.375L213.125,55L206.25,55ZM233.75,55L233.75,34.375L226.875,34.375L226.875,27.5L233.75,27.5L233.75,20.625L240.625,20.625L240.625,55L233.75,55ZM254.375,55L254.375,20.625L275,20.625L275,27.5L261.25,27.5L261.25,34.375L275,34.375L275,41.25L261.25,41.25L261.25,48.125L275,48.125L275,55L254.375,55Z" fill="#FFFFFF" fill-opacity="1"/></g></g></svg>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠`

// 第三方登录图标资源(8 平台)
// 2026-09-04 修复:metro.config.cjs 的 react-native-svg-transformer(2026-09-03 复位)把 .svg
// 编译为 React 组件,不再符合共享组件 <Image source={number|{uri}}>(packages/types app.ts)
// 的 iconSource 契约,此前直接喂 Image 导致除 feishu.png 外全部不渲染(web/Android 同病)。
// 现走 iconNode 节点通道(共享 ThirdPartyLoginArea 优先渲染 iconNode)。
// ⚠️ 末句"PNG 仍走 iconSource"已于 2026-09-29 作废:真机 release 包上唯一剩下的那个本地 PNG
// (feishu.png)实测渲染为空白,已把它也改走 SVG 通道并删除该资产。今后新增本行图标一律用
// svgIconNode(require('….svg')),不得再引入本地 PNG。
/* eslint-disable @typescript-eslint/no-require-imports */
type SvgComponent = ComponentType<SvgProps>
/** transformer 产物可能是默认导出包装(require 返回 module 对象)或直接组件,统一解包 */
const resolveSvgComponent = (mod: unknown): SvgComponent =>
  (mod as { default?: SvgComponent } | null | undefined)?.default ?? (mod as SvgComponent)
const svgIconNode = (mod: unknown, size = 28): ReactNode => {
  const Icon = resolveSvgComponent(mod)
  return <Icon width={size} height={size} />
}
/**
 * 2026-09-04 视觉等大校准:各平台 SVG 的墨迹在 viewBox 中的占比不同,统一 28 渲染会
 * 出现"企微偏小 / 飞书偏大"。按实测墨迹高度占比换算渲染尺寸,目标墨迹高 ≈ 26:
 *   企微 75%(28 渲染仅 21 墨迹)→ 35;钉钉 90% → 29;GitHub 97.5% / Apple 95% → 27;
 *   Google 92% / 支付宝(扁宽标)维持 28。
 */
const THIRD_PARTY_ICON_NODES: Partial<Record<ThirdPartyPlatform, ReactNode>> = {
  // 微信大按钮(绿底)用白色官方气泡造型;wx.svg(黑色)保留给其他浅底场景
  wechat: svgIconNode(require('../../assets/images/common/wx-white.svg')),
  google: svgIconNode(require('../../assets/images/common/google.svg')),
  dingtalk: svgIconNode(require('../../assets/images/dingtalk.svg'), 29),
  enterpriseWechat: svgIconNode(require('../../assets/images/enterprise-wechat.svg'), 35),
  alipay: svgIconNode(require('../../assets/images/common/ZFB.svg')),
  // 2026-09-29 飞书从「本地 PNG + <Image>」改走 SVG 通道:真机 release 包上该 PNG 渲染为空白
  // (按钮位 100×100 在、像素没有),而同屏其余 5 个走 svgIconNode 的标全部正常 —— 资产本身
  // 完好(已 aapt2 验资源名、抽出 res/Y4.png 验可解码),所以断点在本地 PNG 的 Image 取源链。
  // 源文件与 apps/web/public/images/oauth-providers/feishu.svg 逐字相同(本仓对品牌标的既有惯例)。
  feishu: svgIconNode(require('../../assets/images/common/feishu.svg')),
}
/**
 * 页头 logo —— 项目统一纯图标 assets/images/logo.png(与 web AuthShell /images/logo.png 同源资产,
 * 黑底蝴蝶 + IHUI INF 弧形,无底部“智汇 AI”/右侧“智汇AI社区”文字)。
 * 取 53dp 沿用 packages/app 的 imageStyles.logoImage 档位;带文字组合锁已删除,禁止回潮。
 */
const LOGO_IMAGE = require('../../assets/images/logo.png')
/**
 * 单色图标按主题选择:GitHub/Apple 的官方标是单色 Logo,深色背景下用白色、
 * 浅色背景下用黑色(官方在两种底色上的标准用法),不能像彩色标一样一份走天下。
 * svg-transformer 产物是组件无法运行时换色,故黑白各备一份按 resolvedTheme 切换
 * (与 wx-white.svg 同一先例)。
 */
const monoIconNode = (scheme: 'light' | 'dark', blackMod: unknown, whiteMod: unknown): ReactNode =>
  svgIconNode(scheme === 'dark' ? whiteMod : blackMod)
const GITHUB_ICON_BLACK = require('../../assets/images/common/github.svg')
const GITHUB_ICON_WHITE = require('../../assets/images/common/github-white.svg')
const APPLE_ICON_BLACK = require('../../assets/images/common/apple.svg')
const APPLE_ICON_WHITE = require('../../assets/images/common/apple-white.svg')
/* eslint-enable @typescript-eslint/no-require-imports */

// 第三方登录配置:完整对齐 web 端 8 平台(2026-09-04 用户需求,按 web 端 PROVIDER_DEFS 顺序)
// web 端定义见 apps/web/src/hooks/use-third-party-config.tsx:
// 微信/Google/GitHub → 飞书/钉钉/企业微信 → 支付宝/Apple(置灰即将上线)。
// 微信为独立大按钮(共享 ThirdPartyLoginArea 自动抽取);支付宝 auth_code 模式、
// GitHub 标准 OAuth,均走 web 端回调地址(/callback?platform=xxx&redirect=mobile-rn)。
function buildThirdPartyOptions(
  _locale: string,
  colorScheme: 'light' | 'dark',
  t: (key: string) => string,
): ThirdPartyLoginOption[] {
  const isIOS = Platform.OS === 'ios'
  const options: ThirdPartyLoginOption[] = [
    {
      platform: 'wechat',
      label: t('login.platformWechat'),
      iconNode: THIRD_PARTY_ICON_NODES.wechat,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.wechat,
    },
    {
      platform: 'google',
      label: 'Google',
      iconNode: THIRD_PARTY_ICON_NODES.google,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.google,
    },
    {
      platform: 'github',
      label: 'GitHub',
      iconNode: monoIconNode(colorScheme, GITHUB_ICON_BLACK, GITHUB_ICON_WHITE),
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.github,
    },
    {
      platform: 'feishu',
      label: t('login.platformLark'),
      iconNode: THIRD_PARTY_ICON_NODES.feishu,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.feishu,
    },
    {
      platform: 'dingtalk',
      label: t('login.platformDingTalk'),
      iconNode: THIRD_PARTY_ICON_NODES.dingtalk,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.dingtalk,
    },
    {
      platform: 'enterpriseWechat',
      label: t('login.platformWeCom'),
      iconNode: THIRD_PARTY_ICON_NODES.enterpriseWechat,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.enterpriseWechat,
    },
    {
      platform: 'alipay',
      label: t('login.platformAlipay'),
      iconNode: THIRD_PARTY_ICON_NODES.alipay,
      enabled: true,
      brandColor: OAUTH_BRAND_COLORS.alipay,
    },
  ]
  // Apple 登录仅 iOS 提供(expo-apple-authentication 原生能力):
  // Android/Web 无此能力,直接不展示(而非置灰)
  if (isIOS) {
    options.push({
      platform: 'apple',
      label: 'Apple',
      iconNode: monoIconNode(colorScheme, APPLE_ICON_BLACK, APPLE_ICON_WHITE),
      enabled: true,
      brandColor: tokens.gray.black,
    })
  }
  return options
}

// 启用的 tab 列表(3 tab:邮箱/验证码/密码)
// 2026-08-04 移除 qr 扫码登录 tab:App 端自己就是手机,无法扫自己,
// 扫码登录只适用于 PC web 端(用手机扫电脑屏幕上的二维码)。
// App 端第三方登录走原生 SDK 一键授权(微信/苹果/Google 等,见 handleThirdPartyLogin)。
const TABS: readonly LoginTab[] = ['email', 'phone', 'password']

// 验证码倒计时秒数(对齐 web 60s)
const CODE_COUNTDOWN_SECONDS = 60

// G-958:H5(web 预览)不支持第三方/一键授权登录时的唯一如实提示。
// 不得提及"网页授权/跳转网页端"——App 整体不提供该入口(2026-12-11 产品定案),
// 指向它即自相矛盾死路(用例:tests/g958-web-login-no-dead-end.test.tsx)。
// [2026-10-24 i18n]原 WEB_PREVIEW_LOGIN_HINT 顶层常量已去重至 login.webPreviewHint 键。

// 区号选择列表(对齐原 uniapp login.vue nationData:中国 +86/美国 +1/中国台湾 +886/中国香港 +852/韩国 +82/日本 +81,
// 另加中国澳门 +853;默认中国 +86 由 phoneHead state 持有,列表同样含中国供再次选择)
const NATIONS: NationOption[] = [
  { title: 'loginCountry.cn', content: '+86', id: 1 },
  { title: 'loginCountry.us', content: '+1', id: 2 },
  { title: 'loginCountry.tw', content: '+886', id: 3 },
  { title: 'loginCountry.hk', content: '+852', id: 4 },
  { title: 'loginCountry.mo', content: '+853', id: 5 },
  { title: 'loginCountry.kr', content: '+82', id: 6 },
  { title: 'loginCountry.jp', content: '+81', id: 7 },
]

// 登录成功后回跳 returnUrl:token 写入后 RootNavigator 条件渲染切到已登录分支
// 使用 requestAnimationFrame 确保目标路由已挂载后再导航

// 检测后端"未绑定手机号"提示(对齐 uniapp:data.data.msg === '请先绑定手机号!' 时跳 changePhone 页)。
// RN 端 ApiResult / OAuthRedirectResult 失败时后端 msg 透传到 error 字段,
// 兼容含/不含叹号("!" / "！")的消息变体。
function isBindPhoneRequired(msg?: string | null): boolean {
  return !!msg && msg.replace(/[!！]$/, '').includes('请先绑定手机号')
}

type LoginNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Login'>

// 协议二次确认弹窗记录的待执行登录方式(对齐历史 login.vue pendingLoginType)
// 第三方登录也走同一弹窗:未同意时记录平台,「同意」后自动续登(断点由 performThirdPartyLogin 承接)
type PendingLoginAction =
  'email' | 'phone' | 'password' | 'carrier' | { kind: 'thirdParty'; platform: ThirdPartyPlatform }

/** 登录响应可能携带 2FA 挑战(后端 twoFactorRequired + challengeToken),对齐 web LoginFormContent */
type LoginResponseWith2fa = LoginResult & {
  twoFactorRequired?: boolean
  challengeToken?: string
}

export function LoginScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<LoginNavigationProp>()
  const { returnUrl, setReturnUrl } = useAuth()
  const fullUserRef = useRef<AuthUser | null>(null)
  // 同步重入锁:setState 在回调内读取仍是旧值,快速双击会在 loading 翻转前发出两次登录请求
  const loginInFlightRef = useRef(false)
  // 2026-12-10 真机(横屏 1640x720)定性:登录失败时 shared 的红条渲染在页面顶部,
  // 而用户必须滚到底部才够得到「登录」按钮 ⇒ 提交后红条在屏幕外,表现为"点了完全没反应"。
  // 实测证据:点按钮后服务端重试计数从「剩余 4 次」掉到「剩余 2 次」(请求确实发出),
  // 但截图里没有任何 loading/错误。这里在提交时把滚动位置收回顶部,让 loading 与红条都可见。
  const bodyScrollRef = useRef<ScrollView>(null)
  const revealTopFeedback = useCallback(() => {
    bodyScrollRef.current?.scrollTo({ y: 0, animated: true })
  }, [])

  // ===== FloatBox 非阻塞错误提示(对齐 uniapp uni.showToast,替代阻塞式 Alert.alert) =====
  const [toastVisible, setToastVisible] = useState(false)
  const [toastType, setToastType] = useState<FloatBoxType>('error')
  const [toastMessage, setToastMessage] = useState('')

  const showToast = useCallback((type: FloatBoxType, message: string) => {
    setToastType(type)
    setToastMessage(message)
    setToastVisible(true)
  }, [])

  const hideToast = useCallback(() => setToastVisible(false), [])

  // ===== 登录成功后回跳(对齐 uniapp returnUrl 机制) =====
  // 跳登录前业务页 setReturnUrl 记录原页面;登录成功后消费 returnUrl 并延迟导航:
  // token 写入后 RootNavigator 切到已登录分支(注册全部业务路由),LoginScreen 即将卸载,
  // navigation.dispatch 的闭包链仍指向 root navigator,延迟后目标路由已注册即可回跳。
  // 无 returnUrl 时默认进 Main(token 生效后 RootNavigator 自动渲染,无需手动导航)。
  const navigateAfterLogin = useCallback(() => {
    const target = returnUrl
    if (!target) return
    setReturnUrl(null)
    requestAnimationFrame(() => {
      navigation.dispatch(CommonActions.navigate({ name: target }))
    })
  }, [returnUrl, setReturnUrl, navigation])

  // 第三方登录方式:按平台 + locale 动态生成
  // 国内安卓:微信/飞书/钉钉/企微(4);国内 iOS:苹果为主 + 微信/飞书/钉钉/企微(5);国际版:Google/GitHub(2)
  // 票 L28754:成员集仍由本端按平台能力决定,但**谁排第一不再由端内原序说了算** ——
  // 优先序来自共享判据 planLoginRegion(后端按访客 IP 判的 loginRegion,判不出才落界面语言),
  // 与 web 主站/桌面壳/浏览器扩展同一份表与同一个排序执行器(§0.6,端内禁止另写一份)。
  // 只改顺序、不改成员(本票射程;tab 顺序与整行主推大按钮两格未接,见交付报告 C 段)。
  const loginRegionPlan = useLoginRegionPlan(locale)
  const thirdPartyOptions = useMemo(
    () =>
      orderThirdPartyOptionsByRegion(
        buildThirdPartyOptions(locale, resolvedTheme, t),
        loginRegionPlan,
      ),
    [locale, resolvedTheme, t, loginRegionPlan],
  )

  // ===== 历史账号记录(各 tab 登录成功后写入;供账号/邮箱/手机号输入框历史下拉展示) =====
  const [loginHistory, setLoginHistory] = useState<string[]>(() =>
    credentialStorage.loadLoginHistory(),
  )
  const persistLoginHistory = useCallback((acct: string) => {
    if (acct) credentialStorage.saveLoginHistory(acct)
    setLoginHistory(credentialStorage.loadLoginHistory())
  }, [])

  // 删除单条历史账号 / 清空全部(供历史下拉 X / 清空按钮,对齐 web)
  const removeLoginHistory = useCallback((acct: string) => {
    const next =
      credentialStorage.removeFromLoginHistory?.(acct) ?? credentialStorage.loadLoginHistory()
    setLoginHistory(Array.from(new Set(next)))
  }, [])
  const clearAllLoginHistory = useCallback(() => {
    setLoginHistory(credentialStorage.clearLoginHistory?.() ?? [])
  }, [])

  // ===== 2FA 登录挑战(对齐 web LoginFormContent 的 with2fa) =====
  // 密码登录命中后端 twoFactorRequired 时,loginApi 会 await 这里返回的 Promise;
  // 面板提交 TOTP/备用码后 resolve(code),对共享 useLoginForm 完全透明(它只看到最终成功/失败)。
  const [pending2faVisible, setPending2faVisible] = useState(false)
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [twoFactorErr, setTwoFactorErr] = useState('')
  // 2FA 输入框是「裸输入框自身描边」——归输入框唯一实现 TextField,不走容器级
  // useWrapFocus(那个族是给搜索框/输入行这种把描边画在外层容器上的形态用的)
  const pending2faResolve = useRef<((code: string) => void) | null>(null)
  const request2faCode = useCallback(
    (_challengeToken: string) =>
      new Promise<string>((resolve) => {
        pending2faResolve.current = resolve
        setTwoFactorCode('')
        setTwoFactorErr('')
        setPending2faVisible(true)
      }),
    [],
  )
  const submit2fa = useCallback(() => {
    const v = twoFactorCode.trim()
    if (v.length < 6) {
      setTwoFactorErr(t('auth.twoFactorError'))
      return
    }
    setPending2faVisible(false)
    pending2faResolve.current?.(v)
    pending2faResolve.current = null
  }, [twoFactorCode, t])
  const cancel2fa = useCallback(() => {
    setPending2faVisible(false)
    pending2faResolve.current?.('')
    pending2faResolve.current = null
  }, [])

  // ===== 账号密码登录(复用共享 hook) =====
  const form = useLoginForm({
    loginApi: async (account, password): Promise<LoginApiResult> => {
      const res = await loginByAccount(account, password)
      if (!res.success) return { success: false, error: res.error }
      const data = res.data as LoginResponseWith2fa
      // 2FA 挑战拦截(对齐 web with2fa):收集 TOTP/备用码 → verifyTwoFactorLogin → 最终 token
      if (data.twoFactorRequired && data.challengeToken) {
        const code = await request2faCode(data.challengeToken)
        if (!code) return { success: false, error: t('auth.twoFactorCancelled') }
        const verified = await verifyTwoFactorLogin(data.challengeToken, code)
        if (!verified.success) return { success: false, error: verified.error }
        const vuser = verified.data.user
        fullUserRef.current = vuser
        return {
          success: true,
          accessToken: verified.data.accessToken,
          refreshToken: verified.data.refreshToken,
          user: {
            id: vuser.id,
            nickname: vuser.nickname ?? vuser.username ?? '',
            avatar: vuser.avatar,
          },
        }
      }
      const user = data.user
      fullUserRef.current = user
      return {
        success: true,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        user: {
          id: user.id,
          nickname: user.nickname ?? user.username ?? '',
          avatar: user.avatar,
        },
      }
    },
    storage: credentialStorage,
    onLoginSuccess: async (accessToken, refreshToken) => {
      const user = fullUserRef.current
      if (user) {
        await rnAuthStore.getState().setAuth({ token: accessToken, refreshToken, user })
      }
      fullUserRef.current = null
      // 账号+密码登录也会写入历史(useLoginForm 内已 saveLoginHistory),刷新本地列表供下拉展示
      setLoginHistory(credentialStorage.loadLoginHistory())
      navigateAfterLogin()
    },
    // 2026-12-11 产品定案(李总):App 不提供「网页授权登录 / 打开网页登录」入口。
    // 原 ssoLogin 注入整段摘除 —— 它只服务于登录屏上的浏览器授权按钮,而 App 的登录
    // 只应走本机内的验证码/账密与原生第三方 SDK;网页授权链路(lib/sso 与 AuthContext
    // 的 SSO deep-link 回跳)已随同一定案整体删除,App 内不再有任何网页授权登录能力。
  })

  // ===== 冷启动:会话恢复只走 token store,不再用口令静默重登(2026-11-30 零口令留存) =====
  //
  // 旧路径是「挂载即 form.login()」:盘上记住的账密 → 服务端换新 token。它把安全动作绕开了 ——
  // 服务端刚判死会话(退出所有设备 / 令牌被盗吊销)之后,本机拿口令又签一条新会话,
  // 用户点的"退出所有设备"等于没生效;而且它默认"打开这台设备的人就是账号主人"。
  //
  // 现在:initApi() 已把 SecureStore 里的 access/refresh token 镜像进 api-client,401 走
  // 自动续期 —— 会话能续就续,根本到不了本屏;续不动就是令牌真死透,本屏回填账号并要求
  // 用户本次输入口令(这是安全语义,不是功能倒退)。「保持登录」勾选仍决定 refresh token
  // 的 30 天寿命,不再代表本地存了一份可复原的口令。

  // 运行时租户配置:挂载即静默预取(≤3s 超时,失败静默),不 await、不阻塞本页渲染;
  // 第三方按钮点击时由 oauth-redirect 经 tenant-providers 解析器读取缓存。
  useEffect(() => {
    preloadTenantProviders()
  }, [])

  // ===== email tab 本地 state =====
  const [email, setEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [emailCodeSending, setEmailCodeSending] = useState(false)
  const [emailCountdown, setEmailCountdown] = useState(0)
  const [emailLoading, setEmailLoading] = useState(false)

  // ===== phone tab 本地 state =====
  const [phone, setPhone] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [phoneCodeSending, setPhoneCodeSending] = useState(false)
  const [phoneCountdown, setPhoneCountdown] = useState(0)
  const [phoneLoading, setPhoneLoading] = useState(false)
  // 区号选择(对齐 uniapp login phoneHead/nationShow;默认中国 +86)
  const [phoneHead, setPhoneHead] = useState('+86')
  const [nationShow, setNationShow] = useState(false)

  // ===== 运营商一键登录(phone tab"本机号码一键登录"入口) =====
  const [carrierLoading, setCarrierLoading] = useState(false)
  // WebView/H5 通道:非 null 时渲染 H5 一键登录 WebView 弹层(getCarrierWebUrl() 地址)
  const [carrierWebUrl, setCarrierWebUrl] = useState<string | null>(null)
  // 是否已配置任一运营商通道(同步判断,未配置则不渲染一键登录按钮,走免费自动回填降级)
  const carrierAvailable = useMemo(() => isCarrierAvailable(), [])

  // ===== 协议同意 state =====
  const [agreed, setAgreed] = useState(false)
  const [agreementError, setAgreementError] = useState('')
  // 协议二次确认弹窗(对齐历史 login-app/login.vue showAgreementModal):
  // 未勾选协议点登录 → 记录待执行登录方式并弹窗,点「同意」自动勾选并继续登录
  const [agreementModalVisible, setAgreementModalVisible] = useState(false)
  const [pendingLoginAction, setPendingLoginAction] = useState<PendingLoginAction | null>(null)

  // ===== 第三方登录 loading 平台标识 =====
  const [thirdPartyLoadingPlatform, setThirdPartyLoadingPlatform] =
    useState<ThirdPartyPlatform | null>(null)

  // ===== 倒计时 effect(60s 邮箱/短信验证码) =====
  useEffect(() => {
    if (emailCountdown <= 0) return
    const timer = setInterval(() => {
      setEmailCountdown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [emailCountdown])

  useEffect(() => {
    if (phoneCountdown <= 0) return
    const timer = setInterval(() => {
      setPhoneCountdown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [phoneCountdown])

  // ===== 共用:检查协议同意 =====
  // 未勾选时不再仅展示行内错误文案,改为弹出「确认同意服务条款」二次确认弹窗
  // (对齐历史 login.vue user_login 的 showAgreementModal 分支),action 记录待继续的登录方式
  const checkAgreement = useCallback(
    (action: PendingLoginAction): boolean => {
      if (!agreed) {
        setAgreementError('')
        setPendingLoginAction(action)
        setAgreementModalVisible(true)
        return false
      }
      return true
    },
    [agreed],
  )

  // ===== email 验证码登录回调 =====
  const handleSendEmailCode = useCallback(async () => {
    if (!email.trim()) {
      form.setError('auth.invalidEmail')
      return
    }
    setEmailCodeSending(true)
    form.clearError()
    try {
      const res = await sendEmailCode(email.trim())
      if (res.success) {
        setEmailCountdown(CODE_COUNTDOWN_SECONDS)
      } else {
        form.setError(apiFailureToText(res, t('auth.loginFailed')))
      }
    } catch {
      form.setError(t('auth.loginFailed'))
    } finally {
      setEmailCodeSending(false)
    }
  }, [email, form, t])

  // 实际邮箱验证码登录(不含协议检查,供协议弹窗「同意」后直接续登)
  const performEmailLogin = useCallback(async () => {
    revealTopFeedback()
    if (!email.trim() || !emailCode.trim()) {
      form.setError('auth.invalidCredentials')
      return
    }
    if (loginInFlightRef.current) return
    loginInFlightRef.current = true
    setEmailLoading(true)
    form.clearError()
    try {
      const res = await loginByEmailCode(email.trim(), emailCode.trim())
      if (res.success && res.data.accessToken) {
        fullUserRef.current = res.data.user
        await rnAuthStore.getState().setAuth({
          token: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          user: res.data.user,
        })
        navigateAfterLogin()
        persistLoginHistory(email.trim())
      } else {
        form.setError(apiFailureToText(res, t('auth.loginFailed')))
      }
    } catch {
      form.setError(t('auth.loginFailed'))
    } finally {
      setEmailLoading(false)
      loginInFlightRef.current = false
    }
  }, [email, emailCode, form, navigateAfterLogin, persistLoginHistory, t, revealTopFeedback])

  const handleLoginByEmailCode = useCallback(() => {
    if (!checkAgreement('email')) return
    void performEmailLogin()
  }, [checkAgreement, performEmailLogin])

  // ===== phone 验证码登录回调 =====
  // 提交只传手机号:对齐原 uniapp login.vue sendCode/gainCode(仅传 phoneNumber,区号 phoneHead 仅作展示,不参与提交)。
  // 保持现状 + 注释,不额外拼接区号。
  const handleSendPhoneCode = useCallback(async () => {
    if (!phone.trim()) {
      form.setError('auth.invalidPhone')
      return
    }
    setPhoneCodeSending(true)
    form.clearError()
    try {
      const res = await sendSmsCode(phone.trim())
      if (res.success) {
        setPhoneCountdown(CODE_COUNTDOWN_SECONDS)
      } else {
        form.setError(apiFailureToText(res, t('auth.loginFailed')))
      }
    } catch {
      form.setError(t('auth.loginFailed'))
    } finally {
      setPhoneCodeSending(false)
    }
  }, [phone, form, t])

  // 实际手机验证码登录(不含协议检查,供协议弹窗「同意」后直接续登)
  const performPhoneLogin = useCallback(async () => {
    revealTopFeedback()
    if (!phone.trim() || !phoneCode.trim()) {
      form.setError('auth.invalidCredentials')
      return
    }
    if (loginInFlightRef.current) return
    loginInFlightRef.current = true
    setPhoneLoading(true)
    form.clearError()
    try {
      // 登录同样只传手机号(对齐原 uniapp registerLogin/login 仅传 phoneNumber,不拼接区号)
      const res = await loginBySms(phone.trim(), phoneCode.trim())
      if (res.success && res.data.accessToken) {
        fullUserRef.current = res.data.user
        await rnAuthStore.getState().setAuth({
          token: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          user: res.data.user,
        })
        navigateAfterLogin()
        persistLoginHistory(phone.trim())
      } else {
        form.setError(apiFailureToText(res, t('auth.loginFailed')))
      }
    } catch {
      form.setError(t('auth.loginFailed'))
    } finally {
      setPhoneLoading(false)
      loginInFlightRef.current = false
    }
  }, [phone, phoneCode, form, navigateAfterLogin, persistLoginHistory, t, revealTopFeedback])

  // ===== 手机号 tab 自动回填最近登录手机号(对齐 web 端) =====
  // onTabChange 经 SharedLoginScreen 每次 activeTab 变化(含初始 defaultTab=phone)回调;
  // 字段为空时用 getRecentPhone() 免费自动回填,失败降级后同样回填。
  const handleTabChange = useCallback(
    (tab: LoginTab) => {
      if (tab === 'phone' && !phone) {
        const recent = getRecentPhone()
        if (recent) setPhone(recent)
      }
    },
    [phone],
  )

  // ===== 运营商一键登录回调 =====
  // 点击"本机号码一键登录" → carrierLogin(原生 turbo 模块 / WebView H5)→ 拿 phone + accessToken
  // → loginByCarrierOneClick({ accessToken, operator }) 换 JWT → 写 auth store + 回跳;
  // 失败/未配置 → 降级切换到短信验证码登录并自动回填最近手机号。
  const performCarrierOneClickLogin = useCallback(async () => {
    setCarrierLoading(true)
    form.clearError()
    // WebView/H5 通道:先渲染 H5 一键登录 WebView 弹层,onMessage 通过 resolveCarrierWebResult 喂回结果
    if (getCarrierChannel() === 'web') {
      const url = getCarrierWebUrl()
      if (url) setCarrierWebUrl(url)
    }
    try {
      const res = await carrierLogin()
      const apiRes = await loginByCarrierOneClick({
        accessToken: res.accessToken ?? '',
        operator: res.operator ?? 'flashverify',
      })
      if (apiRes.success && apiRes.data.accessToken) {
        fullUserRef.current = apiRes.data.user
        await rnAuthStore.getState().setAuth({
          token: apiRes.data.accessToken,
          refreshToken: apiRes.data.refreshToken,
          user: apiRes.data.user,
        })
        navigateAfterLogin()
        if (res.phone) persistLoginHistory(res.phone)
      } else {
        form.setError(apiFailureToText(apiRes, t('auth.loginFailed')))
      }
    } catch (err) {
      if (err instanceof CarrierOneClickError) {
        if (err.code === CARRIER_ERROR.NOT_CONFIGURED) {
          // 未配置 → 降级切换"短信验证码登录",自动回填最近手机号
          const recent = getRecentPhone()
          if (recent) setPhone(recent)
          showToast('info', t('login.carrierNotConfigured'))
        } else {
          form.setError(toUserFriendlyMessage(err))
        }
      } else {
        form.setError(t('auth.loginFailed'))
      }
    } finally {
      setCarrierLoading(false)
      setCarrierWebUrl(null)
    }
  }, [form, navigateAfterLogin, persistLoginHistory, showToast, t])

  // 协议检查包装(点按钮先过协议;未勾选弹二次确认,'carrier' 动作待「同意」后续登)
  const handleCarrierOneClickLogin = useCallback(() => {
    if (!checkAgreement('carrier')) return
    void performCarrierOneClickLogin()
  }, [checkAgreement, performCarrierOneClickLogin])

  // 本机号码一键登录：品牌实底主按钮。未配置则不注入节点。
  const carrierEntryNode = useMemo(() => {
    return (
      <Button
        onPress={handleCarrierOneClickLogin}
        disabled={carrierLoading}
        accessibilityLabel={t('login.carrierOneClick')}
      >
        {carrierLoading ? t('login.carrierLaunching') : t('login.carrierOneClick')}
      </Button>
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 主题切换时重建即可,无需随 delegate 全量重建
  }, [carrierLoading, resolvedTheme])

  const handleLoginByPhoneCode = useCallback(() => {
    if (!checkAgreement('phone')) return
    void performPhoneLogin()
  }, [checkAgreement, performPhoneLogin])

  // ===== password 登录回调(注入协议检查) =====
  // 实际密码登录(不含协议检查,供协议弹窗「同意」后直接续登)
  const performPasswordLogin = useCallback(async () => {
    revealTopFeedback()
    await form.login()
  }, [form, revealTopFeedback])

  const handlePasswordLogin = useCallback(() => {
    if (!checkAgreement('password')) return
    void performPasswordLogin()
  }, [checkAgreement, performPasswordLogin])

  // ===== 访问令牌登录(2026-12-16 立)=====
  // 依李总 2026-12-15 定规「登录只走令牌」：口令不可得时，用后端现签的短期 JWT 换会话。
  // 与已删的 `ihui://auth/token` 深链不同 —— 深链在 React Navigation 解析阶段就崩（2026-12-15
  // 实测 `Object is not a function`），而这里只是本屏的一个普通表单提交，不碰路由。
  // 令牌只读一次、只写进 tokenStore，界面不回显、不落历史、不做记住。
  const [tokenPanelOpen, setTokenPanelOpen] = useState(false)
  const [tokenInput, setTokenInput] = useState('')
  const [tokenLoading, setTokenLoading] = useState(false)
  const [tokenError, setTokenError] = useState('')

  const handleTokenLogin = useCallback(async () => {
    const raw = normalizeAccessToken(tokenInput)
    if (!raw) {
      setTokenError('请先粘贴访问令牌')
      return
    }
    setTokenLoading(true)
    setTokenError('')
    try {
      // 只认后端认的令牌：先拿 /api/auth/me 换出用户，换不到就当场报错，不做本地乐观放行。
      const res = await fetchApi<{ user: AuthUser }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${raw}` },
      })
      const user = res.success ? res.data?.user : null
      if (!user) {
        setTokenError(res.success ? '令牌未换出用户，请重签一枚' : res.error || '令牌无效或已过期')
        return
      }
      await rnAuthStore.getState().setAuth({ token: raw, refreshToken: null, user })
      setTokenInput('')
      setTokenError('')
      setTokenPanelOpen(false)
      navigateAfterLogin()
    } catch (e) {
      setTokenError(e instanceof Error ? e.message : '令牌登录失败，请重试')
    } finally {
      setTokenLoading(false)
    }
  }, [tokenInput, navigateAfterLogin])

  // ===== 协议二次确认弹窗回调(对齐历史 login.vue confirmAgreement/closeAgreementModal) =====
  const closeAgreementModal = useCallback(() => {
    setAgreementModalVisible(false)
    setPendingLoginAction(null)
  }, [])

  // 弹窗内「服务条款 / 隐私政策」链接:关闭弹窗后跳转对应页面(对齐历史 openAgreement)
  const openAgreementFromModal = useCallback(() => {
    setAgreementModalVisible(false)
    setPendingLoginAction(null)
    navigation.navigate('Agreement')
  }, [navigation])

  const openPrivacyFromModal = useCallback(() => {
    setAgreementModalVisible(false)
    setPendingLoginAction(null)
    navigation.navigate('Privacy')
  }, [navigation])

  // ===== OAuth 登录结果统一处理(apple/google/飞书/钉钉/企微 共用) =====
  // wechat 流程因 res 是 ApiResult<LoginResult>(非 OAuthRedirectResult),单独处理。
  const applyOAuthResult = useCallback(
    async (res: OAuthRedirectResult): Promise<void> => {
      if (res.success && res.data) {
        fullUserRef.current = res.data.user
        await rnAuthStore.getState().setAuth({
          token: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          user: res.data.user,
        })
        navigateAfterLogin()
        return
      }
      // 未绑定手机号:对齐 uniapp,第三方登录返回"请先绑定手机号"时跳换绑页
      // (后端失败响应未携带 uuid,传空由 ChangePhoneScreen params 容错)
      if (!res.cancelled && isBindPhoneRequired(res.error)) {
        navigation.navigate('ChangePhone', { uuid: '' })
        return
      }
      // 用户取消(cancelled=true)不算错误,不弹错误提示
      if (!res.cancelled) {
        // OAuthRedirectResult 只有 error 字符串(无 status / errorCode)—— 身份已在上游
        // oauth-redirect.ts 构造该结果时丢失,此处 apiFailureToText 拿不到 HTTP status 也无从判序,
        // 真正收口需给 OAuthRedirectResult 补 status 字段(属 lib/oauth-redirect 契约,另计)。
        form.setError(res.error ?? t('auth.loginFailed'))
      }
    },
    [form, navigation, navigateAfterLogin, t],
  )

  // ===== 第三方登录回调 =====
  // 微信:native 平台用 react-native-wechat-lib 原生 SDK 拉起微信 App 授权(wechat.ts)
  // 苹果:iOS 优先 expo-apple-authentication 原生 SDK,Android 走 web OAuth 跳转(apple.ts)
  // Google:Android/iOS 优先 @react-native-google-signin/google-signin,fallback 到 web OAuth(google.ts)
  // 飞书/钉钉/企微/支付宝/GitHub:无原生 RN SDK,走 OAuth 浏览器跳转(oauth-redirect.ts)
  // 实际执行(不含协议检查,供协议弹窗「同意」后直接续登;授权会话的同意记录在 lib 层落)
  const performThirdPartyLogin = useCallback(
    async (platform: ThirdPartyPlatform) => {
      const option = thirdPartyOptions.find((o) => o.platform === platform)
      if (!option || !option.enabled || option.forceDisabled) {
        showToast('error', option?.disabledHint ?? t('auth.googleNotConfigured'))
        return
      }

      // 微信:原生 SDK 授权(web 平台 / SDK 未就绪 → 各自如实提示)
      if (platform === 'wechat') {
        if (Platform.OS === 'web') {
          // G-958:H5 无系统浏览器授权会话/deep-link 回跳,App 也不再提供网页授权入口;
          // 弹窗不得把用户指向任何"前往网页端"出路,只给 H5 上真实可行的路径。
          appAlert(t('auth.thirdPartyLogin'), t('login.webPreviewHint'), [
            { text: t('common.gotIt'), style: 'cancel' },
          ])
          return
        }
        if (!isWechatAvailable()) {
          // 2026-12-11:App 不再提供「前往网页端授权」出路(该入口已整体摘除),
          // 弹窗只如实告知并引导回 App 内的验证码/账密登录。
          appAlert(t('auth.thirdPartyLogin'), t('login.wechatH5Hint'), [
            { text: t('common.gotIt'), style: 'cancel' },
          ])
          return
        }

        setThirdPartyLoadingPlatform(platform)
        try {
          const installed = await isWechatInstalled()
          if (!installed) {
            showToast('error', t('login.wechatNotInstalled'))
            return
          }

          const code = await sendWechatAuth('snsapi_userinfo')
          const res = await loginByWechat(code)
          if (res.success && res.data.accessToken) {
            fullUserRef.current = res.data.user
            await rnAuthStore.getState().setAuth({
              token: res.data.accessToken,
              refreshToken: res.data.refreshToken,
              user: res.data.user,
            })
            navigateAfterLogin()
          } else if (isBindPhoneRequired(res.error)) {
            // 未绑定手机号:对齐 uniapp,微信登录返回"请先绑定手机号"时跳换绑页
            navigation.navigate('ChangePhone', { uuid: '' })
          } else {
            form.setError(apiFailureToText(res, t('auth.loginFailed')))
          }
        } catch (err) {
          const raw = err instanceof Error ? err.message : String(err)
          // 用户取消授权(errCode=-2)不算错误,不弹错误提示;判定吃原始文本,显示走中文归一化
          if (!raw.includes('取消') && !raw.includes('cancel') && !raw.includes('Cancel')) {
            form.setError(toUserFriendlyMessage(err))
          }
        } finally {
          setThirdPartyLoadingPlatform(null)
        }
        return
      }

      // web 预览不支持 openAuthSessionAsync(系统浏览器授权会话),
      // 苹果/Google/飞书/钉钉/企微/支付宝/GitHub 的 OAuth 跳转在 web 平台不可用。
      // G-958:提示只准如实说明"网页预览不支持"+给出 H5 可行路径 —— 此前引导"前往网页端",
      // 而 App 已整体不提供网页授权入口(2026-12-11),指向它必是自我矛盾死路。
      if (Platform.OS === 'web') {
        appAlert(t('auth.thirdPartyLogin'), t('login.webPreviewHint'), [
          { text: t('common.gotIt'), style: 'cancel' },
        ])
        return
      }

      // 苹果:iOS 优先原生 SDK,Android 走 web OAuth 跳转
      if (platform === 'apple') {
        if (!isAppleLoginAvailable()) {
          showToast('error', t('login.appleNotConfigured'))
          return
        }
        setThirdPartyLoadingPlatform(platform)
        try {
          if (Platform.OS === 'ios') {
            // iOS:优先原生 SDK(拿 identityToken+authorizationCode),不可用时 fallback 到 web OAuth
            const nativeRes = await loginWithAppleNative()
            if (!nativeRes.success && !nativeRes.cancelled) {
              // 原生 SDK 不可用 → fallback 到 web OAuth 跳转(后端 oauthCallback('apple', code, state))
              const redirectRes = await loginWithAppleRedirect()
              await applyOAuthResult(redirectRes)
            }
            // 注:Apple 原生 SDK 拿到 identityToken 后,后端暂无 verifyAppleToken 接口,
            // 当前实际换 JWT 走 web OAuth 流程;待 api-client 补全 Apple token 验证接口后接入原生直登。
            // nativeRes.cancelled = 用户取消,静默处理。
          } else {
            // Android / 其他平台:走 web OAuth 跳转
            const redirectRes = await loginWithAppleRedirect()
            await applyOAuthResult(redirectRes)
          }
        } catch (err) {
          const raw = err instanceof Error ? err.message : String(err)
          // 取消判定必须吃原始文本:本地化会把 cancel 归一成"操作失败",拿中文判会误弹。
          // 显示一律走共享层中文归一化,不再把 fetch failed / aborted 这类英文漏给用户。
          if (!raw.includes('取消') && !raw.includes('cancel') && !raw.includes('Cancel')) {
            form.setError(toUserFriendlyMessage(err))
          }
        } finally {
          setThirdPartyLoadingPlatform(null)
        }
        return
      }

      // Google:Android/iOS 优先原生 SDK,fallback 到 web OAuth 跳转
      if (platform === 'google') {
        if (!isGoogleLoginAvailable()) {
          showToast('error', t('login.googleNotConfigured'))
          return
        }
        setThirdPartyLoadingPlatform(platform)
        try {
          // native:优先原生 SDK(拿 serverAuthCode)→ 调后端 oauthCallback('google', code, state) 换 JWT
          const nativeRes = await loginWithGoogleNative()
          if (nativeRes.success && nativeRes.data?.serverAuthCode) {
            const jwtRes = await exchangeGoogleCodeForJwt(nativeRes.data.serverAuthCode)
            await applyOAuthResult(jwtRes)
          } else if (!nativeRes.cancelled) {
            // 原生 SDK 不可用 → fallback 到 web OAuth 跳转
            const redirectRes = await loginWithGoogleRedirect()
            await applyOAuthResult(redirectRes)
          }
        } catch (err) {
          const raw = err instanceof Error ? err.message : String(err)
          // 取消判定必须吃原始文本:本地化会把 cancel 归一成"操作失败",拿中文判会误弹。
          // 显示一律走共享层中文归一化,不再把 fetch failed / aborted 这类英文漏给用户。
          if (!raw.includes('取消') && !raw.includes('cancel') && !raw.includes('Cancel')) {
            form.setError(toUserFriendlyMessage(err))
          }
        } finally {
          setThirdPartyLoadingPlatform(null)
        }
        return
      }

      // 飞书/钉钉/企微/支付宝/GitHub:无原生 RN SDK,走 OAuth 浏览器跳转(对齐 web 端配置与回调地址)
      if (
        platform === 'feishu' ||
        platform === 'dingtalk' ||
        platform === 'enterpriseWechat' ||
        platform === 'alipay' ||
        platform === 'github'
      ) {
        setThirdPartyLoadingPlatform(platform)
        try {
          let res: OAuthRedirectResult
          if (platform === 'feishu') {
            res = await loginByFeishuRedirect()
          } else if (platform === 'dingtalk') {
            res = await loginByDingtalkRedirect()
          } else if (platform === 'enterpriseWechat') {
            res = await loginByWecomRedirect()
          } else if (platform === 'alipay') {
            res = await loginByAlipayRedirect()
          } else {
            res = await loginByGithubRedirect()
          }
          await applyOAuthResult(res)
        } catch (err) {
          const raw = err instanceof Error ? err.message : String(err)
          // 取消判定必须吃原始文本:本地化会把 cancel 归一成"操作失败",拿中文判会误弹。
          // 显示一律走共享层中文归一化,不再把 fetch failed / aborted 这类英文漏给用户。
          if (!raw.includes('取消') && !raw.includes('cancel') && !raw.includes('Cancel')) {
            form.setError(toUserFriendlyMessage(err))
          }
        } finally {
          setThirdPartyLoadingPlatform(null)
        }
        return
      }

      // 其余未知平台:App 内没有原生 SDK,如实告知并引导回 App 内的验证码/账密登录
      // (2026-12-11:不再引导「前往网页端」,该出路已随网页授权入口整体摘除)
      appAlert(t('auth.thirdPartyLogin'), t('login.sdkPending', { name: option.label }), [
        { text: t('common.gotIt'), style: 'cancel' },
      ])
    },
    [t, form, thirdPartyOptions, applyOAuthResult, showToast, navigateAfterLogin, navigation],
  )

  // 第三方按钮统一入口:先过前端协议同意闸(未同意 → 记录平台并弹窗,确认后自动续登)。
  // 微信原生 loginByWechat 也在此闸内 —— 票面要求 RN 第三方按钮不得绕过 agreed。
  const handleThirdPartyLogin = useCallback(
    (platform: ThirdPartyPlatform) => {
      if (!checkAgreement({ kind: 'thirdParty', platform })) return
      void performThirdPartyLogin(platform)
    },
    [checkAgreement, performThirdPartyLogin],
  )

  // ===== 协议二次确认弹窗回调(对齐历史 login.vue confirmAgreement/closeAgreementModal) =====
  // 点「同意」:自动勾选协议 + 关闭弹窗 + 继续执行被拦截的登录(对齐历史 confirmAgreement)
  // 第三方档调用不含闸的 performThirdPartyLogin —— agreed 的 setState 尚未落盘,
  // 再走一次 handleThirdPartyLogin 会被同一闸拦下。
  const confirmAgreement = useCallback(() => {
    setAgreed(true)
    setAgreementError('')
    setAgreementModalVisible(false)
    const action = pendingLoginAction
    setPendingLoginAction(null)
    if (action === 'email') void performEmailLogin()
    else if (action === 'phone') void performPhoneLogin()
    else if (action === 'password') void performPasswordLogin()
    else if (action === 'carrier') void performCarrierOneClickLogin()
    else if (action && typeof action === 'object') void performThirdPartyLogin(action.platform)
  }, [
    pendingLoginAction,
    performEmailLogin,
    performPhoneLogin,
    performPasswordLogin,
    performCarrierOneClickLogin,
    performThirdPartyLogin,
  ])

  // ===== 协议同意回调 =====
  const handleAgreedChange = useCallback((next: boolean) => {
    setAgreed(next)
    if (next) setAgreementError('')
  }, [])

  const handleOpenTerms = useCallback(() => {
    navigation.navigate('Agreement')
  }, [navigation])

  const handleOpenPrivacy = useCallback(() => {
    navigation.navigate('Privacy')
  }, [navigation])

  // ===== 忘记密码回调 =====
  // XUI-068:未登录用户没有旧密码,不能跳改密屏(那会成环);复用 web 的找回密码页。
  const handleForgotPassword = useCallback(() => {
    navigation.navigate('ForgotPassword')
  }, [navigation, t])

  // ===== 注册回调 =====
  const handleRegister = useCallback(() => {
    navigation.navigate('Register')
  }, [navigation])

  // hook 的 error 为 i18n key(auth.*)时走 t() 翻译,后端错误消息原样透传
  const translateError = (err: string | null): string => {
    if (!err) return ''
    if (err.startsWith('auth.')) return t(err)
    // 上游网关的裸错误页（如 Cloudflare `error code: 502`）会经 ApiResult.error 原样到这里
    // （2026-12-01 2× 真机实拍：登录横幅出现英文技术串）。中文业务文案会被原样保留，
    // 英文/裸状态码统一归一成用户可读文案；身份判序仍由 apiFailureToText 先做。
    return toUserFriendlyMessage(err)
  }

  // 合并 loading 状态(任意 tab 登录中均禁用切换)
  const unifiedLoading = form.loading || emailLoading || phoneLoading

  // 密码眼睛图标颜色(对齐 web text-muted-foreground,根据主题动态切换)
  // 使用 lucide-react-native 的 Eye/EyeOff 组件,与 web 端 lucide-react 同源视觉 100% 一致
  const eyeIconColor = getTokens(resolvedTheme).text.secondary

  // welcome 品牌文字图(对齐 web AuthShell welcome.svg/baiwelcome.svg)
  // 浅色主题用黑字,深色主题用白字;SvgXml 渲染,width 280 等比缩放(447×67 → 280×42)
  // 2026-11-04: 该 SVG 模板字面量把源码水印(</svg> 之后的零宽注释)也纳入了字符串,
  // 它会作为 Svg 的裸文本子节点触发 RN 开发态 "Text strings must be rendered within a <Text> component"。
  // 按最后一个 </svg> 截断后再交给 SvgXml,水印本体仍留在源文件里不动。
  const welcomeXmlRaw = resolvedTheme === 'dark' ? WELCOME_SVG_DARK : WELCOME_SVG_LIGHT
  const welcomeXml = welcomeXmlRaw.slice(0, welcomeXmlRaw.lastIndexOf('</svg>') + '</svg>'.length)

  return (
    <View style={styles.container}>
      <View style={styles.body}>
        {/* 2× 字号下登录表单总高超过一屏，底部「立即注册」会被手势条切掉且原页不可滚动
            （2026-12-01 真机实测：上滑无位移）。这里给整屏套竖向 ScrollView：
            正常字号仍由共享页 flexGrow 填满居中，大字号时内容按真实高度撑开、可滚到底。 */}
        <ScrollView
          ref={bodyScrollRef}
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <SharedLoginScreen
            t={t}
            // 基础字段
            account={form.account}
            password={form.password}
            loading={unifiedLoading}
            ssoLoading={form.ssoLoading}
            error={translateError(form.error)}
            onAccountChange={form.setAccount}
            onPasswordChange={form.setPassword}
            onLogin={handlePasswordLogin}
            // 协议拦截/提交错误的红字渲染在内容顶部,滚到底点登录时宿主把视口收回顶部(2026-12-10 真机定性)
            onRevealFeedback={revealTopFeedback}
            // 2026-12-11 产品定案(李总):App 不提供「网页授权登录」按钮。
            // 不传 onSsoLogin ⇒ 共享登录屏不渲染该入口;原生端也不再跳浏览器授权。
            colorScheme={resolvedTheme}
            logoNode={
              <Image
                source={LOGO_IMAGE}
                style={styles.logoImage}
                resizeMode="contain"
                accessibilityLabel="IHUI AI"
              />
            }
            // welcome 品牌文字图(对齐 web AuthShell,替代纯文字 "IHUI AI")
            // 2026-09-29 收档:原 287×43 使页头内容宽 = logo 53 + gap 10 + 287 = 350dp,而实测
            // 视口 360dp、页面内容宽 330dp(装机截图量 tab 容器 x 15..345dp)+ header 左右外扩 10
            // = 可用 350dp ⇒ **刚好贴满、右边距 0**,品牌文字 "IHUI INF.AI" 末字压着屏幕右缘被裁。
            // 收到 265×40(保持原图 447:67 等比)后右侧留 ≈22dp 呼吸,与页面其余区块的 15dp 边距同族。
            welcomeNode={<SvgXml xml={welcomeXml} width={265} height={40} />}
            // 4-tab 配置
            tabs={TABS}
            defaultTab="phone"
            onTabChange={handleTabChange}
            // email tab
            email={email}
            emailCode={emailCode}
            emailCodeSending={emailCodeSending}
            emailCountdown={emailCountdown}
            onEmailChange={setEmail}
            onEmailCodeChange={setEmailCode}
            onSendEmailCode={handleSendEmailCode}
            onLoginByEmailCode={handleLoginByEmailCode}
            // phone tab
            phone={phone}
            phoneCode={phoneCode}
            phoneCodeSending={phoneCodeSending}
            phoneCountdown={phoneCountdown}
            // 区号选择器(对齐原 uniapp login 的 nation-box:默认 +86,点击展开区号列表,选中高亮)
            nations={NATIONS.map((n) => ({ ...n, title: t(n.title) }))}
            phoneHead={phoneHead}
            nationShow={nationShow}
            onToggleNationShow={() => setNationShow((v) => !v)}
            onSelectNation={(n) => {
              setPhoneHead(n.content)
              setNationShow(false)
            }}
            onPhoneChange={(v) => setPhone(v.replace(/\D/g, '').slice(0, 11))}
            onPhoneCodeChange={(v) => setPhoneCode(v.replace(/\D/g, '').slice(0, 6))}
            onSendPhoneCode={handleSendPhoneCode}
            onLoginByPhoneCode={handleLoginByPhoneCode}
            // 运营商一键登录入口(仅已配置通道时渲染;未配置隐藏,走免费自动回填降级)
            carrierOneClickEntry={carrierAvailable ? carrierEntryNode : undefined}
            // 第三方登录区(按平台 + locale 动态生成)
            thirdPartyOptions={thirdPartyOptions}
            onThirdPartyLogin={handleThirdPartyLogin}
            thirdPartyLoadingPlatform={thirdPartyLoadingPlatform}
            // 协议同意
            agreed={agreed}
            onAgreedChange={handleAgreedChange}
            onOpenTerms={handleOpenTerms}
            onOpenPrivacy={handleOpenPrivacy}
            agreementError={agreementError}
            // 忘记密码 + 注册
            onForgotPassword={handleForgotPassword}
            onRegister={handleRegister}
            // 自动登录 + 历史账号(对齐 web 密码登录;勾选后登录成功记住凭据,下次启动静默登录)
            autoLogin={form.autoLogin}
            onAutoLoginChange={form.setAutoLogin}
            loginHistory={loginHistory}
            onRemoveLoginHistory={removeLoginHistory}
            onClearLoginHistory={clearAllLoginHistory}
            // 密码显示/隐藏图标(对齐 web lucide Eye/EyeOff,解决 emoji 在 Windows 渲染损坏)
            eyeIconShow={<Eye size={ICON_SIZES.lg} color={eyeIconColor} />}
            eyeIconHide={<EyeOff size={ICON_SIZES.lg} color={eyeIconColor} />}
          />
          {/* 访问令牌登录：口令不可得时的唯一合规入口（2026-12-16 立，见 handleTokenLogin 注释） */}
          <View style={styles.tokenLoginWrap}>
            <Text
              style={styles.tokenLoginToggle}
              onPress={() => {
                setTokenPanelOpen((v) => !v)
                setTokenError('')
              }}
              accessibilityRole="button"
            >
              {tokenPanelOpen ? '收起访问令牌登录' : '用访问令牌登录'}
            </Text>
            {tokenPanelOpen ? (
              <View style={styles.tokenLoginPanel}>
                <TextField
                  colorScheme={currentRnTheme()}
                  style={styles.tokenLoginInput}
                  value={tokenInput}
                  onChangeText={setTokenInput}
                  placeholder="粘贴访问令牌（eyJ 开头的一长串）"
                  placeholderTextColor={tokens.text.tertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  // 令牌是一次性粘贴的长串：关掉系统自动填充/密码建议（MIUI 自动填充浮层会盖住这个框，
                  // 2026-12-16 真机复测时点框中心点到浮层、把手机号错填进手机号栏）
                  autoComplete="off"
                  importantForAutofill="no"
                  multiline
                  numberOfLines={3}
                  accessibilityLabel="访问令牌输入框"
                />
                {tokenError ? <Text style={styles.tokenLoginError}>{tokenError}</Text> : null}
                <Button
                  variant="default"
                  size="md"
                  onPress={() => void handleTokenLogin()}
                  disabled={tokenLoading}
                  accessibilityRole="button"
                >
                  <Text style={styles.tokenLoginBtnText}>
                    {tokenLoading ? '验证中…' : '用令牌登录'}
                  </Text>
                </Button>
                <Text style={styles.tokenLoginHint}>
                  令牌由后台按次签发、短期有效；这里只写进本机会话，不回显、不留历史。
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </View>
      {/* WebView/H5 运营商一键登录弹层(仅 web 通道配置时打开;onMessage 把结果喂回 carrierLogin) */}
      <AppModal
        visible={carrierWebUrl !== null}
        variant="slide"
        statusBarTranslucent={false}
        onRequestClose={() => setCarrierWebUrl(null)}
      >
        <View style={styles.carrierWebOverlay}>
          <View style={styles.carrierWebTopBar}>
            <Tappable
              onPress={() => setCarrierWebUrl(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('login.closeCarrier')}
            >
              {/* 2026-12-12:字符 × 换矢量图标(门 102 GA1 型),观感与原来的 28 号字对齐 */}
              <X size={ICON_SIZES['2xl']} color={getTokens(resolvedTheme).text.secondary} />
            </Tappable>
          </View>
          {carrierWebUrl ? (
            <WebView
              source={{ uri: carrierWebUrl }}
              style={styles.carrierWeb}
              onMessage={(e) => {
                resolveCarrierWebResult(e.nativeEvent.data)
                setCarrierWebUrl(null)
              }}
            />
          ) : null}
        </View>
      </AppModal>
      {/* 协议二次确认弹窗(对齐历史 login-app/login.vue showAgreementModal):
          未勾选协议点登录时弹出,「同意」自动勾选协议并继续被拦截的登录 */}
      <AppModal visible={agreementModalVisible} variant="fade" onRequestClose={closeAgreementModal}>
        <Tappable style={styles.agreementModalOverlay} onPress={closeAgreementModal}>
          {/* 内层 Pressable 拦截卡片区域点击,避免点卡片误关弹窗(对齐历史 @click.stop) */}
          <Tappable style={styles.agreementModalCard} onPress={() => {}}>
            <View style={styles.agreementModalHeader}>
              <Text style={styles.agreementModalTitle}>{t('login.agreeTermsTitle')}</Text>
            </View>
            <View style={styles.agreementModalBody}>
              <Text style={styles.agreementModalText}>{tStatic('uiText.loginTermsNotice')}</Text>
              <View style={styles.agreementModalLinks}>
                <Text style={styles.agreementModalLink} onPress={openAgreementFromModal}>
                  {tStatic('agreement.titleTermsOfService')}
                </Text>
                <Text style={styles.agreementModalLinkSeparator}>{t('auth.and')}</Text>
                <Text style={styles.agreementModalLink} onPress={openPrivacyFromModal}>
                  {tStatic('agreement.privacyPolicy')}
                </Text>
              </View>
            </View>
            <View style={styles.agreementModalFooter}>
              <Button
                variant="secondary"
                size="touch"
                style={styles.agreementModalCancelBtn}
                onPress={closeAgreementModal}
                accessibilityRole="button"
                accessibilityLabel={t('common.cancel')}
              >
                <Text style={styles.agreementModalCancelText}>{t('common.cancel')}</Text>
              </Button>
              <Button
                variant="default"
                size="touch"
                style={styles.agreementModalConfirmBtn}
                onPress={confirmAgreement}
                accessibilityRole="button"
                accessibilityLabel={t('login.agree')}
              >
                <Text style={styles.agreementModalConfirmText}>{t('login.agree')}</Text>
              </Button>
            </View>
          </Tappable>
        </Tappable>
      </AppModal>
      {/* 2FA 登录面板(对齐 web LoginFormContent 的 TwoFactorPanel):密码登录命中 twoFactorRequired 时弹出,
          收集 TOTP(6 位)或备用码(AAAA-AAAA) → verifyTwoFactorLogin 完成登录 */}
      <AppModal visible={pending2faVisible} variant="fade" onRequestClose={cancel2fa}>
        <KeyboardAware style={styles.agreementModalOverlay}>
          {/* 外层由遮罩 Pressable 换成避让层,点遮罩取消的手势下移到这枚满屏 Pressable
              (与 BottomPops / VerifyCodeModal 同形态);不补这层,"点空白取消 2FA"会静默失效。 */}
          <Tappable style={StyleSheet.absoluteFill} onPress={cancel2fa} />
          <Tappable style={styles.agreementModalCard} onPress={() => {}}>
            <View style={styles.agreementModalHeader}>
              <Text style={styles.agreementModalTitle}>{t('auth.twoFactorTitle')}</Text>
            </View>
            <View style={styles.agreementModalBody}>
              <Text style={styles.agreementModalText}>{t('auth.twoFactorHint')}</Text>
              <TextField
                colorScheme={currentRnTheme()}
                style={styles.twoFactorInput}
                value={twoFactorCode}
                onChangeText={(v) => {
                  setTwoFactorCode(v)
                  setTwoFactorErr('')
                }}
                placeholder={t('auth.twoFactorPlaceholder')}
                placeholderTextColor={tokens.text.secondary}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                maxLength={12}
                returnKeyType="done"
                onSubmitEditing={submit2fa}
              />
              {twoFactorErr ? <Text style={styles.twoFactorErr}>{twoFactorErr}</Text> : null}
            </View>
            <View style={styles.agreementModalFooter}>
              <Button
                variant="secondary"
                size="touch"
                style={styles.agreementModalCancelBtn}
                onPress={cancel2fa}
                accessibilityRole="button"
                accessibilityLabel={t('auth.twoFactorCancel')}
              >
                <Text style={styles.agreementModalCancelText}>{t('auth.twoFactorCancel')}</Text>
              </Button>
              <Button
                style={{ flex: 1 }}
                onPress={submit2fa}
                accessibilityLabel={t('auth.twoFactorSubmit')}
              >
                {t('auth.twoFactorSubmit')}
              </Button>
            </View>
          </Tappable>
        </KeyboardAware>
      </AppModal>
      {/* 非阻塞错误提示(对齐 uniapp uni.showToast,覆盖第三方登录配置缺失/微信未安装等场景) */}
      <FloatBox visible={toastVisible} type={toastType} message={toastMessage} onHide={hideToast} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    // ScrollView 内容容器至少铺满视口：正常字号保持原「垂直居中」观感，
    // 大字号内容高于视口时由子元素真实高度撑开，滚动可达底部。
    flexGrow: 1,
    // 2026-12-10 真机(横屏 1640x720)二次定位:居中**无论放在 page 还是这里**都会让
    // Android ScrollView 的触摸命中整体下移(实测:点顶部 tab 落进邮箱输入框、点"登录"
    // 落进验证码框,偏差约 150-170dp)。根因是内容居中时 ScrollView 仍按「内容从 0 起」
    // 换算触点,而内容实际起点在 (视口-内容高)/2。故彻底不居中,内容从顶部排序,
    // 顶部呼吸由 paddingTop 提供(数值取 section 档,与页面横向留白 md-loose 同族)。
    paddingTop: rnSpacingFor.pagePadTop,
  },
  // 页头纯图标:53dp,与 packages/app imageStyles.logoImage 同档;
  // 官方 PNG 自带黑底圆角,不再叠加 borderRadius 裁剪。
  logoImage: {
    width: 53,
    height: 53,
  },
  // button-exempt: 登录页调试填充浮钮(position absolute/zIndex 999/固定坐标),非业务按钮
  devFillBtn: {
    position: 'absolute',
    left: 6,
    top: 158,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rpx(8),
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brand.cta,
    zIndex: 999,
    // 豁免类别:调试浮钮的层叠顺序(非阴影层级)—— elevation 999 与 zIndex 配套把按钮顶到最上层,
    // 不属 ELEVATION_STEPS 档位,保留原值。
    elevation: 999,
  },
  devFillText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
  // ===== 访问令牌登录(2026-12-16) =====
  // 默认收起成一行小字,展开后是「粘贴框 + 提交钮 + 一句说明」;不占登录表单主视线。
  tokenLoginWrap: {
    marginTop: rnSpacing.lg,
    marginBottom: rnSpacing.xl,
    paddingHorizontal: rnSpacing.lg,
  },
  tokenLoginToggle: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
    textAlign: 'center',
    paddingVertical: rnSpacing.sm,
  },
  tokenLoginPanel: {
    marginTop: rnSpacing.sm,
    gap: rnSpacing.sm,
  },
  tokenLoginInput: {
    minHeight: 72,
    borderWidth: 1,
    borderColor: tokens.stroke.field,
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.primary,
    textAlignVertical: 'top',
  },
  tokenLoginError: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.danger.DEFAULT,
  },

  tokenLoginBtnText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
  tokenLoginHint: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  // ===== 运营商一键登录按钮(布局;颜色在组件内按主题取 AppThemeTokens) =====
  // 规格对齐主登录按钮 loginBtn(高 40),作为 phone tab 置顶首选 CTA;圆角按角色表 control→sm(4)
  carrierOneKeyBtn: {
    ...buttonAppearance(tokens, 'ghost', 'medium'),
    gap: rnSpacing.sm,
  },
  carrierOneKeyText: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    textAlign: 'center',
  },
  // ===== WebView/H5 一键登录弹层 =====
  carrierWebOverlay: {
    flex: 1,
    backgroundColor: withAlpha(tokens.gray.black, 0.4),
    justifyContent: 'flex-end',
  },
  carrierWebTopBar: {
    height: 44,
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadius['2xl'],
    borderTopRightRadius: rnRadius['2xl'],
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.lg,
  },
  carrierWeb: {
    flex: 1,
    backgroundColor: withAlpha(tokens.surface.light, 0.9),
  },
  // 协议二次确认弹窗(对齐历史 login.vue .agreement-modal:白卡 580rpx / 圆角 24rpx,
  // 取消白底描边、同意黑底白字,按钮高 88rpx、间距 8rpx)
  agreementModalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.overlay.modal,
  },
  agreementModalCard: {
    width: rpx(580),
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.panel,
    // 投影:协议弹窗体 → 档位 xl(原 rpx(12)/.15/rpx(48) + elevation 8,视觉即 xl)
    ...ELEVATION_STEPS.xl,
  },
  agreementModalHeader: {
    paddingTop: rpx(40),
    paddingBottom: rpx(30),
    paddingHorizontal: rnSpacing['md-loose'],
  },
  agreementModalTitle: {
    fontSize: rnType.subtitle.size,
    lineHeight: rnType.subtitle.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    // 卡底是 surface.card(暗色 #1A1A1A):恒定黑字在暗色主题下只有 1.21 对比度 ⇒ 用随主题翻面的主文字档。
    color: tokens.text.primary,
    textAlign: 'center',
  },
  agreementModalBody: {
    paddingHorizontal: rnSpacing['md-loose'],
    paddingBottom: rpx(30),
  },
  agreementModalText: {
    fontSize: rnType.body.size,
    lineHeight: rpx(50), // 对齐历史 line-height 1.8
    color: tokens.text.primary,
    textAlign: 'center',
    marginBottom: rpx(20),
  },
  agreementModalLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  agreementModalLink: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
    textDecorationLine: 'underline',
  },
  agreementModalLinkSeparator: {
    fontSize: rnType.body.size,
    color: tokens.text.primary,
    marginHorizontal: rnSpacing.xs,
  },
  agreementModalFooter: {
    flexDirection: 'row',
    gap: rpx(8),
    padding: rpx(12),
  },
  agreementModalCancelBtn: {
    flex: 1,
  },
  agreementModalCancelText: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    color: tokens.text.primary,
  },
  agreementModalConfirmBtn: {
    flex: 1,
  },
  agreementModalConfirmText: {
    fontSize: rnType.title.size,
    color: tokens.brand.ctaForeground,
  },
  // ===== 2FA 登录面板输入框(复用协议弹窗的卡/按钮样式,仅补输入框与错误行) =====
  twoFactorInput: {
    height: rpx(88),
    borderWidth: 1,
    borderColor: tokens.stroke.default,
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing['sm-loose'],
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    color: tokens.text.primary,
    backgroundColor: tokens.surface.inputBg,
  },
  twoFactorErr: {
    marginTop: rpx(12),
    fontSize: rnType.label.size,
    color: tokens.danger.deepText,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
