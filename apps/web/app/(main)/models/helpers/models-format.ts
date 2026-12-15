// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 上下文长度的展示口径（单一实现，2026-12-15 立）。
 *
 * 病灶：ModelsMarketplace 与 ModelDetailDialog 各写了一份 `formatContext(n: number)`，
 * 内部直接 `String(n)`；而上游 `/api/llm/models` 的部分渠道（Cloudflare Workers AI、
 * Pollinations 等聚合来源）根本不返回 `context_length`，透传进来就是 undefined，
 * 页面上于是出现「上下文长度 undefined」——用户看到的是一句技术垃圾，不是信息。
 *
 * 口径：拿不到就老实显示「—」，不猜、不编、不显示 0；有值才做 K/M 归一。
 */
export function formatContextLength(n: number | null | undefined): string {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return '—'
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return String(n)
}
