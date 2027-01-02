// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import './global.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Animated,
  AppRegistry,
  AppState,
  BackHandler,
  Easing,
  InteractionManager,
  Linking,
  NativeModules,
  LogBox,
  Platform,
  Text,
  TextInput,
  View,
} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
// 2026-11-24:会话统一入库后,RN 端所有请求带来源端标识(后端据此记 source='rn')
import { setClientPlatform, setPaidChannelConsentResolver } from '@ihui/api-client'
import { StatusBar, useFonts } from '@/platform/ui'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
  getStateFromPath,
} from '@react-navigation/native'
import { AuthProvider, useAuth } from './src/context/AuthContext'
import { ThemeProvider, useTheme } from './src/context/ThemeContext'
import { I18nProvider, detectDeviceLocale } from './src/i18n'
import { NetworkProvider, useNetwork } from './src/context/NetworkContext'
import { LaunchRevealContext } from './src/context/LaunchRevealContext'
import { OfflineBanner } from './src/components/OfflineBanner'
import { LaunchScreen } from './src/components/LaunchScreen'
import { FontLoadFailureScreen } from './src/components/FontLoadFailureScreen'
import { DevErrorToast } from './src/components/DevErrorToast'
import { UpdatePrompt } from './src/components/UpdatePrompt'
import { registerAiAskOpener } from '@ihui/rn-app'
// 2026-12-14 李总「本项目彻底不用液态玻璃了,给我设置为纯色」:
// PageHeaderProvider / PageFrameBackdropProvider / PageHeaderBackdrop /
// PageFrameBackdrop / GlassBarLighting 与 expo-blur 取样全部摘除,
// 页头与弹层改用不透明纯色面。
import { setPendingAskPrompt } from './src/lib/ai-ask-pending'
import { ModalOverlayHostContext, SameWindowModalHost } from '@ihui/ui-native'
import { closeTopSameWindowModal, sameWindowModalCount } from '@ihui/ui-native'
import { RootNavigator } from './src/navigation/RootNavigator'
import { linking } from './src/navigation/linking'
import { setToken as setInternalAuthToken } from './src/lib/token'
import { navigationRef, navigateTo } from './src/navigation/navigation-ref'
import { reportScreenView, settleScreenTime } from './src/lib/visit-tracker'
import { parseChatHandoffToken, consumeChatHandoffToken } from './src/lib/chat-handoff'
// 2026-12-16：热链记录给随后才挂载的目标屏补读（reset 有 ~300ms 延迟，见 useDeepLinkSubPath）
// 2026-12-16：未登录收到的深链先暂存，登录成功后再补落（deferDeepLinkForAuth / takeDeferredDeepLink）
import {
  armInitialDeepLink,
  deferDeepLinkForAuth,
  recordRuntimeDeepLinkUrl,
  takeDeferredDeepLink,
} from './src/lib/deep-link-path'
import { registerWechat } from './src/lib/wechat'
import { installHapticsAdapter } from './src/lib/haptics'
import { usePush } from './src/hooks/use-push'
import { Notifications } from './src/platform/push'
import {
  flushPendingPushNavigation,
  handlePushData,
  handlePushNotificationResponse,
} from './src/lib/push-navigation'
import {
  subscribeOAuthDeepLink,
  getInitialOAuthDeepLink,
  type OAuthRedirectResult,
} from './src/lib/oauth-deeplink'
import { rnAuthStore } from './src/stores/auth-store'
import { tokens, currentRnTheme, consumeThemeRelaunchMark } from './src/theme/active-tokens'
import { RN_FONT_FAMILIES, rnSkinCssVars, type RnThemeTokens } from '@ihui/design-tokens'
import { vars } from 'nativewind'
import { isVideoImmersive, subscribeVideoImmersive } from './src/lib/video-immersive'
import type { LoginResult } from '@ihui/api-client'
import { GlobalFloatBox } from './src/components/GlobalFloatBox'
import { shouldHideGlobalFloatBox } from './src/lib/float-box-visibility'
import { InkBackdrop } from './src/components/InkBackdrop'
import { HostToastLayer } from './src/host/HostToastLayer'
import { ShareHost } from './src/share/share-service'
import { PrivacyPolicyModal } from './src/components/PrivacyPolicyModal'
import { DailyCheckInPrompt } from './src/components/DailyCheckInPrompt'
import { AppConfirmHost } from './src/components/BottomPops'
import { PaidConsentModal } from './src/components/PaidConsentModal'
import { waitForPaidConsentToken } from './src/stores/ai-paid-consent'
import { PRIVACY_POLICY_STORAGE_KEY } from './src/constants/privacyPolicy'
import { activateThirdPartySdksAfterConsent } from './src/platform/sdk-consent-gate'
import './src/lib/web-shell'

/**
 * 状态栏图标在 JS 首帧之前就按已解析主题落一次。
 *
 * 只在 <StatusBar> 组件里给 style 还不够:组件走 effect,启动屏已经画上纸白底、
 * 原生栏还是上一次的浅色图标,就会闪一帧白字(模拟器 1.31.9 d05 帧复现)。
 * 这里在模块求值阶段先调一次原生 setStyle,之后主题切换仍由组件 prop 持续跟随。
 * 原生模块尚未就绪时静默让位给组件,不因状态栏把启动链打断。
 */
try {
  StatusBar.setStyle?.(currentRnTheme() === 'dark' ? 'light' : 'dark')
} catch {
  // native status bar module not ready yet; the declarative <StatusBar> below will set it
}

/**
 * 根底色与页面底色同档(late 2026-12-16 收口)。
 *
 * 状态栏 inset 带 + 全局 OfflineBanner 覆盖层由本组件根 View 承载,默认取 surface.bg。
 * 2026-12-09 起的 RN 容器底色四层契约(R3)已把全部页面根容器统一到 surface.bg,
 * 本表早期(2026-10-07)登记的那批「页面根另取 light/muted/chrome/card/硬编码色」路由
 * 全部已经过期 —— 留着会把状态栏带刷成与页底不同的第二块颜色(亮档 #FFF/#EBEBEB vs
 * #F5F5F5、暗档 #262626 vs #242424),正是「各区域容器背景色跟页底冲突」的根。
 * 现在全表只允许 surface.bg 一档;表本身保留为「渲染 <NavBar> 的注册路由白名单」,
 * 由 tests/nav-chrome-route-parity.test.ts 现读源码逐条核验(缺项/非 surface.bg/幽灵键均判红)。
 * 沉浸黑底(VideoPlayer)由下方 videoImmersive 分支单独处理,不进本表。
 */
const ROUTE_ROOT_BG: Record<string, (t: RnThemeTokens, dark: boolean) => string> = {
  Login: (t) => t.surface.bg,
  // 顶栏透明带 —— 2026-11-24 用户定:页面顶部不再铺整幅 chrome 底色,标题与按钮各自用圆角底片。
  // 导航行由屏内 <NavChrome> 透明承载;状态栏 inset 带由本枚根 View 画,必须取页面同档 surface.bg,
  // 否则同一屏顶部仍会露出一条色带。清单派生自 RootNavigator 的 name=/component= 注册对(现读,不手拼);
  // 漏一条由 tests/nav-chrome-route-parity.test.ts 当场判红 —— 它从源码反查"哪些屏渲染 NavBar",再核每个注册名在不在本表。
  // 刻意**不**改成"默认全给 chrome + 例外表":沉浸式(VideoPlayer)由下方 videoImmersive
  // 分支单独定档;其余页面根容器一律 surface.bg(RN 容器底色四层契约 R3 守门)。
  Home: (t) => t.surface.bg,
  HomeMain: (t) => t.surface.bg,
  // OnDeviceModel 在屏内渲染 NavBar;注册名此前漏登记本表,状态栏 inset 带会与页面分档。
  OnDeviceModel: (t) => t.surface.bg,
  // SubagentDispatchDetail(2026-12-09 补录):派发详情屏由 783ddcbafef 误删后按 RootNavigator 引用恢复,
  // 屏内渲染 <NavBar>(Nav-route-parity 现读锁);根底色取页面同档 surface.bg,避免状态栏带两截色。
  SubagentDispatchDetail: (t) => t.surface.bg,
  // 2026-12-09 主 Tab 改组:公司成为一级 tab（CompanyMain）；广场降为社区二级页（RootStack Plaza）。
  CompanyMain: (t) => t.surface.bg,
  NewsMain: (t) => t.surface.bg,
  // SecurityCenter(2026-10-21 补录):他人落库该屏时注册了路由却漏登记本表,
  // 屏内确实渲染 <NavBar> ⇒ 按上表判据取 surface.bg 档(与 Home/Settings 同档)。
  SecurityCenter: (t) => t.surface.bg,
  // 2026-10-21 第二批补录:侧边栏对齐 web 时新挂了 7 个入口(AI 组「模型」/「智能体」子项 +
  // 三域补挂项),这些屏由他人落库、屏内渲染 <NavBar> 却漏登记本表 ⇒ 用户从侧边栏点进去
  // 就是状态栏带与导航行两截色。按上表判据补 surface.bg 档(与 Home/Settings 同档)。
  ApiKeys: (t) => t.surface.bg,
  Usage: (t) => t.surface.bg,
  Groups: (t) => t.surface.bg,
  Invoices: (t) => t.surface.bg,
  VoiceStt: (t) => t.surface.bg,
  AgentCategories: (t) => t.surface.bg,

  // 2026-10-21 第三批补录(按 nav-chrome-route-parity 判据同口径现算差集,27 个路由名):
  // 这些屏已由他人在飞票落库并注册路由、屏内渲染 <NavBar>,却漏登记本表 ⇒ 用户从底部
  // Tab / 个人菜单 / 首页卡片点进去都会看到状态栏 inset 带与导航行两截色(判据立时的那个病)。
  // 本批只补机械同档,不代做任何设计决策;屏各自的渐变/沉浸定档仍走上方 DECLARED_EXCEPTIONS。
  Addresses: (t) => t.surface.bg,
  AiWorldCreate: (t) => t.surface.bg,
  ArticleEdit: (t) => t.surface.bg,
  ArticleHot: (t) => t.surface.bg,
  AskEdit: (t) => t.surface.bg,
  BusinessCardEdit: (t) => t.surface.bg,
  ChatTemplates: (t) => t.surface.bg,
  ConnectedAccounts: (t) => t.surface.bg,
  DataRights: (t) => t.surface.bg,
  DistributionCompany: (t) => t.surface.bg,
  ImageGenGallery: (t) => t.surface.bg,
  ImageGenTemplates: (t) => t.surface.bg,
  KnowledgeBaseEdit: (t) => t.surface.bg,
  KnowledgeRagManage: (t) => t.surface.bg,
  LearnMap: (t) => t.surface.bg,
  LearnReview: (t) => t.surface.bg,
  MemoryNew: (t) => t.surface.bg,
  MyPapers: (t) => t.surface.bg,
  PlazaNew: (t) => t.surface.bg,
  PublishAccounts: (t) => t.surface.bg,
  PublishAnalytics: (t) => t.surface.bg,
  PublishCalendar: (t) => t.surface.bg,
  PublishNew: (t) => t.surface.bg,
  Purchase: (t) => t.surface.bg,
  AppTopup: (t) => t.surface.bg,
  UserArticles: (t) => t.surface.bg,
  UserFans: (t) => t.surface.bg,
  WrongQuestions: (t) => t.surface.bg,
  Plaza: (t) => t.surface.bg,
  // G1 设备互联 / E1 审批收件箱(2026-10-30 立):两屏均渲染 <NavBar>,按上表判据取 surface.bg 档
  Devices: (t) => t.surface.bg,
  PendingDecisions: (t) => t.surface.bg,
  ProfileMain: (t) => t.surface.bg,
  AiMain: (t) => t.surface.bg,
  Settings: (t) => t.surface.bg,
  // CheckinAssistant(2026-10-24 补录):签到助手屏入库时注册了路由、屏内渲染 <NavBar> 却漏登记本表
  // ⇒ 状态栏 inset 带与导航行两截色(nav-chrome-route-parity 测试当场判红,信号真实)。按表判据补 surface.bg 档。
  CheckinAssistant: (t) => t.surface.bg,
  Cart: (t) => t.surface.bg,
  Chat: (t) => t.surface.bg,
  CircleIndex: (t) => t.surface.bg,
  ConversationImport: (t) => t.surface.bg,
  CourseDetail: (t) => t.surface.bg,
  DevEnter: (t) => t.surface.bg,
  Developer: (t) => t.surface.bg,
  DomainHub: (t) => t.surface.bg,
  LiveDetail: (t) => t.surface.bg,
  RankingDetail: (t) => t.surface.bg,
  Share: (t) => t.surface.bg,
  StudyIndex: (t) => t.surface.bg,
  StudyPublish: (t) => t.surface.bg,
  Subagents: (t) => t.surface.bg,
  McpStore: (t) => t.surface.bg,
  Connectors: (t) => t.surface.bg,
  RepoWiki: (t) => t.surface.bg,
  TeamKnowledge: (t) => t.surface.bg,
  TeamMemory: (t) => t.surface.bg,
  AgentRuntime: (t) => t.surface.bg,
  DeepResearch: (t) => t.surface.bg,
  Resources: (t) => t.surface.bg,
  Workspace: (t) => t.surface.bg,
  TopicDetail: (t) => t.surface.bg,
  TopicList: (t) => t.surface.bg,
  // 2026-10-21 第六批:AboutScreen 照 web 补齐六段内容时加了 <NavBar>(cd57f5d3d38),
  // 却漏登记本表 ⇒ nav-chrome-route-parity 判据当场红。补 surface.bg 档(与 Settings/Help 同档)。
  About: (t) => t.surface.bg,
  // HrAttendance(2026-11-11 补录):考勤屏渲染 <NavBar> 且注册了路由,却漏登记本表
  // ⇒ 状态栏 inset 带与导航行两截色(nav-chrome-route-parity 判据当场判红)。页面根为 surface.bg。
  HrAttendance: (t) => t.surface.bg,
  // Dashboard(2026-11-23 补录):DashboardScreen 已渲染 <NavBar>,路由却漏登记本表
  // ⇒ 状态栏 inset 与导航行两截色;按同一判据补 surface.bg 档。
  Dashboard: (t) => t.surface.bg,
  NotificationSettings: (t) => t.surface.bg,
  NotificationDiagnostics: (t) => t.surface.bg,
  // 2026-12-16:以下各路由的页面根容器已按四层契约统一为 surface.bg(逐屏现读),
  // 旧档(light/muted/硬编码)会让状态栏带与页底各一块色,一并收回 surface.bg。
  Note: (t) => t.surface.bg,
  BankCard: (t) => t.surface.bg,
  AiGroup: (t) => t.surface.bg,
  AigcCover: (t) => t.surface.bg,
  AigcPublish: (t) => t.surface.bg,
  BusinessLicense: (t) => t.surface.bg,
  ModelRecord: (t) => t.surface.bg,
  ProfileEdit: (t) => t.surface.bg,
  CoursePlanet: (t) => t.surface.bg,
  // 更多课程页:共享屏 MoreCourseScreen 走 PageShell + container surface.bg(2026-12-16 现读),
  // 历史渐变中间色已随旧实现退场,不得再写回硬编码色。
  MoreCourse: (t) => t.surface.bg,
}

/**
 * 全局默认字体:HarmonyOS Sans SC(2027-01-01 统一,与 Web/扩展/桌面/H5 同一字体;
 * 不再沿用历史 Uniapp 的阿里妈妈方圆体)。
 * 字体源 = 官方完整 HarmonyOS Sans SC 四个字重 TTF(见 assets/fonts/HarmonyOS_Sans_SC*.ttf)，不做字符子集。
 * 字体家族唯一源 = `RN_FONT_FAMILIES.sans`,不在这里另写一份字面量。
 * 通过 defaultProps.style 注入,所有未显式指定 fontFamily 的 Text/TextInput 默认走此字体;
 * 显式 style 中的 fontFamily 优先级更高,不受影响。
 */
// 2026-11-24:注册端标识 —— 必须在任何会话请求之前执行(模块顶层,早于组件挂载)
setClientPlatform('rn')
setPaidChannelConsentResolver((context) =>
  waitForPaidConsentToken('PAID_CHANNEL_NOT_AUTHORIZED', context, context.message),
)
// 2026-12-12 美化细化:注入共享层触感单源(共享屏只发意图,expo-haptics 只活在 RN 端)
installHapticsAdapter()
// 注入全局默认字体（React Native 限制，defaultProps 需要 any 断言）
/* eslint-disable @typescript-eslint/no-explicit-any */
;(Text as any).defaultProps = {
  ...(Text as any).defaultProps,
  style: { fontFamily: RN_FONT_FAMILIES.sans },
}
;(TextInput as any).defaultProps = {
  ...(TextInput as any).defaultProps,
  style: { fontFamily: RN_FONT_FAMILIES.sans },
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// dev 报错悬浮条(替换内核 LogBox,见 src/components/DevErrorToast.tsx):
// 抑制 LogBox UI(metro 终端日志不受影响),报错统一走 DevErrorToast 展示
if (__DEV__) {
  LogBox.ignoreAllLogs()
}

/**
 * 冷启动深链兜底：认证就绪后再读 initial URL。
 * NavigationContainer 的 linking 初始化早于 RootNavigator 认证门，未登录树里没有
 * Wallet/Edu 等目标屏时会把 URL 解析丢成首页；这里在容器 ready 后按同一份 linking 配置
 * 再解析一次，并用 reset 落到目标路由。
 */
let pendingInitialDeepLinkState: Parameters<typeof navigationRef.reset>[0] | null = null

function initialDeepLinkPath(url: string): string | null {
  for (const prefix of linking.prefixes ?? []) {
    if (!url.startsWith(prefix)) continue
    const path = url.slice(prefix.length)
    if (!path || path === '/') return null
    return path.startsWith('/') ? path : `/${path}`
  }
  return null
}

function buildDeepLinkState(url: string): Parameters<typeof navigationRef.reset>[0] | null {
  const path = initialDeepLinkPath(url)
  if (!path) return null
  const state = getStateFromPath(path, linking.config)
  if (!state) return null
  return {
    index: state.index ?? 0,
    routes: state.routes.map((route) => ({
      name: route.name,
      params: route.params,
      state: route.state,
    })),
  } as Parameters<typeof navigationRef.reset>[0]
}

/**
 * 落一条深链到目标路由。冷启(initial URL)与热链(url 事件)共用同一份逻辑。
 *
 * 2026-11-30 实测:release 包上 ihui://live 冷启四次都停在首页,intent 确实带着
 * dat=ihui://live 到了 MainActivity(dumpsys 核过),而 getStateFromPath('/live')
 * 在 Node 里直接跑就是 ["Live"] —— 所以是落屏时机问题,不是解析问题。
 */
function applyDeepLinkUrl(url: string | null | undefined): boolean {
  if (!url) return false
  // 跨设备接力:ihui://chat/handoff?token=xxx 不是路由,先兑换再直接进会话
  const handoffToken = parseChatHandoffToken(url)
  if (handoffToken) {
    void consumeChatHandoffToken(handoffToken)
    return true
  }
  const targetState = buildDeepLinkState(url)
  if (!targetState) return false
  const target = targetState.routes[targetState.index ?? 0]?.name
  // 未登录：导航树里只有 Login 等少数屏，目标屏尚未注册，当场 reset 落不进去 ⇒ 先存下，登录后再补落。
  if (!rnAuthStore.getState().token) {
    deferDeepLinkForAuth(url)
    // 清掉本轮启动参数登记：登录后补落走 recordRuntimeDeepLinkUrl 那条热链，别让旧参数留着被后续正常进屏误领。
    armInitialDeepLink(null)
    console.warn('[deeplink] deferred until login', url)
    return true
  }
  // 诊断留痕:release 包里 console.warn 不会被剥,adb logcat -s ReactNativeJS 可取
  console.warn(
    '[deeplink] apply',
    url,
    '->',
    target,
    JSON.stringify(targetState.routes[targetState.index ?? 0]?.params ?? null),
  )
  const commit = () => {
    // 2026-12-16 真机复现：热链时栈里仍在挂载的旧目标屏（被别的屏盖住的实例）也会收到
    // 同一个 url 事件并把 runtimeDeepLinkHit 清掉；若只在事件入口记一次，300ms 后
    // navigationRef.reset 新建的目标屏就补读不到子段（admin/theme/edit/3 掉成「未适配: 3」）。
    // 所以在真正 reset 之前按同一 URL 重新记一笔，让随后挂载的新屏认领。
    recordRuntimeDeepLinkUrl(url)
    navigationRef.reset(targetState)
    // 复核一次:首屏导航与登录后 navigate('Main') 可能在 reset 之后又抢一次,
    // 若 400ms 后当前路由还不是目标屏,再落一次(只复一次,避免死循环)
    setTimeout(() => {
      if (navigationRef.getCurrentRoute()?.name !== target) {
        console.warn('[deeplink] reapply', target, 'was', navigationRef.getCurrentRoute()?.name)
        recordRuntimeDeepLinkUrl(url)
        navigationRef.reset(targetState)
      }
    }, 400)
  }
  if (navigationRef.isReady()) {
    // 延后一拍再 reset:RootNavigator 首屏导航与登录后 navigate('Main') 都在
    // 同一批 effect 里排队,抢在它们前面 reset 会被覆盖回首页
    InteractionManager.runAfterInteractions(() => setTimeout(commit, 300))
  } else {
    pendingInitialDeepLinkState = targetState
  }
  return true
}

function ThemedNavigation({ onNavReady }: { onNavReady: () => void }) {
  const { resolvedTheme } = useTheme()
  const { ready, token } = useAuth()
  /**
   * 导航容器是否交出第一帧(2026-12-11 真机实测补)。
   * ready 一翻 true 就整棵换成 NavigationContainer,但容器内部首帧要等 RootNavigator
   * 的屏树挂完 —— 真机录屏里这段约 0.6s 只有 surface.bg 的灰底。启动屏由 AppInner
   * 以全屏覆盖层压在最上层,直到 onNavReady(导航 state 就绪)才撤,撤的时候下面已经是真界面。
   */
  const initialDeepLinkHandled = useRef(false)
  // 共享屏「问 AI」出口(2026-12-08):提示词先落待发槽,再跳 Chat 屏;
  // ChatScreen 挂载时 takePendingAskPrompt() 消费一次并预填输入框(不自动发送)。
  useEffect(() => {
    return registerAiAskOpener((prompt) => {
      setPendingAskPrompt(prompt)
      navigateTo('Chat')
      return true
    })
  }, [])
  useEffect(() => {
    if (!ready || initialDeepLinkHandled.current) return
    initialDeepLinkHandled.current = true
    void Linking.getInitialURL()
      .then((url) => {
        console.warn('[deeplink] initialURL =', String(url))
        // 本轮启动参数登记给目标屏认领（Activity 被新 VIEW intent 重建时根组件会重跑这里，
        // 旧 boolean 已认领标记会把新链接挡掉 ⇒ 真机出现「未适配: 3」，见 deep-link-path.ts）。
        armInitialDeepLink(url)
        applyDeepLinkUrl(url)
      })
      .catch(() => {
        /* 读不到 initial URL 不影响普通启动 */
      })
  }, [ready])
  // 未登录时点开的深链:登录成功(令牌无→有)后补落目标屏(见 applyDeepLinkUrl 里的 defer)。
  // 先等 RootNavigator 的 reset-to-main 与导航树切换落地(~350ms),再走 applyDeepLinkUrl 同一套时序;
  // 同时把 URL 重记一次热链,让 300ms 后才挂载的目标屏还能拿到子段(如 publish/koubo)。
  useEffect(() => {
    if (!token) return
    const url = takeDeferredDeepLink()
    if (!url) return
    console.warn('[deeplink] resume after login', url)
    recordRuntimeDeepLinkUrl(url)
    InteractionManager.runAfterInteractions(() => setTimeout(() => applyDeepLinkUrl(url), 350))
  }, [token])
  // 热链:app 已在运行或从后台切回时,点 ihui:// 分享链接过去没有任何监听者,
  // 链接一律停在当前页(此前 App.tsx 只有 getInitialURL,没有 url 事件监听)。
  useEffect(() => {
    const sub = Linking.addEventListener('url', (event) => {
      recordRuntimeDeepLinkUrl(event.url)
      applyDeepLinkUrl(event.url)
    })
    return () => sub.remove()
  }, [])
  // 内部构建专用:令牌直登(2026-12-16 立,李总拍板方案 B)。
  // 正式包不设 EXPO_PUBLIC_INTERNAL_AUTH ⇒ Metro 把它内联成 undefined,此处条件恒假、深链不可触发;
  // 只有 `build-mobile-rn-release.ps1 -InternalAuth` 出来的包才注册这条通道。
  // 令牌必须由服务端签发(mint_e2e_token.mjs),App 不接受任意提权,因此它与普通登录等价。
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_INTERNAL_AUTH !== '1') return
    const consume = (url: string | null | undefined) => {
      if (!url || !url.includes('internal-login')) return
      const hit = /[?&]token=([^&]+)/.exec(url)
      const raw = hit?.[1]
      if (!raw) return
      void setInternalAuthToken(decodeURIComponent(raw)).catch(() => {
        /* 注入失败不打断启动,深链再发一次即可 */
      })
    }
    void Linking.getInitialURL()
      .then(consume)
      .catch(() => {
        /* 读不到 initial URL 不阻断启动 */
      })
    const sub = Linking.addEventListener('url', (event) => consume(event.url))
    return () => sub.remove()
  }, [])
  // 退后台即结算当前屏停留:visit-tracker 的 page_time 原本只在换屏时结算,
  // 用户直接退后台/杀 app 时最后一屏的停留永远丢(2026-10-27 收口)。
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') settleScreenTime()
    })
    return () => sub.remove()
  }, [])
  // 同窗口弹层(2026-12-14):弹层挂在根绝对层里时,安卓物理返回必须关栈顶那一层,
  // 而不是把弹层底下的页面 pop 掉。栈空时不拦,返回键照旧退页。
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sameWindowModalCount() === 0) return false
      closeTopSameWindowModal()
      return true
    })
    return () => sub.remove()
  }, [])
  // 抽屉右侧模糊层已摘除(2026-12-08),全局抽屉取样源一并撤掉:少一层原生取样视图,
  // 导航树不再为它让路。
  return (
    <View style={APP_ROOT_STYLE}>
      {ready ? (
        <NavigationContainer
          ref={navigationRef}
          linking={linking}
          theme={resolvedTheme === 'dark' ? DarkTheme : DefaultTheme}
          onReady={() => {
            onNavReady()
            reportScreenView(navigationRef.getCurrentRoute()?.name)
            flushPendingPushNavigation()
            if (pendingInitialDeepLinkState) {
              const pending = pendingInitialDeepLinkState
              pendingInitialDeepLinkState = null
              // 与 applyDeepLinkUrl 同一条时序:等首屏导航落地再 reset,否则被覆盖
              InteractionManager.runAfterInteractions(() => {
                navigationRef.reset(pending)
              })
            }
          }}
          onStateChange={() => reportScreenView(navigationRef.getCurrentRoute()?.name)}
        >
          <RootNavigator />
        </NavigationContainer>
      ) : null}
    </View>
  )
}

/**
 * 推送注册挂钩:登录后按 token 变化预建 Android 通知渠道、取设备 token 并注册到后端。
 * 未登录(token 为 null)直接返回 —— 不弹权限、不发请求;web 平台由 use-push 内的
 * Device.isDevice 自然短路,这里不写平台分支。register 幂等,token 不变不重复触发。
 */
function PushRegistrar(): null {
  const { token } = useAuth()
  const { register } = usePush()
  useEffect(() => {
    if (!token) return
    void register()
  }, [token, register])
  return null
}

/**
 * 系统通知点击桥（2026-11-29）：冷启动/热启动都先登记 listener，再读"上一次点击"。
 * 冷启动时 NavigationContainer 尚未 ready，handlePushNotificationResponse 会把目标挂起，
 * ThemedNavigation 的 onReady 再 flush —— 否则用户点通知只会看到首页。
 */
function PushClickBridge(): null {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      handlePushNotificationResponse(response)
    })
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return
        handlePushNotificationResponse(response)
        void Notifications.clearLastNotificationResponseAsync?.()
      })
      .catch(() => {
        /* 旧原生模块/无通知权限时静默：不影响 App 启动 */
      })

    // FCM 后台通知由系统直接落窗，点击 Intent 的 extras 不会进入 Expo response；
    // 原生 PushClickModule 在 MainActivity 截获后暂存，这里冷启动与回前台时取走。
    // 测试环境的 react-native 精简 mock 不含 NativeModules，读取会抛"未定义导出"；
    // 生产原生包才有该桥，缺桥时静默跳过，不影响 Expo response 链路。
    let native:
      | {
          getLastPushData?: () => Promise<string | null>
          clear?: () => void
        }
      | undefined
    try {
      native = NativeModules?.PushClickModule as typeof native
    } catch {
      native = undefined
    }
    const readNative = () => {
      if (!native?.getLastPushData) return
      native
        .getLastPushData()
        .then((raw) => {
          if (!raw) return
          native.clear?.()
          try {
            handlePushData(JSON.parse(raw) as Record<string, unknown>)
          } catch {
            /* 非 JSON 暂存直接忽略 */
          }
        })
        .catch(() => {
          /* 原生桥不可用时不影响正常通知链路 */
        })
    }
    readNative()
    const timer = setInterval(readNative, 800)
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') readNative()
    })

    return () => {
      sub.remove()
      clearInterval(timer)
      appStateSub.remove()
    }
  }, [])
  return null
}

function AppInner({
  privacyResolved,
  onAppReady,
  topInsetBackground,
}: {
  privacyResolved: boolean
  onAppReady: () => void
  topInsetBackground: string
}) {
  // G-1113920:横幅按**档位**说话(offline / slow / unconfirmed / none),不再接一个布尔。
  // 旧写法 `isOnline={isOnline}` 把"探测目标不可达""慢网""真断网"三种结论渲染成同一句红色
  // 「网络已断开」,而真机同屏的 ping 与 dumpsys 证明设备有网。档位判据在共享层那一份。
  const { banner, reason } = useNetwork()
  const { ready } = useAuth()
  const [navReady, setNavReady] = useState(false)
  /**
   * 启动屏收口(2026-12-12 模拟器终验重构):
   * 认证、导航首帧、隐私判定三道门都在这里合成一个「App 已就绪」信号,交给最外层
   * App 的单一启动覆盖层。此前覆盖层挂在 AppInner、而字体门又在 App 里先返回
   * 另一份 LaunchScreen —— 两份组件在 800ms 交界处换树,第二份的渐变还没画出来,
   * 就露出根 View 的纸白底(录屏 v_032-v_034 三帧空白)。现在启动屏从原生开屏
   * 撤下到隐私弹窗出现始终是**同一个实例**,中间没有换树,也没有第二份可闪。
   */
  const appReadyReported = useRef(false)
  useEffect(() => {
    if (appReadyReported.current || !ready || !navReady || !privacyResolved) return
    appReadyReported.current = true
    onAppReady()
  }, [ready, navReady, privacyResolved, onAppReady])
  return (
    /**
     * 顶部安全区在**这一处单点**注入:RN 0.86 + Expo 强制 edge-to-edge,而全端 180 个共享屏
     * 自绘的"返回"页头没有一个处理 inset,页头与系统时钟/电量叠字(真机实测页头 y0=24..78)。
     * 逐屏补是 180 处改动,这里包一层是一次性收口。因此原先自带顶距的几处必须同时摘掉,否则双份:
     * components/NavBar、screens/PostCreateScreen、screens/WebViewScreen、
     * packages/app 的 search/SearchScreen;DevErrorToast 是 absolute 子元素,相对本容器
     * padding 盒定位,故其 top 也同步去掉状态栏高度。
     * 不经过这里的:Drawer / SideMenu / BottomPops / HandPlatePops / PrivacyPolicyModal ——
     * 它们走 RN <Modal>,渲染在本树之外的原生窗口,各自的 insets.top 必须保留。
     *
     * 2026-12-18(李总真机实拍「顶部状态栏单独有一块背景色,跟下面不符」):SafeAreaView
     * 自身必须铺 topInsetBackground(由 AppContent 传入的 rootBackground)。此前它是透明的,
     * 状态栏 inset 带透出根 View 上的 InkBackdrop 底纹(水墨亮档量得 #E4DDD2,页底 #F6F2E7),
     * 形成一条独立色带;铺同色后状态栏带与页底同档,沉浸播放器仍随 rootBackground 取纯黑。
     */
    <>
      <SafeAreaView
        edges={['top']}
        testID="app-top-inset"
        style={{ flex: 1, backgroundColor: topInsetBackground }}
      >
        <PushClickBridge />
        <PushRegistrar />
        <ThemedNavigation onNavReady={() => setNavReady(true)} />
        <DevErrorToast />
        {/* OTA 更新提示(对齐 web PWAUpdatePrompt):expo-updates 静默下载就绪后弹出,
            [更新]=reloadAsync 立即生效;自身判 __DEV__/web 返回 null */}
        <UpdatePrompt />
      </SafeAreaView>
      {/* 网络档位浮层(2026-12-06):从页面流内的"一行"改成顶部覆盖层 —— absolute + 滑下淡入,
          不占高度、不再把下面的导航容器整体下推。刻意挂在 SafeAreaView **之外**,与 HostToastLayer
          的 FloatBox 同一坐标系(同为 top 80),两者从同一个位置滑下;留在 SafeAreaView 内会多算
          一个状态栏 inset,位置对不上。absolute 元素也不参与本层布局。 */}
      <OfflineBanner banner={banner} reason={reason} />
      {/* 同窗口弹层宿主(2026-12-20):必须与 GlobalFloatBox 同级挂载、靠 zIndex 1001 压过它;
          留在 SafeAreaView 内时 zIndex 跳不出父级堆叠,ShareSheet 会被右下浮窗箭头压住。 */}
      <SameWindowModalHost />
    </>
  )
}

/**
 * 将 OAuth deep link 换取的 JWT 写入 rnAuthStore(与 AuthContext 登录成功写 store 同一语义)。
 *
 * App.tsx 位于 AuthProvider 之外,无法用 useAuth(),但 rnAuthStore 是 zustand 实例,
 * 可直接 import 调用,跨组件树更新认证态(AuthContext 订阅同一 store,会自动重渲染)。
 */
async function applyOAuthResult(result: OAuthRedirectResult): Promise<void> {
  if (!result.success || !result.data) return
  const { accessToken, refreshToken, user }: LoginResult = result.data
  await rnAuthStore.getState().setAuth({ token: accessToken, refreshToken, user })
}

function AppContent({
  onAppReady,
  privacyGateOpen,
  privacyResolved,
  privacyAccepted,
  privacyVisible,
  onPrivacyAgree,
}: {
  onAppReady: () => void
  privacyGateOpen: boolean
  privacyResolved: boolean
  privacyAccepted: boolean
  privacyVisible: boolean
  onPrivacyAgree: () => void
}) {
  const { resolvedTheme, skin } = useTheme()

  // 初始化微信 SDK + OAuth deep link 监听(ihui://oauth/callback?platform=xxx&code=xxx&state=xxx)
  // 2026-12-11 定案后网页授权 SSO 链路已整体摘除,这里只剩原生第三方 OAuth 回跳。
  // 2026-12-28 隐私合规收口:必须等用户同意隐私政策后才注册微信 SDK / 监听 OAuth,
  // 未同意前不初始化任何第三方 SDK、不发任何网络请求。
  useEffect(() => {
    if (!privacyAccepted) return
    let unsubOAuth: (() => void) | null = null
    void registerWechat()

    // 冷启动时检查 OAuth deep link + 运行时监听
    void (async () => {
      const initial = await getInitialOAuthDeepLink()
      if (initial) await applyOAuthResult(initial)

      unsubOAuth = subscribeOAuthDeepLink(async (result) => {
        await applyOAuthResult(result)
      })
    })()

    return () => {
      if (unsubOAuth) unsubOAuth()
    }
  }, [privacyAccepted])

  // 浮窗跳转:目标页(赚米→推广/客服/反馈)需登录,未登录先引导到登录页
  const goFloat = (name: 'Promote' | 'CustomerService' | 'Feedback'): void => {
    if (rnAuthStore.getState().token) {
      navigateTo(name)
    } else {
      navigateTo('Login')
    }
  }

  // ===== O57(2026-09-24):根背景按聚焦路由取;L4006(2026-10-02):再叠一条「全屏播放器窗口在位」 =====
  // 全屏沉浸屏(VideoPlayer)的底色铺不进状态栏带 —— 那条带由本组件根 View 的
  // backgroundColor 绘制,屏幕内容在屏幕顶边被裁剪(真机量得带内 y=8..60 浅灰),
  // 端内任何写法都够不到。修法在单点:聚焦路由为 VideoPlayer **或**播放器全屏窗口正盖着本窗口
  // 时取 tokens.gray.black(与共享层 packages/app video-player 容器同源同值,不新增第二个色源),
  // 其余仍 surface.bg。
  // 第二条为什么必须有(2026-10-02 定位):react-native-video 在 Android 上的全屏不是本树的布局
  // 变化,而是 `Dialog(context, Theme_Black_NoTitleBar)` 这个**另一个窗口**(见
  // node_modules/react-native-video/android/src/main/java/com/brentvatne/exoplayer/FullScreenPlayerView.kt:27)
  // —— 该主题不覆盖状态栏带,带位仍由下面这枚根 View 绘制。于是同一只播放器从**别的路由**发起全屏时
  // (今天已知一站是 ProfileScreen 的 VideoPlayerModal,它挂 src/components/VideoPlayer.tsx 而不在
  // VideoPlayer 路由上)仍露浅灰带。路由名不是这件事的因,「有全屏播放器窗口正盖着本窗口」才是,
  // 所以第二个条件取 src/lib/video-immersive.ts 那份布尔(它只传布尔,不取色、不碰顶距)。
  // SafeAreaView edges=['top'] 单点注入不变(守门 97):这里只换底色,不碰顶距。
  const [focusedRoute, setFocusedRoute] = useState<string | null>(null)
  // 2026-12-09：沉浸 WebView（远程控制这类整屏画面）在位时，根级浮窗（赚米/客服/反馈）
  // 会盖在画面黑边/画面上，必须整块不渲染。判据取路由参数 immersive，回退即恢复。
  const [immersiveWebview, setImmersiveWebview] = useState(false)
  useEffect(() => {
    const sync = (): void => {
      const route = navigationRef.isReady() ? navigationRef.getCurrentRoute() : null
      setFocusedRoute(route?.name ?? null)
      setImmersiveWebview(
        route?.name === 'RemoteControl' &&
          (route.params as { immersive?: boolean } | undefined)?.immersive === true,
      )
    }
    sync()
    const unsubReady = navigationRef.addListener('ready', sync)
    const unsubState = navigationRef.addListener('state', sync)
    return () => {
      unsubReady()
      unsubState()
    }
  }, [])
  // 初始值现读一次:全屏可以在本组件挂载之前就已呈现(冷启动直达播放器的在飞窗口),
  // 只等订阅回调会让首帧带色停在浅色。
  const [videoImmersive, setVideoImmersive] = useState(isVideoImmersive)
  useEffect(() => subscribeVideoImmersive(setVideoImmersive), [])
  // Login 页共享屏 page 底已统一到 surface.bg(2026-12-16 现读,与全站 shell 同档);
  // 带色表里只允许 surface.bg 一档,历史「页面底取 surface.card」已过期。
  // 其余根底色与页底同档的路由同批收进 ROUTE_ROOT_BG(2026-10-07 立,2026-12-16 全部收回 surface.bg)。
  const routeBgEntry = focusedRoute ? ROUTE_ROOT_BG[focusedRoute] : undefined
  const rootBackground =
    videoImmersive || focusedRoute === 'VideoPlayer'
      ? tokens.gray.black
      : routeBgEntry
        ? routeBgEntry(tokens, resolvedTheme === 'dark')
        : tokens.surface.bg

  return (
    // backgroundColor 兜底:悬浮 TabBar 留边/根节点透明的屏(ProfileScreen 等 Fragment 根)
    // 会露出原生窗口黑底(#000000 splash)。主 tab 页均为静态浅色 token 渲染,
    // 故取浅色 surface.bg 与页面底色一致;沉浸屏(VideoPlayer)例外见上方 O57 注释;
    // 暗色主题全量落地时再随主题切换。
    // 2026-12-18:皮肤(水墨山河)激活时把同一张皮肤色板写进 NativeWind CSS 变量(vars),
    // 让 className 取色通道(Tailwind bg-background/bg-card/bg-muted/text-foreground/border-line-container)
    // 与 JS token 通道拿到同一组颜色 —— 此前 className 屏在皮肤下仍是基准灰白,页底/卡片两色打架。
    <View
      testID="app-root"
      className={resolvedTheme === 'dark' ? 'dark' : ''}
      style={[
        { flex: 1, backgroundColor: rootBackground },
        skin ? vars(rnSkinCssVars(resolvedTheme === 'dark' ? 'dark' : 'light', skin)) : null,
      ]}
    >
      {privacyAccepted ? (
        <ModalOverlayHostContext.Provider value={HostToastLayer}>
          {/* 水墨山河装饰层(2026-12-01):垫在根底色之上、全部页面之下。
            只在该皮肤生效时挂载,其它主题不渲染(零成本);pointerEvents="none",不吃点击。 */}
          <InkBackdrop active={skin === 'ink'} dark={resolvedTheme === 'dark'} />
          <SafeAreaProvider>
            <AuthProvider>
              <NetworkProvider>
                <AppInner
                  privacyResolved={privacyResolved}
                  onAppReady={onAppReady}
                  topInsetBackground={rootBackground}
                />
                {/* 每日签到自动弹窗（移动端）：登录用户每天首次进入且当天未签到时弹出一次；
                    与首启隐私弹窗/启动屏互斥，避免原生 Modal 叠层抢焦点。 */}
                <DailyCheckInPrompt hidden={!privacyGateOpen || privacyVisible} />
              </NetworkProvider>
            </AuthProvider>
            {/* 全局确认弹层宿主:承载 appAlert(替代原生 Alert.alert)。RN Modal 恒渲染在最顶层,
                树内位置不影响视觉层级;放在 Provider 子树内是硬要求 —— AppConfirmHost 调
                useI18n 取默认确认按钮文案,挂在子树外会直接抛 useI18n 上下文错误。 */}
            <AppConfirmHost />
            {/* 运行时平台付费模型确认与模型选择弹窗(对齐 Web PaidConsentDialog):AI 请求命中付费硬闸时弹出。 */}
            <PaidConsentModal />
            {/* 全局浮窗:赚米/客服/反馈,覆盖在 RootNavigator 之上(右下角悬浮)。
                对齐历史 Uniapp FloatBox.vue:靠右竖条 + 左滑展开,非箭头按钮显隐。
                未登录时这三个功能页不在导航器里(token 条件分支),先引导到登录页。
                2026-10-25 修启动即崩:i18n 扫尾批给它加了 useI18n(accessibilityLabel 取译文),
                却仍挂在本 Provider 之外 ⇒ release 包一启动即抛 useI18n 上下文错误
                (AppConfirmHost 同型问题的第二次发生,真机 boot 崩溃栈实证)。
                2026-12-10 再收一处:会话页(Route 'Master')不挂 —— 收起态竖条正好压住
                聊天输入行的发送键(横屏 1640 实测),判据单源 src/lib/float-box-visibility.ts。 */}
            {immersiveWebview || shouldHideGlobalFloatBox(focusedRoute) ? null : (
              <GlobalFloatBox
                onPromote={() => goFloat('Promote')}
                onConsult={() => goFloat('CustomerService')}
                onFeedback={() => goFloat('Feedback')}
              />
            )}
            <HostToastLayer />
            <ShareHost />
          </SafeAreaProvider>
        </ModalOverlayHostContext.Provider>
      ) : (
        /* 2026-12-28 隐私合规收口:同意隐私政策前只渲染纯背景 + 隐私弹窗,
           不挂 AuthProvider/NetworkProvider/RootNavigator,不发网络探针、不初始化微信 SDK、不注册推送。 */
        <InkBackdrop active={skin === 'ink'} dark={resolvedTheme === 'dark'} />
      )}
      {/* 首启隐私政策弹窗(RN Modal 恒在最顶层):未同意不可继续使用(对齐历史 App.vue privacy-modal);
          同样吃 useI18n,必须留在 Provider 子树内(与 GlobalFloatBox 同批修)。
          启动屏未到淡出时机时先不挂(2026-12-12 模拟器终验):RN Modal 是独立原生窗口,
          会盖在品牌屏上面;若等覆盖层卸载再挂,淡出 280ms 会先露出下面的登录页再弹窗
          (录屏 v_036 双曝光帧)。privacyGateOpen 在品牌屏开始淡出的同一刻翻 true,
          弹窗先盖上来,底下只透出正在淡出的品牌屏。 */}
      <PrivacyPolicyModal
        visible={privacyVisible && privacyGateOpen}
        onAgree={onPrivacyAgree}
      />
      {/* 状态栏图标明暗必须跟 App 已解析的主题走,不能用 auto:
        auto 依赖 RN useColorScheme 的异步回填,浅色档首帧会先按深色给白图标,
        在纸白启动屏上闪一下白字(模拟器 1.31.8 实测 c04 帧)。 */}
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
    </View>
  )
}

/**
 * 字体门超时(ms):只是把"仍在等"切换成"显式失败页",绝不按系统字体继续开屏。
 *
 * 为什么需要上限:字体资产异常/远端不可达时不能永远停在无反馈等待;原实现超时后
 * 以系统字体挂载业务树,会让整个 App 变成系统字体并可能在字体稍后加载成功时整页换字。
 * 现在失败/超时都停在 FontLoadFailureScreen(重试会重载应用重新走字体加载),
 * 业务界面只允许在项目 HarmonyOS Sans SC 四档字重全部就绪后挂载。
 */
const FONT_GATE_TIMEOUT_MS = 6000

/** 导航容器与启动屏覆盖层的容器样式(只在 ThemedNavigation 用) */
const APP_ROOT_STYLE = { flex: 1 } as const
const LAUNCH_OVERLAY_STYLE = {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
} as const

/**
 * 启动屏最短展示时长(ms,2026-12-12 模拟器终验改为从挂载起算)。
 *
 * 为什么需要:release 包里字体是内嵌资产,加载常在首帧前后就完成,认证门也在
 * ~100ms 内 ready —— 三道门全过得太快,LaunchScreen 只画出一帧背景就被导航树顶掉,
 * 真机上等于看不见(录屏 10fps 只捕到一帧无 logo 的极光底)。品牌开屏要有存在感。
 *
 * 为什么是 2200ms 且从挂载起算:冷启动 JS 初始化本身就要 1s 左右,若从字体门通过
 * 起算,模拟器上品牌屏只剩零点几秒(2026-12-12 实测 1.4s 抓帧还是空白、1.7s 已经
 * 进隐私弹窗)。启动屏不依赖内嵌字体,从挂载起给足 2200ms,保证 logo 真正被看到。
 */
const MIN_LAUNCH_HOLD_MS = 2200

/**
 * 字体门(2026-10-28 定,2026-12-11 启动屏重构):
 * 字体没就绪时**不能 return null** —— 原生启动图撤下后 RN 根视图是空的,只剩 AppTheme 的
 * DayNight 窗口底(深色机型一块暗灰),真机读作"灰屏卡死"。现在这道门渲染与其余两道启动门
 * 同一个 <LaunchScreen />(品牌飘带 + 极光 + 扫光条),任何等待都有可见反馈,且三处形状一致。
 */
export default function App() {
  // 加载 HarmonyOS Sans SC 四档完整字重(Light/Regular/Medium/Bold);未就绪显示启动屏，字号/字重由原生字体族精确匹配
  /* eslint-disable @typescript-eslint/no-require-imports */
  const fontLight = require('./assets/fonts/HarmonyOS_Sans_SC_Light.ttf')
  const fontRegular = require('./assets/fonts/HarmonyOS_Sans_SC.ttf')
  const fontMedium = require('./assets/fonts/HarmonyOS_Sans_SC_Medium.ttf')
  const fontBold = require('./assets/fonts/HarmonyOS_Sans_SC_Bold.ttf')
  /* eslint-enable @typescript-eslint/no-require-imports */
  const [fontsLoaded, fontError] = useFonts({
    HarmonyOS_Sans_SC: fontRegular,
    HarmonyOS_Sans_SC_Light: fontLight,
    HarmonyOS_Sans_SC_Medium: fontMedium,
    HarmonyOS_Sans_SC_Bold: fontBold,
  })
  // 启动屏地板:从**挂载**起至少展示 MIN_LAUNCH_HOLD_MS —— 冷启动 JS 初始化约 1s,
  // 若从字体门通过起算,品牌屏会被初始化吃掉,实拍只剩一闪而过。
  /**
   * 切主题重启不是冷启动(2026-12-13):那一次重启只为让 86 个 StyleSheet 重新取色,
   * 用户已经在用 App,再硬等 2.2s 品牌开屏等于"点了主题 = App 重启了一次"。
   * 标记读即消费(consumeThemeRelaunchMark 内部删除),只影响这一次重启。
   */
  const [themeRelaunch] = useState(() => Platform.OS !== 'web' && consumeThemeRelaunchMark())
  const [launchHold, setLaunchHold] = useState(() => Platform.OS !== 'web' && !themeRelaunch)
  const [fontGateExpired, setFontGateExpired] = useState(false)
  useEffect(() => {
    if (Platform.OS === 'web' || fontsLoaded || fontError) return
    const timer = setTimeout(() => setFontGateExpired(true), FONT_GATE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [fontsLoaded, fontError])
  useEffect(() => {
    // 失败必须喊出来(§0.3 不静默降级):release 包里这行是唯一的现场线索;
    // 但只停在显式失败页等待重试，绝不把业务界面按系统字体放出来。
    if (fontError) console.warn('[boot] 项目字体加载失败,保持字体失败页等待重试:', fontError)
  }, [fontError])
  const handleFontRetry = useCallback(() => {
    setFontGateExpired(false)
    void (async () => {
      try {
        const Updates = await import('expo-updates')
        if (typeof Updates.reloadAsync === 'function') {
          await Updates.reloadAsync()
          return
        }
      } catch {
        // 非 Updates 运行环境（Expo Go / Web 预览）退回 RN 原生重载
      }
      try {
        const { DevSettings } = await import('react-native')
        DevSettings?.reload?.()
      } catch {
        // 无重载入口时保持失败页，等待下一次冷启动重试
      }
    })()
  }, [])
  // ===== 首启隐私政策弹窗(对齐历史 App.vue onLaunch) =====
  // AsyncStorage 未记录已同意 → 强制展示(小米平台要求:不可绕过,同意后才能继续使用);
  // 同意后才挂载 AuthProvider/NetworkProvider/RootNavigator 并持久化记录。
  // 2026-12-28 隐私合规收口:未同意前绝不发起网络探针、初始化第三方 SDK 或注册推送。
  const [privacyResolved, setPrivacyResolved] = useState(false)
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [privacyVisible, setPrivacyVisible] = useState(false)
  // 2026-12-29 原生三方 SDK 同意门:Android 上同意隐私政策后才显式激活 Firebase/MLKit/HMS/AGConnect;
  // 激活完成前不揭启动屏、不挂业务树,避免 SDK 初始化与首屏请求在同意前发生。
  const [nativeSdkReady, setNativeSdkReady] = useState(Platform.OS !== 'android')
  useEffect(() => {
    if (!privacyAccepted || Platform.OS !== 'android' || nativeSdkReady) return
    let cancelled = false
    void activateThirdPartySdksAfterConsent().then(() => {
      if (!cancelled) setNativeSdkReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [privacyAccepted, nativeSdkReady])
  useEffect(() => {
    void (async () => {
      try {
        const accepted = await AsyncStorage.getItem(PRIVACY_POLICY_STORAGE_KEY)
        if (accepted === 'true') setPrivacyAccepted(true)
        else setPrivacyVisible(true)
      } catch {
        // 存储读取异常时按未同意处理,保证合规弹窗必达
        setPrivacyVisible(true)
      } finally {
        setPrivacyResolved(true)
      }
    })()
  }, [])
  const handlePrivacyAgree = useCallback(() => {
    setPrivacyVisible(false)
    setPrivacyAccepted(true)
    void AsyncStorage.setItem(PRIVACY_POLICY_STORAGE_KEY, 'true')
  }, [])
  /**
   * 字体门(2026-10-28 定,2026-12-11 启动屏重构,2026-12-12 单实例收口):
   * 字体没就绪时**不能只渲染空 View** —— 原生启动图撤下后 RN 根视图是空的,只剩
   * AppTheme 的 DayNight 窗口底(深色机型一块暗灰),真机读作"灰屏卡死"。
   *
   * 现在启动屏不再随字体门换树:它作为最外层唯一实例一直盖在 AppContent 之上,
   * 等字体、认证、导航首帧、隐私判定全部就绪后再淡出。这样原生开屏 → 品牌屏 →
   * 隐私弹窗/主界面之间没有第二份 LaunchScreen 的绘制空窗(模拟器旧实现录到
   * 3 帧纸白空白,根因就是两份组件在 800ms 交界处换树)。
   *
   * Web 预览仍跳过整道门:react-native-web 下 require(ttf) 返回资产 id 而非 URL,
   * expo-font 永远不 resolve,不能因此把 Web 卡在启动屏(:8806 白屏根因)。
   */
  const fontReady = fontsLoaded || Platform.OS === 'web'
  const fontLoadFailed = !fontReady && (Boolean(fontError) || fontGateExpired)
  /**
   * 地板从**挂载**起算:冷启动 JS 初始化本身就要 1s 左右,若从字体门通过起算,
   * 模拟器上品牌屏只剩零点几秒(1.4s 抓帧还是空白、1.7s 已经进隐私弹窗)。
   * 启动屏不依赖内嵌字体,从挂载起给足 2200ms,保证 logo 真正被看到。
   */
  useEffect(() => {
    if (Platform.OS === 'web') {
      setLaunchHold(false)
      return
    }
    if (!launchHold) return
    const timer = setTimeout(() => setLaunchHold(false), MIN_LAUNCH_HOLD_MS)
    return () => clearTimeout(timer)
  }, [launchHold])
  const [appReady, setAppReady] = useState(false)
  const [launchVisible, setLaunchVisible] = useState(Platform.OS !== 'web')
  const launchOpacity = useRef(new Animated.Value(1)).current
  const launchGatePassed =
    !launchHold && fontReady && (privacyAccepted ? appReady && nativeSdkReady : privacyResolved)
  useEffect(() => {
    if (!launchGatePassed || !launchVisible) return
    const anim = Animated.timing(launchOpacity, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    })
    anim.start(({ finished }) => {
      if (finished) setLaunchVisible(false)
    })
    return () => anim.stop()
  }, [launchGatePassed, launchVisible, launchOpacity])

  return (
    <I18nProvider initialLocale={detectDeviceLocale()}>
      <ThemeProvider>
        {/* 单实例启动屏:AppContent 在它下面提前挂载(字体门通过后),认证/导航/隐私
            读取都在品牌屏背后完成;四道门齐了才淡出,不存在两份启动屏交界的空窗。 */}
        <View style={{ flex: 1 }}>
          <View style={{ flex: 1 }}>
            {fontReady ? (
              <LaunchRevealContext.Provider value={!launchVisible}>
                <AppContent
                  onAppReady={() => setAppReady(true)}
                  privacyGateOpen={launchGatePassed || !launchVisible}
                  privacyResolved={privacyResolved}
                  privacyAccepted={privacyAccepted && nativeSdkReady}
                  privacyVisible={privacyVisible}
                  onPrivacyAgree={handlePrivacyAgree}
                />
              </LaunchRevealContext.Provider>
            ) : null}
          </View>
          {launchVisible ? (
            <Animated.View
              style={[LAUNCH_OVERLAY_STYLE, { opacity: launchOpacity }]}
              pointerEvents="none"
            >
              <LaunchScreen fullBleed />
            </Animated.View>
          ) : null}
          {fontLoadFailed ? <FontLoadFailureScreen onRetry={handleFontRetry} /> : null}
        </View>
      </ThemeProvider>
    </I18nProvider>
  )
}

// 显式注册 main 组件（Expo CLI 的 .expo/.virtual-metro-entry 虚拟入口在当前
// pnpm isolated monorepo 环境下未正确注入 registerRootComponent 调用，
// 导致 RN 运行时报 "main" has not been registered。这里手动注册兜底。）
AppRegistry.registerComponent('main', () => App)

// Web 平台需要显式调用 runApplication 挂载到 DOM（原生平台由原生代码自动调用，
// index.js 注释已说明；web 平台无原生代码，react-native-web 不会自动 runApplication）。
if (Platform.OS === 'web') {
  AppRegistry.runApplication('main', {
    rootTag: document.getElementById('root'),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
