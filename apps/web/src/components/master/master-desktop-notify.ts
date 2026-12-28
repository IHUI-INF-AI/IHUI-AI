// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管桌面通知（2026-12-11 立）。
 *
 * 场景：总管的任务动辄要跑几分钟，人切走做别的事时，页面内 toast 看不见。
 * 这里用浏览器通知（Web Notification）在**页面不可见**时补一条系统级提醒，
 * 页面在前台时仍只用 toast —— 两处不叠着响。
 *
 * 三条纪律：
 * 1. 授权必须来自用户手势：`Notification.requestPermission()` 只在按钮点击里调用；
 *    没授权就静默不发，不拿弹窗骚扰。
 * 2. 偏好记在 localStorage（`master:desktop-notify`），默认开；关掉后不再发。
 * 3. 不支持该 API 的环境（部分内嵌浏览器）整条链路静默跳过，不影响主流程。
 */

const ENABLED_KEY = 'master:desktop-notify'

export function desktopNotifySupported(): boolean {
  return typeof window !== 'undefined' && typeof window.Notification !== 'undefined'
}

export function readDesktopNotifyPreference(): 'on' | 'off' {
  if (typeof window === 'undefined') return 'off'
  try {
    return window.localStorage.getItem(ENABLED_KEY) === 'off' ? 'off' : 'on'
  } catch {
    return 'on'
  }
}

export function setDesktopNotifyPreference(on: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ENABLED_KEY, on ? 'on' : 'off')
  } catch {
    /* 隐私模式写不进去就按默认走 */
  }
}

/** 当前是否真的能发：支持 + 已授权 + 偏好开。 */
export function desktopNotifyActive(): boolean {
  if (!desktopNotifySupported()) return false
  return window.Notification.permission === 'granted' && readDesktopNotifyPreference() === 'on'
}

/** 在用户手势里调用；已授权/已拒绝时直接返回现状。 */
export async function requestDesktopNotifyPermission(): Promise<NotificationPermission> {
  if (!desktopNotifySupported()) return 'denied'
  if (window.Notification.permission !== 'default') return window.Notification.permission
  try {
    return await window.Notification.requestPermission()
  } catch {
    return 'denied'
  }
}

/**
 * 发一条桌面通知。页面在前台（document.visible）时不发，交给 toast。
 * 点击通知会聚焦窗口并执行跳转回调。
 */
export function sendDesktopNotification(title: string, body: string, onClick?: () => void): void {
  if (!desktopNotifyActive()) return
  if (typeof document !== 'undefined' && !document.hidden) return
  try {
    const notification = new window.Notification(title, {
      body,
      tag: 'master-run',
      icon: '/favicon.ico',
      silent: false,
    })
    notification.onclick = () => {
      try {
        window.focus()
      } catch {
        /* 部分环境不允许 focus，忽略 */
      }
      notification.close()
      onClick?.()
    }
  } catch {
    /* 某些浏览器（尤其 http 环境）会直接抛错，静默降级到 toast */
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
