// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 扫码登录弹窗(2026-09-29 换回"后端截二维码 + 前端轮询任务"这条 HTTP 通道)。
 *
 * 为什么换:此前走内置浏览器 CDP(`POST /api/browser/sessions` + `WS /api/browser/ws/*`),
 * 而生产 nginx 把 `/api/` 整段交给 Fastify(8802),那两层路由**都不存在**;Next.js rewrites
 * 只在 dev 生效。实测(同一枚合法 token,2026-09-29):`POST /api/browser/sessions` → 404
 * `Route ... not found`,`GET https://www.aizhs.top/api/browser/ws/zz` → 404 同信封。
 * 即"所有平台一起不好使"不是平台适配问题,是入口选了一条到端的 404 通道。
 * 同一台机上 `POST /api/publish/scan-login/start` → 200,约 9s 后 `/qr` 出 604KB PNG ——
 * HTTP 那条腿整条是通的(api 代理四条路由齐备),只是此前没有调用方。
 *
 * 弹窗保持打开并直接显示二维码:关闭弹窗=取消任务(A5),不再"缩到侧栏"——
 * 侧栏那块画面正是依赖上面那条 404 的 WS 才有内容。
 *
 * 2026-09-16:"默认浏览器 + 手动导入"模式保留 —— Chrome 136+ 禁止在默认 profile 上开 CDP
 * 调试端口,外部浏览器拿不到用户日常登录态,故用 openExternalUrl 调系统默认浏览器打开登录页,
 * 用户登录后粘贴 Cookie,后端 import-cookies 解析校验入库。
 */

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { QrCode, CheckCircle2, XCircle, RefreshCw, Import as ImportIcon } from 'lucide-react'

import { useTranslations } from 'next-intl'

import {
  cancelScanLogin,
  fetchScanLoginQr,
  getScanLoginStatus,
  listScanLoginPlatforms,
  startScanLogin,
  submitScanLoginForm,
  type ScanLoginPlatform,
} from '@ihui/api-client'

import { useToast } from '@/hooks/use-toast'

import { openExternalUrl } from '@/lib/tauri-bridge'

import { Textarea } from '@/components/form/Textarea'

import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  QrImage,
  Input,
  Label,
} from '@ihui/ui-react'

import { isFormLoginPlatform } from '@/lib/publish/platform-schemas'

import { CountdownTimer } from '@/components/publish/CountdownTimer'

import { PlatformIcon } from '@/components/publish/platform-icon'

import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'

import { useScanLoginImports } from './use-scan-login-imports'

import {
  COMMON_PLATFORM_KEYS,
  HIDDEN_PLATFORM_KEYS,
  SISTER_CHANNEL,
  platformDisplayName,
} from './scan-login-platforms'

interface ScanLoginDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  defaultPlatform?: string
  /** 账号池定点重登:只回写这个账号,扫码成功后自动回池。 */
  accountId?: number
}

/**
 * 2026-09-30 提速:"快跑慢走"轮询节奏。
 *
 * 旧实现固定 3s 一轮 —— 后端起浏览器 + 出码实测 3.5~8s,点完按钮后第一轮轮询要等到 3s,
 * 而**出码那一刻常常正好落在两轮之间**,用户白等最多一整个间隔。现在:
 *   出码前 400ms 一轮(这段时间用户正盯着空白框,越快发现第一帧越好)
 *   出码后 2500ms 一轮(码已在屏上,轮询只为发现"扫了",不必再密)
 * 20s 之后整体降到 2500ms:等待窗口是 10 分钟,一直 400ms 打状态口没有必要。
 */
const FAST_POLL_INTERVAL_MS = 400
const RELAXED_POLL_INTERVAL_MS = 2500
const FAST_POLL_WINDOW_MS = 20_000
/** 同一帧二维码最多重试几次;失败后按放宽节奏再试,不把它当任务失败 */
const MAX_RETRY_PER_FRAME = 3
/** 出码前的进度阶梯(顺序即推进顺序):后端 stage 值一一对应,i18n 键同值 */
const LOADING_STAGES = ['booting', 'opening', 'switching', 'rendering', 'ready'] as const
type LoadingStage = (typeof LOADING_STAGES)[number]
/** 已等待秒数轮询间隔:0.1s 一跳,数字变动肉眼可辨 */
const ELAPSED_TICK_MS = 100
/** 等超过这个秒数才补一句"在跑什么"的说明,免得用户以为界面卡死 */
const SLOW_HINT_AFTER_SECONDS = 5
const TIMEOUT_MS = 5 * 60 * 1000
const TIMEOUT_SECONDS = 300

type Phase =
  | 'idle'
  | 'starting'
  | 'polling'
  | 'form'
  | 'manual-import'
  | 'chrome-import'
  | 'success'
  | 'failed'

/** 连续多少次"根本没拿到应答"(网络层失败)才判失败。有状态码的应答一律当场点名,不拖到超时。 */
const MAX_NETWORK_RETRIES = 3

export function ScanLoginDialog({
  open,
  onOpenChange,
  onSuccess,
  defaultPlatform,
  accountId,
}: ScanLoginDialogProps) {
  const t = useTranslations('publish')
  const tCommon = useTranslations('common')
  const toast = useToast()
  const [platforms, setPlatforms] = React.useState<ScanLoginPlatform[]>([])
  const [platform, setPlatform] = React.useState<string>(defaultPlatform ?? '')
  /** 表单登录平台(网易号):不再走截图扫码,改为程序内邮箱密码/手机验证码表单。 */
  const isFormPlatform =
    platforms.find((p) => p.platform === platform)?.login_mode === 'form' ||
    (!platforms.some((p) => p.platform === platform) && isFormLoginPlatform(platform))
  /**
   * 会话复用(2026-09-30,用户拍板):该平台已有有效登录态时直接复用、免扫码;
   * 关掉 = 每次重新扫码(后端清登录态出码)。选择持久化到 localStorage,两档并存。
   */
  const [reuseSession, setReuseSession] = React.useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    try {
      return window.localStorage.getItem('ihui:scan-login:reuse-session') !== '0'
    } catch {
      return true
    }
  })
  function toggleReuseSession() {
    setReuseSession((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('ihui:scan-login:reuse-session', next ? '1' : '0')
      } catch {
        /* 隐私模式等 localStorage 不可用场景:仅本次会话内生效 */
      }
      return next
    })
  }
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [qrUrl, setQrUrl] = React.useState<string>('')
  const [errorMsg, setErrorMsg] = React.useState<string>('')
  const [countdownSeconds, setCountdownSeconds] = React.useState<number>(TIMEOUT_SECONDS)
  const [cookiesInput, setCookiesInput] = React.useState<string>('')
  const [importError, setImportError] = React.useState<string>('')
  const [importing, setImporting] = React.useState<boolean>(false)
  /** 后端真实进度文案(「正在打开 X 登录页…」)。干等最伤体验,这里如实转述后端进度 */
  const [taskMessage, setTaskMessage] = React.useState<string>('')
  /** 后端进度阶梯值(见 ScanLoginTask.stage);前端按值映射文案,不猜 */
  const [taskStage, setTaskStage] = React.useState<LoadingStage>('booting')
  /** 表单登录平台(网易号)专用状态:邮箱密码 / 手机验证码,全程在程序内完成。 */
  const [formMethod, setFormMethod] = React.useState<'email' | 'phone'>('email')
  const [formEmail, setFormEmail] = React.useState('')
  const [formPassword, setFormPassword] = React.useState('')
  const [formPhone, setFormPhone] = React.useState('')
  const [formCode, setFormCode] = React.useState('')
  const [formBusy, setFormBusy] = React.useState(false)
  const [formError, setFormError] = React.useState('')
  const [formNotice, setFormNotice] = React.useState('')
  const [codeCooldown, setCodeCooldown] = React.useState(0)
  /** 已等待秒数(0.1s 一跳)。用户原话"一点变化都没有" —— 这是最直接的"页面还活着"证据 */
  const [elapsedSeconds, setElapsedSeconds] = React.useState<number>(0)
  const startTimeRef = React.useRef<number>(0)
  const pollTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 当前后端任务 id。轮询闭包里读 state 会拿到旧值,取消/卸载路径必须读这一份。 */
  const taskIdRef = React.useRef<string>('')
  /** 最近一次轮询看到的任务状态(2026-09-30):扫码后的绑定阶段不该被 UI 关闭连带取消,取消前必须看这一份 */
  const lastStatusRef = React.useRef<string>('')
  /**
   * 预热任务:弹窗一开就给默认平台点火(见下方 useEffect)。
   * 它把用户"点按钮 → 后端才起浏览器"的那段延迟提前到用户还在看界面的时候。
   * jobId 为空 = 无预热;一旦被点击路径接管或被取消即清空。
   */
  const prewarmRef = React.useRef<{
    platform: string
    jobId: string
    startedAt: number
    cancelled: boolean
  } | null>(null)
  /** 已渲染的二维码批次(qr_updated_at),用它避免重复拉同一张图 */
  const qrStampRef = React.useRef<number>(0)
  /** 同一帧二维码已失败几次(见 poll 里"取不到图不换帧"那段) */
  const qrFailRef = React.useRef<number>(0)
  /** 上一次 attempt 请求的帧号,用来判断这一轮拿到的是不是同一帧 */
  const qrAttemptStampRef = React.useRef<number>(0)
  /** 二维码 blob 的 objectURL,卸载/重取时必须释放,否则每次刷新都漏一个 Blob */
  const qrUrlRef = React.useRef<string>('')
  const networkFailRef = React.useRef<number>(0)

  React.useEffect(() => {
    if (defaultPlatform) setPlatform(defaultPlatform)
  }, [defaultPlatform])

  React.useEffect(() => {
    if (!open) return
    // 2026-09-15 fix:每次打开都强制同步指定平台,避免上次会话遗留的平台残留
    if (defaultPlatform) setPlatform(defaultPlatform)
    void (async () => {
      try {
        const r = await listScanLoginPlatforms()
        if (r.success && r.data) {
          setPlatforms(r.data.platforms)
          // 2026-09-15 fix:指定了平台时不得覆盖;函数式更新避免 stale closure
          // (此前闭包捕获 open 时的旧 platform='' 导致误覆盖为列表第一个平台=知乎)
          // 2026-09-30 用户规则:默认选「今日头条(App扫码)」——微信网页码被头条
          // need_bind_mobile 策略拦截(网页端身份未绑手机号),App 码才是全自动通道。
          if (!defaultPlatform) {
            setPlatform(
              (prev) =>
                prev ||
                r.data.platforms.find((p) => p.platform === 'toutiao_app')?.platform ||
                r.data.platforms[0]?.platform ||
                '',
            )
          }
        } else {
          // 2026-10-21:此前 listScanLoginPlatforms 返回 success:false 时**完全静默** ——
          // 平台区整块消失、无任何提示,用户只看到空白弹窗(CI e2e 的 30s 超时也源于此)。
          // 失败必须响,且清空残留平台避免拿上一轮的旧值继续扫码。
          toast.error('平台清单加载失败，请稍后重试')
          setPlatforms([])
        }
      } catch (e) {
        toast.error(toUserFriendlyMessage(e))
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultPlatform])

  /**
   * 预热(2026-09-30 提速):在用户按下「开始扫码登录」**之前**就把后端任务点起来。
   *
   * 为什么值得:后端起 Chromium + 打开平台登录页 + 等登录入口渲染,实测 1.2s 起步
   * (固定等待另算,已在后端侧改成条件式);那 1.2s 过去是用户点完按钮才开始跑的。
   * 现在弹窗一露出二维码区,后端就已经在跑了,点击只是**接管**这枚任务。
   *
   * 两档点火时机:
   *   - 带 defaultPlatform 的入口(账号页「添加账号」带平台进来)= 立刻。用户已经用
   *     "我要加这个平台的账号"表达过意图,不是浏览。
   *   - 用户自己在下拉/pill 里挑的 = 停手 350ms 后。改选会清掉计时器,这枚预热就再也
   *     不会发生 —— 不留空转的浏览器。350ms 的取舍:实测浏览器整段 1s 上下,用户
   *     "挑完立刻点"的间隔常在 0.5~1s,800ms 会让这一档白白错过预热窗口;
     350ms 仍大于连点两次的真实停顿,churn 由改选即退兜住。
   * 任一时刻只保留一枚:平台变了、phase 离开 idle(点击已接管 / 已成功 / 已失败)、
   * 弹窗关掉,都会把旧的退掉(见 cancelPrewarm 与下方 close 效应)。
   */
  React.useEffect(() => {
    if (!open || phase !== 'idle' || !platform) return
    // 表单登录平台要等用户填完表单再起浏览器,不做扫码预热。
    if (isFormPlatform) return
    const chosen = platform
    const delay = defaultPlatform ? 0 : 350
    const timer = setTimeout(() => {
      const warmed = { platform: chosen, jobId: '', startedAt: Date.now(), cancelled: false }
      prewarmRef.current = warmed
      void (async () => {
        try {
          const r = await startScanLogin(chosen, { reuseSession, accountId })
          if (warmed.cancelled) {
            if (r.success && r.data?.task_id) {
              void cancelScanLogin(r.data.task_id).catch(() => undefined)
            }
            return
          }
          warmed.jobId = r.success && r.data?.task_id ? r.data.task_id : ''
        } catch {
          /* 预热失败不算错误:用户点按钮时 handleStart 会照常发起一次新任务 */
          if (prewarmRef.current === warmed) warmed.jobId = ''
        }
      })()
    }, delay)
    return () => {
      clearTimeout(timer)
      cancelPrewarm()
    }
  }, [open, phase, platform, defaultPlatform, reuseSession, accountId, isFormPlatform])

  React.useEffect(() => {
    if (!open) return
    setFormError('')
    setFormNotice('')
  }, [open, platform, formMethod])

  React.useEffect(() => {
    if (codeCooldown <= 0) return
    const timer = setTimeout(() => setCodeCooldown((n) => Math.max(0, n - 1)), 1000)
    return () => clearTimeout(timer)
  }, [codeCooldown])

  // 弹窗关闭(而不是卸载):把还在预热的任务退掉,否则那枚 Chromium 会挂到后端超时。
  React.useEffect(() => {
    if (open) return
    cancelPrewarm()
    setTaskMessage('')
  }, [open])

  /**
   * 用户改选平台:`handleStart` 之外的一切入口都不该留着一枚为别的平台预热的任务。
   * 返回被取消的预热记录(供"接管"路径取真实起点时间),无预热时返回 null。
   */
  function cancelPrewarm(): { platform: string; startedAt: number } | null {
    const pre = prewarmRef.current
    if (!pre) return null
    pre.cancelled = true
    prewarmRef.current = null
    if (pre.jobId && taskIdRef.current !== pre.jobId) {
      void cancelScanLogin(pre.jobId).catch(() => undefined)
    }
    return { platform: pre.platform, startedAt: pre.startedAt }
  }

  /**
   * 只取消「还没扫上码」的任务(2026-09-30)。
   * 用户扫码确认后,后端进入绑定/短信阶段 —— 那是一个正在进行的登录会话,
   * 弹窗被关闭/组件卸载/倒计时到点都不该把它连带杀掉(实测杀死过 4 次绑定到最后一刻的会话)。
   * 只有 pending/waiting_scan(以及状态未知 = 还没轮询到)才随 UI 退出而取消。
   */
  function cancelTaskIfNotScanned() {
    const id = taskIdRef.current
    if (!id) return
    if (
      !lastStatusRef.current ||
      lastStatusRef.current === 'pending' ||
      lastStatusRef.current === 'waiting_scan' ||
      lastStatusRef.current === 'waiting_input'
    ) {
      void cancelScanLogin(id).catch(() => undefined)
    }
    taskIdRef.current = ''
  }

  React.useEffect(() => {
    return () => {
      stopPolling()
      releaseQr()
      stopChromePolling()
      chromeActiveRef.current = false
      // 卸载即取消:后端任务不取消会占着一个 Chromium 直到 10 分钟超时。
      // 但仅限还没扫上码的任务 —— 扫码后的绑定会话必须活到它自己终态(见 cancelTaskIfNotScanned)。
      cancelTaskIfNotScanned()
      cancelPrewarm()
    }
  }, [])

  React.useEffect(() => {
    if (open && phase === 'polling' && startTimeRef.current > 0) {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
      setCountdownSeconds(Math.max(0, TIMEOUT_SECONDS - elapsed))
    }
  }, [open, phase])

  /**
   * 已等待秒数计时器(2026-09-30,针对"用户以为卡住了")。
   *
   * 只在 starting/polling 两档跑:出码前这段时间屏幕上必须**每秒都有变化**。
   * 分辨率 0.1s 是刻意的 —— 1s 一跳在慢机器上会被看成"静止",0.1s 跳字一眼可辨,
   * 而代价只是两帧文本重渲染。
   */
  React.useEffect(() => {
    if (!open || (phase !== 'polling' && phase !== 'starting' && phase !== 'chrome-import')) return
    const from = startTimeRef.current || Date.now()
    const tick = () => setElapsedSeconds((Date.now() - from) / 1000)
    tick()
    const timer = setInterval(tick, ELAPSED_TICK_MS)
    return () => clearInterval(timer)
  }, [open, phase])

  /** 后端 stage → 进度阶梯下标;值不认识时从第一档起(不假装已完成) */
  const stageIndex = Math.max(0, LOADING_STAGES.indexOf(taskStage))
  const displayStage: LoadingStage = LOADING_STAGES[stageIndex] ?? 'booting'

  function stopPolling() {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }

  /**
   * 轮询节奏(2026-09-30):出码前 400ms、出码后 2500ms、20s 后一律 2500ms。
   * 为什么不是一路 400ms:后端等待窗口是 10 分钟,密轮询只在"用户正盯着空白框"那段
   * 有意义;码上了屏,用户去拿手机、扫码、确认,这段时间密轮询纯属空转。
   */
  function nextPollDelay(hasQr: boolean): number {
    if (hasQr) return RELAXED_POLL_INTERVAL_MS
    if (Date.now() - startTimeRef.current > FAST_POLL_WINDOW_MS) return RELAXED_POLL_INTERVAL_MS
    return FAST_POLL_INTERVAL_MS
  }

  /** 释放二维码 blob。换图/失败/卸载三条路径都必须走这里,否则每次刷新都漏一个 Blob。 */
  function releaseQr() {
    if (qrUrlRef.current) {
      URL.revokeObjectURL(qrUrlRef.current)
      qrUrlRef.current = ''
    }
    qrStampRef.current = 0
    qrFailRef.current = 0
    qrAttemptStampRef.current = 0
    setQrUrl('')
  }

  /** 拉当前这一帧二维码。用 blob 而不是 <img src=URL>:该口要带 Authorization,裸 URL 拿不到。 */
  async function showQr(id: string, stamp: number) {
    const blob = await fetchScanLoginQr(id)
    const next = URL.createObjectURL(blob)
    if (qrUrlRef.current) URL.revokeObjectURL(qrUrlRef.current)
    qrUrlRef.current = next
    qrStampRef.current = stamp
    qrFailRef.current = 0
    setQrUrl(next)
  }

  function failTask(msg: string) {
    stopPolling()
    releaseQr()
    // Chrome 导入轮询一并停摆(倒计时到点走这条路径)
    chromeActiveRef.current = false
    stopChromePolling()
    // 后端任务可能还在跑(它自己也要等到 10 分钟才收),这里必须显式取消,
    // 否则每次失败都留一个 Chromium 挂在服务器上。
    // 2026-09-30:已扫码的绑定会话除外 —— 同 cancelTaskIfNotScanned 的口径。
    cancelTaskIfNotScanned()
    cancelPrewarm()
    setTaskMessage('')
    setPhase('failed')
    setErrorMsg(msg)
    toast.error(msg)
  }

  function handleCountdownExpire() {
    failTask(t('accounts.scanLoginTimeout'))
  }

  /** 接管一枚已经在跑的任务(预热任务):跳过"再起一遍浏览器",直接开始轮询。 */
  function adoptTask(id: string, startAt?: number) {
    taskIdRef.current = id
    // 预热任务在用户点击之前就跑了一小段:起点必须用预热真正发起的那一刻,
    // 否则"已等待 N 秒"与倒计时都会把那段抹掉(少算了自己偷偷省下的时间)。
    startTimeRef.current = startAt ?? Date.now()
    setCountdownSeconds(TIMEOUT_SECONDS)
    setTaskMessage('')
    setTaskStage('booting')
    setElapsedSeconds(0)
    setPhase('polling')
    startPolling(id)
  }

  async function handleStart(platOverride?: string) {
    // platOverride:姊妹通道切换时同步调用,setState 是异步的,读 state 会拿到旧值
    const plat = platOverride ?? platform
    if (!plat) return
    const platInfo = platforms.find((p) => p.platform === plat)
    if (!platInfo) return

    // 预热命中:该平台的任务已经在跑(大概率二维码都快出来了),直接接管,不再发起新任务。
    // 判据同时看"平台一致"与"还没有别的任务在跑",避免把用户当前正在等的任务顶掉。
    const pre = prewarmRef.current
    if (!platOverride && pre && pre.platform === plat && pre.jobId && !taskIdRef.current) {
      const preStartedAt = pre.startedAt
      prewarmRef.current = null
      adoptTask(pre.jobId, preStartedAt)
      return
    }
    // 预热平台与本次选择不同(或用户改选过):取消它,别让后端空转一枚 Chromium
    cancelPrewarm()

    setPhase('starting')
    setErrorMsg('')
    setTaskMessage('')
    networkFailRef.current = 0
    try {
      const r = await startScanLogin(plat, { reuseSession, accountId })
      if (!r.success) throw apiFailureToError(r, t('accounts.scanLoginFailed'))
      const id = r.data?.task_id
      if (!id) throw new Error(t('accounts.scanLoginFailed'))
      adoptTask(id)
    } catch (e) {
      const msg = toUserFriendlyMessage(e)
      stopPolling()
      setPhase('failed')
      setErrorMsg(msg)
      toast.error(msg)
    }
  }

  /** 表单登录:按需懒启动后端任务(不预热,避免用户还没填就常驻一枚浏览器)。 */
  async function ensureFormTask(): Promise<string> {
    if (taskIdRef.current) return taskIdRef.current
    setFormError('')
    setFormNotice('')
    setTaskMessage('正在启动登录环境…')
    networkFailRef.current = 0
    setPhase('form')
    const r = await startScanLogin(platform, { reuseSession, accountId }).catch((e: unknown) => {
      throw new Error(toUserFriendlyMessage(e))
    })
    if (!r.success) throw apiFailureToError(r, t('accounts.scanLoginFailed'))
    const id = r.data?.task_id
    if (!id) throw new Error(t('accounts.scanLoginFailed'))
    taskIdRef.current = id
    startTimeRef.current = Date.now()
    lastStatusRef.current = ''
    setCountdownSeconds(TIMEOUT_SECONDS)
    startPolling(id)
    return id
  }

  /** 等后端把网易号登录 iframe 真正打开后再填表,避免页面没就绪就操作。 */
  async function waitForFormTaskReady(id: string): Promise<void> {
    const deadline = Date.now() + 30_000
    while (Date.now() < deadline) {
      if (taskIdRef.current !== id) throw new Error('登录已取消')
      const sr = await getScanLoginStatus(id)
      if (!sr.success) {
        throw apiFailureToError(sr, t('accounts.scanLoginFailed'))
      }
      const d = sr.data
      if (!d) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        continue
      }
      lastStatusRef.current = d.status
      if (d.message) setTaskMessage(d.message)
      if (d.status === 'success') return
      if (TERMINAL_STATUSES.has(d.status)) {
        throw new Error(d.message || t('accounts.scanLoginFailed'))
      }
      if (d.status === 'waiting_input' || d.stage === 'ready') return
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
    throw new Error('网易号登录页加载超时，请检查网络后重试')
  }

  async function handleFormSubmit(action: 'submit' | 'send_code') {
    if (formBusy) return
    const email = formEmail.trim()
    const phone = formPhone.trim()
    if (formMethod === 'email') {
      if (!email) return setFormError('请输入网易邮箱号')
      if (!formPassword) return setFormError('请输入邮箱密码')
    } else {
      if (!/^1[3-9]\d{9}$/.test(phone)) return setFormError('请输入正确的 11 位手机号')
      if (action === 'submit' && !formCode.trim()) return setFormError('请输入短信验证码')
    }
    setFormError('')
    setFormNotice('')
    setFormBusy(true)
    try {
      const id = await ensureFormTask()
      await waitForFormTaskReady(id)
      const payload =
        formMethod === 'email'
          ? { method: 'email' as const, action: 'submit' as const, email, password: formPassword }
          : action === 'send_code'
            ? { method: 'phone' as const, action: 'send_code' as const, phone }
            : {
                method: 'phone' as const,
                action: 'submit' as const,
                phone,
                code: formCode.trim(),
              }
      const res = await submitScanLoginForm(id, payload)
      if (!res.success) {
        throw apiFailureToError(res, '网易号登录失败')
      }
      const data = res.data
      if (data && data.ok === false) {
        throw new Error(data.error || data.message || '网易号登录失败')
      }
      if (action === 'send_code') {
        setFormNotice(data?.message || '验证码已发送，请查收手机短信')
        setCodeCooldown(60)
      } else {
        setFormNotice(data?.message || '已提交登录，正在确认登录状态…')
      }
    } catch (e) {
      setFormError(toUserFriendlyMessage(e))
    } finally {
      setFormBusy(false)
    }
  }

  /** 终态集合:后端 expired 不在 ScanLoginTask 的类型并集里,所以按字符串集合判,不做字面量比较。 */
  const TERMINAL_STATUSES = new Set(['success', 'failed', 'timeout', 'cancelled', 'expired'])

  /**
   * 自重排轮询(2026-09-30 替换 setInterval)。
   *
   * setInterval 的两个毛病在这一档都要命:① 上一轮没回来就发下一轮(网络慢时叠请求);
   * ② 节奏固定,出码前后只能取同一个值。改成"每轮结束再按当前状态决定下一次等多久",
   * 出码前 400ms、出码后 2500ms,顺带天然互斥。
   */
  function startPolling(id: string) {
    stopPolling()
    const tick = async () => {
      pollTimerRef.current = null
      if (taskIdRef.current !== id) return
      const schedule = (hasQr: boolean) => {
        if (taskIdRef.current !== id) return
        pollTimerRef.current = setTimeout(() => void tick(), nextPollDelay(hasQr))
      }
      if (
        Date.now() - startTimeRef.current > TIMEOUT_MS &&
        lastStatusRef.current !== 'scanned' &&
        lastStatusRef.current !== 'waiting_input' &&
        !isFormPlatform
      ) {
        // 2026-09-30:已扫码(进入绑定/短信阶段)的任务不受弹窗倒计时约束,
        // 短信往返+人工输码需要的时间远超扫码倒计时;此时只继续轮询,等后端终态。
        failTask(t('accounts.scanLoginTimeout'))
        return
      }
      try {
        const r = await getScanLoginStatus(id)
        if (!r.success) {
          // 拿到状态码 = 服务答过了。这一类问题多轮几次不会自己好,当场点名 ——
          // 旧实现把每一次 404 都表现成"等待扫码",即"不好使"最难归因的那一层。
          failTask(apiFailureToError(r, t('accounts.scanLoginFailed')).message)
          return
        }
        networkFailRef.current = 0
        const d = r.data
        if (!d) {
          schedule(false)
          return
        }
        // 记录最近状态:取消/倒计时路径要用它区分"还没扫上"与"绑定进行中"
        lastStatusRef.current = d.status
        // 后端进度如实转述(「正在打开 X 登录页…」),用户不用对着一个转圈猜
        if (d.message)
          setTaskMessage((prev) => {
            const next = toUserFriendlyMessage(d.message)
            return prev === next ? prev : next
          })
        // 进度阶梯:亮到哪一级完全由后端说了算(前端不编动画进度)
        // 注:先落成局部量再进 updater —— d.stage 是可选字段,闭包里的收窄不作数
        const nextStage = d.stage
        if (nextStage) setTaskStage((prev) => (prev === nextStage ? prev : nextStage))
        if (d.status === 'success') {
          stopPolling()
          releaseQr()
          taskIdRef.current = ''
          setTaskMessage('')
          setPhase('success')
          toast.success(
            `${t('accounts.scanLoginSuccess')}${d.cookies_count ? ` (${d.cookies_count})` : ''}`,
          )
          onSuccess?.()
          return
        }
        if (TERMINAL_STATUSES.has(d.status)) {
          failTask(d.message || t('accounts.scanLoginFailed'))
          return
        }
        let gotQr = Boolean(qrUrlRef.current)
        if (d.has_qr && d.qr_updated_at !== qrStampRef.current) {
          // 同一帧最多重试 MAX_RETRY_PER_FRAME 次;超过就把它记成"已尝试",按放宽节奏
          // 再试。否则这一帧取不到时每一轮都会立刻重取,等于自己给自己打满流量。
          if (qrAttemptStampRef.current !== d.qr_updated_at) {
            qrAttemptStampRef.current = d.qr_updated_at
            qrFailRef.current = 0
          }
          if (qrFailRef.current < MAX_RETRY_PER_FRAME) {
            qrFailRef.current += 1
            try {
              await showQr(id, d.qr_updated_at)
              gotQr = true
            } catch {
              /* 这一帧图没取到:下一轮还会再取,不能因此把整个任务判失败 */
            }
          }
        }
        schedule(gotQr)
      } catch {
        // 只有"根本没拿到应答"(网络层异常)才计入重试预算;连续 3 次判失败。
        networkFailRef.current += 1
        if (networkFailRef.current >= MAX_NETWORK_RETRIES) {
          failTask(t('accounts.scanLoginFailed'))
          return
        }
        schedule(Boolean(qrUrlRef.current))
      }
    }
    pollTimerRef.current = setTimeout(() => void tick(), 0)
  }

  function handleCancel() {
    stopPolling()
    releaseQr()
    if (taskIdRef.current) {
      void cancelScanLogin(taskIdRef.current).catch(() => undefined)
      taskIdRef.current = ''
    }
    cancelPrewarm()
    setTaskMessage('')
    setFormBusy(false)
    setFormNotice('')
    setPhase('idle')
  }

  /** 弹窗内一键换姊妹通道(微信码 ↔ App码):取消当前任务,立刻用另一条通道重新出码。 */
  function handleSwitchChannel() {
    const sister = SISTER_CHANNEL[platform]
    if (!sister) return
    handleCancel()
    setPlatform(sister)
    void handleStart(sister)
  }

  // 2026-09-30:登录成功 2s 后自动关闭(用户要求)——"已自动保存"提示可见即走,不挡后续
  // 操作。清理动作与下方成功态「关闭」按钮逐字一致;failed 态保持手动关闭(用户要读错误)。
  React.useEffect(() => {
    if (phase !== 'success') return
    const timer = setTimeout(() => {
      setPhase('idle')
      setErrorMsg('')
      taskIdRef.current = ''
      onOpenChange(false)
    }, 2000)
    return () => clearTimeout(timer)
  }, [phase, onOpenChange])

  // 选择面数据派生:隐藏微信网页码;常用 8 个进 pill 网格,其余收进「更多平台」下拉
  const visiblePlatforms = platforms.filter((p) => !HIDDEN_PLATFORM_KEYS.has(p.platform))
  const commonPlatforms = COMMON_PLATFORM_KEYS.map((k) =>
    visiblePlatforms.find((p) => p.platform === k),
  ).filter((p): p is ScanLoginPlatform => Boolean(p))
  const restPlatforms = visiblePlatforms.filter((p) => !COMMON_PLATFORM_KEYS.includes(p.platform))
  const restPlatformSet = new Set(restPlatforms.map((p) => p.platform))

  const platformName = platforms.find((p) => p.platform === platform)?.name ?? platform
  const isBusy = phase === 'starting'

  const {
    chromeLaunching,
    handleChromeImport,
    cancelChromeImport,
    stopChromePolling,
    chromeActiveRef,
    handleImportCookies,
  } = useScanLoginImports({
    platform,
    t,
    toast,
    startTimeRef,
    setElapsedSeconds,
    setCountdownSeconds,
    setPhase,
    setErrorMsg,
    failTask,
    onSuccess,
    cookiesInput,
    importing,
    setImporting,
    setImportError,
  })

  const formLoginPanel = (
    <div className="space-y-3 rounded-xl border border-line-container bg-muted/20 p-3">
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={formMethod === 'email' ? 'default' : 'outline'}
          onClick={() => setFormMethod('email')}
          disabled={formBusy}
        >
          邮箱密码登录
        </Button>
        <Button
          type="button"
          variant={formMethod === 'phone' ? 'default' : 'outline'}
          onClick={() => setFormMethod('phone')}
          disabled={formBusy}
        >
          手机验证码登录
        </Button>
      </div>
      <p className="text-label text-muted-foreground">
        网易号不支持扫码或微信登录，请使用邮箱密码或手机验证码。
      </p>
      {formMethod === 'email' ? (
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-label">网易邮箱号</Label>
            <Input
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="name@163.com"
              autoComplete="username"
              disabled={formBusy}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-label">邮箱密码</Label>
            <Input
              type="password"
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              placeholder="请输入网易邮箱密码"
              autoComplete="current-password"
              disabled={formBusy}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="space-y-1">
            <Label className="text-label">手机号</Label>
            <Input
              value={formPhone}
              onChange={(e) => setFormPhone(e.target.value)}
              placeholder="请输入 11 位手机号"
              inputMode="tel"
              autoComplete="tel"
              disabled={formBusy}
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <Label className="text-label">短信验证码</Label>
              <Input
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="请输入验证码"
                inputMode="numeric"
                autoComplete="one-time-code"
                disabled={formBusy}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleFormSubmit('send_code')}
              disabled={formBusy || codeCooldown > 0}
            >
              {codeCooldown > 0 ? `${codeCooldown}s 后重发` : '获取验证码'}
            </Button>
          </div>
        </div>
      )}
      {formError && <p className="text-label text-destructive">{formError}</p>}
      {formNotice && <p className="text-label text-emerald-600">{formNotice}</p>}
      {phase === 'form' && taskMessage && (
        <p className="text-label text-muted-foreground">{taskMessage}</p>
      )}
      <Button
        className="w-full"
        type="button"
        onClick={() => void handleFormSubmit('submit')}
        disabled={formBusy}
      >
        {formBusy && <Loading iconOnly size="md" className="h-4 w-4" />}
        {formBusy ? '正在登录…' : formMethod === 'email' ? '登录网易号' : '提交验证码登录'}
      </Button>
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-[640px]:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            {isFormPlatform ? '登录网易号' : t('accounts.scanLoginTitle')}
          </DialogTitle>
          <DialogDescription>
            {isFormPlatform
              ? '网易号不支持扫码或微信登录，请在程序内使用邮箱密码或手机验证码登录。'
              : t('accounts.scanLoginDescription')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {phase === 'idle' && (
            <>
              <div className="space-y-2">
                <label className="text-body font-medium">{t('accounts.platform')}</label>
                {/* 2026-09-30 重设计:常用平台 pill 网格直选(2 列,大点击区),其余收进下拉 */}
                {commonPlatforms.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {commonPlatforms.map((p) => {
                      const active = platform === p.platform
                      return (
                        <Button size="auto"
                          variant="bare"
                          key={p.platform}
                          type="button"
                          onClick={() => setPlatform(p.platform)}
                          disabled={isBusy}
                          aria-pressed={active}
                          className={`flex items-center justify-center gap-2 rounded-md border border-line-container px-3 py-2.5 text-body font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                            active
                              ? 'border-line-selected bg-primary/10 text-primary'
                              : 'border-line-container bg-background text-foreground hover:border-line-container-strong hover:bg-muted'
                          }`}
                        >
                          <PlatformIcon
                            platform={p.platform}
                            platformName={p.name}
                            size={20}
                            className="bg-transparent"
                          />
                          <span className="truncate">{platformDisplayName(p.name)}</span>
                        </Button>
                      )
                    })}
                  </div>
                )}
                {restPlatforms.length > 0 && (
                  <Select
                    value={restPlatformSet.has(platform) ? platform : ''}
                    onValueChange={setPlatform}
                    disabled={isBusy}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t('accounts.morePlatforms')} />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {restPlatforms.map((p) => (
                        <SelectItem key={p.platform} value={p.platform}>
                          <span className="flex items-center gap-2">
                            <PlatformIcon
                              platform={p.platform}
                              platformName={p.name}
                              size={16}
                              className="bg-transparent"
                            />
                            <span>{platformDisplayName(p.name)}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {isFormPlatform ? (
                formLoginPanel
              ) : (
                <>
                  <Button
                    variant="outline"
                    type="button"
                    onClick={toggleReuseSession}
                    disabled={isBusy}
                    className="flex w-full items-center justify-between rounded-md border border-line-container px-3 py-2 text-label text-muted-foreground transition-colors hover:bg-accent/40"
                  >
                    <span>{t('accounts.scanLoginReuseLabel')}</span>
                    <span className={reuseSession ? 'font-medium text-foreground' : ''}>
                      {reuseSession
                        ? t('accounts.scanLoginReuseOn')
                        : t('accounts.scanLoginReuseOff')}
                    </span>
                  </Button>
                  <Button
                    onClick={() => void handleStart()}
                    disabled={!platform || isBusy}
                    className="w-full"
                  >
                    {isBusy && <Loading iconOnly size="md" className="h-4 w-4" />}
                    <QrCode className="h-4 w-4" />
                    {isBusy ? t('accounts.preparingQr') : t('accounts.startScanLogin')}
                  </Button>
                  <p className="text-center text-label text-muted-foreground">
                    {t('accounts.scanWithPhoneHint')}
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-size-badge uppercase tracking-wide text-muted-foreground">
                      {t('accounts.orDivider')}
                    </span>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={!platform || isBusy}
                    onClick={() => {
                      // 2026-09-16:用系统默认浏览器打开(用户日常 profile,已有登录态),
                      // Chrome 136+ 禁止默认 profile 开 CDP 端口,故走"手动粘贴 Cookie"闭环。
                      const plat = platforms.find((p) => p.platform === platform)
                      if (!plat?.login_url) return
                      void openExternalUrl(plat.login_url)
                      setCookiesInput('')
                      setImportError('')
                      setPhase('manual-import')
                    }}
                  >
                    <ExternalLink className="h-4 w-4" />
                    {t('accounts.openExternalBrowser')}
                  </Button>
                  <p className="text-center text-label text-muted-foreground">
                    {t('accounts.externalBrowserHint')}
                  </p>
                  {/* 2026-09-30 新增:Chrome 导入模式 —— 后端拉起带调试端口的独立 Chrome 窗口,
                  用户在里面登录后自动经 CDP 收 cookie 入库,免去手动粘贴。 */}
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={!platform || isBusy || chromeLaunching}
                    onClick={() => void handleChromeImport()}
                  >
                    {chromeLaunching ? (
                      <Loading iconOnly size="md" className="h-4 w-4" />
                    ) : (
                      <ImportIcon className="h-4 w-4" />
                    )}
                    {chromeLaunching
                      ? t('accounts.chromeImportLaunching')
                      : t('accounts.chromeImportBtn')}
                  </Button>
                </>
              )}
            </>
          )}

          {phase === 'form' && <div className="space-y-3">{formLoginPanel}</div>}

          {phase === 'starting' && (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loading iconOnly size="md" className="h-8 w-8 text-muted-foreground" />
              <p className="text-body text-muted-foreground">
                {t('accounts.loadingStage.booting')}
              </p>
              <p className="text-label tabular-nums text-muted-foreground">
                {t('accounts.elapsedSeconds', { seconds: elapsedSeconds.toFixed(1) })}
              </p>
            </div>
          )}

          {phase === 'polling' && (
            <div className="flex flex-col items-center gap-3 rounded-lg bg-muted/30 p-3">
              {qrUrl ? (
                // 二维码由后端截取登录页后逐帧更新(qr_updated_at 变一次取一帧);
                // 用 blob 而不是裸 URL,是因为 /qr 那一口要带 Authorization。
                <QrImage
                  src={qrUrl}
                  alt={t('accounts.scanLoginQrAlt')}
                  size="3xl"
                  data-testid="qr-image"
                />
              ) : (
                /**
                 * 出码前的占位(2026-09-30 "别让用户以为卡住了"档)。
                 *
                 * 用户原话:「一点变化都没有」。所以这里三件事同时在动:
                 *   ① 与二维码**同尺寸**的骨架 + animate-pulse —— 位置、大小都不跳,码一好就地替换;
                 *   ② 五级进度阶梯:亮到哪一级 = 后端走到哪一步(值来自后端 stage 字段,
                 *      不是编出来的动画),用户看得出系统在推进而不是在转圈;
                 *   ③ 已用秒数实时跳字 + 提示语每 1.6s 换一条 —— 肉眼可辨"页面还活着"。
                 */
                <div className="flex flex-col items-center gap-3">
                  <div
                    className="relative flex h-60 w-60 animate-pulse items-center justify-center rounded-md border border-dashed border-line-container bg-background"
                    data-testid="qr-placeholder"
                  >
                    <Loading iconOnly size="md" className="h-10 w-10 text-primary" />
                    <span className="absolute bottom-3 text-label tabular-nums text-muted-foreground">
                      {t('accounts.elapsedSeconds', { seconds: elapsedSeconds.toFixed(1) })}
                    </span>
                  </div>
                  <p className="text-body font-medium text-foreground">
                    {t(`accounts.loadingStage.${displayStage}`)}
                  </p>
                  {taskMessage && taskMessage !== t(`accounts.loadingStage.${displayStage}`) && (
                    <p className="-mt-2 max-w-[16rem] text-center text-label text-muted-foreground">
                      {taskMessage}
                    </p>
                  )}
                  <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-size-caption">
                    {LOADING_STAGES.map((s, i) => {
                      const reached = i <= stageIndex
                      const current = i === stageIndex
                      return (
                        <li
                          key={s}
                          className={
                            current
                              ? 'flex items-center gap-1 font-semibold text-primary'
                              : reached
                                ? 'flex items-center gap-1 text-primary/70'
                                : 'flex items-center gap-1 text-muted-foreground/60'
                          }
                        >
                          {i > 0 && <span className="text-muted-foreground/40">·</span>}
                          {current && (
                            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-primary" />
                          )}
                          {t(`accounts.loadingStage.${s}`)}
                        </li>
                      )
                    })}
                  </ol>
                  {elapsedSeconds >= SLOW_HINT_AFTER_SECONDS && (
                    <p className="max-w-[15rem] text-center text-label text-muted-foreground">
                      {t('accounts.loadingSlowHint')}
                    </p>
                  )}
                </div>
              )}
              <div className="space-y-1 text-center">
                <p className="text-body font-medium">{t('accounts.scanLogin')}</p>
                <p className="text-label text-muted-foreground">
                  {t('accounts.scanWithPhoneHint')}
                </p>
              </div>
              <CountdownTimer
                totalSeconds={countdownSeconds}
                onExpire={handleCountdownExpire}
                variant="danger"
              />
            </div>
          )}

          {phase === 'manual-import' && (
            <div className="space-y-3">
              <p className="text-body text-muted-foreground">
                {t('accounts.importCookiesHint', { platform: platformName })}
              </p>
              <Textarea
                label={t('accounts.cookiesInputLabel')}
                value={cookiesInput}
                onChange={(e) => setCookiesInput(e.target.value)}
                placeholder={t('accounts.cookiesInputPlaceholder')}
                rows={6}
                error={importError || undefined}
              />
            </div>
          )}

          {phase === 'chrome-import' && (
            <div className="flex flex-col items-center gap-3 rounded-lg bg-muted/30 p-3">
              <ImportIcon className="h-10 w-10 text-primary" />
              <p className="max-w-[18rem] text-center text-body text-foreground">
                {t('accounts.chromeImportHint', { platform: platformName })}
              </p>
              <p className="text-label tabular-nums text-muted-foreground">
                {t('accounts.elapsedSeconds', { seconds: elapsedSeconds.toFixed(1) })}
              </p>
              <CountdownTimer
                totalSeconds={countdownSeconds}
                onExpire={handleCountdownExpire}
                variant="danger"
              />
            </div>
          )}

          {phase === 'success' && (
            <div className="flex flex-col items-center gap-2 py-4 text-emerald-600">
              <CheckCircle2 className="h-12 w-12" />
              <p className="text-body font-medium">{t('accounts.scanLoginSucceeded')}</p>
            </div>
          )}

          {phase === 'failed' && (
            <div className="flex flex-col items-center gap-2 py-4 text-destructive">
              <XCircle className="h-12 w-12" />
              <p className="text-body font-medium">{t('accounts.scanLoginFailed')}</p>
              {errorMsg && <p className="text-label text-muted-foreground">{errorMsg}</p>}
            </div>
          )}
        </div>

        <DialogFooter>
          {phase === 'idle' && (
            <Button variant="tertiary" onClick={() => onOpenChange(false)}>
              {tCommon('cancel')}
            </Button>
          )}
          {phase === 'form' && (
            <Button variant="tertiary" onClick={handleCancel}>
              {t('accounts.cancelScan')}
            </Button>
          )}
          {phase === 'polling' && (
            <>
              {SISTER_CHANNEL[platform] && (
                <Button variant="tertiary" onClick={handleSwitchChannel}>
                  <RefreshCw className="h-4 w-4" />
                  {SISTER_CHANNEL[platform] === 'toutiao_app'
                    ? t('accounts.switchToAppQr')
                    : t('accounts.switchToWechatQr')}
                </Button>
              )}
              <Button variant="tertiary" onClick={handleCancel}>
                {t('accounts.cancelScan')}
              </Button>
            </>
          )}
          {phase === 'manual-import' && (
            <>
              {/* back-label-exempt: 扫码对话框的"上一步"按钮,文字即标签,非页头返回键 until 2026-12-31 */}
              <Button
                variant="tertiary"
                onClick={() => {
                  setCookiesInput('')
                  setImportError('')
                  setPhase('idle')
                }}
              >
                {t('accounts.back')}
              </Button>
              <Button onClick={handleImportCookies} disabled={!cookiesInput.trim() || importing}>
                {importing && <Loading iconOnly size="md" className="h-4 w-4" />}
                {t('accounts.saveCookies')}
              </Button>
            </>
          )}
          {phase === 'chrome-import' && (
            <Button variant="tertiary" onClick={cancelChromeImport}>
              {t('accounts.cancelScan')}
            </Button>
          )}
          {(phase === 'success' || phase === 'failed') && (
            <Button
              onClick={() => {
                setPhase('idle')
                setErrorMsg('')
                taskIdRef.current = ''
                onOpenChange(false)
              }}
            >
              {tCommon('close')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
