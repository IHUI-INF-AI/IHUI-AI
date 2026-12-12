// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 消息通知 —— 共享屏 NotificationListScreen 的 Web 承载器（2026-12-08 收编）。
 *
 * 页头（Bell 图标 + 标题 + 未读计数 + 全部标为已读）留在 Web：那是本端特有的
 * 「一眼看到还剩几条没读」形态。页签 / 视图切换 / 分区开关 / 列表 / 时间线全部由共享屏输出，
 * 卡片图标走屏的 renderIcon 槽（Web 传 lucide，RN 不传就显示类型标签）。
 *
 * 视觉不降级的三个点：① active 分区未读单独收「需要了解」一节（groupUnread）；
 * ② 列表 / 时间线双视图都在（views + activeView）；③ 6 个类型页签都在（tabs）。
 */

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  AlertCircle,
  AtSign,
  Bell,
  CheckCheck,
  FolderGit,
  Loader2,
  MessageSquare,
  ShoppingCart,
  User,
} from 'lucide-react'
import {
  archiveNotification,
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  restoreNotification,
} from '@ihui/api-client'
import type { NotificationItem as NotificationRow, NotificationPartition } from '@ihui/types'
import { apiFailureToError } from '@ihui/shared/utils'
import { Button } from '@ihui/ui-react'
import { NotificationListScreen } from '@ihui/rn-app/features/notification/NotificationListScreen'
import { BackButton } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

const PAGE_SIZE = 10

const TABS = [
  { value: 'all', labelKey: 'all' },
  { value: 'follow', labelKey: 'follow' },
  { value: 'system', labelKey: 'system' },
  { value: 'order', labelKey: 'order' },
  { value: 'project', labelKey: 'project' },
  { value: 'comment', labelKey: 'comment' },
] as const

/**
 * 页签名键。写成字面量表而不是 `t(`tab.${item.labelKey}`)` 模板拼接——
 * 拼接键在 i18n 占位符一致性门里属于"渲染处就是裸键、静态判不到可达性"，新增即挡提交。
 */
const TAB_LABEL_KEYS: Record<(typeof TABS)[number]['labelKey'], string> = {
  all: 'tab.all',
  follow: 'tab.follow',
  system: 'tab.system',
  order: 'tab.order',
  project: 'tab.project',
  comment: 'tab.comment',
}

const TYPE_ICON: Partial<Record<string, React.ComponentType<{ className?: string }>>> = {
  system: Bell,
  order: ShoppingCart,
  project: FolderGit,
  comment: MessageSquare,
  mention: AtSign,
  follow: User,
}

interface RowState {
  text: string
  tone: 'muted' | 'destructive'
  pending?: boolean
}

async function unwrap<T>(p: Promise<{ success: boolean; data?: T; error?: string }>): Promise<T> {
  const r = await p
  if (!r.success) throw apiFailureToError(r)
  return r.data as T
}

export default function NotificationsPage() {
  const t = useTranslations('user.notifications')
  // 屏吃的是 notificationList.* 命名空间，必须传全局 t（带命名空间的 t 取不到别的命名空间，会显示裸键）。
  const tScreen = useTranslations()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()
  const qc = useQueryClient()

  const [tab, setTab] = React.useState<string>('all')
  const [view, setView] = React.useState<'list' | 'timeline'>('list')
  const [partition, setPartition] = React.useState<NotificationPartition>('active')
  const [readAllFailed, setReadAllFailed] = React.useState(false)
  const [rowStates, setRowStates] = React.useState<Record<string, RowState | undefined>>({})

  // 换分区/换类型后上一次失败的回显不再有意义(行集已换),整表清掉而不是留着串台。
  React.useEffect(() => {
    setRowStates({})
  }, [tab, partition])

  const { data: unreadData } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => unwrap(getUnreadCount()),
    enabled: allow,
  })

  const listQ = useQuery({
    queryKey: ['notifications', 'list', tab, partition],
    queryFn: () => {
      const query: Record<string, string | number> = { page: 1, pageSize: PAGE_SIZE, partition }
      if (tab !== 'all') query.type = tab
      return unwrap(getNotifications(query))
    },
    enabled: allow,
  })

  const readMut = useMutation({
    mutationFn: (id: string) => unwrap(markNotificationRead(id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const statusMut = useMutation({
    mutationFn: ({ id, to }: { id: string; to: NotificationPartition }) =>
      unwrap(to === 'archived' ? archiveNotification(id) : restoreNotification(id)),
    onMutate: ({ id, to }) => {
      setRowStates((s) => ({
        ...s,
        [id]: { text: to === 'archived' ? t('hiding') : t('restoring'), tone: 'muted', pending: true },
      }))
    },
    onSuccess: (_r, { id }) => {
      setRowStates((s) => {
        const { [id]: _drop, ...rest } = s
        return rest
      })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
    onError: (_e, { id, to }) => {
      setRowStates((s) => ({
        ...s,
        [id]: {
          text: to === 'archived' ? t('hideFailed') : t('restoreFailed'),
          tone: 'destructive',
        },
      }))
    },
  })

  const readAllMut = useMutation({
    mutationFn: () => unwrap(markAllNotificationsRead()),
    onSuccess: () => {
      setReadAllFailed(false)
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
    onError: () => setReadAllFailed(true),
  })

  const rows = (listQ.data?.list ?? []) as unknown as NotificationRow[]
  const unread = unreadData?.count ?? 0

  const viewItems = React.useMemo(
    () =>
      rows.map((n) => ({
        id: n.id,
        type: n.type ?? 'system',
        title: n.title,
        content: n.content ?? '',
        read: Boolean(n.isRead),
        createdAt: n.createdAt,
      })),
    [rows],
  )

  const tabs = React.useMemo(
    () => TABS.map((item) => ({ value: item.value, label: t(TAB_LABEL_KEYS[item.labelKey]) })),
    [t],
  )

  const views = React.useMemo(
    () => [
      { value: 'list' as const, label: t('viewList') },
      { value: 'timeline' as const, label: t('viewTimeline') },
    ],
    [t],
  )

  const listError = listQ.error
    ? `${t('unavailable')}：${(listQ.error as Error).message}`
    : ''

  const emptyDescription = partition === 'archived' ? t('emptyArchivedDescription') : t('emptyDescription')

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      <BackButton />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex min-w-0 items-center gap-2 text-display font-bold tracking-tight">
            <Bell className="h-6 w-6 shrink-0 text-primary" />
            <span className="truncate">{t('title')}</span>
          </h1>
          {allow && (
            <p className="mt-1 whitespace-nowrap text-body tabular-nums text-muted-foreground">
              {unread > 0 ? t('unreadCount', { count: unread }) : t('allRead')}
            </p>
          )}
          {readAllFailed && (
            <p className="mt-1 text-label text-destructive">{t('markAllReadFailed')}</p>
          )}
        </div>
        {allow && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => readAllMut.mutate()}
            disabled={unread === 0 || readAllMut.isPending}
            className="shrink-0 whitespace-nowrap"
          >
            {readAllMut.isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <CheckCheck className="mr-1.5 h-4 w-4 shrink-0" />
            )}
            {t('markAllRead')}
          </Button>
        )}
      </div>

      <NotificationListScreen
        t={tScreen}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        hideHeader
        items={viewItems}
        loading={listQ.isLoading}
        refreshing={listQ.isFetching && !listQ.isLoading}
        error={listError}
        onRefresh={() => void listQ.refetch()}
        onPressItem={(item) => {
          if (!item.read) readMut.mutate(item.id)
        }}
        onBack={() => undefined}
        partition={partition}
        onPartitionChange={setPartition}
        onArchive={(item) => statusMut.mutate({ id: item.id, to: 'archived' })}
        onRestore={(item) => statusMut.mutate({ id: item.id, to: 'active' })}
        rowStatus={rowStates}
        tabs={tabs}
        activeTab={tab}
        onTabChange={setTab}
        views={views}
        activeView={view}
        onViewChange={setView}
        groupUnread
        emptyTitle={partition === 'archived' ? t('noData') : undefined}
        emptyDescription={emptyDescription}
        emptyIcon={<Bell className="h-8 w-8 opacity-40" />}
        renderIcon={(item) => {
          const Icon = TYPE_ICON[item.type] ?? AlertCircle
          return (
            <Icon
              className={item.read ? 'h-4 w-4 text-muted-foreground' : 'h-4 w-4 text-primary'}
            />
          )
        }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
