// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 用户侧 Agent 定时自动化页面(2026-09-07 立,/automations)。
 * 统一承载两类定时能力：
 * - 我的自动化：用户 Agent 定时任务（列表/计划/状态/立即运行/编辑/删除/新建）；
 * - 自媒体定时任务：原 /self-media/automation 并入的公众号/口播稿内置调度任务管理。
 */

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Pause, Pencil, Play, Plus, RefreshCw, Zap } from 'lucide-react'
import { Empty, ListPager } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { Loading, Button, Badge, Tabs, TabsList, TabsTrigger, TabsContent } from '@ihui/ui-react'
import {
  listAutomations,
  updateAutomation,
  deleteAutomation,
  runAutomation,
  type UserAutomation,
} from '@ihui/api-client'
import { ConfirmDialog, Tooltip } from '@/components/feedback'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

/** 自媒体自动化标签仅管理员切到该页签时加载，新建/编辑弹窗只在打开时加载。 */
const SelfMediaAutomationPanel = dynamic(
  () => import('@/components/automations/self-media-automation-panel'),
  { loading: () => null },
)
const AutomationFormDialog = dynamic(
  () =>
    import('@/components/automations/automation-form-dialog').then((m) => m.AutomationFormDialog),
  { loading: () => null },
)
import {
  deriveAutomationTerminalReason,
  type AutomationTerminalReason,
  type AutomationTerminalTone,
} from '@ihui/shared/utils/automation-terminal-reason'
import { RowDeleteButton } from '@/components/common/row-delete-button'

/** 周几代码 → i18n 键(静态映射) */
const WEEKDAY_LABEL_KEYS = {
  MO: 'weekdayMo',
  TU: 'weekdayTu',
  WE: 'weekdayWe',
  TH: 'weekdayTh',
  FR: 'weekdayFr',
  SA: 'weekdaySa',
  SU: 'weekdaySu',
} as const

/**
 * G-241 终态徽章的色调档 → Tailwind 类。
 * 档名集合(neutral/danger/warning/success)归 @ihui/shared 的判据单源,色值落本端 token
 * (同 badge-spec 规则 6:色值不下沉,允许两端不同形)。描边一律 border-transparent
 * —— 描边不得取墨档(AGENTS §4)。
 */
const TERMINAL_BADGE_CLASS: Record<AutomationTerminalTone, string> = {
  neutral: 'border-transparent bg-muted text-muted-foreground hover:bg-muted',
  danger: 'border-transparent bg-destructive/10 text-destructive hover:bg-destructive/10',
  warning: 'border-transparent bg-amber-500/15 text-amber-600 hover:bg-amber-500/15',
  success: 'border-transparent bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15',
}

/**
 * G-241 终态徽章:「这条自动化为什么不再跑了」。
 * 无终态(null / 取值不在封闭集内)⇒ 整块不渲染,列表保持原状;判据单源在 @ihui/shared,
 * 本页不各写一套 switch。
 */
function TerminalBadge({ reason }: { reason: AutomationTerminalReason | null }) {
  const t = useTranslations('automations')
  const terminal = deriveAutomationTerminalReason(reason)
  if (!terminal) return null
  return (
    <Badge className={TERMINAL_BADGE_CLASS[terminal.tone]}>
      {t(`terminalReason.${terminal.i18nSuffix}`)}
    </Badge>
  )
}

function formatDateTime(value: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
}

/** 自动化列表每页条数：与共享分页器同口径，不再一次只显示前 100 条。 */
const PAGE_SIZE = 20

export default function AutomationsPage() {
  const t = useTranslations('automations')
  const tc = useTranslations('common')
  const tdt = useTranslations('dataTable')
  const toast = useToast()
  // 自媒体定时任务为全站唯一调度器（两条全局内置任务），只对管理员展示，避免普通账号误改全局计划
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)

  const [items, setItems] = React.useState<UserAutomation[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [runningId, setRunningId] = React.useState<string | null>(null)
  const [deleting, setDeleting] = React.useState<UserAutomation | null>(null)
  const [deletePending, setDeletePending] = React.useState(false)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<UserAutomation | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await listAutomations({ limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })
      setItems(res.items)
      setTotal(res.total ?? res.items.length)
    } catch (err) {
      setLoadError(toFriendlyOr(err, t('toast.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [page, t])

  React.useEffect(() => {
    void load()
  }, [load])

  const handleRunNow = async (a: UserAutomation) => {
    setRunningId(a.id)
    try {
      const res = await runAutomation(a.id)
      toast.success(t('toast.runDone'), res.summary.slice(0, 120))
      await load()
    } catch (err) {
      toast.error(t('toast.runFailed'), toFriendlyOr(err, ''))
    } finally {
      setRunningId(null)
    }
  }

  const handleToggleStatus = async (a: UserAutomation) => {
    const next = a.status === 'active' ? 'paused' : 'active'
    try {
      await updateAutomation(a.id, { status: next })
      toast.success(next === 'active' ? t('toast.resumed') : t('toast.paused'))
      await load()
    } catch (err) {
      toast.error(t('toast.updateFailed'), toFriendlyOr(err, ''))
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeletePending(true)
    try {
      await deleteAutomation(deleting.id)
      toast.success(t('toast.deleted'))
      setDeleting(null)
      if (items.length === 1 && page > 1) setPage((p) => p - 1)
      else await load()
    } catch (err) {
      toast.error(t('toast.deleteFailed'), toFriendlyOr(err, ''))
    } finally {
      setDeletePending(false)
    }
  }

  /** 计划描述:once 显示定时;recurring 按频率描述 */
  const describeSchedule = (a: UserAutomation): string => {
    if (a.scheduleType === 'once') {
      return `${t('schedule.oncePrefix')} ${formatDateTime(a.scheduledAt)}`
    }
    const parts: Record<string, string> = {}
    for (const seg of (a.rrule ?? '').split(';')) {
      const idx = seg.indexOf('=')
      if (idx > 0) parts[seg.slice(0, idx).trim().toUpperCase()] = seg.slice(idx + 1).trim()
    }
    const time =
      parts.BYHOUR !== undefined || parts.BYMINUTE !== undefined
        ? `${String(Number(parts.BYHOUR ?? '0')).padStart(2, '0')}:${String(
            Number(parts.BYMINUTE ?? '0'),
          ).padStart(2, '0')}`
        : ''
    const freq = parts.FREQ?.toUpperCase()
    if (freq === 'HOURLY') return t('schedule.hourly')
    if (freq === 'DAILY') return `${t('schedule.daily')} ${time}`
    if (freq === 'WEEKLY' && parts.BYDAY) {
      const dayNames = parts.BYDAY.split(',')
        .map((d) => {
          const key = WEEKDAY_LABEL_KEYS[d.trim().toUpperCase() as keyof typeof WEEKDAY_LABEL_KEYS]
          return key ? t(key) : d
        })
        .join(' / ')
      return `${t('schedule.weekly')} ${dayNames} ${time}`
    }
    return a.rrule ?? t('schedule.unknown')
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-heading font-semibold">{t('title')}</h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <Link
          href="/workflows"
          className="mt-1 inline-block shrink-0 text-label text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
        >
          {t('relatedWorkflows')}
        </Link>
      </div>

      <Tabs defaultValue="agent" className="space-y-4">
        <TabsList>
          <TabsTrigger value="agent">{t('tabs.agent')}</TabsTrigger>
          {isAdmin && <TabsTrigger value="selfMedia">{t('tabs.selfMedia')}</TabsTrigger>}
        </TabsList>

        <TabsContent value="agent" className="space-y-4">
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              {t('refresh')}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null)
                setDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              {t('create')}
            </Button>
          </div>

          {loading && items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-16 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : loadError ? (
            <ErrorState
              message={loadError}
              onRetry={() => void load()}
              retryLabel={tc('retry')}
            />
          ) : items.length === 0 ? (
            <Empty icon={Zap} title={t('empty')} />
          ) : (
            <div className="flex flex-col gap-3">
              {items.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg bg-card p-3 transition-colors hover:bg-muted/30"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-body font-medium">{a.name}</span>
                        {a.status === 'active' ? (
                          <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/15">
                            {t('status.active')}
                          </Badge>
                        ) : (
                          <Badge className="border-transparent bg-muted text-muted-foreground hover:bg-muted">
                            {t('status.paused')}
                          </Badge>
                        )}
                        <TerminalBadge reason={a.terminalReason} />
                        <span className="text-label text-muted-foreground">
                          {describeSchedule(a)}
                        </span>
                      </div>
                      {a.lastRunAt && (
                        <div className="text-label text-muted-foreground">
                          {t('lastRunAt')}: {formatDateTime(a.lastRunAt)}
                        </div>
                      )}
                      {a.lastResult?.summary && (
                        <div className="truncate text-label text-muted-foreground">
                          {t('lastResult')}: {a.lastResult.summary}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Tooltip content={t('action.runNow')}>
                        {/* disabled 时 Radix Trigger 收不到 pointer 事件 → 提示会静默消失,
                            故必须由外层 span 承接 trigger(守门 18 的 Tooltip+disabled 规则) */}
                        <span className="inline-flex">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleRunNow(a)}
                            disabled={runningId === a.id}
                          >
                            {runningId === a.id ? (
                              <Loading iconOnly size="md" className="h-4 w-4" />
                            ) : (
                              <Zap className="h-4 w-4" />
                            )}
                            {t('action.runNow')}
                          </Button>
                        </span>
                      </Tooltip>
                      <Tooltip
                        content={a.status === 'active' ? t('action.pause') : t('action.resume')}
                      >
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleToggleStatus(a)}
                        >
                          {a.status === 'active' ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                          {a.status === 'active' ? t('action.pause') : t('action.resume')}
                        </Button>
                      </Tooltip>
                      <Tooltip content={t('action.edit')}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(a)
                            setDialogOpen(true)
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                          {t('action.edit')}
                        </Button>
                      </Tooltip>
                      <Tooltip content={t('action.delete')}>
                        <RowDeleteButton onClick={() => setDeleting(a)}>
                          {t('action.delete')}
                        </RowDeleteButton>
                      </Tooltip>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!loading && !loadError && total > PAGE_SIZE ? (
            <ListPager
              summary={tdt('paginationSummary', {
                total,
                page,
                pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
              })}
              page={page}
              totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(Math.max(1, Math.ceil(total / PAGE_SIZE)), p + 1))}
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          ) : null}
        </TabsContent>

        {isAdmin && (
          <TabsContent value="selfMedia">
            <SelfMediaAutomationPanel />
          </TabsContent>
        )}
      </Tabs>

      {dialogOpen ? (
        <AutomationFormDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          editing={editing}
          onSaved={() => void load()}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null}
        title={t('deleteConfirm.title')}
        content={t('deleteConfirm.content', { name: deleting?.name ?? '' })}
        confirmText={t('delete')}
        cancelText={t('cancel')}
        variant="danger"
        loading={deletePending}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
