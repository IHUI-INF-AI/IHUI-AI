// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  setTokenProvider,
  setBaseUrl,
  setAiServiceBase,
  setStreamBaseUrl,
  setDeviceFingerprintProvider,
  setUnauthorizedHandler,
  fetchApi as fetchApiShared,
  TransientRefreshError,
  RefreshRateLimitedError,
} from '@ihui/api-client'
import type { ApiResult } from '@ihui/types'
import { useAuthStore } from '@/stores/auth'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { getAuthCookie, getSessionHintCookie } from '@/lib/cookie-utils'
import { isAuthBootstrapInFlight } from '@/lib/auth-bootstrap-state'
import {
  getDesktopRefreshToken,
  getDesktopRecoveryCredential,
  setDesktopRefreshToken,
} from '@/lib/desktop-token-vault'
import { withRefreshLock } from '@/lib/refresh-lock'
import {
  resolveApiBaseUrl,
  resolveStreamApiBaseUrl,
  resolveAiServiceBaseUrlForEngineMode,
} from '@/lib/api-base-url'
// 2026-11-15:引擎模式订阅走子路径直引,禁止从 @ihui/shared 桶导入 ——
// 桶会连带 re-export ./hooks 与 ./notifications(useState/useEffect 模块),
// 被 Server Component(ai-news/page.tsx → api.ts)拉入时会触发
// "importing a module that depends on useState into a React Server Component" 构建错误。
import { subscribeGlobalEngineMode } from '@ihui/shared/stores/engine-mode-store'
import { webDeviceFingerprintCollector } from '@/hooks/use-device-fingerprint'
import {
  canSilentlyReLogin,
  classifyRefreshFailureStatus,
  type RefreshFailureKind,
} from '@ihui/shared/auth/auto-login-policy'
import { isSessionLoggedOut } from '@/lib/session-marker'

/**
 * /auth/refresh 的显式超时(2026-10-12 立,根治"生产 PG 退化时 web 端干等 18s+")。
 *
 * 为什么是 10s:
 * - refresh 是轻量端点,正常响应 <1s;默认 30s 对"服务已退化"反应过慢,
 *   401 续期链路上的每个业务请求都要陪等满 30s(实测生产 PG 退化时 18s+ 无响应)。
 * - 10s 足够区分"瞬时不可用"与"长时间挂起",又不至于把一次正常的慢刷新误杀。
 * - 超时 ⇒ fetchApi 返回**无 status** 的失败 ⇒ classifyRefreshFailureStatus 判
 *   'transient' ⇒ bootstrap 不落持久登出标记,不误杀 30 天自动登录
 *   (见 api.ts 内 lastRefreshFailure 分型与 TransientRefreshError 出口)。
 */
const AUTH_REFRESH_TIMEOUT_MS = 10_000

// 2026-07-25 修复 CSRF:内存 token 为 null 时从 auth_token cookie 兜底读取。
// P2-18 修复(2026-08-06):auth_token 已 httpOnly,前端 JS 读不到 cookie,
// 该兜底自然失效——请求凭内存 token 发 Bearer;内存无 token 时由浏览器自动附带
// httpOnly cookie(api-client transport 默认 credentials: 'include')兜底认证。

/**
 * 最近一次静默刷新失败的性质(2026-10-09 根治「自动登录总被清掉」)。
 *
 * `refreshAccessTokenOnce`(api-client)只回传 `string | null`,丢失了「为什么失败」——
 * 而 bootstrap 恰恰需要它来决定这次失败**要不要升级成持久登出标记**:
 * - `rejected`(401/403):凭据被服务端明确否定 → 结束本地会话(expireSession,不落标记);
 * - `transient`(网络错误/超时/5xx,api 重启窗口最常见):凭据没死,只是问不出答案 →
 *   绝不能落标记,否则 api 重启一次就把 30 天 refresh cookie 永久废掉,用户被迫重登。
 *
 * 成功刷新置回 `null`。读写必须跨 chunk 共享:写它(刷新实现)与读它(bootstrap 冷启动)
 * 在 Turbopack 分包下可能落在两份 `api.ts` 里 —— 若各持一份,刷新被 401 拒绝后 bootstrap
 * 读到 null 会当成瞬时失败保留 `isAuthenticated=true` 的幽灵态,下一次 401 再触发刷新,
 * 正是「登录态还在但页面永远未登录」的混合态来源。与 `stores/auth` 的 store 单例同法,
 * 浏览器 realm 内挂在 globalThis 上(SSR 每进程各建一份,行为不变)。
 */
const refreshFailureGlobal = globalThis as typeof globalThis & {
  __IHUI_WEB_LAST_REFRESH_FAILURE__?: { kind: RefreshFailureKind | null }
}
const refreshFailureState: { kind: RefreshFailureKind | null } =
  typeof window !== 'undefined'
    ? (refreshFailureGlobal.__IHUI_WEB_LAST_REFRESH_FAILURE__ ??= { kind: null })
    : { kind: null }

/** 读取最近一次静默刷新失败的性质;成功过/从未失败返回 null。 */
export function getLastRefreshFailure(): RefreshFailureKind | null {
  return refreshFailureState.kind
}

// 2026-12-30:401 驱动的续期也要遵守设置页「自动续期」开关；关闭后只保留冷启动恢复
// 与手动刷新，不让业务接口 401 继续把会话悄悄续下去。挂在既有 setTokenProvider 上，
// 不新增导出符号（批量测试对 @ihui/api-client 的最小替身无需补新键）。
const isUnauthorizedRefreshAllowed = (): boolean => {
  if (typeof window === 'undefined') return true
  try {
    const raw = window.localStorage.getItem('ihui-login-prefs')
    if (!raw) return true
    return JSON.parse(raw).autoRenew !== false
  } catch {
    return true
  }
}

setTokenProvider({
  getToken: () => useAuthStore.getState().token ?? getAuthCookie(),
  isUnauthorizedRefreshAllowed,
  // 2026-08-06 401 自动续期:access token 过期(15min)时,api-client 收到 401 会调用
  // 此回调,用 httpOnly refresh_token cookie(30 天)静默换取新 access token。
  // 走 fetchApi 自身(经 isAuthEndpoint 判断 /auth/refresh 不递归续期)。
  // 刷新失败(401,refresh token 也失效)→ 返回 null → 调用方按登录过期处理。
  // 2026-09-02 桌面端 SaaS 化:跨站(tauri.localhost → aizhs.top)请求不带 SameSite=Lax
  // cookie,改从 Tauri store(auth.json)读 refreshToken 走 body 模式(后端 /auth/refresh
  // bodyToken 优先于 cookieToken);轮转写入由 stores/auth.ts setToken 统一落 vault。
  refreshAccessToken: () =>
    // 跨上下文单飞:同一浏览器的多个页签 / 桌面端多个窗口共用一份刷新凭据,
    // 各自 page 内的 in-flight 去重管不到对方。锁内串行化后,后到者读到的是先到者
    // 刚写回的新凭据 ⇒ 正常轮转,不再重放旧 token(见 lib/refresh-lock.ts)。
    withRefreshLock(async () => {
      // 会话已被用户结束 ⇒ 不再静默续期(与 RN lib/token.ts 的"本地会话已结束则返回 null"同形)。
      // 不拦这一道:登出后任何一次 401 都可能借服务端那份仍有效的 httpOnly cookie 把用户登回去。
      // 判据住在 @ihui/shared/auth/auto-login-policy;清除点在登录写入凭据时(stores/auth.ts setToken)。
      if (!canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut })) return null
      let storedRefresh = await getDesktopRefreshToken() // 浏览器返回 null → cookie 模式不变
      // 2026-10-09:失败分型在此落账。fetchApi 网络错误/超时返回无 status 的
      // { success:false }(见 api-client client.ts fetchOnce→normalizeErrorToResult),
      // 5xx 带 status —— 二者都是瞬时不可用,只有 401/403 才是凭据被明确拒绝。
      // 分型供 bootstrap(use-auth-bootstrap)决定要不要 expireSession() 结束本地会话。
      let res = await fetchApiShared<{
        accessToken: string
        refreshToken?: string | null
      }>('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify(storedRefresh ? { refreshToken: storedRefresh } : {}),
        // 2026-10-12:显式 10s 超时(见文件顶部 AUTH_REFRESH_TIMEOUT_MS 注释)——
        // 不再吃 fetchApi 默认 30s:PG 退化时整条 401 续期链路会陪等满 30s。
        timeoutMs: AUTH_REFRESH_TIMEOUT_MS,
      })
      // 2026-12-13 根治"刷新后变游客":
      // 桌面 vault 是**多窗口共享**的一颗键,别的窗口可能已经轮转并把新 token 写回;
      // 本窗口拿到的 storedRefresh 可能是上一代,body 模式会 401。此时同源 httpOnly
      // cookie 往往已被浏览器更新为最新一代,必须再用**无 body** 的 cookie 模式补一次,
      // 不能因为 body 被拒就把整条会话判死、更不能再清掉别人刚写回的 vault。
      if (!res.success && storedRefresh && (res.status === 401 || res.status === 403)) {
        const cookieRes = await fetchApiShared<{
          accessToken: string
          refreshToken?: string | null
        }>('/auth/refresh', {
          method: 'POST',
          body: '{}',
          timeoutMs: AUTH_REFRESH_TIMEOUT_MS,
        })
        if (cookieRes.success && cookieRes.data?.accessToken) {
          res = cookieRes
          storedRefresh = null
        }
      }
      // 2026-12-29 晚:正常走 Cookie 模式时,Cookie 可能已被服务端判死(清数据半途/旧
      // Cookie 残留/整族被吊销),而会话提示 Cookie 或本地标记仍在 ⇒ 首次 401/403 不能
      // 直接判死 —— 显式取回跨重装恢复凭据再试一次 body 刷新;只有恢复凭据也被明确
      // 拒绝才清除它,死 Cookie 不能把仍然有效的恢复凭据一起带走。
      if (!res.success && !storedRefresh && (res.status === 401 || res.status === 403)) {
        const recovery = await getDesktopRecoveryCredential()
        if (recovery) {
          const recoveryRes = await fetchApiShared<{
            accessToken: string
            refreshToken?: string | null
          }>('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken: recovery }),
            timeoutMs: AUTH_REFRESH_TIMEOUT_MS,
          })
          if (recoveryRes.success && recoveryRes.data?.accessToken) {
            res = recoveryRes
            storedRefresh = recovery
          } else {
            res = recoveryRes
            const recoveryKind = classifyRefreshFailureStatus(
              recoveryRes.status,
              recoveryRes.success ? undefined : recoveryRes.errorCode,
            )
            if (recoveryKind === 'rejected') {
              const current = await getDesktopRecoveryCredential()
              if (current === recovery) await setDesktopRefreshToken(null)
            }
          }
        }
      }
      if (res.success && res.data?.accessToken) {
        // 更新内存 token;新 refreshToken 由 setToken 入队写回 vault(桌面)或仅内存(浏览器 cookie 轮转)
        refreshFailureState.kind = null
        useAuthStore.getState().setToken(res.data.accessToken, res.data.refreshToken ?? null)
        // 2026-12-13 根治:必须**等新 refreshToken 真正落盘**再释放 refresh 锁。
        // setToken 内部的写盘是 fire-and-forget;若在这里直接 return,另一个窗口拿到锁时
        // 读到的还是旧 token → 服务端判重放 → 吊销 family → 用户刷新后变游客。
        if (res.data.refreshToken) await setDesktopRefreshToken(res.data.refreshToken)
        return res.data.accessToken
      }
      // 刷新失败:先按唯一判据出口落账(bootstrap 的 getLastRefreshFailure 依赖"先记录"这个顺序)。
      // 2026-10-26:带上 errorCode —— 陈旧副本(REFRESH_TOKEN_STALE)虽回 401,但服务端未否定凭据,
      // 必须按瞬时失败处理,否则一次多窗口竞态就清 vault / 结束会话。
      refreshFailureState.kind = classifyRefreshFailureStatus(
        res.status,
        res.success ? undefined : res.errorCode,
      )
      // 2026-10-09 分型:瞬时失败(网络/超时/5xx/无 status)抛 TransientRefreshError ——
      // refreshAccessTokenOnce 会 catch 住(进冷却 + 置 wasLastRefreshTransient,401 出口
      // 据此跳过 notifyUnauthorized),不外溢给调用方;同时**不能**清桌面 vault:凭据没被
      // 服务端否定,清了下次冷启动就真的无 token 可刷 —— 正是"自动登录总被清掉"的一条腿。
      // 429 单独成类:限流窗口 1 分钟,必须退避而不能按 5s 冷却反复敲门(实测自锁)。
      if (refreshFailureState.kind === 'rate-limited') throw new RefreshRateLimitedError()
      if (refreshFailureState.kind === 'transient') throw new TransientRefreshError()
      // rejected(401/403) = 本次拿到的 refreshToken 已失效:清空桌面 vault,避免每次启动重复失败空转。
      // 只清**本窗口实际用过的那一份**(CAS):桌面端多窗口共用 auth.json,另一窗口/页签可能
      // 已轮转并把新 token 写回同一份 vault —— 盲清会抹掉别人刚写的新凭据,表现为"自动登录
      // 时好时坏"。与 api-client 写回的 compare-and-set 同形:值变了就不是我的,不动。
      if (storedRefresh) {
        const current = await getDesktopRefreshToken()
        if (current === storedRefresh) await setDesktopRefreshToken(null)
      }
      return null
    }),
})

// A 套壳:rewrites 失效后(output: 'export'),前端直连 apps/api。
// 寻址判定已收口到 lib/api-base-url.ts(2026-09-21 根治"桌面端连不上生产后端"),
// 要点:**按窗口实际 origin 判定,而不是按"是不是 Tauri 运行时"** —— 桌面端是薄壳,
// 主窗口加载线上 https://www.aizhs.top/agents,必须走同源 /api/*;只有本地 dev(8801)/
// 本地壳(tauri.localhost / offline 兜底页)才回退本机 8802。
// 历史教训:旧逻辑 `'__TAURI_INTERNALS__' in window ? env || 'http://127.0.0.1:8802'`
// 把 Tauri 等同于"本地三端联调",线上构建的空 env(scripts/build-next-prod.ps1 刻意为空)
// 被 `||` 吞掉 → 桌面端全部请求打到用户本机 8802:无本地后端=连接被拒,有 dev 后端=
// 打到本地库,生产账号登录必失败。
// 只在客户端执行(build/SSR 时跳过,避免循环依赖导致模块导出未初始化)
function detectApiBaseUrl(): string {
  return resolveApiBaseUrl()
}

// SSE 流被 Next.js dev proxy 中断(超时/缓冲 → net::ERR_ABORTED),故 dev 直连本机绕过;
// 生产与桌面端(窗口加载远端站点)一律同源复用 baseUrl。判定收口同 lib/api-base-url.ts。
function detectStreamBaseUrl(): string {
  return resolveStreamApiBaseUrl()
}

if (typeof window !== 'undefined') {
  setBaseUrl(detectApiBaseUrl())
  setStreamBaseUrl(detectStreamBaseUrl())
  // 2026-10-12:ai-service 专用基址(根治桌面端 dev 签到页 404)——
  // Tauri 本地 dev 下 REST 共享基址是本机 8802,而签到等路由只在 ai-service(8803);
  // fetchAiServiceJson 若沿用共享基址会把 /api/checkin/* 打到 8802 → Fastify 404。
  // 其余场景注入 ''(同源,浏览器 dev 走 rewrites / 生产走 nginx 反代),行为零变化。
  setAiServiceBase(resolveAiServiceBaseUrlForEngineMode())
  // 设备维度风控:注入 web 采集器,api-client 自动把指纹塞进 x-device-fingerprint header
  setDeviceFingerprintProvider(webDeviceFingerprintCollector)

  // 阶段 3 接线第 ② 片(2026-11-15):ai-service 基址随引擎模式响应式更新。
  // 此前 setAiServiceBase 在模块加载时固化一次,用户切「本地/云端」后工具链仍走旧基址。
  // 现在订阅 engineMode 变化,每次切换重解析并注入(工具链 fetchAiServiceJson 消费它)。
  // 注:仅订阅不立即调用 —— 上一行已按当前模式初始化过,这里只补后续变化。
  subscribeGlobalEngineMode(() => {
    setAiServiceBase(resolveAiServiceBaseUrlForEngineMode())
  })
}

/**
 * 401 → 弹登录框的**唯一**决策函数(2026-09-25 将原包装层内联逻辑原样提出)。
 *
 * 提出来的原因:这个判断此前只存在于本文件的 `fetchApi` 包装层里。端内一旦改走
 * `@ihui/api-client` 的端点函数(它们直接调共享 fetchApi,不经过本包装),就静默失去
 * 反馈 —— 对那些没有 onError 分支的 mutation 来说,是"点了没反应"。共享包补了
 * `setUnauthorizedHandler` 注册口后,把同一个函数喂给它即可,不需要复制第二份判断。
 *
 * 懒触发策略(2026-07-23 用户要求"刚进页面不弹出,只有需要登录的功能点击后才弹出"):
 * - GET 请求(页面初始加载 / 查询)的 401 不弹窗,避免一进页面就被弹窗打断
 * - 非 GET 请求(POST/PUT/DELETE/PATCH,即用户主动操作如安装/评分/发消息)的 401 才弹窗
 * - 后台静默接口(如预测式编辑 `/api/llm/fim/*`,契约要求失败静默)永不弹窗
 * - 统一走 openLoginDialogOnce(2026-07-24 深度根治):自带全局去重 guard + 公开路径白名单
 */
const SILENT_UNAUTHORIZED_URL_PREFIXES = ['/api/llm/fim/'] as const

function isSilentUnauthorizedUrl(url: string | undefined): boolean {
  if (!url) return false
  let pathname = url
  try {
    pathname = new URL(url, 'http://localhost').pathname
  } catch {
    pathname = url.split('?')[0] ?? url
  }
  return SILENT_UNAUTHORIZED_URL_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function requestLoginDialogForUnauthorized(method: string, url?: string): void {
  if (typeof window === 'undefined') return
  // 仅用户主动操作(非 GET)的 401 才弹窗
  if (method === 'GET') return
  // 预测式编辑等后台静默接口失败必须静默,不能把匿名访客弹成登录墙
  if (isSilentUnauthorizedUrl(url)) return
  // 2026-08-14 修复:页面刷新后 isAuthenticated=true 但 token=null(刷新中)时,
  // 不触发弹窗。避免 bootstrap 静默刷新期间被其他并发请求的 401 打断。
  // refresh 成功 → token 恢复 → 后续请求正常;refresh 失败 → 结束会话,isAuthenticated=false,
  // 再遇到 401 才弹窗(用户确实需要登录)。
  const { isAuthenticated, token } = useAuthStore.getState()
  if (isAuthenticated && !token) return
  const currentPath = window.location.pathname + window.location.search
  openLoginDialogOnce(currentPath)
}

// 2026-09-25 接线:让"经端点函数发出"的请求也拿到与经本包装层完全相同的 401 反馈。
// 与 setTokenProvider 同档,无条件注册(SSR 下 requestLoginDialogForUnauthorized 自行早返回)。
// BUG-69(2026-11-06):三端 401 语义收敛 —— 本回调是 api-client「续期一次已失败」后的
// 唯一出口,统一为「清本地会话凭据(被动失效,不落主动登出标记)+ 引导登录」。
// 只在这条出口清会话,绝不在 fetchApi 包装层的任意 401 上清(那会误杀 30 天自动登录、
// 与 bootstrap 的分型语义冲突);RN(RootNavigator expireAuth)与小程序(auth.ts expireAuth)
// 同口径。清完再走弹窗,消除"web 只弹窗不清、RN 静默登出、小程序判死不清凭据"的分裂。
setUnauthorizedHandler((ctx) => {
  // 引导链未落定：本批 401 多来自“token 尚未写入时就发出的后台请求”，
  // 不能当作会话失效去清凭据；由 bootstrap 的 /auth/refresh 结果统一裁决。
  if (isAuthBootstrapInFlight()) {
    requestLoginDialogForUnauthorized(ctx.method, ctx.url)
    return
  }
  // 内存里已有 access token 时的 401，多半是“请求发出时还没 token”的并发早期请求，
  // 或单接口权限问题；据此清整个会话会把刚建立的登录态误杀。
  if (useAuthStore.getState().token) {
    requestLoginDialogForUnauthorized(ctx.method, ctx.url)
    return
  }
  // 2026-11-22 桌面端 dev 实测：冷启动时十几个后台 hook 先于 bootstrap 发出请求，
  // 此时内存 token 还是 null，401 若直接 expireSession() 会把刚刚 /auth/refresh
  // 建立的会话连同 user 一起清掉 —— 表现为接口全 200、界面永远“请先登录”。
  // 浏览器仍有会话提示 cookie ⇒ 引导链尚未落定，本次 401 不代表会话失效：
  // 交给 bootstrap 的刷新结果裁决，这里只按原有语义决定要不要弹登录框。
  if (!useAuthStore.getState().token && getSessionHintCookie()) {
    requestLoginDialogForUnauthorized(ctx.method, ctx.url)
    return
  }
  useAuthStore.getState().expireSession()
  requestLoginDialogForUnauthorized(ctx.method, ctx.url)
})

/**
 * Web 端 fetchApi 包装:401 未授权时自动打开登录弹窗。
 *
 * 2026-09-25 起该判断收口到 `requestLoginDialogForUnauthorized`,本包装层与共享包的
 * 401 处理器**共用同一份实现**,不产生第二套弹窗逻辑。
 * 直调路径不会"弹两次":openLoginDialogOnce 自带模块级 openGuard(跨所有触发点共享,
 * 弹窗未关闭前第二次调用直接返回 false),这正是它名字里 Once 的职责;两条路径在同一个
 * 宏任务内先后命中,后到的一次被 guard 吃掉。
 */
// 2026-09-07:options 放宽支持 timeoutMs(透传 @ihui/api-client FetchApiOptions,
// 供 /bestof 等同步阻塞、耗时可达分钟级的端点放大超时,默认 30s)。
// 2026-11-24:补齐 params 类型,避免 OAuth 回调等调用点被本地壳的窄类型挡住。
type WebFetchOptions = RequestInit & {
  timeoutMs?: number
  params?: Record<string, string | number | boolean | undefined | null>
}

// 运行时付费模型统一兜底（2026-12-22）：由 @ihui/api-client 的全局 403 拦截与
// 已注册的付费确认弹窗解析器统一处理，本层不再重复弹窗，避免拒绝后二次弹出。
export async function fetchApi<T>(
  url: string,
  options: WebFetchOptions = {},
): Promise<ApiResult<T>> {
  const result = await fetchApiShared<T>(url, options)
  if (!result.success && result.status === 401) {
    requestLoginDialogForUnauthorized((options.method ?? 'GET').toUpperCase(), url)
  }
  return result
}

/**
 * 「取数据，失败就抛」的单源壳 —— 替代此前 `apps/web` 里 **237 个文件各自手抄一份**
 * `async function api<T>() { const r = await fetchApi<T>(…); if (!r.success) throw; return r.data }`
 * (HEAD 面现读，另有 1162 处 `api<…>` 调用点)。
 *
 * 为什么必须包在**本文件**的 fetchApi 之上，而不是让页面直连 `@ihui/api-client` 那份同名实现：
 * web 的 401→登录弹窗、cookie/续期与 timeoutMs 语义都住在上面那层，页面绕过它就静默丢掉这些
 * (本文件头注已记过"绕过本包装的直调路径会静默失去续期语义"这一格)。
 * 每份本地拷贝都在页面上**自己决定 `r.data` 是什么** ⇒ 后端换响应形状时，237 个副本按各自理解
 * 漂移，而移动端"把信封当数组 ⇒ 界面静默空列表"那 15 族正是同一个病的另一端。
 */
/** 单源壳抛出的错误形状:`status` 是后端响应状态码(取不到时为 undefined),供调用方分型(如 401/409)。 */
export type ApiFailure = Error & { status?: number; errorCode?: string }

export async function apiOrThrow<T>(
  url: string,
  options: WebFetchOptions & { fallbackError?: string } = {},
): Promise<T> {
  const { fallbackError, ...init } = options
  const r = await fetchApi<T>(url, init)
  if (!r.success) {
    const err = new Error(r.error || fallbackError || '请求失败') as ApiFailure
    err.status = r.status
    err.errorCode = r.errorCode
    throw err
  }
  return r.data
}

/** 同步解包 ApiResult：失败抛错，成功返回 data（兼容宽松 result 形态）。 */
export function unwrapApiResultValue<T>(result: { success: boolean; data?: T; error?: string }): T {
  if (!result.success) throw new Error(result.error)
  return result.data as T
}

/** 接口结果解包：失败抛错，成功返回 data（@ihui/api-client 的 ApiResult 统一出口）。 */
export async function unwrapApiResult<T>(
  pending: Promise<{ success: true; data: T } | { success: false; error: string }>,
): Promise<T> {
  return unwrapApiResultValue(await pending)
}

/** 拉取接口数据；失败抛错，成功但无数据时回退到 fallback。 */
export async function fetchApiOrThrow<T>(url: string, fallback: T): Promise<T> {
  const r = await fetchApi<T>(url)
  if (!r.success) throw new Error(r.error || '加载失败')
  return r.data ?? fallback
}

/** 拉取接口数据；失败或异常时静默回退到 fallback（概览/规则等弱依赖区）。 */
export async function fetchApiOrFallback<T>(url: string, fallback: T): Promise<T> {
  try {
    const r = await fetchApi<T>(url)
    return r.success ? r.data : fallback
  } catch {
    return fallback
  }
}

export function getStreamBaseUrl(): string {
  return detectStreamBaseUrl()
}

// 2026-09-09 0-5 直接 fetch 清单化迁移:补齐共享层能力 re-export。
// - fetchAiServiceJson:ai-service 非标准响应(无 {code,data} 包装,整体 body 作 data),
//   自动带 Bearer/X-Requested-With/设备指纹 + 30s 超时(timeoutMs 可覆盖),替代各页面
//   手拼 AI_SERVICE_URL + Bearer 的本地 helper。
// - fetchRaw:二进制 Blob 下载(自动带鉴权头),替代各页面手拼 fetch 的 blob 消费。
export {
  setTokenProvider,
  setBaseUrl,
  setStreamBaseUrl,
  streamChat,
  getToken,
  getBaseUrl,
  isAbortError,
  fetchAiServiceJson,
  fetchRaw,
} from '@ihui/api-client'
export type { ApiResult, ApiResponse } from '@ihui/types'
