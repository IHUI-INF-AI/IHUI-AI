// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import { useAiPanelStore } from '@/stores/ai-panel'
import { fetchApi } from '@/lib/api'
import { isNum, thresholdTone, type StatusTone } from './unknown-state'
import { Dot, makeFmt } from './wallboard-primitives'
import type { OverviewPayload, TrendPayload } from './wallboard-types'
import { useWallboardChartOptions } from './use-wallboard-chart-options'

async function fetchJson<T>(url: string): Promise<T> {
  const r = await fetchApi<T>(url)
  return unwrapApiResult(r)
}

export function useWallboardModel() {
  const t = useTranslations('admin.wallboard')
  const tChat = useTranslations('chat')
  const locale = useLocale()
  const { resolvedTheme } = useTheme()
  // 值班态强制暗色(手动 class,见下方 duty 逻辑);图表配色沿用同一个 isDark。
  const [dutyMode, setDutyMode] = React.useState(false)
  const isDark = resolvedTheme === 'dark' || dutyMode
  const { fmtInt, fmtCompact, fmtRate, fmtDuration, fmtClock, fmtStamp, fmtAgo } = makeFmt(
    locale,
    t,
  )
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    // 只服务数据年龄(15s 阈值)与当前小时;秒级刷新由 <LiveClock /> 自己承担。
    const timer = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(timer)
  }, [])

  // 浏览器标签跟随视图:承载页的 metadata 是「监控面板」,大屏挂机时标签仍读作面板页。
  React.useEffect(() => {
    const prev = document.title
    document.title = t('title')
    return () => {
      document.title = prev
    }
  }, [t])

  // ---------- 值班全屏:隐藏左侧 AI 工作区 + 浏览器全屏 + 固定深色 ----------
  const prevAiPanelOpen = React.useRef(true)
  const prevHadDarkClass = React.useRef(false)
  const dutyActiveRef = React.useRef(false)

  // 退出值班的唯一回收口:面板、强制暗色、态三者一起还原,任何一条退出路径(再点/Esc/切走)都走它。
  const restoreDutyState = React.useCallback(() => {
    dutyActiveRef.current = false
    setDutyMode(false)
    // 只在进入前本来不是深色时才摘 class(用户本来就是深色主题则保持)。
    if (!prevHadDarkClass.current) document.documentElement.classList.remove('dark')
    if (prevAiPanelOpen.current) useAiPanelStore.getState().openPanel()
  }, [])

  const toggleDutyMode = React.useCallback(async () => {
    if (!dutyActiveRef.current) {
      prevAiPanelOpen.current = useAiPanelStore.getState().open
      dutyActiveRef.current = true
      // 手动加 class 而不调 next-themes.setTheme:实测该环境下 setTheme 调用后
      // class/localStorage 均不变且会连带把刚关闭的 AI 面板重新打开(2026-10-24 取证),
      // 值班只需一段临时暗色,不必改写用户的主题偏好。
      prevHadDarkClass.current = document.documentElement.classList.contains('dark')
      document.documentElement.classList.add('dark')
      useAiPanelStore.getState().closePanel()
      setDutyMode(true)
      try {
        await document.documentElement.requestFullscreen?.()
      } catch {
        // 浏览器拒绝全屏时仍保持「隐藏 AI 面板」的紧凑态,按钮可再次点击退出。
      }
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
    } catch {
      // 已经不在全屏时忽略
    }
    restoreDutyState()
  }, [restoreDutyState])

  // 用户按 Esc 退出全屏时把值班态一并回收(不能留下「面板被关着/主题被改」的残局)。
  React.useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && dutyActiveRef.current) restoreDutyState()
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [restoreDutyState])

  // 切走视图(TabsContent 卸载)同样回收。
  React.useEffect(
    () => () => {
      if (dutyActiveRef.current) restoreDutyState()
    },
    [restoreDutyState],
  )

  const {
    data: ov,
    dataUpdatedAt,
    isError: ovError,
    refetch: refetchOv,
  } = useQuery({
    queryKey: ['admin', 'ops-wallboard', 'overview'],
    queryFn: () => fetchJson<OverviewPayload>('/api/admin/ops-wallboard/overview'),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })
  const {
    data: trend,
    isError: trendError,
    dataUpdatedAt: trendUpdatedAt,
    refetch: refetchTrend,
  } = useQuery({
    queryKey: ['admin', 'ops-wallboard', 'trend'],
    queryFn: () => fetchJson<TrendPayload>('/api/admin/ops-wallboard/trend?minutes=90&step=30'),
    refetchInterval: 20000,
  })

  const host = ov?.host ?? null
  const services = ov?.services ?? null
  const http = ov?.http ?? null
  const redis = ov?.redis ?? null
  const pg = ov?.pg ?? null
  const bridge = ov?.bridge ?? null
  const biz = ov?.business ?? null
  const alerts = ov?.alerts ?? null
  const events = ov?.events ?? null
  const traffic = ov?.traffic ?? null
  const relayPool = ov?.relayPool ?? null
  const engagement = ov?.engagement ?? null
  const audience = ov?.audience ?? null
  const edge = ov?.edge ?? null

  // 号池面板口径(2026-10-30):分母取"健康态可判定行数",脏值行单独成格(两池合计,
  // 一格就能保证任何一侧出现脏值都亮)。老后端没有分池字段时分母回落到总行数 ——
  // undefined 绝不能渲成 0(§0.3)。
  const poolKeyDenom = isNum(relayPool?.keyClassified)
    ? relayPool.keyClassified
    : (relayPool?.keyTotal ?? null)
  const poolAccountDenom = isNum(relayPool?.accountClassified)
    ? relayPool.accountClassified
    : (relayPool?.accountsTotal ?? null)
  // "最久未刷新"的判色上限 = 空闲保活窗口(后端 env 单源)。取不到窗口就不判色:
  // 刷新是"临期档(24h 内到期)+ 7 天空闲保活"的按需节奏,不是每小时刷全池,
  // 用 1 小时之类的拍脑袋阈值会把正常闲置读成故障(旧版就是这么常黄的)。
  const poolRefreshBudgetSec = isNum(relayPool?.keepaliveIdleDays)
    ? relayPool.keepaliveIdleDays * 86_400
    : null

  // 告警数 = Alertmanager 活跃 ∪ 库内 firing(按告警名去重):
  // 告警桥会把同一告警同步落库,两路直接相加会重复计数
  const promAlertNames = React.useMemo(
    () => new Set((alerts?.promActive ?? []).map((a) => a.name)),
    [alerts?.promActive],
  )
  const alertCount: number | null =
    alerts === null
      ? null
      : // Alertmanager 不可达(promActiveCount=null)且库内也没有 firing 时,只能算「未判定」:
        // 0 在这里会被读成「确认没有告警」,与下方面板的 alertmanagerDown 自相矛盾。
        alerts.promActiveCount === null && (alerts.firingNames ?? []).length === 0
        ? null
        : (alerts.promActiveCount ?? 0) +
          (alerts.firingNames ?? []).filter((n) => !promAlertNames.has(n)).length
  // 退役服务(见路由 RETIRED_SERVICES)不计入健康度分母,避免状态灯恒黄。
  // alerts 块或 services 块不可达 ⇒ 'unknown'(§0.3:「没判」不得渲染成「全域正常 / 0 告警」)。
  // 核心数据源断掉时不能仍报「全域正常」:Prometheus / 业务库是这张屏的主判据,
  // 它们不可达等于「没判」,按 §0.3 落 unknown 而不是把其余绿灯当成结论。
  const coreSourceDown = ov?.sources?.prometheus === 'down' || ov?.sources?.database === 'down'
  const overallTone: StatusTone =
    ov === undefined || alerts === null || coreSourceDown
      ? 'unknown'
      : alertCount !== null && alertCount > 0
        ? 'warn'
        : // 告警面不可达(Alertmanager 没回数据)时同样不能落「正常」。
          alerts.promActive === null
          ? 'unknown'
          : services === null
            ? 'unknown'
            : services.windowsRunning < services.windowsExpectedTotal ||
                services.targetsUp < services.targetsTotal
              ? 'warn'
              : 'ok'
  // overview 5s 轮询;数据年龄超过 3 个周期视为延迟,「刷新于」转琥珀提示
  const dataAgeMs = dataUpdatedAt ? now.getTime() - dataUpdatedAt : null
  const dataStale = dataAgeMs !== null && dataAgeMs > 15000
  // trend 20s 轮询;查询已坏或最后快照年龄 >3 个周期,面板必须挂「数据延迟」,
  // 不能让坏掉的趋势查询把旧快照一直渲染成实时
  const trendStale = trendError || (trendUpdatedAt !== 0 && now.getTime() - trendUpdatedAt > 60_000)

  const {
    trendOption,
    gaugeOption,
    statusOption,
    hostTrendOption,
    hourlyOption,
    visitsHourlyOption,
    modelOption,
    signInOption,
    userGrowthOption,
    edgeOption,
  } = useWallboardChartOptions({ trend, host, http, traffic, biz, edge, isDark, locale, now, t })

  // 「无 5xx」好消息徽章:刻意定义在组件作用域(脱离 <Panel right> 开标签区间),
  // 避免被圆角角色门按 panel 角色误判须 xl;该徽章自身无角色类名,落「未判定」射程外,不计入红。
  const no5xxBadge =
    trend &&
    trend.qps.length > 0 &&
    // 空序列 ≠ 「窗口内没有 5xx」:查询无数据时不能凭 0 条样本发好消息(§0.3)。
    trend.errRate.length > 0 &&
    trend.errRate.every(([, v]) => v === 0) ? (
      <span className="flex items-center gap-1 rounded-md bg-success-tint px-1.5 py-0.5 text-size-badge text-success-text">
        <Dot tone="ok" />
        {t('no5xxWindow', { minutes: trend.minutes })}
      </span>
    ) : null

  // 访客加速两档阈值着色:null(未测到)⇒ 'unknown',不得借默认值染成绿/红
  const edgeLastTone = thresholdTone(edge?.stats.lastMs, (n) =>
    n >= 3000 ? 'bad' : n >= 1500 ? 'warn' : 'ok',
  )
  const edgeHitTone = thresholdTone(edge?.stats.hitRatio, (n) => (n >= 0.8 ? 'ok' : 'warn'))
  // 边缘探测三条腿的标签键(官网首页 / 根域名跳转 / 静态资源);对照腿 originViaCf 已有专属文案
  const EDGE_LEG_LABEL: Record<
    'edgeHomepage' | 'apexRedirect' | 'edgeStatic',
    'edgeLegHomepage' | 'edgeLegApex' | 'edgeLegStatic'
  > = {
    edgeHomepage: 'edgeLegHomepage',
    apexRedirect: 'edgeLegApex',
    edgeStatic: 'edgeLegStatic',
  }

  return {
    EDGE_LEG_LABEL,
    alertCount,
    alerts,
    audience,
    biz,
    bridge,
    dataAgeMs,
    dataStale,
    dataUpdatedAt,
    dutyMode,
    edge,
    edgeHitTone,
    edgeLastTone,
    edgeOption,
    engagement,
    events,
    fmtAgo,
    fmtClock,
    fmtCompact,
    fmtDuration,
    fmtInt,
    fmtRate,
    fmtStamp,
    gaugeOption,
    host,
    hostTrendOption,
    hourlyOption,
    http,
    locale,
    modelOption,
    no5xxBadge,
    now,
    ov,
    ovError,
    overallTone,
    pg,
    poolAccountDenom,
    poolKeyDenom,
    poolRefreshBudgetSec,
    redis,
    refetchOv,
    refetchTrend,
    relayPool,
    services,
    signInOption,
    statusOption,
    t,
    tChat,
    toggleDutyMode,
    traffic,
    trend,
    trendError,
    trendOption,
    trendStale,
    userGrowthOption,
    visitsHourlyOption,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
