// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, BackHandler, Text, useWindowDimensions, View } from 'react-native'
import { Button, Loading } from '@ihui/ui-native'
import WebViewRN, { type WebViewNavigation } from 'react-native-webview'
import { StatusBar } from 'expo-status-bar'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { generateSsoCode } from '@ihui/api-client'
import { ICON_SIZES } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useAuthStore } from '../stores/auth-store'
import { WEB_BASE_URL, toSsoRedirectUri } from '../lib/webview-portal-config'
import { ensureFreshToken } from '../lib/token'
import {
  buildWebviewBridgeRuntimeScript,
  isTrustedWebviewUrl,
  parseWebviewBridgeEvent,
} from '@ihui/shared'
import { canStepBackInAdminHistory, isSameTargetPageUrl } from '../lib/webview-history'
import { lockRemoteLandscape, restorePortraitOrientation } from '../lib/remote-orientation'
import { useWebviewLoadWatchdog } from '../hooks/use-webview-load-watchdog'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { PageShell } from '@ihui/rn-app'

// react-native-webview 的类型把带 ref 的 props 折叠成 never,这里按运行时能力声明句柄
type WebViewHandle = {
  canGoBack: () => boolean
  goBack: () => void
  reload: () => void
  stopLoading: () => void
  injectJavaScript: (script: string) => void
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- RN WebView 上游类型与本屏自定义 props 不兼容,仅运行期组件直传
const WebView = WebViewRN as any

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 一级入口固定 URL 屏的站内回退判据（2026-12-10 真机定谳）。
 *
 * 只有「同源 + 当前页不是入口根页 + 不是 SSO 一跳页」才允许退 H5 一站；
 * 其余（已在根页 / 只有一条历史 / 落到 /sso/* 已消费授权页）一律交回主 Tab。
 * 真机证据：公司 Tab 的 WebView 挂在 MainTabs 上、栈里没有上一页，
 * 旧返回逻辑 `navigate('Main')` 等于自跳，返回键与手势都无反应，用户出不来。
 */
function canPopBackWithinSite(history: readonly string[]): boolean {
  if (history.length < 2) return false
  const root = history[0]
  const current = history[history.length - 1]
  if (!root || !current) return false
  try {
    const rootUrl = new URL(root)
    const currentUrl = new URL(current)
    if (currentUrl.origin !== rootUrl.origin) return false
    if (currentUrl.pathname.startsWith('/sso/')) return false
    return currentUrl.pathname !== rootUrl.pathname
  } catch {
    return false
  }
}

/** 固定地址承载：仅用于手机远控电脑画面（web /remote），不再承载任何自有业务页。 */
interface WebViewScreenProps {
  fixedUrl: string
  fixedTitle?: string
  fixedImmersive?: boolean
  /**
   * 一级入口（挂在 MainTabs 上的固定 URL 屏）的返回落点。
   * 2026-12-10 真机定谳：CompanyMain 这类 tab 根屏的 WebView 没有上一页，
   * 旧 handleBack 的 `navigate('Main')` 等于自跳，真机上返回键与手势全无反应，
   * 用户进了公司页就出不来。给这个档后，H5 站内下钻仍先退 H5，回到根页则切回该主 Tab。
   */
  fixedBackToTab?: 'AiMain' | 'HomeMain' | 'NewsMain' | 'ProfileMain'
}

/**
 * 管理后台在手机档的注入修补(2026-11-23)。
 *
 * 三件事都在**页面水合之后**才成立,所以靠 MutationObserver 在窗口内随 DOM 变化重跑:
 *  ① 隐藏只在桌面档出现的 AI 抽屉,分类页才是可见表面;
 *  ② 分类卡片窄屏强制单列,名称不缩成「管…」;
 *  ③ 解除卡片文字的 truncate / 省略号。
 * 页面卸载时 disconnect,不留观察者。
 */
const ADMIN_WEBVIEW_MOBILE_FIX = `(function () {
  try {
    var style = document.createElement('style');
    style.textContent = '.ai-panel-root{display:none!important;} [data-admin-category-grid] span,[data-admin-category-card] span{white-space:normal!important;text-overflow:clip!important;}';
    document.head.appendChild(style);
    var path = location.pathname;
    if (path === '/admin' || path.indexOf('/admin/') === 0) {
      var apply = function () {
        var grid = document.querySelector('[data-admin-category-grid]');
        if (grid) {
          grid.style.gridTemplateColumns = 'minmax(0, 1fr)';
          grid.style.gap = '12px';
        }
        var cards = document.querySelectorAll('[data-admin-category-card], [data-admin-category-grid] a, [data-admin-category-grid] button');
        for (var i = 0; i < cards.length; i++) {
          var label = cards[i].querySelector('span, div');
          if (!label) continue;
          label.style.whiteSpace = 'normal';
          label.style.whiteSpace = 'normal!important';
          label.style.textOverflow = 'clip';
          label.style.textOverflow = 'clip!important';
          label.style.overflow = 'visible';
        }
      };
      apply();
      var observer = new MutationObserver(function () { apply(); });
      observer.observe(document.body, { childList: true, subtree: true });
      window.addEventListener('beforeunload', function () { observer.disconnect(); });
    }
  } catch (e) {}
})();`

/**
 * 固定 URL 一级入口(目前只有公司 Tab)在原生 TabBar 之上还会再露一条 H5 的手机底栏
 * —— `MainShell` 的 `MobileMainTabBar`(data-testid="mobile-tab-bar",grid-cols-6 六项)
 * 只在 ≥640 隐藏;WebView 里 viewport 按 device-width(=RN dp 360)解析,落在移动档,
 * 于是 H5 底栏与原生 TabBar 上下摞成两排(真机截图 v14-01-company.png)。
 *
 * 只在 `fixedUrl` 屏注入:普通 push 进来的 WebView 没有原生 TabBar,底部就是 H5
 * 自己的导航,压掉会把用户困在页里。
 */
/**
 * 固定入口屏的「嵌入模式」呈现层(2026-12-13 从"只藏底栏"扩到整套壳)。
 *
 * 固定入口(fixedUrl)背后是一个带完整站点壳的 Web 页:侧栏(手机档 60dp 图标条)、
 * Web 自己的移动底栏、工作区卡片的描边与圆角。套进 RN 后这些会和原生玻璃顶栏、
 * 胶囊底栏叠成双重导航,`我的公司` 实测就是"左边一条 Web 侧栏 + 下面一条被挡住的 Web 底栏"。
 *
 * 这里只压呈现层,不碰站点逻辑与路由:
 * - 两个侧栏 nav(桌面/移动)与 Web 移动底栏一律不显示;
 * - 工作区卡片去掉描边/圆角/阴影,内容直接贴 RN 自己的玻璃容器。
 * 普通 push 进来看详情页的 WebView 不注入这一段(它们没有原生 TabBar,需要 Web 自己的导航)。
 */
const FIXED_URL_HIDE_WEB_TABBAR = (theme: 'light' | 'dark') => `(function () {
  function apply() {
    try {
      var style = document.getElementById('ihui-embed-style');
      if (!style) {
        style = document.createElement('style');
        style.id = 'ihui-embed-style';
        style.setAttribute('data-ihui-embed', '1');
        style.textContent = '#sidebar-nav-desktop,#sidebar-nav-mobile,aside,[data-tagsview],[data-testid="mobile-tab-bar"]{display:none!important;}' +
          '[data-workspace-card]{position:fixed!important;inset:0!important;z-index:9000!important;' +
          'border:0!important;border-radius:0!important;margin:0!important;box-shadow:none!important;}';
      }
      var host = document.head || document.documentElement;
      if (host && style.parentNode !== host) host.appendChild(style);
    } catch (e) {}
    /**
     * 主题透传(2026-12-13 三版,取证订正)。
     * 只写一次 localStorage + 一次 class 对齐 —— **不做 MutationObserver 续钉**:
     * 二版用 observer 盯 html.class 与 Web 端 next-themes 抢状态,两边互相改写,
     * WebView 渲染进程直接 ANR(模拟器实测「Chrome 没有响应」)。
     * 首屏因此跟随 App 档;若 Web 端登录态同步把档位回写,以 Web 自己为准(不再抢)。
     */
    try {
      var want = '${theme}';
      var d = document.documentElement;
      try {
        localStorage.setItem('theme', want);
        if (want === 'dark') {
          d.classList.add('dark');
          d.style.colorScheme = 'dark';
        } else {
          d.classList.remove('dark');
          d.style.colorScheme = 'light';
        }
      } catch (e) {}
    } catch (e) {}
  }
  if (document.documentElement) apply();
  else document.addEventListener('DOMContentLoaded', apply);
})();`

/**
 * 通用 WebView 承载页(M4 方案,2026-08-26 立;App→Web 会话打通 2026-08-27 增补)
 *
 * 用途:仅承载手机→电脑远控画面（web /remote）；不再用于管理后台、营销页或任何自有业务页。
 *
 * 会话打通:已登录时先调 /api/auth/sso/code 生成 30s 一次性授权码,改走
 * <目标origin>/sso/mobile-auth?sso_code=xxx&redirect=<url>;未登录 / 授权码失败直开。
 */
export function WebViewScreen({
  fixedUrl,
  fixedTitle,
  fixedImmersive,
  fixedBackToTab,
}: WebViewScreenProps) {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const url = fixedUrl
  const title = fixedTitle
  const immersive = fixedImmersive ?? false
  const token = useAuthStore((s) => s.token)
  // immersive(远控) 在 SSO 换码完成前不挂载 WebView：否则先加载未授权目标页或中途页，
  // 会在手机远控连接过程中露出整站 Web 壳层（2026-12-31 李总反馈）。
  const [sourceUri, setSourceUri] = useState<string | null>(immersive ? null : url)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const webViewRef = useRef<WebViewHandle | null>(null)
  const navHistoryRef = useRef<string[]>([url])
  const currentUrlRef = useRef('')
  const hasLoadedRef = useRef(false)
  const immersiveFocusedRef = useRef(false)
  const paymentCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // 2026-12-11 真机定谳:公司页等 tab 根屏的 WebView 在横屏(820dp 容器)下仍按
  // device-width(360dp)排版 —— 左侧手机图标条常驻、右侧整块黑边,页面只占左半屏。
  // 页面 viewport 声明 width=device-width,但 Android WebView 解析出的 device-width
  // 不随容器旋转更新 ⇒ 在文档创建前把 viewport 钉到容器实际逻辑宽度,桌面布局(≥640px)
  // 才会生效。immersive(远程控制)画面不注入,保持被控端原始比例。
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const viewportFixScript = immersive
    ? undefined
    : `(function(){try{var w=${Math.max(320, Math.round(windowWidth))};var m=document.querySelector('meta[name="viewport"]');if(!m){m=document.createElement('meta');m.setAttribute('name','viewport');document.head.appendChild(m);}m.setAttribute('content','width='+w+', initial-scale=1, maximum-scale=1, user-scalable=no');}catch(e){};try{localStorage.setItem('theme','${resolvedTheme}');}catch(e){}})();`
  /**
   * 主题透传(2026-12-13 模拟器取证):Web 端 next-themes 的 storageKey 是 `theme`、defaultTheme 是
   * system,但 Android WebView 的 `prefers-color-scheme` 不跟系统 night mode 走 ⇒ App 已切深色、
   * 套进来的 Web 页仍整块亮白(公司页实测 255)。在文档创建前把 App 档写进 `theme`,
   * next-themes 挂载即读到同一档,RN 与 Web 不再分裂。
   * 壳层压制不在这里 —— 见 FIXED_URL_HIDE_WEB_TABBAR(只对固定入口屏生效)。
   */

  /** 签发前的信任闸 + 每次重试都重新换码(不得重放已过期的一次性会话码) */
  const buildSourceUri = useCallback(async (): Promise<string> => {
    await ensureFreshToken()
    if (!token || !isTrustedWebviewUrl(url)) return url
    let origin = WEB_BASE_URL
    try {
      origin = new URL(url).origin
    } catch {
      // url 非法时用门户 base
    }
    try {
      const res = await generateSsoCode('mobile-rn', toSsoRedirectUri(url))
      if (!res.success) return url
      return `${origin}/sso/mobile-auth?sso_code=${encodeURIComponent(res.data.code)}&redirect=${encodeURIComponent(url)}`
    } catch {
      return url
    }
  }, [token, url])

  useEffect(() => {
    let cancelled = false
    navHistoryRef.current = [url]
    currentUrlRef.current = ''
    hasLoadedRef.current = false
    setLoading(true)
    if (immersive) setSourceUri(null)
    void buildSourceUri().then((next) => {
      if (!cancelled) setSourceUri(next)
    })
    return () => {
      cancelled = true
    }
  }, [buildSourceUri, immersive, url])

  const retry = useCallback(() => {
    setFailed(false)
    setLoading(true)
    if (immersive) setSourceUri(null)
    void buildSourceUri().then((next) => {
      setSourceUri(next)
      setReloadNonce((n) => n + 1)
    })
  }, [buildSourceUri, immersive])

  const handleBack = useCallback(() => {
    if (canStepBackInAdminHistory(navHistoryRef.current, WEB_BASE_URL)) {
      webViewRef.current?.goBack()
      return
    }
    // 一级入口固定 URL 屏：同源且当前页不是入口根页时先退 H5 一站，
    // 回到根页再切回主 Tab（SSO 一跳页永不作为回退目标，避免落到已消费的授权页）。
    if (fixedBackToTab) {
      if (canPopBackWithinSite(navHistoryRef.current)) {
        webViewRef.current?.goBack()
        return
      }
      navigation.navigate('Main', { screen: fixedBackToTab } as never)
      return
    }
    // 远控画面（immersive）：用 goBack 退回设备列表 —— goBack 一定会卸载本屏
    // （停掉 H5 的拉流），而 navigate('Main') 会把本屏留在栈里继续吃流量。
    // 方向由下方 focus cleanup 在离开时恢复竖屏，不在退出动作一开始就转回竖屏，
    // 避免远控画面还可见时被短暂切成竖屏（2026-12-21 李总定规：远控中永远横屏）。
    if (immersive) {
      if (navigation.canGoBack()) navigation.goBack()
      else navigation.navigate('Main', undefined as never)
      return
    }
    if (navigation.canGoBack()) {
      navigation.navigate('Main', undefined as never)
      return
    }
    navigation.goBack()
  }, [navigation, fixedBackToTab, immersive])

  /**
   * 支付完成回 App：H5 已在结果页显示成功，WebView 再停留只会让用户手动退出。
   * 延迟 900ms 让成功态先可见，再关原生 WebView；回屏后 Wallet/Vip 的
   * useRefreshOnFocus 会重取余额与会员态。卸载时清定时器，防退到后台才弹栈。
   */
  const closeAfterPayment = useCallback(() => {
    if (paymentCloseTimerRef.current) clearTimeout(paymentCloseTimerRef.current)
    paymentCloseTimerRef.current = setTimeout(() => {
      paymentCloseTimerRef.current = null
      if (navigation.canGoBack()) navigation.goBack()
      else navigation.navigate('Main', undefined as never)
    }, 900)
  }, [navigation])

  useEffect(
    () => () => {
      if (paymentCloseTimerRef.current) clearTimeout(paymentCloseTimerRef.current)
    },
    [],
  )

  /**
   * H5 结果回传统一入口（2026-12-05）：只认 shared 的 `webview-bridge` 信封。
   * 旧 SSO deep-link 链路不变；本桥是增量。未识别/不合规消息一律丢弃（fail-closed），
   * 不把 H5 传来的任意字符串当导航指令。
   */
  const onBridgeMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      const parsed = parseWebviewBridgeEvent(event.nativeEvent.data)
      if (!parsed) return
      if (parsed.type === 'nav' && parsed.action === 'back') {
        handleBack()
        return
      }
      if (parsed.type === 'auth' && parsed.action === 'refresh') {
        void ensureFreshToken()
        return
      }
      if (parsed.type === 'payment' && parsed.action === 'paid') {
        closeAfterPayment()
      }
    },
    [closeAfterPayment, handleBack],
  )

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canStepBackInAdminHistory(navHistoryRef.current, WEB_BASE_URL)) {
        webViewRef.current?.goBack()
        return true
      }
      handleBack()
      return true
    })
    return () => sub.remove()
  }, [handleBack])

  const onNavigationStateChange = useCallback((nav: WebViewNavigation) => {
    const next = nav.url
    if (next) {
      currentUrlRef.current = next
      const history = navHistoryRef.current
      if (history[history.length - 1] !== next) history.push(next)
    }
    // 2026-12-11 真机缺陷:Cloudflare 源站不可达时网关回 530 + 17 字节纯文本,
    // WebView 把它当正常文档渲染 —— onHttpError 不触发(非标准 5xx 文档流),
    // 用户在公司页看到整屏英文 「Error 1033 / Cloudflare Tunnel error」。
    // Cloudflare 错误页的 title 恒为 `{host} | {code}: {reason}`(实测
    // `www.aizhs.top | 530: <none>`),据此翻到自家中文错误态 + 重试。
    // 正常业务页 title 不会长成这个形状(需同时有 `| 5xx:` 与 `<none>`),
    // 因此不会误伤 404 等业务错误页。
    if (nav.title && /\|\s*5\d\d:\s*<none>/i.test(nav.title)) {
      setFailed(true)
      setLoading(false)
      return
    }
    if (nav.loading) {
      if (!hasLoadedRef.current) setLoading(true)
      setFailed(false)
    } else if (!immersive || isSameTargetPageUrl(next || currentUrlRef.current, url)) {
      // 远控屏的中途 SSO 页 loading=false 也不能收遮罩；只有目标页加载完成（或 onLoadEnd）才收。
      setLoading(false)
    }
  }, [immersive, url])

  const onLoadProgress = useCallback((event: { nativeEvent: { progress: number } }) => {
    // 远控屏必须等目标 /remote 加载完成才收原生加载遮罩，不能在中途页进度过半时提前露出 WebView。
    if (immersive) return
    // SSO 重定向链可能不触发 onLoadEnd，进度过半即收遮罩
    if (event.nativeEvent.progress < 0.5) return
    setLoading(false)
  }, [immersive])

  const onLoadStart = useCallback(() => {
    if (!hasLoadedRef.current) {
      setLoading(true)
    }
  }, [])

  const onLoadEnd = useCallback(
    (event?: { nativeEvent?: { url?: string } }) => {
      const endUrl = event?.nativeEvent?.url || currentUrlRef.current
      if (endUrl) currentUrlRef.current = endUrl
      // SSO 中途页/跳转页加载完成不代表远控目标页就绪：保持遮罩，也不提前注入页面修补。
      if (immersive && !isSameTargetPageUrl(endUrl, url)) return
      hasLoadedRef.current = true
      setLoading(false)
      webViewRef.current?.injectJavaScript(buildWebviewBridgeRuntimeScript())
      webViewRef.current?.injectJavaScript(ADMIN_WEBVIEW_MOBILE_FIX)
      // 只有固定 URL 一级入口才有原生 TabBar 叠在下面,压掉 H5 自带手机底栏避免双排(见常量注释)
      if (fixedUrl) webViewRef.current?.injectJavaScript(FIXED_URL_HIDE_WEB_TABBAR(resolvedTheme))
    },
    [fixedUrl, immersive, resolvedTheme, url],
  )

  const onError = useCallback(() => {
    setLoading(false)
    setFailed(true)
  }, [])

  const handleLoadTimeout = useCallback(() => {
    setLoading(false)
    setFailed(true)
    webViewRef.current?.stopLoading()
  }, [])

  useWebviewLoadWatchdog(loading, handleLoadTimeout)

  /**
   * 远控画面强制横屏（2026-12-11 机主定案，2026-12-21 李总强化）。
   *
   * 只要进入远控电脑画面，全程必须横屏，不接受竖屏：
   *  - 进入/重新获得焦点立刻锁横屏；
   *  - App 从后台回到前台再次锁横屏，防止系统或电量策略清掉 Activity 方向请求；
   *  - 若窗口意外变成竖屏尺寸（系统忽略方向请求等），立即重新锁回横屏；
   *  - 只有离开远控屏（失焦/卸载）才恢复竖屏。
   */
  useFocusEffect(
    useCallback(() => {
      if (!immersive) return
      immersiveFocusedRef.current = true
      lockRemoteLandscape()
      return () => {
        immersiveFocusedRef.current = false
        restorePortraitOrientation()
      }
    }, [immersive]),
  )

  useEffect(() => {
    if (!immersive) return
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && immersiveFocusedRef.current) lockRemoteLandscape()
    })
    return () => sub.remove()
  }, [immersive])

  useEffect(() => {
    if (!immersive || !immersiveFocusedRef.current) return
    if (windowWidth < windowHeight) lockRemoteLandscape()
  }, [immersive, windowWidth, windowHeight])

  const headerTitle =
    title ||
    (() => {
      try {
        return new URL(url).host
      } catch {
        return 'Web'
      }
    })()

  // 文档创建前就压掉 Web 壳层（固定入口）并透传主题，避免 SSO 中途页/远控页首帧闪现整站侧栏。
  const preContentScript = [viewportFixScript, FIXED_URL_HIDE_WEB_TABBAR(resolvedTheme)]
    .filter((script): script is string => Boolean(script))
    .join('\n')

  return (
    <PageShell
      style={{ flex: 1, backgroundColor: tokens.surface.bg }}
      header={immersive ? null : undefined}
      title={headerTitle}
      onBack={handleBack}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      {/* immersive：整屏交给被控画面，系统状态栏（时间/电量）也一并隐藏，
          回到普通页面时组件卸载即自动恢复（2026-12-09 真机：状态栏压在画面顶部） */}
      {immersive ? <StatusBar hidden /> : null}
      {/* 远控退出入口已统一收进 H5 右侧小菜单的「退出远控」（经 webview-bridge 回到本屏 goBack），
          不再在画面左上角常驻悬浮返回键遮画面；系统返回手势/返回键仍由 BackHandler 接管。 */}

      <View className="flex-1">
        {sourceUri ? (
          <WebView
            key={`${sourceUri}#${reloadNonce}`}
            ref={webViewRef}
            source={{ uri: sourceUri }}
            style={{ flex: 1, backgroundColor: tokens.surface.bg }}
            // 2026-12-10 真机定谳：Android 的 WebView 默认走 SurfaceView(hardware)，
            // 层级在窗口最上层，会把叠在它下方的原生 TabBar 整块盖掉 —— 公司 Tab
            // 因此看不到底栏、也切不了 Tab。当时把固定 URL 的一级入口改成 software。
            //
            // 2026-12-11 真机复核：TabBar 自 2026-12-09 起已改为 `position: relative`
            // 占位（docked 档在文档流里，不再浮在 WebView 之上），software 降层失去理由；
            // 而它在 HyperOS + Chrome WebView 151 上会让公司页整屏渲染空白（真机截图
            // v13-17-company.png：WebView 节点在、内部无任何文本；同一 URL 用手机 Chrome
            // 打开完全正常，服务端 200/162KB）。统一回 hardware。
            androidLayerType="hardware"
            onNavigationStateChange={onNavigationStateChange}
            onLoadStart={onLoadStart}
            onLoadProgress={onLoadProgress}
            onLoadEnd={onLoadEnd}
            onMessage={onBridgeMessage}
            onError={onError}
            onHttpError={onError}
            javaScriptEnabled
            domStorageEnabled
            startInLoadingState={false}
            setSupportMultipleWindows={false}
            injectedJavaScriptBeforeContentLoaded={preContentScript}
          />
        ) : null}
        {loading ? (
          <View
            className="absolute inset-0 items-center justify-center"
            style={{ backgroundColor: tokens.surface.bg }}
          >
            <Loading size={ICON_SIZES['4xl']} />
            <Text className="mt-3 text-sm text-muted-foreground">{t('common.loading')}</Text>
          </View>
        ) : null}
        {failed ? (
          <View
            className="absolute inset-0 items-center justify-center"
            style={{ backgroundColor: tokens.surface.bg }}
          >
            <Text className="mb-3 text-sm text-muted-foreground">{t('webView.loadFailed')}</Text>
            <Button
              variant="tertiary"
              size="default"
              onPress={retry}
              accessibilityLabel={t('webView.retry')}
            >
              <Text className="text-sm">{t('webView.retry')}</Text>
            </Button>
          </View>
        ) : null}
      </View>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
