// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 逐键手术式 TOML 编辑(2026-12-20 立,对标 Magpie「配置只改目标键、保留注释与顺序」)。
 *
 * 面向 Codex 的 ~/.codex/config.toml 这类人手工维护的文件:按行定位 `[section]` 与
 * `key = value`,只替换值那一段(行尾注释原样保留);缺键在段落末尾按现有缩进补行;
 * 缺段落追加到文件末尾。其余行一个字节不动。
 */

function splitText(text) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = String(text ?? '').split(/\r?\n/)
  return { lines, eol }
}

function joinText(lines, eol) {
  return lines.join(eol)
}

function normalizeSection(section) {
  // 引号内的点号属于键名本身(如 models."gpt-4.1"),不能当段落分隔符
  const raw = String(section ?? '').trim()
  if (!raw) return ''
  const parts = []
  let cur = ''
  let quote = ''
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i]
    if (quote) {
      cur += ch
      if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
      continue
    }
    if (ch === '.') {
      const t = cur.trim()
      if (t) parts.push(t)
      cur = ''
      continue
    }
    cur += ch
  }
  const t = cur.trim()
  if (t) parts.push(t)
  return parts.join('.')
}

const HEADER_RE = /^\s*\[([^\[\]]+)\]\s*(?:#.*)?$/

/** 找出全部 [section] 段落的行范围(不含表头行)。 */
function locateSections(lines) {
  const headers = []
  for (let i = 0; i < lines.length; i += 1) {
    const m = HEADER_RE.exec(lines[i])
    if (m) headers.push({ name: normalizeSection(m[1]), line: i })
  }
  const byName = new Map()
  for (let h = 0; h < headers.length; h += 1) {
    const cur = headers[h]
    const end = h + 1 < headers.length ? headers[h + 1].line : lines.length
    if (!byName.has(cur.name)) byName.set(cur.name, { headerLine: cur.line, start: cur.line + 1, end })
  }
  const topEnd = headers.length > 0 ? headers[0].line : lines.length
  return { sections: byName, topEnd }
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function findKeyLine(lines, from, to, key) {
  const re = new RegExp(`^(\\s*)(?:${escapeRe(key)}|"${escapeRe(key)}"|'${escapeRe(key)}')\\s*=`)
  for (let i = from; i < to; i += 1) {
    if (re.test(lines[i])) return i
  }
  return -1
}

function scanValueEnd(line, valueStart) {
  const ch = line[valueStart]
  if (ch === '"') {
    let j = valueStart + 1
    while (j < line.length) {
      if (line[j] === '\\') {
        j += 2
        continue
      }
      if (line[j] === '"') return j + 1
      j += 1
    }
    return line.length
  }
  if (ch === "'") {
    const end = line.indexOf("'", valueStart + 1)
    return end === -1 ? line.length : end + 1
  }
  if (ch === '[' || ch === '{') {
    const open = ch
    const close = ch === '[' ? ']' : '}'
    let depth = 0
    let j = valueStart
    while (j < line.length) {
      const c = line[j]
      if (c === '"') {
        j = scanValueEnd(line, j)
        continue
      }
      if (c === open) depth += 1
      else if (c === close) {
        depth -= 1
        if (depth === 0) return j + 1
      }
      j += 1
    }
    return line.length
  }
  let j = valueStart
  while (j < line.length && line[j] !== '#') j += 1
  while (j > valueStart && /\s/.test(line[j - 1])) j -= 1
  return j
}

/** 把 JS 值格式化成 TOML 标量/内联数组/内联表。 */
export function formatTomlValue(value) {
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'boolean' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return `[${value.map((v) => formatTomlValue(v)).join(', ')}]`
  if (value && typeof value === 'object') {
    const pairs = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)} = ${formatTomlValue(v)}`)
    return `{ ${pairs.join(', ')} }`
  }
  throw new Error('不支持的 TOML 值类型')
}

function parseScalar(raw) {
  const s = raw.trim()
  if (s.startsWith('"')) {
    const end = scanValueEnd(s, 0)
    try {
      return JSON.parse(s.slice(0, end))
    } catch {
      return s.slice(1, Math.max(1, end - 1))
    }
  }
  if (s.startsWith("'")) {
    const end = s.indexOf("'", 1)
    return end === -1 ? s.slice(1) : s.slice(1, end)
  }
  const noComment = s.replace(/\s+#.*$/, '').trim()
  if (noComment === 'true') return true
  if (noComment === 'false') return false
  if (/^-?\d+(\.\d+)?$/.test(noComment)) return Number(noComment)
  return noComment
}

/** 读 [section] 下 key 的原始值片段(不动原文)。找不到返回 null。 */
export function getTomlRaw(text, section, key) {
  const { lines } = splitText(text)
  const { sections, topEnd } = locateSections(lines)
  const name = normalizeSection(section)
  let from = 0
  let to = topEnd
  if (name) {
    const sec = sections.get(name)
    if (!sec) return null
    from = sec.start
    to = sec.end
  }
  const idx = findKeyLine(lines, from, to, key)
  if (idx === -1) return null
  const line = lines[idx]
  const eq = line.indexOf('=')
  let v = eq + 1
  while (v < line.length && /\s/.test(line[v])) v += 1
  const end = scanValueEnd(line, v)
  return line.slice(v, end)
}

/** 读 [section] 下 key 的解析值;找不到返回 undefined。 */
export function getTomlValue(text, section, key) {
  const raw = getTomlRaw(text, section, key)
  if (raw === null) return undefined
  return parseScalar(raw)
}

function isContentLine(line) {
  const t = line.trim()
  return t !== '' && !t.startsWith('#')
}

/**
 * 设置 [section] 下 key = rawLiteral(原样写入,调用方保证是合法 TOML 值文本)。
 * 返回新文本。只动目标行,其余字节原样保留。
 */
export function setTomlRaw(text, section, key, rawLiteral) {
  return setTomlValueInternal(text, section, key, String(rawLiteral))
}

/**
 * 设置 [section] 下 key = value;返回新文本。只动目标行,其余字节原样保留。
 */
export function setTomlValue(text, section, key, value) {
  return setTomlValueInternal(text, section, key, formatTomlValue(value))
}

function setTomlValueInternal(text, section, key, formatted) {
  const { lines, eol } = splitText(text)
  const { sections, topEnd } = locateSections(lines)
  const name = normalizeSection(section)
  const keyText = key

  if (!name) {
    // 顶层键
    const idx = findKeyLine(lines, 0, topEnd, key)
    if (idx !== -1) {
      const line = lines[idx]
      const eq = line.indexOf('=')
      let v = eq + 1
      while (v < line.length && /\s/.test(line[v])) v += 1
      const end = scanValueEnd(line, v)
      lines[idx] = line.slice(0, v) + formatted + line.slice(end)
      return joinText(lines, eol)
    }
    let insertAt = -1
    for (let i = topEnd - 1; i >= 0; i -= 1) {
      if (isContentLine(lines[i])) {
        insertAt = i + 1
        break
      }
    }
    if (insertAt === -1) insertAt = 0
    lines.splice(insertAt, 0, `${keyText} = ${formatted}`)
    return joinText(lines, eol)
  }

  const sec = sections.get(name)
  if (sec) {
    const idx = findKeyLine(lines, sec.start, sec.end, key)
    if (idx !== -1) {
      const line = lines[idx]
      const eq = line.indexOf('=')
      let v = eq + 1
      while (v < line.length && /\s/.test(line[v])) v += 1
      const end = scanValueEnd(line, v)
      lines[idx] = line.slice(0, v) + formatted + line.slice(end)
      return joinText(lines, eol)
    }
    // 段落内缺键:插在该段最后一行内容之后,沿用现有键行缩进
    let insertAt = sec.headerLine + 1
    let indent = ''
    let sawKeyIndent = false
    for (let i = sec.start; i < sec.end; i += 1) {
      if (isContentLine(lines[i])) {
        insertAt = i + 1
        if (!sawKeyIndent) {
          const m = /^(\s*)/.exec(lines[i])
          indent = m ? m[1] : ''
          sawKeyIndent = true
        }
      }
    }
    lines.splice(insertAt, 0, `${indent}${keyText} = ${formatted}`)
    return joinText(lines, eol)
  }

  // 段落不存在:追加到文件末尾
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop()
  if (lines.length > 0) lines.push('')
  lines.push(`[${name}]`)
  lines.push(`${keyText} = ${formatted}`)
  lines.push('')
  return joinText(lines, eol)
}

/** 删除 [section] 下的 key 行(用于 fast 关闭时摘掉我们写入的 http_headers)。 */
export function deleteTomlKey(text, section, key) {
  const { lines, eol } = splitText(text)
  const { sections, topEnd } = locateSections(lines)
  const name = normalizeSection(section)
  const from = name ? (sections.get(name)?.start ?? -1) : 0
  const to = name ? (sections.get(name)?.end ?? -1) : topEnd
  if (from === -1) return joinText(lines, eol)
  const idx = findKeyLine(lines, from, to, key)
  if (idx === -1) return joinText(lines, eol)
  lines.splice(idx, 1)
  return joinText(lines, eol)
}