// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { rnRadius } from '@ihui/design-tokens'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useTranslations } from 'next-intl'
import { useRouteAnalytics } from '@/hooks/use-route-analytics'
import { useRum } from '@/hooks/use-rum'
import { useGlobalShortcuts } from '@/hooks/use-global-shortcuts'
import { useGlobalNotification } from '@/hooks/use-global-notification'
import { useNotificationRingtone } from '@/hooks/use-notification-ringtone'
import { useConversationBroadcastSync } from '@/hooks/use-conversation-broadcast-sync'
import { useNotificationStateSync } from '@/hooks/use-notification-state-sync'
import { usePreferenceSyncOnLogin } from '@/hooks/use-ringtone-preference'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import {
  useDesktopEvents,
  useDesktopDeepLink,
  useTrayStatus,
  useDesktopCaptionTheme,
} from '@/hooks/use-desktop'
import { useAgentControl } from '@/hooks/use-agent-control'
import { useImeCompositionGuard } from '@/hooks/use-ime-composition-guard'
import { useUiControlBridge } from '@/hooks/use-ui-control-bridge'
import { useNativePushRegister } from '@/hooks/use-native-push'
import { DesktopOpenedFileHost } from '@/components/desktop/desktop-opened-file-host'
import { DesktopVoiceWakeHost } from '@/components/chat/desktop-voice-wake-host'
import { AiCursorOverlay } from '@/components/common/ai-cursor-overlay'
const CommandPalette = dynamic(
  () => import('@/components/layout/CommandPalette').then((m) => m.CommandPalette),
  { ssr: false },
)
// 性能:以下均为无首屏可见性的全局挂件,拆出首屏核心包并在首帧稳定后空闲挂载,
// 避免把它们(及其查询/轮询)塞进每页首屏水合与请求风暴。
const CloseChoiceDialog = dynamic(
  () => import('@/components/common/CloseChoiceDialog').then((m) => m.CloseChoiceDialog),
  { ssr: false, loading: () => null },
)
const DailyCheckInPrompt = dynamic(
  () => import('@/components/common/DailyCheckInPrompt').then((m) => m.DailyCheckInPrompt),
  { ssr: false, loading: () => null },
)
// O37/O38 全站 AI 接力(2026-12-03 立):登录态翻转后把失败页/空态留下的待续上下文交给 AI。
// 性能:只拉独立轻量续接器,避免首页把整套 ai-assist 诊断/计划卡模块一并加载。
const AiAssistResumer = dynamic(
  () => import('@/components/ai/ai-assist-resumer').then((m) => m.AiAssistResumer),
  { ssr: false, loading: () => null },
)
const MasterGlobalNotifier = dynamic(
  () => import('@/components/master/MasterGlobalNotifier').then((m) => m.MasterGlobalNotifier),
  { ssr: false, loading: () => null },
)
import { useChatStore } from '@/stores/chat'
import { hydrateAiPanelStore } from '@/stores/ai-panel'
import { useAuthStore } from '@/stores/auth'
import { useNotificationStore } from '@/stores/notification'
import { normalizeUnreadCount } from '@ihui/shared/ui/unread-badge-spec'
import { storePendingHudAsk } from '@/lib/desktop-hud-ask'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { appVersionGateCheck } from '@/lib/app-version-gate'
import { TapTarget } from '@ihui/ui-react'

/** 设置页路由。桌面端托盘「打开设置」与 Ctrl+Shift+, 快捷键共用同一入口。 */
const SETTINGS_PATH = '/settings'

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number
  cancelIdleCallback?: (id: number) => void
}

/** 浮层层栈 id(见 @/lib/overlay-stack):Ctrl+/ 帮助面板是全页最上层 */
const SHORTCUT_HELP_OVERLAY_ID = 'global-shortcut-help-panel'

// (2026-10-23 摘除)Ctrl+K 命令面板曾有"Radix 协作桥"(pushOverlay('global-command-palette')):
// 该桥建于 Dialog 家族内建层栈注册(use-esc-stack mergeEscStackRef)之前。内建注册落地后,
// 桥接的 passive effect 反而晚于 Content 的 ref push 入栈,把自家 Content 压成"非栈顶",
// guardEscKeyDown 拦死 Radix dismiss ⇒ 命令面板 Esc 永远关不掉(单层/叠层均中招,
// e2e/overlay-stack-esc.spec.ts 真机取证)。Radix 侧 Esc 注册已由内建机制自理,桥不再需要。

const SHORTCUT_ROUTES: Record<string, string> = {
  'global-shortcut:search': '/search',
  // 裸 /chat 已由服务端 307 回首页；新对话快捷键先由 ai-side-panel 就地展开面板并重置会话，
  // 这里只需把用户带回首页，不再把 /chat 当作站内落点。
  'global-shortcut:new-chat': '/',
  'global-shortcut:open-drama': '/drama',
  // 2026-07-30 用户规则:"可以做快捷键 组合键 你深度思考分析设计去做好"
  // Ctrl+, 直接打开设置(VS Code 标准,最高频入口,免命令面板搜索)
  'global-shortcut:open-settings': SETTINGS_PATH,
}

/** 快捷键描述 i18n 静态映射(1-6):帮助面板(Ctrl+/)原先展示
 * use-global-shortcuts DEFAULT_SHORTCUTS 的硬编码中文 description,未走 i18n,
 * 现统一经 `shortcutHelp.desc.<key>` 解析(与 DEFAULT_SHORTCUTS 的 key 一一对应)。
 */
const SHORTCUT_DESC_KEYS: Record<string, string> = {
  'Ctrl+K': 'desc.ctrlK',
  'Ctrl+P': 'desc.ctrlP',
  'Ctrl+Shift+K': 'desc.ctrlShiftK',
  'Ctrl+Shift+N': 'desc.ctrlShiftN',
  'Ctrl+/': 'desc.ctrlSlash',
  // 键名跟随 chord:短剧编辑器原为 Ctrl+Shift+D,与 IDE debug 视图撞键后改绑 Ctrl+Alt+D
  // (见 use-global-shortcuts.ts 注释)。i18n 描述键 desc.ctrlShiftD 是标识符,不随 chord 改名。
  'Ctrl+Alt+D': 'desc.ctrlShiftD',
  'Ctrl+Shift+P': 'desc.ctrlShiftP',
  // 2026-09-22:chord 改绑(Ctrl+, → Ctrl+Shift+,,让位 IDE 设置视图),i18n 描述键名
  // desc.ctrlComma 是标识符不随 chord 改名(同 desc.ctrlShiftD 的先例)。
  'Ctrl+Shift+,': 'desc.ctrlComma',
  // 缺键的行会回显 DEFAULT_SHORTCUTS 里硬编码的中文 description(非中文语言下漏翻译),
  // 故注册表新增 chord 必须同时补本表 + 5 语言 desc。
  'Ctrl+Shift+/': 'desc.ctrlShiftSlash',
  'Ctrl+Shift+U': 'desc.ctrlShiftU',
  'Ctrl+Shift+M': 'desc.ctrlShiftM',
  // 2026-12-04:Ctrl+U 唤起 AI 总管。只补描述、不进上面的 SHORTCUT_ROUTES ——
  // 唤起是"就地开面板"不是"跳路由"(处理器在 ai-side-panel),本表管的是帮助面板回显。
  'Ctrl+U': 'desc.ctrlU',
  // 2026-11-19:Ctrl+1~5 的 desc 行随 2026-11-16 用户定档一并摘除 —— ChatMode 手动切换已下线
  // (use-global-shortcuts.ts 注册表里那五条 chord 同时删掉),本表若仍留着这五行就是
  // "声明了却没有任何处理器"的悬空描述(守门 69 判「声明未绑 — 缺陷」)。
  // 顺带纠一处假对账:此前 Ctrl+1~3 之所以没被判红,是门把 permission-mode-popover /
  // RichTextEditor 里**别的功能**的 mod+1~3 当成了它们的处理器(宽松匹配),不是真的绑上了。
  'Ctrl+Alt+V': 'desc.ctrlAltV',
  'Ctrl+Alt+B': 'desc.ctrlAltB',
  'Ctrl+Alt+H': 'desc.ctrlAltH',
}

/**
 * 全局 Hooks Provider：在根 Layout 挂载全局副作用 hooks。
 *
 * - useRouteAnalytics：路由变化自动埋点（page_view / page_time / route_change）
 * - useRum：客户端 RUM（默认关闭；同意后采集首屏/错误，30s 或 20 条批量上报）
 * - useGlobalShortcuts：全局快捷键监听（Ctrl+K 命令面板 / Ctrl+P 搜索 / Ctrl+Shift+N 新对话 / Ctrl+/ 帮助 /
 *   Ctrl+Shift+P 视图切换命令面板 / Ctrl+, 打开设置）
 * - useGlobalNotification：登录后自动连接 WebSocket 通知,写入 notification store(各 UI 组件按需订阅)
 * - 主题跨标签页同步:监听 storage 事件,当其他标签页切换主题时,本标签页通过 next-themes setTheme 跟随
 *
 * 帮助面板（Ctrl+/ 触发）以最简 overlay 呈现，避免引入额外依赖。
 */
/**
 * 整站级广播消费单挂点：会话元数据同步 + 通知状态翻转同步只挂这一次。
 * 放在独立叶子组件里，状态变化不会引起 GlobalHooksProvider 及其子树重渲染。
 */
function BroadcastSyncBridge() {
  useConversationBroadcastSync()
  useNotificationStateSync()
  return null
}

/**
 * 托盘/任务栏角标桥(浏览器端 no-op,仅 Tauri 生效)。
 * 独立叶子订阅流式状态与未读数,避免数字变化把 GlobalHooksProvider 及其子树整体重渲染。
 */
function TrayStatusBridge() {
  const trayStreaming = useChatStore((s) => s.isStreaming)
  const trayNotificationUnread = useNotificationStore((s) => s.unreadCount)
  const trayAuthed = useAuthStore((s) => s.isAuthenticated)
  const trayUnread = trayAuthed ? normalizeUnreadCount(trayNotificationUnread) : 0
  useTrayStatus(trayStreaming, trayUnread)
  return null
}

/**
 * 首屏稳定后再挂载的非可见全局挂件(签到弹窗/总管轻通知/AI 接力)。
 * 等首帧水合与关键请求落定后由空闲回调拉起,切换登录态或路由不重置挂载时机。
 */
function DeferredGlobalWidgets() {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    let cancelled = false
    const enable = () => {
      if (!cancelled) setReady(true)
    }
    const idleWindow = window as IdleCallbackWindow
    let idleId: number | undefined
    const timer = window.setTimeout(() => {
      if (cancelled) return
      if (typeof idleWindow.requestIdleCallback === 'function') {
        idleId = idleWindow.requestIdleCallback(enable, { timeout: 1800 })
      } else {
        enable()
      }
    }, 350)
    return () => {
      cancelled = true
      if (timer !== undefined) window.clearTimeout(timer)
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId)
    }
  }, [])
  if (!ready) return null
  return (
    <>
      <AiAssistResumer />
      <MasterGlobalNotifier />
      <DailyCheckInPrompt />
    </>
  )
}

export function GlobalHooksProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations('chat')
  // 桌面协作条 HUD 本地口令未命中时,把原话带到对话输入框;不在对话页则先存下再跳过去。
  React.useEffect(() => {
    const onHudAsk = (event: Event) => {
      const detail = (event as CustomEvent<{ text?: string; autoSend?: boolean }>).detail
      const text = detail?.text?.trim()
      if (!text) return
      if (!pathname?.startsWith('/chat')) {
        storePendingHudAsk(text, detail?.autoSend === true)
        router.push('/chat')
      }
    }
    window.addEventListener('ihui:hud-ask', onHudAsk)
    return () => window.removeEventListener('ihui:hud-ask', onHudAsk)
  }, [pathname, router])
  // 2026-12-20 首屏 0ms 显示：AI 面板 store 延迟到挂载后再恢复持久化偏好，
  // 保证 SSR 与首次水合都渲染真实面板；这里覆盖所有路由（含独立浮窗页）。
  React.useEffect(() => {
    void hydrateAiPanelStore()
  }, [])
  // 性能修复(2026-07-25):useRouteAnalytics 现在是纯副作用 hook,不再返回 currentPath,
  // 避免本 Provider 因路由变化重渲染导致 <CommandPalette> + help panel 连锁重渲染。
  useRouteAnalytics()
  // 同型根因 S-02:组合态 Enter/逗号在捕获阶段统一拦截,避免各输入框逐个漏判
  useImeCompositionGuard()
  // 客户端 RUM（默认关闭，显式同意后才采集/上报）：首屏 + 未捕获异常 + 页面隐藏时 flush。
  // 接入说明见 apps/web/src/lib/rum/index.ts 与 hooks/use-rum.ts。
  useRum()
  const { showHelpPanel, toggleHelpPanel, shortcuts } = useGlobalShortcuts()
  const tHelp = useTranslations('shortcutHelp')
  // 1-6:帮助面板 Esc 关闭(原先只能点击外部关闭)
  // 2026-09-22:接入浮层层栈 —— Ctrl+/ 面板是全页最上层,打开时下层的弹层(权限弹层/
  // context ring 等)不得一起被一次 Esc 关掉。
  React.useEffect(() => {
    if (!showHelpPanel) return
    pushOverlay(SHORTCUT_HELP_OVERLAY_ID)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!isTopOverlay(SHORTCUT_HELP_OVERLAY_ID)) return
        e.preventDefault()
        toggleHelpPanel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      popOverlay(SHORTCUT_HELP_OVERLAY_ID)
      window.removeEventListener('keydown', onKey)
    }
  }, [showHelpPanel, toggleHelpPanel])
  // 激活全局通知 WS 连接 + 通知 store(未登录时自动 no-op,登录后自动连接)
  useGlobalNotification()
  // 全局通知响铃:登录后收到用户可见通知帧即播所选铃声(与上一行同层,整站只挂一次,避免双响)
  useNotificationRingtone()
  // 登录后单次拉取服务端声音/铃声偏好校正本地;没进过设置页的换设备用户也跟随后端
  usePreferenceSyncOnLogin()
  // 应用启动时从 Cookie 恢复登录态(modal 模式 + mock cookie + 真后端 token 三种路径)
  // ready 仅供子组件读 useAuthBootstrap().ready 用,这里只是触发副作用
  useAuthBootstrap()
  // 桌面端事件监听:托盘菜单 + 系统级快捷键(浏览器端 no-op,仅在 Tauri 环境注册监听)
  useDesktopEvents()
  // 桌面端 deep-link 监听:ihui:// scheme 回调,自动完成 SSO 闭环(浏览器端 no-op)
  useDesktopDeepLink()
  // 原生窗控按钮深浅同步(2026-10-26 立,浏览器端 no-op):右上角三个钮是 Rust
  // 分层窗自绘、网页同名按钮被 CSS 隐藏,Rust 侧只看得到加载地址、看不到用户主题。
  // 不在此处挂,暗色模式下原生按钮就是"深字压深底"(用户实拍"根本看不清")。
  useDesktopCaptionTheme()
  // 桌面端 agent-control 桥:上报 computer 能力 + 消费 agent.action 推送(浏览器端 no-op)
  useAgentControl()
  // 托盘 tooltip + 任务栏未读徽章(2026-07-29 立的 useTrayStatus **一直没有挂载点**,
  // 2026-09-28 的「未读提醒」开关也挂在这条链上 —— 不在此处挂,设置项就是能拨但永远不亮)。
  // 2026-12-22 李总定档:任务栏角标必须与用户头像右上角角标**同一数字** ——
  // 只读 `useNotificationStore.unreadCount`,不再叠加站内消息 `message` 或总管待确认数。
  // 订阅下沉到 TrayStatusBridge(见上方),避免未读/流式状态变化带动整个 Provider 重渲染。
  // Web 端 UI 控制桥:上报 endpoint:'web' 能力 + 消费 agent.action(category:'ui')指令,
  // 让 AI 经 web_ui_* 工具操作本站页面(Tauri 端 no-op,让位 useAgentControl)
  useUiControlBridge()
  // App 端(Capacitor 壳)推送令牌注册:登录后监听 FCM registration 并上报设备注册表
  // (浏览器端 no-op,window.Capacitor 不存在;详见 use-native-push.ts)
  useNativePushRegister()
  // G-700 接线:app-version 强更策略闸门的启动消费点(声明面此前零消费者)。
  // 启动即拉 /api/app-version/check-update,按 minimumVersion/forceUpdate 判定强更;
  // 决策经 window CustomEvent('app-version-gate:decision') 广播给 UI 钩子,
  // 端点失败 fail-open 不拦启动(详见 lib/app-version-gate.ts 头注)。
  React.useEffect(() => {
    let cancelled = false
    const run = () => {
      if (!cancelled) void appVersionGateCheck()
    }
    const idleWindow = window as IdleCallbackWindow
    let idleId: number | undefined
    const timer = window.setTimeout(() => {
      if (cancelled) return
      if (typeof idleWindow.requestIdleCallback === 'function') {
        idleId = idleWindow.requestIdleCallback(run, { timeout: 1800 })
      } else {
        run()
      }
    }, 350)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId)
    }
  }, [])
  const { resolvedTheme, setTheme } = useTheme()
  const [showCommandPalette, setShowCommandPalette] = React.useState(false)

  // 主题跨标签页同步:其他标签页修改 localStorage('theme')时,通过 setTheme 跟随
  // next-themes 自带 localStorage 持久化但不监听 storage 事件,需手动桥接。
  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'theme' || !e.newValue) return
      setTheme(e.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [setTheme])

  React.useEffect(() => {
    const openChatHandler = () => setShowCommandPalette(true)
    window.addEventListener('global-shortcut:open-chat', openChatHandler)

    // 2026-09-09 1-6 键盘优先交互统一:Ctrl+Shift+P(open-plus)不再打开
    // GlobalTopBar Plus 九宫格弹窗,而是打开统一 CommandPalette(命令注册表单一事实源,
    // 21 项命令 + MRU)。Plus 按钮的鼠标点击弹窗保留(GlobalTopBar 内部状态)。
    window.addEventListener('global-shortcut:open-plus', openChatHandler)

    // inline-edit 兜底:若收到事件时焦点已离开 Monaco(竞态),回退到命令面板
    const inlineEditFallback = () => {
      const active = document.activeElement
      if (!active?.closest('.monaco-editor')) {
        window.dispatchEvent(new CustomEvent('global-shortcut:open-chat'))
      }
    }
    window.addEventListener('global-shortcut:inline-edit', inlineEditFallback)

    const handlers: Array<[string, () => void]> = Object.entries(SHORTCUT_ROUTES).map(
      ([event, path]) => {
        const handler = () => {
          if (window.location.pathname === path) return
          router.push(path)
        }
        window.addEventListener(event, handler)
        return [event, handler]
      },
    )
    return () => {
      window.removeEventListener('global-shortcut:open-chat', openChatHandler)
      window.removeEventListener('global-shortcut:open-plus', openChatHandler)
      window.removeEventListener('global-shortcut:inline-edit', inlineEditFallback)
      for (const [event, handler] of handlers) {
        window.removeEventListener(event, handler)
      }
    }
  }, [router, t])

  // 桌面端托盘菜单「切换主题 / 打开设置」的消费点(2026-09-22 修复)
  //
  // 根因(全仓 grep 实证):use-desktop.ts 的 useDesktopEvents 把 Rust emit 的
  // `desktop-tray-action` 转成 5 个 CustomEvent,其中 3 个有消费者:
  //   new_chat     → global-shortcut:new-chat → SHORTCUT_ROUTES(本文件)
  //   check_update → desktop-check-update     → use-updater.ts
  // (2026-09-27:原 `quit → desktop-quit-request → use-quit-update-guard.ts` 一行随该链一并移除 ——
  //  托盘退出改由 Rust 侧立即执行,见 5637972f4)
  // 唯独 `desktop-theme-toggle` 与 `desktop-open-settings` 全仓零 addEventListener:
  // dispatch 成功但无副作用 → 用户侧表现为"点击完全没反应"。Rust 侧
  // `let _ = window.emit(...)` 又把错误吞掉,日志也查不到。
  //
  // 落点选在根 Provider:根级 hydration 即生效,不依赖深层组件挂载。
  React.useEffect(() => {
    const onToggleTheme = () => {
      // 承继 SidebarUserRow.handleToggleTheme 的底层加固:以 <html>.dark class 为
      // 事实源取对立面,规避 system 主题尚未解析完成(resolvedTheme === undefined)
      // 时"首次点击切错方向 / 要点两次"的时序问题。
      const isDarkNow =
        document.documentElement.classList.contains('dark') || resolvedTheme === 'dark'
      setTheme(isDarkNow ? 'light' : 'dark')
    }
    const onOpenSettings = () => {
      // 已在设置页时无需重复 push:Rust 侧已完成 show + set_focus,窗口会被唤起。
      if (window.location.pathname === SETTINGS_PATH) return
      router.push(SETTINGS_PATH)
    }
    window.addEventListener('desktop-theme-toggle', onToggleTheme)
    window.addEventListener('desktop-open-settings', onOpenSettings)
    return () => {
      window.removeEventListener('desktop-theme-toggle', onToggleTheme)
      window.removeEventListener('desktop-open-settings', onOpenSettings)
    }
  }, [router, resolvedTheme, setTheme])

  return (
    <>
      {children}
      <BroadcastSyncBridge />
      <TrayStatusBridge />
      <DesktopOpenedFileHost />
      <DesktopVoiceWakeHost />
      <AiCursorOverlay />
      <CloseChoiceDialog />
      {/* 非可见全局挂件(AI 接力/总管轻通知/每日签到)待首屏稳定后空闲挂载 */}
      <DeferredGlobalWidgets />
      {showCommandPalette && (
        <CommandPalette open={showCommandPalette} onOpenChange={setShowCommandPalette} />
      )}
      {showHelpPanel && (
        <TapTarget asChild><div
          role="presentation"
          // Esc 无层栈协议真机逐层断言的把手(见 e2e/overlay-stack-esc.spec.ts)
          data-testid="shortcut-help-overlay"
          // className 的 fixed/inset-0 是给 modal-overlay-watcher 的选择器认的:
          // 该 watcher 只遍历 [class~="fixed"][class~="inset-0"] 候选,纯内联 style 写的全屏遮罩
          // 会被漏检 ⇒ 本面板打开期间三按钮不被等效压暗(全站模态都压、唯独它不压,视觉不一致)。
          // 值与下方内联 style 同源(position:fixed / inset:0),内联值仍权威,此处仅补选择器标记。
          className="fixed inset-0"
          onClick={(e) => {
            if (e.target === e.currentTarget) toggleHelpPanel()
          }}
          onKeyDown={(e) => {
            // 与上方 window 监听同一守卫:非栈顶时不得关闭(focus 落在容器时的兜底路径)
            if (e.key === 'Escape' && isTopOverlay(SHORTCUT_HELP_OVERLAY_ID)) toggleHelpPanel()
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 'var(--z-notification)',
            background: 'rgba(0, 0, 0, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tHelp('title')}
            style={{
              background: 'var(--color-background, #fff)',
              color: 'var(--color-foreground, #000)',
              borderRadius: rnRadius.xl,
              padding: '24px 32px',
              minWidth: 320,
              maxWidth: 480,
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            }}
          >
            <h3
              style={{
                margin: '0 0 16px',
                fontSize: 'var(--text-title)',
                fontWeight: 'var(--font-weight-semibold)',
              }}
            >
              {tHelp('title')}
            </h3>
            <ul className="m-0 grid list-none gap-2 p-0">
              {shortcuts
                .filter((s) => s.active)
                .map((s) => {
                  const descKey = SHORTCUT_DESC_KEYS[s.key]
                  return (
                    <li
                      key={s.key}
                      className="flex justify-between gap-6"
                      style={{ fontSize: 'var(--text-body)' }}
                    >
                      <span style={{ opacity: 0.7 }}>
                        {descKey ? tHelp(descKey) : (s.description ?? s.key)}
                      </span>
                      <code style={{ fontSize: 'var(--text-label)', opacity: 0.9 }}>{s.key}</code>
                    </li>
                  )
                })}
            </ul>
            <p
              style={{
                margin: '16px 0 0',
                fontSize: 'var(--text-label)',
                opacity: 0.5,
                textAlign: 'center',
              }}
            >
              {tHelp('closeHint')}
            </p>
          </div>
        </div></TapTarget>
      )}
      {/* 性能修复:删除 debug span(data-current-path=currentPath),
          原本仅用于调试,却是 usePathname 订阅链路的唯一消费点,触发整 provider 重渲染。 */}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
