// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 桌面协作条 HUD 本地口令未命中时转交主窗口对话输入框的窄桥(平台独占:Windows 桌面端)。 */

export const HUD_ASK_PENDING_KEY = 'ihui.hud-pending-ask'
export const HUD_ASK_PENDING_AUTO_KEY = 'ihui.hud-pending-ask-auto'
export const HUD_ASK_EVENT = 'ihui:hud-ask'

export type PendingHudAskRequest = { text: string; autoSend: boolean }

/** 把语音转写或 HUD 原话投递给主窗口输入框草稿;复用既有 ihui:hud-ask 事件,不改请求或自动发送。 */
export function requestHudAskDraft(text: string): boolean {
  const next = text.trim()
  if (!next) return false
  if (typeof window === 'undefined') return false
  window.dispatchEvent(new CustomEvent(HUD_ASK_EVENT, { detail: { text: next } }))
  return true
}

/** 把 HUD 递来的原话追加到当前输入框草稿;已有相同内容不重复追加,空值不覆盖草稿。 */
export function appendHudAsk(current: string, incoming: string): string {
  const next = incoming.trim()
  if (!next) return current
  const base = current.replace(/\s+$/, '')
  if (!base.trim()) return next
  if (base.includes(next)) return current
  return `${base} ${next}`
}

/** autoSend 仅在待命打字开场命中后为 true;普通 HUD 口令/语音转写保持只转草稿不自动发送。 */
export function storePendingHudAsk(text: string, autoSend = false): void {
  const value = text.trim()
  if (!value) return
  try {
    sessionStorage.setItem(HUD_ASK_PENDING_KEY, value)
    if (autoSend) sessionStorage.setItem(HUD_ASK_PENDING_AUTO_KEY, '1')
    else sessionStorage.removeItem(HUD_ASK_PENDING_AUTO_KEY)
  } catch {
    /* 无会话存储时只走同页事件 */
  }
}

export function takePendingHudAskRequest(): PendingHudAskRequest | null {
  try {
    const value = sessionStorage.getItem(HUD_ASK_PENDING_KEY)?.trim()
    const autoSend = sessionStorage.getItem(HUD_ASK_PENDING_AUTO_KEY) === '1'
    sessionStorage.removeItem(HUD_ASK_PENDING_KEY)
    sessionStorage.removeItem(HUD_ASK_PENDING_AUTO_KEY)
    return value ? { text: value, autoSend } : null
  } catch {
    return null
  }
}

export function takePendingHudAsk(): string | null {
  return takePendingHudAskRequest()?.text ?? null
}
