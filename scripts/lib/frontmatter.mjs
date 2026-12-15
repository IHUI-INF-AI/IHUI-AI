/**
 * 极简 Frontmatter 解析器(`---` 头 + 正文)。
 *
 * 立因(2026-12-15,§0.6):cross-publish-devto 与 cross-publish-hashnode
 * 各写一份 parseFrontmatter,逐字同体。只认「`key: value` 与 `[a, b]` 数组」两种形态,
 * 不引 yaml 依赖(发布脚本只需要标题/描述/标签那几个键)。
 */

/**
 * @param {string} raw 整篇 markdown
 * @returns {{data: Record<string, string|string[]>, content: string}}
 */
export function parseFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw)
  if (!match || !match[1] || !match[2]) return { data: {}, content: raw }
  const data = {}
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^([a-zA-Z_-]+):\s*(.*)$/.exec(line)
    if (!m || !m[1] || m[2] === undefined) continue
    const key = m[1]
    const val = m[2].trim()
    if (val.startsWith('[') && val.endsWith(']')) {
      data[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
    } else {
      data[key] = val.replace(/^["']|["']$/g, '')
    }
  }
  return { data, content: match[2] }
}