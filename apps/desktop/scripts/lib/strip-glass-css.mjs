// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 离线页 CSS 去玻璃化。
 *
 * 离线页的 shell.css 是线上构建产物快照,里面会整份保留 Tailwind 的
 * `.backdrop-blur-*` 工具类、`@property --tw-backdrop-*` 与
 * `--color-glass-*` 变量。即使 HTML 没有引用,这些“玻璃定义”也不该被
 * 编进桌面安装包。本模块在离线页生成/同步的入口处统一剥掉:
 *   - 选择器含 backdrop/glass 的整段规则(含 @supports/@media 包裹层);
 *   - 任意规则体里的 backdrop-filter / --tw-backdrop-* / --color-glass-* 声明;
 *   - 含 backdrop/glass 的 CSS 注释。
 * 只处理 CSS;HTML 走 stripGlassFromHtml,只改 <style> 与 style=""。
 */

const GLASS_WORD = /backdrop|glass/i
const GLASS_DECL =
  /(?:^|;)\s*(?:--tw-backdrop[\w-]*|--color-glass[\w-]*|--glass-[\w-]*|(?:-webkit-)?backdrop-filter)\s*:[^;{}]*;?/gi
const DATA_URI = /url\(\s*(?:"data:[^"]*"|'data:[^']*'|data:[^)]*)\s*\)/gi

/** data URI 的 base64 正文可能偶然出现 glass 子串，不是 CSS 玻璃声明；处理前先遮蔽、校验后再还原。 */
function maskDataUris(input) {
  const saved = []
  const masked = input.replace(DATA_URI, (match) => {
    const token = `__IHUI_DATA_URI_${saved.length}__`
    saved.push([token, match])
    return token
  })
  return { masked, saved }
}

function restoreDataUris(text, saved) {
  let out = text
  for (const [token, original] of saved) out = out.split(token).join(original)
  return out
}

function stripGlassDeclarations(body) {
  return body
    .replace(GLASS_DECL, ';')
    .replace(/;{2,}/g, ';')
    .replace(/^\s*;/, '')
    .trim()
}

function findMatchingBrace(text, open) {
  let depth = 1
  for (let i = open + 1; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}') depth -= 1
    if (depth === 0) return i
  }
  return -1
}

function stripBlocks(text) {
  let out = ''
  let cursor = 0
  let search = 0
  while (search < text.length) {
    const open = text.indexOf('{', search)
    if (open < 0) break
    const close = findMatchingBrace(text, open)
    if (close < 0) break
    const headerStart = text.lastIndexOf('}', open - 1) + 1
    const header = text.slice(headerStart, open)
    out += text.slice(cursor, headerStart)
    if (GLASS_WORD.test(header)) {
      // 选择器整段是玻璃规则(包括 @supports/@media 包裹的玻璃块):整段丢弃。
    } else {
      const body = text.slice(open + 1, close)
      const cleaned = stripGlassDeclarations(stripBlocks(body))
      out += `${header}{${cleaned}}`
    }
    cursor = close + 1
    search = close + 1
  }
  out += text.slice(cursor)
  return out
}

export function stripGlassCss(input) {
  const { masked, saved } = maskDataUris(input)
  const withoutComments = masked.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    GLASS_WORD.test(comment) ? '' : comment,
  )
  const stripped = stripBlocks(withoutComments).replace(
    /(-webkit-)?backdrop-filter\s*,?\s*/gi,
    '',
  )
  if (GLASS_WORD.test(stripped)) {
    const index = stripped.search(GLASS_WORD)
    throw new Error(`stripGlassCss 后仍残留 backdrop/glass 标记: ${stripped.slice(Math.max(0, index - 120), index + 240)}`)
  }
  return restoreDataUris(stripped, saved)
}

export function stripGlassFromHtml(html) {
  const withoutStyles = html.replace(
    /<style([^>]*)>([\s\S]*?)<\/style>/gi,
    (_all, attrs, css) => `<style${attrs}>${stripGlassCss(css)}</style>`,
  )
  return withoutStyles
    .replace(
      /(\bclass\s*=\s*["'])([^"']*)(["'])/gi,
      (_all, prefix, value, suffix) =>
        `${prefix}${value
          .replace(/\b(?:backdrop-blur[\w-]*|glass[\w-]*)\b/g, '')
          .replace(/\s+/g, ' ')
          .trim()}${suffix}`,
    )
    .replace(/(?:-webkit-)?backdrop-filter\s*:[^;"']*;?/gi, '')
    .replace(/--(?:tw-backdrop|color-glass|glass-)[\w-]*\s*:[^;"']*;?/gi, '')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
