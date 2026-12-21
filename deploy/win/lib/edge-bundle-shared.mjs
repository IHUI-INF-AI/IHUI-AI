// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 边缘 CSS 合并包共享工具:从 HTML 提取站内 stylesheet 链接(去重保序)。
 * build-edge-css-bundles 与 edge-bundle-watch 共用同一份判定,防巡检与构建口径漂移。
 */
export function stylesheetLinks(html) {
  const out = []
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/\brel=["']?stylesheet/i.test(tag)) continue
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1]
    if (href && /^\/_next\/static\/(?:css|chunks)\/[^"']+\.css$/.test(href) && !out.includes(href))
      out.push(href)
  }
  return out
}
