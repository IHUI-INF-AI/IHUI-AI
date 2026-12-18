// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 鉴权 Token 管理
 * 基于 Taro.storage 持久化 + createInMemoryTokenStore 内存缓存工厂
 */
import {
  getStorageSync,
  setStorageSync,
  removeStorageSync,
  switchTab,
  getCurrentPages,
} from '@tarojs/taro'
import { requestLogin } from '../stores/login-intent'
import {
  fetchApi,
  refreshAccessTokenOnce,
  TransientRefreshError,
  type LoginResult as SharedLoginResult,
  type AuthUser,
  type UnauthorizedContext,
} from '@ihui/api-client'
import {
  TOKEN_STORAGE_KEY as TOKEN_KEY,
  REFRESH_TOKEN_STORAGE_KEY as REFRESH_TOKEN_KEY,
  USER_INFO_STORAGE_KEY,
} from '@ihui/shared/constants'
import { createInMemoryTokenStore } from '@ihui/shared/auth'
import type { TokenStoreWithUserInfo } from '@ihui/shared/auth'
import {
  canSilentlyReLogin,
  classifyRefreshFailureStatus,
  SESSION_LOGGED_OUT_STORAGE_KEY,
} from '@ihui/shared/auth/auto-login-policy'
// 2026-10-26:子路径而非包根 —— 端内多处把 '@ihui/shared/auth' 整体 mock,
// 新增导出从包根取会撞 mock;判据/工具模块一律走各自的子路径出口。
import { createTokenAutoRefresh, type TokenAutoRefreshHandle } from '@ihui/shared/auth/auto-refresh'

// legacy underscore key (read-only for migration); new key uses hyphen via USER_INFO_STORAGE_KEY
import { ACCOUNT_SCOPED_CONTENT_KEYS } from '@/constants/storage'

const USER_INFO_KEY_LEGACY = 'ihui_user_info'

/**
 * 用户信息 — 字段复用 @ihui/api-client AuthUser(单一来源),
 * 仅本地保留 miniapp-taro 语义差异字段:
 *  - id: AuthUser 为必填 string,此处保留可选 string|number(兼容历史 storage 数据)
 *  - isVip: AuthUser 为 number,此处保留 boolean(前端布尔语义)
 *  - uuid/userName/realName: miniapp-taro 特有扩展
 */
export interface UserInfo extends Omit<AuthUser, 'id' | 'isVip'> {
  id?: string | number
  isVip?: boolean
  uuid?: string
  userName?: string
  realName?: string
  balance?: number
  realnameStatus?: string
  idCard?: string
  realnameRejectReason?: string
}

/**
 * 登录结果 — token 四字段复用 @ihui/api-client LoginResult(单一来源),
 * user 保留 miniapp-taro UserInfo(含 uuid/userName 等扩展,登录流程依赖)。
 */
export interface LoginResult extends Omit<SharedLoginResult, 'user'> {
  user: UserInfo
}

/**
 * 内存缓存 TokenStore。
 *
 * access token(短寿命)仍同步落 Taro.storage。refresh token 是长期凭据,
 * **不落盘**:微信/支付宝等小程序的 storage 是沙箱明文文件,官方没有 Keychain /
 * Keystore,也没有带访问控制的加密原语(仓内 `credential-storage.ts` 与
 * `rn-compat/native-secure.ts` 已写明)。把密钥和密文放进同一块 storage 不是保护。
 * 与 RN `setSecureItem(..., { rejectPlaintext: true })` 同一条失效方向:
 * 本进程内存里照常续期;进程结束后冷启动只能用尚未过期的 access,过期则重新登录。
 * 这里不走 native-secure 那层前缀存储——那仍是 setStorageSync,冒充不了 SecureStore。
 *
 * 注意:token-store.ts 注释明确 miniapp-taro 因同步 storage 语义不匹配,通常不走
 * bindTokenStoreToApiClient 适配器;app.tsx 仍调用 bindTokenStoreToApiClient(tokenStore)
 * 仅做类型契约验证,实际 token 注入由 createNotificationClient 的 tokenProvider 负责。
 */
let loggedRefreshMemoryOnly = false

function noteRefreshMemoryOnly(): void {
  if (loggedRefreshMemoryOnly) return
  loggedRefreshMemoryOnly = true
  console.warn(
    '[mp-auth] refresh token stays in memory only. Mini program storage is a sandbox ' +
      'plaintext file with no Keychain/Keystore; a key kept in that same store would not ' +
      'be protection. After this process ends, a cold start can use the access token until ' +
      'it expires and then must log in again.',
  )
}

/** 抹掉盘上的 refresh。失败只喊,不把「没抹掉」说成「已经安全」。 */
function eraseStoredRefreshToken(): void {
  try {
    removeStorageSync(REFRESH_TOKEN_KEY)
  } catch (e) {
    console.warn(
      `[mp-auth] failed to erase refresh token from storage (a leftover plaintext copy may remain): ${
        e instanceof Error ? e.message : 'unknown error'
      }`,
    )
  }
}

/**
 * 模块加载时的一次性迁移:存量明文读进内存,随即从盘上抹掉。
 * 读失败不删盘——读失败不等于凭据不在。非字符串残留同样抹掉,但不进内存。
 */
function readLegacyRefreshToken(): string | null {
  let raw: unknown
  try {
    raw = getStorageSync(REFRESH_TOKEN_KEY)
  } catch (e) {
    console.warn(
      `[mp-auth] failed to read stored refresh token; leaving the disk copy untouched ` +
        `(a read failure is not proof the credential is gone): ${
          e instanceof Error ? e.message : 'unknown error'
        }`,
    )
    return null
  }
  const value = typeof raw === 'string' && raw.length > 0 ? raw : null
  if (value) noteRefreshMemoryOnly()
  eraseStoredRefreshToken()
  return value
}

const tokenStoreCore = createInMemoryTokenStore({
  initial: {
    token: getStorageSync(TOKEN_KEY) || null,
    refreshToken: readLegacyRefreshToken(),
  },
  onSetToken: (token) => setStorageSync(TOKEN_KEY, token ?? ''),
  onSetRefreshToken: (token) => {
    if (token) noteRefreshMemoryOnly()
    eraseStoredRefreshToken()
  },
  onClearAll: () => {
    removeStorageSync(TOKEN_KEY)
    removeStorageSync(REFRESH_TOKEN_KEY)
    removeStorageSync(USER_INFO_STORAGE_KEY)
    removeStorageSync(USER_INFO_KEY_LEGACY)
    // 换身份必须让上一身份的内容缓存一起失效:这些本地键不含 userId,过去登出只清凭据 ⇒
    // 同一台手机上 B 登录后能在 AI 对话/生图历史里看到 A 的提问与生成结果(跨账号泄漏)。
    // 清单唯一来源 = constants/storage.ts 的 ACCOUNT_SCOPED_CONTENT_KEYS。
    for (const key of ACCOUNT_SCOPED_CONTENT_KEYS) removeStorageSync(key)
  },
})

/** 获取 Token */
export function getToken(): string {
  return tokenStoreCore.getToken() ?? ''
}

/** 设置 Token */
export function setToken(token: string): void {
  // 写入非空凭据 = 新一轮会话开始 ⇒ 登出标记作废(否则用户下次正常登录又被判成"刚登出")。
  // 判据本体在 @ihui/shared/auth/auto-login-policy,这里只是本端落盘的一侧。
  if (token) eraseLogoutMarker()
  void tokenStoreCore.setToken(token)
}

/** 获取 Refresh Token */
export function getRefreshToken(): string {
  return tokenStoreCore.getRefreshToken() ?? ''
}

/** 设置 Refresh Token */
export function setRefreshToken(token: string): void {
  void tokenStoreCore.setRefreshToken(token)
}

/** 获取用户信息 */
export function getUserInfo(): UserInfo | null {
  const newData = getStorageSync(USER_INFO_STORAGE_KEY)
  if (newData) return newData as UserInfo
  const oldData = getStorageSync(USER_INFO_KEY_LEGACY)
  if (oldData) {
    setStorageSync(USER_INFO_STORAGE_KEY, oldData)
    removeStorageSync(USER_INFO_KEY_LEGACY)
    return oldData as UserInfo
  }
  return null
}

/** 设置用户信息 */
export function setUserInfo(info: UserInfo): void {
  setStorageSync(USER_INFO_STORAGE_KEY, info)
}

/**
 * 持久「登出标记」——本端落盘侧(判据本体在 `@ihui/shared/auth/auto-login-policy`)。
 *
 * 为什么小程序必须有这一条:`app.tsx` 的 useLaunch 在 `!getToken()` 时会调
 * `trySilentMiniAppLogin()`,用 wx.login 的 code 直接换一份新凭据(不需要账密、也没有勾选位)。
 * 而登出走的 `clearAuth()` 清的正是这份凭据 —— 于是"用户点了退出登录"之后下一次冷启动
 * 必然满足静默登录条件,应用自己登回去。凭据可以清,平台 code 每次都拿得到,
 * 所以唯一的出口是把"这一轮会话已被用户结束"这件事单独记住,活得比凭据久。
 *
 * key 名与 RN / web 同值(由共享层导出,端内不得自立第二个名字)。
 * 值只是会话结束的代次,判据只看**存在性**。
 */

/**
 * 落标记(排在清凭据之前:两步之间进程被杀的后果是"标记在、静默登录被抑制",保守且正确)。
 *
 * 导出是给"不经过 clearAuth 的登出入口"用的:`pages/setting/index.tsx` 与
 * `pkg-user/user/settings.tsx` 只调后端登出接口 + 清 storage(`Taro.clearStorageSync()`),
 * 不经过本文件的 `clearAuth()` ⇒ 标记不会自动落。没有这一次显式落盘,那两条出口下冷启动
 * 仍会靠残留 refreshToken 静默续期或靠平台 code 静默登回。**不得**用它替代 clearAuth。
 */
export function markSessionLoggedOut(): void {
  try {
    setStorageSync(SESSION_LOGGED_OUT_STORAGE_KEY, String(Date.now()))
  } catch (e) {
    console.warn(
      `[mp-auth] failed to persist logout marker (a cold restart may still silently re-login): ` +
        `${e instanceof Error ? e.message : 'unknown error'}`,
    )
  }
}

/** 抹标记(登录成功写入凭据时)。 */
function eraseLogoutMarker(): void {
  try {
    removeStorageSync(SESSION_LOGGED_OUT_STORAGE_KEY)
  } catch (e) {
    console.warn(
      `[mp-auth] failed to clear logout marker (new session is active, but the next cold ` +
        `start may skip silent login): ${e instanceof Error ? e.message : 'unknown error'}`,
    )
  }
}

/**
 * 本机是否处于"已显式登出"状态(只由用户主动登出写入)。
 * 读失败时判"未登出"并喊出来:抑制静默登录是改变用户可见行为的动作,
 * 不得由一次存储抖动触发(与 RN / web 同一条失效方向)。
 */
export function isSessionLoggedOut(): boolean {
  try {
    return getStorageSync(SESSION_LOGGED_OUT_STORAGE_KEY) !== ''
  } catch (e) {
    console.warn(
      `[mp-auth] failed to read logout marker, treating session as NOT logged out ` +
        `(silent login stays enabled): ${e instanceof Error ? e.message : 'unknown error'}`,
    )
    return false
  }
}

/** 清除登录态(用户显式登出:清凭据 + 落持久登出标记,冷启动不再自动登录) */
export function clearAuth(): void {
  markSessionLoggedOut()
  void tokenStoreCore.clearAll()
}

/**
 * 会话被动失效出口:清凭据,但**不落**登出标记。
 *
 * 与 `clearAuth()` 的区别只有标记这一位 —— 401 的含义是"服务端把这个会话判死了",
 * 不是"用户主动退出"。若也落标记,小程序下一次冷启动的 `trySilentMiniAppLogin()`
 * 会被永久压住,用户每次都要手点登录(2026-10-20 收口)。
 */
export function expireAuth(): void {
  void tokenStoreCore.clearAll()
}

/** 是否已登录 */
/**
 * 主动续期(2026-10-26)。
 *
 * 此前小程序只有 401 兜底:空闲超过 15 分钟后的第一次操作必先失败一次,流式对话与
 * ai-service 接口连这层兜底都没有。周期检查(默认 60s)在剩余寿命 ≤ 5 分钟时主动换新,
 * 刷新实现复用 api-client 的全局单飞(与 401 拦截器共享 in-flight),不新增第二个刷新源。
 * 小程序切后台时定时器会被暂停,回前台后的下一次检查自然补上错过的窗口。
 */
let autoRefresh: TokenAutoRefreshHandle | null = null

export function startTokenAutoRefresh(): void {
  if (autoRefresh) return
  autoRefresh = createTokenAutoRefresh({
    getToken,
    refresh: () => refreshAccessTokenOnce(),
    isSessionLoggedOut,
  })
  autoRefresh.start()
}

export function isLoggedIn(): boolean {
  return !!getToken()
}

/**
 * 检查登录状态，未登录时按需去登录界面
 * @param redirect 是否在未登录时去登录界面(= 切到「我的」tab 并让弹窗出来),默认 true
 * @returns 是否已登录
 */
export function checkLoginStatus(redirect = false): boolean {
  const loggedIn = isLoggedIn()
  if (!loggedIn && redirect) {
    goToLogin()
  }
  return loggedIn
}

/**
 * TokenStore 契约接入(类型层验证 + UserInfo 扩展)
 *
 * 在 createInMemoryTokenStore 之上扩展 UserInfo 管理,构成 TokenStoreWithUserInfo。
 * app.tsx 调用 bindTokenStoreToApiClient(tokenStore) 做类型契约验证;实际 token
 * 注入由 createNotificationClient 的 tokenProvider 负责(因同步 storage 语义不匹配,
 * 通常不走 bindTokenStoreToApiClient,见 token-store.ts 注释)。
 *
 * 注意:
 * - clearAuth 同时清除 token + refreshToken + userInfo,映射到 clearAll
 * - getToken/getRefreshToken 返回 string(空串表空),TokenStore 要求 string | null,
 *   string 是 string | null 的子类型,协变位置赋值兼容
 */
export const tokenStore: TokenStoreWithUserInfo<UserInfo> = {
  getToken,
  getRefreshToken,
  setToken,
  setRefreshToken,
  clearAll: clearAuth,
  getUserInfo,
  setUserInfo,
}

/**
 * 登录界面的唯一宿主路由(2026-10-23 删掉登录页之后)。
 *
 * 登录页 `pages/login/login` 已删除 —— 机主定档:"小程序端怎么可能有登录页"。
 * 登录现在只剩一个宿主:「我的」tab(`pages/user/index`)上那个 `LoginPopUp`,
 * 里面是「微信一键登录」+ 收起态的「密码登录」兜底。
 * 它是 tabBar 页 ⇒ 只能用 `switchTab` 直达(不能带参数),所以"该出登录界面了"
 * 要靠 `stores/login-intent` 那张一次性条子传给那一页,由它把弹窗打开。
 *
 * 随登录页一起去掉的能力(机主看过取舍后决定):邮箱验证码登录、手机号验证码登录、
 * 以及页面上那个"没有账号?立即注册"的入口(注册页本身还在,只是不再自动跳回登录页)。
 */
const LOGIN_HOST_TAB = 'pages/user/index'

/**
 * 把用户送到"能登录的地方" —— 全端唯一出口,调用点不得再各自硬编码路由。
 *
 * 原先这条路由串被抄在 8 处(api-bridge 的 401、checkLoginStatus、onUnrecoverableUnauthorized、
 * 登出、注销完成、重置密码成功、注册页"去登录"、设置页),那本身就是漂移源:
 * 改一处漏七处。现在只剩这一处。
 *
 * 已经在「我的」这一页时**不重复切**(切 tab 会重走 onLoad,白闪一下),
 * 只补一张条子 —— 那一页订阅了条子,弹窗会即时开出。
 */
export function goToLogin(): void {
  requestLogin()
  const pages = getCurrentPages()
  const current = pages.length > 0 ? pages[pages.length - 1]?.route : undefined
  if (current === LOGIN_HOST_TAB) return
  void switchTab({ url: `/${LOGIN_HOST_TAB}` })
}

/**
 * 401 静默续期(2026-09-27 立,补齐与 RN/web 的同源能力)
 *
 * 此前 `bindTokenStoreToApiClient(tokenStore)` **没有注入 refreshAccessToken**,而
 * `refreshAccessTokenOnce()` 的第一行就是 `if (!tokenProvider.refreshAccessToken) return null`
 * ⇒ 小程序侧每一次 access token 过期都直接判死,没有第二次机会。RN 端 2026-09-22 已补同一回调
 * (注释原文:"登录 15 分钟后全部鉴权接口失效"),小程序一直缺 —— 这是 §9"任何一端改了样式/组件/
 * 主题必须同步另一端"在认证链上的同一个洞。
 *
 * 走 fetchApi 自身:`/auth/refresh` 属认证端点,401 拦截器对它豁免,不会递归续期。
 * 成功 → 轮转写回 token(+ refreshToken);失败分型(2026-10-09,判据唯一出口 =
 * classifyRefreshFailureStatus):rejected(401/403)→ 返回 null,由 api-client 的失败冷却兜底;
 * transient(网络/超时/5xx/无 status)→ 抛 TransientRefreshError,refreshAccessTokenOnce
 * catch 住进冷却并置 wasLastRefreshTransient,不会外溢,也不会把会话判死。
 */
export async function refreshAccessToken(): Promise<string | null> {
  // 会话已被用户结束 ⇒ 不再静默续期(与 RN lib/token.ts、web lib/api.ts 同一判据同一条闸)。
  // 没有这一道:pages/setting 那条登出只调后端接口、不清本地凭据,一次 401 就能把用户登回去。
  if (!canSilentlyReLogin({ sessionLoggedOut: isSessionLoggedOut })) return null
  // 游客态既无 access 也无 refresh：直接返回，避免无凭据 POST /auth/refresh 触发 400。
  // 保留“access 缺失但仍有 refresh”“只有 access、无盘上 refresh（httpOnly cookie 形态）”两条续期路径。
  if (!getToken() && !getRefreshToken()) return null
  const storedRefresh = getRefreshToken()
  const res = await fetchApi<{ accessToken: string; refreshToken?: string | null }>(
    '/auth/refresh',
    {
      method: 'POST',
      body: JSON.stringify(storedRefresh ? { refreshToken: storedRefresh } : {}),
    },
  )
  if (!res.success) {
    // 2026-10-26:陈旧副本(stale-sibling)回 401 但服务端未否定凭据 ⇒ 按瞬时失败处理
    if (classifyRefreshFailureStatus(res.status, res.errorCode) === 'transient') {
      throw new TransientRefreshError()
    }
    return null
  }
  if (res.data?.accessToken) {
    // 先换 refresh(只进内存,并抹掉盘上旧明文)再写 access。与 RN lib/token.ts 同序。
    // 小程序没有安全存储,新 refresh 不能落盘。服务端一旦轮换,旧 refresh 即废,
    // 所以先抹旧再写 access:中断不会留下「新 access + 盘上仍是已吊销的旧 refresh」。
    // 新 refresh 只活在本进程;进程没了,冷启动用 access 直到过期,然后重新登录。
    if (res.data.refreshToken) setRefreshToken(res.data.refreshToken)
    setToken(res.data.accessToken)
    return res.data.accessToken
  }
  // success 但缺 accessToken:契约异常,保守按失败处理(不抛,不写凭据)
  return null
}

/**
 * 会话彻底失效的统一出口(与 apps/mobile-rn/src/lib/token.ts 同一设计,2026-09-27)
 *
 * 三条边界与 RN 同形:
 * 1. **游客态不接管** —— 手里没有凭据时 401 的含义是"这个接口要登录",不是"你的会话死了"
 *    (这一条在端内的落地判据住在 `utils/api-bridge.ts` 的 `unwrapApi`,2026-10-23 分型);
 * 2. **不重复跳** —— 直接读当前页栈判定"是不是已经在登录界面宿主那一页",不引入需要复位的模块级布尔量;
 * 3. **清凭据(BUG-69 收口)** —— 本回调是 api-client「续期一次已失败」后的出口,
 *    与 RN(RootNavigator.expireAuth)、web(lib/api.ts expireSession)统一为
 *    「清本地会话凭据(被动失效,不落主动登出标记)+ 引导登录」;不再留"判死却不清凭据"
 *    的重放窗口。清 storage 会让在飞 UI 翻成未登录态,但换来的是跨端口径一致与凭据安全。
 *
 * 去向自 2026-10-23 起不再是"登录页"(它已删),而是唯一出口 `goToLogin()` ——
 * RN 端仍指向它自己的登录界面,两端**机制同形、目的地各按各的形态**,这是有意的。
 */
export function onUnrecoverableUnauthorized(ctx: UnauthorizedContext): void {
  // 游客态不接管(2026-12-06 补齐):手里没有凭据时 401 的含义是"这个接口要登录",
  // 不是"会话死了" —— 清凭据是空操作,跳登录宿主只会把正在看广场/资讯的游客拽走。
  // 判据与 unwrapApi 的分型同源(都在 getToken() 上读);此前注释声称这一条已落地,
  // 实际只覆盖 fetchApi 返回值解包那条路,**api-client 的全局 401 出口没判游客**
  // (游客无 token 时 isTokenStillCurrent(null) 恒真 ⇒ 每条 401 都 notify ⇒ 整站被拉回「我的」)。
  if (getToken().length === 0) return
  // 与 RN 端同批改:不再以"手里有没有 token"作准入条件(2026-09-27 真机实测)。
  // 能进到这里的前提已经是"本应用主动发了一次需要身份的请求且它 401 了"。
  if (getCurrentPages().length === 0) {
    console.warn(`[mp-auth] 会话失效但读不到当前页面栈,仍去登录界面(来源 ${ctx.method} ${ctx.url})`)
  }
  // BUG-69:会话被动失效 ⇒ 清凭据(不落主动登出标记),与 RN / web 同口径。
  expireAuth()
  goToLogin()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
