// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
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

/** 固定并发映射:按共享游标领取下标,保持结果顺序稳定。 */
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length)
  let cursor = 0
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await fn(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

/**
 * 读取 Web 构建(蓝绿配色 + 构建 SHA + 目录 + 端口);缺失/异常返回空值对象。
 * 切流前预构建可通过 IHUI_EDGE_TARGET_COLOR / IHUI_EDGE_TARGET_SHA / IHUI_EDGE_TARGET_PORT
 * 指向尚未切流但已健康的目标色,其余调用方默认保持读取当前活跃色。
 */
export function readActiveBuildInfo(repoRoot) {
  try {
    const state = JSON.parse(readFileSync(join(repoRoot, 'deploy', 'run', 'web-bluegreen.json'), 'utf8'))
    const envColor = process.env.IHUI_EDGE_TARGET_COLOR
    const color =
      envColor === 'green' || envColor === 'blue'
        ? envColor
        : state && (state.active === 'green' || state.active === 'blue')
          ? state.active
          : ''
    if (!color) return { color: '', sha: '', snapshot: '', dir: '', port: 0 }
    const dir = join(repoRoot, 'apps', 'web', `.next-${color}`)
    let sha = String(process.env.IHUI_EDGE_TARGET_SHA || '').trim()
    if (!sha) sha = readFileSync(join(dir, 'IHUI_BUILD_SHA'), 'utf8').trim()
    const envPort = Number(process.env.IHUI_EDGE_TARGET_PORT)
    const statePort = Number(state[color])
    const port = envPort > 0 ? envPort : statePort > 0 ? statePort : 0
    return { color, sha, snapshot: `${color}:${sha}`, dir, port }
  } catch {
    return { color: '', sha: '', snapshot: '', dir: '', port: 0 }
  }
}

/**
 * 组装边缘 CSS 合并包正文：完整保留 Next 构建产物中的全部 HarmonyOS Sans SC 四档字体面
 * （web 按 unicode-range 切的 68 个 @font-face）以及 EDIX 品牌字体，不再剔除或注入已停用的
 * 旧公开页字体方案。
 */
export function buildCssBundleBody(cssTexts) {
  const parts = []
  for (const css of cssTexts) {
    parts.push(String(css))
    parts.push('\n')
  }
  return Buffer.from(parts.join(''), 'utf8')
}
