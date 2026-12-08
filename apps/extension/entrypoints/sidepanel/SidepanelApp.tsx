// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { Bell, Bot, BookOpen, MessageCircle, Settings, User } from 'lucide-react'
import { NavLink, Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import {
  getProfile,
  getUnreadCount,
  logout,
  type AuthUser,
  type LoginResult,
} from '@ihui/api-client'
import { classifyRefreshFailureStatus } from '@ihui/shared/auth/auto-login-policy'
import { PENDING_ROUTE_STORAGE_KEY } from '@ihui/shared/constants'
import {
  initApi,
  getToken,
  getRefreshToken,
  setTokenPair,
  clearAllTokens,
  SESSION_EXPIRED_EVENT,
} from '../../lib/token'
import { startAutoRefresh, scheduleRefreshAlarm, doRefresh } from '../../lib/token-utils'
import {
  NOTIFICATION_STATE_REFRESH_EVENT,
  NOTIFICATION_UNREAD_REFRESH_EVENT,
  TOKEN_STORAGE_KEY,
} from '../../lib/config'
import { useNotificationWebSocket } from '../../lib/use-websocket'
import { useNotificationStateSync } from '../../lib/use-notification-state-sync'
import { NotificationProvider, useNotificationStore } from '../../lib/notification-store'
import { isComponentType } from '../../lib/is-component-type'
import { useI18n } from '../../src/i18n'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@ihui/ui-react'
import LoginPage from './pages/LoginPage'
import ChatPage from './pages/ChatPage'
import ProfilePage from './pages/ProfilePage'
import WalletPage from './pages/WalletPage'
import CoursePage from './pages/CoursePage'
import OrderPage from './pages/OrderPage'
import SettingsPage from './pages/SettingsPage'
import AgentPage from './pages/AgentPage'
import VocabularyPage from './pages/VocabularyPage'
import NotificationPanel from './NotificationPanel'
import AIAppsPage from './pages/AIAppsPage'
import ContentAppsPage from './pages/ContentAppsPage'
import MeAppsPage from './pages/MeAppsPage'
// 侧栏占位路由补全为真实页面(2026-08-21)
import FollowingPage from './pages/FollowingPage'
import FansPage from './pages/FansPage'
import PointsPage from './pages/PointsPage'
import VipPage from './pages/VipPage'
import MemberPage from './pages/MemberPage'
import DistributionPage from './pages/DistributionPage'
import InvitationsPage from './pages/InvitationsPage'
import AboutPage from './pages/AboutPage'
import ContactPage from './pages/ContactPage'
import HelpPage from './pages/HelpPage'
import AgreementPage from './pages/AgreementPage'
import PricingPage from './pages/PricingPage'
// 阶段 1-3 实现的核心页面(2026-07-25)
import DashboardPage from './pages/DashboardPage'
import NotificationsPage from './pages/NotificationsPage'
import FavoritesPage from './pages/FavoritesPage'
import ArticlesPage from './pages/ArticlesPage'
import NewsPage from './pages/NewsPage'
import AnnouncementsPage from './pages/AnnouncementsPage'
import SearchPage from './pages/SearchPage'
import AiSkillsPage from './pages/AiSkillsPage'
import ImageGenPage from './pages/ImageGenPage'
import MemoryPage from './pages/MemoryPage'
// 阶段 4-5 实现的页面(2026-07-25)
import MessagesPage from './pages/MessagesPage'
import AiNewsPage from './pages/AiNewsPage'
import ModelsPage from './pages/ModelsPage'
import ChatHistoryPage from './pages/ChatHistoryPage'
import ChatFavoritesPage from './pages/ChatFavoritesPage'
import ChatTemplatesPage from './pages/ChatTemplatesPage'
// D28 外部会话导入(2026-10-03):侧栏选来源/选文件/预览/逐会话落库
import ConversationImportPage from './pages/ConversationImportPage'
import PlazaPage from './pages/PlazaPage'
import CirclesPage from './pages/CirclesPage'
import TopicsPage from './pages/TopicsPage'
import AsksPage from './pages/AsksPage'

// 5 主 tab(2026-07-25 重构):对话 / AI / 内容 / 我的 / 设置
const TABS = [
  { to: '/chat', labelKey: 'nav.chat', icon: MessageCircle },
  { to: '/ai', labelKey: 'nav.ai', icon: Bot },
  { to: '/content', labelKey: 'nav.content', icon: BookOpen },
  { to: '/me', labelKey: 'nav.me', icon: User },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
]

/**
 * 身份探测失败是否等于「服务端明确否定凭据」。
 * 2026-10-26:判据收编到全仓唯一出口 classifyRefreshFailureStatus——旧实现是端内自写的第二份
 * 判定(裸状态码比较 + 拿 error 文案做正则匹配冒充判据):漏 403、把含"未授权"字样的
 * 瞬时错误(5xx 文案/超时)误判成否定凭据,连带触发下方 clearAllTokens 的销毁通道,
 * 正是扩展端「账号总是要重新登录」的 sidepanel 腿(§0.6 同类判据全仓只许一份)。
 * errorCode 一并透传(REFRESH_TOKEN_STALE = 陈旧副本,服务端未否定 ⇒ 瞬时)。
 */
function isUnauthorized(res: { status?: number; errorCode?: string }): boolean {
  return classifyRefreshFailureStatus(res.status, res.errorCode) === 'rejected'
}

function SidepanelInner() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [ready, setReady] = useState(false)
  const [authed, setAuthed] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setTokenState] = useState<string | null>(null)
  const { connected: wsConnected, lastMessage } = useNotificationWebSocket(token)
  const { addFromWs, unreadCount, setVisible } = useNotificationStore()
  // 未读角标取服务端真相(与 web use-global-notification 同纪律)。本地 store 的 unreadCount
  // 只从本次会话 WS 累积派生,打开侧栏即为 0、且对他端已读/删除无感 ⇒ 不能当角标真相。
  // null = 尚未拿到权威值,此时回退本地派生(不冒充 0);拿到后一律用服务端数。
  const [serverUnread, setServerUnread] = useState<number | null>(null)
  const refreshUnread = useCallback(() => {
    void getUnreadCount()
      .then((res) => {
        if (res.success && res.data) setServerUnread(res.data.notification ?? 0)
      })
      .catch(() => {
        // 静默失败:保留上一次权威值,不把失败冒充 0
      })
  }, [])

  // 他端通知状态翻转(read/read-all/archive/restore/delete/delete-all)走 /ws/broadcast,
  // 与新通知到达帧(/ws/notifications)是两条通道。此前扩展只接了后者 ⇒ 常驻侧栏期间他端
  // 已读/删除后角标停在旧值。这里按帧重拉权威未读数(角标真相),同页列表页重拉走事件,
  // 两者都不靠本地 WS 条目数派生。所有回调 useCallback 稳定,避免 hook 反复重订阅。
  const onNotificationStateEvent = useCallback(() => {
    refreshUnread()
    window.dispatchEvent(new Event(NOTIFICATION_STATE_REFRESH_EVENT))
  }, [refreshUnread])
  const onBroadcastReconnect = useCallback(() => {
    refreshUnread()
    window.dispatchEvent(new Event(NOTIFICATION_STATE_REFRESH_EVENT))
  }, [refreshUnread])
  useNotificationStateSync(token, {
    onStateEvent: onNotificationStateEvent,
    onReconnect: onBroadcastReconnect,
  })

  // 登录态就绪后拉一次权威未读数(覆盖"打开侧栏角标 0"缺口)
  useEffect(() => {
    if (!authed) return
    refreshUnread()
  }, [authed, refreshUnread])

  // 收到新通知 WS 帧后重拉:服务端未读数已变,本地只加条目不重算角标
  useEffect(() => {
    if (!lastMessage) return
    refreshUnread()
  }, [lastMessage, refreshUnread])

  // 同页通知列表标记已读/全部已读后,铃铛立即重拉(单一真相事件名走 config)
  useEffect(() => {
    const onChange = () => refreshUnread()
    window.addEventListener(NOTIFICATION_UNREAD_REFRESH_EVENT, onChange)
    return () => window.removeEventListener(NOTIFICATION_UNREAD_REFRESH_EVENT, onChange)
  }, [refreshUnread])

  useEffect(() => {
    addFromWs(lastMessage)
  }, [lastMessage, addFromWs])

  // 转发 WS 消息到 background,供 agent-control bridge 监听 agent.action 指令
  useEffect(() => {
    if (!lastMessage) return
    void chrome.runtime
      .sendMessage({ type: 'ws.notification', payload: lastMessage })
      .catch(() => {})
  }, [lastMessage])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      await initApi()
      if (cancelled) return
      const storedToken = getToken()
      setTokenState(storedToken)
      setAuthed(!!storedToken)
      if (storedToken) {
        let res = await getProfile()
        if (cancelled) return
        if (!res.success && isUnauthorized(res)) {
          let refreshed = false
          let transient = false
          try {
            refreshed = await doRefresh()
          } catch {
            // 2026-10-09:doRefresh 对瞬时失败(网络/5xx)抛 TransientRefreshError ——
            // 凭据没被服务端否定,不清 token、不翻未登录;落到下方 startAutoRefresh,
            // 由 4 分钟兜底 interval 重试续期。
            transient = true
          }
          if (cancelled) return
          if (refreshed) {
            res = await getProfile()
          } else if (!transient) {
            await clearAllTokens()
            setTokenState(null)
            setAuthed(false)
            setReady(true)
            return
          }
        }
        if (res.success) {
          setUser(res.data)
          const cur = getToken()
          if (cur) scheduleRefreshAlarm(cur)
        }
      }
      startAutoRefresh()
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // 会话彻底失效(401 且续期失败)的统一出口:翻回登录页,让用户有下一步可做。
  // 判据在监听侧读 `authed` 本身 —— 派发侧那一刻 token 可能已被续期失败路径清空,
  // 按"有没有 token"判会把"会话死了"误读成"本来就没登录"。
  useEffect(() => {
    const onSessionExpired = () => {
      if (!authed) return
      setTokenState(null)
      setAuthed(false)
      setUser(null)
    }
    globalThis.addEventListener?.(SESSION_EXPIRED_EVENT, onSessionExpired)
    return () => {
      globalThis.removeEventListener?.(SESSION_EXPIRED_EVENT, onSessionExpired)
    }
  }, [authed])

  // 2026-11-11 DBG-66 收口: 第三方登录在 web 端完成后,background 经 onMessageExternal 把
  // token 对写进 storage.local —— 此刻侧栏还停在登录页(挂载时的探测早已跑完,不会再触发),
  // 没有第二触发点就会"登录成功回扩展仍停在登录页"。盯 token 键的出现直接接管登录态;
  // authed 后取消订阅(登录后的续期写入不走这条路,不产生重复 getProfile)。
  useEffect(() => {
    if (authed) return
    if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) return
    const onChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string,
    ) => {
      if (areaName !== 'local') return
      const v = changes[TOKEN_STORAGE_KEY]?.newValue
      if (typeof v !== 'string' || !v) return
      void (async () => {
        setTokenState(v)
        setAuthed(true)
        scheduleRefreshAlarm(v)
        startAutoRefresh()
        const res = await getProfile()
        if (res.success) setUser(res.data)
      })().catch(() => {})
    }
    chrome.storage.onChanged.addListener(onChanged)
    return () => {
      chrome.storage.onChanged.removeListener(onChanged)
    }
  }, [authed])

  // 监听 popup 通过 chrome.storage.session 写入的 pending route
  useEffect(() => {
    if (!ready || !authed) return
    const tryConsume = () => {
      void chrome.storage.session
        ?.get(PENDING_ROUTE_STORAGE_KEY)
        .then((res) => {
          const route = res[PENDING_ROUTE_STORAGE_KEY]
          if (typeof route === 'string' && route.startsWith('/')) {
            navigate(route, { replace: true })
            void chrome.storage.session?.remove(PENDING_ROUTE_STORAGE_KEY)
          }
        })
        .catch(() => {})
    }
    tryConsume()
    const listener = (msg: { type?: string; payload?: { route?: string } }) => {
      if (msg?.type === 'ws.pending_route' && msg.payload?.route) {
        navigate(msg.payload.route, { replace: true })
        void chrome.storage.session?.remove(PENDING_ROUTE_STORAGE_KEY)
      }
    }
    chrome.runtime.onMessage.addListener(
      listener as Parameters<typeof chrome.runtime.onMessage.addListener>[0],
    )
    return () => {
      chrome.runtime.onMessage.removeListener(
        listener as Parameters<typeof chrome.runtime.onMessage.removeListener>[0],
      )
    }
  }, [ready, authed, navigate])

  const onLoginSuccess = async (result: LoginResult) => {
    await setTokenPair({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
    })
    setTokenState(result.accessToken)
    setAuthed(true)
    scheduleRefreshAlarm(result.accessToken)
    startAutoRefresh()
    const res = await getProfile()
    if (res.success) setUser(res.data)
  }

  const onLogout = async () => {
    await logout(getRefreshToken() || '')
    await clearAllTokens()
    setTokenState(null)
    setAuthed(false)
    setUser(null)
    navigate('/chat', { replace: true })
  }

  if (!ready) {
    return (
      <div className="flex items-center justify-center h-screen text-muted-foreground text-sm">
        {t('common.loading')}
      </div>
    )
  }

  if (!authed) {
    return (
      <div className="flex flex-col h-screen w-full">
        <LoginPage onSuccess={onLoginSuccess} />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen w-full">
      <header className="flex items-center gap-1.5 px-3 py-2.5 bg-card shrink-0">
        <span className="font-semibold text-sm mr-auto">IHUI AI</span>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="relative bg-transparent border-none cursor-pointer p-0.5 text-sm leading-none text-inherit shrink-0 hover:opacity-70"
                onClick={() => setVisible(true)}
                aria-label={t('nav.notifications')}
              >
                <Bell size={16} className="shrink-0" aria-hidden />
                {(serverUnread ?? unreadCount) > 0 ? (
                  <span className="absolute -top-0.5 -right-1 min-w-3.5 h-3.5 px-1 rounded-md bg-destructive text-primary-foreground text-size-badge leading-3.5 text-center font-semibold">
                    {serverUnread ?? unreadCount}
                  </span>
                ) : null}
              </button>
            </TooltipTrigger>
            <TooltipContent>{t('nav.notifications')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${wsConnected ? 'bg-primary' : 'bg-muted-foreground'}`}
                aria-label={
                  wsConnected ? t('notification.connected') : t('notification.disconnected')
                }
              />
            </TooltipTrigger>
            <TooltipContent>
              {wsConnected ? t('notification.connected') : t('notification.disconnected')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <span className="text-xs text-muted-foreground truncate max-w-[80px] md:max-w-[120px]">
          {user?.nickname || ''}
        </span>
      </header>
      <div className="flex flex-1 min-h-0">
        <nav className="flex flex-col shrink-0 w-16 md:w-20 bg-card py-1" aria-label="导航">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }: { isActive: boolean }) =>
                `flex flex-col items-center gap-0.5 py-2.5 px-1 text-size-caption border-l-2 border-transparent no-underline ${
                  isActive
                    ? 'text-primary border-l-brand-accent-deep bg-muted'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                }`
              }
            >
              <span className="text-lg leading-none" aria-hidden>
                {isComponentType(tab.icon) ? <tab.icon size={18} className="shrink-0" /> : tab.icon}
              </span>
              <span className="leading-tight">{t(tab.labelKey)}</span>
            </NavLink>
          ))}
        </nav>
        <main className="flex-1 overflow-auto bg-background">
          <Outlet context={{ onLogout }} />
        </main>
      </div>
      <NotificationPanel />
    </div>
  )
}

/**
 * 旧路由 /agents/:id → /ai/agents/:id 重定向。
 * 注意:React Router 不会对 <Navigate to> 的字符串做参数替换,必须用组件形式拼 URL。
 */
function RedirectAgentDetail() {
  const { id } = useParams()
  return <Navigate to={`/ai/agents/${id ?? ''}`} replace />
}

export default function SidepanelApp() {
  return (
    <NotificationProvider>
      <Routes>
        <Route element={<SidepanelInner />}>
          <Route path="/" element={<Navigate to="/chat" replace />} />
          {/* 对话 */}
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/history" element={<ChatHistoryPage />} />
          <Route path="/chat/favorites" element={<ChatFavoritesPage />} />
          <Route path="/chat/templates" element={<ChatTemplatesPage />} />
          <Route path="/chat/import" element={<ConversationImportPage />} />
          {/* 词汇(独立功能,保留) */}
          <Route path="/vocabulary" element={<VocabularyPage />} />
          {/* 课程(独立功能,保留) */}
          <Route path="/courses" element={<CoursePage />} />
          {/* AI 应用中心 */}
          <Route path="/ai" element={<AIAppsPage />} />
          <Route path="/ai/agents" element={<AgentPage />} />
          <Route path="/ai/agents/:id" element={<AgentPage />} />
          <Route path="/ai/skills" element={<AiSkillsPage />} />
          <Route path="/ai/image-gen" element={<ImageGenPage />} />
          <Route path="/ai/memory" element={<MemoryPage />} />
          <Route path="/ai/news" element={<AiNewsPage />} />
          <Route path="/ai/models" element={<ModelsPage />} />
          {/* 内容中心 */}
          <Route path="/content" element={<ContentAppsPage />} />
          <Route path="/content/articles" element={<ArticlesPage />} />
          <Route path="/content/news" element={<NewsPage />} />
          <Route path="/content/announcements" element={<AnnouncementsPage />} />
          <Route path="/content/search" element={<SearchPage />} />
          <Route path="/content/plaza" element={<PlazaPage />} />
          <Route path="/content/circles" element={<CirclesPage />} />
          <Route path="/content/topics" element={<TopicsPage />} />
          <Route path="/content/asks" element={<AsksPage />} />
          {/* 个人中心 */}
          <Route path="/me" element={<MeAppsPage />} />
          <Route path="/me/dashboard" element={<DashboardPage />} />
          <Route path="/me/notifications" element={<NotificationsPage />} />
          <Route path="/me/messages" element={<MessagesPage />} />
          <Route path="/me/favorites" element={<FavoritesPage />} />
          <Route path="/me/following" element={<FollowingPage />} />
          <Route path="/me/fans" element={<FansPage />} />
          <Route path="/me/points" element={<PointsPage />} />
          <Route path="/me/vip" element={<VipPage />} />
          <Route path="/me/member" element={<MemberPage />} />
          <Route path="/me/distribution" element={<DistributionPage />} />
          <Route path="/me/invitations" element={<InvitationsPage />} />
          <Route path="/me/profile" element={<ProfilePage />} />
          <Route path="/me/wallet" element={<WalletPage />} />
          <Route path="/me/orders" element={<OrderPage />} />
          {/* 设置 */}
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/about" element={<AboutPage />} />
          <Route path="/settings/contact" element={<ContactPage />} />
          <Route path="/settings/help" element={<HelpPage />} />
          <Route path="/settings/agreement" element={<AgreementPage />} />
          <Route path="/settings/pricing" element={<PricingPage />} />
          {/* 旧路由兼容重定向 */}
          <Route path="/agents" element={<Navigate to="/ai/agents" replace />} />
          <Route path="/agents/:id" element={<RedirectAgentDetail />} />
          <Route path="/profile" element={<Navigate to="/me/profile" replace />} />
          <Route path="/wallet" element={<Navigate to="/me/wallet" replace />} />
          <Route path="/orders" element={<Navigate to="/me/orders" replace />} />
          <Route path="*" element={<Navigate to="/chat" replace />} />
        </Route>
      </Routes>
    </NotificationProvider>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
