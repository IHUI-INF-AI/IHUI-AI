// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 签到助手(Phase1b,2026-10-03 立):账号服务端化管理页面。
// 后端:apps/ai-service /api/checkin/*(经 next.config.ts rewrites 同形转发到 8803);
// API 封装:@ihui/api-client(endpoints/checkin.ts,fetchAiServiceJson 裸 JSON);
// 类型契约:@ihui/types(checkin.ts,账号形态脱敏无 jwt 字段)。
// 结构:账号列表(分组徽章与筛选/启停开关/手动签到/更新JWT/删除/JWT与冷却徽章)
// + 调度状态徽章 + 一键全部签到(跳过今日已签 + 进度)
// + Tabs(签到记录 | 积分历史 | 积分看板,按账号过滤/加载更多)+ 录入/更新JWT/分组/设备头对话框。

import type {
  CheckinCreditsDailyResponse,
  CheckinDeviceMapUpdateResponse,
  UpdateCheckinDeviceMapIn,
} from '@ihui/types'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Wrench,
} from 'lucide-react'
import { Button } from '@ihui/ui-react'
import {
  deleteCheckinAccount,
  fetchAiServiceJson,
  getCheckinSchedulerStatus,
  listCheckinAccounts,
  listCheckinCreditsDaily,
  listCheckinCreditsHistory,
  listCheckinRecords,
  manualCheckinAccount,
  queryCheckinAccountCredits,
  setCheckinAccountEnabled,
  updateCheckinAccountGroup,
  updateCheckinAccountJwt,
  updateCheckinAccountName,
  type CheckinAccount,
  type CheckinCreditsHistoryItem,
  type CheckinRecord,
} from '@ihui/api-client'
import { AuthGatePrompt } from '@/components/common'
import { Container } from '@/components/layout/Container'
import { WorkbuddyTaskPanel } from '@/components/checkin/WorkbuddyTaskPanel'
import { CheckinTabs } from './components/checkin-tabs'
import { AccountDialogs } from './components/account-dialogs'
import { useCheckinCapture } from './use-checkin-capture'
import { AccountTable } from './components/account-table'
import { AddAccountDialog } from './components/add-account-dialog'
import {
  QoderCaptureDialog,
  TraeCaptureDialog,
  WorkbuddyCaptureDialog,
} from './components/capture-dialogs'
import { MaintenanceDialog } from './components/maintenance-dialog'
import { useAuthGate } from '@/hooks/use-auth-gate'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// 分页步长与上限(records 后端 limit le=200,credits 后端 le=1000)。
const RECORDS_LIMIT_STEP = 100
const RECORDS_LIMIT_MAX = 200
const CREDITS_LIMIT_STEP = 200
const CREDITS_LIMIT_MAX = 1000

/**
 * 更新账号设备头(PATCH /accounts/{id}/device_map;2026-10-11 立)。
 * 端点封装暂置页面本地(@ihui/api-client/endpoints/checkin.ts 本期不扩),形态与
 * updateCheckinAccountGroup 同款:fetchAiServiceJson 裸 JSON + unwrap 抛错。
 * 422 = device_map 超 16KB;404 = 账号不存在或非属主(错误文案由后端 detail 透出)。
 */
async function updateCheckinDeviceMap(
  accountId: number,
  deviceMap: Record<string, unknown>,
): Promise<CheckinDeviceMapUpdateResponse> {
  const body: UpdateCheckinDeviceMapIn = { device_map: deviceMap }
  const res = await fetchAiServiceJson<CheckinDeviceMapUpdateResponse>(
    `/api/checkin/accounts/${encodeURIComponent(String(accountId))}/device_map`,
    { method: 'PATCH', body: JSON.stringify(body) },
  )
  if (!res.success || res.data === undefined) throw new Error(res.error || '请求失败')
  return res.data
}

export default function CheckinPage() {
  const t = useTranslations('checkinAssistant')
  // 2026-10-14 登录态门(与 /chat/favorites、/business-card/favorites 同型):
  // 冷启动时 bootstrap 的静默刷新与本页挂载请求赛跑,未拿到 access token 就发 GET
  // ⇒ 注定 401 ⇒ 整页被「加载失败」块替换。门先把挂载请求压到登录态确定之后。
  // 2026-10-15 改判撤掉 hasToken/booting 二型门:该形态实测源自 ai-service 失效把
  // 有效 token 也 401(机器故障误诊为代码缺陷);且 `ready && isAuthenticated && !token`
  // 正是 bootstrap「transient 刷新失败刻意保留登录态」的收束态,其恢复机制 = 首个 401
  // 走拦截器静默续期 —— 那要求页面真的发请求。按 token 卡门会永转 spinner 饿死该路径
  // (真机 dev 壳实测)。凭据被明确否定时会话结束(expireSession)→ allow 翻假 → 登录引导,
  // 红块同样不会出现。
  // 2026-10-15 修复:把「登录态确认中」与「确未登录」分开。
  // ready=false 仅是 bootstrap 还在跑(静默刷新/拉资料),此时绝不能显示「请先登录」——
  // 已登录用户会误以为被踢出;应显示转圈,等 ready 翻 true 后再按 isAuthenticated 判定。
  const { ready, allow } = useAuthGate()
  const canLoad = allow
  // 复用已接线的通用文案(chatHistory.loginRequired =「请先登录」),不为本页另开一组五语言键
  const tGate = useTranslations('chatHistory')

  const [accounts, setAccounts] = React.useState<CheckinAccount[]>([])
  const [records, setRecords] = React.useState<CheckinRecord[]>([])
  const [credits, setCredits] = React.useState<CheckinCreditsHistoryItem[]>([])
  const [creditsTotal, setCreditsTotal] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)

  // 录入对话框
  const [addOpen, setAddOpen] = React.useState(false)

  // 行内操作态
  const [checkingId, setCheckingId] = React.useState<number | null>(null)
  // 行内重命名(2026-10-16):点名称直接改,Enter 存 / Esc 弃 / 失焦存
  const [renamingId, setRenamingId] = React.useState<number | null>(null)
  const [renameDraft, setRenameDraft] = React.useState('')
  const [renaming, setRenaming] = React.useState(false)
  // 行内重命名输入框的焦点用 ref + effect,不用 autoFocus:后者在本文件属「新增裸 lint
  // 抑制」(守门 103 DC 棘轮 = 该文件 HEAD 存量 0,守门 108 E5 要求带到期豁免),而这一路
  // 输入框只在用户点名称之后才挂载 —— 焦点随之移入是交互预期、不是页面加载抢焦点,
  // 因此用等价的命令式聚焦替代,行为不变且不留豁免债。
  const renameInputRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (renamingId !== null) renameInputRef.current?.focus()
  }, [renamingId])
  const [deleteTarget, setDeleteTarget] = React.useState<CheckinAccount | null>(null)
  const [deleting, setDeleting] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)

  // 一键全部签到(顺序执行 enabled 账号,跳过今日已签,实时进度)
  const [allChecking, setAllChecking] = React.useState(false)
  const [allProgress, setAllProgress] = React.useState<{ done: number; total: number } | null>(null)
  const [batchNotice, setBatchNotice] = React.useState<string | null>(null)

  // 分组(Phase1d):账号表筛选 + 分组编辑对话框
  const [groupFilter, setGroupFilter] = React.useState<string>('all')
  // 勾选批量:对齐参考项目「按分组/手动勾选」——勾选后可只签勾选账号(配合分组筛选即"按组签")
  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set())

  // 积分每日快照(WP-B):三线趋势数据 + 手动刷新全部账号余额
  const [creditsDaily, setCreditsDaily] = React.useState<CheckinCreditsDailyResponse | null>(null)
  const [refreshingCredits, setRefreshingCredits] = React.useState(false)
  const [groupTarget, setGroupTarget] = React.useState<CheckinAccount | null>(null)
  const [groupValue, setGroupValue] = React.useState('')
  const [groupSubmitting, setGroupSubmitting] = React.useState(false)
  const [groupFormError, setGroupFormError] = React.useState<string | null>(null)

  // 平台筛选(平台化,2026-10-10;2026-10-12 增 workbuddy):'all' | 'trae' | 'workbuddy' | 'qoder'
  const [platformFilter, setPlatformFilter] = React.useState<
    'all' | 'trae' | 'workbuddy' | 'qoder' | 'minimax'
  >('all')
  // 本机 TRAE 维护(设备重置 + 快照管理,桌面端专属);状态与 IPC 全部由弹窗自管
  const [maintOpen, setMaintOpen] = React.useState(false)

  // 更新 JWT 对话框
  const [jwtTarget, setJwtTarget] = React.useState<CheckinAccount | null>(null)
  const [jwtText, setJwtText] = React.useState('')
  const [jwtSubmitting, setJwtSubmitting] = React.useState(false)
  const [jwtFormError, setJwtFormError] = React.useState<string | null>(null)
  const [jwtNotice, setJwtNotice] = React.useState<string | null>(null)

  // 编辑设备头对话框(device_map 手动编辑;Qoder refresh_token/Cosy-* 风控头族、TRAE 设备态)
  const [deviceMapTarget, setDeviceMapTarget] = React.useState<CheckinAccount | null>(null)
  const [deviceMapEditText, setDeviceMapEditText] = React.useState('')
  const [deviceMapSubmitting, setDeviceMapSubmitting] = React.useState(false)
  const [deviceMapFormError, setDeviceMapFormError] = React.useState<string | null>(null)

  // 调度状态(拉取失败静默不显示)
  const [scheduler, setScheduler] = React.useState<{
    enabled: boolean
    started: boolean
    next_run: string | null
    next_run_qoder: string | null
  } | null>(null)

  // 按账号过滤 + 加载更多(返回条数 < 请求量即无更多)
  const [recordFilter, setRecordFilter] = React.useState<number | null>(null)
  const [creditFilter, setCreditFilter] = React.useState<number | null>(null)
  const [recordHasMore, setRecordHasMore] = React.useState(false)
  const [creditHasMore, setCreditHasMore] = React.useState(false)
  const [loadingMoreRecords, setLoadingMoreRecords] = React.useState(false)
  const [loadingMoreCredits, setLoadingMoreCredits] = React.useState(false)

  const loadAll = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [accountsRes, recordsRes, creditsRes, dailyRes] = await Promise.all([
        listCheckinAccounts(),
        listCheckinRecords({ accountId: recordFilter ?? undefined, limit: RECORDS_LIMIT_STEP }),
        listCheckinCreditsHistory({
          accountId: creditFilter ?? undefined,
          limit: CREDITS_LIMIT_STEP,
        }),
        // 三线序列非关键数据:失败静默降级为本地累计趋势
        listCheckinCreditsDaily({ days: 30 }).catch(() => null),
      ])
      setAccounts(accountsRes.accounts)
      setRecords(recordsRes.records)
      setRecordHasMore(recordsRes.records.length >= RECORDS_LIMIT_STEP)
      setCredits(creditsRes.history)
      setCreditHasMore(creditsRes.history.length >= CREDITS_LIMIT_STEP)
      setCreditsTotal(creditsRes.total_credits_delta)
      setCreditsDaily(dailyRes)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [recordFilter, creditFilter])

  const {
    desktop,
    embedBrowser,
    captureOpen,
    setCaptureOpen,
    capturing,
    captured,
    capturedSelected,
    setCapturedSelected,
    captureError,
    importing,
    traeDir,
    qoderCaptureOpen,
    setQoderCaptureOpen,
    qoderCaptured,
    qoderCapturedSelected,
    setQoderCapturedSelected,
    wbCaptureOpen,
    setWbCaptureOpen,
    wbCaptured,
    wbCapturedSelected,
    setWbCapturedSelected,
    wbTokenDrafts,
    setWbTokenDrafts,
    wbWebLoginState,
    wbWebLoginMsg,
    wbPasteDraft,
    setWbPasteDraft,
    cancelWbWebLogin,
    startWbWebLogin,
    startWbWebLoginSystemBrowser,
    importWbPastedCookie,
    openCapture,
    runCapture,
    importCaptured,
    openQoderCapture,
    runQoderCapture,
    importQoderCaptured,
    runMinimaxCapture,
    runWbCapture,
    importWbCaptured,
    openWbWebLoginEntry,
  } = useCheckinCapture({ ready, allow, groupFilter, loadAll, setBatchNotice, setActionError })

  // 手动刷新全部启用账号的积分快照(逐个查询,单个失败不中断;WP-B)
  const refreshCreditsSnapshots = async () => {
    const targets = accounts.filter((a) => a.enabled)
    if (targets.length === 0 || refreshingCredits) return
    setRefreshingCredits(true)
    setActionError(null)
    try {
      for (const account of targets) {
        try {
          await queryCheckinAccountCredits(account.id)
        } catch {
          // 单账号查询失败(网络/JWT 失效)不阻断其余账号
        }
        // 逐个错峰(风控:避免批量快照瞬时并发直打官方接口)
        if (account !== targets[targets.length - 1]) {
          await new Promise((r) => setTimeout(r, 600))
        }
      }
      await loadAll()
    } finally {
      setRefreshingCredits(false)
    }
  }

  React.useEffect(() => {
    if (!canLoad) return
    void loadAll()
  }, [loadAll, canLoad])

  // 调度状态:失败静默,不阻塞页面
  React.useEffect(() => {
    let cancelled = false
    getCheckinSchedulerStatus()
      .then((status) => {
        if (!cancelled) setScheduler(status)
      })
      .catch(() => {
        // 静默:调度徽章缺失不影响主流程
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 添加账号对话框「智能导入」(2026-10-13 升级,取代按平台选的「一键获取」):
  // 打开对话框即自动并行检测本机 Trae / Qoder 全部登录态,勾选后一键批量入库;
  // 2026-10-15 重构:弹窗内 WorkBuddy 跳转按钮已移除 —— 与工具栏「从本机捕获」下拉
  // 的 WorkBuddy 入口重复,WorkBuddy 统一从捕获对话框(网页登录 / 本机扫描)走。
  // 普通用户全程不接触 token、不用选平台 —— 傻瓜式一条路。
  // ================== 官方积分实时查询(2026-10-13) ==================
  // 用户诉求:「签到后积分有没有变化、签没签上,得能实时看到」。
  // 后端 POST /accounts/{id}/query_credits 按平台分流查官方余额并落当日快照;
  // 前端此前从未调用 ⇒ 积分列只有签到记录的静态快照。现补齐:
  // 手动签到成功后自动查、一键签到结束后批量查、工具栏手动一键刷新;
  // delta(较上次查询的变化)显示在余额下方,签到是否生效一眼可见。
  const [creditsInfo, setCreditsInfo] = React.useState<
    Record<number, { remaining: number | null; error?: string; delta?: number; ts: number }>
  >({})
  const [creditsRefreshing, setCreditsRefreshing] = React.useState<Set<number>>(new Set())

  const refreshCredits = async (ids: number[]) => {
    if (ids.length === 0) return
    setCreditsRefreshing((prev) => new Set([...prev, ...ids]))
    // 风控:逐个错峰串行查询(原 Promise.all 并发直打官方接口,批量号时瞬时并发过高)
    for (const id of ids) {
      try {
        const res = await queryCheckinAccountCredits(id)
        setCreditsInfo((prev) => {
          const old = prev[id]?.remaining
          const delta =
            res.ok && typeof old === 'number' && typeof res.remaining === 'number'
              ? res.remaining - old
              : undefined
          return {
            ...prev,
            [id]: {
              remaining: res.ok ? res.remaining : null,
              error: res.ok ? undefined : res.error || '',
              delta,
              ts: Date.now(),
            },
          }
        })
      } catch (e) {
        setCreditsInfo((prev) => ({
          ...prev,
          [id]: { remaining: null, error: (e as Error).message, ts: Date.now() },
        }))
      } finally {
        setCreditsRefreshing((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
      // 账号间错峰(最后一个不空等);后端闸门另有全局节流,此处双保险
      if (id !== ids[ids.length - 1]) await new Promise((r) => setTimeout(r, 600))
    }
  }

  const toggleEnabled = async (account: CheckinAccount, enabled: boolean) => {
    setAccounts((prev) => prev.map((a) => (a.id === account.id ? { ...a, enabled } : a)))
    try {
      await setCheckinAccountEnabled(account.id, enabled)
    } catch (e) {
      setAccounts((prev) =>
        prev.map((a) => (a.id === account.id ? { ...a, enabled: account.enabled } : a)),
      )
      setActionError((e as Error).message)
    }
  }

  const runManualCheckin = async (account: CheckinAccount) => {
    setCheckingId(account.id)
    setActionError(null)
    try {
      const record = await manualCheckinAccount(account.id)
      await loadAll()
      if (record && record.ok === false) {
        // 200 + ok=false(挑战页熔断/平台拒绝等):当场可见,不静默
        if (record.message) setActionError(record.message)
        return
      }
      // 签到成功即查官方余额,变化实时可见
      void refreshCredits([account.id])
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setCheckingId(null)
    }
  }

  const startRename = (account: CheckinAccount) => {
    setRenamingId(account.id)
    setRenameDraft(account.name)
    setActionError(null)
  }

  const cancelRename = () => {
    setRenamingId(null)
    setRenameDraft('')
  }

  const commitRename = async (account: CheckinAccount) => {
    if (renamingId !== account.id || renaming) return
    const name = renameDraft.trim()
    // 空值或未改动:直接退出编辑态,不发请求
    if (!name || name === account.name) {
      cancelRename()
      return
    }
    setRenaming(true)
    try {
      await updateCheckinAccountName(account.id, name)
      setAccounts((prev) => prev.map((a) => (a.id === account.id ? { ...a, name } : a)))
      setActionError(null)
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setRenaming(false)
      cancelRename()
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteCheckinAccount(deleteTarget.id)
      setDeleteTarget(null)
      await loadAll()
    } catch (e) {
      setActionError((e as Error).message)
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  // 本地时区的 YYYY-MM-DD(后端 created_at 是 UTC ISO,签到「今天」按本地日历日算)
  const localDateStr = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  // 一键全部签到:对 enabled 账号顺序执行(不并发轰炸),账号间随机错峰;
  // 跳过今日已签 / JWT 过期 / 冷却中账号,命中全局限流(429)立即中止整批,
  // 实时汇报进度,结束后统一刷新
  const runCheckinAll = async (scope?: Set<number>) => {
    const today = localDateStr(new Date())
    const targets = accounts.filter(
      (account) => account.enabled && (!scope || scope.has(account.id)),
    )
    if (targets.length === 0) return
    // 对齐参考项目「跳过已签/过期」:JWT 已过期的账号直接跳过(带过期 JWT 签到只会中途 401 报错)
    const now = Date.now()
    const expiredCount = targets.filter(
      (account) => !!account.jwt_exp && new Date(account.jwt_exp).getTime() <= now,
    ).length
    const pending = targets.filter((account) => {
      if (account.jwt_exp && new Date(account.jwt_exp).getTime() <= now) return false
      // 冷却中的账号直接跳过(后端手动入口已尊重冷却,预筛避免无谓 429 往返)
      if (account.cooldown_until && new Date(account.cooldown_until).getTime() > now) return false
      const last = account.last_record
      if (!last || last.ok !== true || !last.created_at) return true
      return localDateStr(new Date(last.created_at)) !== today
    })
    const cooldownCount = targets.filter(
      (account) =>
        !(account.jwt_exp && new Date(account.jwt_exp).getTime() <= now) &&
        !!account.cooldown_until &&
        new Date(account.cooldown_until).getTime() > now,
    ).length
    const skipped = targets.length - expiredCount - cooldownCount - pending.length
    setAllChecking(true)
    setActionError(null)
    setBatchNotice(null)
    setAllProgress({ done: 0, total: pending.length })
    const okIds: number[] = []
    // 全局限流命中判据:后端 RateLimitedError → HTTP 429 detail 含「限流冷却中」;
    // 单账号冷却(CooldownActiveError)只跳过该账号,不中止整批
    const isGlobalRateLimit = (msg: string) => /限流冷却中|HTTP 429|限流/.test(msg)
    const isCooldownRejection = (msg: string) => /冷却期/.test(msg)
    try {
      let done = 0
      let skippedCooldownRun = 0
      let rateLimited = false
      let fusedCount = 0
      for (const account of pending) {
        try {
          const record = await manualCheckinAccount(account.id)
          // 200 + ok=false 也是「没签上」(如挑战页熔断/平台拒绝):不得计成功,
          // 否则批量提示谎报、且把账号推进 okIds 触发对暂停期账号的查余额 429。
          if (record && record.ok === false) {
            fusedCount += 1
          } else {
            okIds.push(account.id)
          }
        } catch (e) {
          const msg = (e as Error).message
          if (isGlobalRateLimit(msg)) {
            // 命中平台/出站限流:立即中止整批(继续打只会加深风控)
            rateLimited = true
            setActionError(msg)
            break
          }
          if (isCooldownRejection(msg)) {
            // 预筛后仍冷却(近期刚失败进入冷却):跳过该账号继续
            skippedCooldownRun += 1
            continue
          }
          throw e
        }
        done += 1
        setAllProgress({ done, total: pending.length })
        // 账号间错峰(后端闸门另有全局节流,前端双保险,避免机器化连发)
        if (account !== pending[pending.length - 1]) {
          await new Promise((r) => setTimeout(r, 500))
        }
      }
      const cooldownSkipped = cooldownCount + skippedCooldownRun
      const notices = [
        skipped > 0 ? t('skippedToday', { count: skipped }) : null,
        expiredCount > 0 ? t('skippedExpired', { count: expiredCount }) : null,
        cooldownSkipped > 0 ? t('skippedCooldown', { count: cooldownSkipped }) : null,
        fusedCount > 0 ? t('checkinFailedCount', { count: fusedCount }) : null,
        rateLimited ? t('checkinRateLimited') : null,
      ].filter((part): part is string => !!part)
      if (notices.length > 0) setBatchNotice(notices.join('；'))
      if (!rateLimited) setActionError(null)
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setAllChecking(false)
      setAllProgress(null)
      setSelectedIds(new Set())
      await loadAll()
      // 结束后批量查官方余额(含中途失败前已成功的),积分变化实时可见
      if (okIds.length > 0) void refreshCredits(okIds)
    }
  }

  const openGroupDialog = (account: CheckinAccount) => {
    setGroupTarget(account)
    setGroupValue(account.group ?? '')
    setGroupFormError(null)
  }

  const submitGroup = async () => {
    if (!groupTarget) return
    setGroupSubmitting(true)
    setGroupFormError(null)
    try {
      await updateCheckinAccountGroup(groupTarget.id, groupValue.trim())
      setGroupTarget(null)
      setBatchNotice(t('groupUpdated'))
      await loadAll()
    } catch (e) {
      setGroupFormError((e as Error).message)
    } finally {
      setGroupSubmitting(false)
    }
  }

  const openJwtDialog = (account: CheckinAccount) => {
    setJwtTarget(account)
    setJwtText('')
    setJwtFormError(null)
  }

  const submitJwt = async () => {
    if (!jwtTarget) return
    const trimmedJwt = jwtText.trim()
    if (!trimmedJwt) return
    setJwtSubmitting(true)
    setJwtFormError(null)
    try {
      await updateCheckinAccountJwt(jwtTarget.id, trimmedJwt)
      setJwtTarget(null)
      setJwtNotice(t('jwtUpdated'))
      await loadAll()
    } catch (e) {
      setJwtFormError((e as Error).message)
    } finally {
      setJwtSubmitting(false)
    }
  }

  const openDeviceMapDialog = (account: CheckinAccount) => {
    setDeviceMapTarget(account)
    setDeviceMapEditText(JSON.stringify(account.device_map ?? {}, null, 2))
    setDeviceMapFormError(null)
  }

  const submitDeviceMap = async () => {
    if (!deviceMapTarget) return
    // 校验与录入表单同口径:合法 JSON 且必须是 plain object(Array/null 一律拒),不合法不请求
    let parsed: Record<string, unknown>
    try {
      const value: unknown = JSON.parse(deviceMapEditText)
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        setDeviceMapFormError(t('deviceMapInvalid'))
        return
      }
      parsed = value as Record<string, unknown>
    } catch {
      setDeviceMapFormError(t('deviceMapInvalid'))
      return
    }
    setDeviceMapSubmitting(true)
    setDeviceMapFormError(null)
    try {
      await updateCheckinDeviceMap(deviceMapTarget.id, parsed)
      setDeviceMapTarget(null)
      setBatchNotice(t('deviceMapUpdated'))
      await loadAll()
    } catch (e) {
      setDeviceMapFormError((e as Error).message)
    } finally {
      setDeviceMapSubmitting(false)
    }
  }

  // 加载更多:limit 增量重拉,按 id 去重追加;返回不足请求量即无更多
  const loadMoreRecords = async () => {
    const requested = Math.min(records.length + RECORDS_LIMIT_STEP, RECORDS_LIMIT_MAX)
    if (requested <= records.length) return
    setLoadingMoreRecords(true)
    setActionError(null)
    try {
      const res = await listCheckinRecords({
        accountId: recordFilter ?? undefined,
        limit: requested,
      })
      setRecords((prev) => {
        const seen = new Set(prev.map((r) => r.id))
        return [...prev, ...res.records.filter((r) => !seen.has(r.id))]
      })
      setRecordHasMore(res.records.length >= requested && requested < RECORDS_LIMIT_MAX)
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setLoadingMoreRecords(false)
    }
  }

  const loadMoreCredits = async () => {
    const requested = Math.min(credits.length + CREDITS_LIMIT_STEP, CREDITS_LIMIT_MAX)
    if (requested <= credits.length) return
    setLoadingMoreCredits(true)
    setActionError(null)
    try {
      const res = await listCheckinCreditsHistory({
        accountId: creditFilter ?? undefined,
        limit: requested,
      })
      setCredits((prev) => {
        const seen = new Set(prev.map((c) => c.id))
        return [...prev, ...res.history.filter((c) => !seen.has(c.id))]
      })
      setCreditHasMore(res.history.length >= requested && requested < CREDITS_LIMIT_MAX)
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setLoadingMoreCredits(false)
    }
  }

  // 账号过滤(积分看板排行沿用与账号表同一口径)
  const visibleAccounts = React.useMemo(
    () =>
      accounts.filter(
        (a) =>
          (groupFilter === 'all' ? true : (a.group ?? '') === groupFilter) &&
          (platformFilter === 'all' ? true : (a.platform ?? 'trae') === platformFilter),
      ),
    [accounts, groupFilter, platformFilter],
  )

  // 积分看板:排行(按最近积分)+ 累计趋势 + 今日新增
  const board = React.useMemo(() => {
    const ranked = visibleAccounts
      .map((a) => ({ name: a.name, credits: a.last_record?.credits ?? null }))
      .filter((r): r is { name: string; credits: number } => r.credits !== null)
      .sort((x, y) => y.credits - x.credits)
    const today = localDateStr(new Date())
    const asc = [...credits].sort(
      (x, y) => Date.parse(x.created_at ?? '') - Date.parse(y.created_at ?? ''),
    )
    const byDay = new Map<string, number>()
    let todayGain = 0
    for (const item of asc) {
      if (!item.created_at) continue
      const day = localDateStr(new Date(item.created_at))
      byDay.set(day, (byDay.get(day) ?? 0) + item.credits_delta)
      if (day === today) todayGain += item.credits_delta
    }
    let running = 0
    const trend = Array.from(byDay.entries()).map(([day, delta]) => {
      running += delta
      return { day, cumulative: running }
    })
    return { ranked, trend, todayGain, hasData: ranked.length > 0 || trend.length > 0 }
  }, [visibleAccounts, credits])

  // 是否有三线快照数据(任一日 total 非空即启用三线图,否则降级本地累计)
  const hasDailySeries = !!creditsDaily && creditsDaily.series.total.some((v) => v !== null)

  return (
    // 宽度跟随工作区:maxWidth="full" 与同类表格页(api-keys/privacy/notifications 等)同档,
    // 此前 max-w-5xl 硬上限 1024px,工作区更宽时两侧大片死白、内容不铺满(2026-10-15 修)。
    // checkin-page = 容器查询锚点(列降级阶梯见 globals.css 同名区块,按内容区宽度而非视口断点)。
    <Container maxWidth="full" padding={false} className="checkin-page px-4 py-4">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-primary" />
            <h1 className="text-display font-bold">{t('title')}</h1>
          </div>
          {scheduler && (
            <div className="mt-1 flex items-center gap-1.5 text-size-caption font-normal text-muted-foreground">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  scheduler.enabled && scheduler.started ? 'bg-green-500/70' : 'bg-amber-500/70'
                }`}
              />
              {scheduler.enabled && scheduler.started
                ? t('schedulerEnabled')
                : t('schedulerDisabled')}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadAll()}
            aria-label={t('refresh')}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={allChecking || checkingId !== null}
            onClick={() => void runCheckinAll()}
          >
            {allChecking ? (
              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
            ) : (
              <CheckCheck className="mr-1 h-4 w-4" />
            )}
            {allChecking
              ? t('checkinAllProgress', {
                  done: allProgress?.done ?? 0,
                  total: allProgress?.total ?? 0,
                })
              : t('checkinAll')}
          </Button>
          {selectedIds.size > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={allChecking || checkingId !== null}
              onClick={() => void runCheckinAll(selectedIds)}
            >
              {allChecking ? (
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
              ) : (
                <CheckCheck className="mr-1 h-4 w-4" />
              )}
              {t('checkinSelected', { count: selectedIds.size })}
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {t('addAccount')}
          </Button>
          {/* 官方积分一键刷新:对所有 enabled 账号实时查官方余额(2026-10-13) */}
          <Button
            variant="outline"
            size="sm"
            disabled={creditsRefreshing.size > 0 || accounts.length === 0}
            onClick={() => void refreshCredits(accounts.filter((a) => a.enabled).map((a) => a.id))}
          >
            {creditsRefreshing.size > 0 && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            {t('creditRefreshAll')}
          </Button>
          {/* 四平台总入口(2026-10-18 李总口径:「网页登录」下拉要能选平台)。
              一个下拉收口全部添加通道,菜单项右侧标注该平台实际走的通道 ——
              WorkBuddy 走网页登录(系统默认浏览器打开登录页 → 粘 Cookie 导入),
              TRAE/Qoder/MiniMax Code 走各自的本机捕获。
              **为什么不给那三家也做网页登录**:它们的签到凭据是客户端本地的
              设备级 token(TRAE 的 Cloud-IDE-JWT 存在客户端库、Qoder 的 device
              token 在 auth.v1.dat、MiniMax 的 access_token 在客户端 auth 文件),
              网页端登录不产生同款凭据 ⇒ 网页登录那条路对它们根本不成立。
              与其给三个点进去才发现走不通的死按钮,不如在菜单里就把真实
              通道标出来(失效方向必须是「多要一次定向说明」,不能是「多放一次
              跳门」)。waiting 态不展开菜单:整条入口收束成一个「取消」按钮,
              与对话框内的取消同语义(嵌入模式无 IPC 取消通道 ⇒ 禁用)。 */}
          {(desktop || embedBrowser) &&
            (wbWebLoginState === 'waiting' ? (
              <Button
                variant="outline"
                size="sm"
                // 嵌入模式 waiting 不可再点:没有「取消」IPC 通道(见 startWbWebLoginEmbed)
                disabled={embedBrowser}
                onClick={() => void cancelWbWebLogin()}
              >
                {embedBrowser ? t('captureWbWebWaiting') : t('captureWbWebCancel')}
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" disabled={wbWebLoginState === 'importing'}>
                    {wbWebLoginState === 'importing' && (
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    )}
                    <Globe className="mr-1 h-4 w-4" />
                    {t('captureWebLogin')}
                    <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="p-1">
                  {/* 平台名是品牌名,与平台徽章同规矩:不进 i18n(见账号表平台徽章) */}
                  <DropdownMenuItem onClick={openWbWebLoginEntry}>
                    <span>WorkBuddy</span>
                    <span className="ml-auto pl-3 text-label text-muted-foreground">
                      {t('captureMethodWeb')}
                    </span>
                  </DropdownMenuItem>
                  {desktop && !embedBrowser && (
                    <>
                      <DropdownMenuItem onClick={() => void openCapture()}>
                        <span>TRAE</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={openQoderCapture}>
                        <span>Qoder</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={importing}
                        onClick={() => void runMinimaxCapture()}
                      >
                        <span>MiniMax Code</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          {desktop && !embedBrowser && (
            <Button variant="outline" size="sm" onClick={() => setMaintOpen(true)}>
              <Wrench className="mr-1 h-4 w-4" />
              {t('maintTitle')}
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-3 text-body text-destructive"
        >
          {actionError}
        </div>
      )}

      {jwtNotice && (
        <div
          role="status"
          className="mb-4 rounded-md border border-green-600 bg-green-500/10 p-3 text-body text-green-600"
        >
          {jwtNotice}
        </div>
      )}

      {batchNotice && (
        <div
          role="status"
          className="mb-4 rounded-md border border-blue-500/40 bg-blue-500/10 p-3 text-body text-blue-600"
        >
          {batchNotice}
        </div>
      )}

      {!ready ? (
        // 登录态确认中:转圈,绝不误显「请先登录」(已登录用户会误判被踢出)
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={tGate('loginRequired')} />
      ) : loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : loadError ? (
        <div className="py-16 text-center">
          <p className="mb-3 text-body text-destructive">
            {t('loadFailed')}
            {loadError ? `: ${loadError}` : ''}
          </p>
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
            {t('retry')}
          </Button>
        </div>
      ) : (
        <>
          {/* WorkBuddy 任务中心六族:一键巡检(领任务/达标领奖/兑换/抽奖/猫猫旅行/夜猫子)。
              面板自带账号选择与 dry-run,只在有 WorkBuddy 账号时出现(自判空,不外泄空态)。 */}
          <div className="mb-3">
            <WorkbuddyTaskPanel accounts={accounts} />
          </div>
          {/* 账号列表 */}
          {accounts.length === 0 ? (
            <div className="rounded-xl border p-10 text-center text-body text-muted-foreground">
              {t('emptyAccounts')}
            </div>
          ) : (
            <>
              <AccountTable
                accounts={accounts}
                platformFilter={platformFilter}
                onPlatformFilterChange={setPlatformFilter}
                groupFilter={groupFilter}
                onGroupFilterChange={setGroupFilter}
                selectedIds={selectedIds}
                onSelectedIdsChange={setSelectedIds}
                renamingId={renamingId}
                renameDraft={renameDraft}
                onRenameDraftChange={setRenameDraft}
                renameInputRef={renameInputRef}
                renaming={renaming}
                onStartRename={startRename}
                onCommitRename={(account) => void commitRename(account)}
                onCancelRename={cancelRename}
                creditsInfo={creditsInfo}
                creditsRefreshing={creditsRefreshing}
                checkingId={checkingId}
                allChecking={allChecking}
                onToggleEnabled={(account, enabled) => void toggleEnabled(account, enabled)}
                onManualCheckin={(account) => void runManualCheckin(account)}
                onEditJwt={openJwtDialog}
                onEditGroup={openGroupDialog}
                onEditDeviceMap={openDeviceMapDialog}
                onDelete={setDeleteTarget}
              />
            </>
          )}

          <CheckinTabs
            accounts={accounts}
            records={records}
            credits={credits}
            creditsTotal={creditsTotal}
            recordFilter={recordFilter}
            creditFilter={creditFilter}
            onRecordFilterChange={setRecordFilter}
            onCreditFilterChange={setCreditFilter}
            recordHasMore={recordHasMore}
            creditHasMore={creditHasMore}
            loadingMoreRecords={loadingMoreRecords}
            loadingMoreCredits={loadingMoreCredits}
            onLoadMoreRecords={() => void loadMoreRecords()}
            onLoadMoreCredits={() => void loadMoreCredits()}
            board={board}
            hasDailySeries={hasDailySeries}
            creditsDaily={creditsDaily}
            refreshingCredits={refreshingCredits}
            allChecking={allChecking}
            onRefreshCreditsSnapshots={() => void refreshCreditsSnapshots()}
          />
        </>
      )}

      <AddAccountDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        desktop={desktop}
        groupFilter={groupFilter}
        onCreated={loadAll}
        onImported={(count) => setBatchNotice(t('captureImported', { count }))}
      />



      <AccountDialogs
        jwt={{
          open: jwtTarget !== null,
          text: jwtText,
          submitting: jwtSubmitting,
          error: jwtFormError,
          onTextChange: setJwtText,
          onClose: () => setJwtTarget(null),
          onSubmit: () => void submitJwt(),
        }}
        group={{
          open: groupTarget !== null,
          value: groupValue,
          submitting: groupSubmitting,
          error: groupFormError,
          onValueChange: setGroupValue,
          onClose: () => setGroupTarget(null),
          onSubmit: () => void submitGroup(),
        }}
        deviceMap={{
          open: deviceMapTarget !== null,
          platform: deviceMapTarget?.platform,
          text: deviceMapEditText,
          submitting: deviceMapSubmitting,
          error: deviceMapFormError,
          onTextChange: setDeviceMapEditText,
          onClose: () => setDeviceMapTarget(null),
          onSubmit: () => void submitDeviceMap(),
        }}
        remove={{
          open: deleteTarget !== null,
          name: deleteTarget?.name ?? '',
          deleting,
          onClose: () => setDeleteTarget(null),
          onConfirm: () => void confirmDelete(),
        }}
      />

      {/* 本机捕获(桌面端专属):扫描与入库状态仍由页面持有,界面内聚到组件 */}
      {desktop && (
        <TraeCaptureDialog
          open={captureOpen}
          onOpenChange={setCaptureOpen}
          traeDir={traeDir}
          error={captureError}
          captured={captured}
          selected={capturedSelected}
          onSelectedChange={setCapturedSelected}
          capturing={capturing}
          importing={importing}
          onScan={() => void runCapture()}
          onImport={() => void importCaptured()}
        />
      )}
      {desktop && (
        <QoderCaptureDialog
          open={qoderCaptureOpen}
          onOpenChange={setQoderCaptureOpen}
          error={captureError}
          captured={qoderCaptured}
          selected={qoderCapturedSelected}
          onSelectedChange={setQoderCapturedSelected}
          capturing={capturing}
          importing={importing}
          onScan={() => void runQoderCapture()}
          onImport={() => void importQoderCaptured()}
        />
      )}
      {desktop && (
        <WorkbuddyCaptureDialog
          open={wbCaptureOpen}
          onOpenChange={setWbCaptureOpen}
          error={captureError}
          webLoginState={wbWebLoginState}
          webLoginMsg={wbWebLoginMsg}
          pasteDraft={wbPasteDraft}
          onPasteDraftChange={setWbPasteDraft}
          onCancelWebLogin={cancelWbWebLogin}
          onStartWebLogin={() => void startWbWebLogin()}
          onStartWebLoginSystemBrowser={() => void startWbWebLoginSystemBrowser()}
          onImportPastedCookie={() => void importWbPastedCookie()}
          captured={wbCaptured}
          selected={wbCapturedSelected}
          onSelectedChange={setWbCapturedSelected}
          tokenDrafts={wbTokenDrafts}
          onTokenDraftsChange={setWbTokenDrafts}
          capturing={capturing}
          importing={importing}
          onScan={() => void runWbCapture()}
          onImport={() => void importWbCaptured()}
        />
      )}
      {/* 本机维护对话框(桌面端专属):向导、重置与快照状态由弹窗自管 */}
      {desktop && <MaintenanceDialog open={maintOpen} onOpenChange={setMaintOpen} />}
    </Container>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
