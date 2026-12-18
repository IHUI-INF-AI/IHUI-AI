// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-rn token 管理(接入 SecureStore,带 AsyncStorage fallback)
 *
 * 历史背景:之前 token 用 AsyncStorage 明文持久化,iOS 越狱/Android root 后可读。
 * 2026-07-20 升级:token 改用 SecureStore(iOS Keychain / Android Keystore 系统级加密),
 * 不可用时透明降级到 AsyncStorage(开发/测试环境,无 Keychain 风险低)。
 * 2026-07-27 重构:改用 @ihui/shared/auth 的 createInMemoryTokenStore 工厂统一管理内存缓存,
 * SecureStore 持久化逻辑下放到 onSetToken/onSetRefreshToken/onClearAll 回调,
 * 消除手写 cachedToken/cachedRefreshToken 模块级状态。
 *
 * 调用方:`setToken` / `setRefreshToken` / `clearToken` / `getToken` / `getRefreshToken`。
 * `getToken` / `getRefreshToken` 返回同步缓存值(避免每次 HTTP 都 await SecureStore)。
 */
import {
  fetchApi,
  refreshAccessTokenOnce,
  setBaseUrl,
  setClientSignatureProvider,
  setDeviceFingerprintProvider,
  setUserAgent,
  TransientRefreshError,
} from '@ihui/api-client'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  API_BASE_URL,
  APP_USER_AGENT,
  TOKEN_STORAGE_KEY,
  REFRESH_TOKEN_STORAGE_KEY,
} from './config'
import { mobileRnDeviceFingerprintCollector } from './device-fingerprint'
import { installRnDirectTransports } from './direct-transport'
import { deleteSecureItem, getSecureItem, setSecureItem } from './auth/secure-store'
import { classifyRefreshFailureStatus } from './auto-login-policy'
import {
  bindTokenStoreToApiClient,
  createInMemoryTokenStore,
  type TokenStore,
} from '@ihui/shared/auth'
// 2026-11-17 立:客户端签名唯一实现(与后端同一份纯 JS SHA-256,见 @ihui/shared utils/client-sign)
import { formatClientSignature } from '@ihui/shared'
// 子路径而非包根:多处测试把 '@ihui/shared/auth' 整体 mock 了,新增导出从包根取会撞 mock;
// 子路径由 vitest.config 的显式别名解析到真实源码(与 auto-login-policy 同型)。
import {
  createTokenAutoRefresh,
  shouldRefreshNow,
  type TokenAutoRefreshHandle,
} from '@ihui/shared/auth/auto-refresh'
// 与 auto-refresh 同一份解码器(2026-12-08):"access 是否仍可用"不得另写第二份 exp 解析。
import { readExp } from '@ihui/shared/utils/jwt-utils'

/**
 * 内存缓存 TokenStore(工厂创建)
 *
 * 缓存由工厂统一管理,持久化通过回调下放到 SecureStore:
 * - onSetToken/onSetRefreshToken:token 非空写 SecureStore,为空删除
 * - onClearAll:并行删除两个 key
 * SecureStore 内部带 AsyncStorage fallback(见 ./auth/secure-store),存储层级保留。
 */
const memoryStore = createInMemoryTokenStore({
  onSetToken: async (token) => {
    if (token) {
      await setSecureItem(TOKEN_STORAGE_KEY, token)
    } else {
      await deleteSecureItem(TOKEN_STORAGE_KEY)
    }
  },
  onSetRefreshToken: async (token) => {
    if (token) {
      // rejectPlaintext:refresh token 是长期凭据,SecureStore 不可用(原生平台)时
      // 宁可本会话后不持久化,也不写进 AsyncStorage 明文(见 secure-store.ts 注记)
      await setSecureItem(REFRESH_TOKEN_STORAGE_KEY, token, { rejectPlaintext: true })
    } else {
      await deleteSecureItem(REFRESH_TOKEN_STORAGE_KEY)
    }
  },
  onClearAll: async () => {
    await Promise.all([
      deleteSecureItem(TOKEN_STORAGE_KEY),
      deleteSecureItem(REFRESH_TOKEN_STORAGE_KEY),
    ])
  },
})

/**
 * 会话代次 + 凭据写入串行化:让"这轮本地会话已结束"成为唯一凭据存储自身的事实。
 *
 * 真机 VC52 实测:401 自动续期在途时,会话失效出口完成了登出;续期响应晚于 clearAll
 * 落地,把新 token 原样写回唯一存储 —— 每一步 await 都成功,logcat 全程无错,症状却是
 * "登出后凭据仍然存活、冷重启直接落回已登录分支"。在途请求与登出的相对顺序不受调用方
 * 控制,所以拒绝权必须握在存储这一侧:
 * ① 代次 —— 显式登录写入与 clearToken 都推进 sessionEpoch;续期发起时记下代次,
 *    落笔前(串行锁内)比对,晚到的响应属于已结束的那一轮,一律拒绝写入。
 * ② 串行 —— 续期写入与登出清除排同一条链,否则"锁外检查通过后、存储写完成前"被
 *    登出插队,删除仍会被后到的写入盖掉。
 * 刻意不把修法做成"logout 里再多清一遍其他位点"——那只把同一个竞态推迟到下一次写入。
 */
let sessionEpoch = 0
let writeChain: Promise<unknown> = Promise.resolve()

function serializeCredentialWrite<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeChain.then(fn, fn)
  writeChain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

/**
 * 显式登出的**持久**标记(2026-09-27 立;2026-10-20 起只由用户主动登出写入 —— 会话被动失效走 `expireSession()`,不落标记)。
 *
 * 实测到的链(不是假想):
 * - 登出清的是「凭据」:`logoutAuth()` / `AuthContext.logout()` → 共享工厂 `logout()` →
 *   `tokenStore.clearAll()` → 本文件 `clearToken()` → SecureStore 两个 key 删除
 *   (`src/lib/auth/secure-store.ts:103`)。这条链已由 `auth-single-credential-source.test.ts`
 *   第 3 例钉住(登出 → 冷启动 hydrate → token 为空)。
 * - 冷启动落回登录页之后,**当前没有任何静默重登链路**:`src/screens/LoginScreen.tsx` 只读
 *   `credentialStorage.loadLoginHistory()`(账号历史下拉),不读 `loadAutoLogin()` /
 *   `loadRemembered()` 去静默调 `form.login()`。2026-11-30 起
 *   `packages/shared/src/hooks/use-login-form.ts` 明确「口令框永不预填」,
 *   `saveRemembered(account, '')` 落盘的密码是空串 —— 静默重登在密码这一环就不成立。
 *   (旧版本这段注释描述的「两者都在就静默重新登录」在该次改动后已不存在,2026-12-15 复核更正。)
 * - 因此本文件的持久标记当前处于**空转**状态:用户显式登出后本来就不存在被重新登回的路径,
 *   标记只是把「这一轮会话已被用户主动结束」这一事实留在盘上,供 `isSessionLoggedOut()`
 *   在将来若接上静默重登时直接判。`tests/auth-cold-start-after-logout.test.ts` 末例会如实
 *   点名"标记尚未被咨询"。
 *
 * 为什么必须是**持久**标记而不是内存位:要防的正是"进程重启后"的行为,内存状态在冷启动时
 * 一定是空的(与 `sessionEpoch` 同一条局限 —— 代次只在同一进程内能否决在途写入)。
 *
 * 为什么落 AsyncStorage 而不是 secure-store(凭据那一层):
 * 1. 它不是凭据,是个布尔事实,进 Keychain 会把"凭据"语义混进非敏感状态;
 * 2. 它必须**活得比凭据久** —— 若与凭据同层同删除路径,`clearAll` 会把标记一起删掉,
 *    等于自己否决自己;
 * 3. 它要管的东西(自动登录开关 + 记住的账密)本来就在 AsyncStorage(`credential-storage.ts`),
 *    同一持久层才有同寿命,不会因为 Keychain 单独被清(换机/备份恢复)而静默失效。
 *
 * 失效方向(刻意的):写入标记排在删除凭据**之前**(同一串行链内)。两步之间进程被杀的后果是
 * "标记在、凭据可能还在"⇒ 自动登录被抑制(保守);反过来先删凭据再落标记则可能留下
 * "凭据没了、下次冷启动仍静默重登"的原缺陷。读取失败时**不**抑制(见 `readLogoutMarker`),
 * 因为那会把"存储抖动"变成"用户的自动登录悄悄没了"—— 与本仓"不得静默降级"的禁令相反。
 */
const SESSION_LOGGED_OUT_KEY = 'ihui-session-logged-out'

/** 进程内镜像:`clearToken()` 同步置位,不等 AsyncStorage;冷启动由 `initApi()` 从盘回填。 */
let sessionLoggedOut = false

/**
 * 落盘标记(值 = 结束会话时那一轮的代次,只为可诊断,判据只看存在性)。
 * 日志文案走 ASCII:本端 `src/**` 的硬编码中文按文件对基线棘轮(守门 70),
 * 注释不计、字符串计 —— 诊断行写成英文既不丢信息,也不会让本文件凭空多 6 处新增红。
 */
async function writeLogoutMarker(epoch: number): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_LOGGED_OUT_KEY, String(epoch))
  } catch (e) {
    log.warn(
      `[rn-auth] failed to persist logout marker (in-memory bit is already set, so auto-login ` +
        `stays suppressed for this process; a cold restart may lose it): ${
          e instanceof Error ? e.message : 'unknown error'
        }`,
    )
  }
}

async function eraseLogoutMarker(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSION_LOGGED_OUT_KEY)
  } catch (e) {
    log.warn(
      `[rn-auth] failed to clear logout marker (new session is active in memory, but a cold ` +
        `restart may still suppress auto-login): ${e instanceof Error ? e.message : 'unknown error'}`,
    )
  }
}

/**
 * 冷启动读标记。读不到就判"未登出"并喊出来:
 * 抑制自动登录是**改变用户可见行为**的动作,不能由一次存储抖动触发;
 * 而存储抖动同样意味着上一步的凭据删除未必成功,那属于另一格问题,不在这里顺手解决。
 */
async function readLogoutMarker(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(SESSION_LOGGED_OUT_KEY)) !== null
  } catch (e) {
    log.warn(
      `[rn-auth] failed to read logout marker, treating session as NOT logged out ` +
        `(auto-login stays enabled): ${e instanceof Error ? e.message : 'unknown error'}`,
    )
    return false
  }
}

/**
 * 会话是否被用户显式结束(登出)且此后没有新的凭据写入。
 *
 * 唯一判据出口。消费点:`LoginScreen` 挂载时的自动登录 effect ——
 * 加在 `credentialStorage.loadAutoLogin() && credentialStorage.loadRemembered()` 之前即可,
 * 本文件不代替那一屏决定"要不要静默重登"(它还得看勾选项与记住的账密)。
 */
export function isSessionLoggedOut(): boolean {
  return sessionLoggedOut
}

/**
 * 最近一次"续期被服务端明确拒绝"时带回的机器码(2026-12-08 立,李总"登录态绝不允许再自己掉")。
 *
 * 为什么要有它:被拒不是一个语义 ——
 * - `REFRESH_TOKEN_REUSED`:这条 refresh 链被**别的上下文**抢先轮转/被判泄漏而整族吊销,
 *   它证明的是"续期链断了",**不代表本机的 access token 也失效**;
 * - 其余(过期/无效/账号禁用):本机凭据确实没用了。
 * `RootNavigator` 的 401 出口凭 `wasLastRefreshReuse()` 区分:reuse + access 仍可用
 * ⇒ **保留会话**(只是这次续期失败,30 天 access 期内业务照常),不打开登录页。
 */
let lastRefreshRejectErrorCode: string | null = null

/** 最近一次续期是否因 reuse 被拒(读点:RootNavigator 401 出口)。 */
export function wasLastRefreshReuse(): boolean {
  return lastRefreshRejectErrorCode === 'REFRESH_TOKEN_REUSED'
}

/**
 * 当前 access token 是否"确实还能用"。
 *
 * 判据只看 exp 余量(与 `shouldRefreshNow` 同一份 readExp,不另写解码器);
 * 留 60 秒余量,避免"判的时候还剩 2 秒、用的时候已经过期"的边缘。
 * 不负责验签 —— 验签由服务端每次请求裁决;这里回答的是"本地还有没有通行证可撑"。
 */
export function isAccessTokenUsable(minRemainingMs = 60_000): boolean {
  const token = memoryStore.getToken()
  if (!token) return false
  const exp = readExp(token)
  if (!exp) return false
  return exp * 1000 - Date.now() > minRemainingMs
}

/**
 * 401 自动续期(2026-09-22 立,对齐 web 端 apps/web/src/lib/api.ts 同名回调):
 * access token 仅 15min 有效,此前 RN 未注入本回调 → 登录 15 分钟后全部鉴权接口失效,
 * agent-control 能力上报每 60s 刷 "Invalid or expired token" 警告。
 * 走 fetchApi 自身(/auth/refresh 属 auth 端点,401 拦截器豁免,不递归续期)。
 * 成功:轮转写入新 token + refreshToken(SecureStore 持久化),返回新 access token;
 * 失败分型(2026-10-09,判据唯一出口 = classifyRefreshFailureStatus):
 * - rejected(401/403):refreshToken 已被服务端明确否定 → 返回 null,由 api-client 失败冷却兜底;
 * - transient(网络/超时/5xx/无 status):凭据没死只是问不出答案 → 抛 TransientRefreshError,
 *   refreshAccessTokenOnce catch 住进冷却并置 wasLastRefreshTransient(401 出口据此跳过
 *   notifyUnauthorized),不会外溢给调用方,也不会把会话判死。
 * 响应落地时若本地会话已结束(代次已推进),同样返回 null,由调用方按登录过期处理。
 */
async function refreshAccessToken(): Promise<string | null> {
  const epochAtStart = sessionEpoch
  const storedRefresh = memoryStore.getRefreshToken()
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
    // 2026-12-08:记下机器码 —— `REFRESH_TOKEN_REUSED` 只说明续期链被别的上下文打断,
    // access 仍有效时 401 出口必须保留会话(见 wasLastRefreshReuse 上方注释)。
    lastRefreshRejectErrorCode = res.errorCode ?? null
    return null
  }
  // success 但缺 accessToken:契约异常,保守按失败处理(不抛,不写凭据)
  if (!res.data?.accessToken) return null
  lastRefreshRejectErrorCode = null
  const accessToken = res.data.accessToken
  const rotatedRefresh = res.data.refreshToken
  return serializeCredentialWrite(async () => {
    if (sessionEpoch !== epochAtStart) return null
    // 2026-11-07 DBG-35 收口: 原先写 access 后写 refresh —— 两写之间进程被杀时,
    // 落盘的是「新 access + 旧 refresh」,而旧 refresh 已被服务端轮换作废 ⇒ 无法续期只能重登。
    // 先写 refresh(与 miniapp-taro auth.ts 同序):中断后落盘「旧 access + 新 refresh」,
    // 旧 access 未过期前可用、新 refresh 始终可续期,轮换中断可自愈。
    if (rotatedRefresh) await memoryStore.setRefreshToken(rotatedRefresh)
    await memoryStore.setToken(accessToken)
    return accessToken
  })
}

/**
 * 会话彻底失效的出口注册在 **`RootNavigator.tsx`**,不在本文件(2026-09-27 真机定案)。
 *
 * 两条理由,都值得留在这里,因为下一个接手者第一反应就是"注册口在 initApi 里,出口也该在这":
 * 1. `Login` 屏**只在未登录分支注册**(RootNavigator 的 `token ? … : …`)。带着 token 时
 *    `navigate('Login')` 结构上是空操作 —— 出路只能是**结束本地会话**让导航树自己翻过去。
 *    (实测:VC50 出口被调用、logcat 点名了来源请求,画面纹丝不动,就是这个原因。)
 * 2. `stores/auth-store.ts` 反向 import 本模块的 `tokenStore`,在这里 import 它就是模块环
 *    (auth-store 的 `createAuthStore(...)` 在模块求值期读 tokenStore,环一旦成立就是 TDZ)。
 *
 * 本文件只负责把处理器接进 api-client 所需的凭据面;`setUnauthorizedHandler` 的调用点
 * 由守门 148(check-auth-handler-registration-parity)按**代码面**判,注释不算。
 */

/**
 * 冷启动初始化(2026-10-26 加失败兜底,审计定级 P1)。
 *
 * 病灶:`AuthProvider` 的 `initApi().then(() => { hydrateAuth(); setReady(true) })` **没有 catch**
 * (src/context/AuthContext.tsx:48),而本函数原先直连 `getSecureItem()` —— iOS Keychain 在
 * 设备恢复/系统升级后回 `errSecAuthFailed`、Android Keystore 失效、AsyncStorage 原生模块抖动,
 * 任一抛错都会让 `ready` 永远停在 false ⇒ 用户看到的不是"要重新登录",而是**卡在启动页**
 * (且是一条无人认领的 unhandled rejection)。
 *
 * 修法方向(刻意):存储读不出来 ⇒ 按「无凭据」分支继续启动,并把原因喊出来。
 * **绝不顺手清盘/清凭据** —— 读失败不等于凭据失效(§0.3、§auto-login-policy 的失效方向:
 * 判不出的一律不动会话),Keychain 只是这一轮读不出,下一次冷启动仍可能读出来。
 * 同样不在此处调用 `expireSession()` / `clearToken()`:那会把一次 I/O 故障换成"用户被登出"。
 */
export async function initApi(): Promise<void> {
  installRnDirectTransports()
  setBaseUrl(API_BASE_URL)
  setUserAgent(APP_USER_AGENT)
  // 2026-11-17 立:客户端签名(服务端据此认出"自家原生客户端",取代可伪造的 UA 判据)。
  // 密钥由**构建时**注入(EXPO_PUBLIC_*);未注入 ⇒ 不注册 provider ⇒ 不发签名头,
  // 服务端回落到既有 UA 判据,行为与未引入签名时完全一致(渐进上线,零回归风险)。
  // 提供函数每次请求现算 —— 时间戳只在服务端 ±10 分钟窗口内有效,只算一次必然过期。
  const clientSignSecret = process.env.EXPO_PUBLIC_IHUI_CLIENT_SIGN_SECRET
  if (clientSignSecret) {
    setClientSignatureProvider(() => formatClientSignature(clientSignSecret, 'ihui-app'))
  }
  // 登出标记必须先于 ready 就位:RootNavigator 要等 initApi() 落定才渲染分支,
  // 而 LoginScreen 的自动登录 effect 就在这一帧里 —— 顺序错了就等于每次都按内存默认值判。
  // `readLogoutMarker()` 自带 try/catch(读失败按"未登出"处理),不会让启动卡在这里。
  sessionLoggedOut = await readLogoutMarker()

  let stored: string | null = null
  let storedRefresh: string | null = null
  try {
    ;[stored, storedRefresh] = await Promise.all([
      getSecureItem(TOKEN_STORAGE_KEY),
      getSecureItem(REFRESH_TOKEN_STORAGE_KEY),
    ])
  } catch (e) {
    log.error(
      `[rn-auth] initApi: credential storage is unreadable, continuing startup as "no credentials" ` +
        `(tokens on disk are NOT touched — a read failure is not a credential invalidation; ` +
        `the next cold start may read fine): ${e instanceof Error ? e.message : 'unknown error'}`,
    )
    stored = null
    storedRefresh = null
  }

  try {
    // Hydrate 缓存:从 SecureStore 读取后只更新内存,不回写存储(避免循环触发)
    memoryStore.setCachedWithoutPersist({
      token: typeof stored === 'string' ? stored : null,
      refreshToken: typeof storedRefresh === 'string' ? storedRefresh : null,
    })
    bindTokenStoreToApiClient(tokenStore, { refreshAccessToken })
    setDeviceFingerprintProvider(mobileRnDeviceFingerprintCollector)
    startTokenAutoRefresh()
  } catch (e) {
    // 绑定/调度这一段同样不许把启动卡死:宁可这一轮没有主动续期(401 拦截器仍在),
    // 也不能让用户停在启动页;原因必须喊出来,不得静默降级(§0.3)。
    log.error(
      `[rn-auth] initApi: api-client binding failed, startup continues without proactive ` +
        `token refresh scheduling: ${e instanceof Error ? e.message : 'unknown error'}`,
    )
  }
}

/**
 * 端内「自己拿 token 直连」那条腿的凭据新鲜度兜带(2026-10-26 立)。
 *
 * 立项理由:access token 只有 15 分钟,而 401 自动续期住在 `@ihui/api-client` 的请求出口里
 * (`fetchApi` / `fetchRaw` / `fetchText` / `fetchAiServiceJson`)。凡绕过这些出口、把
 * `getToken()` 的快照自己塞进 header / URL 的腿(RN 的 `<Image headers>`、STT 上传、WS 建连),
 * 过期后就**永久坏掉且不会自愈** —— 因为没有任何一层知道这次 401 是谁发的。
 *
 * 判据不新写一份:
 * - "要不要现在就续期" = `@ihui/shared/auth/auto-refresh` 的 `shouldRefreshNow`(剩余 ≤ 5 分钟);
 * - "怎么续期" = `refreshAccessTokenOnce()`(api-client 全局单飞,与 401 拦截器同一个刷新源);
 * - "服务端这次否定的是不是凭据" = `classifyRefreshFailureStatus`(见 `runWithFreshToken`)。
 *
 * 失效方向:`refreshAccessTokenOnce()` 返回 null(被拒/瞬时/冷却)⇒ **照旧返回当前 token**,
 * 由请求自己拿到那个 401 并交给 `runWithFreshToken` 的"只重试一次"。本函数绝不 clearToken /
 * expireSession —— 瞬时失败不得销毁凭据(本仓 2026-10-09 / 10-20 两次收口的同一条红线)。
 */
export async function ensureFreshToken(): Promise<string | null> {
  const current = memoryStore.getToken()
  if (!current) return null
  if (!shouldRefreshNow(current)) return current
  const fresh = await refreshOnceLoudly()
  // 续期成功时 refreshAccessToken 已把新值写进同一个 memoryStore;
  // 取不到新值就退回本轮读到的 current —— 两个分支都不动存储。
  return fresh ?? memoryStore.getToken() ?? current
}

/**
 * 走 api-client 全局单飞续期一次;抛错只喊不留(单飞本体已把失败分型记在
 * `wasLastRefreshTransient`,这里不重复判定,也不做任何"失败 ⇒ 清凭据"的动作)。
 */
async function refreshOnceLoudly(): Promise<string | null> {
  try {
    return await refreshAccessTokenOnce()
  } catch (e) {
    log.warn(
      `[rn-auth] token refresh threw, proceeding with the current token (credentials untouched): ` +
        `${e instanceof Error ? e.message : 'unknown error'}`,
    )
    return null
  }
}

/**
 * 从任意抛错对象里取 HTTP 状态码(不猜、不编造:取不到就是 undefined)。
 *
 * 覆盖面:`VoiceSttHttpError.status`、各端点自定义的 `statusCode`、`ApiError` 同族字段。
 */
function httpStatusOf(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null) return undefined
  const e = err as { status?: unknown; statusCode?: unknown; code?: unknown }
  for (const v of [e.status, e.statusCode, e.code]) {
    if (typeof v === 'number' && Number.isFinite(v)) return v
  }
  return undefined
}

/** 同上,取错误里携带的业务 errorCode(`/auth/refresh` 的 REFRESH_TOKEN_STALE 判据要用)。 */
function errorCodeOf(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null) return undefined
  const e = err as { errorCode?: unknown }
  return typeof e.errorCode === 'string' ? e.errorCode : undefined
}

/**
 * 这次抛错是不是"服务端否定了发出去的凭据"(2026-10-26 立)。
 *
 * 判据单源 = `@ihui/shared/auth/auto-login-policy` 的 `classifyRefreshFailureStatus`:
 * 401/403 ⇒ rejected;其余(含取不到状态码的网络异常、5xx、`REFRESH_TOKEN_STALE`)⇒ transient。
 * 端内任何一条直连腿都不许再写第二份 401 口径(§0.6;本函数就是那一处唯一出口)。
 */
export function isCredentialRejected(err: unknown): boolean {
  return classifyRefreshFailureStatus(httpStatusOf(err), errorCodeOf(err)) === 'rejected'
}

/**
 * 跑一次「端内自持凭据直连」请求:先取新鲜凭据,服务端否定凭据时**只重试一次**。
 *
 * @param run 拿到本轮 access token(可能为 null = 未登录,由 run 自己决定怎么办)的闭包
 * @returns run 的结果;第二次仍失败 ⇒ 原样抛出,**不吞、不冒充成功**
 *
 * "算不算服务端否定凭据" = `classifyRefreshFailureStatus(status, errorCode) === 'rejected'`
 * (唯一出口在 `@ihui/shared/auth/auto-login-policy`:401/403 ⇒ rejected,其余含"取不到状态码"
 * 与 `REFRESH_TOKEN_STALE` ⇒ transient)。取不到状态码 ⇒ transient ⇒ **不消耗**这一次重试,
 * 网络抖动不该被当成凭据问题去刷 `/auth/refresh`。
 */
export async function runWithFreshToken<T>(run: (token: string | null) => Promise<T>): Promise<T> {
  const token = await ensureFreshToken()
  try {
    return await run(token)
  } catch (err) {
    if (!isCredentialRejected(err)) {
      // 网络抖动 / 5xx / 取不到状态码:不是凭据问题 ⇒ 一次都不重试,更不去刷 /auth/refresh
      throw err
    }
    // 服务端否定的是刚发出去的那份 access token ⇒ 无条件续期一次、再发一次
    // (与 api-client 401 拦截器同一动作:单飞 + 失败冷却已经把成本封住了,不会连打)。
    // 总共两发,第二发仍失败就原样抛给调用方 —— 不许静默成功,也不许第三发。
    const fresh = await refreshOnceLoudly()
    return await run(fresh ?? memoryStore.getToken())
  }
}

/**
 * 主动续期(2026-10-26)。
 *
 * 此前 RN 只有 401 兜底:空闲超过 15 分钟后的第一条请求必先失败一次;而流式与 ai-service
 * 通道连 401 兜底都走不到(聊天/能力上报直接报"登录过期")。周期检查把"到点续期"
 * 从"等请求撞 401"改成"自己按时换",后台挂起错过的那一拍由下一次检查自然补上。
 * 刷新实现复用 api-client 的全局单飞(与 401 拦截器共享 in-flight),不新增第二个刷新源。
 */
let autoRefresh: TokenAutoRefreshHandle | null = null

function startTokenAutoRefresh(): void {
  if (autoRefresh) return
  autoRefresh = createTokenAutoRefresh({
    getToken,
    refresh: () => refreshAccessTokenOnce(),
    isSessionLoggedOut,
  })
  autoRefresh.start()
}

export function getToken(): string | null {
  return memoryStore.getToken()
}

export function getRefreshToken(): string | null {
  return memoryStore.getRefreshToken()
}

/**
 * 显式写入凭据 = 新一轮会话开始:推进代次,让上一轮在途的续期响应作废,
 * 再串行落盘(与 refreshAccessToken 的写入同一条链,不与登出清除交叉)。
 *
 * 登出标记与代次同点翻转:写入非空 access token ⇒ 会话重新开始 ⇒ 标记清除
 * (手动登录 / 第三方 OAuth 回跳 / 运营商一键登录全部经这条路,所以"记住登录"不被误伤);
 * 写入 null 等价于结束会话 ⇒ 与 `clearToken()` 同处置。
 * 注意 `refreshAccessToken()` 走 `memoryStore.setToken`,不经本函数 —— 续期不是"新会话",
 * 而登出之后的续期在代次守卫上就已经写不进来,不需要在这里再翻一次标记。
 */
export async function setToken(token: string | null): Promise<void> {
  sessionEpoch += 1
  sessionLoggedOut = token === null
  await serializeCredentialWrite(async () => {
    if (token === null) await writeLogoutMarker(sessionEpoch)
    else await eraseLogoutMarker()
    await memoryStore.setToken(token)
  })
}

export async function setRefreshToken(token: string | null): Promise<void> {
  sessionEpoch += 1
  // 只在新凭据到达时清标记;置 null 不在此列 —— 共享工厂的 setAuth 会先写 access token
  // 再写 refreshToken(可为 null),把"refreshToken 为空"读成"会话结束"会误清登录态。
  if (token) sessionLoggedOut = false
  await serializeCredentialWrite(async () => {
    if (token) await eraseLogoutMarker()
    await memoryStore.setRefreshToken(token)
  })
}

/**
 * 结束本地会话:代次**同步**推进(此刻起任何在途续期都不再有权写回),
 * 登出标记同样**同步**置位(内存先生效),再串行落盘 —— 排队在它之前的写入先完成,
 * 删除始终落在最后。
 */
export async function clearToken(): Promise<void> {
  sessionEpoch += 1
  sessionLoggedOut = true
  await serializeCredentialWrite(async () => {
    // 标记先于凭据删除落盘(失效方向见 SESSION_LOGGED_OUT_KEY 上方注释)
    await writeLogoutMarker(sessionEpoch)
    await memoryStore.clearAll()
  })
}

/**
 * 会话被动失效(refresh 被服务端明确拒绝)的统一出口:清凭据,但**不落**登出标记。
 *
 * 与 `clearToken()` 的唯一区别就是那一行标记:
 * - `clearToken()` / `logoutAuth()` / `AuthContext.logout()` = 用户显式登出 ⇒ 落标记,
 *   冷启动不得自动登回去;
 * - 本函数 = 服务端把会话判死(401/403)⇒ 只清凭据,用户勾过的「记住密码 + 自动登录」
 *   必须还能在下一次冷启动把会话重新建立起来。若也落标记,表现就是"每次冷启动都要
 *   手点登录"(2026-10-20 收口)。
 *
 * 不触碰本地 `sessionLoggedOut`:若此前显式登出留下的标记仍在,那份抑制继续有效。
 */
export async function expireSession(): Promise<void> {
  sessionEpoch += 1
  await serializeCredentialWrite(async () => {
    await memoryStore.clearAll()
  })
}

/**
 * TokenStore 契约接入(类型层验证,零运行时改动)
 *
 * 编译时验证本端 token 管理实现符合 @ihui/shared/auth TokenStore 接口,
 * 为后续跨端统一调用提供类型安全网。各调用方仍可直接用具体函数,
 * 此对象供后续重构或新代码通过 TokenStore 接口调用使用。
 *
 * 注意:clearToken 同时清除 token + refreshToken,映射到 TokenStore.clearAll。
 */
export const tokenStore: TokenStore = {
  getToken,
  getRefreshToken,
  setToken,
  setRefreshToken,
  clearAll: clearToken,
}

// Re-export 给 mobile-rn 端使用(从 lib/token-store.ts 迁移,避免维护两个文件)
export { bindTokenStoreToApiClient } from '@ihui/shared/auth'
export type { TokenStore, TokenStoreWithUserInfo } from '@ihui/shared/auth'
import { log } from '@ihui/ui-native'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
