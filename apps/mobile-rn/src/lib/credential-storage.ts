// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * mobile-rn 凭据持久化存储(实现 @ihui/shared/hooks CredentialStorage 接口)
 *
 * 存储分层(2026-11-30 零口令留存):
 * - `ihui-remember-credentials`(AsyncStorage):**只放账号**。
 * - `ihui-remember-password`(SecureStore / Keychain / Keystore):**已废弃**。
 *   存量条目在 hydrate 时删除,此后不再写入 —— 口令在换到 token 之后没有留在本地的理由。
 * - `ihui-auto-login`:'1' | '0' —— 布尔事实(用户是否选择"保持登录"),不是凭据,
 *   留在 AsyncStorage(理由与登出标记同一条:见 `src/lib/token.ts`)。
 * - `ihui-login-history`:string[](最多 5 个,不含密码)
 *
 * 为什么连 Keychain 里那一份也不再留(2026-11-30 收口):
 * expo-secure-store 保证的是"系统级加密落盘",**不要求用户在场**(没有生物识别 ACL),
 * 应用沙箱内的代码、可调试构建的备份都可能把它读出。而它换来的唯一能力是
 * "服务端把会话判死后,还能拿口令静默重登" —— 那恰好把"退出所有设备 / 令牌被盗吊销"
 * 这类安全动作重新绕开:服务端刚吊销了全部会话,本机却用口令又签一条新的。
 * 会话恢复交给 refresh token;令牌真死透时要求用户重新输入一次口令,这是安全语义,
 * 不是功能倒退(静默失败才叫倒退,所以这里把"需要重输"作为正常路径写清楚)。
 *
 * 失效方向(刻意):SecureStore 不可用时(测试 / 模拟器 / RN-web)**不降级存明文**;
 * 账号仍落 AsyncStorage(账号不是机密),口令一律不落盘。
 *
 * 同步缓存策略(未变):CredentialStorage 接口要求同步返回,故模块级内存缓存 + 异步持久化;
 * 模块加载时 fire-and-forget hydrate(LoginScreen 在 ready=true 之后才挂载,时序充足)。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { CredentialStorage, RememberedCredentials } from '@ihui/shared/hooks'
// key 名与历史上限的唯一真相在 @ihui/shared —— §3「跨端常量不得端内硬编码」。
// 取深路径而不是 barrel:本端 vitest 把 '@ihui/shared/constants' 别名指到端内替身(那份手抄了
// 一个子集、并把 FALLBACK_MODELS / SSO_CLIENT_IDS 清空),改指真实 barrel 会动到别人用例的输入。
import {
  AUTO_LOGIN_STORAGE_KEY,
  LOGIN_HISTORY_STORAGE_KEY,
  REMEMBERED_ACCOUNT_STORAGE_KEY,
} from '@ihui/shared/constants/storage-keys'
import {
  decodeRememberedAccount,
  encodeRememberedAccount,
  normalizeLoginHistory,
  pushLoginHistory,
} from '@ihui/shared/auth/remembered-account'
import { deleteSecureItem } from './auth/secure-store'
import { log } from '@ihui/ui-native'

/** 已废弃的口令项名:只用于启动时清除存量,不再有任何写入路径。 */
const LEGACY_PASSWORD_KEY = 'ihui-remember-password'

// 模块级同步缓存(供 loadRemembered/loadAutoLogin/loadLoginHistory 同步读取)
let cachedRemembered: RememberedCredentials | null = null
let cachedAutoLogin = false
let cachedHistory: string[] = []

// 模块加载时 hydrate(LoginScreen 挂载前有时序窗口:JS bundle → initApi → ready=true)
void hydrate()

async function hydrate(): Promise<void> {
  try {
    const [credRaw, autoRaw, historyRaw] = await Promise.all([
      AsyncStorage.getItem(REMEMBERED_ACCOUNT_STORAGE_KEY),
      AsyncStorage.getItem(AUTO_LOGIN_STORAGE_KEY),
      AsyncStorage.getItem(LOGIN_HISTORY_STORAGE_KEY),
    ])
    let account: string | null = null
    let legacyPlaintext = false
    if (credRaw) {
      // 共享解码器只交回账号与"这条记录里是否还带着旧明文口令"这一位,
      // 结构上不会把口令交回调用方 —— 端内因此没有"读回口令"的路径可走。
      // 脏盘防护:半截写入/手改/回滚留下的非法记录不得把整个"记住账号"读取打崩
      // (调用方在启动链上,抛出=登录屏预填整个失效);坏数据视同无记录,后续 persistAccount 会覆盖。
      const decoded = decodeRememberedAccount(credRaw)
      if (decoded) {
        account = decoded.account
        // 旧版把密码和账号写在同一条明文记录里,或仍是旧的传输形态 ⇒ 本次就地改写抹掉
        legacyPlaintext =
          decoded.carriedPlaintextPassword || credRaw !== encodeRememberedAccount(decoded.account)
      }
    }
    // 口令零留存:内存与盘上都不再有任何 password 字段。
    cachedRemembered = account ? { account, password: '' } : null
    cachedAutoLogin = autoRaw === '1'
    cachedHistory = normalizeLoginHistory(historyRaw)

    // 存量口令清除:Keychain 旧项 + AsyncStorage 旧 JSON 的 password 字段。
    // 删除失败不阻断 hydrate(本轮按只含账号继续),但必须喊出来;下次冷启动会重试。
    // 账号记录改写放在删除**之后**:Keychain 删不掉时旧记录原样留着,不会出现
    // "账号记录已归一、口令却还在某个角落"的半截状态。
    try {
      await deleteSecureItem(LEGACY_PASSWORD_KEY)
    } catch (e) {
      log.warn(
        `[rn-auth] legacy remembered password could not be purged from the secure store ` +
          `(will retry on the next cold start): ${errorMessageOr(e, 'unknown error')}`,
      )
    }
    if (legacyPlaintext) await persistAccount(account)
  } catch (e) {
    // 存储整体不可用(冷启动极端情况):保持默认空值,但必须留痕 —— 静默会把"没读到"
    // 读成"用户没勾",与 lib/token.ts 的 readLogoutMarker 同一条口径。日志走 ASCII(守门 70)。
    log.warn(
      `[rn-auth] credential hydrate failed (remembered credentials fall back to empty for this ` +
        `session, nothing on disk was modified): ${errorMessageOr(e, 'unknown error')}`,
    )
  }
}

/** 账号记录:只可能含 account,永远不含 password —— 口令零留存的判据对象。 */
async function persistAccount(account: string | null): Promise<void> {
  if (account)
    await AsyncStorage.setItem(REMEMBERED_ACCOUNT_STORAGE_KEY, encodeRememberedAccount(account))
  else await AsyncStorage.removeItem(REMEMBERED_ACCOUNT_STORAGE_KEY)
}

function persist(key: string, value: string | null): void {
  if (value === null) {
    void AsyncStorage.removeItem(key)
  } else {
    void AsyncStorage.setItem(key, value)
  }
}

export const credentialStorage: CredentialStorage = {
  loadRemembered: () => cachedRemembered,

  saveRemembered: (account, _password) => {
    // 第二个入参**丢弃**:口令不落任何本地存储(见文件头"为什么连 Keychain 也不留")。
    // 只保留账号,用于登录页回填与历史下拉;会话恢复由 refresh token 承担。
    cachedRemembered = { account, password: '' }
    void persistAccount(account)
    // 顺手清掉旧版本可能残留的口令项(升级上来的设备)
    void deleteSecureItem(LEGACY_PASSWORD_KEY).catch(() => {
      // 清不掉不影响新写入(新路径本来就不写口令),下次冷启动 hydrate 会重试
    })
  },

  clearRemembered: () => {
    cachedRemembered = null
    void AsyncStorage.removeItem(REMEMBERED_ACCOUNT_STORAGE_KEY)
    void deleteSecureItem(LEGACY_PASSWORD_KEY).catch(() => {
      // 静默失败:清除动作在下次 hydrate 会重试
    })
  },

  loadAutoLogin: () => cachedAutoLogin,

  saveAutoLogin: (enabled) => {
    cachedAutoLogin = enabled
    persist(AUTO_LOGIN_STORAGE_KEY, enabled ? '1' : '0')
  },

  clearAutoLogin: () => {
    cachedAutoLogin = false
    persist(AUTO_LOGIN_STORAGE_KEY, null)
  },

  saveLoginHistory: (account) => {
    // 同步更新缓存(下拉立即生效)+ 异步持久化(hook 仅在登录成功后调用一次,无并发风险)
    // 去重 → 置顶 → 截断的规则唯一住在 @ihui/shared/auth/remembered-account,端内不再抄第二遍
    cachedHistory = pushLoginHistory(cachedHistory, account)
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(LOGIN_HISTORY_STORAGE_KEY)
        await AsyncStorage.setItem(
          LOGIN_HISTORY_STORAGE_KEY,
          JSON.stringify(pushLoginHistory(normalizeLoginHistory(raw), account)),
        )
      } catch {
        // 静默失败
      }
    })()
  },

  loadLoginHistory: () => cachedHistory,

  removeFromLoginHistory: (account) => {
    // 同步更新缓存(下拉立即生效)+ 异步持久化
    cachedHistory = cachedHistory.filter((a) => a !== account)
    void AsyncStorage.getItem(LOGIN_HISTORY_STORAGE_KEY)
      .then((raw) =>
        AsyncStorage.setItem(
          LOGIN_HISTORY_STORAGE_KEY,
          JSON.stringify(normalizeLoginHistory(raw).filter((a) => a !== account)),
        ),
      )
      .catch(() => {
        // 静默失败
      })
    return cachedHistory
  },

  clearLoginHistory: () => {
    cachedHistory = []
    void AsyncStorage.removeItem(LOGIN_HISTORY_STORAGE_KEY).catch(() => {
      // 静默失败
    })
    return cachedHistory
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
