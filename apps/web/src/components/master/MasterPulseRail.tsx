// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏（2026-12-09 立，驾驶舱右栏）。
 *
 * 回答三个问题：现在有几件在跑、有几条审批压着、最近几次是什么结局。
 * 数据取不到就显示「未同步」，不拿 0 冒充「一切正常」——与本仓
 * 「没判不能写成判过」同一条纪律。
 */

import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Clock,
  History,
  ListTodo,
  Loader2,
  MessageSquare,
  Pause,
  RefreshCw,
  ShieldCheck,
  Square,
  Stethoscope,
  Store,
  UserPlus,
} from 'lucide-react'

import { ACTIVE_RUN_STATUSES } from '@ihui/shared'
import { toast } from '@/components/common/Toaster'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { useMasterHealth } from '@/hooks/use-master-health'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import { cn } from '@/lib/utils'
import { Button, Input, TapTarget } from '@ihui/ui-react'
import { MasterScheduleDialog } from './MasterScheduleDialog'
import { MasterRunErrorNotice } from './master-run-error'
import { describeMasterError } from './master-error-text'
import {
  controlMasterRun,
  describeRunControlResult,
  isPositiveRunOutcome,
} from './master-run-control'
import { agentLabel } from './my-tasks-labels'
import { formatMonthDayTime } from '@/lib/format'
import {
  desktopNotifyActive,
  desktopNotifySupported,
  readDesktopNotifyPreference,
  requestDesktopNotifyPermission,
  setDesktopNotifyPreference,
} from './master-desktop-notify'

const ACTIVE: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

/** 复盘入口递给总管的那句话：明确要数字、要归因、要可执行建议，不许编。 */
const DIGEST_PROMPT =
  '复盘一下最近七天的运行：用 run_summary 取真实数字，先说成功率与一共几件，再把失败的活逐件讲清楚错在哪、原因归成哪几类，最后给最多三条能当场执行的建议。数字取不到就直说取不到，不要编。'

const timeText = formatMonthDayTime

/**
 * 「已经跑了多久」（2026-12-13 补）。
 *
 * 在跑条要给的是进行时的手感：秒级不说废话，超过一分钟按分钟，
 * 超过一小时带分钟，跨天只说天 —— 不摆一串 00:03:27 让人自己做减法。
 * 时刻解析不出来就返回空串，宁可少一段也不显示 NaN。
 */
function elapsedText(from: string | null | undefined): string {
  if (!from) return ''
  const start = new Date(from).getTime()
  if (Number.isNaN(start)) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000))
  if (seconds < 60) return `已跑 ${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `已跑 ${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `已跑 ${hours} 小时 ${minutes % 60} 分`
  return `已跑 ${Math.floor(hours / 24)} 天`
}

function statusText(status: string): string {
  if (ACTIVE.has(status)) return '在跑'
  if (status === 'succeeded') return '完成'
  if (status === 'failed') return '失败'
  if (status === 'canceled') return '已停'
  if (status === 'paused') return '暂停'
  return status
}

/**
 * 运行卡上的执行者名（2026-12-13）。
 * 老 run 的 definitionName 是 `meeting-minutes-assistant` 这类机器名，直接渲染会让
 * 中文界面冒英文；服务端已按 definition_id 补了 definitionDisplayName，优先用它。
 * 取不到中文名时交给 agentLabel：它宁可显示「执行者」也不把机器名丢给用户。
 */
function runAgentLabel(run: {
  definitionName: string
  definitionDisplayName: string | null
}): string {
  const shown = run.definitionDisplayName?.trim() ?? ''
  if (shown) return (shown.split(/[:：]/)[0] ?? shown).trim() || shown
  return agentLabel(run.definitionName)
}

export interface MasterPulseRailProps {
  /**
   * 打开完整工作区（任务 / 审批 / 产物都由同一个抽屉承载，最多一层）。
   * 第二参带「只看哪一组任务」：点「失败」进去就该只看到失败，而不是全部。
   */
  onOpen?: (
    view: 'tasks' | 'approvals' | 'artifacts',
    opts?: { statusGroup?: 'running' | 'failed'; runId?: string },
  ) => void
  /** 打开全员体检（2026-12-14）：只读账本，独立一档，不混进注册台那几个视图。 */
  onOpenHealth?: () => void
  /** 打开经营账本（2026-12-17）：产出与成本一屏，独立一档，同体检。 */
  onOpenLedger?: () => void
  /** 打开扩编（2026-12-18）：现成班组套件一键补齐缺岗，与体检/账本同属运营四屏。 */
  onOpenExpand?: () => void
  /** 打开变现路径（2026-12-18）：盘点产出 → 出变现方案 → 去落地。 */
  onOpenMonetize?: () => void
  className?: string
}

export function MasterPulseRail({
  onOpen,
  onOpenHealth,
  onOpenLedger,
  onOpenExpand,
  onOpenMonetize,
  className,
}: MasterPulseRailProps) {
  const pending = useMasterPendingCount()
  const pulse = useMasterRunPulse()
  const [scheduleOpen, setScheduleOpen] = React.useState(false)
  // 桌面通知开关：初值按「已授权 + 偏好开」判断，首帧不读浏览器对象以免 SSR 不一致。
  const [notifyOn, setNotifyOn] = React.useState(false)
  React.useEffect(() => {
    setNotifyOn(desktopNotifyActive())
  }, [])

  const toggleNotify = React.useCallback(async () => {
    if (!desktopNotifySupported()) {
      toast('这个浏览器不支持桌面通知', { description: '换成 Chrome / Edge 再来' })
      return
    }
    if (notifyOn) {
      setDesktopNotifyPreference(false)
      setNotifyOn(false)
      toast.success('已关闭桌面通知')
      return
    }
    if (readDesktopNotifyPreference() === 'off') setDesktopNotifyPreference(true)
    const permission = await requestDesktopNotifyPermission()
    if (permission !== 'granted') {
      toast.error('浏览器没给通知权限', {
        description: '点地址栏左侧的站点图标，把「通知」改为允许，再回来点一次',
      })
      return
    }
    setNotifyOn(true)
    toast.success('已开启桌面通知', { description: '页面切到后台时，任务完成或待确认会弹系统通知' })
  }, [notifyOn])

  /**
   * 在跑条目就地控制（2026-12-16）：暂停 / 停止 / 查原因不用再跳任务页。
   * 请求走与 MasterRunControlPanel 同一条控制面（master-run-control.ts），
   * 结果码→人话也在那一处翻译，动态栏只负责弹提示与补一拍读数。
   */
  const [controllingRunId, setControllingRunId] = React.useState('')
  const controlRun = React.useCallback(
    async (runId: string, action: 'pause' | 'stop') => {
      if (controllingRunId) return
      setControllingRunId(runId)
      try {
        const result = await controlMasterRun(runId, action)
        const text = describeRunControlResult(result)
        if (isPositiveRunOutcome(result)) toast.success(text)
        else toast.error(text)
        refreshMasterRunPulse()
      } catch (err) {
        toast.error('没控制成', { description: describeMasterError(err, '稍后再试') })
      } finally {
        setControllingRunId('')
      }
    },
    [controllingRunId],
  )
  /**
   * 在跑条目就地「补一句话」（2026-12-16）：run_talk 不再只藏在「任务运行」面板里
   * 等人手粘运行编号。展开就在这条旁边，回车发出、Esc 收起；发出后点刷新读数。
   */
  const [talkRunId, setTalkRunId] = React.useState('')
  const [talkText, setTalkText] = React.useState('')
  const submitTalk = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>, runId: string) => {
      event.preventDefault()
      const message = talkText.trim()
      if (!message || controllingRunId) return
      setControllingRunId(runId)
      try {
        const result = await controlMasterRun(runId, 'talk', { message })
        const text = describeRunControlResult(result)
        if (isPositiveRunOutcome(result)) {
          toast.success(text)
          setTalkRunId('')
          setTalkText('')
        } else {
          toast.error(text)
        }
        refreshMasterRunPulse()
      } catch (err) {
        toast.error('话没带到', { description: describeMasterError(err, '稍后再试') })
      } finally {
        setControllingRunId('')
      }
    },
    [controllingRunId, talkText],
  )
  /** 查原因：把运行编号交给总管对话，让它去读日志讲清楚卡在哪、为什么。 */
  const askWhyRun = React.useCallback((runId: string, agentName: string) => {
    useAiPanelStore.getState().openMaster()
    useMasterFollowupStore
      .getState()
      .enqueue(`帮我看看运行 ${runId}（${agentName}）现在卡在哪/出了什么问题，讲清楚原因`)
  }, [])

  const unavailable = pulse.unavailable
  const loading = pulse.settled === false
  const activeCount = pulse.active
  const failedCount = pulse.failed
  // 体检角标（2026-12-14）：只取「需处置」这一个数，够了。
  // 红点比「差 3 个红」更该被看见；具体是谁病了，点开体检面板看明细。
  const health = useMasterHealth()
  const sickCount = health.unavailable ? null : health.counts.critical
  // 在跑的单独起一段（2026-12-13）：原先把 running 混在「最近运行」里，
  // 用户只看到一个绿点，读不出「现在谁在跑、跑了多久」。分开后上面是进行时、下面是已结束。
  const activeRuns = pulse.items.filter((run) => ACTIVE.has(run.status))
  const recent = pulse.items.filter((run) => !ACTIVE.has(run.status)).slice(0, 6)

  const tiles = [
    {
      key: 'active',
      label: '在跑',
      value: activeCount,
      icon: Activity,
      tone: 'text-master-green',
      bg: 'bg-master-green-soft',
      onClick: () => onOpen?.('tasks', { statusGroup: 'running' }),
    },
    {
      key: 'pending',
      label: '待确认',
      value: pending,
      icon: ShieldCheck,
      tone: 'text-master-gold',
      bg: 'bg-master-gold-soft',
      onClick: () => onOpen?.('approvals'),
    },
    {
      key: 'failed',
      label: '失败',
      value: failedCount,
      icon: AlertTriangle,
      tone: 'text-master-red',
      bg: 'bg-master-red-soft',
      onClick: () => onOpen?.('tasks', { statusGroup: 'failed' }),
    },
  ] as const

  // 三个数字都能点，但读屏只能听到「在跑」「3」两段文字：把去向和条数一起说清楚，
  // 也不拿「—」冒充 0（取不到时说「暂未取到」）。
  const tileLabel = (tile: (typeof tiles)[number]): string => {
    const n = tile.value
    const has = typeof n === 'number'
    if (tile.key === 'pending') {
      return has ? `待确认 ${n} 件，去审批处理` : '待确认条数暂未取到，去审批处理'
    }
    if (tile.key === 'failed') {
      return has ? `失败 ${n} 条，查看任务` : '失败条数暂未取到，查看任务'
    }
    return has ? `在跑 ${n} 条，查看任务` : '在跑条数暂未取到，查看任务'
  }

  return (
    <>
      <section
        className={cn(
          // 与左侧智能体库同一张实底脸（2026-12-14 收口）：不透明、无模糊、一点投影。
          // @container：按钮文字按「这一栏的宽度」显隐，而不是看整个浏览器窗口（右栏可拖拽 260–420）。
          'flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-stroke-subtle bg-master-surface shadow-elevation-sm @container',
          className,
        )}
        aria-label="总管动态"
      >
        <header className="flex shrink-0 items-center justify-between gap-2 px-3 pt-3">
          <h2 className="section-title-sm shrink-0 text-master-ink">总管动态</h2>
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
            {loading ? (
              <span className="inline-flex items-center gap-1 text-size-caption text-master-ink-faint">
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-master-ink-faint"
                  aria-hidden
                />
                同步中
              </span>
            ) : unavailable ? (
              <TooltipProvider>
                <Tooltip content="运行账本暂时读不到：点一下立刻重试，也会每 30 秒自动重试">
                  <TapTarget
                    type="button"
                    onClick={refreshMasterRunPulse}
                    aria-label="重试读取运行账本"
                    className="cursor-pointer text-size-caption text-master-ink-subtle underline decoration-dotted underline-offset-2 transition hover:text-master-ink"
                  >
                    未同步
                  </TapTarget>
                </Tooltip>
              </TooltipProvider>
            ) : null}
            <TapTarget
              type="button"
              onClick={() => void toggleNotify()}
              aria-pressed={notifyOn}
              aria-label={notifyOn ? '关闭桌面通知' : '开启桌面通知'}
              className="flex h-6 w-6 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
            >
              {notifyOn ? (
                <Bell className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <BellOff className="h-3.5 w-3.5" aria-hidden />
              )}
            </TapTarget>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => setScheduleOpen(true)}
              aria-label="待办：定时任务与待你确认的事"
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <ListTodo className="h-3 w-3" aria-hidden />
              待办
              {/* 角标只在真读到条数且 >0 时出现:读不到不画 0,与侧栏/托盘同一份读数。 */}
              {typeof pending === 'number' && pending > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-gold-soft px-1 pt-px text-size-badge leading-none tabular-nums text-master-gold">
                  {pending}
                </span>
              ) : null}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                useAiPanelStore.getState().openMaster()
                useMasterFollowupStore.getState().enqueue(DIGEST_PROMPT)
              }}
              aria-label="让总管复盘最近七天的运行"
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <History className="h-3 w-3" aria-hidden />
              {/* 右栏可拖拽变宽（260–420）：按钮文字按栏宽显隐（@container），
                  而不是看浏览器视口——拖宽就出字，拖窄就只留图标，aria-label 已经说全了动作。 */}
              <span className="hidden @[400px]:inline">复盘</span>
            </Button>
            {/* 体检入口（2026-12-14）：有红灯才出角标。健康时不画 0，
                避免「0」被读成「能力为空」；读不到也不画。 */}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onOpenHealth?.()}
              aria-label={
                typeof sickCount === 'number' && sickCount > 0
                  ? `全员体检：${sickCount} 个智能体需处置`
                  : '全员体检'
              }
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <Stethoscope className="h-3 w-3" aria-hidden />
              <span className="hidden @[400px]:inline">体检</span>
              {typeof sickCount === 'number' && sickCount > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-red-soft px-1 pt-px text-size-badge leading-none tabular-nums text-master-red">
                  {sickCount}
                </span>
              ) : null}
            </Button>
            {/* 账本入口（2026-12-17）：产出与成本一屏，与「体检」同档；
                同样窄屏只留图标（aria-label 说全），拓到 2xl 再出字。 */}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onOpenLedger?.()}
              aria-label="经营账本：产出与成本"
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <BookOpen className="h-3 w-3" aria-hidden />
              <span className="hidden @[400px]:inline">账本</span>
            </Button>
            {/* 扩编 / 变现入口（2026-12-18）：与体检 / 账本同属运营四屏，四屏已并入
                工作区同一条页签；这两枚在动态栏只留图标（栏宽最多 420，放不下六个字），
                aria-label 说全去向。 */}
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onOpenExpand?.()}
              aria-label="扩编：一键补齐班组缺的岗位"
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <UserPlus className="h-3 w-3" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onOpenMonetize?.()}
              aria-label="变现路径：盘点产出与出方案"
              className="h-auto gap-1 px-1.5 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
            >
              <Store className="h-3 w-3" aria-hidden />
            </Button>
          </div>
        </header>

        <div className="mt-2 grid shrink-0 grid-cols-3 gap-1.5 px-3">
          {tiles.map((tile) => {
            const Icon = tile.icon
            return (
              <TapTarget
                key={tile.key}
                type="button"
                onClick={tile.onClick}
                aria-label={tileLabel(tile)}
                className={cn(
                  'group relative flex flex-col items-start gap-0.5 rounded-lg px-2 py-1.5 text-left transition hover:opacity-90',
                  tile.bg,
                )}
              >
                <span className={cn('inline-flex items-center gap-1 text-size-caption', tile.tone)}>
                  <Icon className="h-3 w-3" aria-hidden />
                  {tile.label}
                </span>
                <span className={cn('text-base font-semibold tabular-nums', tile.tone)}>
                  {tile.value === null ? (loading ? '…' : '—') : tile.value}
                </span>
                {/* 数字卡能点开对应工作区：给一枚只在悬浮时出现的箭头，别让"能点"靠猜。 */}
                <ChevronRight
                  className="pointer-events-none absolute right-1 top-1 h-3 w-3 opacity-0 transition group-hover:opacity-60"
                  aria-hidden
                />
              </TapTarget>
            )
          })}
        </div>

        {activeRuns.length > 0 && (
          <div className="mt-3 shrink-0 px-3">
            <div className="flex items-center justify-between">
              <span className="text-label font-medium text-master-ink-muted">正在跑</span>
              <span className="inline-flex items-center gap-1 text-size-badge text-master-green">
                <span className="h-1.5 w-1.5 rounded-full bg-master-green" aria-hidden />
                {activeRuns.length}
              </span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {activeRuns.slice(0, 4).map((run) => {
                const elapsed = elapsedText(run.startedAt ?? run.createdAt)
                const agentName = runAgentLabel(run)
                const busyThis = controllingRunId === run.id
                return (
                  <li
                    key={run.id}
                    className="rounded-md bg-master-green-soft transition hover:opacity-95"
                  >
                    <div className="flex items-center gap-0.5 pr-1">
                      {/* 主区仍是一整块可点：点了去任务页看这条的详情；
                          旁边四枚小图标是就地动作（补一句话 / 暂停 / 停止 / 查原因），兄弟节点不嵌套。 */}
                      <TapTarget
                        type="button"
                        onClick={() => onOpen?.('tasks', { runId: run.id })}
                        aria-label={['查看正在跑的任务', agentName, elapsed]
                          .filter(Boolean)
                          .join('：')}
                        className="min-w-0 flex-1 rounded-md px-2 py-1.5 text-left transition hover:opacity-85"
                      >
                        <span className="flex items-center gap-1.5">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-master-green"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                            {agentName}
                          </span>
                          <span className="shrink-0 text-size-badge tabular-nums text-master-green">
                            {elapsed}
                          </span>
                        </span>
                      </TapTarget>
                      <TapTarget
                        type="button"
                        disabled={busyThis}
                        onClick={() => {
                          if (talkRunId === run.id) {
                            setTalkRunId('')
                            setTalkText('')
                          } else {
                            setTalkRunId(run.id)
                            setTalkText('')
                          }
                        }}
                        aria-label={`给「${agentName}」补一句话`}
                        aria-expanded={talkRunId === run.id}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-surface hover:text-master-ink disabled:opacity-40"
                      >
                        <MessageSquare className="h-3 w-3" aria-hidden />
                      </TapTarget>
                      <TapTarget
                        type="button"
                        disabled={busyThis}
                        onClick={() => void controlRun(run.id, 'pause')}
                        aria-label={`暂停「${agentName}」这条正在跑的任务`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-surface hover:text-master-ink disabled:opacity-40"
                      >
                        {busyThis ? (
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                        ) : (
                          <Pause className="h-3 w-3" aria-hidden />
                        )}
                      </TapTarget>
                      <TapTarget
                        type="button"
                        disabled={busyThis}
                        onClick={() => void controlRun(run.id, 'stop')}
                        aria-label={`停止「${agentName}」这条正在跑的任务`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-master-red transition hover:bg-master-surface disabled:opacity-40"
                      >
                        <Square className="h-3 w-3" aria-hidden />
                      </TapTarget>
                      <TapTarget
                        type="button"
                        onClick={() => askWhyRun(run.id, agentName)}
                        aria-label={`问总管「${agentName}」这条任务卡在哪`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-surface hover:text-master-ink"
                      >
                        <CircleHelp className="h-3 w-3" aria-hidden />
                      </TapTarget>
                    </div>
                    {talkRunId === run.id ? (
                      <form
                        onSubmit={(event) => void submitTalk(event, run.id)}
                        className="flex items-center gap-1 px-2 pb-2"
                      >
                        <Input
                          autoFocus
                          value={talkText}
                          onChange={(event) => setTalkText(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              setTalkRunId('')
                              setTalkText('')
                            }
                          }}
                          disabled={busyThis}
                          aria-label={`给「${agentName}」这条任务补一句话`}
                          placeholder="补一句话，比如：先别改样式，把接口接上"
                          className="h-7 min-w-0 flex-1 rounded-md bg-master-surface px-2 text-size-caption text-master-ink"
                        />
                        <Button
                          type="submit"
                          variant="ghost"
                          size="2xs"
                          disabled={busyThis || !talkText.trim()}
                          className="shrink-0"
                        >
                          发出去
                        </Button>
                      </form>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            {activeRuns.length > 4 ? (
              <TapTarget
                type="button"
                onClick={() => onOpen?.('tasks', { statusGroup: 'running' })}
                className="mt-1 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle transition hover:text-master-ink"
              >
                还有 {activeRuns.length - 4} 条在跑
                <ChevronRight className="h-3 w-3" aria-hidden />
              </TapTarget>
            ) : null}
          </div>
        )}

        <div className="mt-3 flex min-h-0 flex-1 flex-col px-3 pb-3">
          <div className="flex items-center justify-between">
            <span className="text-label font-medium text-master-ink-muted">最近运行</span>
            <div className="flex items-center gap-0.5">
              {/* 正常态也要能手动拉一次：不想等 30 秒轮询，就点这枚。 */}
              <TapTarget
                type="button"
                onClick={refreshMasterRunPulse}
                aria-label="刷新运行账本"
                className="inline-flex h-5 w-5 items-center justify-center rounded-md text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
              >
                <RefreshCw className="h-3 w-3" aria-hidden />
              </TapTarget>
              <Button
                variant="ghost"
                size="xs"
                onClick={() => onOpen?.('tasks')}
                className="h-auto gap-0.5 px-1 py-0.5 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink [&_svg]:size-3"
              >
                全部
                <ChevronRight className="h-3 w-3" aria-hidden />
              </Button>
            </div>
          </div>

          {recent.length === 0 ? (
            <div className="mt-3">
              <p className="text-size-label leading-5 text-master-ink-subtle">
                {loading
                  ? '正在读取运行账本…'
                  : unavailable
                    ? '运行账本暂时读不到，稍后再看。'
                    : activeRuns.length > 0
                      ? '还没有已结束的运行，上面是正在跑的。'
                      : '还没有运行记录。跟总管说一句，第一件活跑完就会出现在这里。'}
              </p>
              {/* 空态必须能行动：只留一句话等于让人自己猜怎么跑第一件活。 */}
              {!loading && !unavailable && activeRuns.length === 0 ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => useAiPanelStore.getState().openMaster()}
                  className="mt-1 gap-1 px-2 py-1 text-size-caption text-master-ink-subtle hover:bg-master-soft hover:text-master-ink"
                >
                  让总管跑第一件活
                  <ChevronRight className="h-3 w-3" aria-hidden />
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="mt-2 min-h-0 space-y-1 overflow-y-auto">
              {recent.map((run) => (
                <li key={run.id}>
                  <TapTarget
                    type="button"
                    onClick={() => onOpen?.('tasks', { runId: run.id })}
                    aria-label={[
                      '查看任务',
                      runAgentLabel(run),
                      statusText(run.status),
                      timeText(run.createdAt),
                    ]
                      .filter(Boolean)
                      .join('：')}
                    className="w-full rounded-md px-2 py-1.5 text-left transition hover:bg-master-soft"
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          run.status === 'failed' ? 'bg-master-red' : 'bg-master-ink-faint',
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1 truncate text-size-label text-master-ink">
                        {runAgentLabel(run)}
                      </span>
                      <span className="shrink-0 text-size-badge text-master-ink-subtle">
                        {statusText(run.status)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 pl-3 text-size-badge text-master-ink-subtle">
                      <Clock className="h-2.5 w-2.5" aria-hidden />
                      {timeText(run.createdAt)}
                    </div>
                    {/* 失败原因前置到列表（2026-12-15）：以前只有点进详情才看得到为什么失败，
                        动态栏里六条记录中最该被看见的那一条反而只写「失败」两个字。
                        这里用统一外观（MasterRunErrorNotice 会清洗英文布尔/内部 id），
                        单行截断，不撑高列表；完整原因与「查原因」仍在详情里。 */}
                    {run.status === 'failed' && run.errorMessage ? (
                      <div className="mt-0.5 pl-3">
                        <MasterRunErrorNotice
                          message={run.errorMessage}
                          variant="line"
                          lines={1}
                          className="text-size-badge"
                        />
                      </div>
                    ) : null}
                  </TapTarget>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <MasterScheduleDialog
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        pendingCount={pending}
        onOpenApprovals={() => {
          setScheduleOpen(false)
          onOpen?.('approvals')
        }}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
