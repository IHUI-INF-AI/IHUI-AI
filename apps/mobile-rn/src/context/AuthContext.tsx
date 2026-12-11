// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { getProfile, loginByAccount, logout as apiLogout, type AuthUser } from '@ihui/api-client'
import { initApi, getRefreshToken } from '../lib/token'
import { getInitialSsoCode, subscribeSsoDeepLink, exchangeSsoCode } from '../lib/sso'
import { exchangeSsoCodeOnce } from '../lib/sso-exchange-once'
import { shouldPromptSessionExpired } from '../lib/session-expired'
import { rnAuthStore, useAuthStore, hydrateAuth } from '../stores/auth-store'
import { log } from '@ihui/ui-native'

export type { AuthUser }

export interface LoginResult {
  success: boolean
  error?: string
}

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  ready: boolean
  /**
   * 「这次会话是被判死的」而不是「从来没登录过」。
   *
   * 判据(2026-12-10 真机取证后定):启动时盘上确有凭据(access 或 refresh token),
   * 但恢复完成后仍没有登录态 ⇒ 会话失效。全新安装/主动登出(凭据已清)不算,
   * 所以游客不再被一句「登录已过期」糊脸。
   */
  sessionLost: boolean
  login: (account: string, password: string) => Promise<LoginResult>
  loginBySso: () => Promise<LoginResult>
  logout: () => Promise<void>
  /**
   * 登录成功后回跳的路由名(对齐 uniapp setStorageSync('returnUrl', ...) 机制):
   * 跳登录前由业务页 setReturnUrl 记录原页面,登录成功后消费并回跳;无则默认进 Main。
   */
  returnUrl: string | null
  setReturnUrl: (url: string | null) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * 启动门 fail-open 上限(ms)。
 *
 * 为什么需要(2026-10-27 机主「点完更新一直停在灰屏/加载页」的同类病):initApi 内部已对
 * 存储读失败兜底,但只要某个原生模块调用**永不落定**(而不是 reject),这个 Promise 就一直悬着,
 * `ready` 永远 false ⇒ RootNavigator 停在"加载中"页,用户只能杀进程。
 * 与字体门同一哲学:宁可这一轮没有主动续期,不能停在启动页。
 */
const INIT_GATE_TIMEOUT_MS = 8000

/**
 * 等「持久化的 user 落地」的上限(ms)。
 *
 * 为什么要等:auth store 的 user 走 zustand persist + AsyncStorage,恢复是**异步**的;
 * 旧的 `hydrateAuth(); setReady(true)` 只镜像了 token(同步),user 往往晚几十毫秒才回来。
 * 这段窗口里 `ready && !user` 成立,过期弹窗就在这一帧弹出去、之后再也不收回来
 * (真机 2026-12-10 取证)。等一下再放行 UI 最省事,也避免白跑一次 /api/auth/me。
 */
const USER_HYDRATION_WAIT_MS = 1000

async function waitForUserHydration(maxMs = USER_HYDRATION_WAIT_MS): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    const s = rnAuthStore.getState()
    if (s.user || s.ready) return
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // 委托 auth-store 作为单一数据源(消除平行 useState),user/token 不再本地持有
  const user = useAuthStore((s) => s.user)
  const token = useAuthStore((s) => s.token)
  // ready 保持本地:必须等 initApi() 完成且 token 已镜像后才置 true,
  // 避免 persist onRehydrateStorage 提前置 ready=true 导致 token 仍为 null 的窗口
  const [ready, setReady] = useState(false)
  // 「这份凭据被服务端明确否定(401/403)」才算会话失效:补取用户资料成功不算,网络抖动也不算。
  const [credentialsRejected, setCredentialsRejected] = useState(false)
  // 同一份 token 只补取一次用户资料,避免失败后每次渲染都重打 /api/auth/me。
  const recoveredTokenRef = useRef<string | null>(null)
  // returnUrl:跳登录前记录的原页面路由名,登录成功后回跳(对齐 uniapp returnUrl 机制)
  const [returnUrl, setReturnUrl] = useState<string | null>(null)

  /**
   * 用 sso_code 换 token 并写入 auth-store(同步镜像 tokenStore)。
   * isAlive 由启动链注入:SSO 回跳可能晚于卸载落地,写 auth 前先判活跃。
   */
  const applySsoCode = useCallback(
    (code: string, isAlive: () => boolean = () => true): Promise<boolean> =>
      exchangeSsoCodeOnce(code, exchangeSsoCode, async (data) => {
        if (!isAlive()) return
        await rnAuthStore.getState().setAuth({
          token: data.accessToken,
          refreshToken: data.refreshToken,
          user: data.user,
        })
      }),
    [],
  )

  useEffect(() => {
    let alive = true
    let unsub: (() => void) | null = null
    // 启动门 fail-open:上限一到先放 UI(凭据镜像若随后才完成,登录态会自己追上;
    // 只是这一轮可能少一次主动续期 —— 401 拦截器仍在,不会把已登录用户判成未登录)。
    const gate = setTimeout(() => {
      log.warn(`[boot] initApi 超过 ${INIT_GATE_TIMEOUT_MS}ms 未落定,先放行 UI(启动门 fail-open)`)
      if (alive) setReady(true)
    }, INIT_GATE_TIMEOUT_MS)
    initApi()
      .then(async () => {
        clearTimeout(gate)
        // 整条启动链都可能跨越卸载:dead 后不再动本地 state,也不再发起 SSO 交换。
        if (alive) {
          // 镜像 tokenStore → auth-store,统一数据源
          hydrateAuth()
          // 等持久化 user 落地再放行 UI(见 USER_HYDRATION_WAIT_MS 上方注释)
          await waitForUserHydration()
          if (alive) setReady(true)

          // 冷启动时检查 SSO deep link(若应用因 ihui://sso/callback?sso_code=xxx 唤起)
          const initialCode = await getInitialSsoCode()
          if (alive && initialCode) {
            await applySsoCode(initialCode, () => alive)
          }
        }
        // 订阅必须落地拿到 unsub:cleanup 早于赋值时它恒为 null,卸载后 deep link
        // 监听仍挂着;若此刻已 dead,拿到 unsub 后立即自行退订。
        unsub = subscribeSsoDeepLink(async (code) => {
          if (!alive) return
          await applySsoCode(code, () => alive)
        })
        if (!alive) {
          unsub()
          unsub = null
        }
      })
      .catch((e) => {
        // 兜到最后一道:initApi 自身已 catch 了它知道的失败,这里接的是"它之外的意外"。
        // 失败也不许把用户钉在启动页(§0.3:不静默降级,所以照旧喊出来)。
        clearTimeout(gate)
        log.error('[boot] initApi 意外失败,按无凭据继续启动:', e)
        if (alive) setReady(true)
      })
    return () => {
      alive = false
      clearTimeout(gate)
      if (unsub) unsub()
    }
  }, [applySsoCode])

  /**
   * 「有票没座位」自愈(2026-12-10 真机定性):`/auth/login/email` 只回 userId + 双 token,
   * 不带 user 对象,于是各登录路径 `setAuth({ user: res.data.user })` 把 user 写成 null,
   * 冷启动(以及登录后切到个人页)就成了「有凭据、没用户」—— 旧判据把这当成会话过期。
   * 正确动作是拿凭据把资料补回来,只有服务端**明确否定**这份凭据(401/403)才算失效。
   * 同一份 token 只补一次;失败(网络/5xx)保持沉默,下一次请求的 401 通道会接管。
   */
  useEffect(() => {
    if (!ready || !token || user) return
    if (recoveredTokenRef.current === token) return
    recoveredTokenRef.current = token
    let cancelled = false
    void (async () => {
      try {
        const res = await getProfile()
        if (cancelled) return
        if (res.success && res.data) {
          rnAuthStore.getState().setUser(res.data)
          setCredentialsRejected(false)
        } else if (res.status === 401 || res.status === 403) {
          setCredentialsRejected(true)
        }
      } catch {
        // 抛出型失败(网络中断、替身缺导出)与 {success:false} 同档:保持沉默。
        // 上方注释写的「失败保持沉默」此前只覆盖了返回错误码那条路,抛出这条路没人接,
        // 会变成 console 之外的 unhandled rejection(2026-12-11 全量跑暴露)。
      }
    })()
    return () => {
      cancelled = true
    }
  }, [ready, token, user])

  const login = useCallback(async (account: string, password: string): Promise<LoginResult> => {
    const res = await loginByAccount(account, password)
    if (res.success) {
      await rnAuthStore.getState().setAuth({
        token: res.data.accessToken,
        refreshToken: res.data.refreshToken,
        user: res.data.user,
      })
      return { success: true }
    }
    return { success: false, error: res.error }
  }, [])

  const loginBySso = useCallback(async (): Promise<LoginResult> => {
    const { openSsoLogin } = await import('../lib/sso')
    const opened = await openSsoLogin()
    if (!opened) {
      return { success: false, error: '用户取消授权' }
    }
    if (opened.type === 'external') {
      // Custom Tabs 不可用,已退回系统浏览器(见 lib/sso.ts)。回跳由本 Context 的
      // deep-link 监听接管,这里只回一句状态说明,不算失败。
      return { success: false, error: '已用系统浏览器打开登录页，完成后会自动返回' }
    }
    // openAuthSession 返回的 URL 含 sso_code,直接换 token
    const { extractSsoCode } = await import('../lib/sso')
    const code = extractSsoCode(opened.url)
    if (!code) {
      return { success: false, error: 'SSO 回跳未包含 code' }
    }
    const ok = await applySsoCode(code)
    return ok ? { success: true } : { success: false, error: 'SSO 换取 token 失败' }
  }, [applySsoCode])

  const logout = useCallback(async (): Promise<void> => {
    const refreshToken = getRefreshToken()
    if (refreshToken) {
      await apiLogout(refreshToken)
    }
    // auth-store.logout 清 tokenStore + 本地镜像 + user 持久化
    await rnAuthStore.getState().logout()
  }, [])

  // 依赖要齐:函数经 useCallback 稳定后,value 只在真实状态变化时换身份,
  // 避免每次渲染新对象把全部 useAuth() 消费者无谓重渲染。
  const sessionLost = shouldPromptSessionExpired({
    ready,
    hasUser: Boolean(user),
    credentialsRejected,
  })
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      ready,
      sessionLost,
      login,
      loginBySso,
      logout,
      returnUrl,
      setReturnUrl,
    }),
    [user, token, ready, sessionLost, login, loginBySso, logout, returnUrl, setReturnUrl],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
