// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * /start 命令栏的执行结果卡（2026-11-29 立）。
 *
 * 纪律：结果只展示真实接口返回的字段，不在这里二次编造“成功/已完成”；
 * 草稿必须给“去确认”的下一步，因为发布闸门仍然是人点的。
 */

import * as React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  FileText,
  Loader2,
  Play,
  Send,
} from 'lucide-react'

import { Button } from '@ihui/ui-react'
import type { StartAutomationControlAction, StartExecutionKind } from '@ihui/shared/capabilities'

import { apiOrThrow } from '@/lib/api'

export interface StartDraftCheck {
  code?: string
  level?: 'block' | 'warn' | string
  message?: string
}

export interface StartDraftResult {
  ok: boolean
  errorCode?: string
  message?: string
  title?: string
  content?: string
  hashtags?: string[]
  charCount?: number
  withinRange?: boolean
  titleLength?: number
  titleWithinRange?: boolean
  hashtagCount?: number
  targets?: Array<{ platform?: string; account_name?: string | null }>
  contentCheck?: { blocking?: number; warnings?: number; checks?: StartDraftCheck[] }
  taskId?: string
  status?: string
  missingPlatforms?: string[]
}

export interface StartStatsResult {
  since?: string
  days?: number
  tasks?: {
    total?: number
    success?: number
    failed?: number
    partial?: number
    draft?: number
    scheduled?: number
    running?: number
    overdue?: number
  }
  platforms?: Array<{ platform: string; total: number; success: number; failed: number }>
}

export interface StartQueueItem {
  taskId?: string
  title?: string
  status?: string
  platformCount?: number
  createdAt?: string
}

export interface StartQueueResult {
  items?: StartQueueItem[]
  count?: number
}

export interface StartAccountItem {
  platform?: string
  displayName?: string | null
  status?: string
}

export interface StartAccountsResult {
  items?: StartAccountItem[]
  count?: number
  summary?: Record<string, number>
}

export interface StartAutomationResult {
  id?: string
  name?: string
  prompt?: string
  scheduleType?: 'once' | 'recurring' | string
  rrule?: string | null
  scheduledAt?: string | null
  nextRunAt?: string | null
  status?: string
  timezone?: string
  lastResult?: { summary?: string | null } | null
}

export interface StartAutomationListResult {
  items?: StartAutomationResult[]
  total?: number
}

const PLATFORM_LABELS: Record<string, string> = {
  wechat: '公众号',
  weibo: '微博',
  xiaohongshu: '小红书',
  douyin: '抖音',
  bilibili: 'B站',
  zhihu: '知乎',
  toutiao: '头条',
  kuaishou: '快手',
  shipinhao: '视频号',
  csdn: 'CSDN',
  juejin: '掘金',
  youtube: 'YouTube',
  baijiahao: '百家号',
  qq: '企鹅号',
  dayihao: '大鱼号',
  netease: '网易号',
  sohu: '搜狐号',
  sina: '新浪号',
  jianshu: '简书',
  cnblogs: '博客园',
  segmentfault: 'SegmentFault',
  oschina: '开源中国',
  xigua: '西瓜视频',
  haokan: '好看视频',
}

export function startPlatformLabel(platform?: string): string {
  if (!platform) return '未知平台'
  return PLATFORM_LABELS[platform] ?? platform
}

function StatTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md border border-stroke-default bg-muted/20 px-3 py-2">
      <p className="text-caption text-muted-foreground">{label}</p>
      <p className="mt-0.5 section-title tracking-tight">{value}</p>
    </div>
  )
}

function DraftCard({
  data,
  brief,
  onReset,
}: {
  data: StartDraftResult
  brief?: string
  onReset: () => void
}) {
  const blocking = (data.contentCheck?.checks ?? []).filter((item) => item.level === 'block')

  if (!data.ok) {
    return (
      <div className="rounded-lg border border-stroke-default bg-card p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 text-warning-text" aria-hidden />
          <div className="min-w-0">
            <p className="text-body font-medium">没有落成草稿</p>
            <p className="mt-1 text-caption text-muted-foreground">
              {data.message || '服务端没有给出原因'}
            </p>
            {blocking.length > 0 && (
              <ul className="mt-2 space-y-1">
                {blocking.map((item, index) => (
                  <li
                    key={`${item.code ?? 'block'}-${index}`}
                    className="text-caption text-muted-foreground"
                  >
                    · {item.message ?? item.code ?? '合规自检未通过'}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onReset}>
            改一句再说
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link href={`/publish/ai-draft${brief ? `?q=${encodeURIComponent(brief)}` : ''}`}>
              去出稿页补全
              <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-stroke-default bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-success-text" aria-hidden />
          <p className="text-body font-medium">草稿已落到草稿箱，发布仍等你确认</p>
        </div>
        {data.taskId && (
          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-caption text-muted-foreground">
            {data.taskId}
          </span>
        )}
      </div>

      <div className="mt-3 rounded-md bg-muted/20 p-3">
        <p className="section-title-sm tracking-tight">
          {data.title || '（无标题）'}
          {typeof data.titleLength === 'number' && (
            <span
              className={
                data.titleWithinRange === false
                  ? 'ml-2 text-caption text-warning-text'
                  : 'ml-2 text-caption text-muted-foreground'
              }
            >
              {data.titleLength} 字
            </span>
          )}
        </p>
        {data.content && (
          <p className="mt-1 line-clamp-3 text-caption leading-relaxed text-muted-foreground">
            {data.content}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
        {typeof data.charCount === 'number' && (
          <span>
            正文 {data.charCount} 字
            {data.withinRange === false && (
              <span className="ml-1 text-warning-text">（超出 470–490）</span>
            )}
          </span>
        )}
        {typeof data.hashtagCount === 'number' && <span>话题词 {data.hashtagCount} 个</span>}
        {typeof data.contentCheck?.warnings === 'number' && data.contentCheck.warnings > 0 && (
          <span>合规提醒 {data.contentCheck.warnings} 条</span>
        )}
      </div>

      {Array.isArray(data.hashtags) && data.hashtags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {data.hashtags.slice(0, 6).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-primary/10 px-2 py-0.5 text-caption text-primary"
            >
              #{tag.replace(/^#/, '')}
            </span>
          ))}
        </div>
      )}

      {Array.isArray(data.targets) && data.targets.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {data.targets.map((target, index) => (
            <span
              key={`${target.platform}-${index}`}
              className="rounded-md border border-stroke-default px-2 py-0.5 text-caption"
            >
              {startPlatformLabel(target.platform)}
              {target.account_name ? ` · ${target.account_name}` : ''}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link
            href={`/publish/history?status=draft${data.taskId ? `&task=${encodeURIComponent(data.taskId)}` : ''}`}
          >
            <Send className="mr-1 h-3.5 w-3.5" aria-hidden />
            去确认发布
          </Link>
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/publish/history?status=draft">打开草稿箱</Link>
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          再写一句
        </Button>
      </div>
    </div>
  )
}

function formatNextRun(value?: string | null): string {
  if (!value) return '等待调度器计算下一次时间'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
}

const WEEKDAY_NAMES: Record<string, string> = {
  MO: '周一',
  TU: '周二',
  WE: '周三',
  TH: '周四',
  FR: '周五',
  SA: '周六',
  SU: '周日',
}

/** 把后端 rrule 翻译成人话；认不出的规则保留原文，不假装懂。 */
function automationRuleLabel(item: StartAutomationResult): string {
  if (item.scheduleType === 'once' || (!item.rrule && item.scheduledAt)) {
    return `一次性 ${formatNextRun(item.scheduledAt)}`
  }
  const rule = item.rrule
  if (!rule) return '未设置重复规则'
  const hour = rule.match(/BYHOUR=(\d+)/)?.[1]
  const minute = rule.match(/BYMINUTE=(\d+)/)?.[1]
  const clock = hour ? `${hour.padStart(2, '0')}:${(minute ?? '0').padStart(2, '0')}` : ''
  if (rule.includes('FREQ=HOURLY')) return '每小时'
  if (rule.includes('FREQ=DAILY')) return `每天${clock ? ` ${clock}` : ''}`
  if (rule.includes('FREQ=WEEKLY')) {
    const days = rule
      .match(/BYDAY=([^;]+)/)?.[1]
      ?.split(',')
      .map((day) => WEEKDAY_NAMES[day] ?? day)
      .join('、')
    return `每${days || '周'}${clock ? ` ${clock}` : ''}`
  }
  if (rule.includes('FREQ=MONTHLY')) {
    const day = rule.match(/BYMONTHDAY=(-?\d+)/)?.[1]
    const dayLabel = day === '-1' ? '最后一天' : day ? `${day}号` : ''
    return `每月${dayLabel}${clock ? ` ${clock}` : ''}`
  }
  return rule
}

function automationStatusLabel(status?: string): string {
  // active 的语义是“已启用、到点会跑”，不是“此刻正在执行”；写成“运行中”会让用户误以为
  // 有任务卡在执行。创建成功卡片同一状态已用“已启用”，两处必须一致。
  if (status === 'active') return '已启用'
  if (status === 'paused') return '已暂停'
  if (status === 'completed') return '已完成'
  if (status?.startsWith('failed')) return '失败'
  return status || '未知'
}

function normalizeAutomationMatch(value: string): string {
  return value.toLowerCase().replace(/[：]/g, ':').replace(/\s+/g, '')
}

/** 把“每天9点”“每周一9点半”换成规则里的“每天09:00”“每周一09:30”，便于人话匹配。 */
function canonicalAutomationTime(value: string): string {
  let text = normalizeAutomationMatch(value)
  text = text.replace(/(\d{1,2})点(半|\d{1,2}分?)?/g, (_match, hour, minuteRaw) => {
    const hh = String(Number(hour)).padStart(2, '0')
    const minute =
      minuteRaw === '半'
        ? '30'
        : minuteRaw
          ? String(Number(String(minuteRaw).replace('分', ''))).padStart(2, '0')
          : '00'
    return `${hh}:${minute}`
  })
  text = text.replace(/(\d{1,2}):(\d{1,2})/g, (_match, hour, minute) => {
    return `${String(Number(hour)).padStart(2, '0')}:${String(Number(minute)).padStart(2, '0')}`
  })
  return text
}

function automationMatchesTarget(item: StartAutomationResult, target?: string | null): boolean {
  if (!target) return true
  const needle = canonicalAutomationTime(target)
  if (!needle) return true
  const candidates = [
    item.name,
    item.prompt,
    automationRuleLabel(item),
    automationStatusLabel(item.status),
  ]
    .filter((value): value is string => Boolean(value))
    .map(canonicalAutomationTime)
  return candidates.some(
    (candidate) => candidate.includes(needle) || (needle.length >= 2 && needle.includes(candidate)),
  )
}

function AutomationCard({
  data,
  scheduleLabel,
  onReset,
}: {
  data: StartAutomationResult
  scheduleLabel?: string
  onReset: () => void
}) {
  const [runPending, setRunPending] = React.useState(false)
  const [runSummary, setRunSummary] = React.useState<string | null>(null)
  const [runError, setRunError] = React.useState<string | null>(null)

  const runNow = React.useCallback(async () => {
    if (!data.id || runPending) return
    setRunPending(true)
    setRunError(null)
    setRunSummary(null)
    try {
      const result = await apiOrThrow<{ id?: string; summary?: string }>(
        `/api/automations/${encodeURIComponent(data.id)}/run-now`,
        { method: 'POST', timeoutMs: 300_000 },
      )
      setRunSummary(result.summary?.trim() || '这一次已执行完成')
    } catch (error) {
      setRunError((error as Error).message || '立即执行失败')
    } finally {
      setRunPending(false)
    }
  }, [data.id, runPending])

  return (
    <div className="rounded-lg border border-stroke-default bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
          <p className="text-body font-medium">自动化任务已创建，到点由 AI 执行</p>
        </div>
        {data.status && (
          <span className="rounded-md bg-muted px-2 py-0.5 text-caption text-muted-foreground">
            状态：{data.status === 'active' ? '已启用' : data.status}
          </span>
        )}
      </div>

      <div className="mt-3 rounded-md bg-muted/20 p-3">
        <p className="section-title-sm tracking-tight">{data.name || 'AI 自动化任务'}</p>
        <p className="mt-1 text-caption text-muted-foreground">
          {scheduleLabel ?? '计划时间'} · 下一次执行 {formatNextRun(data.nextRunAt)}
        </p>
        {data.prompt && (
          <p className="mt-2 line-clamp-2 text-caption leading-relaxed text-muted-foreground">
            {data.prompt}
          </p>
        )}
      </div>

      {runSummary && (
        <p className="mt-3 rounded-md bg-primary/10 px-3 py-2 text-caption text-primary">
          已运行：{runSummary}
        </p>
      )}
      {runError && (
        <p className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-caption text-destructive">
          {runError}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => void runNow()}
          disabled={!data.id || runPending}
        >
          {runPending ? (
            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Play className="mr-1 h-3.5 w-3.5" aria-hidden />
          )}
          {runPending ? '正在执行' : '立即执行'}
        </Button>
        <Button size="sm" variant="outline" asChild>
          <Link href="/automations">打开自动化中心</Link>
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          再设一个
        </Button>
      </div>
    </div>
  )
}

function AutomationListCard({
  data,
  onReset,
  controlAction,
  controlTarget,
}: {
  data: StartAutomationListResult
  onReset: () => void
  controlAction?: StartAutomationControlAction
  controlTarget?: string | null
}) {
  const [items, setItems] = React.useState<StartAutomationResult[]>(data.items ?? [])
  const [total, setTotal] = React.useState(data.total ?? data.items?.length ?? 0)
  const [actionDone, setActionDone] = React.useState(false)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  // 同一 tick 内连续触发（双击/表单冒泡）时，busyId 的 setState 还没落盘，
  // 会让同一行发出两次 run-now，一次成功、一次 409，后者的错误还会把成功提示覆盖。
  // 用同步 ref 做单飞闸门，保证一条自动化同一时刻只有一次写操作。
  const busyRef = React.useRef<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null)

  // 删除成功后退出“控制态”，把剩下的任务按普通列表展示，避免继续显示“匹配 0 条 / 共旧总数”。
  const activeControlAction = actionDone ? undefined : controlAction
  const activeControlTarget = actionDone ? null : controlTarget
  const matchedItems = activeControlAction
    ? items.filter((item) => automationMatchesTarget(item, activeControlTarget))
    : items
  const visibleItems =
    activeControlAction && activeControlTarget && matchedItems.length === 0 ? items : matchedItems
  const noExactMatch = Boolean(
    activeControlAction && activeControlTarget && matchedItems.length === 0,
  )

  const toggle = React.useCallback(async (item: StartAutomationResult) => {
    if (!item.id || busyRef.current) return
    const nextStatus = item.status === 'active' ? 'paused' : 'active'
    busyRef.current = item.id
    setBusyId(item.id)
    setError(null)
    setNotice(null)
    try {
      const updated = await apiOrThrow<StartAutomationResult>(
        `/api/automations/${encodeURIComponent(item.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus }),
          headers: { 'Content-Type': 'application/json' },
          timeoutMs: 30_000,
        },
      )
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, ...updated } : row)),
      )
      setNotice(`${nextStatus === 'paused' ? '已暂停' : '已恢复'}「${item.name || '未命名任务'}」`)
    } catch (err) {
      setError((err as Error).message || '操作失败')
    } finally {
      busyRef.current = null
      setBusyId(null)
    }
  }, [])

  const control = React.useCallback(
    async (item: StartAutomationResult) => {
      if (!item.id || busyRef.current || !controlAction) return
      if (controlAction === 'delete' && confirmDeleteId !== item.id) {
        setConfirmDeleteId(item.id)
        setNotice(null)
        return
      }
      busyRef.current = item.id
      setBusyId(item.id)
      setError(null)
      setNotice(null)
      try {
        if (controlAction === 'run') {
          setNotice(`正在执行「${item.name || '未命名任务'}」…`)
          await apiOrThrow<{ id?: string; summary?: string }>(
            `/api/automations/${encodeURIComponent(item.id)}/run-now`,
            { method: 'POST', timeoutMs: 300_000 },
          )
          setActionDone(true)
          setNotice(`已触发「${item.name || '未命名任务'}」`)
        } else if (controlAction === 'delete') {
          await apiOrThrow<{ id?: string }>(`/api/automations/${encodeURIComponent(item.id)}`, {
            method: 'DELETE',
            timeoutMs: 30_000,
          })
          setItems((current) => current.filter((row) => row.id !== item.id))
          setTotal((current) => Math.max(0, current - 1))
          setActionDone(true)
          setNotice(`已删除「${item.name || '未命名任务'}」`)
          setConfirmDeleteId(null)
        } else {
          const nextStatus = controlAction === 'pause' ? 'paused' : 'active'
          const updated = await apiOrThrow<StartAutomationResult>(
            `/api/automations/${encodeURIComponent(item.id)}`,
            {
              method: 'PATCH',
              body: JSON.stringify({ status: nextStatus }),
              headers: { 'Content-Type': 'application/json' },
              timeoutMs: 30_000,
            },
          )
          setItems((current) =>
            current.map((row) => (row.id === item.id ? { ...row, ...updated } : row)),
          )
          setNotice(
            `${controlAction === 'pause' ? '已暂停' : '已恢复'}「${item.name || '未命名任务'}」`,
          )
        }
      } catch (err) {
        // 立即执行是“触发”语义：服务端 409 表示这条已被调度器或上一次请求认领，
        // 此刻它确实在跑。把它当失败会让并发/网络重试反过来盖掉真正的成功反馈。
        if (controlAction === 'run' && (err as Error & { status?: number }).status === 409) {
          setActionDone(true)
          setNotice(`已触发「${item.name || '未命名任务'}」，正在执行中`)
        } else {
          setNotice(null)
          setError((err as Error).message || '操作失败')
        }
      } finally {
        busyRef.current = null
        setBusyId(null)
      }
    },
    [confirmDeleteId, controlAction],
  )

  const runNow = React.useCallback(async (item: StartAutomationResult) => {
    if (!item.id || busyRef.current) return
    busyRef.current = item.id
    setBusyId(item.id)
    setError(null)
    try {
      const result = await apiOrThrow<{ id?: string; summary?: string }>(
        `/api/automations/${encodeURIComponent(item.id)}/run-now`,
        { method: 'POST', timeoutMs: 300_000 },
      )
      setItems((current) =>
        current.map((row) =>
          row.id === item.id
            ? { ...row, lastResult: { summary: result.summary?.trim() || '已执行完成' } }
            : row,
        ),
      )
    } catch (err) {
      setError((err as Error).message || '立即执行失败')
    } finally {
      busyRef.current = null
      setBusyId(null)
    }
  }, [])

  const actionTitle =
    activeControlAction === 'run'
      ? '要立即执行哪一条自动化？'
      : activeControlAction === 'pause'
        ? '要暂停哪一条自动化？'
        : activeControlAction === 'resume'
          ? '要恢复哪一条自动化？'
          : activeControlAction === 'delete'
            ? '要删除哪一条自动化？'
            : '我的自动化任务'

  return (
    <div className="rounded-lg border border-stroke-default bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body font-medium">{actionTitle}</p>
        <span className="text-caption text-muted-foreground">
          {activeControlAction && activeControlTarget
            ? `匹配 ${matchedItems.length} 条 / 共 ${total} 条`
            : `共 ${total} 条`}
        </span>
      </div>

      {activeControlAction && (
        <p className="mt-1 text-caption text-muted-foreground">
          {activeControlTarget
            ? `匹配关键词：${activeControlTarget}`
            : '没点名任务，下面每条都可以单独操作。'}
          每次只动你点的那一条，不会批量处理。
        </p>
      )}
      {noExactMatch && (
        <p className="mt-2 rounded-md bg-amber-500/10 px-3 py-2 text-caption text-amber-700">
          没找到精确匹配「{activeControlTarget}」的任务，下面是全部任务；点哪条就只操作哪条。
        </p>
      )}

      {visibleItems.length === 0 ? (
        <p className="mt-3 rounded-md bg-muted/20 px-3 py-4 text-caption text-muted-foreground">
          {activeControlAction
            ? '没有可操作的自动化任务。先去建一条，或者换一句更具体的任务名。'
            : '还没有自动化任务。说一句“每天早上9点自动整理AI新闻”就能建第一条。'}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {visibleItems.map((item) => {
            const itemLabel = item.name || '未命名任务'
            const controlDisabled =
              !activeControlAction ||
              !item.id ||
              Boolean(busyId) ||
              (activeControlAction === 'pause' && item.status !== 'active') ||
              (activeControlAction === 'resume' && item.status !== 'paused')
            const controlText =
              activeControlAction === 'run'
                ? '立即执行这条'
                : activeControlAction === 'delete'
                  ? confirmDeleteId === item.id
                    ? '确认删除'
                    : '删除这条'
                  : activeControlAction === 'pause'
                    ? item.status === 'active'
                      ? '暂停这条'
                      : '已暂停'
                    : activeControlAction === 'resume'
                      ? item.status === 'paused'
                        ? '恢复这条'
                        : '已启用'
                      : null
            return (
              <div
                key={item.id ?? item.name}
                className="rounded-md border border-stroke-default p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-caption font-medium">{itemLabel}</p>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-caption text-muted-foreground">
                    {automationStatusLabel(item.status)}
                  </span>
                </div>
                <p className="mt-1 text-caption text-muted-foreground">
                  {automationRuleLabel(item)}
                  {item.nextRunAt ? ` · 下次 ${formatNextRun(item.nextRunAt)}` : ''}
                </p>
                {item.lastResult?.summary && (
                  <p className="mt-1 line-clamp-1 text-caption text-muted-foreground">
                    上次结果：{item.lastResult.summary}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeControlAction ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className={confirmDeleteId === item.id ? 'text-destructive' : undefined}
                        onClick={() => void control(item)}
                        disabled={controlDisabled}
                      >
                        {busyId === item.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden />
                        ) : null}
                        {controlText}
                      </Button>
                      {confirmDeleteId === item.id && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(null)}
                          disabled={Boolean(busyId)}
                        >
                          不删了
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void toggle(item)}
                        disabled={!item.id || Boolean(busyId)}
                      >
                        {busyId === item.id ? (
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" aria-hidden />
                        ) : (
                          <Play className="mr-1 h-3 w-3" aria-hidden />
                        )}
                        {item.status === 'active' ? '暂停' : '恢复'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void runNow(item)}
                        disabled={!item.id || Boolean(busyId)}
                      >
                        立即执行
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {notice && (
        <p className="mt-2 rounded-md bg-primary/10 px-3 py-2 text-caption text-primary">
          {notice}
        </p>
      )}
      {error && (
        <p className="mt-2 rounded-md bg-destructive/10 px-3 py-2 text-caption text-destructive">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild>
          <Link href="/automations">打开自动化中心</Link>
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onReset}>
          {controlAction ? '改一句' : '再建一个'}
        </Button>
      </div>
    </div>
  )
}

export function StartExecutionResult({
  kind,
  payload,
  brief,
  scheduleLabel,
  controlAction,
  controlTarget,
  onReset,
}: {
  kind: StartExecutionKind
  payload: unknown
  brief?: string
  scheduleLabel?: string
  controlAction?: StartAutomationControlAction
  controlTarget?: string | null
  onReset: () => void
}) {
  if (kind === 'draft') {
    return <DraftCard data={payload as StartDraftResult} brief={brief} onReset={onReset} />
  }

  if (kind === 'automation-list') {
    return (
      <AutomationListCard
        data={payload as StartAutomationListResult}
        controlAction={controlAction}
        controlTarget={controlTarget}
        onReset={onReset}
      />
    )
  }

  if (kind === 'automation') {
    return (
      <AutomationCard
        data={payload as StartAutomationResult}
        scheduleLabel={scheduleLabel}
        onReset={onReset}
      />
    )
  }

  if (kind === 'stats') {
    const data = payload as StartStatsResult
    const tasks = data.tasks ?? {}
    const attempted = (tasks.success ?? 0) + (tasks.failed ?? 0) + (tasks.partial ?? 0)
    const rate = attempted > 0 ? Math.round(((tasks.success ?? 0) / attempted) * 100) : null
    return (
      <div className="rounded-md border border-stroke-default bg-card p-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" aria-hidden />
          <p className="text-body font-medium">最近 {data.days ?? 30} 天的发布数据</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile label="任务总数" value={tasks.total ?? 0} />
          <StatTile label="成功" value={tasks.success ?? 0} />
          <StatTile label="失败" value={tasks.failed ?? 0} />
          <StatTile label="成功率" value={rate === null ? '—' : `${rate}%`} />
        </div>
        {(tasks.draft ?? 0) > 0 && (
          <p className="mt-2 text-caption text-muted-foreground">
            还有 {tasks.draft} 条草稿没确认，发布不会自己跑。
          </p>
        )}
        {Array.isArray(data.platforms) && data.platforms.length > 0 && (
          <div className="mt-3 space-y-1">
            {data.platforms.slice(0, 4).map((item) => (
              <div key={item.platform} className="flex items-center justify-between text-caption">
                <span>{startPlatformLabel(item.platform)}</span>
                <span className="text-muted-foreground">
                  {item.success}/{item.total} 成功
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link href="/publish/analytics">
              看完整数据
              <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
          {(tasks.draft ?? 0) > 0 && (
            <Button size="sm" variant="ghost" asChild>
              <Link href="/publish/history?status=draft">去处理草稿</Link>
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (kind === 'queue') {
    const data = payload as StartQueueResult
    const items = data.items ?? []
    return (
      <div className="rounded-md border border-stroke-default bg-card p-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden />
          <p className="text-body font-medium">任务队列 · {data.count ?? items.length} 条</p>
        </div>
        {items.length === 0 ? (
          <p className="mt-2 text-caption text-muted-foreground">这个筛选下没有任务。</p>
        ) : (
          <div className="mt-3 space-y-2">
            {items.slice(0, 5).map((item) => (
              <div
                key={item.taskId ?? item.title}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-caption font-medium">{item.title || '（无标题）'}</p>
                  <p className="text-caption text-muted-foreground">
                    {item.status ?? '—'} · {item.platformCount ?? 0} 个平台
                  </p>
                </div>
                {item.taskId && (
                  <Link
                    href={`/publish/history?task=${encodeURIComponent(item.taskId)}`}
                    className="shrink-0 text-caption text-primary hover:underline"
                  >
                    查看
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link href="/publish/history">打开发布历史</Link>
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link href="/publish/history?status=draft">只看待确认</Link>
          </Button>
        </div>
      </div>
    )
  }

  const data = payload as StartAccountsResult
  const items = data.items ?? []
  const byPlatform = new Map<string, number>()
  for (const item of items) {
    if (!item.platform) continue
    byPlatform.set(item.platform, (byPlatform.get(item.platform) ?? 0) + 1)
  }
  return (
    <div className="rounded-md border border-stroke-default bg-card p-4">
      <p className="text-body font-medium">已接入 {data.count ?? items.length} 个发布账号</p>
      {byPlatform.size === 0 ? (
        <p className="mt-1 text-caption text-muted-foreground">还没有账号，发布链路从这里开始。</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {Array.from(byPlatform.entries()).map(([platform, count]) => (
            <span
              key={platform}
              className="rounded-md border border-stroke-default px-2 py-0.5 text-caption"
            >
              {startPlatformLabel(platform)} × {count}
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" asChild>
          <Link href="/account-pool">去账号池</Link>
        </Button>
        <Button size="sm" variant="ghost" asChild>
          {/* 2026-12-06 修死链：/publish/acceptance 无对应路由（线上 404），指向真实存在的发布记录页 */}
          <Link href="/publish/history">看发布记录</Link>
        </Button>
      </div>
    </div>
  )
}

export function StartExecutionRunning({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-stroke-default bg-muted/20 px-3 py-2 text-caption text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
      {label}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
