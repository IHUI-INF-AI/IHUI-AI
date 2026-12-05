// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 直播播放 URL 的纯判据(2026-12-05 抽出)。
 *
 * 单独放在 .ts 里,是为了让单测不必 import LiveStreamPlayer.tsx(会连带
 * next-intl / hls.js / lucide 一整串运行时依赖),判据本身也不依赖 React。
 */

function stripQueryAndHash(url: string): string {
  return url.split('#')[0]!.split('?')[0]!.toLowerCase()
}

/** 浏览器可直接交给 <video>/hls.js 的媒体直链。 */
export function isPlayableMediaUrl(url: string): boolean {
  if (!url) return false
  const clean = stripQueryAndHash(url)
  if (clean.startsWith('rtmp://') || clean.startsWith('rtmps://')) return false
  return (
    /\.(m3u8|flv|mp4|m4v|webm|ogv|ogg|mov)$/.test(clean) ||
    clean.includes('m3u8')
  )
}

/** 需要 iframe 承载的普通网页(如 B 站官方播放器)。 */
export function isEmbeddablePageUrl(url: string): boolean {
  if (!url) return false
  return /^https?:\/\//i.test(url) && !isPlayableMediaUrl(url)
}
