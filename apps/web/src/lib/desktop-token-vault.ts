// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Desktop(Tauri)refresh token 保险库 —— SaaS 模式下跨域认证的核心存储。
 *
 * 背景(2026-09-02 桌面端 SaaS 化):
 * 桌面端生产包 origin = http://tauri.localhost,访问 https://www.aizhs.top 属跨站请求,
 * 后端 httpOnly refresh_token cookie(SameSite=Lax)不会随跨站 fetch 发送,
 * 因此 /auth/refresh 无法靠 cookie 静默续期(每 15 分钟强制登出)。
 * 方案:登录/刷新时把 refreshToken 显式落 Tauri store(auth.json),
 * 刷新请求改走 body 模式(后端 /auth/refresh 已支持 bodyToken || cookieToken,body 优先)。
 *
 * 浏览器模式:isDesktopEnv() 为 false,全部方法为空操作,行为零变化(cookie 链路不动)。
 * 桌面 dev 壳模式(2026-10-15):窗口由本机 Next dev server 承载(端口 8801)时同样全部空操作
 * —— 该窗口 REST 走同源反代,凭据是第一方 httpOnly cookie;若仍读写这颗共享键,dev 与生产两壳
 * 会互相覆盖、并在刷新被否时互相清空对方登录态(判据单一来源 = api-base-url.isDesktopAuthVaultEnabled)。
 * 平台特有:依赖 Tauri plugin-store(window.__TAURI_INTERNALS__),不适合放共享层。
 *
 * D48(G-56)B 层(2026-09-24):auth.json 里的 refresh_token 改为 AES-256-GCM 信封落盘
 * (密钥与算法通道见 lib/local-vault.ts)。对外 API 签名一字未改,调用方(api.ts / stores/auth.ts)
 * 无感。存量明文照旧可读,并在下一次 token 轮转时自动改写为密文;密钥通道不可用时退回明文
 * —— 等价改造前行为,绝不因"加密没成"而登出或抛错。
 */

import { openVaultText, readVaultEntry, sealVaultText, writeVaultEntry } from './local-vault'
import { isDesktopAuthVaultEnabled, isRemoteWindow } from './api-base-url'
import { getSessionHintCookie } from './cookie-utils'

/**
 * 跨重装恢复凭据 IPC(2026-12-29 立,见 desktop Rust auth_recovery_store.rs)。
 *
 * 远端同源窗口把每次登录/轮转后的 refreshToken 用 Windows DPAPI 加密写到
 * `%APPDATA%\IHUI-AI\auth-recovery.dat`(不在卸载会删的 com.ihui.desktop 目录下)。
 * 重装清空 WebView2 数据后,session hint cookie 缺席时取回它走 body 模式静默换回会话;
 * 有提示 cookie 时只认 cookie,不把恢复令牌塞进请求体(服务端本就有 Cookie 优先裁决)。
 * 旧版桌面壳没有这三条命令(ACL/未知命令拒绝)时静默返回空,不影响既有登录链路。
 */
let recoveryIpcUnavailable = false

async function invokeRecovery<T>(
  command: 'auth_recovery_read' | 'auth_recovery_write' | 'auth_recovery_clear',
  args?: Record<string, unknown>,
): Promise<T | null> {
  if (recoveryIpcUnavailable) return null
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    return await invoke<T>(command, args)
  } catch (err) {
    const msg = String((err as { message?: string } | null)?.message ?? err ?? '')
    if (/not found|not allowed|not permitted|unknown command/i.test(msg)) {
      recoveryIpcUnavailable = true
    }
    return null
  }
}

async function readRecoveryToken(): Promise<string | null> {
  const value = await invokeRecovery<string>('auth_recovery_read')
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** 恢复凭据写入串行队列:登录/刷新成功会连发两次同步(store + 显式 await),
 * 并发写同一临时文件会互相踩踏;串行化保证最后一次写入就是最新令牌。 */
let recoveryWriteChain: Promise<void> = Promise.resolve()

function enqueueRecoveryWrite(run: () => Promise<void>): Promise<void> {
  const next = recoveryWriteChain.then(run, run)
  recoveryWriteChain = next.catch(() => undefined)
  return next
}

const RECOVERY_WRITE_LOCK_NAME = 'ihui-auth-recovery-write'

/** 跨窗口串行化恢复凭据写入：各 webview 的 JS 队列互不相知，靠同源 Web Locks 保证
 *  旧窗口的迟到写入不会覆盖新窗口刚轮转落盘的新令牌（否则重装恢复会拿到已吊销旧 rt）。 */
async function withRecoveryWriteLock<T>(run: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!locks || typeof locks.request !== 'function') return run()
  return locks.request(RECOVERY_WRITE_LOCK_NAME, () => run())
}

function writeRecoveryToken(token: string | null): Promise<void> {
  return enqueueRecoveryWrite(async () => {
    await withRecoveryWriteLock(async () => {
      if (!isRemoteDesktopWindow()) return
      // 关闭自动登录后：清掉历史恢复文件；后续非空轮转令牌也不再落盘，
      // 否则重装/清数据后仍会被恢复凭据登回，违背用户显式关闭的选择。
      if (!shouldUseRecoveryCredential()) {
        await invokeRecovery('auth_recovery_clear')
        return
      }
      if (token === null) {
        await invokeRecovery('auth_recovery_clear')
        return
      }
      // 本机瞬时 I/O 占用(杀软扫描/系统更新/备份)会让单次写入失败;恢复凭据是
      // "重装/更新后还能自动登录"的唯一副本,失败必须重试一次再放弃。
      // 旧壳无该命令时 invokeRecovery 已标记 IPC 不可用,不再重复调用。
      const first = await invokeRecovery<boolean>('auth_recovery_write', { token })
      if (first === true || recoveryIpcUnavailable) return
      await invokeRecovery('auth_recovery_write', { token })
    })
  })
}

/** 用户是否在设置页/登录页明确关闭了「自动登录」；未选择过按默认保持登录处理。 */
function isAutoLoginExplicitlyDisabled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem('ihui-auto-login') === '0'
  } catch {
    return false
  }
}

/** 仅生产桌面薄壳(同源远端窗口)启用跨重装恢复凭据；用户显式关闭自动登录后不再使用。 */
function shouldUseRecoveryCredential(): boolean {
  return isDesktopAuthVaultEnabled() && isRemoteWindow() && !isAutoLoginExplicitlyDisabled()
}

function isRemoteDesktopWindow(): boolean {
  return isDesktopAuthVaultEnabled() && isRemoteWindow()
}

/** 清除跨重装恢复凭据(显式登出/会话被服务端否定/关闭自动登录时调用;其他端为空操作)。 */
export function clearDesktopRecoveryCredential(): Promise<void> {
  // 即使用户已关闭自动登录也要清掉历史遗留的恢复文件，避免旧凭据继续留在磁盘上。
  if (!isRemoteDesktopWindow()) return Promise.resolve()
  return writeRecoveryToken(null)
}

/**
 * 读取跨重装恢复凭据(**不受会话提示 Cookie 在场与否影响**)。
 *
 * 用法:远端同源窗口正常只走 httpOnly Cookie;当 Cookie 已被服务端判死/清掉、
 * 而页面里仍留有会话提示 Cookie 时,必须能显式取回这份恢复凭据再试一次 body 刷新,
 * 否则一次死 Cookie 的 401 会把仍然有效的恢复凭据一起判死(用户重装后仍被登出)。
 */
export async function getDesktopRecoveryCredential(): Promise<string | null> {
  if (!shouldUseRecoveryCredential()) return null
  return readRecoveryToken()
}

/** 测试用:重置「旧壳无此命令」的进程内缓存。 */
export function __resetRecoveryIpcAvailabilityForTest(): void {
  recoveryIpcUnavailable = false
}

/**
 * 当前窗口是否真的需要桌面 vault 兜底(2026-12-29 根治「刷新后掉登录」)。
 *
 * 生产桌面壳从 2026-10-13 起直接加载 https://www.aizhs.top/,REST 与页面同源,
 * httpOnly refresh cookie 就是第一方凭据。此时若仍读写 auth.json 里的 refresh_token,
 * 同一份登录会同时存在**两份副本**(httpOnly cookie + vault body);任意一份陈旧,下次刷新
 * 先用 body 发出旧 token → 服务端判重放 → 吊销整个 family(稍后 cookie 补发已来不及)。
 * 线上日志实测:同源桌面壳下旧 body 副本与 cookie 互相踩踏,一天出现数百次整族吊销。
 *
 * 所以 vault 只在「窗口是本地壳(tauri.localhost 等)、cookie 跨源带不过去」时才启用;
 * 远端同源窗口一律不读不写 —— 只留 httpOnly cookie 一份凭据。
 */
function shouldUseDesktopVault(): boolean {
  return isDesktopAuthVaultEnabled() && !isRemoteWindow()
}

/** Tauri v2 运行时探测 —— 定义已收敛到 lib/local-vault.ts(单一事实源),此处保持原导出路径不变 */
export { isDesktopEnv } from './local-vault'

/** store 文件名(落在系统应用数据目录,非 webview localStorage,可被 Rust 侧同读) */
const STORE_FILE = 'auth.json'
const REFRESH_TOKEN_KEY = 'refresh_token'

/**
 * 写入串行队列(2026-12-13 根治"刷新后掉登录")。
 *
 * 病灶:setToken() 是同步 API,内部 `void setDesktopRefreshToken(...)` 发出写盘后立刻返回;
 * refresh 锁随即释放,另一个窗口/页签拿到锁时读到的仍是**旧 refresh token**,服务端按重放
 * 拒绝并吊销整个 family —— 用户侧就是"刚才还登录着,刷新一次变游客"。
 *
 * 修法:所有写盘进同一条 Promise 链,后一次写必须等前一次落盘;api.ts 的刷新链路再显式
 * `await setDesktopRefreshToken(newToken)`,保证锁释放前新凭据已经在盘上。
 */
let vaultWriteChain: Promise<void> = Promise.resolve()

function enqueueVaultWrite(run: () => Promise<void>): Promise<void> {
  const next = vaultWriteChain.then(run, run)
  // 队列本身吞掉失败,避免一次 I/O 异常把后续所有写入永久打断;调用方仍拿到真实结果。
  vaultWriteChain = next.catch(() => undefined)
  return next
}

/**
 * 读取持久化 refreshToken;非 Tauri 或读失败返回 null(不抛错,不阻塞登录)。
 * 密文解不开同样返回 null —— 调用方据此退回 cookie 链路,而不是崩在鉴权层后面。
 */
export async function getDesktopRefreshToken(): Promise<string | null> {
  // dev 壳(窗口由本机 Next dev server 承载)不碰这颗跨壳共享键:REST 已同源,
  // httpOnly cookie 才是它的凭据;读同一份 auth.json 会把本机库凭据送到线上接口。
  if (!shouldUseDesktopVault()) {
    // 远端同源窗口:正常持有会话提示 Cookie ⇒ 主凭据是 httpOnly cookie,不发 body;
    // 提示 Cookie 缺席(删数据重装/清 Cookie 后)才读跨重装恢复凭据接回会话。
    if (shouldUseRecoveryCredential() && !getSessionHintCookie()) {
      return readRecoveryToken()
    }
    return null
  }
  // 2026-12-13:读之前先等所有在途写盘落定。否则一次刚轮转的新 token 可能还在队列里,
  // 这里读到上一代,下一次刷新又变成重放。
  await vaultWriteChain.catch(() => undefined)
  const stored = await readVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY)
  if (stored.status !== 'ok' || stored.value === null) return null
  const opened = await openVaultText('refresh-token', stored.value)
  if (opened.kind === 'unreadable') return null
  // D48′ 读时即封(2026-09-24):原本要等下一次 token 轮转才把明文改写成密文,而轮转最长
  // 15 分钟一次、且要求页面真的跑过新代码 —— 盘上那颗能解出手机号的裸 JWT 就多活多久。
  // 这条读取路径在桌面端每次启动的 bootstrap 刷新里必然走到,于是"读到 = 已封好"。
  // 判据取**层数**而非"是否存在密文"(同 chat-persist-crypto:只判存在会把已封的再包一层);
  // seal 或写回失败一律保持原值可用 —— 绝不为"加密上了"而把登录态弄丢。
  if (opened.kind === 'plain' || opened.layers !== 1) {
    const sealed = await sealVaultText('refresh-token', opened.text)
    if (sealed !== null) {
      // 2026-12-13:CAS 回写。读到旧密文后可能已有别的窗口轮转并写入新 token,
      // 直接写回会把新凭据覆盖成旧的;只有盘上仍是本次读到的那份才封。
      await enqueueVaultWrite(async () => {
        const current = await readVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY)
        if (current.status === 'ok' && current.value === stored.value) {
          await writeVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY, sealed)
        }
      })
    }
  }
  return opened.text
}

/** 写入(null = 删除)refreshToken;非 Tauri 为空操作;值以信封形态落盘 */
export function setDesktopRefreshToken(token: string | null): Promise<void> {
  // 与读侧同判据:dev 壳写/清这颗键都会波及生产壳的登录态(刷新被否时 api.ts 会清库)。
  if (!shouldUseDesktopVault()) {
    // 远端同源窗口:不写 auth.json 双副本;改同步跨重装恢复凭据(每次登录/轮转都覆盖,
    // null = 显式登出/会话失效清除),让删数据重装后仍能自动接回会话。
    // 是否真的落盘由 writeRecoveryToken 按「自动登录」偏好裁决：关闭时只清不写。
    if (isRemoteDesktopWindow()) return writeRecoveryToken(token)
    return Promise.resolve()
  }
  return enqueueVaultWrite(async () => {
    if (token === null) {
      await writeVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY, null)
      return
    }
    // seal 返回 null = 本会话拿不到可用密钥 ⇒ 写明文(等价改造前),下次轮转再补加密
    const sealed = await sealVaultText('refresh-token', token)
    const value = sealed ?? token
    const ok = await writeVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY, value)
    // 2026-10-26:写失败此前被丢弃。桌面端"下次启动能不能自动登录"全押在这颗键上,
    // 静默失败的用户可见表现就是"我明明登录过,重启却要重登"。先重试一次(本机瞬时 I/O 锁
    // 与 EPERM 是已知常态),仍失败必须喊出来 —— 不伪造成功,也不改既有返回类型。
    if (!ok) {
      const retried = await writeVaultEntry(STORE_FILE, REFRESH_TOKEN_KEY, value)
      if (!retried) {
        console.error(
          '[desktop-vault] 保存 refreshToken 失败:本次会话仍可用,但下次启动需要重新登录',
        )
      }
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
