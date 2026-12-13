// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 卡片评分展示:非有限值或负数一律归零,其余固定一位小数。
 *
 * AgentCard 与 CourseCard 原先各写一份逐字相同的实现,收在这一处。
 */
export function formatRating(r: number): string {
  if (!Number.isFinite(r) || r < 0) return '★0'
  return `★${r.toFixed(1)}`
}
