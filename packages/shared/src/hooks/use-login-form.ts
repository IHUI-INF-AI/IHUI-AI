// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * @ihui/shared/hooks/use-login-form — 跨端共享登录表单 Hook(2026-07-29 立)
 *
 * 设计原则(与 useAuth 一致):
 * 1. 依赖注入:各端必须传入 loginApi / storage / onLoginSuccess,不内置任何平台 API
 * 2. 零新依赖:纯 useState + useCallback,不引入 zustand(兼容 extension MV3 / mobile-rn Hermes / Taro 小程序)
 * 3. 非破坏性:与各端现有登录组件平行存在,可通过接入消除重复的 useState + handleLogin 逻辑
 * 4. UI 无关:只提供状态 + 操作函数,各端 UI 自由绑定(web shadcn / RN Pressable / Taro View)
 *
 * 复用基础设施:
 * - 不重复造轮子:各端可通过 onLoginSuccess 桥接 useAuth().login 写 token + user
 * - SSO 登录:各端注入 ssoLogin 函数即可,内部复用 @ihui/shared/auth/sso-core
 *
 * 各端接入示例:
 * - web: useLoginForm({ loginApi: (a,p) => fetchApi('/api/auth/login', {...}), storage: webStorage, onLoginSuccess: (t,r,u) => { setTokenWithPrefs(t,r,autoLogin); setUser(u) } })
 * - mobile-rn: useLoginForm({ loginApi: (a,p) => authApi.login(a,p), storage: rnStorage, onLoginSuccess: (t,r,u) => auth.login(t,r,u) })
 * - miniapp-taro: useLoginForm({ loginApi: (a,p) => loginByPassword(a,p), storage: taroStorage, onLoginSuccess: (t,r,u) => setAuth(t,u,r) })
 */

import { useCallback, useState } from 'react'

/** 登录 API 返回值(各端 loginApi 注入函数的统一返回格式) */
export interface LoginApiResult {
  success: boolean
  accessToken?: string
  refreshToken?: string
  user?: LoginUser
  error?: string
}

/** 登录用户信息(精简版,各端可扩展) */
export interface LoginUser {
  id: string
  nickname: string
  avatar?: string
}

/**
 * 已记住的凭据(2026-11-30 起为「账号 only」形态)。
 *
 * `password` 字段只为兼容各端历史调用形状而保留,取值**恒为空串**:
 * 口令在换到 token 之后没有留在本地的理由(长期登录由 refresh token 续期承担)。
 * 本接口不得再被当作"回填口令"的数据源。
 */
export interface RememberedCredentials {
  account: string
  /** @deprecated 恒为 '';口令零留存,登录页不得用它预填密码框 */
  password: string
}

/**
 * 凭据持久化存储接口(各端注入实现)
 *
 * - web: 基于 localStorage(参考 apps/web/src/lib/remember-credentials.ts)
 * - mobile-rn: 基于 AsyncStorage
 * - miniapp-taro: 基于 Taro.setStorageSync
 */
export interface CredentialStorage {
  loadRemembered: () => RememberedCredentials | null
  saveRemembered: (account: string, password: string) => void
  clearRemembered: () => void
  loadAutoLogin: () => boolean
  saveAutoLogin: (enabled: boolean) => void
  clearAutoLogin: () => void
  saveLoginHistory: (account: string) => void
  /** 读取账号登录历史(最多 MAX_HISTORY=5,最新在前;2026-09-04 历史账号下拉功能) */
  loadLoginHistory: () => string[]
  /** 删除单条账号历史,返回删除后的列表(可选;供历史下拉 X 删除) */
  removeFromLoginHistory?: (account: string) => string[]
  /** 清空全部账号历史,返回空列表(可选;供历史下拉"清空全部") */
  clearLoginHistory?: () => string[]
}

export interface UseLoginFormOptions {
  /** 调用后端登录 API(各端注入,返回统一格式) */
  loginApi: (account: string, password: string) => Promise<LoginApiResult>
  /** 凭据持久化存储(各端注入) */
  storage: CredentialStorage
  /** 登录成功后写 token + user 的回调(各端注入,通常桥接 useAuth().login) */
  onLoginSuccess: (
    accessToken: string,
    refreshToken: string,
    user?: LoginUser,
  ) => void | Promise<void>
  /** SSO 登录函数(可选,各端注入;不传则 ssoLoginAction 为 no-op) */
  ssoLogin?: () => Promise<LoginApiResult>
  /** 登录成功后回调(可选,各端注入,用于关闭弹窗/路由跳转) */
  onSuccess?: () => void
  /**
   * 接口/网络失败回调(可选)。提供时,接口失败不再写进 `form.error`(本地校验错误仍走
   * `form.error`),由宿主统一送到全项目唯一的顶部错误弹窗;Web 不传则保持原行为。
   */
  onApiError?: (message: string) => void
  /** 是否启用记住密码功能(默认 true;false 时 rememberPassword/autoLogin 恒为 false) */
  enableRemember?: boolean
  /** 账号最小长度(默认 3,与 web 端 accountSchema 一致) */
  minAccountLength?: number
  /** 密码最小长度(默认 6,与 web 端 loginSchema 一致) */
  minPasswordLength?: number
}

export interface UseLoginFormReturn {
  /** 表单状态 */
  account: string
  password: string
  setAccount: (v: string) => void
  setPassword: (v: string) => void
  /** UI 状态 */
  loading: boolean
  ssoLoading: boolean
  error: string | null
  setError: (e: string | null) => void
  clearError: () => void
  /** 记住密码(仅在 enableRemember=true 时有意义) */
  rememberPassword: boolean
  setRememberPassword: (v: boolean) => void
  autoLogin: boolean
  setAutoLogin: (v: boolean) => void
  /** 初始化时加载的已记住凭据(供各端 UI 回填表单) */
  remembered: RememberedCredentials | null
  /** 账号登录历史(最多 5 个,最新在前;登录成功后自动刷新;2026-09-04 历史账号下拉) */
  loginHistory: string[]
  /** 操作函数 */
  login: () => Promise<void>
  ssoLoginAction: () => Promise<void>
  /** 是否禁用按钮(loading 或 ssoLoading) */
  disabled: boolean
}

/**
 * 跨端共享登录表单 Hook
 *
 * @example
 * ```ts
 * // web 端接入示例
 * const form = useLoginForm({
 *   loginApi: async (account, password) => {
 *     const result = await fetchApi<LoginData>('/api/auth/login', {
 *       method: 'POST',
 *       body: JSON.stringify({ account, password }),
 *     })
 *     return {
 *       success: result.success && !!result.data?.accessToken,
 *       accessToken: result.data?.accessToken,
 *       refreshToken: result.data?.refreshToken,
 *       user: result.data?.user,
 *       error: result.error,
 *     }
 *   },
 *   storage: webCredentialStorage,
 *   onLoginSuccess: (token, refreshToken, user) => {
 *     setTokenWithPrefs(token, refreshToken, autoLogin)
 *     if (user) setUser(user)
 *   },
 *   onSuccess: () => onSuccess?.(),
 * })
 * ```
 */
export function useLoginForm(options: UseLoginFormOptions): UseLoginFormReturn {
  const {
    loginApi,
    storage,
    onLoginSuccess,
    ssoLogin,
    onSuccess,
    onApiError,
    enableRemember = true,
    minAccountLength = 3,
    minPasswordLength = 6,
  } = options

  // 初始化时加载已记住凭据 —— **只用于回填账号**。`remembered.password` 恒为 ''
  // (口令零留存,见 RememberedCredentials 注释),password 初值固定为空串,
  // 不再从存储里取任何口令。
  const [remembered] = useState<RememberedCredentials | null>(() =>
    enableRemember ? storage.loadRemembered() : null,
  )
  // 账号登录历史(登录成功后 refresh;供历史账号下拉)
  const [loginHistory, setLoginHistory] = useState<string[]>(() =>
    enableRemember ? storage.loadLoginHistory() : [],
  )

  const [account, setAccount] = useState<string>(remembered?.account ?? '')
  // 2026-11-30:口令框**永不预填**。历史实现把 `remembered.password` 灌进来,等价于
  // 让"本机任何打开登录页的人点一下就能进";自动续登改由 token store 承担
  // (冷启动静默刷新),需要口令时必须是用户本人这一次的输入。
  const [password, setPassword] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [ssoLoading, setSsoLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [rememberPassword, setRememberPasswordState] = useState<boolean>(!!remembered)
  const [autoLogin, setAutoLoginState] = useState<boolean>(
    enableRemember && !!remembered && storage.loadAutoLogin(),
  )

  const clearError = useCallback(() => setError(null), [])

  const setRememberPassword = useCallback((v: boolean) => {
    setRememberPasswordState(v)
    if (!v) {
      setAutoLoginState(false)
    }
  }, [])

  const setAutoLogin = useCallback(
    (v: boolean) => {
      if (v && !rememberPassword) {
        setRememberPasswordState(true)
      }
      setAutoLoginState(v)
    },
    [rememberPassword],
  )

  const login = useCallback(async () => {
    setError(null)

    // 本地校验(与 web 端 loginSchema 一致:account >= 3, password >= 6)
    if (account.length < minAccountLength) {
      setError('auth.invalidAccount')
      return
    }
    if (password.length < minPasswordLength) {
      setError('auth.invalidPassword')
      return
    }

    setLoading(true)
    try {
      const result = await loginApi(account, password)
      if (!result.success || !result.accessToken) {
        const message = result.error ?? 'auth.loginFailed'
        if (onApiError) onApiError(message)
        else setError(message)
        return
      }

      // 保存/清除凭据 + 账号历史 + 自动登录标志(仅在启用记住密码时)
      if (enableRemember) {
        if (rememberPassword) {
          // 只交账号:口令入参恒为 ''(结构上不再有"把口令交给存储"这条路径)。
          // 各端实现同样会丢弃第二个参数,这里显式传空让"零留存"在契约层可见。
          storage.saveRemembered(account, '')
        } else {
          storage.clearRemembered()
          if (autoLogin) {
            setAutoLoginState(false)
            storage.clearAutoLogin()
          }
        }
        storage.saveAutoLogin(autoLogin && rememberPassword)
        storage.saveLoginHistory(account)
        // 刷新历史账号列表(供下拉展示最新记录)
        setLoginHistory(storage.loadLoginHistory())
      }

      // 写 token + user(各端注入的回调)
      await onLoginSuccess(result.accessToken, result.refreshToken ?? '', result.user)

      onSuccess?.()
    } catch {
      if (onApiError) onApiError('auth.loginFailed')
      else setError('auth.loginFailed')
    } finally {
      setLoading(false)
    }
  }, [
    account,
    password,
    loginApi,
    storage,
    onLoginSuccess,
    onSuccess,
    onApiError,
    enableRemember,
    rememberPassword,
    autoLogin,
    minAccountLength,
    minPasswordLength,
  ])

  const ssoLoginAction = useCallback(async () => {
    if (!ssoLogin) return
    setError(null)
    setSsoLoading(true)
    try {
      const result = await ssoLogin()
      if (!result.success || !result.accessToken) {
        const message = result.error ?? 'auth.ssoFailed'
        if (onApiError) onApiError(message)
        else setError(message)
        return
      }
      await onLoginSuccess(result.accessToken, result.refreshToken ?? '', result.user)
      onSuccess?.()
    } catch {
      if (onApiError) onApiError('auth.ssoFailed')
      else setError('auth.ssoFailed')
    } finally {
      setSsoLoading(false)
    }
  }, [ssoLogin, onLoginSuccess, onSuccess, onApiError])

  return {
    account,
    password,
    setAccount,
    setPassword,
    loading,
    ssoLoading,
    error,
    setError,
    clearError,
    rememberPassword,
    setRememberPassword,
    autoLogin,
    setAutoLogin,
    remembered,
    loginHistory,
    login,
    ssoLoginAction,
    disabled: loading || ssoLoading,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
