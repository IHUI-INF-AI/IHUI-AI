// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:placeholder

/**
 * 面板查询通用判定：时间窗解析 + 「这是聚合型查询还是纯日志」。
 *
 * 立因（2026-12-15 重复实现治理·第 51 批）：verify-panel-data.mjs 与
 * verify-panel-logql.mjs 各带一份逐字相同的 parseWindow / isMetricQuery。
 * 两个脚本查的是同一批面板，时间窗口径必须同源——分开维护迟早一边改了另一边没改，
 * 于是同一块面板在两个验证器里被判成不同结论。
 */

/** `6h` / `30m` / `90s` / `7d` → 秒；不合法返回 null（由调用方决定报错还是回落默认）。 */
export function parseWindow(w) {
  const m = String(w).match(/^(\d+)([smhd])$/)
  if (!m) return null
  const mult = { s: 1, m: 60, h: 3600, d: 86400 }
  return Number(m[1]) * mult[m[2]]
}

/**
 * 聚合型（带 rate/count_over_time/sum_over_time/avg_over_time/quantile_over_time/
 * bytes_rate/bytes_over_time）→ 需要按范围取；纯日志 → 逐行匹配。
 */
export function isMetricQuery(expr) {
  return /\b(rate|count_over_time|sum_over_time|avg_over_time|quantile_over_time|bytes_rate|bytes_over_time)\s*\(/.test(
    expr
  )
}