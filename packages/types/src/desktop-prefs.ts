// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端(Desktop)本地偏好的跨设备漫游形状 —— 唯一真相源。
 *
 * 分工:偏好的**语义**只由桌面端(Rust 侧那份本地文件)解释;服务端只搬运这个对象,
 * 因此它不得在别处被第二次描述。`packages/database` 的 jsonb 列刻意不带 `$type`
 * (那需要在 schema 包里再抄一份形状),读回来时统一过本文件的 `checkDesktopPrefs`。
 *
 * 校验住在这一侧而不是端内:AGENTS §3 的"unknown + 类型守卫"口径,且 `@ihui/types`
 * 不依赖 zod(见其 package.json),端内 zod 只负责信封(见 apps/api 的 desktop-prefs 路由)。
 */

/** 关闭按钮的行为档位。 */
export const DESKTOP_CLOSE_BEHAVIORS = ['hide', 'quit', 'ask'] as const

/** 托盘单击的行为档位。 */
export const DESKTOP_TRAY_SINGLE_CLICKS = ['menu', 'toggle_window'] as const

export type DesktopCloseBehavior = (typeof DESKTOP_CLOSE_BEHAVIORS)[number]
export type DesktopTraySingleClick = (typeof DESKTOP_TRAY_SINGLE_CLICKS)[number]

/** 桌面端可漫游的偏好项(与 Rust 侧本地文件里的键位一一对应)。
 *
 * 2026-11-19 补 `alwaysOnTop`:桌面端 2026-11-18 起把「窗口置顶」升格为可持久化偏好
 * (托盘项 id `always_on_top` + 前端图钉共用同一枚值),web 侧 bridge 的契约已随之加键。
 * 漫游侧此前仍是六键 ⇒ 读回本地默认档(含该键)会被当成"未知字段"判脏而落 unknown,
 * 推送也会被服务端 400 拒掉 —— 两处必须同笔改,这里补齐。 */
export type DesktopPrefs = {
  showTrayIcon: boolean
  closeBehavior: DesktopCloseBehavior
  launchMinimized: boolean
  traySingleClick: DesktopTraySingleClick
  unreadBadge: boolean
  trayMenuItems: string[]
  alwaysOnTop: boolean
  /**
   * 首页常驻桌面(壁纸模式)。2026-12-13 由桌面端与 web bridge 同时加键,
   * 2026-12-15 补到这里 —— 漏这一笔的后果不是"少同步一个开关":
   * `checkDesktopPrefs` 是**严格对象**校验,多一个未知键就整份判脏,
   * 于是开了漫游的账号读回来恒为 `unknown`,整条跨设备同步等于失效。
   */
  homeWallpaperMode: boolean
  /** 保持唤醒(对标 Magpie Keep awake)。缺失按 false 补;显式给了必须是布尔。 */
  keepAwake: boolean
}

/**
 * `GET/PUT /api/desktop/prefs` 的响应载荷。
 *
 * `enabled:false` 时 `prefs` 一律为 `null` —— 漫游关着的行**不是**权威值,
 * 端上必须回落到本地那份(契约写在这里,免得各端各自"顺手"读那个对象)。
 */
export type DesktopPrefsPayload = {
  enabled: boolean
  prefs: DesktopPrefs | null
}

/** 校验结果:成功带回**归一后**的对象,失败带回可直接进响应体的原因。 */
export type DesktopPrefsCheck = { ok: true; value: DesktopPrefs } | { ok: false; reason: string }

/** 允许出现的键位清单(拒绝多余键用;新增字段时这里与下方构造必须同笔改)。 */
export const DESKTOP_PREFS_KEYS = [
  'showTrayIcon',
  'closeBehavior',
  'launchMinimized',
  'traySingleClick',
  'unreadBadge',
  'trayMenuItems',
  'alwaysOnTop',
  'homeWallpaperMode',
  'keepAwake',
] as const satisfies readonly (keyof DesktopPrefs)[]

const CLOSE_BEHAVIOR_SET: ReadonlySet<string> = new Set<string>(DESKTOP_CLOSE_BEHAVIORS)
const TRAY_SINGLE_CLICK_SET: ReadonlySet<string> = new Set<string>(DESKTOP_TRAY_SINGLE_CLICKS)

// Set 判据只收窄到 string,得用类型谓词把档位带回来(否则下面构造对象时类型对不上)
const isCloseBehavior = (raw: string): raw is DesktopCloseBehavior => CLOSE_BEHAVIOR_SET.has(raw)
const isTraySingleClick = (raw: string): raw is DesktopTraySingleClick =>
  TRAY_SINGLE_CLICK_SET.has(raw)

const rejected = (reason: string): DesktopPrefsCheck => ({ ok: false, reason })

/**
 * 任意输入 → 已校验的 `DesktopPrefs`,或拒绝原因。
 *
 * 三条刻意的口径:
 * 1. **严格对象**:多余键与缺键都拒。半吊子载荷写进库之后,下一次读的人会以为自己
 *    那份默认值生效了 —— 那正是本仓最高频的"账面绿、实际没人知道发生了什么"。
 *    唯一例外是 `alwaysOnTop`:它是 2026-11-18 才升格的档,库里存量行(以及还没升级的
 *    客户端)不带该键;缺失时按 false 补,显式给了就必须是布尔(见下方单条判据)。
 * 2. **不做任何强转**:`"true"` / 数字 / null 都不算布尔,不给默认值兜底。
 * 3. 返回值是**新建的对象**而非入参引用,调用方拿到的东西不会随入参被外部改写。
 */
export function checkDesktopPrefs(value: unknown): DesktopPrefsCheck {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return rejected('prefs 必须是一个对象')
  }
  const raw = value as Record<string, unknown>

  for (const key of Object.keys(raw)) {
    if (!(DESKTOP_PREFS_KEYS as readonly string[]).includes(key)) {
      return rejected(`prefs 含未知字段: ${key}`)
    }
  }

  if (typeof raw.showTrayIcon !== 'boolean') return rejected('prefs.showTrayIcon 必须是布尔值')
  const closeBehavior = raw.closeBehavior
  if (typeof closeBehavior !== 'string' || !isCloseBehavior(closeBehavior)) {
    return rejected(`prefs.closeBehavior 必须是 ${DESKTOP_CLOSE_BEHAVIORS.join(' / ')} 之一`)
  }
  if (typeof raw.launchMinimized !== 'boolean') {
    return rejected('prefs.launchMinimized 必须是布尔值')
  }
  const traySingleClick = raw.traySingleClick
  if (typeof traySingleClick !== 'string' || !isTraySingleClick(traySingleClick)) {
    return rejected(`prefs.traySingleClick 必须是 ${DESKTOP_TRAY_SINGLE_CLICKS.join(' / ')} 之一`)
  }
  if (typeof raw.unreadBadge !== 'boolean') return rejected('prefs.unreadBadge 必须是布尔值')
  if (!Array.isArray(raw.trayMenuItems)) return rejected('prefs.trayMenuItems 必须是字符串数组')
  // 单趟边验边拷:既拒绝了非字符串元素,又不会把调用方数组的引用留在返回值里。
  const trayMenuItems: string[] = []
  for (const item of raw.trayMenuItems) {
    if (typeof item !== 'string') return rejected('prefs.trayMenuItems 必须是字符串数组')
    trayMenuItems.push(item)
  }
  // 2026-11-19 新增的置顶档:宿主缺省 false,但**显式给出的必须是布尔** ——
  // 缺失时由 Rust 侧 serde default 兜底,漫游侧不发明默认值(与其它布尔档同一条口径)。
  if (raw.alwaysOnTop !== undefined && typeof raw.alwaysOnTop !== 'boolean') {
    return rejected('prefs.alwaysOnTop 必须是布尔值')
  }
  // 2026-12-15 新增的壁纸模式档:与 alwaysOnTop 同一条口径 —— 缺失时按 false 补,
  // 显式给了就必须是布尔(库里存量行与旧客户端都不带这个键)。
  if (raw.homeWallpaperMode !== undefined && typeof raw.homeWallpaperMode !== 'boolean') {
    return rejected('prefs.homeWallpaperMode 必须是布尔值')
  }
  // 2026-12-21 新增的保持唤醒档:同样缺失按 false 补,显式非布尔拒绝。
  if (raw.keepAwake !== undefined && typeof raw.keepAwake !== 'boolean') {
    return rejected('prefs.keepAwake 必须是布尔值')
  }

  // 返回类型标注为 DesktopPrefs:给类型加字段而这里没跟着补 ⇒ tsc 直接红,
  // 不需要再造一层"清单↔类型"断言去兜。
  const value6: DesktopPrefs = {
    showTrayIcon: raw.showTrayIcon,
    closeBehavior,
    launchMinimized: raw.launchMinimized,
    traySingleClick,
    unreadBadge: raw.unreadBadge,
    trayMenuItems,
    alwaysOnTop: (raw.alwaysOnTop as boolean | undefined) ?? false,
    homeWallpaperMode: (raw.homeWallpaperMode as boolean | undefined) ?? false,
    keepAwake: (raw.keepAwake as boolean | undefined) ?? false,
  }
  return { ok: true, value: value6 }
}

/**
 * `checkDesktopPrefs` 的布尔投影(只问"像不像",不要原因时用)。
 *
 * 单点实现不复制:它是上面那个函数的降格投影,判据变了这里跟着变,不存在第二份真相。
 */
export function isDesktopPrefs(value: unknown): value is DesktopPrefs {
  return checkDesktopPrefs(value).ok
}

/**
 * 库里读出的一行(或没有行)→ 响应载荷。
 *
 * `enabled` 为假 ⇒ `prefs` 恒 null(非权威);行存在但载荷已不合法 ⇒ 同样回 null,
 * 但**不**替用户把 enabled 翻成 false(那是端上的开关,不是服务端该做的决定)。
 */
export function projectDesktopPrefsPayload(
  row: { enabled: boolean; prefs: unknown } | undefined,
): DesktopPrefsPayload {
  if (!row || !row.enabled) return { enabled: false, prefs: null }
  const check = checkDesktopPrefs(row.prefs)
  return { enabled: true, prefs: check.ok ? check.value : null }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
