// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from '@ihui/api-client'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { useI18n } from '../../../src/i18n'
import { fmtDate } from '../../../lib/date-utils'
import {
  NOTIFICATION_STATE_REFRESH_EVENT,
  NOTIFICATION_UNREAD_REFRESH_EVENT,
} from '../../../lib/config'

export default function NotificationsPage() {
  const { t } = useI18n()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [listRes, countRes] = await Promise.all([
        getNotifications({ page: 1, pageSize: 30 }),
        getUnreadCount(),
      ])
      if (listRes.success) setItems(listRes.data.list)
      else setError(listRes.error || t('common.failed'))
      if (countRes.success) setUnread(countRes.data.notification ?? 0)
    } catch {
      setError(t('common.failed'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 挂载时加载一次,load 依赖 t/setState 但无需重跑
  }, [])

  // 他端通知状态翻转(read/read-all/archive/restore/delete/delete-all)经 /ws/broadcast
  // 到达 sidepanel 后,本页重拉服务端真相 —— 不能靠本地条目数派生(归档行口径与列表不一致)。
  // 回调体只调 load(),不在本页改 items/unread,避免与标记路径的本地派生互相覆盖。
  useEffect(() => {
    const onRemoteState = () => void load()
    window.addEventListener(NOTIFICATION_STATE_REFRESH_EVENT, onRemoteState)
    return () => window.removeEventListener(NOTIFICATION_STATE_REFRESH_EVENT, onRemoteState)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load 每次渲染重建,但这里只需稳定订阅一次,事件到达时闭包取当次 load
  }, [])

  // 标记成功后让 header 铃铛重拉服务端真相(本页 unread 是 local 派生,不当权威)。
  const notifyHeader = () => {
    window.dispatchEvent?.(new Event(NOTIFICATION_UNREAD_REFRESH_EVENT))
  }

  const onMarkAll = async () => {
    const res = await markAllNotificationsRead()
    if (res.success) {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnread(0)
      notifyHeader()
    }
  }

  const onMarkOne = async (id: string) => {
    const res = await markNotificationRead(id)
    if (res.success) {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
      setUnread((u) => Math.max(0, u - 1))
      notifyHeader()
    }
  }

  if (loading) {
    return (
      <div className="text-center text-muted-foreground py-8 px-4 text-sm">
        {t('common.loading')}
      </div>
    )
  }
  if (error) {
    return (
      <div className="m-2 bg-destructive/10 text-destructive px-2.5 py-2 ui-card rounded-lg border border-line-danger text-xs">
        <div className="mb-2">{error}</div>
        <Button size="auto" variant="bare"
          type="button"
          onClick={load}
          className="gap-0 px-2 py-1 rounded-md border border-line-danger bg-transparent text-destructive text-xs cursor-pointer hover:bg-destructive/10"
        >
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <div className="p-3 md:p-4 flex flex-col gap-2.5">
      <div className="flex items-center justify-between pb-2">
        <h3 className="m-0 text-sm font-semibold">{t('apps.notifications')}</h3>
        {unread > 0 ? (
          <Button size="auto" variant="bare"
            type="button"
            onClick={onMarkAll}
            className="gap-0 text-xs text-primary bg-transparent border-none cursor-pointer hover:underline py-1 px-1"
          >
            {t('notification.markAllRead')}({formatUnreadBadgeText(unread)})
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <div className="text-center text-muted-foreground py-8 px-4 text-sm">
          {t('common.empty')}
        </div>
      ) : (
        items.map((n) => (
          <Card
            key={n.id}
            className={`cursor-pointer hover:bg-muted/50 transition-colors ${n.isRead ? '' : 'border-line-selected'}`}
            onClick={() => !n.isRead && onMarkOne(n.id)}
          >
            <CardContent className="p-3 min-[640px]:p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-medium text-sm flex-1 min-w-0">{n.title}</div>
                {!n.isRead ? (
                  <span
                    className="w-1.5 h-1.5 rounded-md bg-destructive shrink-0 mt-1.5"
                    aria-label="unread"
                  />
                ) : null}
              </div>
              {n.content ? (
                <div className="text-xs text-muted-foreground mt-1 break-words">{n.content}</div>
              ) : null}
              <div className="text-size-caption text-muted-foreground mt-1.5">
                {fmtDate(n.createdAt)}
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
