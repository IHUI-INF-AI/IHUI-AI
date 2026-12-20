// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 逐键手术式 .env 编辑(2026-12-20 立):Gemini CLI 的 ~/.gemini/.env 用。
 * 只替换目标键那一行的值,注释、空行、其它变量、顺序原样保留。
 */

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function lineRe(key) {
  return new RegExp(`^(\\s*(?:export\\s+)?${escapeRe(key)}\\s*=)(.*)$`)
}

function formatEnvValue(value) {
  const s = String(value)
  if (/^[A-Za-z0-9_./:@%+,\-?&=]+$/.test(s)) return s
  return JSON.stringify(s)
}

/** 解析 .env 文本为键值表(忽略注释与空行,去掉成对引号)。 */
export function parseEnvFile(text) {
  const map = new Map()
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    map.set(m[1], v)
  }
  return map
}

/** 设置 key=value;缺键追加到文件末尾。返回新文本。 */
export function setEnvValue(text, key, value) {
  const raw = String(text ?? '')
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const lines = raw.split(/\r?\n/)
  const re = lineRe(key)
  const formatted = formatEnvValue(value)
  for (let i = 0; i < lines.length; i += 1) {
    const m = re.exec(lines[i])
    if (m) {
      lines[i] = m[1] + formatted
      return lines.join(eol)
    }
  }
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  lines.push(`${key}=${formatted}`)
  lines.push('')
  return lines.join(eol)
}

/** 删除 key 行(不存在则原样返回)。 */
export function deleteEnvValue(text, key) {
  const raw = String(text ?? '')
  const eol = raw.includes('\r\n') ? '\r\n' : '\n'
  const lines = raw.split(/\r?\n/)
  const re = lineRe(key)
  const idx = lines.findIndex((l) => re.test(l))
  if (idx === -1) return raw
  lines.splice(idx, 1)
  return lines.join(eol)
}

/** 读单个键;不存在返回 undefined。 */
export function getEnvValue(text, key) {
  return parseEnvFile(text).get(key)
}