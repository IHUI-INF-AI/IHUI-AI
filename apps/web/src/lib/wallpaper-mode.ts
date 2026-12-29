// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面大屏壁纸模式（Windows 壁纸宿主带 `?wallpaper=1` 打开）的唯一前端真相源。
 * 宿主只负责在页面根元素写 `data-wallpaper="1"` 标记与首屏防闪 class，
 * 视图记忆、切换事件、侧栏/AI 面板收起等交互全部由页面原生代码在这里完成，
 * 宿主不再注入布局 CSS 或模拟点击/写偏好，避免两边规则漂移。
 */
export type WallpaperMonitorView = 'wallboard' | 'pnl'

export const WALLPAPER_VIEW_STORAGE_KEY = 'ihui-wallpaper-view'
export const WALLPAPER_VIEW_COOKIE = 'ihui_wallpaper_view'
export const WALLPAPER_VIEW_COOKIE_MAX_AGE = 31536000
export const WALLPAPER_SWITCH_VIEW_EVENT = 'ihui:wallpaper-switch-view'
export const WALLPAPER_SHOW_DESKTOP_MESSAGE = 'ihui:wallpaper-show-desktop'
export const WALLPAPER_BOOT_CLASS = 'ihui-wallpaper-boot'

export function isWallpaperMonitorView(
  value: string | null | undefined,
): value is WallpaperMonitorView {
  return value === 'wallboard' || value === 'pnl'
}

export function isWallpaperMode(): boolean {
  if (typeof document === 'undefined') return false
  if (document.documentElement.getAttribute('data-wallpaper') === '1') return true
  try {
    return new URLSearchParams(window.location.search).get('wallpaper') === '1'
  } catch {
    return false
  }
}

export function markWallpaperMode(): void {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-wallpaper', '1')
  document.documentElement.classList.add(WALLPAPER_BOOT_CLASS)
}

export function clearWallpaperBoot(): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.remove(WALLPAPER_BOOT_CLASS)
}

export function readSavedWallpaperView(): WallpaperMonitorView | null {
  if (typeof document === 'undefined') return null
  try {
    const m = document.cookie.match(/(?:^|;\s*)ihui_wallpaper_view=(wallboard|pnl)/)
    if (m && isWallpaperMonitorView(m[1])) return m[1]
  } catch {
    // cookie 不可读时回落 localStorage
  }
  try {
    const v = window.localStorage.getItem(WALLPAPER_VIEW_STORAGE_KEY)
    if (isWallpaperMonitorView(v)) return v
  } catch {
    // localStorage 不可用时返回 null
  }
  return null
}

export function writeSavedWallpaperView(view: WallpaperMonitorView): void {
  try {
    window.localStorage.setItem(WALLPAPER_VIEW_STORAGE_KEY, view)
  } catch {
    // localStorage 不可用(隐私模式/配额满):cookie 仍尽量写入
  }
  try {
    const host = window.location.hostname
    const domain = host === 'aizhs.top' || host.endsWith('.aizhs.top') ? '; domain=.aizhs.top' : ''
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `ihui_wallpaper_view=${view}; path=/${domain}; max-age=${WALLPAPER_VIEW_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
  } catch {
    // document 不可用(SSR):忽略
  }
}

type WallpaperWebViewBridge = {
  postMessage: (message: string) => void
}

/**
 * 壁纸大屏顶栏「桌面」按钮：通过 WebView2 宿主通道通知 WallWebViewer 切到
 * 带快捷方式图标的正常 Windows 桌面（隐藏壁纸大屏、恢复资源管理器桌面图标层）。
 * 普通浏览器打开的预览页没有 chrome.webview 桥，返回 false 不报错。
 */
export function requestShowNormalDesktop(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const bridge = (window as unknown as { chrome?: { webview?: WallpaperWebViewBridge } }).chrome
      ?.webview
    if (!bridge || typeof bridge.postMessage !== 'function') return false
    bridge.postMessage(WALLPAPER_SHOW_DESKTOP_MESSAGE)
    return true
  } catch {
    return false
  }
}

export const WALLPAPER_DESKTOP_BAR_EVENT = 'ihui:wallpaper-desktop-bar'
export const WALLPAPER_WALLBOARD_MODE_EVENT = 'ihui:wallpaper-wallboard-mode'
export const WALLPAPER_RETURN_WALLBOARD_MESSAGE = 'ihui:wallpaper-return-wallboard'

/**
 * 正常桌面模式下的「返回监控大屏」按钮：页面用项目原生 Button 渲染，
 * 点击通过 WebView2 宿主通道通知 WallWebViewer 收拢回桌面壁纸大屏。
 */
export function requestReturnToWallboard(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const bridge = (window as unknown as { chrome?: { webview?: WallpaperWebViewBridge } }).chrome
      ?.webview
    if (!bridge || typeof bridge.postMessage !== 'function') return false
    bridge.postMessage(WALLPAPER_RETURN_WALLBOARD_MESSAGE)
    return true
  } catch {
    return false
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
