// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 免费额度雷达（2026-11-30 立）。
 *
 * 落在 /free-ai 页顶部，不新开页。数据来自自家后端 /api/free-tokens（官方信源抓取 +
 * 规则判定 + 原话巡查），不接第三方成品数据，所以每一分钱都能追到官方页原话。
 *
 * 三条展示纪律：
 * 1. 折不出人民币的条目照原文额度展示，并单独计数，绝不写成「0 元」；
 * 2. 领取按钮叫「标记为已领」，因为我们不代用户点厂商按钮，只记一笔账；
 * 3. 活动结束的条目保留在列表里打「已结束」，不偷偷消失（用户会以为自己记错）。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import {
  BadgeCheck,
  Bot,
  CalendarClock,
  ChevronDown,
  Download,
  ExternalLink,
  Gauge,
  Gift,
  KeyRound,
  Loader2,
  LogIn,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Undo2,
} from 'lucide-react'

import {
  claimFreeTokenOffer,
  createFreeTokenReport,
  getFreeTokenSummary,
  listFreeTokenOffers,
  revokeFreeTokenClaim,
  type FreeTokenCadence,
  type FreeTokenCardLevel,
  type FreeTokenOffer,
  type FreeTokenOffersResponse,
  type FreeTokenSummary,
} from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { FreeTokenClaimDialog } from './FreeTokenClaimDialog'
import { FreeTokenPoolDialog } from './FreeTokenPoolDialog'

/** 筛选维度。 */
type Filter = 'all' | FreeTokenCadence

const FILTER_KEYS: Array<{ value: Filter; labelKey: string }> = [
  { value: 'all', labelKey: 'radarFilterAll' },
  { value: 'once', labelKey: 'radarFilterOnce' },
  { value: 'daily', labelKey: 'radarFilterDaily' },
  { value: 'weekly', labelKey: 'radarFilterWeekly' },
  { value: 'monthly', labelKey: 'radarFilterMonthly' },
]

/** 分组渲染顺序：一次性新人福利最值钱，排最前。 */
const CADENCE_ORDER: FreeTokenCadence[] = ['once', 'daily', 'weekly', 'monthly']

/** 分 → 元，去掉多余小数。 */
function fmtYuan(cents: number): string {
  const yuan = cents / 100
  if (Number.isInteger(yuan)) return String(yuan)
  return yuan.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}

/** ISO → 北京日期（只到日）。
 *
 * 必须按北京时区取，不能直接 toISOString().slice(0, 10)：那是 UTC 日期，
 * 北京时间 0 点到 8 点之间会整整差一天，截止日期会显示成昨天。
 */
const DAY_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function fmtDay(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return DAY_FMT.format(d)
}

/** 距下次刷新还有多久，写成「x 小时 y 分」。 */
function untilLabel(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const mins = Math.floor(ms / 60_000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

/** 等级徽标配色：紫光为底色主线，和全站动效保持一致。 */
const LEVEL_STYLE: Record<FreeTokenCardLevel, string> = {
  paper: 'border-border text-muted-foreground',
  lit: 'border-violet-400/40 text-violet-300',
  blue: 'border-sky-400/50 text-sky-300',
  gold: 'border-amber-400/60 text-amber-300',
  rainbow: 'border-fuchsia-400/70 text-fuchsia-300',
}

export function FreeTokenRadar() {
  const t = useTranslations('freeAi')
  // 登录态门（2026-12-01）：代领要落到"本人账号"，匿名点按钮只会撞 CSRF/401 拿一句技术报错。
  // 未登录时直接弹登录框，不进代领弹窗——首触点必须是"该登录了"，不是"操作失败"。
  const { allow: authAllow } = useAuthGate()

  const [data, setData] = useState<FreeTokenOffersResponse | null>(null)
  const [summary, setSummary] = useState<FreeTokenSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [needLogin, setNeedLogin] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportUrl, setReportUrl] = useState('')
  const [reportProvider, setReportProvider] = useState('')
  const [reportNote, setReportNote] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportMsg, setReportMsg] = useState<string | null>(null)
  /** 唤不起客户端时记下是哪一条，只在那一条下面挂「去下载」兜底 */
  const [launchHint, setLaunchHint] = useState<string | null>(null)
  /** 正在代领的那一条；null = 面板没开。同一时间只开一个面板。 */
  const [claimTarget, setClaimTarget] = useState<FreeTokenOffer | null>(null)
  /** 正在往号池存密钥的那一条 */
  const [poolTarget, setPoolTarget] = useState<FreeTokenOffer | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await listFreeTokenOffers({ status: 'all', limit: 200 })
    const payload = res.success ? res.data : null
    if (!payload) {
      const msg = (res.success ? '' : (res.error ?? '')) || ''
      setNeedLogin(/登录|401|unauthor|forbidden/i.test(msg))
      setError(msg || 'failed')
      setLoading(false)
      return
    }
    setData(payload)
    setSummary(payload.summary)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // 到点自动重拉：页面写着「下次刷新 3h 12m」，用户等到点却要自己点一下，
  // 那句话就成了摆设。留 5 秒余量避开边界，超过 24 小时不设（防止算错时间挂一个长定时器）。
  useEffect(() => {
    const iso = summary?.nextRefreshAt
    if (!iso) return
    const due = new Date(iso).getTime() - Date.now() + 5000
    if (!Number.isFinite(due) || due <= 0) return
    const timer = setTimeout(() => void load(), Math.min(due, 24 * 3600_000))
    return () => clearTimeout(timer)
  }, [summary?.nextRefreshAt, load])

  // 倒计时文案要自己走：只渲染一次的话，「21h 46m」会一直是 21h 46m。
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000)
    return () => clearInterval(timer)
  }, [])

  const offers = useMemo(() => data?.offers ?? [], [data])

  /** 按筛选与节奏切块。只切在架的：已结束的进下面单独的结束组，
   * 否则同一条会同时出现在「一次性新人福利」和「已结束」里，还带着可点的领取按钮。
   */
  const grouped = useMemo(() => {
    const visible = filter === 'all' ? offers : offers.filter((o) => o.cadence === filter)
    return CADENCE_ORDER.map((cadence) => ({
      cadence,
      items: visible.filter((o) => o.cadence === cadence && o.status === 'active'),
    })).filter((g) => g.items.length > 0)
  }, [offers, filter])

  /** 已结束的条目：不偷偷消失，单独一组打「已结束」。
   *
   * 消失的条目会让用户以为自己记错了——尤其领过的人回头看卡册还在，列表里却没了。
   * 它们排最后、置灰、不可领取，但原文额度和厂商原话都留着。
   */
  const endedOffers = useMemo(() => {
    const base = offers.filter((o) => o.status !== 'active')
    return filter === 'all' ? base : base.filter((o) => o.cadence === filter)
  }, [offers, filter])

  /** 本地更新一条的领取状态，避免整表重拉。 */
  const patchOffer = useCallback(
    (id: string, claimed: boolean, level: FreeTokenCardLevel, streakCount: number) => {
      setData((prev) =>
        prev
          ? {
              ...prev,
              offers: prev.offers.map((o) =>
                o.id === id ? { ...o, claimed, cardLevel: level, streakCount } : o,
              ),
            }
          : prev,
      )
    },
    [],
  )

  const refreshSummary = useCallback(async () => {
    const res = await getFreeTokenSummary()
    if (res.success && res.data) setSummary(res.data)
  }, [])

  const toggleClaim = useCallback(
    async (offer: FreeTokenOffer) => {
      setBusyId(offer.id)
      setError(null)
      try {
        if (offer.claimed) {
          const res = await revokeFreeTokenClaim(offer.id)
          const payload = res.success ? res.data : null
          if (!payload) {
            const msg = (res.success ? '' : (res.error ?? '')) || t('radarClaimFailed')
            // 匿名访客点领取会 401：这不是故障，是"该登录了"，提示要跟上。
            setNeedLogin(/登录|401|unauthor|forbidden/i.test(msg))
            setError(msg)
            return
          }
          patchOffer(offer.id, false, payload.cardLevel ?? 'paper', payload.streakCount)
        } else {
          const res = await claimFreeTokenOffer(offer.id)
          const payload = res.success ? res.data : null
          if (!payload) {
            const msg = (res.success ? '' : (res.error ?? '')) || t('radarClaimFailed')
            // 匿名访客点领取会 401：这不是故障，是"该登录了"，提示要跟上。
            setNeedLogin(/登录|401|unauthor|forbidden/i.test(msg))
            setError(msg)
            return
          }
          patchOffer(offer.id, true, payload.cardLevel, payload.streakCount)
        }
        await refreshSummary()
      } finally {
        setBusyId(null)
      }
    },
    [patchOffer, refreshSummary, t],
  )

  /**
   * 试着唤起本机客户端。
   *
   * 自定义协议没有「成功回调」：唤起来了页面会被切到后台，唤不起来页面还在原地。
   * 所以拿 visibility 当判据——1.2 秒后还看得见，就当没唤起来，挂出下载页兜底。
   * 不这么做的话，用户点一下没反应，只会以为按钮坏了。
   */
  const tryDeepLink = useCallback((offer: FreeTokenOffer) => {
    if (!offer.deepLink) return
    setLaunchHint(null)
    try {
      window.location.href = offer.deepLink
    } catch {
      // 个别浏览器对未知协议直接抛错，忽略即可，下面照样给兜底
    }
    setTimeout(() => {
      if (document.visibilityState === 'visible') setLaunchHint(offer.id)
    }, 1200)
  }, [])

  /** 提交一条提报。成功后清空表单并把服务端那句话原样回给用户，别自己编。 */
  const submitReport = useCallback(async () => {
    const url = reportUrl.trim()
    if (!url) return
    setReportBusy(true)
    setReportMsg(null)
    const res = await createFreeTokenReport({
      url,
      note: reportNote.trim() || undefined,
      providerHint: reportProvider.trim() || undefined,
    })
    setReportBusy(false)
    if (!res.success) {
      const msg = res.error ?? t('radarReportFailed')
      setNeedLogin(/登录|401|unauthor|forbidden/i.test(msg))
      setReportMsg(msg)
      return
    }
    setReportMsg(res.data.message)
    setReportUrl('')
    setReportNote('')
    setReportProvider('')
  }, [reportUrl, reportNote, reportProvider, t])

  /**
   * 代领成功后的就地更新。
   *
   * 服务端在「查进度」时已经补记了领取（见 claim-runner），这里只负责把这一张卡
   * 在列表里点亮，不整表重拉——重拉会把用户正在看的展开项、滚动位置都抖一遍。
   */
  const handleAgentClaimed = useCallback(
    (level: FreeTokenCardLevel, streakCount: number) => {
      if (!claimTarget) return
      patchOffer(claimTarget.id, true, level, streakCount)
      void refreshSummary()
    },
    [claimTarget, patchOffer, refreshSummary],
  )

  const cadenceLabel = useCallback(
    (cadence: FreeTokenCadence) =>
      t(
        cadence === 'once'
          ? 'radarCadenceOnce'
          : cadence === 'daily'
            ? 'radarCadenceDaily'
            : cadence === 'weekly'
              ? 'radarCadenceWeekly'
              : 'radarCadenceMonthly',
      ),
    [t],
  )

  return (
    <section
      className="mb-8 rounded-xl border border-violet-500/20 bg-card/60 p-4"
      data-testid="free-token-radar"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-violet-500/10 px-2.5 py-1 text-size-badge font-medium text-violet-300">
            <Sparkles className="h-3.5 w-3.5" />
            {t('radarBadge')}
          </div>
          <h2 className="text-body font-semibold">{t('radarTitle')}</h2>
          <p className="mt-1 max-w-2xl text-label leading-relaxed text-muted-foreground">
            {t('radarSub')}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-violet-400/30 px-2.5 py-1.5 text-label text-violet-200 transition-colors hover:bg-violet-500/10"
          >
            <Send className="h-3.5 w-3.5" />
            {t('radarReportOpen')}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-label text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {t('radarRetry')}
          </button>
        </div>
      </header>

      {/* 汇总条 */}
      {summary && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border bg-background/40 p-2.5">
            <div className="text-size-badge text-muted-foreground">{t('radarToday')}</div>
            <div className="mt-0.5 text-body font-semibold text-amber-300">
              ¥{fmtYuan(summary.todayCents)}
            </div>
          </div>
          <div className="rounded-lg border bg-background/40 p-2.5">
            <div className="text-size-badge text-muted-foreground">{t('radarActive')}</div>
            <div className="mt-0.5 text-body font-semibold">
              {summary.activeCount}
              <span className="ml-1 text-size-badge font-normal text-muted-foreground">
                {t('radarUnitItem')}
              </span>
            </div>
          </div>
          <div className="rounded-lg border bg-background/40 p-2.5">
            <div className="text-size-badge text-muted-foreground">{t('radarUnpriced')}</div>
            <div className="mt-0.5 text-body font-semibold">
              {summary.unpricedCount}
              <span className="ml-1 text-size-badge font-normal text-muted-foreground">
                {t('radarUnitItem')}
              </span>
            </div>
          </div>
          <div className="rounded-lg border bg-background/40 p-2.5">
            <div className="text-size-badge text-muted-foreground">{t('radarMonth')}</div>
            <div className="mt-0.5 text-body font-semibold text-emerald-300">
              ¥{fmtYuan(summary.myMonthCents)}
            </div>
          </div>
        </div>
      )}

      {/* 筛选 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {FILTER_KEYS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            className={cn(
              'rounded-md border px-2.5 py-1 text-label transition-colors',
              filter === f.value
                ? 'border-violet-400/50 bg-violet-500/10 text-violet-200'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(f.labelKey)}
          </button>
        ))}
        {summary?.nextRefreshAt && (
          <span className="ml-auto inline-flex items-center gap-1 text-size-badge text-muted-foreground">
            <Gauge className="h-3 w-3" />
            {t('radarRefreshAt')} {untilLabel(summary.nextRefreshAt)}
          </span>
        )}
      </div>

      {/* 提报 */}
      {reportOpen && (
        <form
          className="mt-3 rounded-lg border border-violet-500/25 bg-background/40 p-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submitReport()
          }}
          data-testid="free-token-report-form"
        >
          <div className="text-label font-medium">{t('radarReportTitle')}</div>
          <p className="mt-0.5 text-size-badge text-muted-foreground">{t('radarReportDesc')}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_14rem]">
            <input
              value={reportUrl}
              onChange={(e) => setReportUrl(e.target.value)}
              placeholder={t('radarReportUrlPlaceholder')}
              aria-label={t('radarReportUrlPlaceholder')}
              className="rounded-md border bg-background/60 px-2.5 py-1.5 text-label outline-none focus:border-violet-400/50"
              required
            />
            <input
              value={reportProvider}
              onChange={(e) => setReportProvider(e.target.value)}
              placeholder={t('radarReportProviderPlaceholder')}
              aria-label={t('radarReportProviderPlaceholder')}
              className="rounded-md border bg-background/60 px-2.5 py-1.5 text-label outline-none focus:border-violet-400/50"
            />
          </div>
          <textarea
            value={reportNote}
            onChange={(e) => setReportNote(e.target.value)}
            placeholder={t('radarReportNotePlaceholder')}
            aria-label={t('radarReportNotePlaceholder')}
            rows={2}
            className="mt-2 w-full rounded-md border bg-background/60 px-2.5 py-1.5 text-label outline-none focus:border-violet-400/50"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={reportBusy || !reportUrl.trim()}
              className="inline-flex items-center gap-1 rounded-md bg-cta px-2.5 py-1.5 text-size-badge font-medium text-cta-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {reportBusy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Send className="h-3 w-3" />
              )}
              {t('radarReportSubmit')}
            </button>
            {reportMsg && (
              <span className="text-size-badge text-muted-foreground">{reportMsg}</span>
            )}
          </div>
        </form>
      )}

      {/* 错误 / 未登录 */}
      {error && (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-label text-amber-200">
          {needLogin ? (
            <span className="inline-flex items-center gap-1.5">
              <LogIn className="h-3.5 w-3.5" />
              {t('radarLoginHint')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Undo2 className="h-3.5 w-3.5" />
              {error}
            </span>
          )}
        </div>
      )}

      {/* 加载 */}
      {loading && !data && (
        <div className="mt-4 flex items-center justify-center gap-2 py-8 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('radarRetry')}
        </div>
      )}

      {/* 空态 */}
      {!loading && data && offers.length === 0 && (
        <div className="mt-4 rounded-lg border border-dashed p-6 text-center">
          <Gift className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
          <div className="text-body font-medium">{t('radarEmptyTitle')}</div>
          <p className="mx-auto mt-1 max-w-md text-label text-muted-foreground">
            {t('radarEmptyDesc')}
          </p>
        </div>
      )}

      {/* 分组列表 */}
      {grouped.map((group) => (
        <div key={group.cadence} className="mt-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-label font-medium text-muted-foreground">
              {cadenceLabel(group.cadence)}
            </span>
            <span className="h-px flex-1 bg-border" />
            <span className="text-size-badge text-muted-foreground">
              {group.items.length}
              {t('radarUnitItem')}
            </span>
          </div>

          <div className="grid gap-2.5 md:grid-cols-2">
            {group.items.map((offer) => (
              <article
                key={offer.id}
                className={cn(
                  'flex flex-col rounded-lg border bg-background/50 p-3 transition-shadow',
                  offer.claimed
                    ? 'border-violet-400/40 shadow-[0_0_0_1px_rgba(139,92,246,0.18),0_0_22px_-8px_rgba(139,92,246,0.55)]'
                    : 'border-border',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-size-badge text-muted-foreground">
                      {offer.provider}
                    </div>
                    <h3 className="truncate text-label font-semibold" title={offer.title}>
                      {offer.title}
                    </h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-body font-semibold text-primary">
                      {offer.amountCents > 0
                        ? `${t('radarApprox')}¥${fmtYuan(offer.amountCents)}`
                        : t('radarAmountUnpriced')}
                    </div>
                    {offer.amountText && (
                      <div
                        className="max-w-[9rem] truncate text-size-badge text-muted-foreground"
                        title={offer.amountText}
                      >
                        {offer.amountText}
                      </div>
                    )}
                  </div>
                </div>

                <p className="mt-2 line-clamp-2 text-label leading-relaxed text-muted-foreground">
                  <span className="text-foreground/80">{t('radarHowTo')}：</span>
                  {offer.howToClaim}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <span
                    className={cn(
                      'rounded border px-1.5 py-0.5 text-size-badge',
                      LEVEL_STYLE[offer.cardLevel],
                    )}
                  >
                    {t(
                      offer.cardLevel === 'paper'
                        ? 'levelPaper'
                        : offer.cardLevel === 'lit'
                          ? 'levelLit'
                          : offer.cardLevel === 'blue'
                            ? 'levelBlue'
                            : offer.cardLevel === 'gold'
                              ? 'levelGold'
                              : 'levelRainbow',
                    )}
                  </span>
                  {offer.threshold && (
                    <span className="rounded border border-border px-1.5 py-0.5 text-size-badge text-muted-foreground">
                      {t('radarThreshold')}：{offer.threshold}
                    </span>
                  )}
                  {offer.deadline && (
                    <span className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-size-badge text-muted-foreground">
                      <CalendarClock className="h-2.5 w-2.5" />
                      {t('radarDeadline')} {fmtDay(offer.deadline)}
                    </span>
                  )}
                  {offer.verifyStatus === 'verified' && offer.verifiedAt ? (
                    <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 px-1.5 py-0.5 text-size-badge text-emerald-300">
                      <BadgeCheck className="h-2.5 w-2.5" />
                      {t('radarVerifiedAt')} {fmtDay(offer.verifiedAt)}
                    </span>
                  ) : (
                    // 没核实就明写「未核实」：页面标了「官方原话」，就得让人一眼看出
                    // 这条是不是真的回页面比对过，不能默认都当成核过。
                    <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 px-1.5 py-0.5 text-size-badge text-amber-300/90">
                      <ShieldAlert className="h-2.5 w-2.5" />
                      {t('radarUnverified')}
                    </span>
                  )}
                </div>

                {offer.quote && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setExpanded(expanded === offer.id ? null : offer.id)}
                      className="inline-flex items-center gap-1 text-size-badge text-muted-foreground hover:text-foreground"
                    >
                      <ChevronDown
                        className={cn(
                          'h-3 w-3 transition-transform',
                          expanded === offer.id && 'rotate-180',
                        )}
                      />
                      {t('radarQuote')}
                    </button>
                    {expanded === offer.id && (
                      <blockquote className="mt-1 border-l-2 border-violet-400/40 pl-2 text-size-badge leading-relaxed text-muted-foreground">
                        {offer.quote}
                      </blockquote>
                    )}
                  </div>
                )}

                <footer className="mt-2.5 flex items-start justify-between gap-2 border-t pt-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    {offer.deepLink ? (
                      <button
                        type="button"
                        onClick={() => tryDeepLink(offer)}
                        className="inline-flex items-center gap-1 text-size-badge font-medium text-primary hover:underline"
                      >
                        {t('radarOpenClient')}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </button>
                    ) : offer.claimUrl ? (
                      <a
                        href={offer.claimUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-size-badge font-medium text-primary hover:underline"
                      >
                        {t('radarGoClaim')}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : null}
                    {/* 唤不起来时给下载页，而不是让用户对着一个点了没反应的按钮发呆 */}
                    {launchHint === offer.id && (
                      <span className="inline-flex flex-wrap items-center gap-1 text-size-badge text-amber-300/90">
                        <Download className="h-2.5 w-2.5" />
                        {offer.downloadUrl ? (
                          <a
                            href={offer.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline hover:text-amber-200"
                          >
                            {t('radarClientMissing')}
                          </a>
                        ) : (
                          t('radarClientMissingNoLink')
                        )}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {/* 只有登记过配方的厂商才有这个按钮：点了必然失败的入口不如没有 */}
                    {offer.agentClaim?.available && !offer.claimed && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!authAllow) {
                            openLoginDialogOnce('/free-ai')
                            return
                          }
                          setClaimTarget(offer)
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 px-2 py-1 text-size-badge text-violet-200 transition-colors hover:bg-violet-500/10"
                        data-testid="free-token-agent-claim"
                      >
                        <Bot className="h-3 w-3" />
                        {t('claimAgentOpen')}
                      </button>
                    )}
                    {/* 领到手的东西不落进项目的池子，就只是页面上的一句话 */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!authAllow) {
                          openLoginDialogOnce('/free-ai')
                          return
                        }
                        setPoolTarget(offer)
                      }}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-size-badge text-muted-foreground transition-colors hover:text-foreground"
                      data-testid="free-token-pool-open"
                    >
                      <KeyRound className="h-3 w-3" />
                      {t('poolOpen')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleClaim(offer)}
                      disabled={busyId === offer.id}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-badge transition-colors disabled:opacity-50',
                        offer.claimed
                          ? 'border text-muted-foreground hover:text-foreground'
                          : 'bg-cta text-cta-foreground hover:bg-cta/90',
                      )}
                    >
                      {busyId === offer.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : offer.claimed ? (
                        <RotateCcw className="h-3 w-3" />
                      ) : (
                        <Gift className="h-3 w-3" />
                      )}
                      {offer.claimed ? t('radarRevoke') : t('radarMarkClaimed')}
                    </button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </div>
      ))}

      {endedOffers.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-label font-medium text-muted-foreground">
              {t('radarEndedGroup')}
            </span>
            <span className="h-px flex-1 bg-border" />
            <span className="text-size-badge text-muted-foreground">
              {endedOffers.length}
              {t('radarUnitItem')}
            </span>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {endedOffers.map((offer) => (
              <article
                key={offer.id}
                className="flex flex-col rounded-lg border border-border bg-background/30 p-3 opacity-70"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-size-badge text-muted-foreground">
                      {offer.provider}
                    </div>
                    <h3
                      className="truncate text-label font-semibold line-through"
                      title={offer.title}
                    >
                      {offer.title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded border border-border px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {t('radarEndedTag')}
                  </span>
                </div>
                <div className="mt-1.5 text-size-badge text-muted-foreground">
                  {offer.amountCents > 0
                    ? `${t('radarApprox')}¥${fmtYuan(offer.amountCents)}`
                    : t('radarAmountUnpriced')}
                  {offer.amountText ? ` · ${offer.amountText}` : ''}
                </div>
                {offer.claimUrl && (
                  <footer className="mt-2 border-t pt-2">
                    <a
                      href={offer.claimUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-size-badge text-muted-foreground hover:text-foreground"
                    >
                      {t('radarGoClaim')}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </footer>
                )}
              </article>
            ))}
          </div>
        </div>
      )}
      {/* 代领面板：一个时间只可能有一条在跑（执行器全局串行），所以只开一个 */}
      {claimTarget && (
        <FreeTokenClaimDialog
          offer={claimTarget}
          onClose={() => setClaimTarget(null)}
          onClaimed={handleAgentClaimed}
        />
      )}
      {poolTarget && <FreeTokenPoolDialog offer={poolTarget} onClose={() => setPoolTarget(null)} />}
    </section>
  )
}

export default FreeTokenRadar
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
