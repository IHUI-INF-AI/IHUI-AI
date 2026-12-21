// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 Tauri IPC(`window.__TAURI_INTERNALS__` 注入的 invoke 通道)与宿主事件总线,
// 只服务"桌面壳加载 apps/web"这一形态;浏览器与其他端没有对应能力,因此不进 packages/ 共享层。

import { invoke } from '@tauri-apps/api/core'
import { isTauri } from '@/lib/tauri-bridge'
// L05:命令名统一从注册表取
import { DESKTOP_COMMANDS } from './desktop-commands'

/**
 * 桌面端「托盘/关闭/徽章」偏好的唯一前端出口(2026-09-28 立,用户已批准的桌面功能)。
 *
 * 三条不可漂的写法:
 * 1. **每一次 invoke 都要过就绪闸门**。`__TAURI_INTERNALS__` 由 webview 在页面加载后异步注入
 *    (Windows 上通常 100-500ms),在它注入前发命令必然 reject —— 而本模块的函数是**非 React**
 *    出口,拿不到 `useTauriIpcReady()` 那个 hook,所以那个结论必须由 React 侧用
 *    `markDesktopPrefsIpcReady()` 递进来(见 use-desktop.ts 的两处调用点)。没递进来 ⇒ 一律走
 *    安全默认值,一次 IPC 都不发,浏览器里永不抛错。
 * 2. **有效值只认宿主回传的那一份**。`set_desktop_prefs` 返回的是宿主规范化后的**有效**偏好
 *    (例:`showTrayIcon=false` 时 `closeBehavior` 不可能是 `'hide'`,宿主会给回 `'quit'`)。
 *    前端不得自己推断这种纠正 —— 自己改一遍就等于种下第二份真相,两边一旦漂移,界面显示的
 *    和实际生效的会不是同一件事。
 * 3. **宿主契约的不变量在归一时兜底,但只兜"读法"不兜"写法"**:`normalizeDesktopPrefs` 把
 *    读不到的字段退回默认值,从不发明一个宿主没给的行为值。
 */

// ================== 契约类型(JS 面 camelCase;线上两种拼法都认,见下面 WIRE_KEY_ALIASES) ==================

/**
 * 托盘菜单项的封闭集 —— 顺序与 `apps/desktop/src-tauri/src/desktop_prefs.rs` 的
 * `TRAY_MENU_ITEMS` **逐项同序**(该表是唯一真相源,本数组是它在 JS 面的投影)。
 *
 * 2026-12-15 修正:此前这里只有 7 项,漏了 `master` / `always_on_top` / `device_executor`
 * / `relay_switch`。后果不是"少显示四个开关"那么轻 —— `normalizeDesktopPrefs` 会按本表
 * 过滤宿主回传的列表,用户在设置页保存一次菜单项,就会把这三项从
 * `desktop-behavior.json` 里静默抹掉(菜单里对应项随之消失,且没人报错)。
 * 对账判据:`apps/web/src/lib/__tests__/desktop-tray-menu-parity.test.ts` 直接读 Rust 源码比对。
 */
export const DESKTOP_TRAY_MENU_ITEM_KEYS = [
  'master',
  'new_chat',
  'show',
  'hide',
  'theme',
  'settings',
  'update',
  'always_on_top',
  'device_executor',
  'quit',
  'relay_switch',
] as const

export type DesktopTrayMenuItemKey = (typeof DESKTOP_TRAY_MENU_ITEM_KEYS)[number]

/**
 * 普通用户可见可勾的托盘项(设置页渲染的就是这十项,顺序同登记表)。
 * 排除 `relay_switch`:它需要本机仓库 + 号池库 + `apps/api/.env`,普通用户勾了
 * 点下去只会得到"号池未就绪"——属于操作员专属项(Rust: `is_operator_only_tray_item`)。
 */
export const DESKTOP_TRAY_MENU_CUSTOMIZABLE_KEYS = [
  'master',
  'new_chat',
  'show',
  'hide',
  'theme',
  'settings',
  'update',
  'always_on_top',
  'device_executor',
  'quit',
] as const satisfies readonly DesktopTrayMenuItemKey[]

/** 「退出」是代码级不变量(Rust: `TRAY_MENU_QUIT_ID`),菜单里恒在,不允许被取消勾选。 */
export const DESKTOP_TRAY_MENU_LOCKED_KEY: DesktopTrayMenuItemKey = 'quit'

/** 点窗口关闭按钮时的行为:收进托盘 / 直接退出 / 每次问。 */
export type DesktopCloseBehavior = 'hide' | 'quit' | 'ask'

/** 托盘图标的单击语义。 */
export type DesktopTraySingleClick = 'menu' | 'toggle_window'

/** 关闭询问弹窗的一次答复(比偏好档位多一个 `cancel`)。 */
export type DesktopCloseChoice = DesktopCloseBehavior | 'cancel'

export interface DesktopPrefs {
  showTrayIcon: boolean
  closeBehavior: DesktopCloseBehavior
  launchMinimized: boolean
  traySingleClick: DesktopTraySingleClick
  unreadBadge: boolean
  trayMenuItems: DesktopTrayMenuItemKey[]
  /** 主窗口是否置顶(宿主默认 false;只有用户显式打开才进置顶层) */
  alwaysOnTop: boolean
  /** 首页常驻桌面(壁纸模式):开屏首页钉在桌面上、不再以独立窗口打开;仅本机,不注入令牌 */
  homeWallpaperMode: boolean
  /** 对标 Magpie Keep awake:开着时桌面端持续阻止系统自动睡眠(与长任务锁并存,互不清除) */
  keepAwake: boolean
}

/** 补丁形态:只带要改的键;宿主按整份偏好做规范化后回传。 */
export type DesktopPrefsPatch = Partial<DesktopPrefs>

const CLOSE_BEHAVIORS: readonly DesktopCloseBehavior[] = ['hide', 'quit', 'ask']
const TRAY_SINGLE_CLICKS: readonly DesktopTraySingleClick[] = ['menu', 'toggle_window']
const CLOSE_CHOICES: readonly DesktopCloseChoice[] = ['hide', 'quit', 'cancel']

/**
 * 线上字段名的两种拼法(camelCase = JS 契约面,snake_case = 宿主实际收发的那一份)。
 *
 * 为什么必须两种都认、两种都发:`apps/desktop/src-tauri/src/desktop_prefs.rs` 里的
 * `DesktopPrefs` / `DesktopPrefsPatch` **没有** `#[serde(rename_all = "camelCase")]`
 * (落盘文件 `desktop-behavior.json` 也刻意用 snake_case,与既有 `tray-settings.json` 同一套先例),
 * 而 Tauri 只把**命令入参的最外层键**转成 camelCase —— 结构体字段不在它的改名范围内。
 * 于是只发 camelCase 的 patch 会被容器级 `#[serde(default)]` 当成未知键**静默丢弃**:
 * 现象是"开关点了弹「已保存」,宿主那边一个字节都没变",而两侧账面全绿。
 * 读侧同一型:`get_desktop_prefs` 的回复是 snake_case,只认 camelCase 就等于永远读到默认档。
 *
 * 这不是把契约改名(类型面仍是 camelCase,UI 与测试都不动),而是让**同一次调用带上两种拼法**,
 * 宿主哪天补上 `rename_all` 也不必回头改前端。
 */
const WIRE_KEY_ALIASES = {
  showTrayIcon: 'show_tray_icon',
  closeBehavior: 'close_behavior',
  launchMinimized: 'launch_minimized',
  traySingleClick: 'tray_single_click',
  unreadBadge: 'unread_badge',
  trayMenuItems: 'tray_menu_items',
  alwaysOnTop: 'always_on_top',
  homeWallpaperMode: 'home_wallpaper_mode',
  keepAwake: 'keep_awake',
} as const satisfies Record<keyof DesktopPrefs, string>

/** 字符串 → 偏好键名的窄化(不 cast:登记表里没有的键就是不属于本契约)。 */
function isPrefKey(value: string): value is keyof DesktopPrefs {
  return Object.prototype.hasOwnProperty.call(WIRE_KEY_ALIASES, value)
}

/** 宿主 JSON 里读一个偏好字段:camelCase 优先,回落 snake_case。 */
function readWireField(source: Record<string, unknown>, key: keyof DesktopPrefs): unknown {
  const camel = source[key]
  return camel === undefined ? source[WIRE_KEY_ALIASES[key]] : camel
}

/** patch → 线上补丁:每个填了的键同时给出两种拼法,未填的键一个都不带。 */
function toWirePatch(patch: DesktopPrefsPatch): Record<string, unknown> {
  const wire: Record<string, unknown> = {}
  for (const key of Object.keys(patch)) {
    if (!isPrefKey(key)) continue
    const value = patch[key]
    if (value === undefined) continue
    wire[key] = value
    wire[WIRE_KEY_ALIASES[key]] = value
  }
  return wire
}

/** 默认档(与 Rust 侧偏好结构体的默认值逐字同义)。 */
export function defaultDesktopPrefs(): DesktopPrefs {
  return {
    showTrayIcon: true,
    closeBehavior: 'ask',
    launchMinimized: false,
    // 2026-12-15 与 Rust 同步:菜单只剩「退出」时,左键改当窗口开关(不再弹空菜单)
    traySingleClick: 'toggle_window',
    unreadBadge: true,
    // 默认菜单只剩「退出」;其余项在 设置 → 桌面行为 里勾选(Rust: default_tray_menu_items)
    trayMenuItems: [DESKTOP_TRAY_MENU_LOCKED_KEY],
    // 与宿主 Default 同义:默认不置顶(置顶会盖住其他程序)
    alwaysOnTop: false,
    // 首页常驻桌面默认关:只有用户显式开启才生效
    homeWallpaperMode: false,
    // 保持唤醒默认关:不替用户改系统电源行为
    keepAwake: false,
  }
}

/** 未知值 → 联合成员的类型守卫(不写 cast、不用 any:membership 测试本身就是窄化证据)。 */
function isMember<T extends string>(choices: readonly T[]): (value: unknown) => value is T {
  return (value: unknown): value is T =>
    typeof value === 'string' && (choices as readonly string[]).includes(value)
}

/**
 * 宿主 JSON → `DesktopPrefs`:逐字段窄化,读不到的退回默认值。
 *
 * `trayMenuItems` 刻意按**本地封闭集的顺序**重排并丢弃未知项:宿主不会发明新键,
 * 而 UI 是照这张表渲染的,未知键进来只会得到一个没有任何说明的开关系。
 * 「退出」一项由宿主契约保证恒在(它会自行补上),这里不替它兜 —— 前端补一次就是
 * 第二份真相,而宿主那句保证是可测的。
 */
export function normalizeDesktopPrefs(raw: unknown): DesktopPrefs {
  const fallback = defaultDesktopPrefs()
  if (typeof raw !== 'object' || raw === null) return fallback
  const source = raw as Record<string, unknown>

  const rawItems = readWireField(source, 'trayMenuItems')
  const list: readonly unknown[] | null = Array.isArray(rawItems) ? rawItems : null
  const trayMenuItems = list
    ? DESKTOP_TRAY_MENU_ITEM_KEYS.filter((key) => list.includes(key))
    : fallback.trayMenuItems

  const showTrayIcon = readWireField(source, 'showTrayIcon')
  const closeBehavior = readWireField(source, 'closeBehavior')
  const launchMinimized = readWireField(source, 'launchMinimized')
  const traySingleClick = readWireField(source, 'traySingleClick')
  const unreadBadge = readWireField(source, 'unreadBadge')
  const alwaysOnTop = readWireField(source, 'alwaysOnTop')
  const homeWallpaperMode = readWireField(source, 'homeWallpaperMode')
  const keepAwake = readWireField(source, 'keepAwake')

  return {
    showTrayIcon: typeof showTrayIcon === 'boolean' ? showTrayIcon : fallback.showTrayIcon,
    closeBehavior: isMember(CLOSE_BEHAVIORS)(closeBehavior)
      ? closeBehavior
      : fallback.closeBehavior,
    launchMinimized:
      typeof launchMinimized === 'boolean' ? launchMinimized : fallback.launchMinimized,
    traySingleClick: isMember(TRAY_SINGLE_CLICKS)(traySingleClick)
      ? traySingleClick
      : fallback.traySingleClick,
    unreadBadge: typeof unreadBadge === 'boolean' ? unreadBadge : fallback.unreadBadge,
    alwaysOnTop: typeof alwaysOnTop === 'boolean' ? alwaysOnTop : fallback.alwaysOnTop,
    homeWallpaperMode:
      typeof homeWallpaperMode === 'boolean' ? homeWallpaperMode : fallback.homeWallpaperMode,
    keepAwake: typeof keepAwake === 'boolean' ? keepAwake : fallback.keepAwake,
    trayMenuItems,
  }
}

// ================== 就绪闸门 ==================

let ipcReady = false

/** 由 React 侧(useDesktop / useDesktopEvents)在 IPC 确认注入后调用,幂等。 */
export function markDesktopPrefsIpcReady(): void {
  ipcReady = true
}

/** 现在能安全地发 IPC 吗?(浏览器恒 false) */
export function isDesktopPrefsAvailable(): boolean {
  return ipcReady && isTauri()
}

// ================== 命令出口 ==================

/**
 * 读取当前偏好。
 * @returns 浏览器/未就绪 ⇒ 默认档(可渲染,不报错);宿主报错 ⇒ **null**(读不到 ≠ 全是默认值)
 */
export async function getDesktopPrefs(): Promise<DesktopPrefs | null> {
  if (!isDesktopPrefsAvailable()) return defaultDesktopPrefs()
  try {
    return normalizeDesktopPrefs(await invoke<unknown>('get_desktop_prefs'))
  } catch (error) {
    console.warn('[desktop-prefs] get_desktop_prefs 失败:', error)
    return null
  }
}

/**
 * 写入补丁并取回**宿主规范化后的有效偏好**。
 * @returns 有效偏好;失败/不可用 ⇒ null(调用方须保留旧状态并提示保存失败)
 */
export async function setDesktopPrefs(patch: DesktopPrefsPatch): Promise<DesktopPrefs | null> {
  if (!isDesktopPrefsAvailable()) return null
  try {
    // 线上补丁两种拼法都带(camelCase 保契约、snake_case 保宿主真读得到),见 WIRE_KEY_ALIASES
    return normalizeDesktopPrefs(
      await invoke<unknown>('set_desktop_prefs', { patch: toWirePatch(patch) }),
    )
  } catch (error) {
    console.warn('[desktop-prefs] set_desktop_prefs 失败:', error)
    return null
  }
}

/**
 * 答复一次「点关闭按钮怎么办」的询问。
 *
 * 宿主等这个答复**只有 3 秒**,超时即走它自己的兜底并记一条日志 —— 所以调用方必须
 * 对每个 `desktop-close-requested` 事件恰好答复一次(少答 = 走兜底,重复答 = 语义未定义)。
 * 这里刻意不返回成功与否:调用方除了"继续等宿主兜底"没有第二种处置动作,
 * 多一个返回值只会多一个被忽略的分支。
 */
export async function resolveCloseChoice(
  choice: DesktopCloseChoice,
  remember: boolean,
): Promise<void> {
  if (!isMember(CLOSE_CHOICES)(choice)) {
    console.warn('[desktop-prefs] resolve_close_choice 收到未知档位,已忽略')
    return
  }
  if (!isDesktopPrefsAvailable()) {
    console.warn('[desktop-prefs] 宿主未就绪,关闭询问未被答复(将走 Rust 侧 3s 兜底)')
    return
  }
  try {
    await invoke(DESKTOP_COMMANDS.resolveCloseChoice, { choice, remember })
  } catch (error) {
    console.warn('[desktop-prefs] resolve_close_choice 失败:', error)
  }
}

/**
 * 任务栏角标要显示的「待处理总数」(2026-11-18 立,单一口径)。
 *
 * 口径 = 未读系统通知 + 未读站内消息。两路都是**服务端真值**
 * (`/notifications/unread-count` 初始化 + WS 增量),不是前端自己累加猜出来的数。
 *
 * 为什么不把"agent 任务完成"也算进来:那类事件目前只有 SSE 看板帧
 * (`task_completed`/`task_failed`),既没有落库的通知、也没有"看过没有"的已读位 ——
 * 前端拿内存里的这几次推送凑数,刷新一次就归零,那是编数字而不是统计。
 * 要并进来必须先有一条真通知(落库 + 已读),属于通知链路的事,不该在角标里假装。
 *
 * 非有限/负值逐项归零:任何一个源坏掉都不该把总数算成 NaN 或负数(那会让角标永远消失)。
 */
export interface DesktopBadgeCounts {
  notificationUnread: number
  messageUnread: number
}

export function resolveDesktopBadgeCount(counts: DesktopBadgeCounts): number {
  const clean = (value: number): number =>
    Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  return clean(counts.notificationUnread) + clean(counts.messageUnread)
}

/**
 * 同步未读徽章(Windows 任务栏 overlay icon)。
 *
 * 线上参数是**条数**而不是布尔:宿主签名 `set_desktop_badge(app, unread: u32)` ——
 * 给它传 `true` 会在 serde 反序列化那一层就报"invalid type: boolean, expected u32",
 * 于是徽章永远画不出来(而 tooltip 一切正常,现象只像是"红点这功能没生效")。
 * `unreadBadge=false` 或 `unread=0` ⇒ 宿主自己清掉 overlay:要不要真的画由宿主按偏好决定,
 * 前端不再抄一份开关判断。
 * 浏览器/未就绪 ⇒ no-op,这是正常路径,不喊。
 */
export async function setDesktopBadge(unreadCount: number): Promise<void> {
  if (!isDesktopPrefsAvailable()) return
  // u32 上界钳一下:非有限值/负数按 0(清徽章),超出上限按上限(仍是"有未读")
  const unread =
    Number.isFinite(unreadCount) && unreadCount > 0
      ? Math.min(Math.trunc(unreadCount), 0xffffffff)
      : 0
  try {
    await invoke(DESKTOP_COMMANDS.setDesktopBadge, { unread })
  } catch (error) {
    console.warn('[desktop-prefs] set_desktop_badge 失败:', error)
  }
}

// ================== 宿主 → 前端的偏好变更 ==================

/** 取 CustomEvent 的 detail(不给 `any` 开口子:只承认"有个 detail 字段")。 */
function detailOf(event: Event): unknown {
  return 'detail' in event ? (event as { detail: unknown }).detail : null
}

/**
 * 订阅「宿主侧偏好已变更」(托盘菜单改主题/在另一处改设置都会广播它)。
 *
 * 事件名在这里、在 `use-desktop.ts` 的 `listen()` 与 `new CustomEvent()` 两处逐字同形 ——
 * 这条三层链(Rust emit → 桥接端 listen + 再派发 → 消费端 addEventListener)由
 * `scripts/check-desktop-event-wiring.mjs` 对账,改名必须同时改完三处。
 * 本函数就是那个"消费端":桥接文件自己被对账排除在外,把监听写进 use-desktop.ts
 * 等于派发出去没人接(账面绿而托盘改了设置页不动)。
 */
export function subscribeDesktopPrefsChanged(onPrefs: (prefs: DesktopPrefs) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event): void => {
    onPrefs(normalizeDesktopPrefs(detailOf(event)))
  }
  window.addEventListener('desktop-prefs-changed', handler)
  return () => window.removeEventListener('desktop-prefs-changed', handler)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
