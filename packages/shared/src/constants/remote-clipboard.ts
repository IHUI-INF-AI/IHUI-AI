// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/** 远程剪贴板同步共享边界（远程体验 P4）：只处理纯文本，不在日志/埋点/存储里留下内容。 */
export const REMOTE_CLIPBOARD_MAX_CHARS = 256 * 1024

export function normalizeRemoteClipboardText(raw: unknown): string {
  return typeof raw === 'string' ? raw : ''
}

export function isRemoteClipboardTextAllowed(text: string): boolean {
  return text.length > 0 && text.length <= REMOTE_CLIPBOARD_MAX_CHARS
}

export function isRemoteClipboardTextTooLarge(text: string): boolean {
  return text.length > REMOTE_CLIPBOARD_MAX_CHARS
}

/** 判断对端变化是否需要广播：空内容与未变化内容都跳过，避免轮询回声。 */
export function shouldBroadcastRemoteClipboard(text: string, lastSent: string): boolean {
  return isRemoteClipboardTextAllowed(text) && text !== lastSent
}