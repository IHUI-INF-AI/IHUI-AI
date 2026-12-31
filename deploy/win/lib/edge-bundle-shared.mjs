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

/** 公开字体样式已并入 CSS 合并包的幂等标记(与 ihui-local-edge.mjs 的 appendPublicFontCss 同口径)。 */
export const PUBLIC_FONT_STYLE_MARKER = 'IHUI_PUBLIC_FONT_FACE_V1'

/**
 * 仅当文件全部内容都是 font-family:"HarmonyOS Sans SC"（不含 UI/Home 等变体）的 @font-face 时才可安全剔除。
 */
export function isLegacyFontOnlyCss(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\{[^}]*\}/g, '').trim()
  if (stripped) return false
  const families = [...css.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].trim().replace(/^["']|["']$/g, ''))
  return families.length > 0 && families.every((f) => f === 'HarmonyOS Sans SC')
}

/**
 * 公开页字体由 IHUI Public Sans 覆盖全局 --font-sans / --font-sans-sc；
 * 构建产物里混入的纯 HarmonyOS Sans SC / HarmonyOS Sans SC UI @font-face 不会被任何公开页正文命中
 * （UI 变体只遗留在 EDIX 品牌字体的兜底栈里，EDIX 自带字体正常加载时不会回退），逐条剔除再省约 3.5KB Brotli；
 * EDIX / Lexend / Public Sans Full 等其他字体族保持原样。
 */
export function stripLegacyFontFaces(css) {
  return css.replace(/@font-face\s*\{[^}]*\}/g, (rule) => {
    const m = /font-family:\s*([^;]+);/.exec(rule)
    if (!m) return rule
    const family = m[1].trim().replace(/^["']|["']$/g, '')
    return family === 'HarmonyOS Sans SC' || family === 'HarmonyOS Sans SC UI' ? '' : rule
  })
}

/**
 * 组装边缘 CSS 合并包正文。
 * 关键：剔除 HarmonyOS 字体面后，必须把公开字体样式（IHUI Public Sans Full 兜底字体面 +
 * html[data-ihui-public-font="1"] 的 --font-sans 变量覆盖）一并拼进合并包；否则公开页的
 * HTML 虽带 data-ihui-public-font 属性，--font-sans 仍指向已被剔除的 HarmonyOS 字体栈，
 * 正文会整体回退到系统字体（Windows 上是 Microsoft YaHei）。
 * publicFontStyle 为空表示关闭公开字体方案，此时保留原始字体面不做剔除。
 */
export function buildCssBundleBody(cssTexts, publicFontStyle = '') {
  const usePublicFont = Boolean(publicFontStyle)
  if (usePublicFont) {
    if (typeof publicFontStyle !== 'string' || !publicFontStyle.includes('html[data-ihui-public-font')) {
      throw new Error('public font style missing html[data-ihui-public-font] variable override')
    }
  }
  const parts = []
  for (const css of cssTexts) {
    parts.push(usePublicFont ? stripLegacyFontFaces(String(css)) : String(css))
    parts.push('\n')
  }
  if (usePublicFont && !publicFontStyle.includes(PUBLIC_FONT_STYLE_MARKER)) {
    parts.push(`/* ${PUBLIC_FONT_STYLE_MARKER} */\n${publicFontStyle}\n`)
  } else if (usePublicFont) {
    parts.push(publicFontStyle)
  }
  return Buffer.from(parts.join(''), 'utf8')
}
