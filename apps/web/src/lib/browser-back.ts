// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 浏览器内站返回判定的单一真相源。
 *
 * 新标签页直接打开站内地址时，历史里仍有一格 about:blank，所以 window.history.length 为 2；
 * 先到过站内任意一页再进来才 ≥3。只判 >1 会把用户退回空白页（白屏），因此统一用 >2。
 */
export const MIN_IN_APP_HISTORY_LENGTH = 3

export function canUseBrowserBack(
  historyLength = typeof window === 'undefined' ? 0 : window.history.length,
): boolean {
  return historyLength >= MIN_IN_APP_HISTORY_LENGTH
}

export interface BackCapableRouter {
  back: () => void
  push: (href: string) => void
  replace: (href: string) => void
}

/**
 * 统一站内返回：有站内历史就后退，否则执行页面给定的兜底动作。
 * 页面不得私接 router.back()/history.back()，兜底可定制为安全 replace 或自定义跳转。
 */
export function runBackOr(router: Pick<BackCapableRouter, 'back'>, fallback: () => void): void {
  if (canUseBrowserBack()) router.back()
  else fallback()
}

/** 有站内历史就后退，否则按页面给定兜底地址前进，避免直接打开时退出站点或白屏。 */
export function navigateBackOr(
  router: Pick<BackCapableRouter, 'back' | 'push'>,
  fallbackHref = '/',
): void {
  runBackOr(router, () => router.push(fallbackHref))
}
