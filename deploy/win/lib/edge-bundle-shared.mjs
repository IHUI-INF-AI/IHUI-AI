// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import zlib from 'node:zlib'

/**
 * 边缘合并包共享工具:从 HTML 提取站内 stylesheet 链接(去重保序)。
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

/** Brotli 最高压缩档(Q11,带长度提示),CSS/JS 边缘产物共用。 */
export function brotliQ11(buf) {
  return zlib.brotliCompressSync(buf, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length,
    },
  })
}

/**
 * 并发受限映射：按输入顺序返回结果，避免一次性打满上游/本机句柄。
 */
export async function mapLimit(items, limit, fn) {
  const list = Array.from(items)
  const results = new Array(list.length)
  const concurrency = Math.max(1, Math.min(Math.floor(limit) || 1, list.length || 1))
  let cursor = 0
  async function worker() {
    while (cursor < list.length) {
      const index = cursor++
      results[index] = await fn(list[index], index)
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()))
  return results
}
