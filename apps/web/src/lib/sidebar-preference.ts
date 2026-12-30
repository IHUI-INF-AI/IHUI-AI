// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 侧边栏折叠偏好在 localStorage 以及同名 cookie 中的唯一存储键(服务端凭 cookie 在 SSR 阶段就知道偏好)。 */
export const SIDEBAR_KEY = 'sidebar-collapsed'
/** 折叠偏好 cookie 的有效期(秒):一年,与 localStorage 长期偏好同寿命。 */
export const SIDEBAR_COOKIE_MAX_AGE = 31536000

/** 把存储里的原始值解析成布尔偏好;无法识别返回 null。 */
export function parseSidebarCollapsed(raw: string | null | undefined): boolean | null {
  if (raw === 'true') return true
  if (raw === 'false') return false
  return null
}

/** 把存储里的原始宽度解析成合法像素值（取整到整数）；非数字或越界返回 null。
 *  2026-12-30 收口：此前「读值 → 解析 → 夹紧/取整」在 layout.tsx 内联脚本、Sidebar 首次
 *  effect、storage 监听三处各写一遍，且只有 effect 那份没取整（175.5 能钻进 state）。 */
export function parseSidebarWidth(
  raw: string | null | undefined,
  min: number,
  max: number,
): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  if (!Number.isFinite(n) || n < min || n > max) return null
  return Math.round(n)
}

/** 生成写入 document.cookie 的偏好串(path=/ 全站可见,同站 Lax)。 */
export function buildSidebarCookie(value: boolean): string {
  return `${SIDEBAR_KEY}=${value ? 'true' : 'false'}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; SameSite=Lax`
}

/** 读取本地存储的折叠偏好(隐私模式/被禁用时返回 null,不抛错)。 */
export function readStoredSidebarCollapsed(): boolean | null {
  try {
    return parseSidebarCollapsed(window.localStorage.getItem(SIDEBAR_KEY))
  } catch {
    return null
  }
}

/** 折叠偏好唯一的双写出口:localStorage(跨标签 storage 事件沿用) + cookie(SSR 可读)。 */
export function writeSidebarCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_KEY, String(value))
  } catch {
    // localStorage 不可用(隐私模式/配额满):cookie 仍然写入,SSR 首屏照常按折叠态输出
  }
  try {
    if (typeof document !== 'undefined') document.cookie = buildSidebarCookie(value)
  } catch {
    // document 不可用(SSR):忽略
  }
}

/**
 * 程序化折叠侧边栏的唯一信号通道(2026-12-28 李总定规):
 * 内置浏览器页面打开时侧边栏自动收回(折叠成图标条)、关掉后自动恢复。
 * 侧边栏折叠态已下沉在 Sidebar 内部( useState 本地态),跨组件改不了,只能走广播;
 * 本函数只负责「请求」,真正落 state 由 Sidebar 监听后 setCollapsed → 再经上面的唯一出口持久化。
 */
export const SIDEBAR_COLLAPSE_EVENT = 'ihui:sidebar-collapse-request'

/** 请求侧边栏折叠(true=收成图标条)或恢复展开(false)。SSR 无 window 时静默忽略。 */
export function requestSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<boolean>(SIDEBAR_COLLAPSE_EVENT, { detail: collapsed }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
