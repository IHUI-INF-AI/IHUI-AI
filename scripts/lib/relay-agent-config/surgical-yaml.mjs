// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 顶层标量键的手术式 YAML 编辑（2026-12-20 立，供 Aider / Goose 这类扁平 YAML 配置使用）。
 * 只认列 0 的 `key: value` 标量行：只替换目标行的值，注释、其它键顺序、缩进块原样保留；
 * 值统一写成双引号标量（合法 YAML），读回兼容双引号 / 单引号 / 裸标量 / 行尾注释。
 */

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parseScalar(raw) {
  const s = String(raw ?? '').trim()
  if (!s) return null
  if (s.startsWith('"')) {
    let j = 1
    while (j < s.length) {
      if (s[j] === '\\') j += 2
      else if (s[j] === '"') break
      else j += 1
    }
    if (j < s.length) {
      try {
        return JSON.parse(s.slice(0, j + 1))
      } catch {
        return s.slice(1, j)
      }
    }
    return s.slice(1)
  }
  if (s.startsWith("'")) {
    const end = s.indexOf("'", 1)
    return end === -1 ? s.slice(1) : s.slice(1, end).replace(/''/g, "'")
  }
  const hash = s.search(/\s#/)
  if (hash >= 0) return s.slice(0, hash).trim() || null
  return s
}

/** 读顶层标量键（列 0 的 `key:` 行）；不存在 / 空值返回 null。 */
export function getYamlScalar(text, key) {
  const re = new RegExp(`^${escapeRegExp(key)}\\s*:\\s*(.*)$`)
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = re.exec(line)
    if (m) return parseScalar(m[1])
  }
  return null
}

/** 设置顶层标量键：已有行只换值（保留行尾注释），缺键追加到文件末尾；返回新文本。 */
export function setYamlScalar(text, key, value) {
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const re = new RegExp(`^(${escapeRegExp(key)}\\s*:)(\\s*)(.*)$`)
  const formatted = JSON.stringify(String(value))
  let found = false
  for (let i = 0; i < lines.length; i += 1) {
    const m = re.exec(lines[i])
    if (!m) continue
    const rest = m[3]
    let tail = ''
    if (rest.startsWith('"') || rest.startsWith("'")) {
      const q = rest[0]
      let j = 1
      while (j < rest.length) {
        if (q === '"' && rest[j] === '\\') j += 2
        else if (rest[j] === q) break
        else j += 1
      }
      if (j < rest.length) tail = rest.slice(j + 1)
    } else {
      const idx = rest.search(/\s+#/)
      if (idx >= 0) tail = rest.slice(idx)
    }
    lines[i] = `${m[1]} ${formatted}${tail}`
    found = true
    break
  }
  if (!found) lines.push(`${key}: ${formatted}`)
  return `${lines.join(eol)}${eol}`
}

/** 读顶层键 `section:` 下缩进子键(如 Hermes 的 model.base_url);不存在返回 null。 */
export function getYamlMappingScalar(text, section, key) {
  const lines = String(text ?? '').split(/\r?\n/)
  const sectionRe = new RegExp(`^${escapeRegExp(section)}\\s*:\\s*(?:#.*)?$`)
  const keyRe = new RegExp(`^\\s+${escapeRegExp(key)}\\s*:\\s*(.*)$`)
  let inSection = false
  for (const line of lines) {
    if (!inSection) {
      if (sectionRe.test(line)) inSection = true
      continue
    }
    if (/^\S/.test(line) && !/^#/.test(line)) break
    const m = keyRe.exec(line)
    if (m) return parseScalar(m[1])
  }
  return null
}

/** 设置顶层键 `section:` 下缩进子键(不存在则建 section / 插入子键),保留其它子键与注释。 */
export function setYamlMappingScalar(text, section, key, value) {
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  const formatted = JSON.stringify(String(value))
  const sectionRe = new RegExp(`^${escapeRegExp(section)}\\s*:(.*)$`)
  const keyRe = new RegExp(`^(\\s+${escapeRegExp(key)}\\s*:)(\\s*)(.*)$`)
  let sectionIdx = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (sectionRe.test(lines[i])) {
      sectionIdx = i
      break
    }
  }
  if (sectionIdx < 0) {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== '') {
      // 直接追加,不额外插空行,保持最小改动
    }
    lines.push(`${section}:`, `  ${key}: ${formatted}`)
    return `${lines.join(eol)}${eol}`
  }
  const inline = sectionRe.exec(lines[sectionIdx])[1].trim()
  if (inline === '{}' || inline === '{} #' || inline === '{}#') lines[sectionIdx] = `${section}:`
  let insertAt = sectionIdx + 1
  for (let i = sectionIdx + 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (/^\S/.test(line) && !/^#/.test(line) && line.trim() !== '') break
    insertAt = i + 1
    const m = keyRe.exec(line)
    if (m) {
      const rest = m[3]
      let tail = ''
      if (rest.startsWith('"') || rest.startsWith("'")) {
        const q = rest[0]
        let j = 1
        while (j < rest.length) {
          if (q === '"' && rest[j] === '\\') j += 2
          else if (rest[j] === q) break
          else j += 1
        }
        if (j < rest.length) tail = rest.slice(j + 1)
      } else {
        const idx = rest.search(/\s+#/)
        if (idx >= 0) tail = rest.slice(idx)
      }
      lines[i] = `${m[1]} ${formatted}${tail}`
      return `${lines.join(eol)}${eol}`
    }
  }
  lines.splice(insertAt, 0, `  ${key}: ${formatted}`)
  return `${lines.join(eol)}${eol}`
}

function indentOf(line) {
  return /^(\s*)/.exec(line)[1].length
}

function parseKeyLine(line) {
  const m = /^(\s*)(?:"([^"]+)"|'([^']+)'|([^:#][^:]*?))\s*:\s*(.*)$/.exec(line)
  if (!m) return null
  const rest = m[5].trim()
  return {
    key: m[2] ?? m[3] ?? m[4].trim(),
    indent: m[1].length,
    rest,
    isMapHeader: rest === '' || rest.startsWith('#'),
  }
}

/** 定位 YAML 嵌套 mapping 块（按路径逐层匹配，返回起始行/结束行/缩进）；找不到返回 null。 */
function findYamlPathRange(lines, path) {
  const stack = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.trim() || /^\s*#/.test(line)) continue
    const info = parseKeyLine(line)
    if (!info) continue
    while (stack.length > 0 && info.indent <= stack[stack.length - 1].indent) stack.pop()
    if (!info.isMapHeader) continue
    stack.push({ key: info.key, indent: info.indent, line: i })
    if (stack.length === path.length && stack.every((s, idx) => s.key === path[idx])) {
      const base = info.indent
      let end = lines.length
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j]
        if (!next.trim() || /^\s*#/.test(next)) continue
        if (indentOf(next) <= base) {
          end = j
          break
        }
      }
      return { start: i, end, base }
    }
  }
  return null
}

/** 读嵌套路径标量（如 custom_provider.ihui.options.baseURL）；不存在返回 null。 */
export function getYamlPathScalar(text, path) {
  if (!Array.isArray(path) || path.length === 0) return null
  const lines = String(text ?? '').split(/\r?\n/)
  if (path.length === 1) return getYamlScalar(text, path[0])
  const parent = findYamlPathRange(lines, path.slice(0, -1))
  if (!parent) return null
  let childIndent = null
  const leaf = path[path.length - 1]
  for (let j = parent.start + 1; j < parent.end; j += 1) {
    const line = lines[j]
    if (!line.trim() || /^\s*#/.test(line)) continue
    const ind = indentOf(line)
    if (ind <= parent.base) continue
    if (childIndent == null) childIndent = ind
    if (ind !== childIndent) continue
    const info = parseKeyLine(line)
    if (info && info.key === leaf && !info.isMapHeader) {
      return parseScalar(line.slice(line.indexOf(':') + 1))
    }
  }
  return null
}

/**
 * 整块写入嵌套 mapping（2026-12-20 立，供 MiniMax Code / DeepSeek Harness 等深层 YAML 配置使用）。
 * blockLines 第一行是 path 末段键（相对缩进从 0 起），函数按路径层级平移缩进；
 * 已存在块整块替换（保留同级/其它顶层块与注释），缺的祖先层级自动补齐。
 */
export function upsertYamlBlock(text, path, blockLines) {
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  if (!Array.isArray(path) || path.length === 0) return rawText
  const shift = (arr, spaces) => arr.map((line) => (line === '' ? '' : ' '.repeat(spaces) + line))
  const existing = findYamlPathRange(lines, path)
  if (existing) {
    lines.splice(existing.start, existing.end - existing.start, ...shift(blockLines, existing.base))
    return `${lines.join(eol)}${eol}`
  }
  let prefixLen = path.length - 1
  let parentRange = null
  while (prefixLen > 0) {
    parentRange = findYamlPathRange(lines, path.slice(0, prefixLen))
    if (parentRange) break
    prefixLen -= 1
  }
  const insertAt = parentRange ? parentRange.end : lines.length
  const baseShift = parentRange ? parentRange.base + 2 : 0
  const missing = path.slice(prefixLen, path.length - 1)
  const wrapperLines = missing.map((key, idx) => `${' '.repeat(baseShift + idx * 2)}${key}:`)
  const blockShift = baseShift + missing.length * 2
  lines.splice(insertAt, 0, ...wrapperLines, ...shift(blockLines, blockShift))
  return `${lines.join(eol)}${eol}`
}

/** 删除顶层标量键（连同行尾注释）；不存在时原样返回，保证幂等判断不被空改触发。 */
export function deleteYamlScalar(text, key) {
  const rawText = text == null ? '' : String(text)
  const eol = rawText.includes('\r\n') ? '\r\n' : '\n'
  const lines = rawText === '' ? [] : rawText.split(/\r?\n/)
  const trailing = lines.length > 0 && lines[lines.length - 1] === ''
  if (trailing) lines.pop()
  const re = new RegExp(`^${escapeRegExp(key)}\\s*:`)
  const kept = lines.filter((line) => !re.test(line))
  if (kept.length === lines.length) return rawText
  return `${kept.join(eol)}${eol}`
}
