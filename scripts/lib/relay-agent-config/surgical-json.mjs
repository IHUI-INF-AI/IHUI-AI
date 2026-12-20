// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 逐键手术式 JSON 编辑(2026-12-20 立,对标 Magpie「只改目标键、保留注释/缩进/顺序」)。
 *
 * 为什么不用 JSON.parse → JSON.stringify:那样会把用户手写的缩进、空行、键序、尾随空白
 * 全部重排 —— 配置文件往往是人手调的,被工具悄悄重排等于不可用。这里只定位目标键值的
 * 字节区间并原地替换;缺键时按现有缩进风格插入,其余字节一个不动。
 */

function skipWs(text, i) {
  while (i < text.length && /\s/.test(text[i])) i += 1
  return i
}

function scanString(text, i) {
  // text[i] === '"'
  let j = i + 1
  while (j < text.length) {
    const ch = text[j]
    if (ch === '\\') {
      j += 2
      continue
    }
    if (ch === '"') return j + 1
    j += 1
  }
  throw new Error('JSON 字符串未闭合')
}

function skipValue(text, i) {
  const start = skipWs(text, i)
  const ch = text[start]
  if (ch === '"') return scanString(text, start)
  if (ch === '{' || ch === '[') {
    let depth = 0
    let j = start
    while (j < text.length) {
      const c = text[j]
      if (c === '"') {
        j = scanString(text, j)
        continue
      }
      if (c === '{' || c === '[') depth += 1
      else if (c === '}' || c === ']') {
        depth -= 1
        if (depth === 0) return j + 1
      }
      j += 1
    }
    throw new Error('JSON 容器未闭合')
  }
  let j = start
  while (j < text.length && !/[\s,\]}]/.test(text[j])) j += 1
  return j
}

/** 扫描对象范围(从 `{` 开始)并返回每个成员的键名与值字节区间。 */
export function findObjectMembers(text, objStart) {
  if (text[objStart] !== '{') throw new Error('不是 JSON 对象起点')
  let i = skipWs(text, objStart + 1)
  const members = []
  if (text[i] === '}') return { members, closeIndex: i }
  for (;;) {
    i = skipWs(text, i)
    if (text[i] !== '"') throw new Error('JSON 对象键必须是字符串')
    const keyStart = i
    const keyEnd = scanString(text, i)
    const key = JSON.parse(text.slice(keyStart, keyEnd))
    i = skipWs(text, keyEnd)
    if (text[i] !== ':') throw new Error('JSON 对象缺少冒号')
    i = skipWs(text, i + 1)
    const valueStart = i
    const valueEnd = skipValue(text, i)
    members.push({ key, keyStart, keyEnd, valueStart, valueEnd })
    i = skipWs(text, valueEnd)
    if (text[i] === ',') {
      i += 1
      continue
    }
    if (text[i] === '}') return { members, closeIndex: i }
    throw new Error('JSON 对象分隔符异常')
  }
}

function lineIndentAt(text, index) {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1
  let j = lineStart
  while (j < index && (text[j] === ' ' || text[j] === '\t')) j += 1
  return text.slice(lineStart, j)
}

function detectEol(text) {
  return text.includes('\r\n') ? '\r\n' : '\n'
}

function detectUnit(text) {
  const lines = text.split(/\r?\n/)
  for (const line of lines) {
    const m = /^(\s+)\S/.exec(line)
    if (m) return m[1].includes('\t') ? '\t' : '  '
  }
  return '  '
}

function formatValue(value, indent, unit, eol) {
  const json = JSON.stringify(value, null, unit)
  if (!json.includes('\n')) return json
  return json.replace(/\n/g, eol + indent)
}

function insertMember(text, objStart, scan, key, value) {
  const { members, closeIndex } = scan
  const eol = detectEol(text)
  const unit = detectUnit(text)
  const keyJson = JSON.stringify(key)
  const multiline = members.length > 0
    ? text.slice(objStart, members[0].keyStart).includes('\n')
    : text.slice(objStart, closeIndex).includes('\n')

  if (members.length === 0) {
    const objIndent = lineIndentAt(text, objStart)
    if (multiline) {
      const memberIndent = objIndent + unit
      const comp = `${keyJson}: ${formatValue(value, memberIndent, unit, eol)}`
      return text.slice(0, objStart + 1) + eol + memberIndent + comp + eol + objIndent + text.slice(closeIndex)
    }
    const comp = `${keyJson}: ${JSON.stringify(value)}`
    return `${text.slice(0, objStart + 1)}${comp}${text.slice(closeIndex)}`
  }

  const first = members[0]
  const last = members[members.length - 1]
  if (multiline) {
    const memberIndent = lineIndentAt(text, first.keyStart) || lineIndentAt(text, objStart) + unit
    const comp = `${keyJson}: ${formatValue(value, memberIndent, unit, eol)}`
    return (
      text.slice(0, last.valueEnd) +
      ',' +
      eol +
      memberIndent +
      comp +
      text.slice(last.valueEnd)
    )
  }
  const comp = `${keyJson}: ${JSON.stringify(value)}`
  const head = text.slice(0, closeIndex).replace(/\s+$/, '')
  return `${head}, ${comp}${text.slice(closeIndex)}`
}

function setInObject(text, objStart, path, value) {
  const scan = findObjectMembers(text, objStart)
  const key = path[0]
  const found = scan.members.find((m) => m.key === key)
  if (path.length === 1) {
    if (!found) return insertMember(text, objStart, scan, key, value)
    return text.slice(0, found.valueStart) + JSON.stringify(value) + text.slice(found.valueEnd)
  }
  if (!found) {
    let nested = value
    for (let i = path.length - 1; i >= 1; i -= 1) nested = { [path[i]]: nested }
    return insertMember(text, objStart, scan, key, nested)
  }
  if (text[found.valueStart] !== '{') {
    let nested = value
    for (let i = path.length - 1; i >= 1; i -= 1) nested = { [path[i]]: nested }
    const eol = detectEol(text)
    const unit = detectUnit(text)
    const memberIndent = lineIndentAt(text, found.keyStart) || lineIndentAt(text, objStart) + unit
    const formatted = formatValue(nested, memberIndent, unit, eol)
    return text.slice(0, found.valueStart) + formatted + text.slice(found.valueEnd)
  }
  return setInObject(text, found.valueStart, path.slice(1), value)
}

/** 读 JSON 路径的值;路径不存在或文件非法返回 undefined。 */
export function getJsonPath(text, path) {
  try {
    let cur = JSON.parse(text)
    for (const key of path) {
      if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return undefined
      cur = cur[key]
    }
    return cur
  } catch {
    return undefined
  }
}

function locateObjectAt(text, path) {
  let i = skipWs(text, 0)
  if (text[i] !== '{') return -1
  for (let p = 0; p < path.length - 1; p += 1) {
    const scan = findObjectMembers(text, i)
    const found = scan.members.find((m) => m.key === path[p])
    if (!found) return -1
    if (text[found.valueStart] !== '{') return -1
    i = found.valueStart
  }
  return i
}

/** 删除 JSON 路径上的键(保留其余字节与缩进);路径不存在原样返回。 */
export function deleteJsonPath(raw, path) {
  const text = String(raw ?? '')
  if (text.trim() === '' || path.length === 0) return text
  try {
    JSON.parse(text)
  } catch {
    return text
  }
  const parentStart = locateObjectAt(text, path)
  if (parentStart === -1) return text
  const scan = findObjectMembers(text, parentStart)
  const idx = scan.members.findIndex((m) => m.key === path[path.length - 1])
  if (idx === -1) return text
  const member = scan.members[idx]
  const lineStart = text.lastIndexOf('\n', member.keyStart - 1) + 1
  if (idx < scan.members.length - 1) {
    const next = scan.members[idx + 1]
    const nextLineStart = text.lastIndexOf('\n', next.keyStart - 1) + 1
    if (nextLineStart > member.keyStart) {
      return text.slice(0, lineStart) + text.slice(nextLineStart)
    }
    // 单行对象:删到下一个键之前
    return text.slice(0, member.keyStart) + text.slice(next.keyStart)
  }
  if (idx > 0) {
    const prev = scan.members[idx - 1]
    const comma = text.indexOf(',', prev.valueEnd)
    if (comma !== -1 && comma < member.valueStart) {
      return text.slice(0, comma) + text.slice(member.valueEnd)
    }
  }
  return text.slice(0, lineStart) + text.slice(member.valueEnd)
}

/**
 * 在 raw 文本里把 path 处的值设为 value(路径不存在则按现有风格补键)。
 * 返回新文本;文件内容非法时抛错(宁可不写,也不悄悄重排用户文件)。
 */
export function setJsonPath(raw, path, value) {
  let text = raw == null ? '' : String(raw)
  if (text.trim() === '') text = '{}\n'
  // 先确保原文可解析,避免对损坏文件做字节手术
  JSON.parse(text)
  const start = skipWs(text, 0)
  if (text[start] !== '{') throw new Error('配置文件顶层不是 JSON 对象')
  return setInObject(text, start, path, value)
}