// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 DOM/next-intl/react-query,仅 web 端使用。

'use client'

import * as React from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  AtSign,
  Bell,
  ChevronDown,
  FolderGit,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShoppingCart,
  User,
} from 'lucide-react'
import {
  archiveNotification,
  deleteNotification,
  getNotifications,
  markNotificationRead,
  restoreNotification,
} from '@ihui/api-client'
import type {
  ApiResult,
  NoticeDetailData,
  NotificationItem as NotificationRow,
  NotificationPartition,
} from '@ihui/types'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { buildNoticeDetail, readNoticeSessionId } from '@ihui/shared/notifications'
import { Button } from '@ihui/ui-react'
import { NoticeDetailDialog } from '@/components/feature-center/NoticeDetailDialog'
import { Timeline } from '@/components/data/Timeline'
import { formatDateOnly } from '@/lib/date-utils'
import { NotificationItem } from './NotificationItem'

export type NotificationView = 'list' | 'timeline'
export type NotificationTabType = 'system' | 'order' | 'project' | 'comment' | 'mention' | 'follow'

const PAGE_SIZE = 20

const TYPE_ICON: Partial<Record<string, React.ComponentType<{ className?: string }>>> = {
  system: Bell,
  order: ShoppingCart,
  project: FolderGit,
  comment: MessageSquare,
  mention: AtSign,
  follow: User,
}

/** 未读图标的类型色阶:未读一眼可辨类型,已读统一收成中性灰,不抢未读注意力。 */
const TYPE_TONE: Record<string, string> = {
  system: 'bg-primary/10 text-primary',
  order: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  project: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  comment: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  mention: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  follow: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
}

/** 行级状态:文案 + 语气 + 是否在飞(在飞时按钮禁用,避免同一行叠两次迁移)。 */
interface RowState {
  text: string
  tone: 'muted' | 'destructive'
  pending?: boolean
}

async function unwrap<T>(p: Promise<ApiResult<T>>): Promise<T> {
  const r = await p
  // 失败分支必须走具名出口:手搓 new Error(r.error) 会把 status/errorCode 整份丢掉,
  // 401 因此冒充「提交的信息有误」,把"去登录"引导成"改表单"。
  if (!r.success) throw apiFailureToError(r)
  return r.data
}

function relativeTime(iso: string, t: ReturnType<typeof useTranslations>): string {
  const diff = Date.now() - new Date(iso).getTime()
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return t('justNow')
  const min = Math.floor(sec / 60)
  if (min < 60) return t('minutesAgo', { min })
  const hr = Math.floor(min / 60)
  if (hr < 24) return t('hoursAgo', { hr })
  const day = Math.floor(hr / 24)
  if (day < 30) return t('daysAgo', { day })
  return formatDateOnly(iso)
}

interface NotificationFeedProps {
  tab: 'all' | NotificationTabType
  partition: NotificationPartition
  view: NotificationView
  /** 只看未读:直接带后端 unread=true 过滤,不是前端对当前一页做假筛选。 */
  unreadOnly?: boolean
  /** 关键词:交给后端按标题/正文模糊匹配(空白串视为未搜索)。 */
  q?: string
}

/**
 * D195 动态流本体:一次查询 + 「隐藏(归档)↔恢复」这条可撤销的状态迁移。
 *
 * 页面只留门面(标题、分区开关、类型 tab、视图开关与全部已读),列表/时间线两种渲染
 * 都要能撤销,所以操作槽同时给到 NotificationItem 与 Timeline —— 时间线里看不见「恢复」
 * 就等于归档不可撤销,那一型是本仓记过的"只有硬删没有可追认形态"。
 */
export function NotificationFeed({
  tab,
  partition,
  view,
  unreadOnly = false,
  q = '',
}: NotificationFeedProps) {
  const t = useTranslations('user.notifications')
  const tc = useTranslations('common')
  const tm = useTranslations('messageDetail')
  const router = useRouter()
  const qc = useQueryClient()
  const [rowStates, setRowStates] = React.useState<Record<string, RowState>>({})
  const [detailNotice, setDetailNotice] = React.useState<NoticeDetailData | null>(null)
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null)

  // 换分区/换类型/换未读筛选后上一次失败的回显不再有意义(行集已换),整表清掉而不是留着串台。
  React.useEffect(() => {
    setRowStates({})
  }, [tab, partition, unreadOnly, q])

  const {
    data,
    isLoading,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = useInfiniteQuery({
    queryKey: ['notifications', 'list', tab, partition, unreadOnly, q],
    queryFn: ({ pageParam }) => {
      const query: {
        page: number
        pageSize: number
        partition: NotificationPartition
        type?: NotificationTabType
        unread?: boolean
        q?: string
      } = { page: pageParam, pageSize: PAGE_SIZE, partition }
      if (tab !== 'all') query.type = tab
      if (unreadOnly) query.unread = true
      if (q) query.q = q
      return unwrap(getNotifications(query))
    },
    initialPageParam: 1,
    getNextPageParam: (last) => {
      const loaded = (last.page ?? 1) * (last.pageSize ?? PAGE_SIZE)
      // 终页始终按后端返回的 total 判:生产端 unread=true 时 total 即未读总数;
      // 旧服务若忽略过滤,行级过滤兜底也要把所有原始页翻完才能捞全未读,不能提前停在未读计数。
      return loaded < last.total ? (last.page ?? 1) + 1 : undefined
    },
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
        [id]: {
          text: to === 'archived' ? t('hiding') : t('restoring'),
          tone: 'muted',
          pending: true,
        },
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

  const deleteMut = useMutation({
    mutationFn: (id: string) => unwrap(deleteNotification(id)),
    onSuccess: (_r, id) => {
      setDetailNotice(null)
      setRowStates((s) => {
        const { [id]: _drop, ...rest } = s
        return rest
      })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })

  // 翻页期间若有新通知插入,相邻页可能出现同一 id;合并时按 id 去重,避免同一行渲染两遍。
  // 只看未读再兜一层行级过滤:后端已按 unread=true 过滤,旧版服务若忽略该参数也绝不把已读冒充未读。
  const rows = React.useMemo(() => {
    const seen = new Set<string>()
    const out: NotificationRow[] = []
    for (const page of data?.pages ?? []) {
      for (const item of page.list as unknown as NotificationRow[]) {
        if (unreadOnly && item.isRead) continue
        if (seen.has(item.id)) continue
        seen.add(item.id)
        out.push(item)
      }
    }
    return out
  }, [data, unreadOnly])
  const firstPage = data?.pages?.[0] as { total: number; unread?: number } | undefined
  // 「只看未读 + 无分类/关键词筛选」的总数以后端 unread 未读计数为准(与标题旁红点同源):
  // 旧版服务可能仍回全量 total,不沿用会让"已显示 20 / 共 364 条"与 361 条未读自相矛盾;
  // 一旦加了分类或关键词,未读计数是全局口径,必须改用筛选后的 total。
  const total =
    unreadOnly &&
    partition === 'active' &&
    tab === 'all' &&
    !q &&
    typeof firstPage?.unread === 'number'
      ? firstPage.unread
      : (firstPage?.total ?? rows.length)

  // 滚到底部自动加载下一页:「加载更多」按钮保留作手动兜底与失败重试。
  // 用捕获阶段的 scroll 事件而不是 IntersectionObserver:外层 main 是内部滚动容器,
  // 且后台/内嵌浏览器可能冻结渲染帧导致观察器不回调;滚动事件在所有环境都可靠。
  // 加载失败后停止自动触发,避免错误状态下反复打接口。
  React.useEffect(() => {
    const el = loadMoreRef.current
    if (!el || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
    const checkNearBottom = () => {
      const rect = el.getBoundingClientRect()
      let top = 0
      let bottom = window.innerHeight
      let parent = el.parentElement
      while (parent) {
        const style = window.getComputedStyle(parent)
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          parent.scrollHeight > parent.clientHeight
        ) {
          const parentRect = parent.getBoundingClientRect()
          top = Math.max(top, parentRect.top)
          bottom = Math.min(bottom, parentRect.bottom)
          break
        }
        parent = parent.parentElement
      }
      if (rect.top <= bottom + 180 && rect.bottom >= top - 180) void fetchNextPage()
    }
    document.addEventListener('scroll', checkNearBottom, true)
    window.addEventListener('resize', checkNearBottom)
    return () => {
      document.removeEventListener('scroll', checkNearBottom, true)
      window.removeEventListener('resize', checkNearBottom)
    }
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, rows.length])

  /** 点一行 = 看全文(与手机端通知屏同一口径):弹层里给完整正文与复制,同时把未读落成已读。 */
  const openDetail = (n: NotificationRow) => {
    deleteMut.reset()
    setDetailNotice(
      buildNoticeDetail({
        id: n.id,
        title: n.title,
        content: n.content ?? '',
        type: n.type,
        level: 'info',
        createdAt: n.createdAt,
        read: true,
        sessionId: readNoticeSessionId(n.payload ?? n.data),
      }),
    )
    if (!n.isRead) readMut.mutate(n.id)
  }

  const detailDialog = detailNotice ? (
    <NoticeDetailDialog
      detail={detailNotice}
      onClose={() => {
        deleteMut.reset()
        setDetailNotice(null)
      }}
      onOpenSession={(sessionId) => {
        deleteMut.reset()
        setDetailNotice(null)
        // 站内软路由跳转，不再整页刷新把列表筛选、已读状态和滚动位置全冲掉
        router.push(`/chat?conversationId=${encodeURIComponent(sessionId)}`)
      }}
      onDelete={(id) => deleteMut.mutate(id)}
      deletePending={deleteMut.isPending}
      deleteError={deleteMut.isError ? tm('deleteFailed') : null}
    />
  ) : null
  const footer =
    rows.length > 0 ? (
      <div className="flex flex-col items-center gap-1.5 pb-1 pt-2">
        {hasNextPage && (
          <div ref={loadMoreRef} aria-hidden="true" className="pointer-events-none h-px w-full" />
        )}
        <p className="text-label tabular-nums text-muted-foreground">
          {t('showingCount', { shown: rows.length, total })}
        </p>
        {hasNextPage && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? <Loader2 className="animate-spin" /> : <ChevronDown />}
            {isFetchingNextPage ? t('loading') : t('loadMore')}
          </Button>
        )}
        {isFetchNextPageError && <p className="text-label text-destructive">{t('unavailable')}</p>}
      </div>
    ) : null

  const actionOf = (n: NotificationRow) => {
    const st = rowStates[n.id]
    const isArchivedView = partition === 'archived'
    return (
      <Button
        variant="ghost"
        size="xs"
        disabled={st?.pending === true}
        aria-label={isArchivedView ? t('restore') : t('hide')}
        // 2026-12-04:手机 390 宽下「图标+隐藏」两个字的操作列吃掉约 76px,
        // 正文只剩 110px(每行 6 个字)。手机只留图标,文字交给 aria-label,
        // 把宽度还给正文;≥640 仍是完整的「隐藏 / 恢复」。
        // 整行 role=button 的 onClick 是"标为已读";行尾操作必须挡住冒泡,否则隐藏一条已读
        // 动态会顺带把已读态再写一次。
        onClick={(e) => {
          e.stopPropagation()
          statusMut.mutate({ id: n.id, to: isArchivedView ? 'active' : 'archived' })
        }}
      >
        {st?.pending ? (
          <Loader2 className="animate-spin" />
        ) : isArchivedView ? (
          <ArchiveRestore />
        ) : (
          <Archive />
        )}
        <span className="max-[639px]:hidden">{isArchivedView ? t('restore') : t('hide')}</span>
      </Button>
    )
  }

  if (isLoading) {
    return (
      <div className="whitespace-nowrap py-10 text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        {t('loading')}
      </div>
    )
  }

  if (error && rows.length === 0) {
    return (
      <div className="space-y-2 py-10 text-center">
        <p className="text-body font-medium text-destructive">{t('unavailable')}</p>
        <p className="text-label text-muted-foreground">{toUserFriendlyMessage(error)}</p>
        <div className="flex justify-center pt-1">
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            <RefreshCw />
            {tc('retry')}
          </Button>
        </div>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted/60">
          <Bell className="h-6 w-6 opacity-50" />
        </div>
        <p className="text-body font-medium">{q ? t('searchNoResults') : t('noData')}</p>
        {!q && (
          <p className="text-label">
            {partition === 'archived'
              ? t('emptyArchivedDescription')
              : unreadOnly
                ? t('allRead')
                : t('emptyDescription')}
          </p>
        )}
      </div>
    )
  }

  if (view === 'timeline') {
    return (
      <>
        <div className="rounded-lg bg-card p-3">
          <Timeline
            items={rows.map((n) => ({
              id: n.id,
              title: n.title,
              description: n.content ?? undefined,
              time: relativeTime(n.createdAt, t),
              icon: TYPE_ICON[n.type] ?? AlertCircle,
              color: n.isRead ? 'var(--muted-foreground)' : 'var(--primary)',
              action: actionOf(n),
              onClick: () => openDetail(n),
            }))}
          />
        </div>
        {footer}
        {detailDialog}
      </>
    )
  }

  const unreadRows = rows.filter((n) => !n.isRead)
  const readRows = rows.filter((n) => n.isRead)
  const renderRow = (n: NotificationRow) => {
    const st = rowStates[n.id]
    return (
      <NotificationItem
        key={n.id}
        icon={TYPE_ICON[n.type] ?? AlertCircle}
        iconTone={
          n.isRead
            ? 'bg-muted text-muted-foreground'
            : (TYPE_TONE[n.type] ?? 'bg-primary/10 text-primary')
        }
        title={n.title}
        content={n.content ?? undefined}
        time={relativeTime(n.createdAt, t)}
        read={n.isRead}
        onClick={() => openDetail(n)}
        action={actionOf(n)}
        status={st ? { text: st.text, tone: st.tone } : undefined}
      />
    )
  }

  // 已归档分区不按已读/未读分节:这里的组织维度是"何时收走的",未读只是行的一个属性。
  if (partition === 'archived') {
    return (
      <>
        <div className="divide-y divide-line-divider overflow-hidden rounded-lg bg-card">
          {rows.map(renderRow)}
        </div>
        {footer}
        {detailDialog}
      </>
    )
  }

  return (
    <>
      <div className="space-y-2">
        {/* active 分区把未读单独收在「需要了解」一节:红点与这条分组同源(都只数未归档未读)。 */}
        {unreadRows.length > 0 && (
          <div className="space-y-1">
            <p className="px-1 text-label font-semibold text-muted-foreground">{t('important')}</p>
            <div className="divide-y divide-line-divider overflow-hidden rounded-lg bg-card">
              {unreadRows.map(renderRow)}
            </div>
          </div>
        )}
        {readRows.length > 0 && (
          <div className="space-y-1">
            <p className="px-1 text-label font-semibold text-muted-foreground">{t('readTitle')}</p>
            <div className="divide-y divide-line-divider overflow-hidden rounded-lg bg-card">
              {readRows.map(renderRow)}
            </div>
          </div>
        )}
      </div>
      {footer}
      {detailDialog}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
