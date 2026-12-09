// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** 从「全部功能」跳转到能力库时携带的搜索词放在 hash 里，静态导出也能用。 */
export function readCapabilityQueryFromHash(hash: string, maxLength = 80): string {
  const match = /^#(?:q|search)=(.+)$/.exec(hash)
  if (!match?.[1]) return ''
  try {
    return decodeURIComponent(match[1]).trim().slice(0, maxLength)
  } catch {
    return ''
  }
}
