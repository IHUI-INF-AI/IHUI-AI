// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'

import { useAuthStore } from '@/stores/auth'
import { useUserStore } from '@/stores/user'
import { getAuthCookie, getSessionHintCookie } from '@/lib/cookie-utils'
import { isDesktopAuthVaultEnabled } from '@/lib/api-base-url'
import { fetchApi, getLastRefreshFailure } from '@/lib/api'
import { refreshAccessTokenOnce } from '@ihui/api-client'
import type { UserProfile } from '@ihui/api-client'
import {
  canSilentlyReLogin,
  classifyRefreshFailureStatus,
  shouldExpireSession,
} from '@ihui/shared/auth/auto-login-policy'
import { hasSessionEstablished, isSessionLoggedOut } from '@/lib/session-marker'
import { beginAuthBootstrap, endAuthBootstrap } from '@/lib/auth-bootstrap-state'

interface UseAuthBootstrapReturn {
  ready: boolean
  isAuthenticated: boolean
  error: string | null
}

interface UseAuthBootstrapOptions {
  /**
   * 强制尝试一次静默刷新,忽略本地"看得见的凭据"准入(2026-10-26)。
   *
   * 用于**服务端守卫已经证明 refresh cookie 在场**的场景:`/sso/login` 的 redirect 落在
   * 受保护路径时,说明用户刚从 307 打回回来。此时 httpOnly cookie 在 JS 里看不见,而
   * `ihui-session-established` 标记可能已被上一次被动失效(`expireSession`)清掉 ——
   * 不强制就会被判成匿名、连 `/auth/refresh` 都不发,用户明明有 30 天会话却被要求重登。
   *
   * 匿名首访不传它(保持 2026-10-14 的"无凭据即不发请求、控制台零噪声")。
   */
  forceAttempt?: boolean
}

/**
 * 用 httpOnly refresh_token cookie 调 /api/auth/refresh 获取新 accessToken。
 * 成功返回 { accessToken, refreshToken },失败返回 null。
 * P2-18 修复(2026-08-06):refresh_token 已 httpOnly,前端 JS 读不到 cookie,
 * 不再从 document.cookie 读取,改为无参调用刷新接口(不带 refreshToken body),
 * 由浏览器自动附带 httpOnly cookie。
 *
 * 2026-08-14 修复:复用 api-client 导出的 refreshAccessTokenOnce 全局单例,
 * 与 401 自动续期拦截器共享同一 in-flight 请求。此前这里用独立单例,
 * React 19 StrictMode 双 mount 与 401 拦截器并发各发一次 /auth/refresh:
 * 后端 refresh token 单次轮转,后到的旧 token 401 → RFC 6749 §10.4 重用检测
 * → 吊销整个 family → 刷新后自动登录丢失。
 */
async function tryRefresh(): Promise<{ accessToken: string; refreshToken?: string } | null> {
  const accessToken = await refreshAccessTokenOnce()
  if (!accessToken) return null
  // tokenProvider(api.ts)内部 refresh 成功时已 setToken 最新 pair,
  // 这里从 store 取回最新 refreshToken(内存),避免覆盖成 null。
  return { accessToken, refreshToken: useAuthStore.getState().refreshToken ?? undefined }
}

/**
 * 是否存在可用的 refresh 凭据(2026-10-14 控制台清零整改)。
 *
 * 无任何凭据时**不发** /auth/refresh:后端对无凭据刷新回 400,
 * 浏览器会把 "Failed to load resource: 400 (Bad Request)" 打进控制台。
 * 判据(任一成立即认为"可能有会话可恢复"):
 * - 持久化 isAuthenticated 标志位(仅 UI 状态,无 token,安全;覆盖"标志位在、cookie 在"的主流回访);
 * - 可读 auth cookie(旧版本降级通道,e2e storageState 注入即走此路);
 * - 后端下发的会话提示 cookie(非 httpOnly,值恒 '1';JS 唯一看得见、且跨冷启动存活的
 *   "这台浏览器有过 30 天会话"信号,2026-10-27);
 * - 桌面 Tauri vault 里有 refreshToken(body 模式刷新)—— 覆盖 persist 解密失败时
 *   桌面自动登录不丢(D48′ 信封链路;浏览器模式与**桌面 dev 壳**恒不启用,后者 REST 已同源、
 *   凭据走第一方 httpOnly cookie,不再读写与生产壳共享的那颗键);
 * - localStorage 的 `ihui-session-established` 标记(2026-10-20 立;它会被 expireSession()
 *   清掉,所以从"唯一退路"降为兜底正向信号之一,不再是最后一道)。
 * 唯一被跳过的场景:四条全空 = 这台设备从没建立过会话 ⇒ 真匿名,不发请求、控制台零噪声。
 */
async function hasUsableRefreshCredential(): Promise<boolean> {
  if (useAuthStore.getState().isAuthenticated) return true
  if (getAuthCookie()) return true
  // 提示 cookie 排在 vault 那一支之前:vault 那支会 early-return,"cookie 还在、vault 被清"
  // 这一型(桌面 persist 解密失败的真实形态)就再也读不到提示信号。带着它发一次无 body 的
  // /auth/refresh,由浏览器/webview 自动附带第一方 cookie,是能自己接回来的。
  if (getSessionHintCookie()) return true
  // 2026-12-13 根治"刷新后变游客":桌面端一律允许发一次 refresh。
  // 此前这里要求 vault 里**解得出** token 才尝试;一旦 auth.json 因密钥/写盘时序不可读,
  // 即使浏览器里还有有效的 httpOnly refresh cookie,冷启动也会被判成匿名、连请求都不发。
  // 桌面端多发一次空 body 请求最多换来一个 400(无凭据时),但能把 cookie 会话救回来。
  if (isDesktopAuthVaultEnabled()) return true
  if (hasSessionEstablished()) return true
  return false
}

/** 瞬时失败后的自愈重试节拍(2026-11-18 立)。
 *
 *  病灶:refresh 撞上一次瞬时失败(api 重启窗口 / 网络抖动 / 5xx)后,本 hook 只
 *  `console.info` 一句就 `setReady(true)` 收束,而模块级单例 `sharedOutcome.ready` 从此为 true
 *  ⇒ 整页此生不再尝试刷新。结果是 `isAuthenticated=true` + `token=null` 的**混合态**活在
 *  store 里:UI 认为已登录,凡带 token 的接口全 401,模型选择器拿不到清单只能退回硬编码
 *  兜底(其中就写着额度已耗尽的 CF 免费模型)。用户手册:每重载一次就可能再撞一次。
 *
 *  修法:瞬时失败不封死,按固定节拍**有界**补刷(5s / 15s 两轮),成功即由 api.ts 的
 *  refreshAccessToken 内部 setToken 接回会话并翻 ready;两轮仍失败才真正躺平等人重登。
 *  节拍走模块级单例,多实例共享同一枚定时器(避免 6 处调用方各排一条重试风暴)。
 */
// 2026-12-29:补到 30s / 60s 两档 —— 蓝绿部署切流/后端重启窗口实测可达数十秒
// (17:16 切流 200s 排空),只刷 5s/15s 两轮时更新窗口内刷新会直接躺平,用户感受就是
// "一更新/部署就掉线"。四档总覆盖 ~110s,覆盖常见发布窗口又不无限敲门。
const TRANSIENT_RECOVERY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000] as const
/** 测试可覆盖的节拍(只换常量,不改逻辑):真跑 5s/15s 会让用例突破 5s 默认超时。 */
let transientRecoveryDelaysMs: readonly number[] = TRANSIENT_RECOVERY_DELAYS_MS
let transientRecoveryTimer: ReturnType<typeof setTimeout> | null = null
let transientRecoveryAttempts = 0

function scheduleTransientRecovery(generation: number): void {
  if (transientRecoveryTimer) return
  if (transientRecoveryAttempts >= transientRecoveryDelaysMs.length) return
  const delay = transientRecoveryDelaysMs[transientRecoveryAttempts]
  transientRecoveryTimer = setTimeout(() => {
    transientRecoveryTimer = null
    transientRecoveryAttempts += 1
    if (generation !== bootstrapGeneration) return
    void refreshAccessTokenOnce()
      .then((token) => {
        if (token) {
          // 成功:api.ts 的 refreshAccessToken 已 setToken,这里只需把 ready 收正
          publishOutcome({ ready: true, error: null }, generation)
          transientRecoveryAttempts = 0
          return
        }
        scheduleTransientRecovery(generation)
      })
      .catch(() => scheduleTransientRecovery(generation))
  }, delay)
}

/** 供测试重置(与 __resetAuthBootstrapSingleton 同生命周期)。 */
function resetTransientRecovery(): void {
  if (transientRecoveryTimer) clearTimeout(transientRecoveryTimer)
  transientRecoveryTimer = null
  transientRecoveryAttempts = 0
}

/**
 * 认证引导 Hook
 *
 * 应用启动时尝试用已有 token 恢复登录态并拉取用户资料，
 * 供根布局/Provider 调用以完成"静默登录"。
 *
 * 自动登录闭环(2026-07-22 完善,2026-08-06 P2-18 修订):
 *  1. 无内存 token 时,直接无参调 /api/auth/refresh(httpOnly refresh_token cookie 自动附带)
 *  2. 刷新成功 → setToken 恢复登录态
 *  3. 刷新失败(401) → 保持未登录(静默,不弹登录框)
 */
/**
 * bootstrap 的模块级单例调度(2026-11-12 修)。
 *
 * 病灶:`useAuthBootstrap()` 被 6 处组件各自调用(global-hooks-provider / MobileLoginGate /
 * sidebar-chat-history / use-workbench-conversations / use-auth-gate / admin/layout)。
 * 每次调用都是独立 useEffect ⇒ 冷启动时并发打出十几个 `/auth/refresh`:
 *   · 后端 refresh token 单次轮转,先到者 v1→v2,后到者持 v1 撞重用检测;
 *   · 宽限期(race)只吸收毫秒级并发,跨秒到达的请求仍被判 reuse → 家族吊销 → 全 401;
 *   · 叠加 /auth/refresh 的 20 次/分钟限流 → 13 次后 429。
 * 结果是真管理员冷启动被弹到 /sso/login(实测复现)。
 *
 * 修法:副作用提升到模块级,全应用只跑一次;各 hook 实例只订阅同一个 ready/error,
 * 不再各发一次网络请求。forceAttempt 仍可显式再跑一次(受保护页 307 打回的现场需要)。
 */
interface BootstrapOutcome {
  ready: boolean
  error: string | null
}
let sharedOutcome: BootstrapOutcome = { ready: false, error: null }
let inFlightBootstrap: Promise<void> | null = null
/**
 * 轮次号:每次 reset(测试隔离)或显式重跑时 +1。
 * 旧轮次即使还在飞,也不得再 publish —— 否则会把新一轮的状态写脏。
 */
let bootstrapGeneration = 0
const outcomeListeners = new Set<(o: BootstrapOutcome) => void>()

function publishOutcome(next: BootstrapOutcome, generation: number): void {
  if (generation !== bootstrapGeneration) return
  sharedOutcome = next
  for (const fn of outcomeListeners) fn(next)
}

/** 供测试与登出后重置单例状态(不导出到公共 API 面之外的使用者请勿调用)。 */
export function __resetAuthBootstrapSingleton(): void {
  bootstrapGeneration += 1
  sharedOutcome = { ready: false, error: null }
  inFlightBootstrap = null
  // 监听器也要清:上一个用例卸载时若未走完 cleanup,残留监听会把旧结果写进新用例的 state
  outcomeListeners.clear()
  // 自愈定时器同生命周期:跨用例残留会把旧一轮的重试打进新用例(2026-11-18)
  resetTransientRecovery()
}

export function useAuthBootstrap(options?: UseAuthBootstrapOptions): UseAuthBootstrapReturn {
  const forceAttempt = options?.forceAttempt === true
  const token = useAuthStore((s) => s.token)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const setUser = useAuthStore((s) => s.setUser)
  const setToken = useAuthStore((s) => s.setToken)
  const expireSession = useAuthStore((s) => s.expireSession)
  const logout = useAuthStore((s) => s.logout)
  const fetchProfile = useUserStore((s) => s.fetchProfile)

  // ready/error 一律来自模块级单例,组件实例不再各持一份、各跑一次。
  const [outcome, setOutcome] = React.useState<BootstrapOutcome>(sharedOutcome)

  React.useEffect(() => {
    outcomeListeners.add(setOutcome)
    // 挂载时若单例已落定,直接同步真值,避免慢实例读到过期快照
    if (sharedOutcome.ready || sharedOutcome.error) setOutcome(sharedOutcome)
    return () => {
      outcomeListeners.delete(setOutcome)
    }
  }, [])

  const ready = outcome.ready
  const error = outcome.error

  React.useEffect(() => {
    // 单例已跑过或正在跑:不再发第二次 refresh。forceAttempt 例外。
    if (!forceAttempt && (sharedOutcome.ready || inFlightBootstrap)) return
    let cancelled = false
    const myGeneration = bootstrapGeneration
    const setReady = (v: boolean) => publishOutcome({ ...sharedOutcome, ready: v }, myGeneration)
    const setError = (v: string | null) =>
      publishOutcome({ ...sharedOutcome, error: v }, myGeneration)
    async function bootstrap() {
      // 先等持久化快照落定，再做 /auth/refresh：否则异步 hydrate 会在刷新成功之后
      // 把刚写入的 token/auth 覆盖成盘上的旧快照（桌面端 dev 实测）。
      const persistApi = (
        useAuthStore as unknown as { persist?: { rehydrate?: () => Promise<void> } }
      ).persist
      if (persistApi?.rehydrate) {
        try {
          await persistApi.rehydrate()
        } catch {
          // 快照读不到就按空态继续；刷新链路仍可从 httpOnly cookie 建立会话
        }
      }
      // 用户主动登出后,冷启动**不得**再用 httpOnly refresh cookie 静默登回。
      // 判据住在 @ihui/shared/auth/auto-login-policy(登出标记优先),这里只注入 web 的落盘实现;
      // 标记由 stores/auth.ts 的 logout() 写入,由下一次真正的登录写入凭据清除。
      // 会话被动失效(refresh 被拒)不写标记,所以它不会走到这一支 —— 账密自动登录仍可接管。
      // 没有这一道:刷新页面后内存 refreshToken 为空 ⇒ logout 拿不到 rt ⇒ 不调 /auth/logout ⇒
      // 服务端 cookie 仍有效 ⇒ 下面的 tryRefresh() 成功,用户"退出去了又自己回来"。
      if (!canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut })) {
        // 与"会话已结束"同处置:清掉持久化的幽灵 isAuthenticated 标志位后停在未登录态。
        // 这一支是**用户已显式登出**的收尾(不是被动失效),所以仍走显式登出那条出口:
        // 它会重写标记(幂等),并在拿得到 refreshToken 时顺手吊销服务端会话。
        logout()
        setReady(true)
        return
      }
      // P2-18 修复(2026-08-06):auth_token 已 httpOnly,前端 JS 读不到 cookie,
      // 不再从 document.cookie 恢复 token。改为无内存 token 时直接静默刷新
      // (POST /api/auth/refresh 不带 refreshToken body,靠 httpOnly cookie 自动附带)。
      let storedToken = token

      // 无内存 accessToken:尝试静默刷新恢复登录态(自动登录闭环)
      if (!storedToken) {
        // 2026-08-26 修复:先尝试从 cookie 直接恢复(非 httpOnly 场景)。
        // 生产/真实浏览器 auth_token 为 httpOnly(JS 读不到)→ getAuthCookie() 返回 null
        // → 走下方 refresh(行为不变,注释 P2-18 语义保持)。
        // e2e/测试 storage 注入的是非 httpOnly cookie(Playwright storageState)→ 可直接恢复,
        // 避免 bootstrap 每次页面加载消费单次轮转的 refresh_token —— 多 worker 共享同一
        // storage 文件时,一个 context 消费后其余全部 401 → logout → "请先登录" 全量失败
        // (2026-08-26 e2e 全量 244 失败中 ~80 个 aria-hidden/登录框的根因链)。
        const cookieToken = getAuthCookie()
        if (cookieToken) {
          storedToken = cookieToken
          setToken(cookieToken, useAuthStore.getState().refreshToken)
        } else if (forceAttempt || (await hasUsableRefreshCredential())) {
          // 仅当存在可用 refresh 凭据时才发 /auth/refresh:用 httpOnly refresh cookie
          // (或桌面 vault body 模式)静默续期恢复会话。
          // 否则冷启动未登录态(无任何 refresh 凭据)白白 POST /auth/refresh → 后端回 400 →
          // 浏览器打印 "Failed to load resource: 400 (Bad Request)" 控制台噪声
          // (2026-10-14 控制台清零整改:无凭据即不发此请求)。
          // forceAttempt 是唯一例外:受保护页 307 打回的现场由服务端守卫证明过 refresh cookie
          // 在场,而本地标记可能已被 expireSession 清掉(2026-10-26)。
          const refreshed = await tryRefresh()
          if (cancelled) return
          if (refreshed) {
            storedToken = refreshed.accessToken
            setToken(refreshed.accessToken, refreshed.refreshToken ?? null)
          } else {
            // 刷新失败(2026-10-09 分型修复:不再把一切失败都当凭据失效):
            // - rejected(401/403,服务端明确否定凭据):清理幽灵登录态(2026-08-07 修复)——
            //   persist 仅存 isAuthenticated 标志位,httpOnly cookie 失效后标志位残留 →
            //   前端误判已登录渲染任务列表 → 请求无凭据 401 → "加载失败",必须 expireSession() 清掉;
            //   **不落持久登出标记**(2026-10-20):会话被动失效若也落标记,用户的 30 天
            //   自动登录会被永久压制 —— 表现为"每次冷启动都要手点登录"。
            // - transient(网络错误/超时/5xx,api 重启窗口):凭据没有被否定,绝不能 expireSession()
            //   —— 那会清掉仍可用的凭据,用户被迫反复手动登录
            //   (2026-10-09 根治「自动登录总被清掉」)。保持现状收束,下一次冷启动自然重试;
            //   即便此处留着 isAuthenticated 残留位,api 恢复后首个 401 会走拦截器静默续期接回。
            if (shouldExpireSession(getLastRefreshFailure())) {
              expireSession()
            } else {
              console.info(
                '[web-auth] silent refresh hit transient failure (network/5xx), ' +
                  'keeping session state; auto-login marker NOT written',
              )
              // 2026-11-18 立:不再"记一句就躺平"—— 排一轮有界自愈,避免整页停在
              // isAuthenticated=true / token=null 的混合态(详见 scheduleTransientRecovery 头注)
              scheduleTransientRecovery(myGeneration)
            }
            setReady(true)
            return
          }
        } else {
          // 完全无会话(首次冷启动 / 已登出未记住):不发 /auth/refresh,直接收束未登录态,
          // 避免无凭据的刷新请求污染控制台(2026-10-14 控制台清零整改)。
          setReady(true)
          return
        }
      } else {
        // 内存已有 token(本会话登录过):补 setToken 保持状态一致。
        // P2-18:原实现传 null 会清掉内存 refreshToken,而 httpOnly 后无法再从 cookie 恢复,
        // 将导致页面刷新后自动续期(startAutoRefresh)与登出吊销失效,故改为保留。
        setToken(storedToken, useAuthStore.getState().refreshToken)
      }

      // 2026-10-15 加速门收敛:到此 storedToken 已确立(内存/cookie/刷新任一成功),
      // 登录态已经确定 → 立即翻 ready,让鉴权页面(如签到助手)马上渲染、跳过
      // /auth/me + fetchProfile 的串行等待(走隧道时常 1-2s)。用户资料为补充信息,
      // 后台继续拉取即可,不必阻塞「是否登录」的判定(否则墙会挂满整个确认窗口,
      // 已登录用户误以为被踢出 → 投诉「已登录还显示请先登录 / 授权慢」)。
      setReady(true)

      try {
        const res = await fetchApi<{
          user: {
            id: string
            nickname: string
            avatar?: string
            phone?: string
            roleId?: number
            username?: string
            status?: number
          }
        }>('/auth/me')
        if (cancelled) return
        if (cancelled) return
        if (res.success) {
          const u = res.data.user
          // 保留 roleId(后端 publicUser 已返回),admin layout 守卫需用它判断权限
          setUser({
            id: u.id,
            nickname: u.nickname,
            avatar: u.avatar,
            phone: u.phone,
            roleId: u.roleId,
            username: u.username,
            status: u.status,
          })
          // 用户资料直接取 /auth/me 的结果；fetchProfile 在部分分包里可能尚未挂上
          // （user store 的异步 rehydrate 会丢运行期注入的方法），不能让引导链依赖它。
          useUserStore.setState({ profile: u as unknown as UserProfile, loading: false })
          if (typeof fetchProfile === 'function') await fetchProfile()
        } else {
          // token 失效:尝试 refreshToken 自动续期(自动登录闭环)
          const refreshed = await tryRefresh()
          if (cancelled) return
          if (refreshed) {
            setToken(refreshed.accessToken, refreshed.refreshToken ?? null)
            const retry = await fetchApi<{
              user: {
                id: string
                nickname: string
                avatar?: string
                phone?: string
                roleId?: number
                username?: string
                status?: number
              }
            }>('/auth/me')
            if (!cancelled && retry.success) {
              const u = retry.data.user
              setUser({
                id: u.id,
                nickname: u.nickname,
                avatar: u.avatar,
                phone: u.phone,
                roleId: u.roleId,
                username: u.username,
                status: u.status,
              })
              await fetchProfile()
            } else if (!cancelled) {
              // retry(/auth/me)失败 ≠ refresh 失败:分型看 **retry** 的状态码 ——
              // 401 = 新凭据也被拒(会话真死,结束本地会话、不落登出标记);网络/5xx = 瞬时。
              // 顺带堵住原漏洞:`!cancelled && success` 的 else 会把「已卸载」也当失败
              // 走 expireSession()(StrictMode/布局切换卸载时误杀自动登录)。
              const retryFailure = classifyRefreshFailureStatus(
                retry.status,
                retry.success ? undefined : retry.errorCode,
              )
              if (shouldExpireSession(retryFailure)) {
                expireSession()
              } else {
                console.info(
                  '[web-auth] /auth/me retry failed transiently after refresh, ' +
                    'keeping session state; auto-login marker NOT written',
                )
              }
            }
          } else if (!cancelled) {
            // refresh 失败:仅当服务端明确拒绝凭据(401/403)才 expireSession() 结束本地会话;
            // 瞬时失败(api 重启/网络抖动)保持现状,下一次冷启动自然重试(2026-10-09 根治)。
            if (shouldExpireSession(getLastRefreshFailure())) {
              expireSession()
            } else {
              console.info(
                '[web-auth] silent refresh hit transient failure (network/5xx), ' +
                  'keeping session state; auto-login marker NOT written',
              )
              // 同上:forceAttempt 这条腿撞瞬时失败同样排一轮有界自愈(2026-11-18)
              scheduleTransientRecovery(myGeneration)
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(toFriendlyOr(err, '引导失败'))
        }
      } finally {
        if (!cancelled) setReady(true)
      }
    }
    // 关键:把这一轮执行登记为全局 in-flight,其余实例看到它就直接跳过,
    // 从根上消除"6 个组件各发一次 /auth/refresh"的并发轮转冲突。
    // 用 token 对象标记"这一轮",避免 finally 里引用尚未赋值的 run
    const runMarker = {}
    inFlightBootstrap = runMarker as unknown as Promise<void>
    beginAuthBootstrap()
    void (async () => {
      try {
        await bootstrap()
      } finally {
        endAuthBootstrap()
        if (inFlightBootstrap === (runMarker as unknown as Promise<void>)) {
          inFlightBootstrap = null
        }
        // 2026-11-28 修复:本轮是**模块级单例**,它的收口不能随某个组件实例卸载一起消失。
        // 现场:AISidePanel 的首个实例先起 bootstrap,组件随后重挂;cleanup 把 cancelled 置真,
        // 旧轮在 `/auth/refresh` 成功后的 `if (cancelled) return` 直接退出,而新实例看到
        // `inFlightBootstrap` 仍在场又跳过 ⇒ sharedOutcome 永远 ready=false,全站登录门卡死
        // (实测 refresh 200、无 `/auth/me`、ready 连续 8s 为 false)。故 finally 无条件发布
        // ready:卸载只该停止组件级副作用,不该停止全局引导的完成信号。
        // cancelled 仍保留在 `/auth/me` 分支:卸载后不得再 expireSession/写用户态(见 D 组回归锁)。
        setReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [forceAttempt])

  return { ready, isAuthenticated, error }
}

/**
 * 测试入口:冷启动"要不要试一次 /auth/refresh"的准入判据。
 * 浏览器侧凭据全 httpOnly,这条判据曾把有 cookie 的老用户判成匿名(2026-10-20 修),
 * 必须有独立用例钉住 —— 只测 hook 的失败分型测不到它。
 */
export const __test__ = {
  hasUsableRefreshCredential,
  /** 换自愈节拍(测试用),返回旧值以便用例收尾复原。 */
  setTransientRecoveryDelays(delays: readonly number[]): readonly number[] {
    const previous = transientRecoveryDelaysMs
    transientRecoveryDelaysMs = delays
    return previous
  },
  resetTransientRecovery,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠