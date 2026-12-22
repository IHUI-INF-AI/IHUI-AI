// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  archiveNotification,
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  restoreNotification,
} from '@ihui/api-client'
import { apiFailureToError } from '@ihui/shared/utils'
import {
  buildNoticeDetail,
  noticeDetailCopyText,
  readNoticeSessionId,
} from '@ihui/shared/notifications'
import type { NoticeDetailData, NotificationItem, NotificationPartition } from '@ihui/types'
import {
  NotificationListScreen as SharedNotificationListScreen,
  NoticeDetailSheet,
} from '@ihui/rn-app'
import type { NotificationListItem, NotificationRowStatus } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { copyText } from '../lib/clipboard-copy'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20
type NotificationTabValue = 'all' | 'follow' | 'system' | 'order' | 'project' | 'comment'
const NOTIFICATION_TABS: NotificationTabValue[] = [
  'all',
  'follow',
  'system',
  'order',
  'project',
  'comment',
]

/** 后端列表项(契约面)→ 共享屏的展示项;两边字段名不同形,不映射就会静默失真。 */
function toListItem(n: NotificationItem): NotificationListItem {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    // content 在后端可空、共享卡片按字符串渲:不写 ?? '' 会把 null 渲成 "null"。
    content: n.content ?? '',
    // 后端字段是 isRead,共享类型是 read ⇒ 此前直传整个信封,未读点恒不亮。
    read: n.isRead,
    archivedAt: n.archivedAt ?? null,
    createdAt: n.createdAt,
    // G2 深链 id 与 Web 消息页同一读取口径(payload 来自 WS / data 来自 REST)
    sessionId: readNoticeSessionId(n.payload ?? n.data) ?? undefined,
  }
}

export function NotificationListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [items, setItems] = useState<NotificationListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [partition, setPartition] = useState<NotificationPartition>('active')
  const [tab, setTab] = useState<NotificationTabValue>('all')
  const [view, setView] = useState<'list' | 'timeline'>('list')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rawTotal, setRawTotal] = useState(0)
  const [rawUnread, setRawUnread] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const [rowStatus, setRowStatus] = useState<Record<string, NotificationRowStatus | undefined>>({})
  /** 2026-11-27 三端统一:点通知行 = 打开全文抽屉(与消息中心/Web 同一份 NoticeDetailSheet) */
  const [noticeDetail, setNoticeDetail] = useState<NoticeDetailData | null>(null)

  // 输入即搜但防抖 300ms:避免每个字符都打一次接口。
  useEffect(() => {
    const next = searchInput.trim().slice(0, 100)
    if (next === searchQuery) return
    const timer = setTimeout(() => setSearchQuery(next), 300)
    return () => clearTimeout(timer)
  }, [searchInput, searchQuery])

  const load = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError('')
      try {
        // 后端 GET /notifications 回分页信封(notifications.ts 的列表 handler：
        // success({ list, total, page, pageSize, unread }))，此前本屏把整个信封当数组用
        // ⇒ 通知列表永远空,且没有任何一层会红。
        // D195:分区必须带上 —— 后端缺省 active,不带参数就是"隐藏后仍能在原处看见它"。
        const query: {
          page: number
          pageSize: number
          partition: NotificationPartition
          type?: string
          unread?: boolean
          q?: string
        } = { page: targetPage, pageSize: PAGE_SIZE, partition }
        if (tab !== 'all') query.type = tab
        if (unreadOnly) query.unread = true
        if (searchQuery) query.q = searchQuery
        const res = await getNotifications(query)
        if (!res.success) throw apiFailureToError(res)
        const rawList = (res.data?.list ?? []).map(toListItem)
        // 只看未读再兜一层行级过滤:后端已按 unread=true 过滤,旧服务若忽略该参数也不把已读冒充未读。
        const next = unreadOnly ? rawList.filter((item) => !item.read) : rawList
        setItems((prev) => {
          if (!append) return next
          const seen = new Set(prev.map((item) => item.id))
          return [...prev, ...next.filter((item) => !seen.has(item.id))]
        })
        setPage(targetPage)
        setRawTotal(res.data?.total ?? 0)
        const pageData = res.data as { unread?: number } | undefined
        setRawUnread(typeof pageData?.unread === 'number' ? pageData.unread : 0)
      } catch {
        setError(t('notificationList.loadFailed'))
      } finally {
        setLoading(false)
        setRefreshing(false)
        setLoadingMore(false)
      }
    },
    [t, partition, unreadOnly, tab, searchQuery],
  )

  // 换分区/未读筛选即换行集:清空旧行再取第 1 页,避免旧筛选的行留在屏上串台。
  useEffect(() => {
    setRowStatus({})
    setItems([])
    setPage(1)
    setRawTotal(0)
    void load(1, false)
  }, [load])

  const setStatus = (id: string, status: NotificationRowStatus | undefined) => {
    setRowStatus((prev) => ({ ...prev, [id]: status }))
  }

  const move = async (item: NotificationListItem, to: NotificationPartition) => {
    const busyText = t(to === 'archived' ? 'notificationList.hiding' : 'notificationList.restoring')
    setStatus(item.id, { text: busyText, tone: 'muted', pending: true })
    const res =
      to === 'archived' ? await archiveNotification(item.id) : await restoreNotification(item.id)
    if (!res.success) {
      setStatus(item.id, {
        text: t(
          to === 'archived' ? 'notificationList.hideFailed' : 'notificationList.restoreFailed',
        ),
        tone: 'destructive',
      })
      return
    }
    setStatus(item.id, undefined)
    // 归档/恢复会改变后端行集:重取第 1 页,避免 offset 分页在"删除一行后翻页"时漏掉一条。
    await load(1, false)
  }

  /** 详情抽屉内的删除:物理删除后关抽屉并摘掉该行,失败保留抽屉并显式标红。 */
  const removeNotice = async (id: string) => {
    setStatus(id, { text: t('notificationList.deleting'), tone: 'muted', pending: true })
    const res = await deleteNotification(id)
    if (!res.success) {
      setStatus(id, {
        text: t('notificationList.deleteFailed'),
        tone: 'destructive',
      })
      return
    }
    setNoticeDetail(null)
    setStatus(id, undefined)
    await load(1, false)
  }

  // 点击通知行 = 打开全文抽屉 + 未读标已读(2026-11-27 三端统一口径;
  // 此前已读行点下去完全没有反馈,用户以为列表卡死)。
  const handlePressItem = async (item: NotificationListItem) => {
    setNoticeDetail(
      buildNoticeDetail({
        id: item.id,
        title: item.title,
        content: item.content,
        type: item.type,
        level: 'info',
        createdAt: item.createdAt,
        read: true,
        sessionId: item.sessionId ?? null,
      }),
    )
    if (item.read) return
    const res = await markNotificationRead(item.id)
    if (!res.success) {
      setError(res.error || t('notificationList.loadFailed'))
      return
    }
    // 就地更新已读态:普通列表行集不变,不整表重取,已加载的分页与列表位置不丢。
    if (unreadOnly) {
      // 只看未读下列表成员发生变化(这条应离开行集),重取第 1 页避免 offset 翻页漏行。
      await load(1, false)
    } else {
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, read: true } : row)))
    }
  }

  const hasMore = rawTotal > page * PAGE_SIZE
  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return
    void load(page + 1, true)
  }

  /** 一键全部标记已读:成功后重取第 1 页;失败保留列表并在屏内报错。 */
  const handleMarkAllRead = async () => {
    if (markingAllRead) return
    setMarkingAllRead(true)
    try {
      const res = await markAllNotificationsRead()
      if (!res.success) throw apiFailureToError(res)
      setError('')
      await load(1, false)
    } catch {
      setError(t('notificationList.markAllReadFailed'))
    } finally {
      setMarkingAllRead(false)
    }
  }

  const tabLabel = (value: NotificationTabValue) => {
    switch (value) {
      case 'all':
        return t('notificationList.all')
      case 'follow':
        return t('notificationList.type.follow')
      case 'system':
        return t('notificationList.type.system')
      case 'order':
        return t('notificationList.type.order')
      case 'project':
        return t('notificationList.type.project')
      case 'comment':
        return t('notificationList.type.comment')
    }
  }

  return (
    <>
      <SharedNotificationListScreen
        t={t}
        items={items}
        loading={loading}
        refreshing={refreshing}
        error={error}
        onRefresh={() => {
          setRefreshing(true)
          void load(1, false)
        }}
        onPressItem={(item) => void handlePressItem(item)}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        partition={partition}
        onPartitionChange={setPartition}
        tabs={NOTIFICATION_TABS.map((value) => ({ value, label: tabLabel(value) }))}
        activeTab={tab}
        onTabChange={(value) => setTab(value as NotificationTabValue)}
        views={[
          { value: 'list', label: t('notificationList.viewList') },
          { value: 'timeline', label: t('notificationList.viewTimeline') },
        ]}
        activeView={view}
        onViewChange={setView}
        groupUnread={partition === 'active'}
        unreadOnly={unreadOnly}
        onUnreadOnlyChange={setUnreadOnly}
        unreadCount={rawUnread}
        onMarkAllRead={() => void handleMarkAllRead()}
        markingAllRead={markingAllRead}
        hasMore={hasMore}
        loadingMore={loadingMore}
        onLoadMore={handleLoadMore}
        onArchive={(item) => void move(item, 'archived')}
        onRestore={(item) => void move(item, 'active')}
        rowStatus={rowStatus}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('notificationList.searchPlaceholder')}
        emptyTitle={
          searchQuery
            ? t('notificationList.searchNoResults')
            : unreadOnly && partition === 'active'
              ? t('notificationList.allRead')
              : undefined
        }
      />
      <NoticeDetailSheet
        t={t}
        visible={noticeDetail !== null}
        detail={noticeDetail}
        onClose={() => setNoticeDetail(null)}
        onDelete={(detail) => void removeNotice(detail.id)}
        onCopy={(detail) => {
          copyText(noticeDetailCopyText(detail))
        }}
        onOpenSession={(sessionId) => {
          setNoticeDetail(null)
          navigation.navigate('Chat', { conversationId: sessionId })
        }}
        colorScheme={resolvedTheme}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
