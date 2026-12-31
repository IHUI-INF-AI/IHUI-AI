// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// tauri 桥接依赖:运行时由 Tauri WebView 注入,构建时 next.config.ts transpilePackages 解析。
// pnpm workspace 已将 @tauri-apps/api 与 @tauri-apps/plugin-dialog 链接到 web node_modules。
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'

import { invoke } from '@tauri-apps/api/core';

import { getCurrentWindow } from '@tauri-apps/api/window';

import { open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';

import { isTauriRuntime } from './api-base-url';

// L05:命令名统一从注册表取,调用点不再写字面量
import { DESKTOP_COMMANDS } from './desktop-commands';

import { isNativeBridgeCommandAvailable, isNativeBridgeFeaturesEnabled } from './native-bridge-state';

export { formatFileSize } from '@ihui/shared/utils/format'

/**
 * Web 端 Tauri Bridge:在 Tauri WebView 中调用 desktop 端 Rust 命令。
 * 非 Tauri 环境(普通浏览器)下,所有函数返回安全默认值或抛出明确错误,
 * 不影响 web 端其他功能(纯浏览器场景下文件/窗口/通知能力自然失效)。
 *
 * 与 apps/desktop/src/lib/desktop.ts 的 bridge 逻辑一一对应,共享同一 Rust 后端。
 */

/** 判断当前是否在 Tauri 客户端运行(非浏览器环境)。
 *
 * Tauri 2.x 的 IPC 桥 `window.__TAURI_INTERNALS__` 在 webview 加载后注入(通常 100-500ms),
 * 是 `@tauri-apps/api` 的 `invoke` 实际依赖的内部通道,与 `withGlobalTauri` 配置无关。
 *
 * 2026-07-29 安全加固:`withGlobalTauri` 已关闭(避免 XSS 直接调原生能力),
 * `window.__TAURI__` 不再注入,只检查 `__TAURI_INTERNALS__` 即可。
 * use-desktop.ts 用 50ms 轮询 + 3 秒超时兜底注入时机,不依赖 `__TAURI__` 早注入。
 */
export function isTauri(): boolean {
  // 判据单一来源在 lib/api-base-url.ts(§22c);此处只保留原导出名,不再自写一份探测
  return isTauriRuntime()
}

/**
 * 根据浏览器/系统语言返回本地化应用名称。
 * 中文环境 → 智汇AI,其他 → IHUI AI。
 * 用于前端同步显示(Rust 端已独立检测系统 UI 语言)。
 */
export function getLocalizedAppName(): string {
  if (typeof navigator !== 'undefined') {
    const lang = navigator.language.toLowerCase()
    if (lang.startsWith('zh')) return '智汇AI'
  }
  return 'IHUI AI'
}

/**
 * 设置桌面端窗口标题(仅 Tauri 环境生效,浏览器下 no-op)。
 * 2026-09-06 立:产品名本地化(用户决策:中文→智汇AI,其他→IHUI AI),
 * 应用内切换语言时由 I18nProvider 调用同步窗口标题;
 * 启动时的初始标题由 Rust 端按系统 UI 语言设置(lib.rs localized_app_name)。
 */
export async function setWindowTitle(title: string): Promise<void> {
  if (!isTauri()) return
  await getCurrentWindow().setTitle(title)
}

/**
 * 打开桌面端 AI 画中画监看窗 —— 2026-11-25 立。
 *
 * 不是内嵌浏览器小窗:新窗口加载 `/browser-pip?session=<id>`,由那个页面自己连
 * Browser Hub WS,拿帧/任务条/检查点/phase,因此桌面端也能看到与网页版同源的
 * 只读监看和「已处理,继续」,而不是把 Browser Hub 任务硬塞进本地浏览器。
 */

/** R11 预建窗最低桌面版本；低于它的旧壳不认 show/onlyHidden 字段。 */

/**
 * 当前桌面壳是否支持隐藏预建（0.1.97+）。
 *
 * 前端先上线时，0.1.96 旧壳必须继续走原来的「点击才建窗」路径；否则
 * `show=false` 会被旧命令当成普通打开，检查点一出现就弹窗。
 */

/**
 * 预建隐藏画中画窗（2026-11-26 R11）。
 *
 * 复用 `open_browser_pip_window` 的 `show=false`：检查点提示条一出现就调用，
 * 把 WebView2 冷启动提前到用户阅读提示条的时间；点「去处理」时同 label 的
 * 隐藏窗只需 show，不再现等。失败不阻塞提示条，调用方需要 catch。
 * 返回 false 表示当前壳版本不支持，调用方不应保留「已预建」记录。
 */

/** 关闭预建但未显示的画中画窗；已经显示的用户窗不动。 */

/** 关闭桌面端 AI 画中画监看窗。传 sessionId 只关该会话;不传则关闭全部。 */
export async function closeAiPipWindow(sessionId?: string): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.closeBrowserPipWindow, { sessionId: sessionId ?? null })
}

/**
 * 收起 / 展开 AI 画中画窗。
 *
 * 监看窗默认不占任务栏,直接 OS minimize 会连恢复入口一起消失。这里由 Rust
 * 把窗口压到 32px 标题条(不改变置顶、不隐藏),再点同一枚按钮还原;
 * 关闭或重开时仍沿用上次完整尺寸,不会把 32px 当成新尺寸记下去。
 */

/** 切换收起/展开,不依赖页面本地 state;刷新后也能正确还原。 */
export async function toggleAiPipCollapsed(): Promise<boolean> {
  requireTauri()
  return invoke<boolean>('toggle_browser_pip_collapsed')
}

/**
 * 一键最大化 / 还原 AI 画中画窗。
 *
 * 走 Tauri 原生 `maximize/unmaximize`,由系统按当前显示器工作区处理,
 * 不另算一套尺寸;Rust 的几何记忆会跳过最大化态,关闭重开仍回到原尺寸。
 */
export async function toggleAiPipMaximized(): Promise<boolean> {
  requireTauri()
  const win = getCurrentWindow()
  if (await win.isMaximized()) {
    await win.unmaximize()
    return false
  }
  await win.maximize()
  return true
}

/**
 * 从 AI 画中画监看窗「一键接管」:由 Rust 拉回主窗、投递 handover 事件并关浮窗。
 * 不走页面侧 getAllWindows/setFocus —— 远程 origin 的窗口 ACL 会单独卡这两项,
 * 失败后只剩 `window.close()`,主窗仍在后台,等于没接管。
 */
export async function handoverAiPipWindow(
  sessionId: string,
  url: string,
  title: string,
): Promise<void> {
  requireTauri()
  await invoke(DESKTOP_COMMANDS.handoverBrowserPipWindow, { sessionId, url, title })
}

/** 非 Tauri 环境统一抛错(用于文件读写等无安全默认值的场景)。 */
function requireTauri(): void {
  if (!isTauri()) {
    throw new Error('Not in Tauri environment')
  }
}

// ================== 桌面 IPC 错误契约(G-715,2026-09-30 立)==================

/**
 * 桌面 IPC 错误身份档的**闭集**。
 *
 * 立因:此前 Rust 侧命令一律把失败压成纯字符串(`map_err(|e| format!("…: {e}"))`),
 * 渲染层只能拿文案猜;而本仓的错误判序是 `errorCode → HTTP status → 文案正则`,
 * 桌面端第一档永远为空 ⇒ 判序整条退化成文案正则。现在档由**发送方显式给出**。
 *
 * 与 `apps/desktop/src-tauri/src/lib.rs` 的 `IpcErrorCode`(serde `snake_case`)逐档同形,
 * 对账由 `apps/web/tests/g-715-ipc-error-contract.test.ts` 完成(逐名比对,不是相似度)。
 * 后续应把这对类型提到 `packages/types`(与 `ApiFailure.errorCode` 并列而不合并),
 * 本轮 `packages/types/src/desktop-stability.ts` 由并行会话持有,故契约暂住本模块。
 */
export const IPC_ERROR_CODES = ['not_found', 'permission', 'network', 'internal'] as const

/** 桌面 IPC 错误身份档(闭集的字面量联合)。 */
type IpcErrorCode = (typeof IPC_ERROR_CODES)[number]

/** wire 上 Rust 侧 `IpcError` 的序列化形状:`{ code, message }`。 */

/**
 * 归一后的桌面 IPC 错误。`code` 是渲染层唯一该读的判据输入。
 *
 * 用 Error 子类而不是裸对象:bridge 各出口此前抛出去的就是字符串(rejection),
 * 消费方普遍写 `e.message` / `String(e)` —— 抛对象会让这些读数变成 `[object Object]`。
 */
export class DesktopIpcError extends Error {
  /** 身份档。宿主没给档时恒为 `'internal'`(见 `codeSource`)。 */
  readonly code: IpcErrorCode
  /**
   * `'wire'` = 宿主显式给了这一档;`'fallback'` = 该命令还没接入 `IpcError`,
   * 只回了一段文案,档是**兜底填的**而非量出来的。
   *
   * 这一维不能省:把"没判"写成"判过了"是本仓最高频的失效型。调用方若要区分
   * "宿主说 internal"与"宿主什么都没说",读 `codeSource` 而不是读 `code`。
   */
  readonly codeSource: 'wire' | 'fallback'
  /** 原始 rejection(仅用于排查与日志,不得参与判据、不得渲染给用户)。 */
  readonly raw: unknown

  constructor(code: IpcErrorCode, message: string, codeSource: 'wire' | 'fallback', raw: unknown) {
    super(message)
    this.name = 'DesktopIpcError'
    this.code = code
    this.codeSource = codeSource
    this.raw = raw
  }
}

/** 档位是不是闭集里的一个(逐字等值,不做大小写/前缀放宽)。 */
export function isIpcErrorCode(value: unknown): value is IpcErrorCode {
  return typeof value === 'string' && (IPC_ERROR_CODES as readonly string[]).includes(value)
}

/** 取 rejection 的可读文案。不看内容、只搬运,不参与档位判定。 */
function ipcRejectionText(rejected: unknown): string {
  if (typeof rejected === 'string') return rejected
  if (rejected instanceof Error) return rejected.message
  if (rejected !== null && typeof rejected === 'object') {
    const rec = rejected as Record<string, unknown>
    if (typeof rec.message === 'string') return rec.message
    try {
      return JSON.stringify(rejected)
    } catch {
      return String(rejected)
    }
  }
  return String(rejected)
}

/**
 * 把 `invoke()` 的 rejection 归一成 `DesktopIpcError`。
 *
 * 判档**只看** `code` 字段是否在闭集里,绝不看 message 文案 ——
 * 按文案猜档正是本票要消灭的形态(Windows 的 io 报错措辞还随系统语言变)。
 * 认不出档的一律 `internal` + `codeSource:'fallback'`,并保留原文可查。
 */
export function toDesktopIpcError(rejected: unknown): DesktopIpcError {
  if (rejected !== null && typeof rejected === 'object' && !Array.isArray(rejected)) {
    const rec = rejected as Record<string, unknown>
    if (isIpcErrorCode(rec.code)) {
      const message = typeof rec.message === 'string' ? rec.message : ''
      return new DesktopIpcError(
        rec.code,
        // 宿主给了档却没给文案:文案留空会比"编一段"更诚实,但 Error.message 不能空着不可读。
        message !== '' ? message : `ipc error (${rec.code})`,
        'wire',
        rejected,
      )
    }
  }
  return new DesktopIpcError('internal', ipcRejectionText(rejected), 'fallback', rejected)
}

/**
 * 按码分派:只有 `err.code` 参与,handler 缺失时返回 `undefined`(不猜默认行为)。
 * 刻意不接收 `unknown` —— 归一这一步必须显式做过,免得有人把原始 rejection 直接喂进来。
 */
export function dispatchByIpcCode<T>(
  err: DesktopIpcError,
  handlers: Partial<Record<IpcErrorCode, (e: DesktopIpcError) => T>>,
): T | undefined {
  const handler = handlers[err.code]
  return handler ? handler(err) : undefined
}

/**
 * `invoke` 的结构化失败出口:任何 rejection 先过 `toDesktopIpcError` 再抛。
 *
 * 为什么必须包这一层:Rust 侧改成返回 `IpcError` 之后,wire 上的失败就是**对象**了。
 * 未包一层的地方 `String(e)` 会变成 `[object Object]`,用户看到的是"报错比不报更糟"。
 */
async function invokeIpc<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  // L07:桥整体不可用(协议不符/清单损坏)时统一拒绝,不让"点了没反应"再出现。
  // 2026-12-08:缺少个别命令不再整链拒绝 —— 只关掉这一条能力(单点降级),
  // 其余桌面功能照常;文案一律业务中文,不把命令名/协议号甩给用户。
  if (!isNativeBridgeFeaturesEnabled()) {
    throw new DesktopIpcError(
      'internal',
      '桌面端功能暂时不可用，请重启桌面端后再试',
      'fallback',
      null,
    )
  }
  if (!isNativeBridgeCommandAvailable(cmd)) {
    throw new DesktopIpcError(
      'not_found',
      '当前桌面端版本还不支持这项功能，更新完成后即可使用',
      'fallback',
      cmd,
    )
  }
  try {
    return await invoke<T>(cmd, args)
  } catch (e) {
    throw toDesktopIpcError(e)
  }
}

// ================== 自动启动 ==================

/** 启用开机自启(参数 --minimized 已在 Rust 端 plugin init 配置)。 */
export async function enableAutostart(): Promise<void> {
  if (!isTauri()) return
  await invoke('plugin:autostart|enable')
  // 插件按 current_exe 写入，落在 versions/<ver>/ihui-app.exe；立即改回稳定
  // Launcher，避免下一次开机绕过 Launcher 直接拉起旧 payload。
  try {
    await invoke(DESKTOP_COMMANDS.updateV2SyncAutostart)
  } catch (err) {
    console.warn('[autostart] sync launcher path failed:', err)
  }
}

/** 禁用开机自启。 */
export async function disableAutostart(): Promise<void> {
  if (!isTauri()) return
  await invoke('plugin:autostart|disable')
}

/** 查询当前开机自启状态。 */
export async function isAutostartEnabled(): Promise<boolean> {
  if (!isTauri()) return false
  return await invoke<boolean>('plugin:autostart|is_enabled')
}

// ================== 托盘常驻 ==================

/**
 * 查询"托盘图标常驻任务栏"开关状态(2026-09-02 #2 立)。
 * 仅 Windows 11 22H2+ 有实际效果(写 NotifyIconSettings\IsPromoted),
 * 其他平台后端恒返回 true(开关显示为开,操作为 no-op)。
 */
export async function isTrayAlwaysVisible(): Promise<boolean> {
  if (!isTauri()) return true
  return await invoke<boolean>('get_tray_always_visible')
}

/**
 * 设置"托盘图标常驻任务栏"开关(2026-09-02 #2 立)。
 * true=立即常驻任务栏;false=收入右下角隐藏溢出区,且后续启动不再强制常驻。
 */
export async function setTrayAlwaysVisible(enabled: boolean): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.setTrayAlwaysVisible, { enabled })
}

/**
 * 一键设置/取消「首页常驻桌面」(2026-12-13 立,普通用户自助功能)。
 * 开启后桌面端开屏首页以壁纸形式常驻桌面(不注入任何令牌,登录自己的账号);
 * 关闭后恢复为独立窗口。仅本机生效,非 Tauri 环境静默忽略。
 */
export async function setHomeWallpaperMode(enable: boolean): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.setHomeWallpaperMode, { enable })
}

/** 默认浏览器集成状态(`default_browser_status` 的回复,字段名由宿主决定,读侧做窄化)。 */
interface DefaultBrowserStatus {
  /** 本机注册表已写入本应用的 ProgID(可被系统"默认应用"列出) */
  registered: boolean
  /** 此刻本应用就是系统默认浏览器 */
  isDefault: boolean
  /** 注册用的应用名(展示用,如「IHUI AI 浏览器」) */
  appName: string
}

/**
 * 查询本应用是否已是系统默认浏览器(2026-12-15 立)。
 *
 * 立因:原先这条能力只有一个入口 —— 托盘菜单顶部硬插入的「设为默认浏览器」。
 * 李总定档后托盘只呈现偏好里勾选的项,系统集成入口统一搬到 设置 → 客户端卡,
 * 所以 web 侧第一次需要能读到这个状态(按钮文案要按真实状态说话:
 * 已是默认就不该继续显示"设为默认")。
 *
 * @returns 状态;浏览器环境 / 宿主不认这条命令 ⇒ **null**(读不到 ≠ 不是默认)
 */
export async function getDefaultBrowserStatus(): Promise<DefaultBrowserStatus | null> {
  if (!isTauri()) return null
  try {
    const raw = await invokeIpc<unknown>(DESKTOP_COMMANDS.defaultBrowserStatus)
    if (typeof raw !== 'object' || raw === null) return null
    const source = raw as Record<string, unknown>
    return {
      registered: source.registered === true,
      isDefault: source.isDefault === true,
      appName: typeof source.appName === 'string' ? source.appName : '',
    }
  } catch (error) {
    console.warn('[default-browser] default_browser_status 失败:', error)
    return null
  }
}

/**
 * 把本应用注册为系统默认浏览器(写 HKCU,幂等),并拉开系统「默认应用」设置页。
 *
 * 为什么不直接"设成默认":Windows 10/11 起**不提供**任何"由程序静默指定自己为默认浏览器"
 * 的接口(那是微软刻意封掉的),唯一路径是注册 ProgID 后让用户在系统设置里点一下。
 * 所以这个函数的终点是"把系统设置页拉起来",而不是"悄悄改掉默认值"。
 *
 * @returns true=已注册且设置页已拉起;false=失败(调用方须提示,别报成功)
 */
export async function openDefaultBrowserSettings(): Promise<boolean> {
  if (!isTauri()) return false
  try {
    await invokeIpc<void>(DESKTOP_COMMANDS.defaultBrowserOpenSettings)
    return true
  } catch (error) {
    console.warn('[default-browser] default_browser_open_settings 失败:', error)
    return false
  }
}

// ================== 窗口控制 ==================

/** 显示主窗口(用于 TS 侧主动唤起,如托盘菜单的 TS 调用)。 */

/**
 * 把主窗口带到前台(更新就绪自动弹提示用)。
 *
 * 只做 show/unminimize/set_focus，不重启、不抢用户点击“立即重启”的决定权；
 * 旧壳未授予 unminimize 权限时该步失败静默忽略，show + set_focus 仍尽力完成。
 */
export async function bringMainWindowToFront(): Promise<void> {
  if (!isTauri()) return
  const label = getCurrentWindow().label
  try {
    await invoke('plugin:window|show', { label })
  } catch (err) {
    console.warn('[window] show failed:', err)
  }
  try {
    await invoke('plugin:window|unminimize', { label })
  } catch {
    // 旧版壳 capabilities 未放行 unminimize：退出最小化这一格不可用，其余两步继续。
  }
  try {
    await invoke('plugin:window|set_focus', { label })
  } catch (err) {
    console.warn('[window] set_focus failed:', err)
  }
}

/** 隐藏主窗口(最小化到托盘)。 */

/** 切换主窗口显示/隐藏(用于全局快捷键的 TS 侧调用,如果需要)。 */

/** 最小化主窗口。非 Tauri 环境静默忽略。 */
export async function minimizeWindow(): Promise<void> {
  if (!isTauri()) return
  const native = await callMainWindowAction('minimize')
  if (native !== null) return
  const label = getCurrentWindow().label
  await invoke('plugin:window|minimize', { label })
}

/**
 * 确认已接住宿主的关窗询问(2026-12-30 立)。
 * 返回 true 表示 Rust 侧确有一条**尚未 ack** 的挂起询问(页面重载丢了事件时,调用方据此补投)。
 */
export async function ackCloseAsk(): Promise<boolean> {
  if (!isTauri()) return false
  try {
    return Boolean(await invoke<boolean>(DESKTOP_COMMANDS.ackCloseAsk))
  } catch {
    // 旧壳没有这条命令:保持旧行为(仅 30s 兜底),不抛错打断事件链
    return false
  }
}

/**
 * 把网页顶栏的深浅上报给**原生窗控按钮**(2026-10-26 立)。
 *
 * 立因:桌面端右上角三个钮由 Rust 分层窗自绘(见 `apps/desktop/src-tauri/src/window_chrome.rs`),
 * 网页侧同名按钮被注入 CSS 隐藏。Rust 只能按加载地址粗判深浅(线上恒判浅底),
 * 用户在应用内切暗色时**结构上看不到** ⇒ 原生侧继续用深字画在深底上,实拍
 * "暗色模式下这几个按钮根本看不清"。命令 `set_caption_button_theme` 早已注册,
 * 但全仓 grep 无任何调用方 —— 这条腿从来没接通过。
 *
 * `darkBg=true` 表示网页顶栏是深底(暗色主题),原生侧改用浅色字 + 深档 hover 底色。
 * 非 Tauri 环境(浏览器)静默忽略;宿主命令失败也不抛(窗控观感不应打断页面)。
 */
export async function setCaptionButtonTheme(darkBg: boolean): Promise<void> {
  if (!isTauri()) return
  try {
    // tauri v2 命令入参按 camelCase 从 JS 侧取(Rust 侧签名是 `dark_bg`,与本仓
    // `absolute:` / `delay:` / `format:` 同一写法);写成 `dark_bg` 会被判「缺参」。
    await invoke(DESKTOP_COMMANDS.setCaptionButtonTheme, {
      label: getCurrentWindow().label,
      darkBg,
    })
  } catch {
    // 宿主未注册/窗口已销毁:保持原生当前档,不制造二次故障
  }
}

/**
 * 模态/全屏遮罩压住顶栏时收起原生窗口三键(2026-12-31 立,李总实报
 * 「右上角三个按钮不分层级,任何界面都高亮最前显示」)。
 *
 * 三键是桌面壳自绘的独立分层窗,天然压在网页所有层之上;网页侧 modal-overlay-watcher
 * 已能判出「全视口模态遮罩正在显示」,这里把该状态同步给壳,让壳整窗隐藏三键,
 * 遮罩关闭再恢复,三键随之落到遮罩同层。非 Tauri / 旧壳静默忽略。
 */
export async function setCaptionButtonsSuppressed(suppressed: boolean): Promise<void> {
  if (!isTauri()) return
  try {
    await invoke(DESKTOP_COMMANDS.setCaptionButtonsSuppressed, {
      label: getCurrentWindow().label,
      suppressed,
    })
  } catch {
    // 宿主未注册该命令(旧壳):保持现状,不影响业务
  }
}

/** 最大化主窗口(已最大化则无变化)。非 Tauri 环境静默忽略。 */

/** 还原最大化窗口。非 Tauri 环境静默忽略。 */

/** 主窗显示态。全屏也算"已展开"——两者都该显示"还原"图标。 */
type WindowDisplayState = 'normal' | 'maximized' | 'fullscreen'

/**
 * 查询主窗显示态(2026-12-10 立,李总实报"全屏/不全屏时图标不切换")。
 * 不能再用 `plugin:window|is_maximized`:Tauri 在无边框主窗上恒报 false,
 * 图标因此永远停在"最大化"那一枚。真相由壳命令 `window_display_state`
 * (Win32 IsZoomed + Tauri 全屏标志)回答。
 */
async function getWindowDisplayState(): Promise<WindowDisplayState> {
  if (!isTauri()) return 'normal'
  try {
    const s = await invokeIpc<string>('window_display_state')
    return s === 'maximized' || s === 'fullscreen' ? s : 'normal'
  } catch {
    // 旧壳没有这条命令:退回"未展开",至少不把图标锁死在还原态。
    return 'normal'
  }
}

/**
 * 主窗三键/最大化切换的原生 Win32 单一入口(2026-12-30 立)。
 * 宿主缺该命令(旧壳)返回 null,调用方回退旧 plugin 命令保持兼容。
 * 为什么不再直接走 plugin:window|toggle_maximize / minimize:主窗由 Win32 原生点亮,
 * tao 进程内 VISIBLE 标志与真实窗口脱节,tao apply_diff 会先 ShowWindow(SW_HIDE)
 * 把窗口藏掉再重写 GWL_STYLE —— 双击顶栏/最大化按钮点一下窗口就"缩回任务栏"。
 */
async function callMainWindowAction(
  action: 'toggle_maximize' | 'minimize' | 'close',
): Promise<boolean | null> {
  if (!isTauri()) return null
  try {
    const result = await invoke<boolean>(DESKTOP_COMMANDS.mainWindowAction, { action })
    return Boolean(result)
  } catch {
    return null
  }
}

/** 切换最大化/还原(双击标题栏等场景)。非 Tauri 环境静默忽略。 */
export async function toggleMaximizeWindow(): Promise<boolean> {
  if (!isTauri()) return false
  const state = await getWindowDisplayState()
  // 真全屏下"还原"语义 = 退出全屏;否则 toggle_maximize 在无边框窗上等于空转。
  if (state === 'fullscreen') {
    await toggleFullscreen()
    return false
  }
  const native = await callMainWindowAction('toggle_maximize')
  if (native !== null) return native
  const label = getCurrentWindow().label
  await invoke('plugin:window|toggle_maximize', { label })
  return (await getWindowDisplayState()) !== 'normal'
}

/** 查询主窗口是否已最大化或全屏。非 Tauri 环境返回 false。 */
export async function isWindowMaximized(): Promise<boolean> {
  if (!isTauri()) return false
  return (await getWindowDisplayState()) !== 'normal'
}

/** 关闭主窗口(实际行为由 Rust 端 on_window_event 决定:最小化到托盘而非退出)。 */
export async function closeWindow(): Promise<void> {
  if (!isTauri()) return
  const native = await callMainWindowAction('close')
  if (native !== null) return
  const label = getCurrentWindow().label
  await invoke('plugin:window|close', { label })
}

/** 启动窗口拖拽(自定义标题栏用,鼠标按下时调用,系统接管移动)。 */
export async function startWindowDrag(): Promise<void> {
  if (!isTauri()) return
  const label = getCurrentWindow().label
  await invoke('plugin:window|start_dragging', { label })
}

/**
 * 启动窗口 resize(P0-1:8 方向边缘缩放,2026-07-27 立)。
 * direction: n/s/e/w/ne/nw/se/sw
 * 非桌面端静默忽略。
 *
 * G-715(2026-09-30):此前是"整块静默吞掉"——最大化/全屏的合理拒绝与真故障(窗口没了、
 * 契约漂了)在账面上同形。现在**按码分派**:`permission` 是宿主有意的策略拒绝 ⇒ 仍静默;
 * 其余档 ⇒ 大声 warn(不抛,免得 pointer 事件里冒出未处理 rejection)。
 */
export async function startResize(
  direction: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
): Promise<void> {
  if (!isTauri()) return
  const label = getCurrentWindow().label
  try {
    await invokeIpc('start_resize', { direction, label })
  } catch (e) {
    // instanceof 只当快路径:模块被打包成两份副本时它会假负 ⇒ 一律还有 toDesktopIpcError 兜底,
    // 而兜底读的是同一个 code 字段(不是文案),分档方向不会 fail-open。
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    const intentionallyRefused = dispatchByIpcCode(err, { permission: () => true }) === true
    if (!intentionallyRefused) {
      console.warn('[window] start_resize 失败:', err.code, err.message)
    }
  }
}

/**
 * 网页驱动的窗口缩放(2026-12-10 立:李总实报"想把上下高度缩窄、往下拉缩小不好使")。
 *
 * 为什么不能再靠壳里的 start_resize:这扇无边框主窗的四条可缩放边**全都够不着** ——
 * 顶边框整条落在屏幕第 -1 行、左右 8px 透明边框和整片客户区都被 WebView 盖住、底边框
 * 压在可用区下面 8px。Windows 的原生量尺循环只认"非客户区"的命中点:同一扇窗上拖顶栏
 * 能起移动循环,而 WM_NCLBUTTONDOWN/HTTOP 与 WM_SYSCOMMAND/SC_SIZE 都起不来缩放循环
 * (拿普通 Chrome 窗做对照同样起不来)。所以热区铺得再宽也没用,只能自己缩。
 *
 * 做法(增量式):按下后只上报"这一次移动了多少"(screenX/screenY 差值 ×
 * devicePixelRatio),由壳命令 `resize_window_by` 自己 GetWindowRect 取当前外框再叠加
 * SetWindowPos。刻意不读 outer_position/outer_size —— 这两条在远程 origin 上实测被拒,
 * 会让人卡在第一个 await 就悄悄回落到那条死掉的原生通道;增量式也让网页完全不碰
 * 边框/DPR 反推。拖动中的增量按 requestAnimationFrame 合并,一帧最多一条 IPC。
 *
 * 旧壳(尚未打包该命令)在首帧失败后自动回落到 start_resize,行为不劣于改造前。
 */
/** 缩放热区只要这三样：原生 MouseEvent 与 React 合成事件都满足，调用点不必转型。 */
type WindowResizeEventLike = {
  preventDefault: () => void
  screenX: number
  screenY: number
}

export function beginWindowResize(
  direction: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
  ev: WindowResizeEventLike,
): void {
  if (!isTauri()) return
  // mousedown 默认会起文本选择/焦点,这里同步拦掉。
  ev.preventDefault()
  const dpr = window.devicePixelRatio || 1
  const startX = ev.screenX
  const startY = ev.screenY
  const west = direction.includes('w')
  const east = direction.includes('e')
  const north = direction.includes('n')
  const south = direction.includes('s')
  // consumed = 已交给壳的累计增量;pending = 还没发出去的差额(= 累计位移 - 已发)。
  let consumedDx = 0
  let consumedDy = 0
  let pendingDx = 0
  let pendingDy = 0
  let raf = 0
  let inFlight = false
  const ac = new AbortController()

  const schedule = () => {
    if (raf || ac.signal.aborted) return
    raf = requestAnimationFrame(() => {
      raf = 0
      void flush()
    })
  }

  const flush = async () => {
    if (inFlight || ac.signal.aborted) return
    const dx = pendingDx
    const dy = pendingDy
    if (dx === 0 && dy === 0) return
    pendingDx = 0
    pendingDy = 0
    consumedDx += dx
    consumedDy += dy
    inFlight = true
    try {
      await invokeIpc('resize_window_by', { direction, dx, dy })
    } catch (e) {
      ac.abort()
      const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
      console.warn('[window] resize_window_by 失败,回落 start_resize:', err.code, err.message)
      void startResize(direction)
    } finally {
      inFlight = false
      if (!ac.signal.aborted && (pendingDx !== 0 || pendingDy !== 0)) schedule()
    }
  }

  const onMove = (e: MouseEvent) => {
    if ((e.buttons & 1) === 0) {
      ac.abort()
      return
    }
    const totalDx = Math.round((e.screenX - startX) * dpr)
    const totalDy = Math.round((e.screenY - startY) * dpr)
    if (west || east) pendingDx = totalDx - consumedDx
    if (north || south) pendingDy = totalDy - consumedDy
    if (pendingDx !== 0 || pendingDy !== 0) schedule()
  }

  window.addEventListener('mousemove', onMove, { capture: true, signal: ac.signal })
  window.addEventListener('mouseup', () => ac.abort(), { capture: true, signal: ac.signal })
}

/**
 * 切换窗口全屏状态(P2:桌面端标配,2026-07-27 立)。
 * @returns 切换后的全屏状态(true=全屏,false=窗口模式)
 */
export async function toggleFullscreen(): Promise<boolean> {
  if (!isTauri()) return false
  return invokeIpc<boolean>('toggle_fullscreen')
}

/**
 * 切换窗口置顶状态(P2:AI 对话悬浮场景,2026-07-27 立)。
 * @returns 切换后的置顶状态(true=置顶,false=普通)
 */
export async function toggleAlwaysOnTop(): Promise<boolean> {
  if (!isTauri()) return false
  return invokeIpc<boolean>('toggle_always_on_top')
}

/**
 * 监听窗口最大化状态变化(P0-2:最大化按钮图标切换,2026-07-27 立)。
 *
 * 2026-07-28 修复内存泄漏:
 * - 原实现 cleanup 时若 Promise 未 resolve,unlisten 仍为 undefined → 监听器泄漏
 * - 现用 ref 跟踪 Promise + cancelled flag,cleanup 时正确取消订阅
 * - 加 100ms throttle 避免频繁拖动产生大量 IPC 调用
 *
 * 返回同步清理函数。非桌面端返回 no-op。
 */
export function onMaximizeChange(callback: (maximized: boolean) => void): () => void {
  if (!isTauri()) return () => {}
  const win = getCurrentWindow()
  let cancelled = false
  let unlistenFn: (() => void) | null = null
  let lastInvokeAt = 0
  const THROTTLE_MS = 100

  const promise = win.onResized(async () => {
    if (cancelled) return
    const now = Date.now()
    if (now - lastInvokeAt < THROTTLE_MS) return
    lastInvokeAt = now
    try {
      // 2026-12-31:plugin:window|is_maximized 在无边框主窗上会滞后/误报(false),
      // 监听 Resized 更新图标必须问壳命令 window_display_state(Win32 IsZoomed 真值);
      // 只有老壳没有这条命令时才退回插件 API。
      let max: boolean
      try {
        const state = await invokeIpc<string>('window_display_state')
        max = state === 'maximized' || state === 'fullscreen'
      } catch {
        max = await win.isMaximized()
      }
      if (!cancelled) callback(max)
    } catch {
      /* ignore */
    }
  })

  promise.then((fn: () => void) => {
    if (cancelled) {
      // cleanup 已先于 Promise resolve 调用 → 立即取消订阅
      try {
        fn()
      } catch {
        /* ignore */
      }
    } else {
      unlistenFn = fn
    }
  })

  return () => {
    cancelled = true
    if (unlistenFn) {
      try {
        unlistenFn()
      } catch {
        /* ignore */
      }
      unlistenFn = null
    }
  }
}

/**
 * 监听窗口系统焦点变化(2026-09-22 立:桌面端 decorations:false 时窗口失焦,
 * 自绘的 Min/Max/Close 三按钮要降亮为"非活动态",对齐 Windows caption 语义)。
 *
 * 与 onMaximizeChange 不同,**刻意不加节流** —— 切窗时必须立刻变暗,
 * 节流会让用户先看到"别的窗口已激活、本窗口按钮还全亮"的错觉。
 * 清理逻辑沿用 2026-07-28 的 cancelled flag + unlisten 泄漏兜底模板。
 *
 * 双通道,缺一不可:
 * - `desktop-window-focus`:Rust 在 WindowEvent::Focused 里显式 emit。**这是主通道** ——
 *   真机实测薄壳加载远程 URL(https://www.aizhs.top)时内核自带的 tauri://focus|blur 收不到,
 *   聚焦/失焦两态像素逐字相同;而 desktop-* 这条应用层通道已被托盘菜单验证可用。
 * - `onFocusChanged`:内核事件,留作兜底(若某版本可用即生效;两路同值重复回调无害)。
 *
 * 返回同步清理函数。非桌面端返回 no-op。
 */
export function onWindowFocusChange(callback: (focused: boolean) => void): () => void {
  if (!isTauri()) return () => {}
  const win = getCurrentWindow()
  let cancelled = false
  const cleanups: Array<() => void> = []

  const track = (promise: Promise<() => void>) => {
    promise
      .then((fn) => {
        // cleanup 已先于 Promise resolve → 立即取消订阅,不留悬挂监听
        if (cancelled) fn()
        else cleanups.push(fn)
      })
      .catch(() => {
        /* 单个通道注册失败不影响另一通道 */
      })
  }

  track(win.listen<boolean>('desktop-window-focus', ({ payload }) => callback(payload)))
  track(win.onFocusChanged(({ payload }) => callback(payload)))

  return () => {
    cancelled = true
    for (const fn of cleanups.splice(0)) {
      try {
        fn()
      } catch {
        /* ignore */
      }
    }
  }
}

/**
 * 当前窗口是否持有系统焦点(用于挂载时取初值,事件只报变化不报现状)。
 * 失败/非桌面端一律返回 true:主窗口以 visible:false 创建、由 auto_refresh 才 show,
 * 拿不到结论时宁可"亮着"也不要一打开就死灰。
 */
export async function isWindowFocused(): Promise<boolean> {
  if (!isTauri()) return true
  try {
    return await getCurrentWindow().isFocused()
  } catch {
    return true
  }
}

/**
 * 获取系统主题(P1-7:主题跟随,2026-07-27 立)。
 * 返回 'light' | 'dark' | undefined(非 Tauri 或失败)。
 * 2026-08-16 修复:此前 invoke('plugin:os|theme') 命令不存在(tauri-plugin-os
 * 无 theme 命令,theme 是 window API),catch 后恒 undefined → 主题跟随从未生效。
 * 改用 getCurrentWindow().theme()。
 */
export async function getSystemTheme(): Promise<'light' | 'dark' | undefined> {
  if (!isTauri()) return undefined
  try {
    const theme = await getCurrentWindow().theme()
    return theme ?? undefined
  } catch {
    return undefined
  }
}

/**
 * 监听系统主题变化(P1-7:主题跟随,2026-07-27 立)。
 * 返回同步清理函数。非桌面端返回 no-op。
 */
export function onSystemThemeChange(callback: (theme: 'light' | 'dark') => void): () => void {
  if (!isTauri()) return () => {}
  const win = getCurrentWindow()
  // 2026-08-16 修复竞态:cleanup 先于 onThemeChanged Promise resolve 时,
  // unlisten 仍为 undefined 会泄漏监听器(pendingPromise 模式,与 useDesktopEvents 一致)。
  let cancelled = false
  let unlisten: (() => void) | undefined
  win
    .onThemeChanged(async () => {
      const theme = await getSystemTheme()
      if (theme) callback(theme)
    })
    .then((fn: () => void) => {
      if (cancelled) {
        fn()
      } else {
        unlisten = fn
      }
    })
  return () => {
    cancelled = true
    unlisten?.()
  }
}

// ================== 应用信息 ==================

export interface DesktopAppInfo {
  name: string
  version: string
  platform: string
}

/** 获取客户端应用信息(名称/版本/平台)。非 Tauri 环境返回 null。 */
export async function getDesktopAppInfo(): Promise<DesktopAppInfo | null> {
  if (!isTauri()) return null
  try {
    return await invoke<DesktopAppInfo>('get_app_info')
  } catch {
    return null
  }
}

// ================== 外部链接 ==================

/**
 * 打开外部 URL(2026-08-01 立,SSO deep-link 闭环 outbound 入口)。
 *
 * Desktop(Tauri webview)中用 shell plugin 的 open() 唤起系统默认浏览器,
 * 用于 SSO 登录等需要在外部浏览器完成的流程。
 * 非桌面端(普通浏览器)用 window.open 新开标签页。
 *
 * Rust 端 tauri_plugin_shell 已在 lib.rs 注册,
 * capabilities/default.json 已授权 shell:allow-open。
 *
 * 桌面端失败(IPC 异常 / 5s 无响应)返回 false,由调用方给出可见提示;
 * 不回落 window.open —— 那会在应用内开窗,不是用户的默认浏览器。
 */
export async function openExternalUrl(url: string, windowName = '_blank'): Promise<boolean> {
  if (!isTauri()) {
    // 2026-09-16:① 返回是否真的打开 —— 浏览器会拦截"非用户手势"的 window.open,
    // 调用方需据此给用户明确提示;② 支持传 windowName 复用同一标签(批量队列只用一个
    // 标签轮流导航,既符合"排队扫码"的语义,也避开后续打开被拦截)。
    return window.open(url, windowName) !== null
  }
  try {
    // shell 插件 v2 的 open 命令参数名是 `path`,传 `{url}` 必报
    // "invalid args: command open missing required key path"。
    // invoke 若挂起(IPC 通道死/webview 半死态)则 await 永不返回,
    // 竞速 5s 超时:超时按失败返回 false,绝不把用户留在"无反馈"里。
    await Promise.race([
      invoke('plugin:shell|open', { path: url }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('shell open timeout (5s)')), 5_000),
      ),
    ])
    return true
  } catch (e) {
    console.warn('[shell] open failed:', e)
    return false
  }
}

/**
 * 在项目内嵌浏览器窗里打开地址(与 Rust `embedded_browser_open` 逐参对齐)。
 *
 * 2026-10-16 立:桌面端"浏览器里登录"统一走项目内嵌 WebView2 窗(不再依赖本机
 * Chrome 与 CDP 端口),同 label 复用已建窗并导航;非桌面环境回落到 window.open。
 * 失败返回错误文案(不抛,交给调用方提示)。
 */
export async function openEmbeddedBrowser(url: string, title?: string): Promise<string | null> {
  if (!isTauri()) {
    window.open(url, '_blank')
    return null
  }
  try {
    await invokeIpc<null>('embedded_browser_open', { url, title: title ?? null })
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] open failed:', err.code, err.message)
    return err.message
  }
}

/**
 * 右侧工作区「停靠浏览器」矩形(CSS px,等于 Tauri 逻辑像素)。
 * 由前端量 `[data-ihui-dock-host]` 的 getBoundingClientRect 得到。
 */
interface DockedBrowserRect {
  x: number
  y: number
  width: number
  height: number
  /** 内容区底部圆角（CSS px）。原生侧按它裁剪宿主窗口的下两角，上两角保持直角。 */
  radius?: number
  /** 盖在停靠宿主之上的 HTML 浮层矩形；原生侧用窗口区域把它们从子窗里挖掉。 */
  occluders?: Array<[number, number, number, number]>
}

/**
 * 在**右侧工作区的浏览器 Tab 里**打开网页(2026-10-24 立):桌面端把一个原生
 * WebView2 子 webview 按 `rect` 铺在工作面板内容区上 —— 与 iframe/代理/CDP 不同,
 * 它是本机 webview,cookie 落在本进程 cookie store,登录后可由探针直接读取。
 *
 * 非桌面环境返回错误文案(调用方自己要兜底:这条通道只存在于桌面端)。
 * 失败返回文案不抛(与 openEmbeddedBrowser 同约定)。
 */
export async function openDockedBrowser(
  url: string,
  rect: DockedBrowserRect,
  /** 是否把 `url` 当作导航目标。切回「浏览器」页面标签时传 false:
   *  会话还在、用户停在哪个页面就回到哪个页面,不退回页面标签里记的初始 URL。 */
  navigate = true,
): Promise<string | null> {
  if (!isTauri()) return '仅桌面端支持工作区内置浏览器'
  try {
    await invokeDockIpc<null>('embedded_browser_dock_open', {
      url,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      radius: rect.radius,
      navigate,
    })
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    // 同名 webview 已存在 ⇒ 并发/重复触发(轮询与布局采样会同时打进来)。
    // Rust 侧 `add_child` 对已存在的 label 直接报错,而浏览器其实已经开好:
    // 这里退化成「只校正矩形」,把重复调用当成功,避免一次竞态就把整条流程判死。
    if (/already exists/i.test(err.message)) {
      await setDockedBrowserBounds(rect)
      return null
    }
    console.warn('[embedded-browser] dock open failed:', err.code, err.message)
    return err.message
  }
}

/** 跟随工作面板布局变化调整停靠浏览器矩形;未打开时静默成功。 */
let dockBoundsOccludersSupported = true
export async function setDockedBrowserBounds(rect: DockedBrowserRect): Promise<void> {
  if (!isTauri()) return
  const legacyPayload = {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    radius: rect.radius,
  }
  if (dockBoundsOccludersSupported) {
    try {
      await invokeDockIpc<null>('embedded_browser_dock_bounds', {
        ...legacyPayload,
        occluders: rect.occluders ?? [],
      })
      return
    } catch (first) {
      // 旧桌面端不认识 occluders 参数：退回旧契约再试一次，保证几何同步不被打断。
      try {
        await invokeDockIpc<null>('embedded_browser_dock_bounds', legacyPayload)
        dockBoundsOccludersSupported = false
        return
      } catch {
        const err = first instanceof DesktopIpcError ? first : toDesktopIpcError(first)
        console.warn('[embedded-browser] dock bounds failed:', err.code, err.message)
        return
      }
    }
  }
  try {
    await invokeDockIpc<null>('embedded_browser_dock_bounds', legacyPayload)
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] dock bounds failed:', err.code, err.message)
  }
}

/**
 * 收起停靠浏览器:隐藏 + 冻结全部标签 webview,**不销毁**。
 * 切到工作区别的页面标签走这里;切回来时多标签、滚动位置、表单都还在。
 */
export async function closeDockedBrowser(): Promise<void> {
  if (!isTauri()) return
  try {
    await invokeDockIpc<null>('embedded_browser_dock_close')
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] dock close failed:', err.code, err.message)
  }
}

/** 彻底销毁停靠浏览器(关掉「浏览器」页面标签时用);再次使用会重建。 */
export async function destroyDockedBrowser(): Promise<void> {
  if (!isTauri()) return
  try {
    await invokeDockIpc<null>('embedded_browser_dock_destroy')
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] dock destroy failed:', err.code, err.message)
  }
}

/**
 * 应用上架平台:打开/聚焦某个账号的独立登录窗。
 * 每账号一个 WebView2 data_directory,登录态落盘且互不覆盖;返回错误文案(成功 null)。
 */
export async function openStoreAccountBrowser(
  url: string,
  profileKey: string,
  title: string,
  options?: {
    /** 商店平台码;有本机登录态种子时按它取对应条目 */
    platformCode?: string
    /** 页面自身会请求的 API 主机(跨域也抓,含请求头/参数名) */
    apiHosts?: readonly string[]
    /** 已验证的会话入口;识别不到心跳时先用它 */
    keepaliveHint?: string
  },
): Promise<string | null> {
  if (!isTauri()) return '仅桌面端支持独立账号窗口'
  try {
    await invokeIpc<null>('store_account_open', {
      url,
      profileKey,
      title,
      platformCode: options?.platformCode ?? null,
      apiHosts: options?.apiHosts ?? [],
      keepaliveHint: options?.keepaliveHint ?? null,
    })
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return toFriendlyOr(err, '打开账号登录窗失败')
  }
}

/** 读取某商店账号登录窗的当前 URL;窗口未打开或非桌面端返回 null。 */
export async function storeAccountBrowserUrl(profileKey: string): Promise<string | null> {
  if (!isTauri()) return null
  try {
    return await invokeIpc<string | null>('store_account_url', { profileKey })
  } catch {
    return null
  }
}

/** 商店账号 Cookie 登录态摘要(Rust 只回统计与到期时间,不回 Cookie 值) */
export interface StoreCookieSummary {
  total: number
  sessionCookies: number
  persistentCookies: number
  httpOnlySessionCookies: number
  httpOnlyPersistentCookies: number
  /** Unix 秒;没有未过期持久 Cookie 时为 null */
  earliestExpiry: number | null
  latestExpiry: number | null
}

/** 读取某商店账号独立 profile 的 Cookie 登录态摘要;窗口未打开或非桌面端返回 null。 */
export async function storeAccountSession(profileKey: string): Promise<StoreCookieSummary | null> {
  if (!isTauri()) return null
  try {
    return await invokeIpc<StoreCookieSummary | null>('store_account_session', { profileKey })
  } catch {
    return null
  }
}

/** 读取页面脚本识别出的平台心跳/保活接口(path+query);未识别或窗口未打开返回 null。 */
export async function storeAccountKeepaliveTarget(profileKey: string): Promise<string | null> {
  if (!isTauri()) return null
  try {
    return await invokeIpc<string | null>('store_account_keepalive_target', { profileKey })
  } catch {
    return null
  }
}

interface StoreProbeHeader {
  name: string
  /** 敏感头已脱敏(****后四位),非敏感头原样 */
  value: string
}

export interface StoreProbeRow {
  method: string
  path: string
  count: number
  headers: StoreProbeHeader[]
  /** 只回请求体参数名,不回值 */
  bodyKeys: string[]
  /** GET 才允许自动保活重放;POST 等只展示不重放 */
  replaySafe: boolean
}

export interface StoreProbeReport {
  /** 当前选中的保活接口(path+query,敏感参数已脱敏) */
  target: string | null
  /** learned = 页面运行中识别到的高频 GET;hint = 平台注册表预置入口 */
  targetSource?: 'learned' | 'hint' | null
  rows: StoreProbeRow[]
}

/** 读取账号窗口的网络分析报告(方法/路径/查询/请求头脱敏/请求体参数名)。 */
export async function storeAccountProbe(profileKey: string): Promise<StoreProbeReport | null> {
  if (!isTauri()) return null
  // 不吞错:旧桌面端没有这个命令时,调用方要能把"客户端太旧"和"还没抓到请求"区分开
  return await invokeIpc<StoreProbeReport | null>('store_account_probe', { profileKey })
}

/**
 * 工作面板工具条 → 停靠浏览器(2026-10-24)。
 * 停靠档是 OS 级子 webview,store 里 iframe/代理那套导航对它无效,必须直连原生命令。
 * 返回错误文案(成功/未打开均为 null),调用方负责提示。
 */
/**
 * 停靠浏览器专用通道(2026-12-03)。
 *
 * 不吃 `invokeIpc` 的桥握手闸:当前安装的桌面壳(1.28.5)的 native bridge 清单只登记了
 * 20 个命令,`embedded_browser_dock_*` 这一族**不在清单里** —— 命令本身实现可用,
 * 只是没写进 manifest ⇒ 握手判 command-mismatch ⇒ `featuresEnabled=false` ⇒ 整族调用
 * 被统一拒绝。表现就是"AI 已经开了浏览器,但顶部没有「浏览器」页签、工作区也不展开"。
 *
 * 这一族的语义全是"拿不到就当没有"的可选能力(读标签列表 / 切标签 / 取收藏历史),
 * 每个调用点自己 catch 后回落空值,不会造成"点了没反应"的静默死路,因此允许绕过握手闸。
 * 其它桌面命令仍走 `invokeIpc`,不放宽。
 */
async function invokeDockIpc<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauri()) throw new Error('仅桌面端支持工作区内置浏览器')
  try {
    return await invoke<T>(cmd, args)
  } catch (e) {
    throw toDesktopIpcError(e)
  }
}

async function invokeDockAction(
  command: string,
  args?: Record<string, unknown>,
): Promise<string | null> {
  if (!isTauri()) return '仅桌面端支持工作区内置浏览器'
  try {
    await invokeDockIpc<null>(command, args)
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn(`[embedded-browser] ${command} failed:`, err.code, err.message)
    return err.message
  }
}

export function dockedBrowserNavigate(url: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_navigate', { url })
}

export function dockedBrowserBack(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_back')
}

export function dockedBrowserForward(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_forward')
}

export function dockedBrowserReload(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_reload')
}

/** 强制刷新：本次导航忽略 HTTP 缓存（不删除磁盘缓存，也不影响其他标签）。 */
export function dockedBrowserHardReload(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_hard_reload')
}

/**
 * 修复页面:清磁盘缓存(不动 Cookie/登录态)后重载当前标签。
 * 2026-12-10 真机事故:标签 profile 的 HTTP 缓存损坏会让页面永远停在 loading、
 * 整页白且刷新无效;这条是给用户的确定出口,与原生侧 12 秒自动自愈同一能力。
 */
export function dockedBrowserRepair(): Promise<string | null> {
  return invokeDockAction(DESKTOP_COMMANDS.embeddedBrowserDockRepair)
}

export function dockedBrowserStop(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_stop')
}

export function dockedBrowserHome(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_home')
}

/** 元素点选开关(与独立窗口同一份 PICK_JS;结果走 embedded-browser://element-picked)。 */
export function dockedBrowserPick(on: boolean): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_pick', { enabled: on })
}

export function dockedBrowserDevtools(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_devtools')
}

/** 停靠浏览器用户缩放（真实浏览器能力）：in/out/reset/get，返回百分比倍率。 */
export async function dockedBrowserZoom(
  action: 'in' | 'out' | 'reset' | 'get',
): Promise<number | null> {
  if (!isTauri()) return null
  try {
    return await invokeDockIpc<number>('embedded_browser_dock_zoom', { action })
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] zoom failed:', err.code, err.message)
    return null
  }
}

/** 停靠浏览器页内查找：返回命中总数与当前序号；空文本清除高亮。 */
interface DockedFindResult {
  count: number
  index: number
  fallback?: boolean
}

export async function dockedBrowserFind(
  text: string,
  forward = true,
  matchCase = false,
): Promise<DockedFindResult | null> {
  if (!isTauri()) return null
  try {
    return await invokeDockIpc<DockedFindResult>('embedded_browser_dock_find', {
      text,
      forward,
      matchCase,
    })
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] find failed:', err.code, err.message)
    return null
  }
}

/** 停靠浏览器下载记录（原生接管 DownloadStarting 后推送）。 */
export interface DockDownload {
  id: string
  tabId: number
  url: string
  fileName: string
  path: string
  total: number
  received: number
  state: 'progress' | 'completed' | 'interrupted' | string
  paused?: boolean
}

export async function getDockedBrowserDownloads(): Promise<DockDownload[]> {
  if (!isTauri()) return []
  try {
    const r = await invokeDockIpc<{ downloads: DockDownload[] }>('embedded_browser_dock_downloads')
    return r?.downloads ?? []
  } catch {
    return []
  }
}

/** 清空已结束的下载记录（进行中的任务保留）。 */
export function clearDockedBrowserDownloads(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_downloads_clear')
}

/** 暂停 / 继续 / 取消某个下载任务。 */
export function controlDockedBrowserDownload(
  id: string,
  action: 'pause' | 'resume' | 'cancel',
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_download_action', { id, action })
}

export function openDockedBrowserDownload(path: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_open_download', { path })
}

export function revealDockedBrowserDownload(path: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_reveal_download', { path })
}

/** 下载另存为：复制到用户选择的新路径，成功返回 null，失败返回错误文案。 */
export async function saveDockedBrowserDownloadAs(
  source: string,
  target: string,
): Promise<string | null> {
  if (!isTauri()) return '仅桌面端支持下载另存为'
  try {
    await invokeDockIpc<string>('embedded_browser_dock_save_file_as', { source, target })
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return err.message
  }
}

/**
 * 把 base64 数据写到本地文件（页面截图落盘、归档解压/另存共用唯一本机写入出口）。
 * 底层复用已上线的 embedded_browser_dock_save_base64：自动建父目录、无大小上限。
 */
export async function saveLocalBase64File(
  path: string,
  dataBase64: string,
): Promise<string | null> {
  if (!isTauri()) return '仅桌面端支持保存本机文件'
  try {
    await invokeDockIpc<string>('embedded_browser_dock_save_base64', { path, dataBase64 })
    return null
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return err.message
  }
}

/** 把 base64 数据写到本地文件（页面截图落盘）；兼容旧调用名，委托唯一实现。 */
export async function saveDockedBrowserBase64(
  path: string,
  dataBase64: string,
): Promise<string | null> {
  return saveLocalBase64File(path, dataBase64)
}

/** 读取当前页渲染后的 HTML 源码；失败返回 null。 */
export async function getDockedBrowserPageSource(): Promise<string | null> {
  if (!isTauri()) return null
  try {
    return await invokeDockIpc<string>('embedded_browser_dock_page_source')
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] page source failed:', err.code, err.message)
    return null
  }
}

/** 当前页上下文（“发送到对话”用）：标题、网址、简介、选区与正文摘录。 */
export interface DockedBrowserPageContext {
  title?: string
  url?: string
  description?: string
  selection?: string
  text?: string
  reader?: boolean
}

/** 读取当前页上下文；失败返回错误文案。 */
export async function getDockedBrowserPageContext(): Promise<{
  ok: boolean
  context?: DockedBrowserPageContext
  error?: string
}> {
  if (!isTauri()) return { ok: false, error: '仅桌面端支持发送页面内容' }
  try {
    const context = await invokeDockIpc<DockedBrowserPageContext>(
      'embedded_browser_dock_page_context',
    )
    return { ok: true, context: context ?? {} }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, error: toUserFriendlyMessage(err) }
  }
}

/** 抓取当前停靠页截图（页面工具用，与 AI 控制权状态无关）。 */
export async function captureDockedBrowserScreenshot(): Promise<{
  ok: boolean
  screenshot?: string
  error?: string
  blank?: boolean
}> {
  if (!isTauri()) return { ok: false, error: '仅桌面端支持页面截图' }
  try {
    const res = await invokeDockIpc<{ screenshot?: string; blank?: boolean }>(
      'embedded_browser_dock_screenshot',
    )
    const screenshot = typeof res?.screenshot === 'string' ? res.screenshot : ''
    if (!screenshot) return { ok: false, error: '截图为空' }
    return { ok: true, screenshot, blank: res.blank === true }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, error: toUserFriendlyMessage(err) }
  }
}

/** 截取当前停靠页整页长截图并保存到下载目录，返回真实文件路径与尺寸。 */
export async function captureDockedBrowserFullScreenshot(): Promise<{
  ok: boolean
  path?: string
  width?: number
  height?: number
  truncated?: boolean
  error?: string
}> {
  if (!isTauri()) return { ok: false, error: '仅桌面端支持整页长截图' }
  try {
    const res = await invokeDockIpc<{
      path?: string
      width?: number
      height?: number
      truncated?: boolean
    }>('embedded_browser_dock_full_screenshot')
    const path = typeof res?.path === 'string' ? res.path : ''
    if (!path) return { ok: false, error: '整页截图保存路径为空' }
    return {
      ok: true,
      path,
      width: typeof res.width === 'number' ? res.width : undefined,
      height: typeof res.height === 'number' ? res.height : undefined,
      truncated: Boolean(res.truncated),
    }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, error: toUserFriendlyMessage(err) }
  }
}

/** 选中当前停靠页全部内容：输入框聚焦时选中输入框，否则选中整页正文。 */
export function dockedBrowserSelectAll(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_select_all')
}

/** 把当前页 HTML 保存到指定路径。 */
export function saveDockedBrowserPage(path: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_save_page', { path })
}

/** 把当前页正文转成 Markdown 并写入指定 .md 文件。 */
export async function saveDockedBrowserMarkdown(
  path: string,
): Promise<{ ok: boolean; chars: number; error?: string }> {
  try {
    const res = await embeddedBrowserAgent('page_markdown', {
      saveTo: path,
      mode: 'article',
      frontMatter: true,
      maxChars: 2000,
    })
    const ok = res?.ok !== false
    return {
      ok,
      chars: typeof res?.chars === 'number' ? res.chars : Number(res?.chars) || 0,
      error: ok ? undefined : String(res?.error || '导出 Markdown 失败'),
    }
  } catch (e) {
    return { ok: false, chars: 0, error: e instanceof Error ? toUserFriendlyMessage(e) : String(e) }
  }
}

interface DockedBrowserSessionResult {
  ok: boolean
  operation?: 'export' | 'import'
  scope?: string
  cookieCount?: number
  cookiesExpired?: number
  localStorageCount?: number
  sessionStorageCount?: number
  localStorageFailed?: number
  sessionStorageFailed?: number
  partial?: boolean
  savedTo?: string
  code?: string
  error?: string
}

function toSessionResult(
  res: Record<string, unknown>,
  operation: 'export' | 'import',
): DockedBrowserSessionResult {
  const ok = res?.ok !== false
  const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0)
  return {
    ok,
    operation,
    scope: typeof res?.scope === 'string' ? res.scope : undefined,
    cookieCount: num(res?.cookieCount),
    cookiesExpired: num(res?.cookiesExpired),
    localStorageCount: num(res?.localStorageCount),
    sessionStorageCount: num(res?.sessionStorageCount),
    localStorageFailed: num(res?.localStorageFailed),
    sessionStorageFailed: num(res?.sessionStorageFailed),
    partial: res?.partial === true,
    savedTo: typeof res?.savedTo === 'string' ? res.savedTo : undefined,
    code: typeof res?.code === 'string' ? res.code : undefined,
    error: ok
      ? undefined
      : String(res?.error || (operation === 'export' ? '导出登录态失败' : '导入登录态失败')),
  }
}

/** 把当前站点登录态（Cookie 含 HttpOnly、localStorage、sessionStorage）导出到 JSON 文件。 */
export async function saveDockedBrowserSession(
  path: string,
): Promise<DockedBrowserSessionResult> {
  try {
    const res = await embeddedBrowserAgent('session', {
      operation: 'export',
      path,
      scope: 'site',
    })
    return toSessionResult(res, 'export')
  } catch (e) {
    return {
      ok: false,
      operation: 'export',
      error: toFriendlyOr(e, '导出失败'),
    }
  }
}

/** 从 JSON 快照恢复当前站点登录态（Cookie 含 HttpOnly、localStorage、sessionStorage）。 */
export async function importDockedBrowserSession(
  path: string,
): Promise<DockedBrowserSessionResult> {
  try {
    const res = await embeddedBrowserAgent('session', {
      operation: 'import',
      path,
      replace: false,
    })
    return toSessionResult(res, 'import')
  } catch (e) {
    return {
      ok: false,
      operation: 'import',
      error: toFriendlyOr(e, '导入失败'),
    }
  }
}

interface DockedBrowserReaderLabels {
  title?: string
  exit?: string
  empty?: string
  fontSmaller?: string
  fontLarger?: string
}

/** 切换当前页阅读模式；返回切换后的开关状态。 */
export async function dockedBrowserReaderMode(options?: {
  labels?: DockedBrowserReaderLabels
  dark?: boolean
}): Promise<{
  ok: boolean
  on: boolean
  error?: string
}> {
  if (!isTauri()) return { ok: false, on: false, error: '仅桌面端支持阅读模式' }
  try {
    const on = await invokeDockIpc<boolean>('embedded_browser_dock_reader_mode', {
      labels: options?.labels ?? null,
      dark: options?.dark ?? null,
    })
    return { ok: true, on: Boolean(on) }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, on: false, error: toUserFriendlyMessage(err) }
  }
}

/** 读取当前站点是否处于移动版网页模式。 */
export async function getDockedBrowserSiteMode(): Promise<{
  host: string
  mobile: boolean
}> {
  if (!isTauri()) return { host: '', mobile: false }
  try {
    const res = await invokeDockIpc<{ host?: string; mobile?: boolean }>(
      'embedded_browser_dock_get_site_mode',
    )
    return {
      host: typeof res?.host === 'string' ? res.host : '',
      mobile: Boolean(res?.mobile),
    }
  } catch {
    return { host: '', mobile: false }
  }
}

/** 切换当前站点为移动版/桌面版网页，后端会按站点记住并重载页面。 */
export async function setDockedBrowserSiteMode(mobile: boolean): Promise<{
  host: string
  mobile: boolean
  error?: string
}> {
  if (!isTauri()) return { host: '', mobile, error: '仅桌面端支持切换移动版/桌面版网页' }
  try {
    const res = await invokeDockIpc<{ host?: string; mobile?: boolean }>(
      'embedded_browser_dock_set_site_mode',
      { mobile },
    )
    return {
      host: typeof res?.host === 'string' ? res.host : '',
      mobile: Boolean(res?.mobile),
    }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { host: '', mobile: !mobile, error: toUserFriendlyMessage(err) }
  }
}

/** 按界面语言切换当前页整页翻译：首次调用翻译，再次调用恢复原文。 */
export async function dockedBrowserTranslatePage(targetLang: string): Promise<{
  state: 'restored' | 'translated' | 'noop'
  count: number
  total: number
  truncated: boolean
  target: string
  error?: string
}> {
  if (!isTauri()) {
    return {
      state: 'noop',
      count: 0,
      total: 0,
      truncated: false,
      target: targetLang,
      error: '仅桌面端支持页面翻译',
    }
  }
  try {
    const res = await invokeDockIpc<{
      state?: string
      count?: number
      total?: number
      truncated?: boolean
      target?: string
    }>('embedded_browser_dock_translate_page', { targetLang })
    const state = res?.state === 'restored' || res?.state === 'translated' ? res.state : 'noop'
    return {
      state,
      count: Number(res?.count ?? 0),
      total: Number(res?.total ?? 0),
      truncated: Boolean(res?.truncated),
      target: typeof res?.target === 'string' ? res.target : targetLang,
    }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return {
      state: 'noop',
      count: 0,
      total: 0,
      truncated: false,
      target: targetLang,
      error: err.message,
    }
  }
}

/** 单个标签状态操作：静音 / 固定。 */
export function dockedBrowserTabAction(
  id: number,
  action: 'mute' | 'unmute' | 'toggle-mute' | 'pin' | 'unpin' | 'toggle-pin',
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_tab_action', { id, action })
}

/** 打开系统打印预览（含“另存为 PDF”）。 */
export function dockedBrowserPrint(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_print')
}

/** 站点权限面板数据。 */
interface DockedBrowserPermissionSite {
  origin: string
  permissions: Record<string, boolean>
}

export interface DockedBrowserPermissions {
  origin: string
  permissions: Record<string, boolean>
  sites?: DockedBrowserPermissionSite[]
}

export async function getDockedBrowserPermissions(): Promise<DockedBrowserPermissions | null> {
  if (!isTauri()) return null
  try {
    return await invokeDockIpc<DockedBrowserPermissions>('embedded_browser_dock_permissions')
  } catch {
    return null
  }
}

export function setDockedBrowserPermission(
  origin: string,
  kind: string,
  allowed: boolean,
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_permission_set', { origin, kind, allowed })
}

/** 清除某个站点或全部站点的权限记忆（不传 origin 表示全部清除）。 */
export function clearDockedBrowserPermissions(origin?: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_permission_clear', origin ? { origin } : {})
}

/** 清除停靠浏览器 Cookie 与站点数据（本地存储/IndexedDB/Cache Storage/Service Worker），成功后重载当前页。 */
export function clearDockedBrowserSiteData(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_clear_site_data')
}

/** 清除停靠浏览器已保存的表单自动填充与密码，不影响 Cookie、登录态、书签与历史。 */
export function clearDockedBrowserAutofill(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_clear_autofill')
}

/** 停靠浏览器已保存的一条登录账号（不直接带出密码明文）。 */
export interface DockSavedPassword {
  id: number
  originUrl: string
  username: string
  lastUsedMs?: number | null
}

/** 停靠浏览器已保存的一条表单自动填充记录。 */
export interface DockSavedAutofill {
  name: string
  value: string
  count: number
  lastUsedMs?: number | null
}

/** 列出停靠浏览器已保存的密码与自动填充记录（仅桌面端支持）。 */
export async function listDockedBrowserSavedData(): Promise<{
  ok: boolean
  passwords: DockSavedPassword[]
  autofill: DockSavedAutofill[]
  error?: string
}> {
  if (!isTauri()) {
    return { ok: false, passwords: [], autofill: [], error: '仅桌面端支持管理已保存数据' }
  }
  try {
    const res = await invokeDockIpc<{
      passwords?: DockSavedPassword[]
      autofill?: DockSavedAutofill[]
    }>('embedded_browser_dock_saved_data_list')
    return {
      ok: true,
      passwords: Array.isArray(res?.passwords) ? res.passwords : [],
      autofill: Array.isArray(res?.autofill) ? res.autofill : [],
    }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, passwords: [], autofill: [], error: toUserFriendlyMessage(err) }
  }
}

/** 明文查看某条已保存密码（用户在界面显式点击查看时才调用）。 */
export async function revealDockedBrowserPassword(
  id: number,
): Promise<{ ok: boolean; password?: string; error?: string }> {
  if (!isTauri()) return { ok: false, error: '仅桌面端支持查看已保存密码' }
  try {
    const res = await invokeDockIpc<{ password?: string }>(
      'embedded_browser_dock_saved_password_reveal',
      { id },
    )
    const password = typeof res?.password === 'string' ? res.password : ''
    if (password === '') return { ok: false, error: '密码为空' }
    return { ok: true, password }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { ok: false, error: toUserFriendlyMessage(err) }
  }
}

/** 删除一条已保存的登录密码（不退出网站当前登录态）。 */
export function deleteDockedBrowserPassword(id: number): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_saved_password_delete', { id })
}

/** 删除一条已保存的表单自动填充记录。 */
export function deleteDockedBrowserAutofill(name: string, value: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_saved_autofill_delete', { name, value })
}

/** 停靠浏览器已安装的 Chromium 扩展。 */
export interface DockExtensionInfo {
  id: string
  name: string
  enabled: boolean
  /** manifest 声明的弹窗页相对路径；未声明时为 null。 */
  popupPath: string | null
  /** manifest 声明的选项页相对路径；未声明时为 null。 */
  optionsPath: string | null
  /** manifest 声明图标的 data URL；未声明或读取失败时为 null。 */
  iconDataUrl: string | null
}

function normalizeDockExtensionInfo(raw: unknown): DockExtensionInfo {
  const item = (raw ?? {}) as Partial<DockExtensionInfo>
  const pathOf = (value: unknown): string | null => {
    const text = typeof value === 'string' ? value.trim() : ''
    return text.length > 0 ? text : null
  }
  const iconRaw = typeof item.iconDataUrl === 'string' ? item.iconDataUrl.trim() : ''
  return {
    id: String(item.id ?? ''),
    name: String(item.name ?? ''),
    enabled: Boolean(item.enabled),
    popupPath: pathOf(item.popupPath),
    optionsPath: pathOf(item.optionsPath),
    iconDataUrl: iconRaw.startsWith('data:image/') ? iconRaw : null,
  }
}

/** 读取停靠浏览器扩展列表（仅桌面端 WebView2 支持）。 */
export async function getDockedBrowserExtensions(): Promise<{
  items: DockExtensionInfo[]
  error: string | null
}> {
  if (!isTauri()) return { items: [], error: '浏览器扩展管理仅支持桌面端' }
  try {
    const raw = await invokeDockIpc<unknown>('embedded_browser_dock_extensions_list')
    const items = Array.isArray(raw)
      ? raw
          .map((item) => normalizeDockExtensionInfo(item))
          .filter((item) => item.id.trim().length > 0)
      : []
    return { items, error: null }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { items: [], error: toUserFriendlyMessage(err) }
  }
}

/** 从本地解压后的扩展文件夹安装扩展（文件夹需包含 manifest.json），成功后页面自动重载。 */
export async function addDockedBrowserExtension(
  path: string,
): Promise<{ info: DockExtensionInfo | null; error: string | null }> {
  if (!isTauri()) return { info: null, error: '浏览器扩展管理仅支持桌面端' }
  try {
    const info = await invokeDockIpc<unknown>('embedded_browser_dock_extension_add', {
      path,
    })
    return { info: normalizeDockExtensionInfo(info), error: null }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { info: null, error: toUserFriendlyMessage(err) }
  }
}

/** 在停靠浏览器新标签打开扩展 manifest 声明的弹窗页或选项页。 */
export function openDockedBrowserExtensionPage(
  id: string,
  kind: 'popup' | 'options',
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_extension_open_page', { id, kind })
}

/** 启用或停用指定扩展，成功后页面自动重载。 */
export function setDockedBrowserExtensionEnabled(
  id: string,
  enabled: boolean,
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_extension_set_enabled', { id, enabled })
}

/** 移除指定扩展，成功后页面自动重载。 */
export function removeDockedBrowserExtension(id: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_extension_remove', { id })
}

/** 拖拽标签后同步原生会话顺序。 */
export function dockedBrowserReorderTabs(ids: number[]): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_reorder_tabs', { ids })
}

/** 模态面板打开时临时隐藏原生页，避免 OS 子 WebView 盖住 HTML 面板。 */
export function setDockedBrowserPageVisible(visible: boolean): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_page_visible', { visible })
}

/** 停靠浏览器当前落点 URL(登录跳转后地址栏跟随);未打开返回 null。 */
export async function getDockedBrowserUrl(): Promise<string | null> {
  if (!isTauri()) return null
  try {
    return await invokeDockIpc<string | null>('embedded_browser_dock_url')
  } catch {
    return null
  }
}

/** 关闭项目内嵌浏览器窗(与 Rust `embedded_browser_close` 对齐);窗不存在即静默成功。 */
export async function closeEmbeddedBrowser(): Promise<void> {
  if (!isTauri()) return
  try {
    await invokeIpc<null>('embedded_browser_close')
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] close failed:', err.code, err.message)
  }
}

/** 内嵌浏览器窗口状态(与 Rust `embedded_browser_state` 对齐;`open`/`url` 向后兼容)。 */

/** 查询内嵌浏览器状态(窗口在不在、标签列表、当前标签)。 */

/**
 * AI 操控内置浏览器(2026-11-30 立,Rust `embedded_browser_agent` 对齐)。
 *
 * 动作面:`state / navigate / click / type / extract_dom / scroll /
 * wait_for_element / screenshot / new_tab / switch_tab / close_tab /
 * back / forward / reload / home`。
 *
 * 与 Browser Hub(服务端 Chromium)不同:这里操作的是**用户自己登录过的**
 * 那个原生内置浏览器窗口,所以只允许桌面端调用,且 Rust 侧
 * `IHUI_DESKTOP_BROWSER_CONTROL=0` 可关(默认开启)。结果统一是结构化对象;
 * 失败会以 rejected promise 返回人话(不是静默 true)。
 */
export async function embeddedBrowserAgent(
  action: string,
  params: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  if (!isTauri()) throw new Error('内置浏览器 AI 控制仅在桌面端可用')
  // 停靠浏览器/内置浏览器命令按阶段迁到独立直连通道：`embedded_browser_agent` 不在
  // 桌面壳 31 条桥接清单里，走通用 `invokeIpc` 会被误判“当前桌面端版本不支持”，
  // 导致页内截图/静音/工具条动作整族失效；这里与同族 dock 命令一样直连并由 ACL 兜底。
  return await invokeDockIpc<Record<string, unknown>>('embedded_browser_agent', { action, params })
}

/** 在内嵌浏览器里新建标签页(不传 url 则去主页;窗口不在则直接开窗)。 */

/** 打开内嵌浏览器当前标签页的开发者工具(WebView2 DevTools)。 */

/**
 * 订阅「内嵌浏览器元素点选」事件(Rust 端 `emit_to("main", "embedded-browser://element-picked", json)`)。
 *
 * 点选发生在内嵌窗(第三方站点),站点无 IPC;Rust 侧经哨兵导航收到后转发到 main 窗口。
 * 返回取消订阅函数;非桌面环境返回 no-op。
 */
export async function onEmbeddedBrowserElementPicked(
  handler: (payload: string) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    const unlisten = await listen<string>('embedded-browser://element-picked', (e) =>
      handler(e.payload),
    )
    return unlisten
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] listen picked failed:', err.code, err.message)
    return () => {}
  }
}

// ================== 停靠浏览器内部标签栏(2026-10-24) ==================
//
// 用户规则(2026-10-24 二次修订):工作区上方**页面**标签统一一个「浏览器」,
// 但浏览器**内部**必须像独立窗口那样有标签栏 —— 所以标签状态归 Rust 会话管,
// 通过事件推给 React 标签栏,动作走下面这几条命令。

/** 停靠浏览器内部的一个标签页 */
export interface DockedBrowserTab {
  id: number
  url: string
  title: string
  active: boolean
  favicon?: string
  muted?: boolean
  pinned?: boolean
  discarded?: boolean
  /** 所属身份容器 id（每个容器独立 Cookie / 本地存储） */
  container?: string
}

/** 容器级上游代理节点摘要（不回传密码，只回传是否已保存密码） */
export interface DockedBrowserContainerProxy {
  protocol: string
  host: string
  port: number
  username?: string | null
  hasPassword?: boolean
}

/** 身份容器（多账号隔离身份）摘要 */
export interface DockedBrowserContainer {
  id: string
  name: string
  createdAt: number
  default?: boolean
  /** 容器级自定义桌面浏览器标识；空表示 WebView2 默认 */
  userAgent?: string | null
  /** 容器级时区（IANA，如 Asia/Shanghai） */
  timezone?: string | null
  /** 容器级页面语言（BCP 47，如 zh-CN） */
  locale?: string | null
  /** 容器级 CPU 核心数（navigator.hardwareConcurrency） */
  cpuCores?: number | null
  /** 容器级设备内存 GB（navigator.deviceMemory） */
  deviceMemory?: number | null
  /** 容器级存储配额 MB（navigator.storage.estimate().quota） */
  storageQuotaMb?: number | null
  /** 容器级 WebGL 厂商（UNMASKED_VENDOR_WEBGL） */
  webglVendor?: string | null
  /** 容器级 WebGL 渲染器（UNMASKED_RENDERER_WEBGL） */
  webglRenderer?: string | null
  /** 容器级屏幕宽度（screen.width / availWidth） */
  screenWidth?: number | null
  /** 容器级屏幕高度（screen.height / availHeight） */
  screenHeight?: number | null
  /** 容器级屏幕缩放（window.devicePixelRatio） */
  devicePixelRatio?: number | null
  /** 容器级屏幕色深（screen.colorDepth，16/24/30/32） */
  screenColorDepth?: number | null
  /** 是否启用容器级 Canvas 指纹噪声保护 */
  canvasNoise?: boolean | null
  /** 是否启用容器级 Canvas 文字测宽指纹保护 */
  textMetricsNoise?: boolean | null
  /** 是否启用容器级 AudioContext 指纹噪声保护 */
  audioNoise?: boolean | null
  /** 容器级音频采样率（44100 / 48000 Hz） */
  audioSampleRate?: number | null
  /** 容器级媒体编解码支持档位（standard/extended/minimal） */
  mediaCodecProfile?: string | null
  /** 是否启用容器级 WebGL readPixels 噪声保护 */
  webglNoise?: boolean | null
  /** 是否启用容器级 Client Rects 测量噪声保护 */
  clientRectsNoise?: boolean | null
  /** 容器级系统平台（navigator.platform） */
  platform?: string | null
  /** 是否禁用容器级 WebRTC（隐藏 RTCPeerConnection） */
  disableWebRtc?: boolean | null
  /** 容器级最大触摸点数（navigator.maxTouchPoints，0-10） */
  maxTouchPoints?: number | null
  /** 容器级 Do Not Track 值（"1" / "0"） */
  doNotTrack?: string | null
  /** 容器级插件列表模式（"pdf" / "none"） */
  pluginsMode?: string | null
  /** 容器级摄像头数量（0-8） */
  cameraCount?: number | null
  /** 容器级麦克风数量（0-8） */
  microphoneCount?: number | null
  /** 容器级扬声器数量（0-8） */
  speakerCount?: number | null
  /** 容器级地理定位纬度（-90 至 90） */
  geoLatitude?: number | null
  /** 容器级地理定位经度（-180 至 180） */
  geoLongitude?: number | null
  /** 容器级地理定位精度（米，1-100000） */
  geoAccuracy?: number | null
  /** 容器级电池电量百分比（0-100） */
  batteryLevel?: number | null
  /** 容器级电池充电状态 */
  batteryCharging?: boolean | null
  /** 是否屏蔽运动/环境传感器、方向事件与 USB/蓝牙/HID/串口/游戏手柄/MIDI 硬件外设接口 */
  disableSensors?: boolean | null
  /** 容器级网络类型（navigator.connection.effectiveType：slow-2g/2g/3g/4g） */
  connectionType?: string | null
  /** 是否禁用该容器硬件加速（WebView2 启动参数关闭 GPU/2D 加速与合成） */
  disableGpu?: boolean | null
  /** 容器级 WebRTC 局域网 IP 伪装（私有 IPv4） */
  lanIp?: string | null
  /** 容器级 WebRTC 公网 IP 伪装（公网 IPv4） */
  webrtcPublicIp?: string | null
  /** 容器级系统字体列表档位（windows/macos/minimal） */
  fontProfile?: string | null
  /** 容器级语音合成列表档位（windows/macos/silent） */
  speechVoices?: string | null
  /** 容器级 WebGPU 适配器档位 */
  webgpuProfile?: string | null
  /** 容器级键盘布局档位（us/uk/de/fr） */
  keyboardLayout?: string | null
  /** 容器级颜色方案媒体查询（light/dark） */
  colorScheme?: string | null
  /** 容器级减少动态效果媒体查询（reduce/no-preference） */
  reducedMotion?: string | null
  /** 容器级对比度媒体查询（more/less/no-preference） */
  contrast?: string | null
  /** 容器级减少透明度媒体查询（reduce/no-preference） */
  reducedTransparency?: string | null
  /** 容器级强制颜色模式媒体查询（active/none） */
  forcedColors?: string | null
  /** 容器级反色显示媒体查询（inverted/none） */
  invertedColors?: string | null
  /** 容器级色域媒体查询（srgb/p3/rec2020） */
  colorGamut?: string | null
  /** 容器级动态范围媒体查询（standard/high） */
  dynamicRange?: string | null
  /** 容器级减少数据流量媒体查询（reduce/no-preference） */
  prefersReducedData?: string | null
  /** 容器级通知权限状态（granted/denied/default） */
  notificationPermission?: string | null
  /** 容器级摄像头权限状态（granted/denied/default） */
  cameraPermission?: string | null
  /** 容器级麦克风权限状态（granted/denied/default） */
  microphonePermission?: string | null
  /** 容器级剪贴板权限状态（granted/denied/default） */
  clipboardPermission?: string | null
  /** 容器级上游代理节点；空表示沿用系统代理/直连 */
  proxy?: DockedBrowserContainerProxy | null
}

export interface DockContainerEnvironment {
  userAgent?: string
  timezone?: string
  locale?: string
  cpuCores?: string
  deviceMemory?: string
  storageQuotaMb?: string
  webglVendor?: string
  webglRenderer?: string
  screenWidth?: string
  screenHeight?: string
  devicePixelRatio?: string
  screenColorDepth?: string
  canvasNoise?: boolean
  textMetricsNoise?: boolean
  audioNoise?: boolean
  audioSampleRate?: string
  mediaCodecProfile?: string
  webglNoise?: boolean
  clientRectsNoise?: boolean
  platform?: string
  disableWebRtc?: boolean
  maxTouchPoints?: string
  doNotTrack?: string
  pluginsMode?: string
  cameraCount?: string
  microphoneCount?: string
  speakerCount?: string
  geoLatitude?: string
  geoLongitude?: string
  geoAccuracy?: string
  batteryLevel?: string
  batteryCharging?: boolean
  disableSensors?: boolean
  connectionType?: string
  disableGpu?: boolean
  lanIp?: string
  webrtcPublicIp?: string
  fontProfile?: string
  speechVoices?: string
  webgpuProfile?: string
  keyboardLayout?: string
  colorScheme?: string
  reducedMotion?: string
  contrast?: string
  reducedTransparency?: string
  forcedColors?: string
  invertedColors?: string
  colorGamut?: string
  dynamicRange?: string
  prefersReducedData?: string
  notificationPermission?: string
  cameraPermission?: string
  microphonePermission?: string
  clipboardPermission?: string
  clear?: boolean
  clearProxy?: boolean
  proxyProtocol?: string
  proxyHost?: string
  proxyPort?: number
  proxyUsername?: string
  proxyPassword?: string
}

export interface DockedBrowserContainersState {
  active: string
  containers: DockedBrowserContainer[]
}

interface DockedBrowserState {
  tabs: DockedBrowserTab[]
  containers: DockedBrowserContainer[]
  activeContainer: string
}

/** 新建停靠标签页(不传 url 则开主页；可指定身份容器，不传则落入当前容器)。 */
export function dockedBrowserNewTab(url?: string, container?: string): Promise<string | null> {
  const args: Record<string, unknown> = {}
  if (url) args.url = url
  if (container) args.container = container
  return invokeDockAction(
    'embedded_browser_dock_new_tab',
    Object.keys(args).length ? args : undefined,
  )
}

/** 切到某身份容器后新建标签页（一步到位）。 */

/** 拉取停靠浏览器完整状态（标签 + 身份容器）。 */
export async function getDockedBrowserState(): Promise<DockedBrowserState> {
  if (!isTauri()) return { tabs: [], containers: [], activeContainer: 'default' }
  try {
    const r = await invokeDockIpc<DockedBrowserState>('embedded_browser_dock_tabs')
    return {
      tabs: r?.tabs ?? [],
      containers: r?.containers ?? [],
      activeContainer: r?.activeContainer || 'default',
    }
  } catch {
    return { tabs: [], containers: [], activeContainer: 'default' }
  }
}

/** 身份容器列表。 */
export async function getDockedBrowserContainers(): Promise<DockedBrowserContainersState> {
  if (!isTauri()) return { active: 'default', containers: [] }
  try {
    const r = await invokeDockIpc<DockedBrowserContainersState>('embedded_browser_dock_containers')
    return { active: r?.active || 'default', containers: r?.containers ?? [] }
  } catch {
    return { active: 'default', containers: [] }
  }
}

export function dockedBrowserContainerCreate(name: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_container_create', { name })
}

export function dockedBrowserContainerRename(id: string, name: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_container_rename', { id, name })
}

/** 更新身份容器环境指纹（UA / 时区 / 语言 / 硬件指纹，已开标签自动刷新）与上游代理节点（需先关闭容器标签）。 */
export function dockedBrowserContainerUpdate(
  id: string,
  env: DockContainerEnvironment,
): Promise<string | null> {
  const args: Record<string, unknown> = { id }
  if (env.clear) {
    args.clear = true
  } else {
    if (env.userAgent !== undefined) args.userAgent = env.userAgent
    if (env.timezone !== undefined) args.timezone = env.timezone
    if (env.locale !== undefined) args.locale = env.locale
    if (env.cpuCores !== undefined) args.cpuCores = env.cpuCores
    if (env.deviceMemory !== undefined) args.deviceMemory = env.deviceMemory
    if (env.storageQuotaMb !== undefined) args.storageQuotaMb = env.storageQuotaMb
    if (env.webglVendor !== undefined) args.webglVendor = env.webglVendor
    if (env.webglRenderer !== undefined) args.webglRenderer = env.webglRenderer
    if (env.screenWidth !== undefined) args.screenWidth = env.screenWidth
    if (env.screenHeight !== undefined) args.screenHeight = env.screenHeight
    if (env.devicePixelRatio !== undefined) args.devicePixelRatio = env.devicePixelRatio
    if (env.screenColorDepth !== undefined) args.screenColorDepth = env.screenColorDepth
    if (env.canvasNoise !== undefined) args.canvasNoise = env.canvasNoise
    if (env.textMetricsNoise !== undefined) args.textMetricsNoise = env.textMetricsNoise
    if (env.audioNoise !== undefined) args.audioNoise = env.audioNoise
    if (env.audioSampleRate !== undefined) args.audioSampleRate = env.audioSampleRate
  if (env.mediaCodecProfile !== undefined) args.mediaCodecProfile = env.mediaCodecProfile
    if (env.webglNoise !== undefined) args.webglNoise = env.webglNoise
    if (env.clientRectsNoise !== undefined) args.clientRectsNoise = env.clientRectsNoise
    if (env.platform !== undefined) args.platform = env.platform
    if (env.disableWebRtc !== undefined) args.disableWebRtc = env.disableWebRtc
    if (env.maxTouchPoints !== undefined) args.maxTouchPoints = env.maxTouchPoints
    if (env.doNotTrack !== undefined) args.doNotTrack = env.doNotTrack
    if (env.pluginsMode !== undefined) args.pluginsMode = env.pluginsMode
    if (env.cameraCount !== undefined) args.cameraCount = env.cameraCount
    if (env.microphoneCount !== undefined) args.microphoneCount = env.microphoneCount
    if (env.speakerCount !== undefined) args.speakerCount = env.speakerCount
    if (env.geoLatitude !== undefined) args.geoLatitude = env.geoLatitude
    if (env.geoLongitude !== undefined) args.geoLongitude = env.geoLongitude
    if (env.geoAccuracy !== undefined) args.geoAccuracy = env.geoAccuracy
    if (env.batteryLevel !== undefined) args.batteryLevel = env.batteryLevel
    if (env.batteryCharging !== undefined) args.batteryCharging = env.batteryCharging
    if (env.disableSensors !== undefined) args.disableSensors = env.disableSensors
    if (env.connectionType !== undefined) args.connectionType = env.connectionType
    if (env.disableGpu !== undefined) args.disableGpu = env.disableGpu
    if (env.lanIp !== undefined) args.lanIp = env.lanIp
    if (env.webrtcPublicIp !== undefined) args.webrtcPublicIp = env.webrtcPublicIp
    if (env.fontProfile !== undefined) args.fontProfile = env.fontProfile
    if (env.speechVoices !== undefined) args.speechVoices = env.speechVoices
    if (env.webgpuProfile !== undefined) args.webgpuProfile = env.webgpuProfile
    if (env.keyboardLayout !== undefined) args.keyboardLayout = env.keyboardLayout
    if (env.colorScheme !== undefined) args.colorScheme = env.colorScheme
    if (env.reducedMotion !== undefined) args.reducedMotion = env.reducedMotion
    if (env.contrast !== undefined) args.contrast = env.contrast
    if (env.reducedTransparency !== undefined) args.reducedTransparency = env.reducedTransparency
    if (env.forcedColors !== undefined) args.forcedColors = env.forcedColors
    if (env.invertedColors !== undefined) args.invertedColors = env.invertedColors
    if (env.colorGamut !== undefined) args.colorGamut = env.colorGamut
    if (env.dynamicRange !== undefined) args.dynamicRange = env.dynamicRange
    if (env.prefersReducedData !== undefined) args.prefersReducedData = env.prefersReducedData
    if (env.notificationPermission !== undefined) {
      args.notificationPermission = env.notificationPermission
    }
    if (env.cameraPermission !== undefined) args.cameraPermission = env.cameraPermission
    if (env.microphonePermission !== undefined) {
      args.microphonePermission = env.microphonePermission
    }
    if (env.clipboardPermission !== undefined) {
      args.clipboardPermission = env.clipboardPermission
    }
  }
  if (env.clearProxy) args.clearProxy = true
  if (env.proxyProtocol !== undefined) args.proxyProtocol = env.proxyProtocol
  if (env.proxyHost !== undefined) args.proxyHost = env.proxyHost
  if (env.proxyPort !== undefined) args.proxyPort = env.proxyPort
  if (env.proxyUsername !== undefined) args.proxyUsername = env.proxyUsername
  if (env.proxyPassword !== undefined) args.proxyPassword = env.proxyPassword
  return invokeDockAction('embedded_browser_dock_container_update', args)
}

export function dockedBrowserContainerSelect(id: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_container_select', { id })
}

export function dockedBrowserContainerDelete(id: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_container_delete', { id })
}

/** 容器代理检测结果（出口 IP、归属地、延迟；由真实走代理请求测得） */
export interface DockedBrowserProxyCheckResult {
  ok: boolean
  ip: string
  location: string
  latencyMs: number
  protocol: string
  host: string
  port: number
}

export interface DockedBrowserProxyCheckInput {
  protocol?: string
  host?: string
  port?: number
  username?: string
  /** 不传时后端仅在主机/端口/账号与已保存配置一致时复用已存密码 */
  password?: string
}

/** 检测容器代理节点并查询出口 IP；不修改已保存配置。 */
export async function dockedBrowserContainerCheckProxy(
  id: string,
  proxy: DockedBrowserProxyCheckInput,
  lang?: string,
): Promise<{ result: DockedBrowserProxyCheckResult | null; error: string | null }> {
  if (!isTauri()) return { result: null, error: '仅桌面端支持工作区内置浏览器' }
  const args: Record<string, unknown> = { id }
  if (proxy.protocol !== undefined) args.proxyProtocol = proxy.protocol
  if (proxy.host !== undefined) args.proxyHost = proxy.host
  if (proxy.port !== undefined) args.proxyPort = proxy.port
  if (proxy.username !== undefined) args.proxyUsername = proxy.username
  if (proxy.password !== undefined) args.proxyPassword = proxy.password
  if (lang) args.lang = lang
  try {
    const result = await invokeDockIpc<DockedBrowserProxyCheckResult>(
      'embedded_browser_dock_proxy_check',
      args,
    )
    return { result, error: null }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn(
      '[embedded-browser] embedded_browser_dock_proxy_check failed:',
      err.code,
      err.message,
    )
    return { result: null, error: err.message }
  }
}

export function dockedBrowserReopenClosedTab(): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_reopen_closed_tab')
}

export function dockedBrowserDuplicateTab(id?: number): Promise<string | null> {
  return invokeDockAction(
    'embedded_browser_dock_duplicate_tab',
    id !== undefined ? { id } : undefined,
  )
}

/** 切换停靠标签页(原生侧 hide/show,页面状态不丢)。 */
export function dockedBrowserSwitchTab(id: number): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_switch_tab', { id })
}

/** 关闭停靠标签页。 */
export function dockedBrowserCloseTab(id: number): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_close_tab', { id })
}

/** 拉取停靠标签页列表(事件丢失 / 首帧渲染兜底)。 */
export async function getDockedBrowserTabs(): Promise<DockedBrowserTab[]> {
  if (!isTauri()) return []
  try {
    const r = await invokeDockIpc<{ tabs: DockedBrowserTab[] }>('embedded_browser_dock_tabs')
    return r?.tabs ?? []
  } catch {
    return []
  }
}

/** 「切换为独立窗口」(独立窗口的唯一入口):当前标签交给独立窗后销毁停靠层。 */

/** 监听停靠标签页列表变化（同步带上身份容器与当前容器）。 */
export async function onDockedBrowserTabs(
  handler: (
    tabs: DockedBrowserTab[],
    containers?: DockedBrowserContainer[],
    activeContainer?: string,
  ) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    const unlisten = await listen<{
      tabs: DockedBrowserTab[]
      containers?: DockedBrowserContainer[]
      activeContainer?: string
    }>('embedded-browser://dock-tabs', (e) =>
      handler(e.payload?.tabs ?? [], e.payload?.containers, e.payload?.activeContainer),
    )
    return unlisten
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] listen dock tabs failed:', err.code, err.message)
    return () => {}
  }
}

/** 监听下载列表/进度。 */
export async function onDockedBrowserDownloads(
  handler: (downloads: DockDownload[]) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<{ downloads: DockDownload[] }>('embedded-browser://dock-downloads', (e) =>
      handler(e.payload?.downloads ?? []),
    )
  } catch {
    return () => {}
  }
}

/** 停靠网页右键菜单请求：坐标是页面 CSS 像素，视口宽高用于换算到宿位矩形。 */
export interface DockContextMenuRequest {
  tabId: number
  x: number
  y: number
  vw: number
  vh: number
  selection: string
  link: string
  image: string
  editable: boolean
}

/** 监听停靠网页右键请求（页面脚本已拦截默认菜单，由主界面统一弹菜单）。 */
export async function onDockedBrowserContextMenu(
  handler: (request: DockContextMenuRequest) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<DockContextMenuRequest>(
      'embedded-browser://dock-context-menu',
      (e) => {
        if (e.payload) handler(e.payload)
      },
    )
  } catch {
    return () => {}
  }
}

/** 监听“权限被默认拒绝”的提示，用户可去权限面板放行。 */
export async function onDockedBrowserPermission(
  handler: (payload: { origin: string; kind: string; allowed: boolean }) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<{ origin: string; kind: string; allowed: boolean }>(
      'embedded-browser://dock-permission',
      (e) => handler(e.payload),
    )
  } catch {
    return () => {}
  }
}

export interface DockPermissionRequest {
  id: string
  origin: string
  kind: string
}

/** 监听页面主动发起的权限请求（用户尚未选择过该站点此权限）。 */
export async function onDockedBrowserPermissionRequest(
  handler: (payload: DockPermissionRequest) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<DockPermissionRequest>('embedded-browser://dock-permission-request', (e) =>
      handler(e.payload),
    )
  } catch {
    return () => {}
  }
}

/** 对权限请求条上的选择作答：仅本次允许 / 始终允许 / 拒绝。 */
export function decideDockedBrowserPermission(
  id: string,
  decision: 'allow-once' | 'always' | 'deny',
): Promise<string | null> {
  return invokeDockAction('embedded_browser_dock_permission_decide', { id, decision })
}

/** 收藏 / 历史快照(与独立窗口**共用**同一份 Rust 存储)。 */

/** 拉取停靠档的收藏 / 历史(停靠档工具条渲染用)。 */

/** 切换当前标签的收藏状态,返回新快照。 */

/** 从收藏夹移除一项,返回新快照。 */

/** 清空历史,返回新快照。 */

// ================== 完整书签 / 历史(与 Chrome/Edge 导入共用一份存储) ==================

export interface DockBookmark {
  id: string
  url: string
  title: string
  createdAt: number
}

interface DockHistoryEntry {
  url: string
  title: string
  visitedAt: number
}

export interface DockBrowserData {
  bookmarks: DockBookmark[]
  history: DockHistoryEntry[]
}

interface DockImportSummary {
  imported: number
  skipped: number
  total: number
  sources: string[]
}

export async function getDockedBrowserBookmarks(): Promise<DockBrowserData> {
  if (!isTauri()) return { bookmarks: [], history: [] }
  try {
    const r = await invokeDockIpc<Partial<DockBrowserData>>('embedded_browser_data')
    return { bookmarks: r?.bookmarks ?? [], history: r?.history ?? [] }
  } catch {
    return { bookmarks: [], history: [] }
  }
}

export async function replaceDockedBrowserData(
  bookmarks: DockBookmark[],
  history: DockHistoryEntry[],
): Promise<{ data?: DockBrowserData; error?: string }> {
  if (!isTauri()) return { error: '仅桌面端支持书签同步' }
  try {
    const r = await invokeDockIpc<Partial<DockBrowserData>>('embedded_browser_replace_data', {
      bookmarks,
      history,
    })
    return { data: { bookmarks: r?.bookmarks ?? [], history: r?.history ?? [] } }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

export async function addDockedBrowserBookmark(
  url: string,
  title?: string,
): Promise<{ bookmark?: DockBookmark; error?: string }> {
  if (!isTauri()) return { error: '仅桌面端支持书签管理' }
  try {
    const bookmark = await invokeDockIpc<DockBookmark>('embedded_browser_add_bookmark', {
      url,
      title: title ?? null,
    })
    return { bookmark }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

export async function updateDockedBrowserBookmark(
  id: string,
  title: string,
  url?: string,
): Promise<{ bookmark?: DockBookmark; error?: string }> {
  if (!isTauri()) return { error: '仅桌面端支持书签管理' }
  try {
    const bookmark = await invokeDockIpc<DockBookmark>('embedded_browser_update_bookmark', {
      id,
      title,
      url: url ?? null,
    })
    return { bookmark }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

export async function deleteDockedBrowserBookmark(id: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_delete_bookmark', { id })
}

export async function deleteDockedBrowserHistory(url: string): Promise<string | null> {
  return invokeDockAction('embedded_browser_delete_history', { url })
}

export async function clearDockedBrowserBookmarksHistory(): Promise<string | null> {
  return invokeDockAction('embedded_browser_clear_history')
}

export async function importDockedBrowserSystemBookmarks(): Promise<{
  summary?: DockImportSummary
  error?: string
}> {
  if (!isTauri()) return { error: '仅桌面端支持导入系统书签' }
  try {
    const summary = await invokeDockIpc<DockImportSummary>(
      'embedded_browser_import_system_bookmarks',
    )
    return { summary }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

/** 从用户选择的 Netscape HTML 书签文件导入。 */
export async function importDockedBrowserHtmlBookmarks(path: string): Promise<{
  summary?: DockImportSummary
  error?: string
}> {
  if (!isTauri()) return { error: '仅桌面端支持导入书签文件' }
  try {
    const summary = await invokeDockIpc<DockImportSummary>(
      'embedded_browser_import_bookmarks_html',
      { path },
    )
    return { summary }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

/** 把书签导出为标准 Netscape HTML 文件，返回导出条数。 */
export async function exportDockedBrowserHtmlBookmarks(
  path: string,
): Promise<{ count?: number; error?: string }> {
  if (!isTauri()) return { error: '仅桌面端支持导出书签' }
  try {
    const count = await invokeDockIpc<number>('embedded_browser_export_bookmarks_html', { path })
    return { count: Number(count) || 0 }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

/** 浏览器设置（主页 / 搜索引擎 / 下载目录 / 标签与休眠上限）。 */
/** 网站首选外观：跟随系统 / 浅色 / 深色。 */
export type DockColorScheme = 'system' | 'light' | 'dark'

export interface BrowserSettings {
  maxDockTabs: number
  maxTabs: number
  idleDiscardSecs: number
  homePage: string
  searchEngine: string
  downloadDir: string
  /** 是否拦截广告与跟踪请求（默认开启）。 */
  blockAds: boolean
  /** 是否启用常规表单自动填充（默认开启）。 */
  autofillEnabled: boolean
  /** 是否启用密码保存与自动填充（默认开启）。 */
  passwordSaveEnabled: boolean
  /** 网站首选外观（默认跟随系统）。 */
  preferredColorScheme: DockColorScheme
}

export const DEFAULT_BROWSER_SETTINGS: BrowserSettings = {
  maxDockTabs: 10,
  maxTabs: 12,
  idleDiscardSecs: 900,
  homePage: 'https://aizhs.top/',
  searchEngine: 'bing',
  downloadDir: '',
  blockAds: true,
  autofillEnabled: true,
  passwordSaveEnabled: true,
  preferredColorScheme: 'system',
}

interface RawBrowserSettings {
  max_dock_tabs?: number
  max_tabs?: number
  idle_discard_secs?: number
  home_page?: string
  search_engine?: string
  download_dir?: string
  block_ads?: boolean
  autofill_enabled?: boolean
  password_save_enabled?: boolean
  preferred_color_scheme?: string
}

function normalizeDockColorScheme(raw: unknown): DockColorScheme {
  return raw === 'light' || raw === 'dark' ? raw : 'system'
}

function normalizeBrowserSettings(raw: RawBrowserSettings | null | undefined): BrowserSettings {
  return {
    maxDockTabs: raw?.max_dock_tabs ?? DEFAULT_BROWSER_SETTINGS.maxDockTabs,
    maxTabs: raw?.max_tabs ?? DEFAULT_BROWSER_SETTINGS.maxTabs,
    idleDiscardSecs: raw?.idle_discard_secs ?? DEFAULT_BROWSER_SETTINGS.idleDiscardSecs,
    homePage: raw?.home_page ?? DEFAULT_BROWSER_SETTINGS.homePage,
    searchEngine: raw?.search_engine ?? DEFAULT_BROWSER_SETTINGS.searchEngine,
    downloadDir: raw?.download_dir ?? DEFAULT_BROWSER_SETTINGS.downloadDir,
    blockAds: raw?.block_ads ?? DEFAULT_BROWSER_SETTINGS.blockAds,
    autofillEnabled: raw?.autofill_enabled ?? DEFAULT_BROWSER_SETTINGS.autofillEnabled,
    passwordSaveEnabled: raw?.password_save_enabled ?? DEFAULT_BROWSER_SETTINGS.passwordSaveEnabled,
    preferredColorScheme: normalizeDockColorScheme(raw?.preferred_color_scheme),
  }
}

export async function getBrowserSettings(): Promise<BrowserSettings> {
  if (!isTauri()) return DEFAULT_BROWSER_SETTINGS
  try {
    const raw = await invokeDockIpc<RawBrowserSettings>('get_browser_settings')
    return normalizeBrowserSettings(raw)
  } catch {
    return DEFAULT_BROWSER_SETTINGS
  }
}

export async function setBrowserSettings(
  patch: Partial<BrowserSettings>,
): Promise<{ settings?: BrowserSettings; error?: string }> {
  if (!isTauri()) return { error: '仅桌面端支持浏览器设置' }
  const rawPatch: RawBrowserSettings = {}
  if (patch.maxDockTabs !== undefined) rawPatch.max_dock_tabs = patch.maxDockTabs
  if (patch.maxTabs !== undefined) rawPatch.max_tabs = patch.maxTabs
  if (patch.idleDiscardSecs !== undefined) rawPatch.idle_discard_secs = patch.idleDiscardSecs
  if (patch.homePage !== undefined) rawPatch.home_page = patch.homePage
  if (patch.searchEngine !== undefined) rawPatch.search_engine = patch.searchEngine
  if (patch.downloadDir !== undefined) rawPatch.download_dir = patch.downloadDir
  if (patch.blockAds !== undefined) rawPatch.block_ads = patch.blockAds
  if (patch.autofillEnabled !== undefined) rawPatch.autofill_enabled = patch.autofillEnabled
  if (patch.passwordSaveEnabled !== undefined) {
    rawPatch.password_save_enabled = patch.passwordSaveEnabled
  }
  if (patch.preferredColorScheme !== undefined) {
    rawPatch.preferred_color_scheme = patch.preferredColorScheme
  }
  try {
    const raw = await invokeDockIpc<RawBrowserSettings>('set_browser_settings', {
      patch: rawPatch,
    })
    return { settings: normalizeBrowserSettings(raw) }
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    return { error: toUserFriendlyMessage(err) }
  }
}

interface DockedBrowserPoppedOutPayload {
  remaining?: number
  docked?: boolean
}

/** 监听「当前标签已切换为独立窗口」；remaining > 0 表示停靠面板还有其他标签需保留。 */
export async function onDockedBrowserPoppedOut(
  handler: (payload?: DockedBrowserPoppedOutPayload) => void,
): Promise<() => void> {
  if (!isTauri()) return () => {}
  try {
    const { listen } = await import('@tauri-apps/api/event')
    return await listen<DockedBrowserPoppedOutPayload>(
      'embedded-browser://dock-popped-out',
      (event) => handler(event?.payload),
    )
  } catch (e) {
    const err = e instanceof DesktopIpcError ? e : toDesktopIpcError(e)
    console.warn('[embedded-browser] listen dock popout failed:', err.code, err.message)
    return () => {}
  }
}

// ================== 应用菜单(2026-07-25 立) ==================

/** 原生菜单 ID 联合类型(HTML 顶栏 + web 端快捷键共用,前端 dispatcher 严格 switch)。 */
export type MenuActionId =
  | 'file.open_admin'
  | 'file.quit'
  | 'view.reload'
  | 'view.devtools'
  | 'view.fullscreen'
  | 'view.always_on_top'
  | 'help.about'

/** 唤起 / 创建 admin 窗口(Rust 端 open_admin_window)。已存在则 show + focus。 */
export async function openAdminWindow(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.openAdminWindow)
}

/** 切换 webview 开发者工具(Rust 端 toggle_devtools)。 */
export async function toggleDevtools(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.toggleDevtools)
}

/** 真正退出应用(Rust 端 quit_app,绕过 closeWindow 的"隐藏到托盘"语义)。 */
export async function quitApp(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.quitApp)
}

// ================== 通知系统级权限三态查询(P3-07①)==================

/**
 * 桌面端系统级通知权限三态(对齐 Rust `notification_permission::PermissionReport`)。
 *
 * 与浏览器 `Notification.permission`、plugin 的布尔授权是**三个不同的面**:
 * 本三态读 Windows toast 总开关,专门回答"用户是不是在系统设置里关了通知"——
 * 这是纯布尔授权区分不出来的那一档(对照 Qoder 证据:P3-07 两态归一 + 未判定)。
 */
export type SystemNotificationPermission = 'allowed' | 'denied' | 'unjudged'

export interface SystemNotificationPermissionReport {
  state: SystemNotificationPermission
  reason: string
  source: string
}

const SYSTEM_NOTIFICATION_STATES: ReadonlySet<string> = new Set(['allowed', 'denied', 'unjudged'])

/**
 * 把桌面命令回执归一为封闭三态(fail-closed)。
 * 缺字段 / 类型错 / 未知态 ⇒ `unjudged` + 点名原因,绝不冒充 `allowed`。
 * 纯函数,夹具可直接注入,不依赖 Tauri 运行时。
 */
export function normalizeSystemNotificationPermission(
  raw: unknown,
): SystemNotificationPermissionReport {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { state: 'unjudged', reason: 'invalid-report-shape', source: 'bridge' }
  }
  const report = raw as Record<string, unknown>
  const state = report.state
  if (typeof state !== 'string' || !SYSTEM_NOTIFICATION_STATES.has(state)) {
    return { state: 'unjudged', reason: 'invalid-report-state', source: 'bridge' }
  }
  return {
    state: state as SystemNotificationPermission,
    reason: typeof report.reason === 'string' ? report.reason : 'reason-missing',
    source: typeof report.source === 'string' ? report.source : 'source-missing',
  }
}

/**
 * 查询桌面系统级通知权限(只读;消费 Rust `query_notification_permission` 命令)。
 * fail-closed:非 Tauri / invoke 失败 / 回执异常一律落 `unjudged`,不默认 `allowed`。
 */
export async function querySystemNotificationPermission(): Promise<SystemNotificationPermissionReport> {
  if (!isTauri()) {
    return { state: 'unjudged', reason: 'platform-not-tauri', source: 'platform' }
  }
  try {
    const raw: unknown = await invoke(DESKTOP_COMMANDS.queryNotificationPermission)
    return normalizeSystemNotificationPermission(raw)
  } catch (err) {
    const detail = toFriendlyOr(err, String(err))
    return { state: 'unjudged', reason: `bridge-invoke-failed:${detail}`, source: 'bridge' }
  }
}

/**
 * 发送系统原生通知(标题 + 正文)。
 * 自动处理权限请求(首次调用时请求,已授权则直接发送)。
 * 非 Tauri 环境或权限被拒时静默忽略。
 */
export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  if (!isTauri()) return
  try {
    let granted = await invoke<boolean>('plugin:notification|is_permission_granted')
    if (!granted) {
      // P3-07①: 先用系统级三态区分"用户在系统里关了通知"(denied) 与
      // "权限尚未申请 / 查询链路故障"(unjudged)。系统明确 denied 时 toast 总开关
      // 已关,再请求应用权限也不会弹,直接短路。unjudged 绝不冒充 denied 或 allowed,
      // 保持原 plugin 请求路径(fail-closed 不默认放行,也不误判为用户拒绝)。
      const system = await querySystemNotificationPermission()
      if (system.state === 'denied') return
      const permission = await invoke<string>('plugin:notification|request_permission')
      granted = permission === 'granted'
    }
    if (granted) {
      await invoke('plugin:notification|notify', { options: { title, body } })
    }
  } catch {
    // 权限被拒或调用失败,静默忽略
  }
}

// ================== 本地文件访问 ==================

export interface FileInfo {
  path: string
  name: string
  size: number
  isDir: boolean
  extension: string
}

interface ReadTextResult {
  content: string
  size: number
}

export interface ReadOpenedLocalFileResult {
  base64: string
  size: number
  mime: string
}

interface DirListResult {
  entries: FileInfo[]
}

/** 文件选择过滤器(常用类型,Web 端没有)。 */
const FILE_FILTERS = {
  images: { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'] },
  text: {
    name: '文本',
    extensions: ['txt', 'md', 'log', 'csv', 'json', 'xml', 'yml', 'yaml', 'toml'],
  },
  pdf: { name: 'PDF', extensions: ['pdf'] },
  all: { name: '所有文件', extensions: ['*'] },
} as const

/** 读取文本文件(UTF-8)。非 Tauri 环境抛错。失败抛 `DesktopIpcError`(档由宿主给出)。 */
export async function readTextFile(path: string): Promise<ReadTextResult> {
  requireTauri()
  return await invokeIpc<ReadTextResult>('read_text_file', { path })
}

/** 读取二进制文件,返回 base64 + MIME(用于图片/附件预览)。非 Tauri 环境抛错。 */

export async function readOpenedLocalFile(path: string): Promise<ReadOpenedLocalFileResult> {
  requireTauri()
  return await invokeIpc<ReadOpenedLocalFileResult>(DESKTOP_COMMANDS.readOpenedLocalFile, { path })
}

/** 写入文本文件(覆盖)。父目录不存在时自动创建。非 Tauri 环境抛错。 */
export async function writeTextFile(path: string, content: string): Promise<void> {
  requireTauri()
  await invokeIpc('write_text_file', { path, content })
}

/** 列出目录下的文件/子目录(非递归,文件在前目录在后)。非 Tauri 环境返回空列表。 */
export async function listDir(path: string): Promise<DirListResult> {
  if (!isTauri()) return { entries: [] }
  return await invokeIpc<DirListResult>('list_dir', { path })
}

/** 获取单个文件/目录的元信息。非 Tauri 环境抛错。 */
export async function statFile(path: string): Promise<FileInfo> {
  requireTauri()
  return await invokeIpc<FileInfo>('stat_file', { path })
}

/**
 * 打开文件选择对话框(单选)。
 * @param filters 文件类型过滤(默认所有文件)
 * @returns 选中文件路径,取消或非 Tauri 环境返回 null
 */
export async function pickFile(
  filters: ReadonlyArray<{ name: string; extensions: ReadonlyArray<string> }> = [FILE_FILTERS.all],
): Promise<string | null> {
  if (!isTauri()) return null
  try {
    const result = await openDialog({
      multiple: false,
      filters: filters.map((f) => ({
        name: f.name,
        extensions: [...f.extensions],
      })),
    })
    return typeof result === 'string' ? result : null
  } catch {
    return null
  }
}

/**
 * 打开多文件选择对话框。
 * @param filters 文件类型过滤
 * @returns 选中文件路径数组,取消或非 Tauri 环境返回空数组
 */
export async function pickFiles(
  filters: ReadonlyArray<{ name: string; extensions: ReadonlyArray<string> }> = [FILE_FILTERS.all],
): Promise<string[]> {
  if (!isTauri()) return []
  try {
    const result = await openDialog({
      multiple: true,
      filters: filters.map((f) => ({
        name: f.name,
        extensions: [...f.extensions],
      })),
    })
    if (result === null) return []
    return Array.isArray(result) ? result : [result]
  } catch {
    return []
  }
}

/**
 * 打开目录选择对话框。
 * @returns 选中目录路径,取消或非 Tauri 环境返回 null
 */
export async function pickDirectory(): Promise<string | null> {
  if (!isTauri()) return null
  try {
    const result = await openDialog({ directory: true, multiple: false })
    return typeof result === 'string' ? result : null
  } catch {
    return null
  }
}

/**
 * 打开保存文件对话框。
 * @param defaultName 默认文件名
 * @param filters 文件类型过滤
 * @returns 用户选择的保存路径,取消或非 Tauri 环境返回 null
 */
export async function pickSavePath(
  defaultName: string,
  filters: ReadonlyArray<{ name: string; extensions: ReadonlyArray<string> }> = [FILE_FILTERS.all],
): Promise<string | null> {
  if (!isTauri()) return null
  try {
    const result = await saveDialog({
      defaultPath: defaultName,
      filters: filters.map((f) => ({
        name: f.name,
        extensions: [...f.extensions],
      })),
    })
    return result ?? null
  } catch {
    return null
  }
}

// ================== 窗口状态持久化 ==================

/** 保存当前主窗口位置/尺寸/最大化状态(下次启动时恢复)。 */
export async function saveWindowState(): Promise<void> {
  if (!isTauri()) return
  try {
    const label = getCurrentWindow().label
    await invoke(DESKTOP_COMMANDS.saveWindowState, { label })
  } catch {
    // 非 Tauri 环境或调用失败,静默忽略
  }
}

/** 从 store 恢复主窗口状态(应用启动时由 Rust 端自动调用)。 */
export async function restoreWindowState(): Promise<void> {
  if (!isTauri()) return
  try {
    const label = getCurrentWindow().label
    await invoke(DESKTOP_COMMANDS.restoreWindowState, { label })
  } catch {
    // 非 Tauri 环境或调用失败,静默忽略
  }
}

/** 重置窗口状态(清除 store 中的窗口记录,下次启动用默认尺寸)。 */
export async function resetWindowState(): Promise<void> {
  if (!isTauri()) return
  try {
    const label = getCurrentWindow().label
    await invoke(DESKTOP_COMMANDS.resetWindowState, { label })
  } catch {
    // 非 Tauri 环境或调用失败,静默忽略
  }
}

/**
 * 清理 WebView2 缓存(Windows:EBWebView 目录,2026-07-29 #6 立)。
 * prod 模式下该目录会无限增长(可达数百 MB),供前端设置项"清理缓存"调用。
 * 清理后建议重启应用。
 * @returns { ok: boolean } 非桌面端静默返回 { ok: false }
 */
export async function clearWebViewCache(): Promise<OkResult> {
  if (!isTauri()) return { ok: false }
  return await invoke<OkResult>('clear_webview_cache')
}

/**
 * 设置托盘状态(2026-07-29 #10):切换 tooltip 表示新消息/AI 思考中。
 * @param status 'idle' | 'new_message' | 'thinking'
 * @param unread 未读条数(2026-11-18 补):>0 时 Rust 侧把它拼进 tooltip,
 *   与任务栏角标上的数字同一个来源 —— 两处口径必须能对上,不允许一个报数一个只说"有新消息"。
 * 非桌面端静默忽略。
 */
export async function setTrayStatus(
  status: 'idle' | 'new_message' | 'thinking',
  unread = 0,
): Promise<void> {
  if (!isTauri()) return
  try {
    await invoke(DESKTOP_COMMANDS.setTrayStatus, { status, unread: normalizeUnreadArg(unread) })
  } catch {
    // 非桌面端或 tray 未初始化,静默忽略
  }
}

/** 条数归一:非有限/负数按 0,Rust 侧收 u32 超上限会反序列化失败。 */
function normalizeUnreadArg(count: number): number {
  return Number.isFinite(count) && count > 0 ? Math.min(Math.trunc(count), 0xffffffff) : 0
}

// ================== 稳定 Launcher 更新链（2026-11-24）==================
// 与旧的 tauri-plugin-updater 链彻底分开：这里不再下载安装器、不再退出安装。
// 壳侧只会在 zip 已验签/解压/落 pending 后返回 ready；前端只负责常驻胶囊与交棒。

type UpdateV2Kind = 'none' | 'update' | 'rollback'

export interface UpdateV2Status {
  supported: boolean
  current: string
  kind: UpdateV2Kind
  available: string | null
  ready: boolean
  mandatory: boolean
  requiresBootstrap: boolean
  /** 用户已点“一会再说”推迟当前待装版本：前端与壳侧都不再自动重启。 */
  autoRestartDeferred?: boolean
  notes: string | null
  /** 待下载 / 已下载的 zip 包体（字节）；legacy feed 可能缺省。 */
  size?: number
  reason: string
}

export interface UpdateV2Event {
  phase: 'download' | 'verify' | 'stage' | 'ready' | 'error'
  version: string | null
  percent: number | null
  /** 已下载字节（仅 download 阶段）。 */
  downloadBytes?: number | null
  /** 总包体（仅 download 阶段；feed 无 size 时为空）。 */
  totalBytes?: number | null
  /** 平均下载速率（字节/秒，仅 download 阶段）。 */
  bytesPerSecond?: number | null
  message: string | null
  code: string | null
}

export interface UpdateV2RollbackNotice {
  from: string
  to: string
  at: number
  reason: string
}

function emptyUpdateV2Status(): UpdateV2Status {
  return {
    supported: false,
    current: '',
    kind: 'none',
    available: null,
    ready: false,
    mandatory: false,
    requiresBootstrap: false,
    notes: null,
    size: 0,
    reason: 'not-tauri',
  }
}

export async function updateV2Check(): Promise<UpdateV2Status> {
  if (!isTauri()) return emptyUpdateV2Status()
  return invoke<UpdateV2Status>('update_v2_check')
}

export async function updateV2Ready(): Promise<UpdateV2Status> {
  if (!isTauri()) return emptyUpdateV2Status()
  return invoke<UpdateV2Status>('update_v2_ready')
}

/** 读取并消费 Launcher 的自动回滚通知（读一次即删，避免反复弹）。 */
export async function updateV2TakeRollbackNotice(): Promise<UpdateV2RollbackNotice | null> {
  if (!isTauri()) return null
  return invoke<UpdateV2RollbackNotice | null>('update_v2_take_rollback_notice')
}

/** 后台暂存；命令本身立即返回，真正进度走 `update-v2` 事件。 */
export async function updateV2Stage(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.updateV2Stage)
}

/** 调用前必须先 flush 草稿；Rust 侧用退出码 42 把进程交棒给父 Launcher。 */
export async function updateV2Restart(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.updateV2Restart)
}

/** 用户点“一会再说”：取消壳侧兜底自动重启，并把推迟状态按版本持久化。 */
export async function updateV2DeferAutoRestart(): Promise<void> {
  if (!isTauri()) return
  await invoke(DESKTOP_COMMANDS.updateV2DeferAutoRestart)
}

/** 设置页“退回上一版”：只写 pending，重启后由 Launcher 切。 */
export async function updateV2Rollback(): Promise<UpdateV2Status> {
  if (!isTauri()) return emptyUpdateV2Status()
  return invoke<UpdateV2Status>('update_v2_rollback')
}

// ================== Computer Control ==================

/** 截图结果(base64 PNG)。 */
interface ScreenshotResult {
  screenshot: string
}

/** 通用操作结果。 */
interface OkResult {
  ok: boolean
}

/** 窗口信息(与 Rust WindowInfo 对齐,camelCase)。 */
interface WindowInfo {
  title: string
  appName: string
  windowId: string
  /** 窗口在屏幕上的 [x, y, width, height](物理像素),2026-08-16 Rust 端已返回真实值 */
  bounds: [number, number, number, number]
}

/** 活动窗口查询结果。 */
interface ActiveWindowResult {
  window: WindowInfo
}

/** 截图区域参数 [x, y, width, height]。 */
type ScreenshotRegion = [number, number, number, number]

/** 鼠标按钮类型。 */
type MouseButton = 'left' | 'right' | 'middle'

/**
 * 截取屏幕截图,返回 base64 编码的 PNG。
 * @param displayIndex 显示器索引(默认 0 主屏幕)
 * @param region 截取区域 [x, y, width, height],不传则截取全屏
 * @returns base64 PNG 字符串,非 Tauri 环境抛错
 */
export async function screenshotScreen(
  displayIndex?: number,
  region?: ScreenshotRegion,
): Promise<ScreenshotResult> {
  requireTauri()
  return await invoke<ScreenshotResult>('screenshot_screen', {
    displayIndex: displayIndex ?? null,
    region: region ?? null,
  })
}

/**
 * 移动鼠标到指定坐标。
 * @param x X 坐标(屏幕像素)
 * @param y Y 坐标(屏幕像素)
 * @param absolute true=绝对定位(默认),false=相对移动
 */
export async function mouseMove(x: number, y: number, absolute?: boolean): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('mouse_move', { x, y, absolute: absolute ?? null })
}

/**
 * 在指定坐标点击鼠标。
 * @param x X 坐标
 * @param y Y 坐标
 * @param button 按钮类型(默认 left)
 * @param count 点击次数(默认 1,上限 10)
 */
export async function mouseClick(
  x: number,
  y: number,
  button?: MouseButton,
  count?: number,
): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('mouse_click', {
    x,
    y,
    button: button ?? null,
    count: count ?? null,
  })
}

/**
 * 滚动鼠标滚轮。
 * @param deltaY 滚动量(正值向上,负值向下)
 * @param x 可选,先移动到指定 X 坐标再滚动
 * @param y 可选,先移动到指定 Y 坐标再滚动
 */
export async function mouseScroll(deltaY: number, x?: number, y?: number): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('mouse_scroll', {
    deltaY,
    x: x ?? null,
    y: y ?? null,
  })
}

/**
 * 输入文本(逐字符输入,支持延迟)。
 * @param text 要输入的文本(上限 10000 字符)
 * @param delay 每个字符间的延迟(毫秒),不传则一次性输入
 */
export async function keyboardType(text: string, delay?: number): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('keyboard_type', { text, delay: delay ?? null })
}

/**
 * 按下并释放单个按键。
 * @param key 按键名(如 'Enter', 'Escape', 'a', 'F1')
 */
export async function keyboardPress(key: string): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('keyboard_press', { key })
}

/**
 * 按下组合快捷键(如 Ctrl+C)。
 * @param keys 按键列表(如 ['Control', 'c']),上限 10 个
 */
export async function keyboardHotkey(keys: string[]): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('keyboard_hotkey', { keys })
}

/**
 * 获取当前活动窗口信息(标题 + 应用名 + 窗口 ID)。
 * 仅 Windows 平台可用,其他平台抛错。
 */
export async function getActiveWindow(): Promise<ActiveWindowResult> {
  requireTauri()
  return await invoke<ActiveWindowResult>('active_window')
}

/** 剪贴板读取结果。 */
interface ClipboardResult {
  clipboard: string
}

/**
 * 读取剪贴板内容。
 * @param format 'text'(默认)或 'image'(返回 base64 dataURL)
 */
export async function clipboardGet(format?: 'text' | 'image'): Promise<ClipboardResult> {
  requireTauri()
  return await invoke<ClipboardResult>('clipboard_get', { format: format ?? null })
}

/**
 * 写入剪贴板。
 * @param content 文本内容(format='text')或 base64 image dataURL(format='image')
 * @param format 'text'(默认)或 'image'
 */
export async function clipboardSet(content: string, format?: 'text' | 'image'): Promise<OkResult> {
  requireTauri()
  return await invoke<OkResult>('clipboard_set', { content, format: format ?? null })
}

// ================== 本机工作区文件通道(2026-11-19 立) ==================
// 与 Qoder / Trae / WorkBuddy 同构的那一半:工作区 = 本机目录,列/读/写在本机进程里
// 完成,不再把路径发给服务端 IHUI_WORKSPACE_ROOTS 白名单。Rust 侧
// `workspace_fs_ipc.rs`,判据在 `workspace_fs_core.rs`(纯 std,可 rustc --test 单跑)。
//
// 边界(前端必须知道的四条):
// 1. `root` 只能来自 `workspacePickRoot()`(宿主弹原生选择器,凭证不经过页面)
//    或 `workspaceAuthorizeRoot()`(页面交上来的路径仍要过 bases + 目录双证)。
// 2. 其余命令只接受**工作区相对路径**(`src/main.ts`),绝对路径 / `..` 一律被拒。
// 3. `state==='rejected'` 时按 `kind` 分支(reason 是给人看的文案)。
// 4. 写入传 `expectedSha256` 可做冲突检测:盘上被别人改过就拒,不静默覆盖。

/** 一条目录项(与 Rust `FsEntryWire` 逐字段对齐)。 */
export interface WorkspaceFsEntry {
  name: string
  /** 工作区相对路径(正斜杠) */
  path: string
  kind: 'file' | 'dir' | 'other'
  size: number
  /** 秒级 Unix 时间戳 */
  modified: number
}

/** 统一回包(与 Rust `FsReply` 逐字段对齐)。 */
interface WorkspaceFsReply {
  state: 'ok' | 'rejected'
  /** `ok` 或拒因分类:root_not_authorized / out_of_bounds / suspicious_input /
   * type_mismatch / too_large / conflict / io_error */
  kind: string
  reason: string
  root: string
  path?: string | null
  entries?: WorkspaceFsEntry[] | null
  content?: string | null
  size?: number | null
  sha256?: string | null
  modified?: number | null
}

/** 由宿主自己弹原生目录选择器并授权;用户取消返回 rejected。 */
export async function workspacePickRoot(): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_pick_root')
}

/** 授权一个已在本机选择器里选到的路径(仍要过 bases + 目录双证)。 */
export async function workspaceAuthorizeRoot(root: string): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_authorize_root', { root })
}

/** 通道自述:边界、上限、当前 root。 */
export async function workspaceFsInfo(): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_fs_info')
}

/** 列目录(不传 dir = 工作区根)。 */
export async function workspaceFsList(dir?: string | null): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_fs_list', { dir: dir ?? null })
}

/** 读文本文件(默认上限由 Rust 侧定,2MiB)。 */
export async function workspaceFsRead(
  path: string,
  maxBytes?: number | null,
): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_fs_read', {
    path,
    maxBytes: maxBytes ?? null,
  })
}

/** stat(可选带内容指纹)。 */

/** 写文本文件(可选前像校验 + 自动建父目录)。 */
export async function workspaceFsWrite(
  path: string,
  content: string,
  opts?: { expectedSha256?: string | null; createParent?: boolean | null },
): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_fs_write', {
    path,
    content,
    expectedSha256: opts?.expectedSha256 ?? null,
    createParent: opts?.createParent ?? null,
  })
}

/** 删除(文件或空目录;recursive 才允许非空目录)。 */
export async function workspaceFsRemove(
  path: string,
  recursive?: boolean | null,
): Promise<WorkspaceFsReply> {
  requireTauri()
  return await invokeIpc<WorkspaceFsReply>('workspace_fs_remove', {
    path,
    recursive: recursive ?? null,
  })
}
// ================== 签到助手本地通道(2026-10-09 WP-C 立) ==================
// 对齐参考项目(Trae-workbuddyAssistant)的桌面专属能力:本机 JWT 捕获 / 设备重置 / 快照管理。
// Rust 侧实现在 apps/desktop/src-tauri/src/checkin_capture.rs,字段名 serde snake_case 原样投影。

/** 本机捕获到的 TRAE 账号(与 Rust `CapturedAccount` 逐字段对齐)。 */
export interface CapturedTraeAccount {
  user_id: string
  /** 展示名(手机→邮箱→账号→昵称,2026-10-15 李总定档);tc 通道才有 */
  nickname?: string
  jwt: string
  /** 人类可读出处:`cookies:<host>(<相对路径>)` / `leveldb:<文件名>`。 */
  source: string
  /** 账号原始 profile(tc 解密容器的 account,含 phone/email/username)。
   * 2026-10-16 立:整体带出后落进 device_map.account,服务端据此按
   * 「手机>邮箱>账号>用户名」重取名(此前只取 nickname 单值,手机号丢失)。 */
  account?: Record<string, unknown> | null
}

/** 设备重置单层结果(与 Rust `ResetLayerReport` 对齐)。 */
interface CheckinResetLayerReport {
  layer: number
  name: string
  ok: boolean
  detail: string
}

/** 设备重置总报告(与 Rust `ResetReport` 对齐)。 */
interface CheckinResetReport {
  layers: CheckinResetLayerReport[]
}

/** 快照备份结果(与 Rust `BackupReport` 对齐)。 */
interface CheckinBackupReport {
  user_id: string
  /** 已备份的相对路径(TRAE 数据目录坐标)。 */
  copied: string[]
  /** TRAE 现场不存在而跳过的相对路径。 */
  missing: string[]
}

/** 快照恢复结果(与 Rust `RestoreReport` 对齐)。 */
interface CheckinRestoreReport {
  user_id: string
  restored: string[]
  missing_in_backup: string[]
}

/** 快照概要(与 Rust `SnapshotSummary` 对齐;kinds 是 9 类里完整存在的 kind 名)。 */
export interface CheckinSnapshotSummary {
  user_id: string
  kinds: string[]
}

/** 探测本机 TRAE 数据目录;未找到返回 null。非 Tauri 环境抛错(调用方须先 isTauri())。 */
export async function checkinDetectTraeDir(): Promise<string | null> {
  requireTauri()
  return await invokeIpc<string | null>('checkin_detect_trae_dir')
}

/** 从本机 TRAE 数据目录捕获 JWT(DPAPI 解 Cookies + leveldb 扫描),按 user_id 去重。 */
export async function checkinCaptureJwts(): Promise<CapturedTraeAccount[]> {
  requireTauri()
  return await invokeIpc<CapturedTraeAccount[]>('checkin_capture_jwts')
}

/** 本机捕获到的 Qoder 会话(与 Rust `CapturedQoderSession` 逐字段对齐,2026-10-10)。
 *  token 从 `%APPDATA%` 下 `com.qoder[cn].app.*` 目录的 auth.v1.dat 解密
 *  (v10 AES-GCM,密钥走 Local State + DPAPI,需同一 Windows 用户);
 *  refreshToken 用于服务端自刷新;machine_* 字段组装引擎所需的
 *  Cosy-* 风控头(录账时整体并入 device_map)。 */
export interface CapturedQoderSession {
  app_dir: string
  /** 展示名(手机→邮箱→账号→昵称,2026-10-15) */
  nickname: string
  /** "cn" | "intl" */
  edition: string
  uid: string
  /** Qoder accessToken(录入时填进 jwt 字段;引擎按 Bearer 头使用) */
  access_token: string
  refreshToken: string
  /** 客户端声明的过期(epoch 秒,缺失 0) */
  expires_at: number
  /** JWT payload exp(epoch 秒,缺失 0) */
  jwt_exp: number
  machine_id: string
  machine_os: string
  machine_hostname: string
  version: string
  machine_token: string
  machine_code: string
  machine_type: string
}

/** 从本机 Qoder 客户端捕获会话(解密 auth.v1.dat),多目录命中按 uid 去重。 */
export async function checkinCaptureQoder(): Promise<CapturedQoderSession[]> {
  requireTauri()
  return await invokeIpc<CapturedQoderSession[]>('checkin_capture_qoder')
}

/** 本机捕获到的 WorkBuddy 登录态(与 Rust `CapturedWorkbuddySession` 逐字段对齐,2026-10-12)。
 *  源文件 `%LOCALAPPDATA%\CodeBuddyExtension\Data\Public\auth\workbuddy-desktop.info`
 *  (回退 %APPDATA% 同路径)。WorkBuddy 桌面端 5.8+ 把 accessToken 包进
 *  {$wbEncrypted} 信封(AES-256-GCM,密钥只活在客户端进程内)⇒ encrypted=true
 *  时 access_token 为空,uid/nickname/domain/expiresAt 照常带出,token 需用户
 *  手动粘贴补齐(WorkBuddy 会话内可读自身环境变量,能自取)。 */
export interface CapturedWorkbuddySession {
  auth_file: string
  uid: string
  nickname: string
  /** auth.domain(如 www.workbuddy.cn) */
  domain: string
  /** token 本体;加密信封形态下为空串 */
  access_token: string
  /** true = accessToken 是加密信封,需手动粘贴 token */
  encrypted: boolean
  /** auth.expiresAt(epoch 秒,缺失 0) */
  expires_at: number
}

/** 从本机 WorkBuddy 桌面端捕获登录态(明文直读;加密形态带 encrypted 标志返回)。 */
export async function checkinCaptureWorkbuddy(): Promise<CapturedWorkbuddySession[]> {
  requireTauri()
  return await invokeIpc<CapturedWorkbuddySession[]>('checkin_capture_workbuddy')
}

/** 本机捕获到的 MiniMax Code 登录态(与 Rust `CapturedMinimaxSession` 逐字段对齐,2026-10-15)。
 *  token 明文存 `~/.minimax/auth/prod/cn/mcode-public/auth.json`(mmoat_ OAuth accessToken);
 *  uid 取 `%APPDATA%\MiniMax\minimax-agent-cn-config.json` 的 sharedUser.realUserID
 *  (签到 query 必填,缺失网关 401)。引擎见 apps/ai-service/app/services/checkin_minimax.py。 */
export interface CapturedMinimaxSession {
  auth_file: string
  /** sharedUser.realUserID(签到必填) */
  uid: string
  /** sharedUser.userName(展示名) */
  nickname: string
  /** mmoat_ 前缀 OAuth accessToken(Authorization: Bearer) */
  access_token: string
  /** mmort_ 前缀 refreshToken(引擎预留,当前不消费) */
  refresh_token: string
  /** auth.json 声明的过期(epoch 秒,缺失 0) */
  expires_at: number
  /** 每账号独立设备指纹(引擎签名用;与独立 IP 组合成完整画像) */
  uuid: string
  device_id: string
}

/** 从本机 MiniMax Code 捕获登录态(读 auth.json + config,零粘贴)。 */
export async function checkinCaptureMinimax(): Promise<CapturedMinimaxSession[]> {
  requireTauri()
  return await invokeIpc<CapturedMinimaxSession[]>('checkin_capture_minimax')
}

/** WorkBuddy 网页登录探测到的账号(与 Rust `WbWebAccount` 对齐,2026-10-12)。 */
interface WorkbuddyWebLoginAccount {
  uid: string
  nickname: string
}

/** WorkBuddy 网页登录探测结果(与 Rust `WebLoginProbe` tag= status 逐态对齐)。
 *  2026-10-18:`not_logged_in` 带 message(Cookie 无效/已过期的原因,如实告知用户)。
 *  2026-12-22 第 241 批(F-060 收口):`ok` 不再回传 `cookie` —— 凭据整串只活在
 *  Rust 进程内,入库改由 `checkinWorkbuddyWebImport` / `magpieBrowserLoginImport`
 *  直读 jar 直投,前端仅拿账号列表与导入摘要。 */
export type WorkbuddyWebLoginProbe =
  | { status: 'no_window' }
  | { status: 'no_cookie' }
  | { status: 'not_logged_in'; message?: string }
  | {
      status: 'ok'
      accounts: WorkbuddyWebLoginAccount[]
      /** 网页登录态能否驱动签到接口(实测;undefined=网络原因未判定) */
      cookie_checkin_ok?: boolean
    }
  | { status: 'error'; message: string }

/** 直投入库时单个账号的失败原因(与 Rust `WbImportFailure` 对齐)。 */
export interface WorkbuddyWebImportFailure {
  name: string
  message: string
}

/** WorkBuddy 网页登录直投入库结果(与 Rust `WbWebImportResult` 对齐;无凭据字段)。 */
export type WorkbuddyWebImportResult =
  | { status: 'no_window' }
  | { status: 'no_cookie' }
  | { status: 'not_logged_in'; message?: string }
  | {
      status: 'ok'
      accounts: WorkbuddyWebLoginAccount[]
      imported: number
      failed: WorkbuddyWebImportFailure[]
      cookie_checkin_ok?: boolean
    }
  | { status: 'error'; message: string }

/** 号池一键重登/登录面板直投入池结果(与 Rust `MagpieBrowserImportResult` 对齐)。 */
export type MagpieBrowserImportResult =
  | { status: 'no_window' }
  | { status: 'no_cookie' }
  | { status: 'not_logged_in'; message?: string }
  | { status: 'ok'; provider: string; imported: number }
  | { status: 'error'; message: string }

/** WorkBuddy 站点根(登录成功后页面会从 /login/ 跳走,匹配登录态时用 origin 而非路径)。 */
export const WB_WEB_LOGIN_ORIGIN = 'https://www.workbuddy.cn'

/** WorkBuddy 网页登录**真实登录页**(2026-10-15 修:WB_WEB_LOGIN_ORIGIN 是产品营销
 *  首页,只有下载/介绍、没有任何登录入口,拿它开窗用户根本登不了)。真登录页 =
 *  /login/(站点自身登录弹窗 iframe 同款参数:platform=website&state=2&product=
 *  workbuddy,微信/企业微信扫码 + 账号密码;参数实证自官网 LoginIframeDialog  bundle
 *  upload-*.js 的登录 URL 构造函数)。redirect_uri 指回本站首页,登录成功后落地。 */
export const WB_WEB_LOGIN_URL =
  'https://www.workbuddy.cn/login/?platform=website&state=2&product=workbuddy' +
  `&redirect_uri=${encodeURIComponent('https://www.workbuddy.cn/')}`

/**
 * 轮询探测(内嵌浏览器版,2026-10-16):读项目内嵌浏览器登录窗 cookie jar
 * (`cookies_for_url`,含 HttpOnly)→ 服务端 `/console/accounts` 验证登录态并取账号。
 * 窗口由 `embedded_browser_open` 建立,Rust 侧按 `BROWSER_LABEL` 取窗,无需前端传端口。
 */
export async function checkinWorkbuddyWebLoginProbe(): Promise<WorkbuddyWebLoginProbe> {
  requireTauri()
  return await invokeIpc<WorkbuddyWebLoginProbe>('checkin_workbuddy_web_login_probe', {})
}

/**
 * 用**用户粘贴的 Cookie**直探测(2026-10-18,主窗默认浏览器版收尾):
 * 默认浏览器登录后应用读不到它的 cookie jar(浏览器安全隔离),用户把 Cookie 粘过来;
 * 与内嵌路径共用同一个服务端探测 ⇒ 同样取到 uid/昵称,「记录好账号」不缺位。
 */
export async function checkinWorkbuddyWebLoginProbeCookie(
  cookie: string,
): Promise<WorkbuddyWebLoginProbe> {
  requireTauri()
  return await invokeIpc<WorkbuddyWebLoginProbe>('checkin_workbuddy_web_login_probe_cookie', {
    cookie,
  })
}

/**
 * 从内嵌浏览器 Cookie jar 直接入库 WorkBuddy 签到账号(2026-12-22 第 241 批,
 * F-060 收口):凭据不经过 JS,只返回导入数与逐账号失败原因。
 */
export async function checkinWorkbuddyWebImport(group?: string): Promise<WorkbuddyWebImportResult> {
  requireTauri()
  return await invokeIpc<WorkbuddyWebImportResult>('checkin_workbuddy_web_import', {
    group: group ?? '',
  })
}

/**
 * 从内嵌浏览器 Cookie jar 直接把账号写入号池(2026-12-22 第 241 批,F-060 收口):
 * 支持 workbuddy / trae;带 `signinId` 时落 Magpie 登录会话回调,否则直接导入号池。
 * 凭据全程留在 Rust,前端只拿 `{provider, imported}` 摘要。
 */
export async function magpieBrowserLoginImport(params: {
  provider: string
  signinId?: string
}): Promise<MagpieBrowserImportResult> {
  requireTauri()
  return await invokeIpc<MagpieBrowserImportResult>('magpie_browser_login_import', {
    provider: params.provider,
    signinId: params.signinId ?? null,
  })
}

/** Trae 网页登录页(2026-10-24):官网手机验证码/抖音登录。 */
export const TRAE_WEB_LOGIN_URL = 'https://www.trae.cn/login'

/**
 * Trae 网页登录探测结果(与 Rust `TraeWebLoginProbe` tag= status 逐态对齐)。
 * 2026-12-22 第 241 批(F-060 收口):`ok` 只回身份与到期时刻,GetUserToken 换出的
 * JWT 与内嵌窗 api.trae.cn Cookie 均留在 Rust;入号池走 `magpieBrowserLoginImport`
 * (`signinId` 回调或直接导入)直读 jar 换票直投。
 */
export type TraeWebLoginProbe =
  | { status: 'no_window' }
  | { status: 'no_cookie' }
  | { status: 'not_logged_in'; message?: string }
  | {
      status: 'ok'
      uid: string
      nickname: string
      /** token 到期(epoch 秒);上游没给则缺省 */
      expires_at?: number
    }
  | { status: 'error'; message: string }

/**
 * 轮询探测 Trae 网页登录态(2026-10-24):读内嵌浏览器对 api.trae.cn 的 cookie jar
 * (含 HttpOnly)→ Rust 侧 POST GetUserToken 换 JWT → 解 uid/展示名。
 */
export async function checkinTraeWebLoginProbe(): Promise<TraeWebLoginProbe> {
  requireTauri()
  return await invokeIpc<TraeWebLoginProbe>('checkin_trae_web_login_probe', {})
}

/**
 * 豆包网页登录页(2026-11-17 立,号池「豆包网页加号」)。
 * 与 Rust `doubao_web_login::DOUBAO_WEB_LOGIN_URL` 同值 —— 改一侧必改另一侧。
 */
export const DOUBAO_WEB_LOGIN_URL = 'https://www.doubao.com/login'

/** 内嵌浏览器 cookie jar 里的一条会话 Cookie(与 Rust `DoubaoCookie` 对齐)。 */
export interface DoubaoWebLoginCookie {
  name: string
  value: string
  domain?: string | null
}

/**
 * 豆包网页登录探测结果(与 Rust `DoubaoWebLoginProbe` tag= status 逐态对齐)。
 * `ok.cookies` 直接作为导入载荷 cookies[](服务端从 uid_tt 派生 uid,前端不造第二份判据);
 * `masked_phone` 上游实测恒为掩码;`phone_match=false` 时 Rust 已改走 error 拒绝出货。
 */
type DoubaoWebLoginProbe =
  | { status: 'no_window' }
  | { status: 'no_cookie' }
  | { status: 'not_logged_in'; message?: string }
  | {
      status: 'ok'
      cookie: string
      cookies: DoubaoWebLoginCookie[]
      masked_phone?: string | null
      phone_match?: boolean | null
    }
  | { status: 'error'; message: string }

/**
 * 把用户在本项目页里填的手机号填进豆包登录页输入框(尽力而为;
 * 页面还没渲染出输入框时返回 true 但可能没填上,前端会在开窗后补打几轮)。
 */
export async function doubaoWebLoginAutofill(phone: string): Promise<boolean> {
  requireTauri()
  return await invokeIpc<boolean>('doubao_web_login_autofill', { phone })
}

/**
 * 轮询探测豆包网页登录态(内嵌浏览器 cookie jar + 上游账号信息核验)。
 * `phone` 传入时 Rust 侧做「填写全号 ↔ 上游掩码」一致性校验,不一致直接 error,
 * 杜绝把 A 号的手机号落到 B 号头上。
 */
export async function doubaoWebLoginProbe(phone?: string): Promise<DoubaoWebLoginProbe> {
  requireTauri()
  return await invokeIpc<DoubaoWebLoginProbe>('doubao_web_login_probe', {
    phone: phone && phone.trim() ? phone.trim() : null,
  })
}

/** 十四层设备标识重置;includeMachineGuid=true 额外尝试注册表 MachineGuid(需 UAC);
 *  cleanBrowserCookies=true 额外清理 Chrome/Edge 中 TRAE 域 Cookie(浏览器运行中该层会失败并报告);
 *  deepReset=true 额外执行深度扩面层(TRAE webview Cookies 库本体/state.vscdb 身份凭据键/日志缓存/
 *  ahanet·monitor 等指纹目录/traereset_bak 旧备份)
 *  ——这是"不卸载达到重装级干净"的补全,执行前须完全退出 TRAE;
 *  resetMac=true 额外改写物理网卡 MAC 地址(硬件指纹层,需管理员权限,网络会闪断数秒,
 *  旧 MAC 自动备份到 %TEMP%\ihui-mac-backup-*.txt 可还原)。 */
export async function checkinResetDeviceIds(
  includeMachineGuid: boolean,
  cleanBrowserCookies: boolean,
  deepReset: boolean,
  resetMac?: boolean,
): Promise<CheckinResetReport> {
  requireTauri()
  return await invokeIpc<CheckinResetReport>('checkin_reset_device_ids', {
    includeMachineGuid,
    cleanBrowserCookies,
    deepReset,
    resetMac: resetMac ?? false,
  })
}

/** 一键解决风控(傻瓜式向导主入口):全 14 层全开(MachineGuid 自动备份后改写),
 *  可选层环境不允许时降级记录不拦流程。 */

/** 全平台聚合一键重置单平台摘要(与 Rust `OneClickPlatformSummary` 对齐;
 *  executed=false = 本机未装/无特征目录,照实 skipped)。 */
interface CheckinOneClickPlatformSummary {
  platform: 'trae' | 'qoder' | 'workbuddy' | 'minimax'
  executed: boolean
  ok: boolean
  detail: string
}

/** 一键解决风控·全平台聚合报告(与 Rust `OneClickAllReport` 对齐,2026-10-16):
 *  TRAE 14 层 + Qoder/WorkBuddy/MiniMax 登出重置;未安装平台 skipped 不拦流程。 */
interface CheckinOneClickAllReport {
  trae: CheckinResetReport
  qoder: { layers: CheckinResetLayerReport[] } | null
  workbuddy: { layers: CheckinResetLayerReport[] } | null
  minimax: { layers: CheckinResetLayerReport[] } | null
  platforms: CheckinOneClickPlatformSummary[]
}

/** 一键解决风控·全平台聚合(2026-10-16):TRAE 14 层 + Qoder/WorkBuddy/MiniMax 登出重置
 *  (强杀进程+登录态隔离+设备身份隔离,本地清除→应用自行重新注册)。 */
export async function checkinOneClickResetAll(): Promise<CheckinOneClickAllReport> {
  requireTauri()
  return await invokeIpc<CheckinOneClickAllReport>('checkin_one_click_reset_all')
}

/** 一键解决风控 Step1.5(2026-10-10 立):拿"重置前记录的旧身份值黑名单"回扫当前
 *  全部 TRAE 现场,给出残留命中数——回答"到底重置干净了没有"。
 *  返回字段与 Rust `ResidualAuditReport` 逐字段同形(serde snake_case)。 */
interface CheckinResidualHit {
  file: string
  count: number
  sample: string
}
export interface CheckinResidualAuditReport {
  ok: boolean
  message: string
  blacklist_size: number
  scanned_files: number
  scanned_mb: number
  sites_present: number
  hard_hits: number
  hard_hit_files: CheckinResidualHit[]
  suspect_hits: number
  registry: string[]
  hardware: string[]
}
export async function checkinAuditTraeResidual(): Promise<CheckinResidualAuditReport> {
  requireTauri()
  return await invokeIpc<CheckinResidualAuditReport>('checkin_audit_trae_residual')
}

/** 当前直连公网出口 IP + 归属地(一键向导 Step2 换网络验证用)。 */
export async function checkinGetPublicIp(): Promise<{
  ip: string
  location: string
}> {
  requireTauri()
  return await invokeIpc<{ ip: string; location: string }>('checkin_get_public_ip')
}

// ================== WorkBuddy 程序一键重置(2026-10-10 立) ==================
// 目标=WorkBuddy Desktop(Electron)本地状态;三档能力与 Rust workbuddy_reset.rs 一一对应。
// 边界:只做本地状态清理;服务端设备解绑/限制解除走 WorkBuddy 官方渠道,不做指纹伪造。

/** 探针:扫描 ~/.workbuddy 顶层条目,分类(可再生缓存/登录态/设备身份/用户资产)并算体量。重 I/O,后端 spawn_blocking。 */

/** 执行进度事件(逐条目经 Tauri Channel 回传)。 */

/** 计划预览单条动作。 */

/** 隔离区信息(列表)。 */

/** 历史台账条目。 */

/** 计划预览:与执行层共用同一份判据,返回"会动什么/多大"的精确清单(执行前展示给用户)。 */

/** 维护清理:只删可再生缓存与日志(logs/traces/tmp/webview 缓存/Crashpad 等,本机实测 ~12.4GB),
 *  保留登录态、记忆、技能、连接器、工作区。kill_running=true 时先强杀 WorkBuddy 进程。
 *  onProgress 逐条目回传执行进度。 */

/** 登出重置:app/session 搬入隔离区(下次启动回登录页,可一键恢复);includeDeviceId=true
 *  连带隔离 device-id(本地清除→应用自行重新注册,不做指纹伪造;服务端限制不受影响)。 */

/** 出厂重置:~/.workbuddy 顶层条目整体搬移到同卷隔离目录(rename,秒级、零数据丢失、可逆),
 *  应用下次启动按首次安装重建。manifest 记录全部条目——隔离区管理卡一键恢复。 */

/** 隔离区列表:扫描用户根目录同卷的全部 .workbuddy-quarantine-<ts>(出厂后根目录为空壳也能列)。 */

/** 从隔离区一键恢复:按 manifest 原样搬回;目标已存在拒绝覆盖(绝不静默覆盖现有数据)。 */

/** 删除隔离区(数据确认不要后的人工清理出口;护栏:目录名格式+父目录必须匹配用户根)。 */

/** 历史台账:每次重置操作留档(reset-history/*.json,按时间倒序)。 */

// ================== Qoder 程序一键重置(2026-10-10 立) ==================
// 目标=Qoder CN 双根:~/.qoder-cn(agent 核心)+ %APPDATA%/com.qodercn.app.stable(Electron 壳)。
// 报告类型与 WorkBuddy 重置共用(Wb* 系列);边界同款:本地清理+官方渠道,不做指纹伪造。

/** Qoder 探针:双根逐条目分类(维护/登录态/设备身份/用户资产)并算体量。 */

/** Qoder 计划预览单条动作(比 Wb 版多中文 reason,分层扩展 2026-10-11)。 */

/** 资产保护层条目(任何档位都不动的用户资产)。 */

/** Qoder 计划预览报告。 */

/** Qoder 残留审计单条目(只读清点,不读内容)。 */

/** Qoder 残留审计报告(签到/登录残留只读清点)。 */

/** Qoder 计划预览:与执行层共用判据,执行前精确列出"会动什么/为什么/保护什么"。 */

/** Qoder 维护清理:清 logs/tmp/file-history(可再生编辑历史)/shell-snapshots 等子条目 +
 *  壳面 Cache/Code Cache/GPUCache;登录态(.auth)、聊天记录(main.sqlite)、项目不动。 */

/** Qoder 登出重置:.auth + Partitions(webview 登录态)搬入隔离区(可一键恢复);
 *  includeDeviceId=true 连带隔离 installation_id + umid-cache.json(本地清除→应用自行重注册)。 */

/** Qoder 出厂重置:两根顶层条目分别整体搬移到各自同卷隔离目录(rename,秒级、零丢失、可逆)。 */

/** Qoder 隔离区列表:扫描两根各自同卷的 .qoder-quarantine-<ts>(同父去重)。 */

/** Qoder 从隔离区一键恢复(按 manifest 原样搬回;目标已存在拒绝覆盖)。 */

/** Qoder 删除隔离区(护栏:目录名格式+父目录必须匹配两根之一)。 */

/** Qoder 历史台账(根① reset-history/*.json,按时间倒序,上限 50)。 */

/** Qoder 残留审计:双根只读清点签到/登录相关残留坐标(存在性+路径,不读内容、不删除)。 */

/** 备份指定账号的 9 类 TRAE 现场文件到应用数据目录快照区。 */
export async function checkinSnapshotBackup(userId: string): Promise<CheckinBackupReport> {
  requireTauri()
  return await invokeIpc<CheckinBackupReport>('checkin_snapshot_backup', { userId })
}

/** 从快照区恢复指定账号的现场文件(覆盖 TRAE 现有同名)。 */
export async function checkinSnapshotRestore(userId: string): Promise<CheckinRestoreReport> {
  requireTauri()
  return await invokeIpc<CheckinRestoreReport>('checkin_snapshot_restore', { userId })
}

/** 列出现有快照(按 user_id)。 */
export async function checkinSnapshotList(): Promise<CheckinSnapshotSummary[]> {
  requireTauri()
  return await invokeIpc<CheckinSnapshotSummary[]>('checkin_snapshot_list')
}

/** 删除指定账号的快照目录。 */
export async function checkinSnapshotDelete(userId: string): Promise<void> {
  requireTauri()
  await invokeIpc('checkin_snapshot_delete', { userId })
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠