// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 2026-11-24 三端同源前置:H5 无 Node process,RN 壳模块初始化会裸读它 →
// 必须在任何 RN/Packages 模块求值前补最小替身(小程序/RN 原生端已有,判空不覆盖)。
import './polyfills'
import { useI18n, I18nProvider, useTt } from '@/i18n'
import { useEffect, useRef, useState, type CSSProperties, type PropsWithChildren } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLaunch } from '@tarojs/taro'
import {
  checkLoginStatus,
  getToken,
  tokenStore,
  refreshAccessToken,
  onUnrecoverableUnauthorized,
  isSessionLoggedOut,
  startTokenAutoRefresh,
} from './utils/auth'
import { consumeSsoCode } from './utils/sso'
import { pullAiStyleConfig } from './api'
import { initPrivacyGuard } from './utils/privacy'
import { initPushSubscription } from './utils/push-init'
import { isMiniAppEnvironment } from './utils/miniapp-login'
import { useUserStore } from './stores/user'
import { KEEP_KEYS_ON_CLEAR, IHUI_KEY_PREFIX } from './constants/storage'
import {
  setBaseUrl,
  setClientSignatureProvider,
  setTransport,
  setStreamTransport,
  setDeviceFingerprintProvider,
  setUnauthorizedHandler,
} from '@ihui/api-client'
import { bindTokenStoreToApiClient } from '@ihui/shared/auth'
// 2026-11-17 立:客户端签名唯一实现(与后端同一份,见 @ihui/shared utils/client-sign)
import { formatClientSignature } from '@ihui/shared'
import { canSilentlyReLogin } from '@ihui/shared/auth/auto-login-policy'
import { createTaroTransport } from './utils/api-client-transport'
// D138(承 V4 #96):流式(SSE)传输介质注入 —— chatStream 的重连/退避/读超时/续传
// 全部走 @ihui/api-client 的共享 runner,这里只把 Taro 的传输介质接进同一套逻辑
import { createTaroStreamTransport } from './utils/taro-stream-transport'
import { useUiControlBridge } from './hooks/use-ui-control-bridge'
import { useUserBroadcastSync } from './hooks/use-user-broadcast-sync'
import { HostToastLayer } from './host/HostToastLayer'
import { installNavigationGuard, installTaroSilentFailureGuard } from './host/patch-navigation'
import { BASE_URL, assertApiBaseConfigured } from './utils/api-config'
import { warmUpDirectReachability } from './utils/direct-route'
import { taroDeviceFingerprintCollector } from './lib/device-fingerprint'
import { initTheme } from './lib/theme'
import { taroType, FONT_WEIGHTS, rnRadius } from '@ihui/design-tokens'
import {
  applyAppUpdate,
  dismissAppUpdate,
  initAppUpdateManager,
  useAppUpdateReady,
} from './lib/app-update'
import LineIcon from './components/LineIcon'
import { Button } from '@ihui/ui-native'
import { OpenTypeButton } from './components/FocusField'
import { getSystemInfoCompat } from './utils/system-info'
import { initCrashReport, reportCrash } from './utils/crash-report'
import { startPageViewTracking, settlePageTime } from './utils/visit-tracker'
import { registerAiAskOpener } from '@ihui/rn-app/components/ai-ask-bridge'
import './app.css'

// 空态 AI 出口(门 337):共享屏(TeamScreen/ExamIntroScreen 等)的空态统一走全局桥,
// 点一下跳 AI 聊天页并预填问题;各端只在这里注册一次,屏里不再各自拼跳转。
registerAiAskOpener((prompt) => {
  void Taro.navigateTo({ url: `/pkg-ai/ai/chat?prompt=${encodeURIComponent(prompt)}` })
})

// 初始化链(BUG-41⑤):先注册崩溃上报,再把整条注入链异步化并包 try/catch。
// 旧形态是模块级同步副作用链,任一步抛错即整包白屏,而 initCrashReport() 还在链尾
// ⇒ 崩溃上报永无机会。现在把上报放在链首,链内异常一律捕获并主动上报白屏根因,
// 且不再让同步抛错打断模块求值(异步 IIFE 内失败不会让整个 app 模块崩掉)。
void (async () => {
  initCrashReport()
  try {
    // 初始化 api-client:注入 Taro transport + token provider + baseUrl
    // 使 @ihui/api-client 共享端点可在小程序运行时使用(替代 native fetch)
    // token provider 通过 bindTokenStoreToApiClient 统一接入跨端 TokenStore 契约
    // 2026-09-27:补 refreshAccessToken —— 此前小程序没注入,`refreshAccessTokenOnce()` 第一行
    // 就 return null ⇒ access token 一过期直接判死,没有任何续期机会(RN 端 2026-09-22 已补)。
    // 同批注册 401 出口:会话真死了要给用户一条"去登录"的路,而不是每屏各显示一句通用文案。
    bindTokenStoreToApiClient(tokenStore, { refreshAccessToken })
    setUnauthorizedHandler(onUnrecoverableUnauthorized)
    setBaseUrl(BASE_URL.replace(/\/api$/, ''))
    setTransport(createTaroTransport())
    setStreamTransport(createTaroStreamTransport())
    // 2026-12-18 全端自动直连:启动即后台探测 IPv6 直连入口(2s 超时),
    // 成功则 REST/SSE/WS/换票自动切到 fast.aizhs.top:8443,失败/无 IPv6 走原 www 代理。
    void warmUpDirectReachability()
    setDeviceFingerprintProvider(taroDeviceFingerprintCollector)
    // 2026-11-17 立:客户端签名。小程序 UA 含 MicroMessenger 已被服务端豁免,但豁免靠的是
    // "UA 里有某个词"——签名把它换成"有共享密钥";密钥由构建时注入(TARO_APP_*),
    // 未注入 ⇒ 不注册 ⇒ 不发头,行为与未引入签名时一致。
    const clientSignSecret = process.env.TARO_APP_IHUI_CLIENT_SIGN_SECRET
    if (clientSignSecret) {
      setClientSignatureProvider(() => formatClientSignature(clientSignSecret, 'ihui-miniapp'))
    }
    // 2026-10-26:主动续期(此前只有 401 兜底;空闲 15 分钟后首次操作必先失败一次)
    startTokenAutoRefresh()
    // BUG-41①:生产/真机缺配置时仍上报并抛错;放在传输层注册之后,
    // 避免单个可选配置缺失把整条初始化链打断,导致首页全部接口「操作失败」。
    assertApiBaseConfigured()
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const stack = err instanceof Error ? err.stack : undefined
    reportCrash(`[bootstrap] 初始化链失败: ${message}`, stack)
    console.error('[IHUI] 初始化链失败,已上报:', message)
    // 不 rethrow:模块求值已完成,App 仍可渲染;失败不再表现为"整包白屏且零上报"。
  }
})()

// 2026-08-12 修复:pageError "Object" 异常字符串化
// 子组件 try/catch 中 console.error(throwObj) 时,React 会被事件循环还原为
// { name: '', message: 'Object', stack: '' }。这里加全局监听器,记录真实 message + stack,
// 方便在 DevTools console 找到 throw 位置。
if (typeof window !== 'undefined') {
  // Taro H5 dev 模式兼容兜底:部分小程序原生 API 在 H5 不可用,调用会被 Promise
  // reject 为 {errMsg: '...'} 对象,触发 pageError "Object"。这里把不存在的
  // wx.* API 替换为 noop,避免环境性 reject 噪音。
  const w = window as unknown as Record<string, unknown>
  const wxLike = (w.wx ?? w.jWeixin) as Record<string, unknown> | undefined
  if (wxLike && typeof wxLike === 'object') {
    const noopApis = [
      'onMemoryWarning',
      'onNeedPrivacyAuthorization',
      'getMenuButtonBoundingClientRect',
      'onNetworkStatusChange',
    ]
    for (const api of noopApis) {
      if (typeof wxLike[api] === 'function') {
        try {
          wxLike[api] = () => null
        } catch {
          // 静默
        }
      }
    }
  }
  const fmtErr = (label: string, e: unknown) => {
    try {
      if (e && typeof e === 'object') {
        const obj = e as { message?: unknown; stack?: unknown; name?: unknown }
        const msg = obj.message
        const stack = obj.stack
        console.error(
          `[${label}]`,
          typeof msg === 'string' && msg ? msg : '(non-string message)',
          typeof stack === 'string' ? stack : '',
          e,
        )
      } else {
        console.error(`[${label}]`, String(e))
      }
    } catch {
      // 静默,避免 catch 内再抛
    }
  }
  window.addEventListener('error', (ev) => {
    fmtErr('pageError', ev.error ?? ev.message)
  })
  window.addEventListener('unhandledrejection', (ev) => {
    fmtErr('unhandledrejection', ev.reason)
  })
}

/**
 * 全局网络状态监听(2026-12-06 改口径)。
 *
 * 断网提示原先在这里弹微信原生 toast(居中、2 秒消失、只有一句"网络错误"),
 * 与 RN/Web 的顶部滑下浮层不同形;现改由 `lib/network-status` 监听
 * onNetworkStatusChange 立即重探 + `NetworkBanner` 自绘浮层(ThemeRoot 单点注入)。
 * 本组件保留为 launch 侧职责的挂载点(页面访问埋点见下方 useLaunch)。
 */
function NetworkStatusHandler() {
  // 页面访问埋点:小程序端没有全局路由钩子,用页面栈轮询(见 utils/visit-tracker 头注)。
  // 单独一个 useLaunch:上面那块的守卫只覆盖网络监听,不应把埋点一起短路。
  useLaunch(() => {
    startPageViewTracking()
    // 退后台即结算当前页停留:页面栈轮询只在前台跑,切走小程序时最后一页的
    // 停留原本永远丢(2026-10-27 收口);老基础库没有 onAppHide 时静默跳过。
    if (typeof Taro.onAppHide === 'function') {
      Taro.onAppHide(() => settlePageTime())
    }
  })
  return null
}

// 2026-07-22 防 iOS OOM crash:防 MemoryWarningListener 在 HMR/多次挂载下重复注册
let memoryListenerRegistered = false

const MEMORY_LEVEL_TRIM = 5
const MEMORY_LEVEL_CRITICAL = 10
const MEMORY_LEVEL_URGENT = 15

/**
 * 2026-07-22 防 iOS OOM crash:全局内存告警监听。
 * - level >= 5  (TRIM):清理非关键 storage(保留 token/userInfo,清 ihui_ 前缀的其他 key)
 * - level >= 10 (CRITICAL):通过 eventCenter 通知各页面释放内存
 * - level >= 15 (URGENT):reLaunch 重启到首页
 * - 用模块级 flag 防止 HMR/多次挂载导致重复注册 listener
 */
function MemoryWarningHandler() {
  useLaunch(() => {
    if (memoryListenerRegistered) return
    if (typeof Taro.onMemoryWarning !== 'function') return
    memoryListenerRegistered = true
    Taro.onMemoryWarning((res) => {
      const level = res?.level ?? 0
      console.warn('[IHUI] memory warning, level:', level)
      // L5+: 清理非关键 storage
      if (level >= MEMORY_LEVEL_TRIM) {
        try {
          const info = Taro.getStorageInfoSync()
          // 2026-07-28 Q-4: 用 KEEP_KEYS_ON_CLEAR + IHUI_KEY_PREFIX 常量替代硬编码
          for (const key of info.keys) {
            if (!KEEP_KEYS_ON_CLEAR.includes(key) && key.startsWith(IHUI_KEY_PREFIX)) {
              Taro.removeStorageSync(key)
            }
          }
        } catch {
          // ignore
        }
      }
      // L10+: 通知各页面释放内存
      if (level >= MEMORY_LEVEL_CRITICAL) {
        try {
          Taro.eventCenter.trigger('memory:release', { level })
        } catch {
          // ignore
        }
      }
      // L15+: 重启到首页
      if (level >= MEMORY_LEVEL_URGENT) {
        Taro.reLaunch({ url: '/pages/index/index' })
      }
    })
  })
  return null
}

/**
 * 主题系统启动初始化(2026-09-03 立)。
 * 读取 settings 页保存的偏好(auto/light/dark)→ 解析 → 应用原生 chrome
 * (导航栏/tabBar/窗口背景)+ 注册系统主题切换监听。
 * 内容区 .dark 类由各页面根容器 <ThemeRoot> 消费(见 lib/theme.ts / components/ThemeRoot.tsx)。
 */
function ThemeInitHandler() {
  useLaunch(() => {
    initTheme()
  })
  return null
}

/**
 * 检查小程序启动参数是否带 sso_code(外部场景:H5 / 扫码 / deep link 携带)。
 * 若有则调 /api/auth/sso/exchange 换 token,实现"从 web 已登录态无缝继承到小程序"。
 * 失败静默,不打扰用户(用户仍可走小程序自身登录流程)。
 */
function SsoLaunchHandler() {
  const { t } = useI18n()
  useLaunch((options) => {
    // 2026-07-27 移除 loadFontFace:远程字体 https://aizhs.top/fonts/ 在小程序环境
    // TLS 连接失败 + 渲染层 ERR_CACHE_MISS/ERR_CONNECTION_CLOSED,fail 回调只能
    // 抑制 JS 层错误,渲染层网络错误仍上报控制台。系统字体兜底,功能不受影响。
    initPrivacyGuard()
    // 2026-07-27 移除 showShareMenu:未认证 appId(wx27028e276ffdbc5d)调用报
    // "no permission",fail 回调无法抑制微信框架内部 thirdErrorReport 上报。
    // useShareAppMessage/useShareTimeline hook 已自动启用分享,无需手动调用。
    initPushSubscription()

    // 启动时主流程:
    // 1) 优先消费外部 SSO code(已登录 web 扫码进入)
    // 2) 否则在小程序环境(微信/支付宝),未登录则尝试静默登录(自动适配平台)
    // 3) 登录态就绪后建立 WebSocket 通知连接
    const launchQuery = (options?.query ?? {}) as Record<string, unknown>
    void (async () => {
      await consumeSsoCodeFromLaunch(launchQuery, () => t('login.loginSuccess'))
      // 未登录且是小程序环境(微信或支付宝)→ 静默跨端登录
      //
      // 登出标记这一半是必须的(2026-09-27 任务 #29,与 RN/web 同一份判据):
      // 退出登录走的是 `clearAuth()` → 清 token,而 wx.login 的 code 每次冷启动都拿得到,
      // 所以只看 `!getToken()` 的话,"用户刚点了退出"和"新用户首次进入"在盘上长得一模一样,
      // 下一次冷启动就静默登回去了。判据住在 @ihui/shared/auth/auto-login-policy(登出标记优先),
      // 本端没有"自动登录"勾选位也没有记住的账密 —— 静默登录的准入条件是平台能力本身,
      // 所以它作为 gate 传进去,而不是把不存在的勾选位伪造成 `() => true`。
      if (
        !getToken() &&
        canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut, gates: [isMiniAppEnvironment] })
      ) {
        try {
          await useUserStore.getState().trySilentMiniAppLogin()
        } catch {
          // 静默失败给轻量提示(非小程序环境或用户拒绝授权时常见)
          Taro.showToast({ title: t('login.wechatFailed'), icon: 'none' })
        }
      }
      checkLoginStatus()
      // 2026-09-21:通知 WS 改由 useUiControlBridge 统一持有(见下方 UiControlBridgeHandler),
      // 全端只保留一条连接。原此处 createNotificationClient 用默认 urlBuilder(内部
      // `new URL(baseUrl)`),微信真机 JSCore 不保证有 WHATWG URL 构造器 → 建连静默失败,
      // 通知链路从未真正工作过;桥接层注入了不依赖 URL 的 urlBuilder,并继续把收到的
      // 消息 trigger('wsNotification') 广播给其他消费者,契约不变。
    })().finally(() => {
      // G-933 小程序腿:这一次冷启动的鉴权判定到此**落定** ⇒ 点亮就绪位,门控它的页面才准发鉴权请求。
      // 之所以挂 finally 而不是写在链尾:成功、失败(链内已有 catch)、以及"非小程序环境 / 已有票 /
      // 登出标记闸拦下"这条短路,三条路径都必须走到这里 —— 少任何一条,等就绪的页面就永远等不到,
      // 那比现在这个"isLoggedIn() 读到 false 就抢发鉴权请求"的抢跑更糟。
      // (链内两个 await 各自都带 catch,正常流走得到;真出意外抛出时也只有 finally 兜得住。)
      useUserStore.getState().markAuthReady()
      // 账号级 AI 回复风格(2026-12-05):鉴权已落定,此刻拉一次云端外观快照。
      // 放在 markAuthReady 之后 —— 未登录时这个请求必然 401,拉也是白拉。
      //
      // 三面包裹都是必要的:① 同步 try —— 模块被替换/旧包里没有这个导出时,取属性本身就会抛;
      // ② `.catch` —— 请求失败必须静默(弱网下不许变成 unhandled rejection);
      // ③ 位置在 finally 末尾 —— 拉快照失败绝不能影响"就绪位已点亮"这个事实。
      try {
        void Promise.resolve(pullAiStyleConfig()).catch(() => {})
      } catch {
        // 导出缺失(测试替身/旧包):风格偏好是 best-effort,不阻断启动链
      }
    })
  })
  return null
}

async function consumeSsoCodeFromLaunch(
  query: Record<string, unknown>,
  successMsg: () => string,
): Promise<void> {
  // 消费出口与 webview 回传腿共用(G-957:判据不另抄一份,见 utils/sso.consumeSsoCode)
  const code = typeof query.sso_code === 'string' ? query.sso_code : ''
  await consumeSsoCode(code, successMsg)
}

/**
 * AI 对话操控小程序端桥接(2026-09-21 立,降级形态)。
 * 持有唯一的通知 WS + 上报 miniapp 能力 + 消费 agent.action(category='miniapp_ui'),
 * 前后台切换由 hook 内部处理(小程序切后台 5s 挂起,故必须停 timer + 断连)。
 */
function UiControlBridgeHandler() {
  useUiControlBridge()
  return null
}

/**
 * D153b / D154(2026-09-30 立)per-user 广播的小程序端消费面(降级形态)。
 * 会话元数据 → 就地改本端已知值 + `chat.meta.pullOnly` 明示;MCP 连接状态 → 状态行 + 桌面端管理提示。
 * 挂在 I18nProvider 之内:提示文案必须走端内取词口,不得把某一种语言烘进代码。
 */
function UserBroadcastHandler() {
  useUserBroadcastSync()
  return null
}

const SLIDE_MS = 300

function AppUpdateBanner() {
  const { t } = useI18n()
  const visible = useAppUpdateReady()
  const [mounted, setMounted] = useState(false)
  const [entered, setEntered] = useState(false)
  const [closing, setClosing] = useState(false)
  const [starting, setStarting] = useState(false)
  // 退场/重启的定时器句柄:必须在卸载或重开时清掉,否则 300ms 内组件被卸载后再挂载,
  // 悬挂的 setMounted(false)/applyAppUpdate 会闪没刚进入的横幅或误触发原生重启。
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const updateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearPendingTimers = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    if (updateTimerRef.current) {
      clearTimeout(updateTimerRef.current)
      updateTimerRef.current = null
    }
  }

  // 进入可见态才挂载并播放入场;关闭走 closing 退场动画,结束再卸载(否则看不到"滑回去")
  useEffect(() => {
    if (visible) {
      clearPendingTimers()
      setMounted(true)
      const id = setTimeout(() => setEntered(true), 16)
      return () => clearTimeout(id)
    }
    return undefined
  }, [visible])

  // 卸载时清掉退场/重启定时器,避免卸载后 setState 与误触原生重启
  useEffect(() => clearPendingTimers, [])

  if (!mounted) return null

  const handleUpdate = () => {
    if (starting) return
    setStarting(true)
    // 让"已点按"的禁用态先画出来,再冷重启(小程序 applyUpdate 即原生重启,无 overlay 机会)
    updateTimerRef.current = setTimeout(() => applyAppUpdate(), 300)
  }

  const handleClose = () => {
    dismissAppUpdate()
    setClosing(true)
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => setMounted(false), SLIDE_MS)
  }

  const wrapStyle: CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1100,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    padding: '12px 16px',
    backgroundColor: 'var(--color-card)',
    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
    transform: entered && !closing ? 'translateY(0)' : 'translateY(-110%)',
    transition: `transform ${SLIDE_MS}ms ease`,
    boxSizing: 'border-box',
  }

  const headerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  }
  const iconBadgeStyle: CSSProperties = {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: rnRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-muted)',
  }
  const titleWrapStyle: CSSProperties = {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  }
  const titleStyle: CSSProperties = {
    color: 'var(--color-foreground)',
    fontSize: taroType.strong.fontSize,
    fontWeight: FONT_WEIGHTS.semibold,
  }
  const bodyStyle: CSSProperties = {
    color: 'var(--color-muted-foreground)',
    fontSize: taroType.label.fontSize,
    lineHeight: '18px',
  }
  const footerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  }
  const actionTextStyle: CSSProperties = {
    color: 'var(--color-primary-foreground)',
    fontSize: taroType.body.fontSize,
    fontWeight: FONT_WEIGHTS.semibold,
  }

  return (
    <View style={wrapStyle}>
      <View style={headerStyle}>
        <View style={iconBadgeStyle}>
          <Text
            style={{
              fontSize: taroType.subtitle.fontSize,
              color: 'var(--color-brand-accent-deep)',
            }}
          >
            ↑
          </Text>
        </View>
        <View style={titleWrapStyle}>
          <Text style={titleStyle}>{t('appUpdate.title')}</Text>
          <Text style={bodyStyle}>{t('appUpdate.readyBody')}</Text>
        </View>
        <Button
          size="icon-xs"
          variant="tertiary"
          className="shrink-0"
          hoverClass="opacity-60"
          onClick={handleClose}
          ariaRole="button"
        >
          <LineIcon name="x" size={taroType.title.fontSize} color="var(--color-muted-foreground)" />
        </Button>
      </View>
      <View style={footerStyle}>
        <Button
          size="default"
          variant="default"
          style={{ minWidth: 84 }}
          hoverClass="opacity-80"
          onClick={handleUpdate}
        >
          <Text style={actionTextStyle}>{t('appUpdate.action')}</Text>
        </Button>
      </View>
    </View>
  )
}

/**
 * 装配出口:在 I18nProvider 之内渲染一次即可。
 * 用 useLaunch 挂 getUpdateManager 监听(幂等),再渲染横幅。
 * (与 app.tsx 内 NetworkStatusHandler / MemoryWarningHandler 同型,launch 回调里挂监听)
 */
function AppUpdateRoot() {
  useLaunch(() => {
    initAppUpdateManager()
  })
  return <AppUpdateBanner />
}

interface CustomerServiceFloatProps {
  visible?: boolean
  /** 'default' = 客服浮标(当前);'commission' = 分佣浮标(对齐 CommissionFloatingIcon) */
  variant?: 'default' | 'commission'
  /** commission variant:佣金金额 */
  commissionAmount?: number
  /** commission variant:点击跳转回调 */
  onCommissionClick?: () => void
  /** 是否可拖拽(默认 true,对齐原项目) */
  draggable?: boolean
  /** 位置本地存储 key(默认 'float-position-default'/'float-position-commission') */
  storageKey?: string
}

interface FloatPosition {
  x: number
  y: number
}

interface TouchPoint {
  clientX: number
  clientY: number
}

interface TouchEventLike {
  touches: TouchPoint[]
  changedTouches: TouchPoint[]
}

const FLOAT_BTN_SIZE = 48
const DRAG_THRESHOLD = 5

/** 读取本地存储的位置,无则返回右下角默认值 */
function readPosition(key: string): FloatPosition {
  try {
    const info = getSystemInfoCompat()
    const saved: unknown = Taro.getStorageSync(key)
    if (saved) {
      const parsed: unknown = typeof saved === 'string' ? JSON.parse(saved) : saved
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>
        const xVal = obj.x
        const yVal = obj.y
        if (typeof xVal === 'number' && typeof yVal === 'number') {
          return { x: xVal, y: yVal }
        }
      }
    }
    return { x: info.windowWidth - 80, y: info.windowHeight - 200 }
  } catch {
    return { x: 200, y: 400 }
  }
}

function CustomerServiceFloat({
  visible = true,
  variant = 'default',
  commissionAmount,
  onCommissionClick,
  draggable = true,
  storageKey,
}: CustomerServiceFloatProps) {
  const [show, setShow] = useState(false)
  const tt = useTt()

  const posKey = storageKey || `float-position-${variant}`
  const [pos, setPos] = useState<FloatPosition>(() => readPosition(posKey))
  const [dragging, setDragging] = useState(false)

  const screenSize = useRef({ width: 375, height: 667 })
  const dragStart = useRef<{ touchX: number; touchY: number; posX: number; posY: number } | null>(
    null,
  )
  const moved = useRef(false)

  useEffect(() => {
    try {
      const info = getSystemInfoCompat()
      screenSize.current = { width: info.windowWidth, height: info.windowHeight }
    } catch {
      // keep defaults
    }
  }, [])

  useEffect(() => {
    if (!visible) {
      setShow(false)
      return
    }
    const currentPage = Taro.getCurrentInstance().router?.path || ''
    const tabBarPaths = [
      'pages/index/index',
      'pages/course/list',
      'pages/live/list',
      'pages/ai/chat',
      'pages/user/index',
    ]
    const normalized = currentPage.startsWith('/') ? currentPage.slice(1) : currentPage
    setShow(!tabBarPaths.includes(normalized))
  }, [visible])

  if (!show) return null

  // Non-draggable default variant: keep original markup (backward compat)
  if (!draggable && variant === 'default') {
    return (
      <View className="cs-float">
        <OpenTypeButton
          size="icon-xl"
          variant="default"

          openType="contact"
          sessionFrom="global_float"
          showMessageCard
          sendMessageTitle={tt('common.customerService', '客服咨询')}
          sendMessagePath="/pages/index/index"
          ariaLabel={tt('common.consult', '咨询')}
        >
          <LineIcon className="cs-float-icon" name="message-circle" size={72} />
        </OpenTypeButton>
      </View>
    )
  }

  const handleTouchStart = (e: unknown) => {
    if (!draggable) return
    const evt = e as TouchEventLike
    const touch = evt.touches[0]
    if (!touch) return
    dragStart.current = {
      touchX: touch.clientX,
      touchY: touch.clientY,
      posX: pos.x,
      posY: pos.y,
    }
    moved.current = false
    setDragging(true)
  }

  const handleTouchMove = (e: unknown) => {
    if (!draggable || !dragStart.current) return
    const evt = e as TouchEventLike
    const touch = evt.touches[0]
    if (!touch) return
    const dx = touch.clientX - dragStart.current.touchX
    const dy = touch.clientY - dragStart.current.touchY
    if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
      moved.current = true
    }
    let nx = dragStart.current.posX + dx
    let ny = dragStart.current.posY + dy
    nx = Math.max(0, Math.min(nx, screenSize.current.width - FLOAT_BTN_SIZE))
    ny = Math.max(0, Math.min(ny, screenSize.current.height - FLOAT_BTN_SIZE))
    setPos({ x: nx, y: ny })
  }

  const handleTouchEnd = () => {
    if (!draggable || !dragStart.current) return
    dragStart.current = null
    setDragging(false)
    // 未拖动(点击)— commission variant 触发跳转回调
    if (!moved.current) {
      if (variant === 'commission' && onCommissionClick) {
        onCommissionClick()
      }
      return
    }
    // 边界吸附:贴左/贴右(根据 x 是否超过屏幕中点)
    const midX = screenSize.current.width / 2
    setPos((prev) => {
      const snappedX =
        prev.x + FLOAT_BTN_SIZE / 2 > midX ? screenSize.current.width - FLOAT_BTN_SIZE : 0
      const next = { x: snappedX, y: prev.y }
      try {
        Taro.setStorageSync(posKey, JSON.stringify(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  const handleTouchCancel = () => {
    dragStart.current = null
    setDragging(false)
    moved.current = false
  }

  const containerStyle: CSSProperties = {
    position: 'fixed',
    left: `${pos.x}px`,
    top: `${pos.y}px`,
    zIndex: 1000,
    opacity: dragging ? 0.85 : 1,
  }

  if (variant === 'commission') {
    return (
      <View
        style={containerStyle}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
      >
        <View
          className="flex flex-col items-center justify-center bg-primary rounded-xl shadow-elevation-lg"
          style={{ width: `${FLOAT_BTN_SIZE}px`, height: `${FLOAT_BTN_SIZE}px` }}
        >
          <LineIcon name="wallet" size="16px" color="var(--color-primary-foreground)" />
          {typeof commissionAmount === 'number' && (
            <Text
              className="text-primary-foreground"
              style={{ fontSize: taroType.badge.fontSize, lineHeight: 1, marginTop: '2px' }}
            >
              ¥{commissionAmount.toFixed(2)}
            </Text>
          )}
        </View>
      </View>
    )
  }

  // Draggable default variant
  return (
    <View
      style={containerStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <OpenTypeButton
        size="icon-xl"
        variant="default"

        openType="contact"
        sessionFrom="global_float"
        showMessageCard
        sendMessageTitle={tt('common.customerService', '客服咨询')}
        sendMessagePath="/pages/index/index"
        ariaLabel={tt('common.consult', '咨询')}
      >
        <LineIcon className="cs-float-icon" name="message-circle" size={72} />
      </OpenTypeButton>
    </View>
  )
}

function App({ children }: PropsWithChildren<unknown>) {
  installNavigationGuard()
  installTaroSilentFailureGuard()
  return (
    <I18nProvider>
      <NetworkStatusHandler />
      <MemoryWarningHandler />
      <ThemeInitHandler />
      <SsoLaunchHandler />
      <UiControlBridgeHandler />
      <UserBroadcastHandler />
      <HostToastLayer />
      <AppUpdateRoot />
      {children}
      <CustomerServiceFloat />
      <FontLoader />
    </I18nProvider>
  )
}

/** 动态加载阿里妈妈方圆体 VF，避免 webpack CSS url() 解析错误 */
function FontLoader() {
  useLaunch(() => {
    if (typeof document === 'undefined') return
    try {
      const style = document.createElement('style')
      style.textContent = `@font-face {
        font-family: 'AlimamaFangYuanTi';
        src: url('/static/fonts/AlimamaFangYuanTiVF-Thin.ttf') format('truetype');
        font-weight: 100 900;
        font-style: normal;
        font-display: block;
      }`
      document.head.appendChild(style)
    } catch {
      // 静默失败
    }
  })
  return null
}

export default App
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
