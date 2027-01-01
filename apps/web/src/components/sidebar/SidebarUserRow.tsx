// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useNavigateWithProgress } from '@/stores/navigation'
import { useTranslations } from 'next-intl'
import { useTheme } from 'next-themes'
import {
  LogIn,
  User,
  Settings,
  Crown,
  LogOut,
  Bell,
  Download,
  Coins,
  Check,
  Info,
  Palette,
  Gift,
  UserPlus,
  RefreshCw,
} from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { cn } from '@/lib/utils'
import {
  SIDEBAR_MENU_LIST_CLASS,
  SIDEBAR_MENU_POPUP_ITEM_CLASS,
  SIDEBAR_MENU_POPUP_LIST_CLASS,
} from '@/lib/nav-styles'
import { useAuthStore } from '@/stores/auth'
import { useLoginDialogStore } from '@/stores/login-dialog'
import { useMounted } from '@/hooks/use-mounted'
import { useLanguageStore, type LanguagePreference } from '@/stores/language'
import { useAppearanceStore } from '@/stores/appearance-settings'
import { applySkinChoice, resolveSkinChoice } from '@/lib/theme-skins'
import { useNotificationStore } from '@/stores/notification'
import { useAnalytics } from '@/hooks/use-analytics'
import { useDownloadTrack } from '@ihui/shared/hooks'
import { formatDateOnly, formatTimeOnly } from '@/lib/date-utils'
import { DOWNLOADS, isDownloadAvailable, isExternalDownloadHref } from '@/lib/downloads'
import { liveEntryView } from '@/config/downloads-live-meta'
import { useLiveDownloads } from '@/hooks/use-live-downloads'
import { Avatar } from '@/components/data/Avatar'
import { UpdateReadyMini } from '@/components/common/UpdateReadyMini'
import { Dropdown, Modal, type DropdownItem } from '@/components/feedback'
import { NOTICE_TYPE_META } from '@/components/feature-center/notice-type-meta'
import type {
  NoticeItem,
  PendingDecisionView,
} from '@/components/feature-center/NotificationCenter'
import { buildNoticeDetail, readNoticeSessionId } from '@ihui/shared/notifications'
import { LANGUAGES } from './nav-data'
// 2026-12-20 首屏瘦身:通知中心/全文弹窗默认关闭,原先静态 import 会把它们连同
// 编辑器等低频模块打进首屏公共分包(实测约 30 万字节)。改为打开时才加载并挂载。
const NotificationCenter = dynamic(
  () => import('@/components/feature-center/NotificationCenter').then((m) => m.NotificationCenter),
  { ssr: false, loading: () => null },
)
const NoticeDetailDialog = dynamic(
  () => import('@/components/feature-center/NoticeDetailDialog').then((m) => m.NoticeDetailDialog),
  { ssr: false, loading: () => null },
)
// 2026-11-29:折叠条(收回态)底部动作组,与头像菜单同源派生,治「60px 条下半部一片空白」
import { SidebarRailActions, type SidebarRailAction } from './SidebarRailActions'
import {
  formatFxStatusLine,
  getActiveCurrency,
  getSelectedCurrency,
  setSelectedCurrency,
  type CurrencyCode,
} from '@/lib/display-currency'
import { useExchangeRates } from '@/hooks/use-exchange-rates'
import { useChatStore } from '@/stores/chat'
import { useAiPanelStore } from '@/stores/ai-panel'
import {
  deleteAllNotifications,
  deleteNotification,
  getNotifications,
  getUnreadCount,
  listPendingDecisions,
  markAllNotificationsRead,
  markNotificationRead,
} from '@ihui/api-client'
import { UnreadCountBadge } from '@ihui/ui-react'
import {
  masterPendingKindKey,
  normalizeMasterPendingQueue,
  type MasterPendingItem,
} from '@ihui/shared/utils/master-pending'
import { masterApi } from '@/components/master/master-api'
// 2026-12-15 李总实报「头像菜单里没有检查更新」:桌面壳版本由 update_v2 管,
// 这里只做同一套检查的第二个入口 —— 与托盘「检查更新」派发同一个事件,
// 不另写一份下载/重启逻辑。
import { isTauri, openExternalUrl, updateV2Check, updateV2Ready } from '@/lib/tauri-bridge'
import { createDesktopXiaofangMenuItems } from './sidebar-desktop-xiaofang'
import { SidebarMenuItem } from './SidebarMenuItem'

/**
 * 2026-11-27:深链 id 判据已收口到 @ihui/shared/notifications(readNoticeSessionId),
 * 与 RN/小程序/消息页共用一份实现,端内不再各写一版。
 */

/** 二级菜单里的消息时间:当天只显示时分,跨天显示日期(时区口径由 date-utils 统一)。 */
function formatNoticeTime(iso: string): string {
  const day = formatDateOnly(iso)
  return day === formatDateOnly(new Date()) ? formatTimeOnly(iso) : day
}

/** 消息类型视觉档的唯一实现已上移到 feature-center 的 NOTICE_TYPE_META:
 *  侧栏二级菜单、通知中心、详情弹窗三处共用,新增类型时只改一处。 */

/** 展示货币选项(业务中文;与 CurrencySwitcher 同源顺序,菜单里用子菜单 + 勾选表示当前项) */
const CURRENCY_OPTIONS: Array<{
  code: CurrencyCode
  labelKey: 'currency.usd' | 'currency.cny' | 'currency.usdt'
}> = [
  { code: 'USD', labelKey: 'currency.usd' },
  { code: 'CNY', labelKey: 'currency.cny' },
  { code: 'USDT', labelKey: 'currency.usdt' },
]

/** 外观子菜单的百分比档位 — 与设置页连续滑块共用同一字段,菜单只做快捷档(不新增状态)。
 *  文字大小 = 对话字号(chatFontScale),界面缩放 = 全站字号档(uiScale),两者互不覆盖。 */
const CHAT_FONT_OPTIONS = [90, 100, 110, 125, 140] as const
const UI_SCALE_OPTIONS = [90, 100, 110, 120, 130, 140] as const

/** 字体 / 内容宽度档位:labelKey 与设置页 appearanceSettings 同源(改档位两端同时生效) */
const FONT_OPTIONS = [
  { value: 'system', labelKey: 'fontFamilySystem' },
  { value: 'sans', labelKey: 'fontFamilySans' },
  { value: 'serif', labelKey: 'fontFamilySerif' },
  { value: 'mono', labelKey: 'fontFamilyMono' },
] as const
const CONTENT_WIDTH_OPTIONS = [
  { value: 'narrow', labelKey: 'widthNarrow' },
  { value: 'standard', labelKey: 'widthStandard' },
  { value: 'wide', labelKey: 'widthWide' },
  { value: 'xwide', labelKey: 'widthXWide' },
  { value: 'full', labelKey: 'widthFull' },
] as const

/** 侧边栏底部用户区:头像 + 用户名 + 下拉菜单。
 *  2026-09-21 用户要求(分组式工具菜单):原 SidebarActions 底部 5 按钮
 *  (语言 / 下载客户端 / 站内消息 / 主题切换 / 设置)全部收进本菜单,
 *  侧边栏底部只保留用户行;未登录态镜像同一套工具项 + 登录项。 */
export function SidebarUserRow({
  collapsed,
  onCloseMobile,
}: {
  collapsed: boolean
  onCloseMobile: () => void
}) {
  const t = useTranslations('nav')
  const tPending = useTranslations('masterPending')
  const tPendingRef = React.useRef(tPending)
  tPendingRef.current = tPending
  const tfx = useTranslations('fxStatus')
  const tc = useTranslations('common')
  const tm = useTranslations('messageDetail')
  const ts = useTranslations('settings')
  const ta = useTranslations('appearanceSettings')
  const navigate = useNavigateWithProgress()
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const logout = useAuthStore((s) => s.logout)
  const { locale, preference, setLocale, setSystemPreference } = useLanguageStore()
  // 展示货币:auto 时按生效币种勾选(菜单每次打开重新渲染,读取模块级偏好即可)
  const selectedDisplayCurrency = getSelectedCurrency()
  const effectiveDisplayCurrency = getActiveCurrency()
  // 订阅参考汇率快照,菜单标题显示“周末休市/源降级”,不把参考价说成实时价
  const { data: fxRates } = useExchangeRates()
  const fxStatusLine = formatFxStatusLine(fxRates, (key, values) => tfx(key, values))
  const isCurrencyActive = (code: CurrencyCode) =>
    selectedDisplayCurrency === 'auto'
      ? effectiveDisplayCurrency === code
      : selectedDisplayCurrency === code
  const { theme, setTheme } = useTheme()
  // 外观偏好:菜单直接读写与设置页同一份 store(不落第二份状态)
  const appearance = useAppearanceStore()
  const notifications = useNotificationStore((s) => s.notifications)
  const unreadCount = useNotificationStore((s) => s.unreadCount)
  const unreadMessageCount = useNotificationStore((s) => s.unreadMessageCount)
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead)
  const markAsRead = useNotificationStore((s) => s.markAsRead)
  const hydrateNotifications = useNotificationStore((s) => s.hydrateNotifications)
  const deleteByIds = useNotificationStore((s) => s.deleteByIds)
  const clearAll = useNotificationStore((s) => s.clearAll)
  const setUnreadCounts = useNotificationStore((s) => s.setUnreadCounts)
  const { trackClick } = useAnalytics()
  const trackDownload = useDownloadTrack()
  // 下载栏的版本号/落点改由运行期真值投影(/downloads.json);取不到时保持构建期底稿
  const liveDownloads = useLiveDownloads()
  // hydration-safe: 首屏按"未登录"渲染,挂载后才显示真实态,避免 SSR/CSR 不一致
  const mounted = useMounted()
  const showAuthed = mounted && isAuthenticated
  const [msgOpen, setMsgOpen] = React.useState(false)
  /** 站内消息预览列表是否已拉取:只在用户第一次打开消息菜单时取一次,不拖首屏。 */
  const notificationsLoadedRef = React.useRef(false)
  /** 2026-11-27 可视回归补:头像菜单必须受控关闭。
   *  Radix DropdownMenu 默认 modal=true，点二级菜单条目后若菜单还开着，
   *  它自己的遮罩会把刚打开的全文弹窗压成半透明且点不到。 */
  const [menuOpen, setMenuOpen] = React.useState(false)
  /** 2026-11-27 三端统一:点消息条目 = 打开全文弹窗(不再只标已读、也不是只有带深链的才跳走)。
   *  二级菜单与通知中心共用这一个状态,弹窗内再给「复制 / 查看会话」。 */
  const [detailNotice, setDetailNotice] = React.useState<NoticeItem | null>(null)
  /** 桌面壳当前版本(菜单里「检查更新」右侧的值)。浏览器端恒为 null ⇒ 该项不渲染。 */
  const [desktopVersion, setDesktopVersion] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!mounted || !isTauri()) return
    let alive = true
    // update_v2 的 ready 探针只读本地 state.json,不打网络 —— 拿 current 即可
    void updateV2Ready()
      .then((s) => {
        if (alive && s.current) setDesktopVersion(s.current)
      })
      .catch(() => {
        // 取不到版本不影响其余菜单:该项退化为只显示标题
      })
    return () => {
      alive = false
    }
  }, [mounted])

  // D193 决策收件箱装车链(2026-09-30):打开站内消息弹窗 → 只读取数 → 渲染"待我决策"区。
  // null = 未取数/取数中(整区隐藏);[] = 取数失败或确实为空(渲染空态,只读查询不打扰)。
  const [pendingDecisions, setPendingDecisions] = React.useState<PendingDecisionView[] | null>(null)
  React.useEffect(() => {
    if (!msgOpen) return
    let cancelled = false
    // Y1-Q2-01：待决策区聚合统一队列（审批单/记忆确认/删除预检/取消定时）+ 运行中决策。
    // 旧接口继续保留给运行时决策兜底；统一队列覆盖 registry/master 两类，成功即优先展示。
    const fetchUnified = (): Promise<MasterPendingItem[]> =>
      masterApi<unknown>('/api/master/pending-decisions?limit=8')
        .then((raw) => {
          const queue = normalizeMasterPendingQueue(raw)
          return queue ? queue.items.filter((item) => item.source !== 'runtime') : []
        })
        .catch(() => [])
    Promise.all([listPendingDecisions().catch(() => null), fetchUnified()])
      .then(([legacy, unified]) => {
        if (cancelled) return
        const runtime: PendingDecisionView[] = legacy?.success
          ? (legacy.data.items ?? []).map((item) => ({
              id: item.id,
              threadId: item.threadId,
              type: item.type,
              summary: item.summary,
              createdAt: item.createdAt,
            }))
          : []
        const confirmable: PendingDecisionView[] = unified.map((item) => ({
          id: item.id,
          threadId: item.sessionId ?? null,
          type: item.kind,
          typeLabel: tPendingRef.current(masterPendingKindKey(item.kind) as never),
          summary: item.summary ? `${item.title} · ${item.summary}` : item.title,
          createdAt: item.createdAt,
          href: '/master/approvals',
        }))
        setPendingDecisions([...confirmable, ...runtime])
      })
      .catch(() => {
        // 静默落空态:收件箱是只读增强,失败不弹任何打扰
        if (!cancelled) setPendingDecisions([])
      })
    return () => {
      cancelled = true
    }
  }, [msgOpen])

  // 2026-11-11:站内消息二级菜单要显示"真实内容",但 store 此前只接 WS 推送、
  // 从不拉服务端列表 —— 角标有数字、菜单却恒为空。首屏不预取(17KB 列表会拖慢所有页面),
  // 延后到空闲 1.2s 或用户打开头像/消息菜单时再拉一次并缓存;角标仍以服务端 unread-count 为准(hydrateNotifications 不重算计数)。
  React.useEffect(() => {
    if (!showAuthed || notificationsLoadedRef.current) return
    let cancelled = false
    const fetchPreview = () => {
      if (cancelled || notificationsLoadedRef.current) return
      getNotifications({ page: 1, pageSize: 20 })
        .then((res) => {
          if (cancelled || !res.success || !res.data?.list) return
          notificationsLoadedRef.current = true
          hydrateNotifications(res.data.list)
        })
        .catch(() => {
          // 静默失败:消息预览是增强项,拉取失败不影响侧栏其余功能
        })
    }
    if (menuOpen || msgOpen) {
      fetchPreview()
      return () => {
        cancelled = true
      }
    }
    const timer = window.setTimeout(fetchPreview, 1200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [showAuthed, menuOpen, msgOpen, hydrateNotifications])

  // 点击待决策条目:有 threadId → 切会话(与 sidebar-chat-history handleSelect 同机制);
  // 无 threadId → 只开面板。随后开 AI 面板 + 关弹窗 + 收起移动端侧栏。
  const setConversationId = useChatStore((s) => s.setConversationId)
  const openPanel = useAiPanelStore((s) => s.openPanel)
  const handleDecisionItemClick = (item: PendingDecisionView) => {
    setMsgOpen(false)
    onCloseMobile()
    if (item.href) {
      navigate(item.href)
      return
    }
    if (item.threadId) setConversationId(item.threadId)
    openPanel()
  }

  const handleLogout = () => {
    logout()
    useLoginDialogStore.getState().open('login')
  }

  /**
   * 手动检查更新(2026-12-15 李总要求头像菜单里能点)。
   *
   * 与托盘「检查更新」的区别:托盘只 dispatch 事件交给常驻的 useUpdateReady 静默跑,
   * 用户点完看不到任何反馈;菜单是"用户主动问一句",必须当场回答结果。
   * 因此这里先自己 check 一次拿结论弹 toast,只有真有新版本才把后续
   * 下载/重启交回常驻 hook(同一个 desktop-check-update 事件),避免两套逻辑。
   */
  const handleCheckUpdate = async () => {
    if (!isTauri()) return
    try {
      const s = await updateV2Check()
      if (s.kind === 'update' && s.available) {
        toast.success(t('update.available', { version: s.available }), {
          description: t('update.availableDesc'),
          duration: 5000,
        })
        window.dispatchEvent(new CustomEvent('desktop-check-update'))
        return
      }
      if (s.kind === 'rollback' && s.available) {
        toast.info(t('update.rollback', { version: s.available }), {
          description: t('update.rollbackDesc'),
          duration: 5000,
        })
        window.dispatchEvent(new CustomEvent('desktop-check-update'))
        return
      }
      toast.success(t('update.latest'), {
        description: s.current ? t('update.current', { version: s.current }) : undefined,
        duration: 3000,
      })
    } catch {
      toast.error(t('update.failed'), { description: t('update.failedDesc'), duration: 4000 })
    }
  }

  // 语言切换:store 更新 → I18nProvider 重新渲染 → NextIntlClientProvider 拿到新 locale+messages。
  // 2026-12-30:新增「跟随系统」选项;判断是否当前项看 preference 而非 locale(否则系统偏好下
  // 当前解析语言和显式项会同时打勾),显式选择写 locale_source=user,跟随系统写 system。
  const handleLocaleChange = (code: LanguagePreference) => {
    if (code === preference) return
    if (code === 'system') {
      setSystemPreference()
      return
    }
    // setLocale 内部会镜像写带来源标记的 `locale` cookie 供 SSR 首帧取用(见 @/lib/locale-cookie)
    setLocale(code)
  }

  // 主题:与设置页「主题」卡同一份五选一(随系统/珍珠白/曜石黑/樱花粉/水墨山河),
  // 生效判定与写入都走 theme-skins 的共享实现 —— 菜单只是同一开关的快捷入口。
  const skinChoice = resolveSkinChoice(appearance.customTheme, theme)
  const skinOptions = [
    { id: 'system' as const, labelKey: 'themeSkinDefault' },
    { id: 'pearl' as const, labelKey: 'themeSkinPearl' },
    { id: 'obsidian' as const, labelKey: 'themeSkinObsidian' },
    { id: 'pink' as const, labelKey: 'presetBuiltinPink' },
    { id: 'ink' as const, labelKey: 'presetBuiltinInk' },
  ] as const
  const applySkin = (choice: (typeof skinOptions)[number]['id']) =>
    applySkinChoice(choice, {
      update: appearance.update,
      setTheme,
      customTheme: appearance.customTheme,
    })

  // store 中的 NotificationItem 映射为 NotificationCenter 所需的 NoticeItem
  const noticeItems: NoticeItem[] = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    description: n.content,
    type: n.type === 'warning' || n.type === 'error' || n.type === 'success' ? n.type : 'info',
    read: n.isRead,
    createdAt: n.createdAt,
    // G2 结果推送(2026-10-30):保留原始 type + 会话深链 —— WS 载荷的 data.sessionId
    // 经 shared 适配器透传到 payload,侧栏据此渲染「查看会话」。
    rawType: n.type,
    sessionId: readNoticeSessionId(n.payload ?? n.data),
  }))

  /** 点「查看会话」:切到该会话 + 关弹窗 + 回首页聊天 + 收起移动端侧栏。 */
  const handleNoticeSessionLink = (sessionId: string) => {
    setConversationId(sessionId)
    setMsgOpen(false)
    // 侧栏是全局壳:用户可能正停在 /settings 等非聊天页,只 setConversationId 会看起来"没反应"。
    navigate('/')
    onCloseMobile()
  }

  /**
   * 2026-11-11 用户反馈:点「全部已读」后红点又回来 —— 旧实现只改本地 store,
   * 服务端仍是未读,重新挂载时 unread-count / 列表快照把红点原样拉回。
   * 这里改为双写:先乐观更新本地(即时反馈),再落服务端(刷新后不回潮)。
   */
  const handleMarkAllRead = async () => {
    const snapshot = useNotificationStore.getState().notifications
    const snapshotUnread = useNotificationStore.getState().unreadCount
    markAllAsRead()
    try {
      const res = await markAllNotificationsRead()
      if (!res.success) throw new Error(res.error || 'mark all read failed')
    } catch {
      // 2026-12-30 修复:服务端落库失败时回滚本地列表与角标,并给出可见提示,
      // 避免「点完红点当场消失、下次拉取又全部回来」的假成功。
      hydrateNotifications(snapshot)
      setUnreadCounts({ notifications: snapshotUnread, messages: unreadMessageCount })
      toast.error(ts('operationFailedRetry'))
    }
  }

  /** 单条已读同样双写,否则刷新后该条红点复活;失败回滚列表与角标并给出可见提示 */
  const handleNoticeRead = async (id: string) => {
    const snapshot = useNotificationStore.getState().notifications
    const snapshotUnread = useNotificationStore.getState().unreadCount
    markAsRead(id)
    try {
      const res = await markNotificationRead(id)
      if (!res.success) throw new Error(res.error || 'mark notification read failed')
    } catch {
      hydrateNotifications(snapshot)
      setUnreadCounts({ notifications: snapshotUnread, messages: unreadMessageCount })
      toast.error(ts('operationFailedRetry'))
    }
  }

  /**
   * 单条删除:先关详情、乐观移除,再落服务端。失败回滚整份快照并给出可见提示,
   * 不能出现「弹窗关了、服务端还留着、刷新后消息又回来」的假成功。
   */
  const handleNoticeDelete = async (id: string) => {
    const snapshot = useNotificationStore.getState().notifications
    const snapshotUnread = useNotificationStore.getState().unreadCount
    const wasUnread = snapshot.some((n) => n.id === id && !n.isRead)
    setDetailNotice(null)
    deleteByIds([id])
    setUnreadCounts({
      notifications: Math.max(0, snapshotUnread - (wasUnread ? 1 : 0)),
      messages: unreadMessageCount,
    })
    try {
      const res = await deleteNotification(id)
      if (!res.success) throw new Error(res.error || 'delete notification failed')
      // 角标以服务端为准,本地乐观值只负责即时反馈
      void getUnreadCount()
        .then((count) => {
          if (!count.success) return
          setUnreadCounts({
            notifications: count.data.notification,
            messages: count.data.message,
          })
        })
        .catch(() => {})
    } catch {
      hydrateNotifications(snapshot)
      setUnreadCounts({ notifications: snapshotUnread, messages: unreadMessageCount })
      toast.error(tm('deleteFailed'))
    }
  }

  /** 一键删除全部:与全部已读同一条双写口径,失败回滚整份列表与角标。 */
  const handleDeleteAll = async () => {
    const snapshot = useNotificationStore.getState().notifications
    const snapshotUnread = useNotificationStore.getState().unreadCount
    setDetailNotice(null)
    clearAll()
    try {
      const res = await deleteAllNotifications()
      if (!res.success) throw new Error(res.error || 'delete all notifications failed')
    } catch {
      hydrateNotifications(snapshot)
      setUnreadCounts({ notifications: snapshotUnread, messages: unreadMessageCount })
      toast.error(tm('deleteFailed'))
    }
  }

  // 2026-11-11 用户要求:悬停「站内消息」直接展开二级菜单显示消息内容,
  // 不必先点开完整通知弹窗。最多取最近 6 条(store 已是最新在前),
  // 点击条目 = 标记已读 + 打开全文弹窗(2026-11-27 用户口径:点消息必须能看到全文);
  // 底部「查看全部通知」进入完整通知中心。
  // 2026-11-11 二次改:列表行按飞书消息列表样式 —— 圆形类型图标 + 加粗标题/灰色摘要 + 右侧时间与未读红点。
  const messagePreviewItems: DropdownItem[] = noticeItems.slice(0, 6).map((n) => {
    const Meta = NOTICE_TYPE_META[n.type]
    const Icon = Meta.icon
    return {
      key: `notice-${n.id}`,
      // 富内容预览卡保留自然行高，但行间距与主菜单统一走浮层容器 4px 节奏
      itemClassName: 'h-auto items-start rounded-md px-2.5 py-2 font-[weight:inherit]',
      label: (
        <span className="flex w-full min-w-0 items-start gap-2.5">
          <span
            className={cn(
              'mt-[calc(var(--spacing-2xs)_-_1px)] flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
              Meta.tone,
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-body',
                  n.read ? 'text-foreground/70' : 'font-medium text-foreground',
                )}
              >
                {n.title}
              </span>
              <span className="shrink-0 text-caption tabular-nums text-muted-foreground">
                {formatNoticeTime(n.createdAt)}
              </span>
            </span>
            {n.description && (
              <span className="mt-0.5 block truncate text-label text-muted-foreground">
                {n.description}
              </span>
            )}
          </span>
          <span
            className={cn(
              'mt-2 h-1.5 w-1.5 shrink-0 rounded-full',
              !n.read ? 'bg-red-500' : 'bg-transparent',
            )}
          />
        </span>
      ),
      onSelect: () => {
        // 先关头像菜单：DropdownMenu 的 modal 遮罩不能压住全文弹窗。
        setMenuOpen(false)
        handleNoticeRead(n.id)
        // 二级菜单点击语义(2026-11-27 用户口径):就地看全文,不再"点一下只变已读"。
        setDetailNotice(n)
      },
    }
  })

  /** 子菜单父项右侧的当前值:不展开也能看见"现在是什么档" */
  const subValue = (value: string) => (
    <span className="pr-1 text-label text-muted-foreground">{value}</span>
  )
  /** 子菜单选项的当前项勾选 */
  const checkMark = (active: boolean) => (active ? <Check className="h-4 w-4" /> : null)

  const fontFamilyLabelKey =
    FONT_OPTIONS.find((o) => o.value === appearance.fontFamily)?.labelKey ?? 'fontFamilySystem'
  const contentWidthLabelKey =
    CONTENT_WIDTH_OPTIONS.find((o) => o.value === appearance.contentWidth)?.labelKey ??
    'widthStandard'

  // 未读数字角标统一走 @ihui/ui-react 的 UnreadCountBadge + @ihui/shared 的封顶口径
  // (2026-12-22 李总定档:头像右上角、站内消息菜单项 trailing、Windows 任务栏 overlay
  // 三处同数字/同封顶/同后端字段 notification,1–999 原样、超过 999 显示 999+)。
  // 工具项(2026-09-21 迁入):站内消息(未读徽标 + 二级菜单预览)/ 显示货币 / 下载客户端。
  // 2026-11-27 用户要求按分组式头像菜单整理:语言/明暗不再单列,统一收进「外观」子菜单。
  const messagesItem: DropdownItem = {
    key: 'messages',
    label: t('messages'),
    icon: Bell,
    trailing: unreadCount > 0 ? <UnreadCountBadge count={unreadCount} /> : null,
    contentClassName: 'w-80 p-2',
    // 空态也要保留「查看全部通知」入口 —— 绝不能因为没拉到条目就把整条消息入口做成死路。
    children: [
      ...(messagePreviewItems.length > 0
        ? messagePreviewItems
        : [
            {
              key: 'messages-empty',
              // 不设 disabled:空态只是占位文案,禁用态的半透明反而更脏
              itemClassName:
                'h-auto cursor-default justify-center px-2.5 py-6 font-[weight:inherit] text-label text-muted-foreground focus:bg-transparent',
              label: (
                <span className="flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5" />
                  {t('messagesEmpty')}
                </span>
              ),
            } as DropdownItem,
          ]),
      {
        key: 'messages-view-all',
        // 底部入口做成整块分隔式 footer:去掉圆角，行高/字号/间距与其余菜单行同源（36px + 4px）
        itemClassName: 'justify-center rounded-none text-muted-foreground',
        label: t('messagesViewAll'),
        onSelect: () => {
          setMenuOpen(false)
          setMsgOpen(true)
        },
      },
      {
        key: 'messages-notification-center',
        // 2026-12-22 李总要求「别丢功能」:顶部标签栏原铃铛直达的是 /notifications 完整通知中心
        // (分类/归档/列表时间线),铃铛去掉后在这里补回直达入口,弹窗入口(查看全部通知)保持不变。
        itemClassName: 'justify-center rounded-none text-muted-foreground',
        label: t('notificationCenter'),
        onSelect: () => {
          setMenuOpen(false)
          onCloseMobile()
          navigate('/notifications')
        },
      },
    ],
  }

  const currencyItem: DropdownItem = {
    key: 'displayCurrency',
    // 业务中文:币种代码放括号里,避免只显示 USD/CNY 让非技术用户看不懂
    label: t('currency.label', { status: fxStatusLine }),
    icon: Coins,
    children: CURRENCY_OPTIONS.map(({ code, labelKey }) => ({
      key: `currency-${code}`,
      label: t(labelKey),
      trailing: isCurrencyActive(code) ? <Check className="h-4 w-4" /> : null,
      onSelect: () => setSelectedCurrency(code),
    })),
  }

  const downloadItem: DropdownItem = {
    key: 'downloadClient',
    label: t('downloadClient'),
    icon: Download,
    children: DOWNLOADS.map((dl) => {
      // 运行期真值优先,判据单源 = downloads-live-meta 的 liveEntryView(与详情页 mergeLiveMeta 同规则);
      // 取不到时照旧用构建期底稿 —— 这条腿挂掉的可见表现必须是"版本号旧一格",不是"整栏点不动"
      const liveView = liveEntryView(liveDownloads?.[dl.platform], dl.href)
      const href = liveView.href
      const version = liveView.version ?? dl.version
      const available = isDownloadAvailable(dl.platform) || liveView.hasLiveAsset
      const isExternal = isExternalDownloadHref(href)
      return {
        key: `download-${dl.platform}`,
        icon: dl.icon,
        disabled: !available,
        // 两行版本信息保留自然高度，不被统一 36px 行高裁切
        itemClassName: 'h-auto py-1.5',
        label: (
          <span className="flex min-w-0 flex-col">
            <span className="flex items-center gap-1.5">
              <span className={cn('truncate', !available && 'text-muted-foreground')}>
                {t(dl.labelKey)}
              </span>
              {version && available && (
                <span className="shrink-0 rounded-md bg-muted px-1 py-[calc(var(--spacing-2xs)_-_1px)] text-badge font-medium text-muted-foreground">
                  v{version}
                </span>
              )}
              {!available && (
                <span className="shrink-0 rounded-md bg-muted px-1 py-[calc(var(--spacing-2xs)_-_1px)] text-badge font-medium text-muted-foreground">
                  {t('downloadComingSoon')}
                </span>
              )}
            </span>
            {dl.descKey && (
              <span className="block truncate text-caption text-muted-foreground">
                {t(dl.descKey)}
              </span>
            )}
          </span>
        ),
        onSelect: () => {
          if (!available) return
          trackClick(`download_${dl.platform}`, 'user_menu')
          trackDownload(dl.platform, 'sidebar')
          if (isExternal) {
            // 2026-12-30:下载直链不再用裸 window.open —— ① 桌面壳主窗没有新窗口回调,
            // WebView2 会把 window.open 直接拦掉(点了没反应);② 浏览器里给带
            // Content-Disposition 的附件新开标签页只会留下一个空白页("白页")。
            // 桌面端统一走既有 openExternalUrl(shell → 系统默认浏览器);安卓安装包在
            // 浏览器里同页发起下载(附件响应不会离开当前页),其余外链保持新标签页。
            if (isTauri()) {
              void openExternalUrl(href)
            } else if (dl.platform === 'android-apk') {
              window.location.assign(href)
            } else {
              window.open(href, '_blank', 'noopener,noreferrer')
            }
          } else {
            navigate(href)
            onCloseMobile()
          }
        },
      }
    }),
  }

  // 「外观」子菜单(头像菜单分组整理,2026-11-27):
  // 语言 / 明暗 / 主题色 / 字体 / 文字大小 / 界面缩放 / 内容宽度 全部收进这一处,
  // 每项直接读写设置页同一份 store(不落第二份状态);底部留口直达完整外观设置页。
  const appearanceItem: DropdownItem = {
    key: 'appearance',
    label: ts('appearance'),
    icon: Palette,
    // 二级项右侧带当前值,子菜单要比默认 10rem 宽一档,值才不会被挤断
    contentClassName: 'min-w-[11.5rem]',
    children: [
      {
        key: 'appearance-language',
        label: t('language'),
        trailing: subValue(
          preference === 'system'
            ? ts('themeSystem')
            : (LANGUAGES.find((l) => l.code === preference)?.name ?? locale),
        ),
        children: [
          {
            key: 'lang-system',
            label: (
              <span className="flex items-center gap-2">
                <span className="flex h-5 w-7 shrink-0 items-center justify-center rounded-md border border-line-container text-badge font-bold tracking-wide text-foreground">
                  SYS
                </span>
                <span>{ts('themeSystem')}</span>
              </span>
            ),
            trailing: checkMark(preference === 'system'),
            onSelect: () => handleLocaleChange('system'),
          },
          ...LANGUAGES.map((lang) => ({
            key: `lang-${lang.code}`,
            label: (
              <span className="flex items-center gap-2">
                <span
                  data-lang-code={lang.code}
                  className="flex h-5 w-7 shrink-0 items-center justify-center rounded-md border border-line-container text-badge font-bold tracking-wide text-foreground"
                >
                  {lang.badge}
                </span>
                <span>{lang.name}</span>
              </span>
            ),
            trailing: checkMark(preference === lang.code),
            onSelect: () => handleLocaleChange(lang.code),
          })),
        ],
      },
      {
        key: 'appearance-theme-skin',
        label: ta('themeSkinLabel'),
        trailing: subValue(
          ta(skinOptions.find((o) => o.id === skinChoice)?.labelKey ?? 'themeSkinDefault'),
        ),
        children: skinOptions.map((opt) => ({
          key: `theme-skin-${opt.id}`,
          label: ta(opt.labelKey),
          trailing: checkMark(skinChoice === opt.id),
          onSelect: () => applySkin(opt.id),
        })),
      },
      {
        key: 'appearance-font-family',
        label: ta('fontFamily'),
        trailing: subValue(ta(fontFamilyLabelKey)),
        children: FONT_OPTIONS.map((opt) => ({
          key: `appearance-font-${opt.value}`,
          label: ta(opt.labelKey),
          trailing: checkMark(appearance.fontFamily === opt.value),
          onSelect: () => appearance.update({ fontFamily: opt.value }),
        })),
      },
      {
        key: 'appearance-font-size',
        label: t('fontSize'),
        trailing: subValue(`${Math.round(appearance.chatFontScale * 100)}%`),
        children: CHAT_FONT_OPTIONS.map((percent) => ({
          key: `appearance-font-size-${percent}`,
          label: ta('valuePercent', { value: percent }),
          trailing: checkMark(Math.round(appearance.chatFontScale * 100) === percent),
          onSelect: () => appearance.update({ chatFontScale: percent / 100 }),
        })),
      },
      {
        key: 'appearance-ui-scale',
        label: ta('uiScale'),
        trailing: subValue(`${Math.round(appearance.uiScale * 100)}%`),
        children: UI_SCALE_OPTIONS.map((percent) => ({
          key: `appearance-ui-scale-${percent}`,
          label: ta('valuePercent', { value: percent }),
          trailing: checkMark(Math.round(appearance.uiScale * 100) === percent),
          onSelect: () => appearance.update({ uiScale: percent / 100 }),
        })),
      },
      {
        key: 'appearance-content-width',
        label: ta('contentWidth'),
        trailing: subValue(ta(contentWidthLabelKey)),
        children: CONTENT_WIDTH_OPTIONS.map((opt) => ({
          key: `appearance-width-${opt.value}`,
          label: ta(opt.labelKey),
          trailing: checkMark(appearance.contentWidth === opt.value),
          onSelect: () => appearance.update({ contentWidth: opt.value }),
        })),
      },
      {
        key: 'appearance-more',
        label: t('moreAppearanceSettings'),
        onSelect: () => {
          navigate('/settings/preferences')
          onCloseMobile()
        },
      },
    ],
  }

  const aboutItem: DropdownItem = {
    key: 'about',
    label: t('about'),
    icon: Info,
    onSelect: () => {
      navigate('/about')
      onCloseMobile()
    },
  }

  // 2026-12-24(小方能力对齐第四批):侧栏独立桌面操控菜单(仅桌面壳),
  // 四枚全部复用既有 desktop_hud_action 窄桥,与 HUD/设置窗同一套状态机。
  const desktopXiaofangItems = createDesktopXiaofangMenuItems(
    {
      show: t('desktopXiaofangShow'),
      settings: t('desktopXiaofangSettings'),
      stop: t('desktopXiaofangStop'),
      resume: t('desktopXiaofangResume'),
    },
    {
      onDone: () => setMenuOpen(false),
      onError: () => toast.error(t('desktopXiaofangUnavailable')),
    },
  )

  /**
   * 「检查更新」(2026-12-15 李总实报菜单里没有) —— 只在桌面壳里出现:
   * 浏览器端没有壳版本可更,渲染出来就是死按钮。文案复用托盘菜单同一枚
   * settings.desktopMenuUpdate,不新增第二份翻译。
   */
  const checkUpdateItem: DropdownItem = {
    key: 'checkUpdate',
    label: ts('desktopMenuUpdate'),
    icon: RefreshCw,
    trailing: desktopVersion ? subValue(`v${desktopVersion}`) : null,
    onSelect: () => {
      setMenuOpen(false)
      void handleCheckUpdate()
    },
  }

  /**
   * 设置项单源(2026-11-29):头像菜单与折叠条底部动作组共用这一枚 ——
   * 两处各写一份必然漂(改文案改落点只改一处,另一处静默变旧)。
   */
  const settingsItem: DropdownItem = {
    key: 'settings',
    label: t('settings'),
    icon: Settings,
    onSelect: () => {
      navigate('/settings')
      onCloseMobile()
    },
  }

  /**
   * 折叠条(60px 收回态)底部动作组(2026-11-29 立,治「下面一片空白」)。
   * 与头像菜单**同源**:由头像菜单的新条目派生(下载),设置按登录态追加,
   * 与 guestMenuItems 口径一致(未登录不进 /settings)。
   * 2026-12-19 李总定档:外观不再单列在折叠条(头像菜单里已有),避免重复占位。
   * 2026-12-22 李总定档:通知/站内消息不再单列在折叠条(头像菜单里已有消息菜单项,含未读数字与
   *   通知中心入口),折叠态与展开态统一走头像菜单;顶部标签栏与折叠条不再各挂一枚冗余通知按钮。
   */
  const railActions: SidebarRailAction[] = [
    {
      key: downloadItem.key,
      label: t('downloadClient'),
      icon: Download,
      items: downloadItem.children,
    },
    ...(showAuthed
      ? [
          {
            key: settingsItem.key,
            label: t('settings'),
            icon: Settings,
            onSelect: settingsItem.onSelect,
          } as SidebarRailAction,
        ]
      : []),
  ]

  // 菜单内容(分组式,2026-11-27 用户要求整理):
  // 用户头 → 账号动作(设置/个人中心/升级计划/权益中心/邀请好友) → 外观 →
  // 工具(消息/货币/下载/关于) → 退出登录。组间用行距分区(项目禁分割线)。
  const userMenuItems: DropdownItem[] = [
    {
      key: 'header',
      // 账户信息头保留双行自然高度，与其余菜单行仅共享字号与 4px 间距节奏
      itemClassName: 'h-auto items-start rounded-md px-2.5 py-1.5',
      label: (
        <div className="flex items-center gap-2 px-1 py-1">
          <Avatar src={user?.avatar ?? undefined} name={user?.nickname ?? 'U'} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-body font-medium">{user?.nickname ?? 'User'}</div>
            {user?.phone && (
              <div className="font-[weight:inherit] truncate text-label text-muted-foreground">
                {user.phone}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'settings',
      label: t('settings'),
      icon: Settings,
      onSelect: () => {
        navigate('/settings')
        onCloseMobile()
      },
    },
    {
      key: 'profile',
      label: t('user'),
      icon: User,
      onSelect: () => {
        navigate('/user/profile')
        onCloseMobile()
      },
    },
    {
      key: 'vip',
      label: t('upgradePlan'),
      icon: Crown,
      onSelect: () => {
        navigate('/vip')
        onCloseMobile()
      },
    },
    {
      key: 'benefits',
      label: t('benefitsCenter'),
      icon: Gift,
      onSelect: () => {
        navigate('/vip#benefits')
        onCloseMobile()
      },
    },
    {
      key: 'invite',
      label: t('inviteFriends'),
      icon: UserPlus,
      onSelect: () => {
        navigate('/invitations')
        onCloseMobile()
      },
    },
    appearanceItem,
    messagesItem,
    currencyItem,
    downloadItem,
    ...(mounted && isTauri() ? [...desktopXiaofangItems, checkUpdateItem] : []),
    aboutItem,
    {
      key: 'logout',
      label: tc('logout'),
      icon: LogOut,
      danger: true,
      onSelect: handleLogout,
    },
  ]

  // 未登录 = 同一套工具项 + 登录(替代原独立登录按钮的直接打开行为)
  const guestMenuItems: DropdownItem[] = [
    appearanceItem,
    messagesItem,
    currencyItem,
    downloadItem,
    ...(mounted && isTauri() ? [...desktopXiaofangItems, checkUpdateItem] : []),
    aboutItem,
    {
      key: 'login',
      label: tc('login'),
      icon: LogIn,
      onSelect: () => {
        useLoginDialogStore.getState().open('login')
        onCloseMobile()
      },
    },
  ]

  // 未登录态 trigger:与已登录态占据同一位置,渲染为"图标 + 登录文字"单行按钮,
  // 整行作为 Dropdown 触发器打开同一套工具菜单(菜单末尾含"登录"项)。
  // 默认黑白背景(bg-foreground text-background):亮色模式黑底白字、暗色模式白底黑字,
  // hover 保持黑白但稍淡 (bg-foreground/90),不切色相避免视觉跳跃。
  const loginTrigger = (
    <SidebarMenuItem
      type="button"
      data-sidebar-rail-trigger
      aria-label={tc('login')}
      collapsed={collapsed}
      className="bg-foreground text-background hover:bg-foreground/90 hover:text-background"
    >
      <LogIn className="h-5 w-5 shrink-0" />
      {!collapsed && <span data-sidebar-expanded-only>{tc('login')}</span>}
    </SidebarMenuItem>
  )

  // 已登录态 trigger:头像 + 用户名整行,任意位置点击都打开菜单(承继 v4 结构)。
  const userTrigger = (
    <SidebarMenuItem
      type="button"
      data-sidebar-rail-trigger
      aria-label={user?.nickname ?? 'User'}
      collapsed={collapsed}
      className="font-[weight:inherit] group/row"
    >
      {/* 内层 28×28 命中区,内含 24×24 Avatar(xs),保留 2px 留白 */}
      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md">
        <Avatar
          src={user?.avatar ?? undefined}
          name={user?.nickname ?? 'U'}
          // 2026-11-29:折叠条 24px 头像装不下两个字的中文名(原来被裁成「李春」半截),
          // 折叠态只取首字,展开态仍走完整姓名/首字母兜底。
          fallback={collapsed ? user?.nickname?.trim().slice(0, 1) || 'U' : undefined}
          size="xs"
        />
        {/* 未读数字角标(2026-12-22 李总定档):统一组件 UnreadCountBadge,数字/封顶与
            任务栏 overlay 同一口径(服务端 unread-count.notification,>999 显示 999+);
            通知入口统一收口头像菜单后,这里是全局唯一常驻未读提示 */}
        {unreadCount > 0 && (
          <UnreadCountBadge
            count={unreadCount}
            withRing
            data-testid="sidebar-avatar-unread-badge"
            className="absolute -right-1 -top-1"
          />
        )}
      </span>
      {!collapsed && (
        <span
          data-sidebar-expanded-only
          className="min-w-0 truncate font-medium text-foreground/70 transition-colors group-hover/row:text-foreground"
        >
          {user?.nickname ?? 'User'}
        </span>
      )}
    </SidebarMenuItem>
  )

  return (
    // 2026-12-30 间距收口:与上方导航列表 4px 节奏一致 —— 顶部留 4px，底部保留 8px 安全边；
    // 不再上下各 8px，避免与 nav 的 pt-1/pb-0 组合叠出 12~16px 的双层空隙。
    <div
      className={cn(
        SIDEBAR_MENU_LIST_CLASS,
        collapsed ? 'px-1' : 'px-2',
        'pt-1 pb-2 bg-background',
      )}
    >
      {/*
        2026-11-29 折叠条修复:60px 收回态在头像上方补一排 36×36 动作按钮
        (下载；登录后另加设置，外观与消息已收回头像菜单)。此前折叠态底部只剩一个 24px 头像,
        图标列表走完就是一大段空白 —— 用户反馈「收回态下面一片空白」。
        只在 collapsed 渲染:展开态仍按 2026-09-21 定稿走头像下拉菜单。
      */}
      {collapsed && <SidebarRailActions actions={railActions} />}
      {/* 2026-12-18 李总纠偏：60px 折叠条没有横向空间，重启胶囊退化为 36×36 图标钮，与折叠动作同列。
          2026-12-30 间距收口：wrapperClassName 交给组件在 visible 时才渲染，
          不再留下空 flex 子项把「设置 → 头像」撑成 8px 间距。 */}
      {collapsed && <UpdateReadyMini collapsed wrapperClassName="flex justify-center" />}
      {/*
        group/row:头像+昵称作为整体悬停单元
        - 2026-07-20 v3 改(根除"文字贴上按钮右侧"问题):
          1) 子容器加 `px-2`(左右各 8px padding):hover 背景覆盖到 padding,
             button 左侧 + span 右侧各有 8px 留白,hover bg 视觉左右对称。
             原方案子容器无 padding,hover bg 紧贴 button 左 + span 右,看起来"贴边"。
          2) gap 从 `gap-1.5`(6px) → `gap-2`(8px):button 跟 span 间距增大,
             "系统管理员"5 字不再贴上 button 右侧,视觉有呼吸感。
          3) inline-flex 让子容器宽度 = padding*2 + button + gap + span 文字宽度,
             内容宽度完全由子内容决定,父 `flex justify-center` 居中 → 左右空白 100% 对称。
          4) 几个字的名称(2-7 字)自适应宽度,row 永远按内容宽度收缩,
             不会出现"文字被截断贴到 button 右侧"的视觉问题。
          5) 只有当 sidebar 拖到极窄(SIDEBAR_MIN_WIDTH 最小)+ 长昵称(8 字+)时,span 才用 `min-w-0 truncate` 截断,
             截断时显示省略号,不会贴到 button(因为有 gap-2 + px-2 双重间距)。
        - 父容器 hover:bg-sidebar-item-hover-bg 出现弱色底(亮色纯白/暗色纯黑),
          与项目内其他导航项(NavLink/二级菜单)hover 行为完全一致,统一 hover 策略
        - 文本 group-hover/row:text-foreground 变亮(默认 text-foreground/70 弱化)
        - 折叠态 trigger button 加 p-1.5(12px) + 内部 Avatar h-6 w-6(24px) = 36×36 命中区,
          解决折叠态下小图标难以点中的体验问题
        - 子容器 h-9 (36px) 严格与 h-9 导航项高度一致,避免比邻项多出 8px 的视觉错位
        - 2026-12-17 李总定档:头像框一律无描边,原 ring-1 ring-inset ring-border/30 已移除
      */}
      {/*
        2026-08-07 v4 改(根除"只有点头像才弹窗"问题):
        旧结构:外层 div(只负责 hover 样式) + Dropdown trigger=button(只包头像) + 外面的 span(用户名)
        → 用户名 span 在 Dropdown 外,点击不弹窗。
        新结构:把整行(row)合并到 Dropdown 的 trigger button 内,button 成为"头像 + 用户名"整体,
        任意位置点击都触发 Radix DropdownMenu 打开。
        - button 继承原外层 div 的所有样式(inline-flex h-9 gap-1.5 rounded-md px-2 hover:bg-sidebar-item-hover-bg
          group/row transition-colors)以保证视觉零回归,只是把 hover bg 从 div 转移到 button。
        - 头像原本在 button(h-7 w-7)内有 2px 留白(28×28 button 套 24×24 Avatar);现在 button 变成 row 容器
          (h-9 高度 + 内边距),用一个内层 span(h-7 w-7 flex items-center justify-center rounded-md)复用
          同样的 28×28 命中区,把 Avatar 居中放在内层 span 里,视觉与旧版一致。
        - 用户名 span 移入 button 内,继续走 group-hover/row:text-foreground 的文字变亮效果。
        - 折叠态(!collapsed=false)只渲染内层 28×28 头像 span,不渲染用户名,行为与旧版一致。
      */}
      <div className={cn(collapsed ? 'flex justify-center' : 'flex items-center gap-1')}>
        <div className={cn(!collapsed && 'min-w-0 flex-1')}>
          <Dropdown
            // 2026-12-27 亮色头像黑底残影根治:未登录 loginTrigger 自带 bg-foreground 黑底,
            // 登录态水合后若复用同一 DOM 节点,transition-colors 会从黑底过渡到透明;
            // 过渡被后台/截图节流时黑底就停在头像后面。按登录态换 key 重挂载,彻底断开旧节点样式。
            key={showAuthed ? 'authed' : 'guest'}
            align="start"
            side="top"
            // 2026-11-27 整理:菜单项带"当前值"尾注,最窄 13.5rem 保证值不被截断；
            // 2026-12-30 收口:行高/字号/图标与主侧栏同源,所有行及二级子菜单统一 4px 间距
            className={cn('min-w-[13.5rem]', SIDEBAR_MENU_POPUP_LIST_CLASS)}
            subMenuClassName={SIDEBAR_MENU_POPUP_LIST_CLASS}
            itemClassName={SIDEBAR_MENU_POPUP_ITEM_CLASS}
            items={showAuthed ? userMenuItems : guestMenuItems}
            trigger={showAuthed ? userTrigger : loginTrigger}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            // 2026-12-30:折叠态只剩头像/登录图标,悬停要与同排折叠条按钮同一套右侧统一气泡
            // (此前落到全局自动提示层,气泡贴左在上方);展开态有可见文字,不给气泡。
            tooltip={
              collapsed ? (showAuthed ? (user?.nickname ?? 'User') : tc('login')) : undefined
            }
            tooltipSide="right"
          />
        </div>
        {/* 2026-12-18 李总纠偏：重启胶囊嵌进用户行右侧，不再单独占一排（与 RN 抽屉用户行同构）。 */}
        {!collapsed && (
          <span data-sidebar-expanded-only className="contents">
            <UpdateReadyMini />
          </span>
        )}
      </div>
      {/* 站内消息弹窗(承继原 SidebarActions MessageCenter 的 PortalPanel):
          NotificationCenter 为"裸内容"组件,自带"通知中心"头部 + 全部已读 + max-h-60vh 滚动,
          Modal 提供卡片外观与右上角关闭按钮。p-0:让列表行贴边到卡片圆角,内边距由头部/行自己控。 */}
      <Modal
        open={msgOpen}
        onClose={() => setMsgOpen(false)}
        size="md"
        className="overflow-hidden p-0"
      >
        {msgOpen && (
          <NotificationCenter
            items={noticeItems}
            onMarkAllRead={handleMarkAllRead}
            onDeleteAll={handleDeleteAll}
            pendingDecisions={pendingDecisions ?? undefined}
            onDecisionItemClick={handleDecisionItemClick}
            onSessionLinkClick={handleNoticeSessionLink}
            // 通知中心行点击与二级菜单同义:标已读 + 打开全文弹窗(此前没传 ⇒ 点了等于空转)
            onItemClick={(n) => {
              handleNoticeRead(n.id)
              setDetailNotice(n)
            }}
          />
        )}
      </Modal>
      {/* 站内消息全文弹窗:二级菜单 / 通知中心共用;数据投影三端共用 shared 的 buildNoticeDetail */}
      {detailNotice && (
        <NoticeDetailDialog
          detail={buildNoticeDetail({
            id: detailNotice.id,
            title: detailNotice.title,
            content: detailNotice.description,
            // rawType 是原始通知类型(automation/system…);type 是视觉档,单独传给 level
            type: detailNotice.rawType ?? detailNotice.type,
            level: detailNotice.type,
            createdAt: detailNotice.createdAt,
            read: detailNotice.read,
            sessionId: detailNotice.sessionId,
          })}
          onClose={() => setDetailNotice(null)}
          onDelete={(id) => void handleNoticeDelete(id)}
          onOpenSession={(sessionId) => {
            setDetailNotice(null)
            handleNoticeSessionLink(sessionId)
          }}
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
