// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 链名: chain: continuous —— 本文件是桌面端「实时链」的唯一桥接端
// (Rust `window.emit("desktop-*")` → listen → window.dispatchEvent(new CustomEvent(...)))。
// 这条链刻意不带任何 id 与队列:页面尚未挂载监听时事件即丢失,这是投递面的事实而非缺陷,
// 也因此"补发/去重"这类机制不得搬进来(搬进来只会把投递失败伪装成已处理)。
// 断线后可恢复的那条链是 chain: replayable(见 use-agent-control.ts 的 agent.action 指令面),
// 两条链分属不同通道、各由 scripts/check-desktop-event-wiring.mjs 的规则 A–D(接线)与规则 E(分层)看守。

import * as React from 'react'
import {
  isTauri,
  getDesktopAppInfo,
  isWindowMaximized,
  minimizeWindow,
  toggleMaximizeWindow,
  closeWindow,
  ackCloseAsk,
  isAutostartEnabled,
  enableAutostart,
  disableAutostart,
  isTrayAlwaysVisible,
  setTrayAlwaysVisible,
  resetWindowState,
  sendDesktopNotification,
  setTrayStatus,
  setCaptionButtonTheme,
  type DesktopAppInfo,
} from '@/lib/tauri-bridge'
import {
  defaultDesktopPrefs,
  getDesktopPrefs,
  markDesktopPrefsIpcReady,
  normalizeDesktopPrefs,
  setDesktopBadge,
  setDesktopPrefs,
  subscribeDesktopPrefsChanged,
  type DesktopPrefs,
  type DesktopPrefsPatch,
} from '@/lib/desktop-prefs-bridge'
import { logger } from '@/lib/logger'
import { parseDesktopOpenFileDeepLink, requestDesktopOpenedFile } from '@/lib/desktop-open-file'
import { readDocumentColorScheme, subscribeDocumentColorScheme } from './use-document-color-scheme'

/**
 * useDesktop — 客户端(Tauri WebView)能力统一 hook(2026-07-25 立)
 *
 * 封装:
 * - isDesktop:当前是否在 Tauri 客户端运行(非浏览器)
 * - appInfo:客户端应用信息(名称/版本/平台)
 * - isMaximized:主窗口是否最大化(实时同步)
 * - autostartEnabled:开机自启状态(以宿主回读为准)
 * - autostartBusy:自启开关切换中(控件禁用,防连点)
 * - trayAlwaysVisible:托盘图标是否常驻任务栏(2026-09-02 #2 立)
 * - desktopPrefs / desktopPrefsLoading:托盘与关闭行为偏好(2026-09-28 立,桌面设置卡用)
 * - 操作:minimize / toggleMaximize / close / toggleAutostart / toggleTrayAlwaysVisible / resetWindow / notify / updateDesktopPrefs
 *
 * 浏览器环境下 isDesktop=false,所有操作为 no-op,appInfo=null。
 * 组件可根据 isDesktop 决定是否渲染客户端独占 UI。
 */
/** IPC 注入探测的时序参数(与下方 useDesktop 原实现逐字同值,只是搬进共用出口)。 */
const IPC_POLL_INTERVAL_MS = 50
const IPC_POLL_TIMEOUT_MS = 3000

/**
 * useTauriIpcReady — `window.__TAURI_INTERNALS__` 是否已注入。
 *
 * 为什么必须轮询而不是同步判一次:`__TAURI_INTERNALS__` 由 webview 在页面加载后异步注入
 * (本文件 useDesktop 的原注释记的正是这个时机:Windows 上通常 100-500ms)。
 * 同步判定撞上未注入的那一刻,结论就是"这不是桌面端",而且**整个会话再没有第二次机会**。
 *
 * 2026-09-27 立因(真机取证):useDesktopEvents / useDesktopDeepLink / useSystemTheme /
 * useTrayStatus 四个 hook 各自写着 `if (!isTauri()) return`,而 useDesktop 早就为同一个
 * 时机写了 50ms 轮询 —— 两份判据、只有一份抗得住竞态。托盘「退出」点下去 Rust 侧
 * emit 成功而页面无人接收(截图实证:点击后 25s 界面上没有任何退出遮罩),
 * 只能靠 Rust 侧新加的兜底看门狗在 120s 后强退;深链与系统主题同一型静默失效。
 *
 * 浏览器端永远探测不到 ⇒ 恒 false,调用方不注册任何监听,无副作用。
 */
export function useTauriIpcReady(): boolean {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    let cancelled = false
    const start = Date.now()
    const check = () => {
      if (cancelled) return
      if (isTauri()) {
        setReady(true)
        return
      }
      // 超时后保持 false:浏览器端属正常路径,不得 warn(每个页面都会走到这里)
      if (Date.now() - start > IPC_POLL_TIMEOUT_MS) return
      setTimeout(check, IPC_POLL_INTERVAL_MS)
    }
    check()
    return () => {
      cancelled = true
    }
  }, [])
  return ready
}

export function useDesktop() {
  // 2026-07-26 用户反馈(第六次):useState(() => isTauri()) 在静态导出 + Tauri 2.x 异步注入时机下
  //   第一次 render 时 window.__TAURI_INTERNALS__ 尚未注入,isDesktop 始终为 false,
  //   MainShell 标题栏 `isDesktop && (...)` 永不渲染。
  // 修复:用 useState(false) 初始值 + useEffect 异步检测,避免 hydration mismatch。
  // 浏览器端 useEffect 永远检测不到,稳定返回 false,不影响 SSR/CSR 一致性。
  // 2026-07-29:withGlobalTauri 关闭后,__TAURI__ 不再注入,isTauri() 只检查
  //   __TAURI_INTERNALS__,轮询逻辑不变(本就依赖此标识的注入时机)。
  // 2026-09-27:轮询本体搬进 useTauriIpcReady(见其注释),此处语义与取值时机逐字不变。
  const isDesktop = useTauriIpcReady()
  const [appInfo, setAppInfo] = React.useState<DesktopAppInfo | null>(null)
  const [isMaximized, setIsMaximized] = React.useState(false)
  const [autostartEnabled, setAutostartEnabled] = React.useState(false)
  // 自启开关切换中:控件禁用,防连点把 enable/disable 叠成竞态(2026-12-14 立)
  const [autostartBusy, setAutostartBusy] = React.useState(false)
  const [trayAlwaysVisible, setTrayAlwaysVisibleState] = React.useState(true)
  const [loading, setLoading] = React.useState(true)
  // 桌面偏好(2026-09-28 立):初值是默认档,拉到宿主真值前 UI 一律 disabled
  const [desktopPrefs, setDesktopPrefsState] = React.useState<DesktopPrefs>(() =>
    defaultDesktopPrefs(),
  )
  const [desktopPrefsLoading, setDesktopPrefsLoading] = React.useState(true)
  // 这台机器的桌面端**到底有没有**这套偏好命令。读成功 / 收到宿主广播 / 写成功 任一条成立 ⇒ true。
  const [desktopPrefsSupported, setDesktopPrefsSupported] = React.useState(false)

  // 初始化:加载 appInfo + 窗口状态 + 自启状态 + 托盘/关闭偏好
  React.useEffect(() => {
    if (!isDesktop) {
      setLoading(false)
      // 只有"这台机器上根本没有宿主"才把偏好加载态收尾:桌面端首帧 isDesktop 仍是 false
      // (异步注入),此时若一并清掉,控件会在还不知道宿主怎么想的那一帧就被放开,
      // 用户能连点两次 —— busy 那道闸就白写了。
      if (!isTauri()) setDesktopPrefsLoading(false)
      return
    }
    // IPC 确认注入到位 ⇒ 放开 desktop-prefs-bridge 的 invoke 闸门(它不是 hook,判不到时机)
    markDesktopPrefsIpcReady()
    let cancelled = false
    void (async () => {
      try {
        const [info, maximized, autostart, trayVisible, prefs] = await Promise.all([
          getDesktopAppInfo(),
          isWindowMaximized(),
          isAutostartEnabled(),
          isTrayAlwaysVisible().catch(() => true),
          getDesktopPrefs(),
        ])
        if (cancelled) return
        setAppInfo(info)
        setIsMaximized(maximized)
        setAutostartEnabled(autostart)
        setTrayAlwaysVisibleState(trayVisible)
        // null = 宿主问不到:保留默认档而不是编一个"读成功"的样子
        if (prefs) {
          setDesktopPrefsState(prefs)
          // 只有真的从宿主读到过一份偏好,才算"这台机器的桌面端支持这些设置"。
          // 旧安装器(没有 get_desktop_prefs 这条命令)会一直回 null —— 此时界面必须说出来,
          // 而不是拿本地默认档冒充宿主的现状(那正是本票在同步层禁止过的同一型)。
          setDesktopPrefsSupported(true)
        }
      } catch {
        // 忽略桌面 API 错误
      } finally {
        if (!cancelled) {
          setLoading(false)
          setDesktopPrefsLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isDesktop])

  // 宿主侧偏好变了(托盘菜单改主题、在另一处改设置)⇒ 以广播里的有效值刷新本地状态。
  // 走 addEventListener 这一层而不是在 init 里轮询:偏好是事件驱动的,轮询只会把
  // "宿主已经改了"读成"我这里还是旧的"。
  React.useEffect(() => {
    if (!isDesktop) return
    return subscribeDesktopPrefsChanged((prefs) => {
      setDesktopPrefsState(prefs)
      setDesktopPrefsSupported(true)
    })
  }, [isDesktop])

  // 监听窗口最大化状态变化(Resize 事件)
  React.useEffect(() => {
    if (!isDesktop) return
    let cancelled = false
    const onResize = () => {
      void isWindowMaximized()
        .then((m) => {
          if (!cancelled) setIsMaximized(m)
        })
        .catch(() => {})
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelled = true
      window.removeEventListener('resize', onResize)
    }
  }, [isDesktop])

  const minimize = React.useCallback(async () => {
    await minimizeWindow()
  }, [])

  const toggleMaximize = React.useCallback(async () => {
    const next = await toggleMaximizeWindow()
    setIsMaximized(next)
  }, [])

  const close = React.useCallback(async () => {
    await closeWindow()
  }, [])

  /**
   * 切换开机自启,返回宿主回读的真实状态(「null」= 本次没改成,调用方必须提示失败)。
   *
   * 2026-12-14 立:此前"点了就报已启用"不看结果 —— 注册表被组策略拦、旧客户端没有该命令时,
   * 用户看到成功提示而系统里根本没写进去。现在两条路径都回读 isAutostartEnabled:
   * 成功以回读为准(插件 resolve 不等于系统已认账),失败先把本地状态纠回宿主真值再返回 null。
   */
  const toggleAutostart = React.useCallback(async (): Promise<boolean | null> => {
    const next = !autostartEnabled
    setAutostartBusy(true)
    try {
      if (next) await enableAutostart()
      else await disableAutostart()
      const actual = await isAutostartEnabled().catch(() => next)
      setAutostartEnabled(actual)
      return actual
    } catch (err) {
      logger.warn('[desktop] 开机自启切换失败', err)
      const actual = await isAutostartEnabled().catch(() => autostartEnabled)
      setAutostartEnabled(actual)
      return null
    } finally {
      setAutostartBusy(false)
    }
  }, [autostartEnabled])

  /**
   * 切换"托盘图标常驻任务栏"(2026-09-02 #2 立)。
   * 返回切换后的状态,供调用方 toast 提示;旧客户端(未含新命令)回退本地翻转。
   */
  const toggleTrayAlwaysVisible = React.useCallback(async () => {
    const current = await isTrayAlwaysVisible().catch(() => true)
    const next = !current
    try {
      await setTrayAlwaysVisible(next)
    } catch {
      // 旧版本后端无此命令时静默降级(仅本地状态翻转)
    }
    setTrayAlwaysVisibleState(next)
    return next
  }, [])

  const resetWindow = React.useCallback(async () => {
    await resetWindowState()
  }, [])

  /**
   * 写一项桌面偏好,并返回**宿主规范化后的有效偏好**(2026-09-28 立)。
   *
   * 为什么返回的是宿主的值而不是入参:宿主会就地纠正互相冲突的组合(`showTrayIcon=false` 时
   * `closeBehavior` 不可能是 `'hide'`,它给回 `'quit'`)。前端自己算一遍同样的规则,就是在
   * 种第二份真相 —— 两边一旦漂移,设置页显示的和托盘实际行为的会是两件事。
   * 失败(含宿主未就绪)⇒ 返回 null 且**不动本地状态**,调用方据此提示保存失败。
   */
  const updateDesktopPrefs = React.useCallback(
    async (patch: DesktopPrefsPatch): Promise<DesktopPrefs | null> => {
      const effective = await setDesktopPrefs(patch)
      if (!effective) return null
      setDesktopPrefsState(effective)
      // 写成功本身就证明宿主支持这套偏好(首次读取可能因宿主忙而暂时回 null)。
      setDesktopPrefsSupported(true)
      return effective
    },
    [],
  )

  const notify = React.useCallback(async (title: string, body: string) => {
    await sendDesktopNotification(title, body)
  }, [])

  return {
    isDesktop,
    appInfo,
    isMaximized,
    autostartEnabled,
    autostartBusy,
    trayAlwaysVisible,
    loading,
    desktopPrefs,
    desktopPrefsLoading,
    desktopPrefsSupported,
    minimize,
    toggleMaximize,
    close,
    toggleAutostart,
    toggleTrayAlwaysVisible,
    updateDesktopPrefs,
    resetWindow,
    notify,
  }
}

/**
 * useSystemTheme — 监听系统主题(深色/浅色)实时变化(2026-07-27 立,P1-7)
 *
 * - 挂载时一次性获取当前系统主题
 * - 监听 OS 主题切换事件,实时同步
 * - 浏览器端返回 null(无系统主题能力)
 *
 * 用于:主题跟随、与 next-themes setTheme 联动
 *
 * 注意:onSystemThemeChange 返回同步清理函数 `() => void`,非 Promise。
 */

/**
 * useDesktopCaptionTheme — 把网页顶栏的深浅**上报给原生窗控按钮**(2026-10-26 立)
 *
 * 桌面端右上角三个钮由 Rust 分层窗自绘,网页侧同名按钮被注入 CSS 隐藏,
 * 而 Rust 只能按加载地址粗判深浅(线上永远是同一个域名 ⇒ 恒判浅底)。
 * 用户在应用内切暗色时,原生层**结构上看不到这件事** ⇒ 深字画在深底上,
 * 实拍"暗色模式下这几个按钮根本看不清"。命令 `set_caption_button_theme`
 * 早就注册了,但全仓零调用方(这条腿从来没接通)。
 *
 * 事实源取 `<html>` 的 `dark` class MutationObserver,而不是 next-themes 的
 * `resolvedTheme`:
 *  · `resolvedTheme` 在 `theme='system'` 下首帧可能是 undefined,会漏一帧;
 *  · class 才是原生按钮真正压在后面那块像素的成因(顶栏 `dark:bg-shell-panel` 由它驱动),
 *    OS 侧切主题、跨标签页同步、托盘 toggle_theme 三条通路最终都落到同一个 class 翻转上,
 *    这里一个观察者全覆盖。
 * 非 Tauri 环境 `ipcReady` 恒 false ⇒ 不注册观察者、不发 IPC。
 */
export function useDesktopCaptionTheme(): void {
  const ipcReady = useTauriIpcReady()

  React.useEffect(() => {
    if (!ipcReady) return
    // 挂载即同步一次:原生侧建窗时读到的是 slot 里的默认档,首帧必须纠偏。
    const sync = () => {
      void setCaptionButtonTheme(readDocumentColorScheme() === 'dark')
    }
    sync()
    return subscribeDocumentColorScheme(sync)
  }, [ipcReady])
}

/**
 * useDesktopEvents — 监听 Rust 端 emit 的桌面事件(托盘菜单 + 系统级快捷键),
 * 转发为前端已有的 CustomEvent(global-shortcut:* / 主题切换 / 设置跳转等),
 * 复用 use-global-shortcuts.ts 和现有 UI 组件处理逻辑。
 *
 * 2026-07-29 立:配合 Rust 端托盘菜单 7 项 + 系统级快捷键 3 个。
 *
 * 事件来源:
 * - "desktop-tray-action":托盘菜单点击(new_chat/toggle_theme/open_settings/check_update)
 * - "desktop-shortcut":系统级快捷键(new_chat/quick_screenshot)
 * - "desktop-close-requested":宿主问「点关闭按钮要怎么办」(2026-09-28 立,由 CloseChoiceDialog 应答)
 * - "desktop-prefs-changed":宿主侧偏好已变更,payload = 有效偏好(刷新设置页)
 *
 * 转发策略(括号内为**实际消费方**,2026-09-22 补全地图:改派发前务必确认对端真的在监听):
 * - new_chat → global-shortcut:new-chat(SHORTCUT_ROUTES,providers/global-hooks-provider.tsx)
 * - toggle_theme → 下一个主题(next-themes setTheme,通过 CustomEvent 触发)
 *   · desktop-theme-toggle → providers/global-hooks-provider.tsx
 * - open_settings → 路由跳转 /settings
 *   · desktop-open-settings → providers/global-hooks-provider.tsx
 * - check_update → 触发 updater 检查(hooks/use-updater.ts)
 * - quick_screenshot → 触发截图(hooks/use-updater.ts 无关,走 global-shortcut:screenshot
 *   → components/chat/message-input.tsx 的 handleScreenshot)
 *
 * 浏览器端 isTauri()=false,此 hook 不注册监听,无副作用。
 */
/** Rust 侧托盘动作积压的取回命令名 —— 与 lib.rs 的 `TRAY_TAKE_COMMAND`、
 *  `invoke_handler!` 注册项逐字同名(三方一致性由 scripts/check-desktop-event-wiring.mjs 对账)。 */
const TRAY_TAKE_COMMAND = 'take_pending_tray_actions'

/**
 * 托盘动作 → 前端 CustomEvent 的唯一派发出口。
 *
 * 为什么必须抽成一份:它有两个调用面 —— ①实时 `desktop-tray-action` 监听;
 * ②冷启动/页面重载后从 Rust pending 队列补投的那批。两处各写一份 switch 的话,
 * 新增一个托盘动作必然只改一处,另一处静默失效(用户"有的时候有反应、有的时候没有")。
 */
function applyTrayAction(action: string): void {
  switch (action) {
    // 2026-12-04:托盘「AI 总管」与桌面全局热键 Ctrl+Shift+U 投递同一个 CustomEvent,
    // 消费者只有 ai-side-panel 那一处 —— 两条入口一份展开逻辑。
    case 'master':
      window.dispatchEvent(new CustomEvent('global-shortcut:master'))
      break
    case 'new_chat':
      // 复用浏览器内 Ctrl+Shift+N 相同的 CustomEvent
      window.dispatchEvent(new CustomEvent('global-shortcut:new-chat'))
      break
    case 'toggle_theme':
      window.dispatchEvent(new CustomEvent('desktop-theme-toggle'))
      break
    case 'open_settings':
      window.dispatchEvent(new CustomEvent('desktop-open-settings'))
      break
    case 'check_update':
      window.dispatchEvent(new CustomEvent('desktop-check-update'))
      break
    default:
      // 未知动作不得静默:Rust 侧新增菜单项而前端没接,用户点下去就是"没反应"
      logger.warn('[desktop] 未知托盘动作,已忽略:', action)
  }
}

export function useDesktopEvents(): void {
  // 2026-09-27:改判 useTauriIpcReady 而非同步 isTauri() —— 原写法在 IPC 尚未注入的
  // 那一帧挂载时,整个会话都不会注册托盘监听(真机表现:托盘「退出」无人接)。
  const ipcReady = useTauriIpcReady()
  React.useEffect(() => {
    if (!ipcReady) return
    // 与 useDesktop 里同一件事的第二个打点:本 hook 才是常驻的那一个(根 Provider 挂载),
    // 设置页没打开时也必须让 desktop-prefs-bridge 敢发 invoke —— 关闭询问的答复走的就是它。
    markDesktopPrefsIpcReady()
    // 动态 import 避免浏览器端加载 Tauri event API
    let unlistenTray: (() => void) | undefined
    let unlistenShortcut: (() => void) | undefined
    let unlistenCloseRequested: (() => void) | undefined
    let unlistenPrefsChanged: (() => void) | undefined
    let unlistenBeforeClose: (() => void) | undefined
    let cancelled = false
    // 2026-08-02 修复: 异步监听器泄漏 - listen() 异步, cleanup 时可能未完成, unlisten 未赋值导致泄漏
    let pendingPromise: Promise<void> | null = null

    pendingPromise = (async () => {
      // 并行 import 而非串行 await:少一段 chunk 往返就少一段"窗口在、监听未生效"的丢动作窗口期
      const [{ listen }, { invoke }] = await Promise.all([
        import('@tauri-apps/api/event'),
        import('@tauri-apps/api/core'),
      ])
      if (cancelled) return

      // 托盘菜单事件
      unlistenTray = await listen<string>('desktop-tray-action', (event) => {
        applyTrayAction(event.payload)
      })

      // 注册成功之后才取积压:在此之前用户点的托盘菜单被 Rust 侧暂存(不会投给不存在的监听)。
      // 没有这一步时,冷启动/页面重载窗口期内点「新建对话/切换主题/设置/检查更新」会静默消失,
      // 用户只能再点一次 —— 这正是本闸门立项的那一型。
      try {
        const backlog = await invoke<string[]>(TRAY_TAKE_COMMAND)
        for (const action of backlog) applyTrayAction(action)
      } catch (err) {
        // 取不回积压 = 这一段窗口期的托盘动作确实丢了,必须喊出来而不是静默继续
        logger.warn('[desktop] 取回托盘动作积压失败,窗口期内的托盘点击未被补投:', err)
      }

      // 系统级快捷键事件
      unlistenShortcut = await listen<string>('desktop-shortcut', (event) => {
        const action = event.payload
        switch (action) {
          case 'new_chat':
            // 窗口聚焦时浏览器内 keydown 也会触发,前端去重由 use-global-shortcuts 处理
            window.dispatchEvent(new CustomEvent('global-shortcut:new-chat'))
            break
          case 'quick_screenshot':
            // 2026-09-22 修复:原派发 'desktop-quick-screenshot',而全仓无任何
            // addEventListener 监听该事件(Rust Ctrl+Shift+S 因此完全无反应)。
            // 改派发既有的 'global-shortcut:screenshot' —— 与浏览器内 Ctrl+Shift+M
            // 共用同一消费者(message-input.tsx 的 handleScreenshot:文件选择 +
            // 「可直接 Ctrl+V 粘贴」提示),符合"Web 无系统级截图 API,退化为文件选择"
            // 的既定降级策略。注意该消费者随 message-input 生命周期存在,
            // AI 面板未挂载时该快捷键仍为 no-op(属既有设计,非本次回归)。
            window.dispatchEvent(new CustomEvent('global-shortcut:screenshot'))
            break
          case 'master':
            // AI 总管的系统级入口(2026-12-04 立):与窗口内 Ctrl+U 共用一个消费者
            // (ai-side-panel 的 global-shortcut:master),系统级只是多一条触发面 ——
            // 两条入口一条真相,不走第二套展开逻辑。
            window.dispatchEvent(new CustomEvent('global-shortcut:master'))
            break
        }
      })

      // 2026-09-28 立:宿主询问「点关闭按钮要怎么办」。转成 window 事件给
      // CloseChoiceDialog 消费(它负责恰好一次地答复 resolve_close_choice)。
      // 2026-12-30 补 ack 链:Rust 看门狗只在"前端根本没接住询问"时兜底(30s),
      // 一旦这里收到事件就先 ack_close_ask 解除看门狗,把决策时间交还给人 ——
      // 否则用户看弹窗超过 30s / 页面中途自动更新重载,窗口会被兜底直接隐藏。
      unlistenCloseRequested = await listen('desktop-close-requested', () => {
        void ackCloseAsk()
        window.dispatchEvent(new CustomEvent('desktop-close-requested'))
      })
      // 监听注册前若已有一条未 ack 的关窗询问(事件在页面重载窗口期丢了),
      // ack_close_ask 返回 true 并顺手置 acked:这里按同一条 CustomEvent 补投给弹窗,
      // 不再让 Rust 看门狗 30s 后把用户窗口兜底隐藏。旧壳无该命令时静默忽略。
      try {
        const hadPendingCloseAsk = await ackCloseAsk()
        if (hadPendingCloseAsk) {
          window.dispatchEvent(new CustomEvent('desktop-close-requested'))
        }
      } catch {
        // 旧壳没有 ack_close_ask:保持原有实时事件链
      }

      // 宿主侧偏好已变更(托盘改主题 / 在别处改设置)⇒ 归一后原样再派发,
      // 让设置页与托盘显示的是同一份有效值(不在这里改语义、不做本地纠正)
      unlistenPrefsChanged = await listen<unknown>('desktop-prefs-changed', (event) => {
        window.dispatchEvent(
          new CustomEvent('desktop-prefs-changed', {
            detail: normalizeDesktopPrefs(event.payload),
          }),
        )
      })

      // 2026-07-29 #12:窗口关闭前事件,前端保存正在编辑的消息
      unlistenBeforeClose = await listen('desktop-before-close', () => {
        window.dispatchEvent(new CustomEvent('desktop-before-close'))
      })
    })()

    return () => {
      cancelled = true
      unlistenTray?.()
      unlistenShortcut?.()
      unlistenCloseRequested?.()
      unlistenPrefsChanged?.()
      unlistenBeforeClose?.()
      // listen 尚未完成时, 等待完成后立即清理
      pendingPromise?.then(() => {
        unlistenTray?.()
        unlistenShortcut?.()
        unlistenCloseRequested?.()
        unlistenPrefsChanged?.()
        unlistenBeforeClose?.()
      })
    }
  }, [ipcReady])
}

/** Rust 侧深链积压的取回命令名 —— 与 lib.rs 的 `DEEP_LINK_TAKE_COMMAND`、
 *  `invoke_handler!` 注册项逐字同名(三方一致性由 scripts/check-desktop-event-wiring.mjs G 组对账)。 */
const DEEP_LINK_TAKE_COMMAND = 'take_pending_deep_links'

/**
 * useDesktopDeepLink — 监听 desktop deep-link 事件,自动完成 SSO 登录闭环(2026-08-01 立)。
 *
 * 流程:
 * - Rust on_deeplink 捕获 `ihui://sso?sso_code=xxx` → emit "desktop-deep-link" 事件
 * - 本 hook 监听事件 → 调 handleDesktopDeepLink 解析 code + 换 token + 持久化
 *
 * 2026-09-26 A10C-1「未就绪不丢,就绪后补投」(冷启动必丢登录码的根治):
 * Rust 派发深链的时刻**早于**本 hook 注册监听的时刻(页面加载 + hydration + 动态 chunk),
 * 旧写法把外部浏览器/IM 回跳的 sso_code 丢在窗口期里(用户表现:点链接回 App 后登录转圈/无反应)。
 * 现:① 三个动态 chunk 并行拉取(窗口期从两段串行压到一段);② **listen() 注册成功之后立刻**
 * invoke 取回 Rust 侧积压,喂进与实时事件**同一条**处理链 `deliverDeepLinkUrl`,不另开第二条路径;
 * ③ "同一 URL 不重复处理"由 Rust 侧「取即清」保证 —— 本 hook 刻意不建去重集,
 * 那等于把实时链改造成隐形重放链(守门 check-desktop-event-wiring 规则 E1 拦的正是一型)。
 * 处理链只在真成功后 dispatch `desktop-sso-success`;失败一律留一行 warn(不得静默)。
 *
 * 浏览器端 isTauri()=false,本 hook 不注册监听,无副作用。
 */
/**
 * `ihui://open?path=/admin/...` —— 桌面端启动直达指定管理页(2026-11-29 立)。
 *
 * 用途:生产机开机后由启动项拉起桌面端并直接落到"数据大屏"的部署与启动进度页。
 * 安全边界:只接受 `ihui://open`、只接受站内 `/admin/` 开头的绝对路径,拒绝 `//`
 * 与协议跳转 —— 深链可被任意程序触发,不能变成开放重定向。
 */
function navigateFromDesktopDeepLink(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (u.protocol !== 'ihui:') return false
    if (u.hostname !== 'open') return false
    const path = (u.searchParams.get('path') ?? '').trim()
    if (!path || !path.startsWith('/admin/')) return false
    if (path.startsWith('//')) return false
    if (`${window.location.pathname}${window.location.search}` === path) return true
    window.location.assign(path)
    return true
  } catch {
    return false
  }
}

export function useDesktopDeepLink(): void {
  const ipcReady = useTauriIpcReady()
  React.useEffect(() => {
    if (!ipcReady) return
    let unlistenDeepLink: (() => void) | undefined
    let cancelled = false
    // 2026-08-02 修复: 异步监听器泄漏 - listen() 异步, cleanup 时可能未完成, unlisten 未赋值导致泄漏
    let pendingPromise: Promise<void> | null = null

    pendingPromise = (async () => {
      // 并行 import 而非串行 await:少一段 chunk 往返就少一段"窗口在、监听未生效"的丢码窗口期
      const [{ listen }, { invoke }, { handleDesktopDeepLink }] = await Promise.all([
        import('@tauri-apps/api/event'),
        import('@tauri-apps/api/core'),
        // 动态 import 避免浏览器端加载 desktop bridge 模块
        import('@/lib/sso-desktop-bridge'),
      ])
      if (cancelled) return

      unlistenDeepLink = await listen<string>('desktop-deep-link', (event) => {
        void deliverDeepLinkUrl(event.payload)
      })

      // 注册成功之后才取积压:在此之前的抵达都被 Rust 侧暂存(不会投给不存在的监听)
      try {
        const backlog = await invoke<string[]>(DEEP_LINK_TAKE_COMMAND)
        for (const url of backlog) {
          await deliverDeepLinkUrl(url)
        }
      } catch (err) {
        // 取不回积压 = 这一次冷启动的登录码仍然会丢,必须喊出来而不是静默继续
        logger.warn('[desktop] 取回深链积压失败,本次冷启动的深链未被补投:', err)
      }

      // 函数声明(整体提升)而非 const:监听回调可能在下面语句执行前就被触发
      async function deliverDeepLinkUrl(raw: string | undefined): Promise<void> {
        const url = (raw ?? '').trim()
        if (!url) return
        // 先判管理页直达:这类深链不是 SSO,处理成功就结束;不能被后面的 code 提取吞掉。
        if (navigateFromDesktopDeepLink(url)) return
        // 系统文件关联唤起:交给全局统一办公查看器打开,同样不是 SSO。
        const openedFile = parseDesktopOpenFileDeepLink(url)
        if (openedFile) {
          requestDesktopOpenedFile(openedFile)
          return
        }
        const ok = await handleDesktopDeepLink(url)
        if (ok) {
          window.dispatchEvent(new CustomEvent('desktop-sso-success'))
        } else {
          // 不打 URL 本体:其中 sso_code 是一次性凭据,不该进控制台/日志(§5e 同源要求)
          logger.warn('[desktop] deep-link 未被处理(无 sso_code 或 exchange 失败),已跳过')
        }
      }
    })()

    return () => {
      cancelled = true
      unlistenDeepLink?.()
      // listen 尚未完成时, 等待完成后立即清理
      pendingPromise?.then(() => {
        unlistenDeepLink?.()
      })
    }
  }, [ipcReady])
}

/**
 * useTrayStatus — 根据聊天状态自动切换托盘 tooltip(2026-07-29 #10 立)。
 *
 * 监听:
 * - chat.isStreaming → "thinking"(AI 正在生成回复)
 * - notification.unreadCount > 0 → "new_message"(有未读消息)
 * - 两者都无 → "idle"
 *
 * 优先级:thinking > new_message > idle
 * 浏览器端 isTauri()=false,setTrayStatus 为 no-op,无副作用。
 *
 * 2026-09-28 同批:未读**条数**一并推给宿主的徽章通道(set_desktop_badge,签名收 u32)。
 * tooltip 与徽章是两个宿主能力,但判定来源同一处(unreadCount),所以在这里一次性报过去;
 * 0 与"要不要真的画"都由宿主裁定(它手里才有 `unreadBadge` 那一档)—— 前端不再抄一份开关判断。
 *
 * 2026-11-18:tooltip 也带上同一个条数(Rust 侧拼成"N 条未读")。此前 tooltip 只说
 * "有新消息",与角标上的数字各说各的 —— 两处必须同源,否则用户看到的就是两套口径。
 */
export function useTrayStatus(isStreaming: boolean, unreadCount: number): void {
  const ipcReady = useTauriIpcReady()
  React.useEffect(() => {
    if (!ipcReady) return
    // 2026-12-22:本 hook 有自己的 IPC 轮询,可能比 useDesktopEvents 先判定就绪;
    // 不先放开闸门的话,setDesktopBadge 会以「未就绪」静默跳过,任务栏角标要等下一次未读数变化才出现。
    markDesktopPrefsIpcReady()
    if (isStreaming) {
      void setTrayStatus('thinking', unreadCount)
    } else if (unreadCount > 0) {
      void setTrayStatus('new_message', unreadCount)
    } else {
      void setTrayStatus('idle', 0)
    }
    void setDesktopBadge(unreadCount)
  }, [ipcReady, isStreaming, unreadCount])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
